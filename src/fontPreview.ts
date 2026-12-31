import type { Font as ParsedFont, Glyph } from "fontkit";
import {kitReference,isPL,PL_TEAMS,type KitIdentity,type ArtworkSettings} from "./seasonKits";
export type PreviewAssets=Record<string,Blob|undefined>;
export type PreviewOptions={identity:KitIdentity;artwork:ArtworkSettings;assets:PreviewAssets;crestPaths?:Record<string,string>};
export const mainAssetKey="main";
export const slideAssetKey=(team:string)=>team.toLowerCase().replace(/[^a-z0-9]+/g,"-");
async function loadImage(source?:Blob|string):Promise<HTMLImageElement|undefined>{
  if(!source)return;
  const url=typeof source==="string"?source:URL.createObjectURL(source);
  try{return await new Promise<HTMLImageElement>((resolve,reject)=>{const img=new Image();if(typeof source==="string"&&source.startsWith("http"))img.crossOrigin="anonymous";img.onload=()=>resolve(img);img.onerror=()=>reject(new Error("Could not read preview artwork."));img.src=url;});}
  finally{if(typeof source!=="string")URL.revokeObjectURL(url);}
}

import { KIT_BACKGROUND_VERSION, isKitColor, patternTouchesGlyphs } from "./homeKits";
import { PREVIEW_WATERMARK_STYLE, type PreviewStyle, type PreviewMetadata } from "./content";

