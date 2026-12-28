import type { Font as ParsedFont, Glyph } from "fontkit";
import type { PreviewStyle, PreviewMetadata } from "./content";

export type GeneratedPreview = { thumbnail: Blob; specimen: Blob; metadata: PreviewMetadata; note: string };
const UPPER = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const LOWER = "abcdefghijklmnopqrstuvwxyz";
const DIGITS = "0123456789";
const isHex=(s:string)=>/^#[0-9a-f]{6}$/i.test(s);
function luminance(hex:string){
  const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
  return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
}
export const contrastEnough=(bg:string,fg:string)=>isHex(bg)&&isHex(fg)&&(Math.max(luminance(bg),luminance(fg))+.05)/(Math.min(luminance(bg),luminance(fg))+.05)>=4.5;
function canvas(w:number,h:number){
  const c=document.createElement("canvas");c.width=w;c.height=h;
  const ctx=c.getContext("2d");if(!ctx)throw new Error("Canvas is unavailable in this browser.");
  return {c,ctx};
}
function png(c:HTMLCanvasElement):Promise<Blob>{
  return new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(new Error("Could not create preview image.")),"image/png"));
}
function safeGlyph(g:Glyph){
  return g.id>0 && Number.isFinite(g.bbox.minX)&&Number.isFinite(g.bbox.maxX)&&Number.isFinite(g.bbox.minY)&&Number.isFinite(g.bbox.maxY)&&g.path.commands.length>0;
}
function drawText(ctx:CanvasRenderingContext2D,font:ParsedFont,text:string,x:number,y:number,w:number,h:number,color:string){
  if(!text)return;
  // Render the actual vector outlines rather than browser font fallback.
  let cursor=0;let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  const items:{g:Glyph;ox:number;oy:number}[]=[];
  const run=font.layout(text);
  for(let i=0;i<run.glyphs.length;i++){
    const g=run.glyphs[i],p=run.positions[i], ox=cursor+p.xOffset,oy=p.yOffset;
    cursor+=p.xAdvance;
    // Missing or blank glyphs are never drawn as substitute typefaces.
    if(!safeGlyph(g))continue;
    const b=g.bbox;
    minX=Math.min(minX,ox+b.minX);maxX=Math.max(maxX,ox+b.maxX);minY=Math.min(minY,oy+b.minY);maxY=Math.max(maxY,oy+b.maxY);
    items.push({g,ox,oy});
  }
  if(!items.length)return;
  const width=Math.max(1,maxX-minX),height=Math.max(1,maxY-minY);
  const scale=Math.min(w/width,h/height);
  ctx.save();ctx.fillStyle=color;ctx.translate(x+(w-width*scale)/2-minX*scale,y+(h-height*scale)/2+maxY*scale);ctx.scale(scale,-scale);
  for(const {g,ox,oy} of items){ctx.save();ctx.translate(ox,oy);ctx.fill(new Path2D(g.path.toSVG()));ctx.restore();}
  ctx.restore();
}
function label(ctx:CanvasRenderingContext2D,text:string,x:number,y:number,color="#334155",size=21){
  ctx.save();ctx.fillStyle=color;ctx.font="600 "+size+"px system-ui, sans-serif";ctx.textBaseline="top";ctx.fillText(text,x,y);ctx.restore();
}
export async function generateFontPreviews(source:Blob,style:PreviewStyle):Promise<GeneratedPreview>{
  if(source.size===0||source.size>10*1024*1024)throw new Error("Choose a font file up to 10 MB.");
  if(!contrastEnough(style.background,style.foreground))throw new Error("Choose text and background colors with stronger contrast.");
  const {create}=await import("fontkit");
  const parsed=create(new Uint8Array(await source.arrayBuffer()));
  if(!parsed||!("glyphForCodePoint" in parsed))throw new Error("Upload an individual TTF, OTF, WOFF or WOFF2 font.");
  const font=parsed as ParsedFont;
  const glyphCache=new Map<number,boolean>();
  const supports=(ch:string)=>{
    const code=ch.codePointAt(0)!;
    if(!glyphCache.has(code)){
      let valid=false;
      try {valid=font.hasGlyphForCodePoint(code)&&safeGlyph(font.glyphForCodePoint(code));}catch{}
      glyphCache.set(code,valid);
    }
    return glyphCache.get(code)!;
  };
  const subset=(s:string)=>Array.from(s).filter(supports).join("");
  const upper=subset(UPPER),lower=subset(LOWER),digits=subset(DIGITS);
  const preferred="ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÑÒÓÔÕÖØŒÙÚÛÜÝŠŽàáâãäåæçèéêëìíîïñòóôõöøœùúûüýšž .,:;!?&@#%+-/()[]'’";
  const candidates=[...new Set([...Array.from(preferred),...font.characterSet.filter(cp=>cp>=32&&cp<=0x024f).slice(0,600).map(cp=>String.fromCodePoint(cp))])];
  const extras=candidates.filter(ch=>!UPPER.includes(ch)&&!LOWER.includes(ch)&&!DIGITS.includes(ch)&&!/^\s$/u.test(ch)&&supports(ch)).slice(0,80).join("");
  // Include other writing systems and mapped custom symbols, without creating enormous public images.
  const otherChars:string[]=[];
  for(const cp of font.characterSet){
    if(cp<=0x024f||cp>0x10ffff)continue;
    const ch=String.fromCodePoint(cp);
    if((!/[\p{C}\p{Z}]/u.test(ch)||/\p{Co}/u.test(ch))&&supports(ch)){
      otherChars.push(ch);
      if(otherChars.length>=80)break;
    }
  }
  const additional=otherChars.join("");
  const all=upper+lower+digits+extras+additional;
  if(!all)throw new Error("No supported visible characters could be rendered from this font.");
  const transliteration:Record<string,string>={"Ø":"O","ø":"o","Ł":"L","ł":"l","Đ":"D","đ":"d","Æ":"AE","æ":"ae","Œ":"OE","œ":"oe","ß":"ss"};
  const clean=(value:string)=>Array.from(value).map(ch=>{
    if(ch===" "||supports(ch))return ch;
    // Preserve a player's readable spelling when an uploaded font has no accented glyph.
    const latin=transliteration[ch]||ch.normalize("NFD").replace(/\p{M}/gu,"");
    return latin!==ch&&Array.from(latin).every(supports)?latin:"";
  }).join("").trim();
  const actualText=Array.from(clean(style.text)).slice(0,24).join("")||Array.from(upper||lower||extras||additional).slice(0,6).join("");
  const actualNumber=subset(style.number.replace(/[^0-9]/g,"")).slice(0,3)||digits.slice(0,2);
  const note=actualText!==style.text.trim()||actualNumber!==style.number.trim()?"Unavailable characters were omitted or replaced with available characters from this same font.":"";
  const {c:thumb,ctx:t}=canvas(900,650);
  t.fillStyle=style.background;t.fillRect(0,0,900,650);
  t.strokeStyle=style.foreground+"35";t.lineWidth=1;t.strokeRect(32,32,836,586);
  const letters=actualText||(!actualNumber?all.slice(0,8):"");
  if(actualNumber && letters){drawText(t,font,letters,95,84,710,114,style.foreground);drawText(t,font,actualNumber,120,215,660,365,style.foreground);}
  else drawText(t,font,actualNumber||letters,80,116,740,414,style.foreground);
  const groups:[string,string][]=[["Uppercase",upper],["Lowercase",lower],["Numbers",digits],["Accents & symbols",extras],["Other mapped glyphs",additional]].filter(x=>x[1]) as [string,string][];
  const columns=10, cellW=93,cellH=94;
  const height=92+groups.reduce((h,[,chars])=>h+47+Math.ceil(Array.from(chars).length/columns)*cellH+24,0)+18;
  const {c:sheet,ctx:s}=canvas(1000,height);
  s.fillStyle="#f7f9fc";s.fillRect(0,0,1000,height);
  label(s,"Character specimen",38,27,"#15263f",30);
  label(s,"Selected supported glyphs from the uploaded font",38,65,"#526179",17);
  let top=111;
  for(const [name,chars] of groups){
    label(s,name,38,top,"#15263f",23);top+=47;
    Array.from(chars).forEach((ch,i)=>{
      const x=35+(i%columns)*cellW,y=top+Math.floor(i/columns)*cellH;
      s.fillStyle="#ffffff";s.fillRect(x,y,cellW-7,cellH-7);
      s.strokeStyle="#dbe3ed";s.strokeRect(x+.5,y+.5,cellW-8,cellH-8);
      drawText(s,font,ch,x+10,y+8,cellW-27,cellH-34,"#18263c");
      label(s,ch,x+9,y+cellH-23,"#526179",12);
    });
    top+=Math.ceil(Array.from(chars).length/columns)*cellH+24;
  }
  const [thumbnail,specimen]=await Promise.all([png(thumb),png(sheet)]);
  if(thumbnail.size>5*1024*1024||specimen.size>5*1024*1024)throw new Error("The generated specimen exceeds the image size limit.");
  return {thumbnail,specimen,metadata:{...style,actualText,actualNumber,characters:all,glyphCount:Array.from(all).length},note};
}
