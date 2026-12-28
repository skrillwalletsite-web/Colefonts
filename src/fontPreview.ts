import type { Font as ParsedFont, Glyph } from "fontkit";
import type { PreviewStyle, PreviewMetadata } from "./content";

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
// The watermark is drawn into the actual image AFTER glyphs, not a removable HTML overlay.
// Staggered diagonal repetitions cover all regions including the numbers.
function watermark(ctx:CanvasRenderingContext2D,w:number,h:number) {
  ctx.save();
  ctx.translate(w/2,h/2);ctx.rotate(-Math.PI/7);
  ctx.font="800 23px Arial, sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";
  ctx.lineJoin="round";ctx.lineWidth=2.3;
  for(let row=-7;row<=7;row++){
    for(let col=-5;col<=5;col++){
      const x=col*158+(row%2)*79,y=row*57;
      ctx.strokeStyle="rgba(0,0,0,.45)";ctx.strokeText("COLEFONTS",x,y);
      ctx.fillStyle="rgba(255,255,255,.48)";ctx.fillText("COLEFONTS",x,y);
    }
  }
  ctx.restore();
}
export async function generateFontPreviews(source:Blob,style:PreviewStyle):Promise<GeneratedPreview>{
  if(source.size===0||source.size>10*1024*1024)throw new Error("Choose a font file up to 10 MB.");
  if(!contrastEnough(style.background,style.foreground))throw new Error("Choose text and background colors with stronger contrast.");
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
  ctx.fillStyle=style.background;ctx.fillRect(0,0,w,h);
  ctx.strokeStyle=style.foreground+"50";ctx.lineWidth=1;ctx.strokeRect(20,20,w-40,h-40);
  const rows=[subset(ALPHABET.slice(0,13)),subset(ALPHABET.slice(13)),digits].filter(Boolean);
  const rowH=320/rows.length;
  rows.forEach((row,i)=>drawText(ctx,font,row,42,65+i*rowH,636,rowH-19,style.foreground));
  watermark(ctx,w,h);
  const thumbnail=await new Promise<Blob>((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(new Error("Could not create preview image.")),"image/png"));
  const missing=ALPHABET.length+DIGITS.length-all.length;
  return {thumbnail,metadata:{...style,text:ALPHABET,number:DIGITS,actualText:upper,actualNumber:digits,characters:all,glyphCount:all.length,version:PREVIEW_VERSION},note:missing?missing+" unsupported characters omitted; no substitute glyphs used.":""};
}
