import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHmac} from 'node:crypto';
import {commerce,signatureValid,paymentMatches,parseImage} from '../server/commerce.mjs';

const secret='whsec_test_value',legacy='sk_test_mock';
const sign=(s,b)=>createHmac('sha512',s).update(b).digest('hex');
const id='a0000000-0000-4000-8000-000000000001';
const ref='cf-'+'a'.repeat(32);
const data={reference:ref,email:'buyer@example.test',currency:'NGN',amount_minor:200000,mode:'live',items:[{id,name:'Test font',path:'private.ttf'}],status:'pending'};
const success={status:'success',reference:ref,amount:200000,currency:'NGN',domain:'live',id:1,customer:{email:data.email}};

test('provider response must match order amount, email, currency, mode, reference and status',()=>{
  assert(paymentMatches(data,success));
  for(const changes of [{amount:1},{currency:'USD'},{reference:'wrong'},{domain:'test'},{status:'pending'},{customer:{email:'other@example.test'}},{id:null}])assert(!paymentMatches(data,{...success,...changes}));
});
test('modern webhook signatures, legacy fallback, forged, stale and downgrade protection',()=>{
  const raw=Buffer.from('{"event":"charge.success","data":{"x":1}}'),stamp=1700000000;
  const sig=sign(secret,Buffer.concat([Buffer.from(stamp+'.'),raw]));
  const headers=new Headers({'paystack-signature':'t='+stamp+',v1=whk_abc:'+sig});
  assert(signatureValid(raw,headers,secret,legacy,stamp));
  assert(!signatureValid(raw,headers,secret,legacy,stamp+301));
  assert(!signatureValid(Buffer.from('{}'),headers,secret,legacy,stamp));
  const old=new Headers({'x-paystack-signature':sign(legacy,raw)});
  assert(signatureValid(raw,old,'',legacy,stamp));
  assert(!signatureValid(raw,old,secret,legacy,stamp));
});
test('attachment restrictions',()=>{
  assert.equal(parseImage(null),null);
  assert.throws(()=>parseImage({type:'image/svg+xml',base64:'PHN2Zz4='}));
  assert.throws(()=>parseImage({type:'image/png',base64:Buffer.from('not an image').toString('base64')}));
  const png=Buffer.from([137,80,78,71,13,10,26,10,0,0,0,0,0]);assert.equal(parseImage({type:'image/png',base64:png.toString('base64')}).ext,'.png');
});
test('mock end-to-end API: checkout, verification, receipt, private delivery and guest requests',async()=>{
  const environment={...process.env},originalFetch=global.fetch;
  const orders=new Map(), emails=[], createdRequests=[],provider=new Map();
  let signed=0,initialized=0,rateAllowed=true,passwordLookups=0,passwordLookupFails=false;
  const privatePasswords=new Map([['private.ttf','MockArchivePass!']]);
  Object.assign(process.env,{VITE_SUPABASE_URL:'https://mock.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'mock-service',PAYSTACK_SECRET_KEY:'sk_test_mock',PAYSTACK_MODE:'test',PAYSTACK_WEBHOOK_SECRET:'',COLEFONTS_PAYMENTS_ENABLED:'false',COLEFONTS_USD_ENABLED:'false',COLEFONTS_TEST_EMAIL:data.email,COLEFONTS_DOWNLOAD_SECRET:'d'.repeat(64),RESEND_API_KEY:'mock',COLEFONTS_FROM_EMAIL:'ColeFonts <orders@example.test>',COLEFONTS_SITE_URL:'https://colefonts.vercel.app'});
  global.fetch=async(input,init)=>{
    const q=new Request(input,init),u=new URL(q.url),path=u.pathname,method=q.method;
    const b=method==='POST'||method==='PATCH'?await q.json():null;
    if(u.hostname==='mock.supabase.co'){
      if(path.endsWith('/rpc/colefonts_rate'))return Response.json(rateAllowed);
      if(path.endsWith('/rpc/colefonts_create_order')){
        if(b.p_ids.some(x=>x!==id))return Response.json({message:'unavailable'},{status:400});
        const o={...data,reference:b.p_reference,email:b.p_email,mode:b.p_mode,currency:b.p_currency,amount_minor:b.p_currency==='USD'?200:200000,email_sent_at:null};
        orders.set(o.reference,o);provider.set(o.reference,{...success,reference:o.reference,domain:o.mode,currency:o.currency,amount:o.amount_minor,customer:{email:o.email},status:'pending'});return Response.json(o);
      }
      if(path.endsWith('/colefonts_file_passwords')){
        passwordLookups++;
        assert.equal(q.headers.get('authorization'),'Bearer mock-service');
        if(passwordLookupFails)return Response.json({message:'DB unavailable'},{status:503});
        const requested=u.searchParams.get('font_path');
        return Response.json([...privatePasswords].filter(([p])=>requested?.includes(p)).map(([font_path,file_password])=>({font_path,file_password})));
      }
      if(path.endsWith('/colefonts_orders')){
        const r=u.searchParams.get('reference')?.slice(3);const o=orders.get(r);
        if(method==='GET')return Response.json(o?[o]:[]);
        if(method==='PATCH'){
          const target=u.searchParams.get('status')?.slice(3);
          if(o&&(!target||o.status===target)){Object.assign(o,b);return q.headers.get('prefer')?.includes('return=representation')?Response.json(o):new Response(null,{status:204});}
          return Response.json([]);
        }
      }
      if(path.endsWith('/colefonts_font_requests')&&method==='POST'){createdRequests.push(b);return new Response(null,{status:201});}
      if(path.includes('/storage/v1/object/sign/font-files/')){signed++;return Response.json({signedURL:'/object/sign/font-files/private.ttf?token=mocktoken'});}
      if(path.endsWith('/auth/v1/user'))return Response.json({message:'invalid token'},{status:401});
      throw Error('Unexpected Supabase path '+path);
    }
    if(u.hostname==='api.paystack.co'){
      if(path==='/transaction/initialize'){initialized++;assert.equal(b.amount,String(orders.get(b.reference).amount_minor));assert.equal(b.callback_url,'https://colefonts.vercel.app/');return Response.json({status:true,data:{reference:b.reference,authorization_url:'https://checkout.paystack.com/mock'}});}
      if(path.startsWith('/transaction/verify/'))return Response.json({status:true,data:provider.get(path.split('/').pop())});
    }
    if(u.hostname==='api.resend.com'){emails.push({payload:b,key:q.headers.get('idempotency-key')});return Response.json({id:'mock-email'});}
    throw Error('Unexpected network call '+u.hostname+path);
  };
  const call=(action,body,headers={})=>commerce(new Request('https://colefonts.vercel.app/api/commerce?action='+action,body===undefined?{}:{method:'POST',body:JSON.stringify(body),headers:{'Content-Type':'application/json',...headers}}));
  try{
    assert.equal((await (await call('config')).json()).enabled,false);
    assert.equal((await call('checkout',{ids:[id],currency:'NGN',email:data.email})).status,503);
    process.env.COLEFONTS_PAYMENTS_ENABLED='true';
    assert.equal((await call('checkout',{ids:[id],currency:'NGN',email:'wrong@example.test'})).status,400);
    assert.equal((await call('checkout',{ids:[id,id],currency:'NGN',email:data.email})).status,400);
    assert.equal((await call('checkout',{ids:[id],currency:'USD',email:data.email})).status,400);
    const checkout=await call('checkout',{ids:[id],currency:'NGN',email:data.email,amount:1});assert.equal(checkout.status,200);
    const r=(await checkout.json()).reference;assert.equal(initialized,1);assert.equal(orders.get(r).amount_minor,200000);
    assert.equal((await (await call('verify',{reference:r})).json()).status,'pending');assert.equal(emails.length,0);
    provider.get(r).status='success';provider.get(r).amount=1;
    assert.equal((await call('verify',{reference:r})).status,409);assert.equal(emails.length,0);
    provider.get(r).amount=200000;
    assert.equal((await (await call('verify',{reference:r})).json()).status,'paid');assert.equal(emails.length,1);assert(!emails[0].payload.text.includes('#download'));assert(!emails[0].payload.text.includes('MockArchivePass!'));assert.equal(passwordLookups,0);
    assert.equal((await (await call('verify',{reference:r})).json()).status,'paid');assert.equal(emails.length,1);
    assert.equal((await call('download',{reference:r,token:'a'.repeat(128)})).status,403);assert.equal(signed,0);
    assert.equal((await call('webhook',{event:'charge.success',data:{reference:r}})).status,401);
    process.env.PAYSTACK_MODE='live';process.env.PAYSTACK_SECRET_KEY='sk_live_mock';process.env.COLEFONTS_USD_ENABLED='true';
    const live=await (await call('checkout',{ids:[id],currency:'USD',email:data.email})).json();assert.equal(orders.get(live.reference).amount_minor,200);
    provider.get(live.reference).status='success';provider.get(live.reference).id=2;
    const evt={event:'charge.success',data:{reference:live.reference}};
    const webhook=()=>call('webhook',evt,{'x-paystack-signature':sign(process.env.PAYSTACK_SECRET_KEY,Buffer.from(JSON.stringify(evt)))});
    passwordLookupFails=true;
    assert.equal((await webhook()).status,503);assert.equal(emails.length,1);
    assert.equal(orders.get(live.reference).status,'paid');assert(!orders.get(live.reference).email_sent_at);
    passwordLookupFails=false;
    assert.equal((await webhook()).status,200);assert.equal(emails.length,2);
    assert.equal(emails[1].payload.to[0],data.email);
    assert(emails[1].payload.text.includes('File extraction password: MockArchivePass!'));
    assert.equal((await webhook()).status,200);assert.equal(emails.length,2);
    const verifyResponse=await (await call('verify',{reference:live.reference})).json();
    assert(!JSON.stringify(verifyResponse).includes('MockArchivePass!'));
    const token=sign(process.env.COLEFONTS_DOWNLOAD_SECRET,'colefonts-v10:'+live.reference+':'+data.email+':live');
    assert.equal((await call('download',{reference:live.reference,token:'a'.repeat(128)})).status,403);
    const download=await call('download',{reference:live.reference,token});assert.equal(download.status,200);const downloadBody=await download.json();assert.equal(downloadBody.links.length,1);assert(!JSON.stringify(downloadBody).includes('MockArchivePass!'));assert.equal(signed,1);
    assert.equal((await call('recover',{reference:live.reference,email:'wrong@example.test'})).status,200);assert.equal(emails.length,2);
    privatePasswords.set('new-version.zip','WRONG-FILE-SECRET');
    privatePasswords.set('private.ttf','CorrectedPassword!');
    const recovery=await call('recover',{reference:live.reference,email:data.email});assert.equal(recovery.status,200);assert.equal(emails.length,3);
    assert(emails[2].payload.text.includes('CorrectedPassword!'));
    assert(!emails[2].payload.text.includes('WRONG-FILE-SECRET'));
    assert(!JSON.stringify(await recovery.json()).includes('CorrectedPassword!'));
    // No password set means the receipt still delivers normally, without the label.
    privatePasswords.delete('private.ttf');
    await call('recover',{reference:live.reference,email:data.email});
    assert.equal(emails.length,4);assert(!emails[3].payload.text.includes('File extraction password:'));
    provider.get(live.reference).status='pending';assert.equal((await call('download',{reference:live.reference,token})).status,403);assert.equal(signed,1);assert.equal(orders.get(live.reference).status,'paid');
    provider.get(live.reference).status='reversed';assert.equal((await call('download',{reference:live.reference,token})).status,403);assert.equal(orders.get(live.reference).status,'revoked');assert.equal(signed,1);
    assert.equal((await call('request',{name:'Test',club:'Arsenal',season:'2026/27',category:'club',email:data.email,details:'UCL'})).status,201);assert.equal(createdRequests.length,1);
    assert.equal((await call('admin-order',{reference:live.reference})).status,401);
    rateAllowed=false;assert.equal((await call('request',{name:'Test',club:'Arsenal',season:'2026/27',category:'club',email:data.email})).status,429);
  }finally{global.fetch=originalFetch;for(const k of Object.keys(process.env))if(!(k in environment))delete process.env[k];Object.assign(process.env,environment);}
});