export const PREVIEW_VERSION = 4;
export const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
export const DIGITS = "0123456789";
export type GeneratedPreview = { thumbnail: Blob; metadata: PreviewMetadata; note: string; slides?:{team:string;thumbnail:Blob;backgroundStatus:string}[] };
const isHex=(s:string)=>/^#[0-9a-f]{6}$/i.test(s);
function luminance(hex:string){
  const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
  return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
}
export const contrastEnough=(bg:string,fg:string)=>isHex(bg)&&isHex(fg)&&(Math.max(luminance(bg),luminance(fg))+.05)/(Math.min(luminance(bg),luminance(fg))+.05)>=4.5;
export function contrastForKit(style:PreviewStyle) {
  return contrastEnough(style.background,style.foreground)&&(!patternTouchesGlyphs(style.kitPattern)||contrastEnough(style.accent||style.background,style.foreground));
}
function paintKitBackground(ctx:CanvasRenderingContext2D,w:number,h:number,style:PreviewStyle){
  ctx.fillStyle=style.background;ctx.fillRect(0,0,w,h);
  const accent=isKitColor(style.accent)?style.accent:style.background;
  ctx.fillStyle=accent;
  switch(style.kitPattern){
    case "checkerboard":
      for(let y=0,i=0;y<h;y+=72,i++)for(let x=0,j=0;x<w;x+=72,j++)if((i+j)%2===0)ctx.fillRect(x,y,72,72);break;
    case "gradient-stripes":
      for(let x=0;x<w;x+=w/3)ctx.fillRect(x,0,w/6,h);
      {const fade=ctx.createLinearGradient(0,0,0,h);fade.addColorStop(0,"rgba(0,50,100,.15)");fade.addColorStop(1,"rgba(255,255,255,.13)");ctx.fillStyle=fade;ctx.fillRect(0,0,w,h);}break;
    case "league-graphic":
      ctx.save();ctx.globalAlpha=.9;
      for(let i=-1;i<4;i++){ctx.beginPath();ctx.moveTo(w*.55+i*w*.47,0);ctx.lineTo(w*.85+i*w*.47,0);ctx.lineTo(w*.12+i*w*.47,h);ctx.lineTo(-w*.18+i*w*.47,h);ctx.closePath();ctx.fill();}
      ctx.restore();break;
    case "sash":
      ctx.beginPath();ctx.moveTo(w*.78,0);ctx.lineTo(w,0);ctx.lineTo(w*.25,h);ctx.lineTo(w*.03,h);ctx.closePath();ctx.fill();break;
    case "geometric":
      ctx.save();ctx.globalAlpha=.42;
      for(let y=-12;y<h;y+=47)for(let x=-15;x<w;x+=72){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+35,y+7);ctx.lineTo(x+17,y+43);ctx.closePath();ctx.fill();}ctx.restore();break;
    case "houndstooth":
      ctx.save();ctx.globalAlpha=.55;for(let y=0;y<h;y+=24)for(let x=0;x<w;x+=24){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+12,y);ctx.lineTo(x+12,y+8);ctx.lineTo(x+20,y+8);ctx.lineTo(x+20,y+16);ctx.lineTo(x+8,y+16);ctx.lineTo(x+8,y+24);ctx.lineTo(x,y+24);ctx.closePath();ctx.fill();}ctx.restore();break;
    case "side-panels":
      // Keep contrast panels outside the glyph safe area.
      ctx.fillRect(0,0,28,h);ctx.fillRect(w-28,0,28,h);break;
    case "stripes":
      for(let x=0;x<w;x+=w/3)ctx.fillRect(x,0,w/6,h);break;
    case "pinstripes":
      for(let x=9;x<w;x+=22)ctx.fillRect(x,0,3,h);break;
    case "center-stripe":
      ctx.fillRect(w*.40,0,w*.20,h);break;
    default:break;
  }
  // A fine diagonal weave and soft fabric shading, baked beneath the lettering.
  ctx.save();
  ctx.strokeStyle="rgba(255,255,255,.045)";ctx.lineWidth=1;
  for(let x=-h;x<w;x+=5){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+h,h);ctx.stroke()}
  ctx.strokeStyle="rgba(0,0,0,.035)";
  for(let x=0;x<w+h;x+=5){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x-h,h);ctx.stroke()}
  ctx.restore();
}
function safeGlyph(g:Glyph){
  return g.id>0 && g.path.commands.length>0 &&
    [g.bbox.minX,g.bbox.maxX,g.bbox.minY,g.bbox.maxY].every(Number.isFinite);
}
function drawText(ctx:CanvasRenderingContext2D,font:ParsedFont,text:string,x:number,y:number,w:number,h:number,color:string,effect:ArtworkSettings["effect"]="plain",crest?:HTMLImageElement){
  if(!text)return;
  let cursor=0,minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  const items:{g:Glyph;ox:number;oy:number}[]=[];
  // Draw each mapped codepoint independently: no ligatures, replacement fonts or name input.
  for(const ch of text){
    const g=font.glyphForCodePoint(ch.codePointAt(0)!);
    if(!safeGlyph(g))continue;
    const ox=cursor,oy=0;
    cursor+=g.advanceWidth+font.unitsPerEm*.035;
    const b=g.bbox;
    minX=Math.min(minX,ox+b.minX);maxX=Math.max(maxX,ox+b.maxX);
    minY=Math.min(minY,b.minY);maxY=Math.max(maxY,b.maxY);
    items.push({g,ox,oy});
  }
  if(!items.length)return;
  const width=Math.max(1,maxX-minX),height=Math.max(1,maxY-minY),scale=Math.min(w/width,h/height);
  ctx.save();ctx.fillStyle=color;ctx.translate(x+(w-width*scale)/2-minX*scale,y+(h-height*scale)/2+maxY*scale);ctx.scale(scale,-scale);
  for(const {g,ox,oy} of items){
    ctx.save();ctx.translate(ox,oy);
    const path=new Path2D(g.path.toSVG());
    // The original outline is the clipping boundary for all presentation effects.
    ctx.save();
    // A small drop shadow increases contrast on striped and photographed backdrops.
    ctx.shadowColor=luminance(color)>.45?"rgba(0,0,0,.65)":"rgba(255,255,255,.68)";ctx.shadowBlur=2.2;ctx.shadowOffsetY=1;
    ctx.fill(path);ctx.restore();ctx.clip(path);
    if(effect!=="plain"){
      ctx.strokeStyle=luminance(color)>.45?"rgba(0,0,0,.27)":"rgba(255,255,255,.33)";ctx.lineWidth=3/scale;ctx.stroke(path);
      if(effect==="print"){
        const grad=ctx.createLinearGradient(0,g.bbox.minY,0,g.bbox.maxY);
        grad.addColorStop(0,"rgba(0,0,0,.10)");grad.addColorStop(.5,"rgba(255,255,255,.08)");grad.addColorStop(1,"rgba(255,255,255,.18)");
        ctx.fillStyle=grad;ctx.fill(path);
      }else{ctx.strokeStyle="rgba(255,255,255,.38)";ctx.lineWidth=1/scale;ctx.stroke(path);}
    }
    if(crest){
      const b=g.bbox,gh=b.maxY-b.minY,gw=b.maxX-b.minX;
      const size=Math.min(gh*.15,gw*.50);
      // Search the lower portion for ink rather than placing a badge through a counter.
      const test=document.createElement("canvas").getContext("2d")!;
      let point:{x:number;y:number;size:number}|undefined;
      for(const factor of [1,.75,.5]){
        const d=size*factor;
        for(let yy=b.minY+gh*.10;yy<=b.minY+gh*.36&&!point;yy+=gh*.055){
          for(const xx of [.5,.35,.65,.2,.8].map(f=>b.minX+gw*f)){
            if([[-.43,-.43],[.43,-.43],[-.43,.43],[.43,.43],[0,0]].every(([dx,dy])=>test.isPointInPath(path,xx+dx*d,yy+dy*d))){point={x:xx,y:yy,size:d};break;}
          }
        }
        if(point)break;
      }
      if(point){const {x,y,size:d}=point;ctx.translate(x,y);ctx.scale(1,-1);ctx.fillStyle="rgba(255,255,255,.9)";ctx.beginPath();ctx.arc(0,0,d*.48,0,Math.PI*2);ctx.fill();ctx.drawImage(crest,-d*.44,-d*.44,d*.88,d*.88);}
    }
    ctx.restore();
  }
  ctx.restore();
}
// Single wordmark baked into the raster AFTER the actual glyphs. The two-tone
// stroke remains visible on both dark and light club colors without tiling.
function watermark(ctx:CanvasRenderingContext2D,w:number,h:number) {
  ctx.save();
  ctx.translate(w/2,h/2);
  ctx.font="800 68px Arial, sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";
  ctx.lineJoin="round";ctx.lineWidth=2.4;
  const maxWidth=w*.82;
  ctx.strokeStyle="rgba(0,0,0,.30)";ctx.strokeText("COLEFONTS",0,0,maxWidth);
  ctx.fillStyle="rgba(255,255,255,.32)";ctx.fillText("COLEFONTS",0,0,maxWidth);
  ctx.restore();
}
export async function generateFontPreviews(source:Blob,style:PreviewStyle,options?:PreviewOptions,includeSlides=true):Promise<GeneratedPreview>{
  if(source.size===0||source.size>10*1024*1024)throw new Error("Choose a font file up to 10 MB.");
  if(!options&&!contrastForKit(style))throw new Error("Choose lettering that contrasts with the base and stripe colors.");
  const {create}=await import("fontkit");
  const parsed=create(new Uint8Array(await source.arrayBuffer()));
  if(!parsed||!("glyphForCodePoint" in parsed))throw new Error("Upload an individual TTF, OTF, WOFF or WOFF2 font.");
  const font=parsed as ParsedFont;
  const subset=(s:string)=>Array.from(s).filter(ch=>{
    try {const cp=ch.codePointAt(0)!;return font.hasGlyphForCodePoint(cp)&&safeGlyph(font.glyphForCodePoint(cp));}catch{return false;}
  }).join("");
  const upper=subset(ALPHABET),digits=subset(DIGITS),all=upper+digits;
  if(!all)throw new Error("This font does not have visible uppercase A–Z or 0–9 characters.");
  const w=720,h=405;
  const render=async (current:PreviewStyle,team?:string)=>{
    const ref=options?kitReference(options.identity,team):undefined;
    const key=team?slideAssetKey(team):mainAssetKey;
    const bgBlob=options?.assets[key+"-background"];
    const bg=await loadImage(bgBlob);
    const crest=await loadImage(options?.assets[key+"-crest"]||options?.crestPaths?.[key]||ref?.crest).catch(()=>undefined);
    const status=bg?"Custom season artwork":!team&&options?.artwork.manual?"Custom palette — exact season unverified":ref?.status==="season-reference"?"Season-inspired illustration":ref?.status==="league"?"League-inspired graphics":"Team colours — exact season unverified";
    const c=document.createElement("canvas");c.width=w;c.height=h;
    const ctx=c.getContext("2d");if(!ctx)throw new Error("Canvas is unavailable in this browser.");
    paintKitBackground(ctx,w,h,current);
    if(bg){const ratio=Math.max(w/bg.naturalWidth,h/bg.naturalHeight),bw=bg.naturalWidth*ratio,bh=bg.naturalHeight*ratio;ctx.drawImage(bg,(w-bw)/2,(h-bh)/2,bw,bh);}
    const dark=luminance(current.foreground)>.45;
    // Soft contrast veil preserves the fabric while keeping genuine letterforms legible.
    const veil=ctx.createLinearGradient(0,0,0,h);veil.addColorStop(0,dark?"rgba(0,0,0,.37)":"rgba(255,255,255,.38)");veil.addColorStop(.46,dark?"rgba(0,0,0,.17)":"rgba(255,255,255,.18)");veil.addColorStop(1,dark?"rgba(0,0,0,.36)":"rgba(255,255,255,.38)");ctx.fillStyle=veil;ctx.fillRect(0,0,w,h);
    if(bg||!contrastForKit(current)){ctx.save();ctx.fillStyle=dark?"rgba(0,0,0,.36)":"rgba(255,255,255,.38)";ctx.fillRect(0,0,w,h);ctx.restore();}
    ctx.fillStyle=current.foreground;ctx.textBaseline="top";ctx.font="bold 17px Arial";
    const title=team?team+" · "+options?.identity.season:options?.identity.name||"Football font";
    ctx.fillText(title.toUpperCase(),22,15,596);
    ctx.font="12px Arial";ctx.fillText(team?options?.identity.name||"":options?.identity.season||"",22,36,585);
    if(crest){ctx.fillStyle="rgba(255,255,255,.94)";ctx.beginPath();ctx.roundRect(w-65,11,49,49,8);ctx.fill();const k=Math.min(39/crest.naturalWidth,39/crest.naturalHeight);ctx.drawImage(crest,w-60+(39-crest.naturalWidth*k)/2,16+(39-crest.naturalHeight*k)/2,crest.naturalWidth*k,crest.naturalHeight*k);}
    const effect=options?.artwork.effect||"plain";
    drawText(ctx,font,subset(ALPHABET.slice(0,13)),45,62,630,40,current.foreground,effect);
    drawText(ctx,font,subset(ALPHABET.slice(13)),45,104,630,40,current.foreground,effect);
    drawText(ctx,font,subset(DIGITS.slice(0,5)),53,151,614,101,current.foreground,effect,crest);
    drawText(ctx,font,subset(DIGITS.slice(5)),53,257,614,101,current.foreground,effect,crest);
    watermark(ctx,w,h);
    ctx.fillStyle=current.foreground;
    let fx=22;ctx.font="bold 10px Arial";ctx.textBaseline="middle";
    for(const format of options?.artwork.formats||[]){ctx.strokeStyle=current.foreground;ctx.lineWidth=1;ctx.beginPath();ctx.roundRect(fx,370,39,21,3);ctx.stroke();ctx.textAlign="center";ctx.fillText(format,fx+19.5,381);fx+=44;}
    ctx.textAlign="right";ctx.globalAlpha=.78;ctx.font="bold 13px Arial";const brand="COLEFONTS",brandW=ctx.measureText(brand).width;ctx.textAlign="left";const bx=w-18-brandW;ctx.fillText("COLEF",bx,381);const ballX=bx+ctx.measureText("COLEF").width;const ballW=ctx.measureText("O").width;const ball=await loadImage("/images/colefonts-ball.webp").catch(()=>undefined);if(ball)ctx.drawImage(ball,ballX,375.5,ballW,11);else ctx.fillText("O",ballX,381);ctx.fillText("NTS",ballX+ballW,381);
    ctx.globalAlpha=1;
    const thumbnail=await new Promise<Blob>((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(new Error("Could not create preview image.")),"image/png"));
    return {thumbnail,backgroundStatus:status};
  };
  const main=await render(style);
  const slides=options&&includeSlides&&isPL(options.identity)?await Promise.all(PL_TEAMS.map(async team=>({...await render(kitReference(options.identity,team).style,team),team}))):undefined;
  const missing=ALPHABET.length+DIGITS.length-all.length;
  return {thumbnail:main.thumbnail,slides,metadata:{...style,text:ALPHABET,number:DIGITS,actualText:upper,actualNumber:digits,characters:all,glyphCount:all.length,version:PREVIEW_VERSION,watermarkStyle:PREVIEW_WATERMARK_STYLE,kitBackgroundVersion:KIT_BACKGROUND_VERSION,layoutVersion:12,artwork:options?.artwork,backgroundStatus:main.backgroundStatus},note:missing?missing+" unsupported characters omitted; no substitute glyphs used.":""};
}
