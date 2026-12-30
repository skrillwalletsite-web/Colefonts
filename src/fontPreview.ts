import type { Font as ParsedFont, Glyph } from "fontkit";
import { KIT_BACKGROUND_VERSION, isKitColor, patternTouchesGlyphs } from "./homeKits";
import { PREVIEW_WATERMARK_STYLE, type PreviewStyle, type PreviewMetadata } from "./content";

export const PREVIEW_VERSION = 4;
export const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
export const DIGITS = "0123456789";
export type GeneratedPreview = { thumbnail: Blob; metadata: PreviewMetadata; note: string };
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
function drawText(ctx:CanvasRenderingContext2D,font:ParsedFont,text:string,x:number,y:number,w:number,h:number,color:string){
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
  for(const {g,ox,oy} of items){ctx.save();ctx.translate(ox,oy);ctx.fill(new Path2D(g.path.toSVG()));ctx.restore();}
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
export async function generateFontPreviews(source:Blob,style:PreviewStyle):Promise<GeneratedPreview>{
  if(source.size===0||source.size>10*1024*1024)throw new Error("Choose a font file up to 10 MB.");
  if(!contrastForKit(style))throw new Error("Choose lettering that contrasts with the base and stripe colors.");
  const {create}=await import("fontkit");
  const parsed=create(new Uint8Array(await source.arrayBuffer()));
  if(!parsed||!("glyphForCodePoint" in parsed))throw new Error("Upload an individual TTF, OTF, WOFF or WOFF2 font.");
  const font=parsed as ParsedFont;
  const subset=(s:string)=>Array.from(s).filter(ch=>{
    try {const cp=ch.codePointAt(0)!;return font.hasGlyphForCodePoint(cp)&&safeGlyph(font.glyphForCodePoint(cp));}catch{return false;}
  }).join("");
  const upper=subset(ALPHABET),digits=subset(DIGITS),all=upper+digits;
  if(!all)throw new Error("This font does not have visible uppercase A–Z or 0–9 characters.");
  // Keep the public raster modest in resolution; never provide raw vectors or a full font file as preview.
  const w=720,h=450,c=document.createElement("canvas");c.width=w;c.height=h;
  const ctx=c.getContext("2d");if(!ctx)throw new Error("Canvas is unavailable in this browser.");
  paintKitBackground(ctx,w,h,style);
  const rows=[subset(ALPHABET.slice(0,13)),subset(ALPHABET.slice(13)),digits].filter(Boolean);
  const rowH=320/rows.length;
  rows.forEach((row,i)=>drawText(ctx,font,row,42,65+i*rowH,636,rowH-19,style.foreground));
  watermark(ctx,w,h);
  const thumbnail=await new Promise<Blob>((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(new Error("Could not create preview image.")),"image/png"));
  const missing=ALPHABET.length+DIGITS.length-all.length;
  return {thumbnail,metadata:{...style,text:ALPHABET,number:DIGITS,actualText:upper,actualNumber:digits,characters:all,glyphCount:all.length,version:PREVIEW_VERSION,watermarkStyle:PREVIEW_WATERMARK_STYLE,kitBackgroundVersion:KIT_BACKGROUND_VERSION},note:missing?missing+" unsupported characters omitted; no substitute glyphs used.":""};
}
