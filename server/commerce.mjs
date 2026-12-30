import {createClient} from '@supabase/supabase-js';
import {createHmac,createHash,randomUUID,timingSafeEqual} from 'node:crypto';

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const REF=/^cf-[a-f0-9]{32}$/;
const categories=new Set(['premier-league','laliga','serie-a','bundesliga','ligue-1','saudi-pro-league','mls','club','world-cup','other']);
class HttpError extends Error {constructor(status,message){super(message);this.status=status;}}
const fail=(status,message)=>{throw new HttpError(status,message)};
const string=(value,max,min=1)=>typeof value==='string'&&value.trim().length>=min&&value.trim().length<=max?value.trim():fail(400,'Please check the form fields.');
const emailValue=v=>{const e=string(v,254).toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))fail(400,'Enter a valid email address.');return e};
const hash=s=>createHash('sha256').update(s).digest('hex');
const hmac=(secret,body)=>createHmac('sha512',secret).update(body).digest('hex');
const equal=(a,b)=>typeof a==='string'&&typeof b==='string'&&/^[a-f0-9]{128}$/.test(a)&&/^[a-f0-9]{128}$/.test(b)&&timingSafeEqual(Buffer.from(a,'hex'),Buffer.from(b,'hex'));
const validRef=r=>typeof r==='string'&&REF.test(r)?r:fail(400,'Invalid order reference.');
const response=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}});
const env=process.env;
function url(){const u=new URL(env.COLEFONTS_SITE_URL||'https://colefonts.vercel.app');if(u.protocol!=='https:'||u.pathname!=='/'||u.search||u.hash)throw Error('Invalid site URL');return u.origin;}
function db(){if(!env.SUPABASE_SERVICE_ROLE_KEY||!env.VITE_SUPABASE_URL)fail(503,'Service is being configured. Please try again later.');return createClient(env.VITE_SUPABASE_URL,env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});}
function result(r){if(r.error)throw Error(r.error.message);return r.data;}
const mode=()=>env.PAYSTACK_MODE==='live'?'live':'test';
const emailReady=()=>Boolean(env.RESEND_API_KEY&&env.COLEFONTS_FROM_EMAIL);
const integrationReady=()=>emailReady()&&Boolean(env.SUPABASE_SERVICE_ROLE_KEY&&env.VITE_SUPABASE_URL&&env.PAYSTACK_SECRET_KEY&&env.COLEFONTS_DOWNLOAD_SECRET?.length>=32)&&env.PAYSTACK_SECRET_KEY.startsWith(mode()==='live'?'sk_live_':'sk_test_')&&(mode()==='live'||Boolean(env.COLEFONTS_TEST_EMAIL));
const paymentReady=()=>env.COLEFONTS_PAYMENTS_ENABLED==='true'&&integrationReady();
function checkPayment(newOrder=false){if(!(newOrder?paymentReady():integrationReady()))fail(503,'Checkout is not available yet. Please try again later.');}
async function limit(client,key,n,window=3600){if(!result(await client.rpc('colefonts_rate',{p_key:hash(key),p_limit:n,p_window:window})))fail(429,'Too many attempts. Please try again later.');}
function ip(req){return req.headers.get('x-vercel-forwarded-for')?.split(',')[0].trim()||'unknown';}
async function readBody(req,max=2_200_000){const reader=req.body?.getReader();if(!reader)fail(400,'Missing request body.');let total=0;let parts=[];for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>max){await reader.cancel();fail(413,'Request is too large.');}parts.push(Buffer.from(value));}return Buffer.concat(parts);}
function asJson(raw){try{const v=JSON.parse(raw.toString('utf8'));if(!v||typeof v!=='object'||Array.isArray(v))throw Error();return v;}catch{fail(400,'Invalid request.');}}
async function requestJson(url,options){const r=await fetch(url,{...options,signal:AbortSignal.timeout(12000)});const b=await r.json();if(!r.ok)throw Error('Upstream request failed: '+r.status);return b;}
async function paystack(path,body){const r=await requestJson('https://api.paystack.co'+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+env.PAYSTACK_SECRET_KEY,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});if(r.status!==true||!r.data)throw Error('Paystack did not confirm the request');return r.data;}
async function sendEmail(to,subject,content,key){if(!emailReady())fail(503,'Email delivery is not configured.');return requestJson('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':key},body:JSON.stringify({from:env.COLEFONTS_FROM_EMAIL,to:[to],subject,text:content})});}
const order=async(c,r)=>result(await c.from('colefonts_orders').select('*').eq('reference',r).maybeSingle());
const tokenFor=o=>hmac(env.COLEFONTS_DOWNLOAD_SECRET,'colefonts-v10:'+o.reference+':'+o.email+':'+o.mode);
const receiptLink=o=>url()+'/#download?'+new URLSearchParams({reference:o.reference,token:tokenFor(o)});
const priceLabel=o=>o.currency==='NGN'?'₦'+(o.amount_minor/100).toLocaleString('en-NG'):'$'+(o.amount_minor/100).toFixed(2);
async function sendReceipt(c,o,recovery=false){
  if(o.status!=='paid'||(!recovery&&o.email_sent_at))return;
  // Only called after provider verification. Test orders must never expose real passwords.
  // Use the purchased file paths, not the current catalogue entries, since files may be replaced.
  let items=o.items.map(i=>i.name).join('\n');
  let passwordNote='';
  if(o.mode==='live'){
    const paths=[...new Set(o.items.map(i=>i.path))];
    const {data,error}=await c.from('colefonts_file_passwords').select('font_path,file_password').in('font_path',paths);
    // A failed lookup is not the same thing as an unprotected file. Retry the receipt later.
    if(error||!Array.isArray(data))throw Error('Private file password lookup failed');
    const passwords=new Map(data.map(r=>[r.font_path,r.file_password]));
    items=o.items.map((i,index)=>{
      const password=passwords.get(i.path);
      return (index+1)+'. '+i.name+(password!==undefined?'\n   File extraction password: '+password:'');
    }).join('\n');
    if(passwords.size)passwordNote='\nUse the exact file password shown next to the corresponding font when extracting or opening it. Passwords are case-sensitive. Keep this email private.';
  }
  const body='Thank you for your '+(o.mode==='test'?'TEST ':'')+'ColeFonts order.\n\nReference: '+o.reference+'\nTotal: '+priceLabel(o)+'\n\n'+items+passwordNote+'\n\n'+(o.mode==='test'?'Test payment only — no real font files or passwords are released.':'Your secure downloads: '+receiptLink(o)+'\nKeep this link private. Original files may not be redistributed.')+'\n\nColeFonts';
  // Recovery can include a corrected password. Use an opaque content-derived suffix
  // so a retry of the same email is idempotent, but updated content can be sent.
  const key=(recovery?'recovery/'+Math.floor(Date.now()/3600000)+'/':'receipt/')+o.reference+'/'+hmac(env.COLEFONTS_DOWNLOAD_SECRET,body).slice(0,24);
  await sendEmail(o.email,'ColeFonts '+(o.mode==='test'?'test ':'')+'payment receipt',body,key);
  result(await c.from('colefonts_orders').update({email_sent_at:new Date().toISOString()}).eq('reference',o.reference).eq('status','paid'));
}
export function paymentMatches(o,p){
  return p?.status==='success'&&p.reference===o.reference&&p.amount===o.amount_minor&&p.currency===o.currency&&p.domain===o.mode&&String(p.customer?.email||'').toLowerCase()===o.email&&p.id!=null;
}
async function verify(c,o){
  if(!o||o.mode!==mode())return null;
  if(o.status==='revoked')return o;
  const p=await paystack('/transaction/verify/'+encodeURIComponent(o.reference));
  if(p.status==='reversed'||p.status==='refunded'){
    if(o.status==='paid'){result(await c.from('colefonts_orders').update({status:'revoked'}).eq('reference',o.reference));return {...o,status:'revoked'};}
    return o;
  }
  if(p.status!=='success')return o.status==='paid'?{...o,status:'pending'}:o;
  if(!paymentMatches(o,p))fail(409,'Payment details do not match the order. Contact support.');
  if(o.status==='pending'){
    const paid=result(await c.from('colefonts_orders').update({status:'paid',provider_id:String(p.id),paid_at:new Date().toISOString()}).eq('reference',o.reference).eq('status','pending').select('*').maybeSingle());
    return paid||await order(c,o.reference);
  }
  return o;
}
export function signatureValid(raw,headers,secret,legacySecret,now=Math.floor(Date.now()/1000)){
  const header=headers.get('paystack-signature');
  if(header&&secret){
    const parts=header.split(',').map(x=>x.trim());const times=parts.filter(x=>x.startsWith('t='));
    if(times.length!==1||!/^t=\d+$/.test(times[0]))return false;
    const stamp=times[0].slice(2);if(Math.abs(now-Number(stamp))>300)return false;
    const expected=hmac(secret,Buffer.concat([Buffer.from(stamp+'.'),raw]));
    return parts.filter(x=>x.startsWith('v1=')).some(x=>{const sig=x.slice(3).split(':')[1];return /^[a-f0-9]{128}$/.test(sig||'')&&equal(expected,sig)});
  }
  if(secret)return false; // configured modern secret: no downgrade
  const legacy=headers.get('x-paystack-signature');return Boolean(legacySecret&&legacy&&/^[a-f0-9]{128}$/.test(legacy)&&equal(hmac(legacySecret,raw),legacy));
}
async function admin(c,req){
  const bearer=req.headers.get('authorization')||'';if(!bearer.startsWith('Bearer '))fail(401,'Sign in first.');
  const {data,error}=await c.auth.getUser(bearer.slice(7));if(error||!data.user)fail(401,'Session expired. Sign in again.');
  const row=result(await c.from('colefonts_admins').select('user_id').eq('user_id',data.user.id).maybeSingle());
  if(!row)fail(403,'Not authorized.');
}
async function visibleFont(c,id){
  if(typeof id!=='string'||!UUID.test(id))fail(400,'Choose a published font.');
  const f=result(await c.from('font_catalogue').select('id,name,league,club,published').eq('id',id).eq('published',true).maybeSingle());
  if(!f)fail(400,'Choose a published font.');
  const enabled=result(await c.from('catalogue_collections').select('enabled').eq('league',f.league==='country'?'world-cup':f.league).eq('normalized_name',f.club.trim().toLowerCase()).eq('enabled',true).maybeSingle());
  if(!enabled)fail(400,'Enable the font collection first.');
  if(f.league==='country'&&!result(await c.from('catalogue_collections').select('enabled').eq('league','country').eq('normalized_name',f.club.trim().toLowerCase()).eq('enabled',true).maybeSingle()))fail(400,'Enable the original collection first.');
  return f;
}
export function parseImage(image){
  if(!image)return null;
  const allowed={'image/png':'.png','image/jpeg':'.jpg','image/webp':'.webp'};
  const ext=allowed[image.type];if(!ext||typeof image.base64!=='string'||image.base64.length>2097152||!/^([A-Za-z0-9+/]{4})*([A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(image.base64))fail(400,'Only JPG, PNG and WebP images up to 1.5 MB are accepted.');
  const bytes=Buffer.from(image.base64,'base64');
  const ok=image.type==='image/png'?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):image.type==='image/jpeg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP';
  if(!ok||bytes.length>1572864||bytes.length<12)fail(400,'Invalid reference image.');return {bytes,ext,type:image.type};
}
export async function commerce(req){
  try{
    const u=new URL(req.url), action=u.searchParams.get('action');
    if(req.method==='GET'&&action==='config')return response({enabled:paymentReady(),mode:mode(),usd:env.COLEFONTS_USD_ENABLED==='true',ngn:2000,usdPrice:2});
    if(req.method!=='POST')return response({error:'Method not allowed.'},405);
    const raw=await readBody(req);
    if(action==='webhook'){
      if(!signatureValid(raw,req.headers,env.PAYSTACK_WEBHOOK_SECRET,env.PAYSTACK_SECRET_KEY))return response({error:'Invalid signature.'},401);
      const event=asJson(raw), r=event.data?.reference;
      if(event.event!=='charge.success'||typeof r!=='string'||!REF.test(r))return response({received:true});
      const c=db();const existing=await order(c,r);if(!existing||existing.mode!==mode())return response({received:true});
      const o=await verify(c,existing);
      if(o?.status==='paid')await sendReceipt(c,o);
      return response({received:true});
    }
    const data=asJson(raw),c=db(),key=ip(req);
    if(action==='checkout'){
      checkPayment(true);await limit(c,'checkout:'+key,30);
      const email=emailValue(data.email),currency=data.currency;
      if(mode()==='test'&&email!==env.COLEFONTS_TEST_EMAIL?.toLowerCase().trim())fail(400,'Test checkout is restricted to the configured test email.');
      if(currency!=='NGN'&&(currency!=='USD'||env.COLEFONTS_USD_ENABLED!=='true'))fail(400,'Choose an available currency.');
      if(!Array.isArray(data.ids)||!data.ids.length||data.ids.length>20||data.ids.some(id=>typeof id!=='string'||!UUID.test(id))||new Set(data.ids).size!==data.ids.length)fail(400,'Choose between 1 and 20 different available fonts.');
      const reference='cf-'+randomUUID().replaceAll('-','');
      const saved=await c.rpc('colefonts_create_order',{p_reference:reference,p_email:email,p_currency:currency,p_mode:mode(),p_ids:data.ids}).single();
      if(saved.error)fail(409,'One or more fonts are unavailable. Refresh your cart.');
      const o=saved.data;
      const p=await paystack('/transaction/initialize',{email,amount:String(o.amount_minor),currency,reference,callback_url:url()+'/'});
      const checkout=new URL(p.authorization_url);
      if(checkout.origin!=='https://checkout.paystack.com'||p.reference!==reference)throw Error('Invalid checkout URL.');
      result(await c.from('colefonts_orders').update({checkout_url:checkout.href}).eq('reference',reference));
      return response({url:checkout.href,reference});
    }
    if(action==='verify'){
      checkPayment();await limit(c,'verify:'+key,120);
      const existing=await order(c,validRef(data.reference));if(!existing)fail(404,'Order not found.');
      const o=await verify(c,existing);if(!o)fail(404,'Order not found.');
      let emailed=Boolean(o.email_sent_at);
      if(o.status==='paid'&&!emailed){try{await sendReceipt(c,o);emailed=true}catch{console.error('Receipt delivery pending',o.reference);}}
      return response({status:o.status,emailed,test:o.mode==='test'});
    }
    if(action==='recover'){
      checkPayment();await limit(c,'recovery-ip:'+key,12);
      const email=emailValue(data.email),ref=validRef(data.reference);await limit(c,'recovery-email:'+email,3);
      const existing=await order(c,ref);
      if(existing?.email===email){const o=await verify(c,existing);if(o?.status==='paid')await sendReceipt(c,o,true);}
      return response({message:'If the email and paid order match, your receipt will be sent.'});
    }
    if(action==='download'){
      checkPayment();await limit(c,'download:'+key,180);
      const o=await order(c,validRef(data.reference));
      if(!o||o.mode!=='live'||o.status!=='paid'||!equal(tokenFor(o),data.token))fail(403,'This download link is not valid.');
      const verified=await verify(c,o);if(verified?.status!=='paid')fail(403,'This order is no longer eligible for download.');
      const links=await Promise.all(o.items.map(async item=>{
        const ext=item.path.split('.').pop();const slug=item.name.replace(/[^a-zA-Z0-9 _-]/g,'').trim().slice(0,100)||'ColeFonts';
        const r=await c.storage.from('font-files').createSignedUrl(item.path,120,{download:slug+'.'+ext});return {name:item.name,url:result(r).signedUrl};
      }));
      return response({links,reference:o.reference});
    }
    if(action==='request'){
      await limit(c,'request-ip:'+key,15);
      const name=string(data.name,100),email=emailValue(data.email),club=string(data.club,120),season=string(data.season,30),category=data.category,details=string(data.details??'',1500,0);
      if(!categories.has(category))fail(400,'Choose a category.');
      await limit(c,'request-email:'+email,5);
      const image=parseImage(data.image),id=randomUUID();let path=null;
      if(image){path=id+image.ext;result(await c.storage.from('colefonts-requests').upload(path,image.bytes,{contentType:image.type,upsert:false}));}
      try{result(await c.from('colefonts_font_requests').insert({id,name,email,category,club,season,details,reference_path:path}));}catch(e){if(path)await c.storage.from('colefonts-requests').remove([path]);throw e;}
      return response({id},201);
    }
    if(action==='admin-request'){
      await admin(c,req);
      const id=data.id,status=data.status;
      if(typeof id!=='string'||!UUID.test(id)||!['pending','in_progress','available','unavailable'].includes(status))fail(400,'Invalid status.');
      const previous=result(await c.from('colefonts_font_requests').select('*').eq('id',id).maybeSingle());if(!previous)fail(404,'Request not found.');
      const font=status==='available'?await visibleFont(c,data.fontId):null;
      let notified=previous.notified_at;
      if(font&&(!notified||previous.font_id!==font.id)){
        if(!emailReady())fail(503,'Configure email delivery before marking this request available.');
        await sendEmail(previous.email,'Your requested ColeFonts font is available','Good news '+previous.name+'!\n\n'+font.name+' is now available: '+url()+'/#font/'+font.id+'\n\nColeFonts','font-request/'+id+'/'+font.id);
        notified=new Date().toISOString();
      }
      result(await c.from('colefonts_font_requests').update({status,font_id:font?.id??null,notified_at:notified}).eq('id',id));
      return response({ok:true});
    }
    if(action==='admin-order'){
      await admin(c,req);checkPayment();const o=await order(c,validRef(data.reference));if(!o)fail(404,'Order not found.');
      if(o.mode!==mode())fail(400,'This order belongs to a different payment mode.');
      const checked=await verify(c,o);if(checked?.status==='paid')await sendReceipt(c,checked,false);
      return response({status:checked?.status});
    }
    return response({error:'Unknown action.'},404);
  }catch(e){if(e instanceof HttpError)return response({error:e.message},e.status);console.error('ColeFonts commerce error',e instanceof Error?e.message:'Unknown error');return response({error:'Service temporarily unavailable. Please try again.'},503);}
}
