import {useEffect,useState} from "react";
import {Image as ImageIcon, RefreshCw, ShieldCheck} from "lucide-react";
import type {PreviewStyle} from "./content";
import {kitPatterns,type KitPattern} from "./homeKits";
import {generateFontPreviews, type GeneratedPreview} from "./fontPreview";
export function PreviewStudio({source,style,onStyle,existing,onLoad,onReset,loading,disabled}:{
  source:Blob|null;style:PreviewStyle;onStyle:(s:PreviewStyle)=>void;existing?:string;
  onLoad?:()=>void;onReset:()=>void;loading:boolean;disabled:boolean;
}){
  const [image,setImage]=useState<{url:string;meta:GeneratedPreview["metadata"];note:string}|null>(null);
  const [status,setStatus]=useState<"idle"|"generating"|"ready"|"error">("idle");
  const [error,setError]=useState("");
  useEffect(()=>{
    let active=true;let url:string|undefined;
    setImage(null);setError("");
    if(!source){setStatus("idle");return;}
    setStatus("generating");
    const timer=window.setTimeout(()=>{
      generateFontPreviews(source,style).then(r=>{
        if(!active)return;
        url=URL.createObjectURL(r.thumbnail);
        setImage({url,meta:r.metadata,note:r.note});setStatus("ready");
      }).catch(e=>{if(active){setError(e instanceof Error?e.message:"Could not generate preview.");setStatus("error");}});
    },180);
    return ()=>{active=false;window.clearTimeout(timer);if(url)URL.revokeObjectURL(url);};
  },[source,style.background,style.foreground,style.accent,style.kitPattern]);
  const patch=(changes:Partial<PreviewStyle>)=>onStyle({...style,...changes});
  return <section className="preview-studio">
    <div className="row"><div><h3>Protected A–Z & 0–9 preview</h3><p>Actual glyphs with a permanent COLEFONTS watermark. No custom name or number.</p></div><ShieldCheck size={23}/></div>
    {!source&&onLoad&&<button className="under preview-regenerate" type="button" onClick={onLoad} disabled={loading||disabled}><RefreshCw size={16}/> {loading?"Loading font…":"Generate from stored font"}</button>}
    <div className="preview-controls">
      <label>Background<input type="color" aria-label="Preview background" disabled={disabled||(!source&&!!onLoad)} value={style.background} onChange={e=>patch({background:e.target.value})}/></label>
      <label>Home kit pattern<select aria-label="Home kit pattern" disabled={disabled||(!source&&!!onLoad)} value={style.kitPattern||"plain"} onChange={e=>patch({kitPattern:e.target.value as KitPattern})}>{kitPatterns.map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
      <label>Accent<input type="color" aria-label="Kit accent color" disabled={disabled||(!source&&!!onLoad)} value={style.accent||style.background} onChange={e=>patch({accent:e.target.value})}/></label>
      <label>Letter color<input type="color" aria-label="Preview letter color" disabled={disabled||(!source&&!!onLoad)} value={style.foreground} onChange={e=>patch({foreground:e.target.value})}/></label>
    </div>
    <button type="button" className="under" disabled={disabled||(!source&&!!onLoad)} onClick={onReset}>Use home kit defaults</button>
    {status==="generating"&&<p role="status">Reading font and applying watermark…</p>}
    {status==="error"&&<p className="demo error" role="alert">{error}</p>}
    {image?<><div className="preview-generated protected-generated"><img src={image.url} alt="Watermarked alphabet and digit preview"/></div><p className="field-note">{image.meta.glyphCount} supported characters. {image.note}</p></>:
      !source&&existing?<div className="preview-generated protected-generated"><img src={existing} alt="Current protected preview"/></div>:
      <div className="preview-studio-empty"><ImageIcon size={35}/><span>{source?"Preview will appear here":"Load a font to generate a protected preview."}</span></div>}
  </section>;
}
