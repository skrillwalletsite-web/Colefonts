import {useEffect,useState} from "react";
import {Image as ImageIcon, RefreshCw} from "lucide-react";
import type {PreviewStyle} from "./content";
import {generateFontPreviews, type GeneratedPreview} from "./fontPreview";
export function PreviewStudio({source,style,onStyle,existing,existingSpecimen,onLoad,onReset,loading,disabled}:{
  source:Blob|null;style:PreviewStyle;onStyle:(s:PreviewStyle)=>void;
  existing?:string;existingSpecimen?:string;onLoad?:()=>void;onReset:()=>void;
  loading:boolean;disabled:boolean;
}){
  const [images,setImages]=useState<{thumbnail:string;specimen:string;meta:GeneratedPreview["metadata"];note:string}|null>(null);
  const [status,setStatus]=useState<"idle"|"generating"|"ready"|"error">("idle");
  const [error,setError]=useState("");
  useEffect(()=>{
    let active=true;let urls:string[]=[];
    setImages(null);setError("");
    if(!source){setStatus("idle");return;}
    setStatus("generating");
    const timer=window.setTimeout(()=>{
      generateFontPreviews(source,style).then(r=>{
        if(!active)return;
        urls=[URL.createObjectURL(r.thumbnail),URL.createObjectURL(r.specimen)];
        setImages({thumbnail:urls[0],specimen:urls[1],meta:r.metadata,note:r.note});setStatus("ready");
      }).catch(e=>{if(active){setError(e instanceof Error?e.message:"Could not generate previews.");setStatus("error");}});
    },180);
    return ()=>{active=false;window.clearTimeout(timer);urls.forEach(u=>URL.revokeObjectURL(u));};
  },[source,style.text,style.number,style.background,style.foreground]);
  const patch=(changes:Partial<PreviewStyle>)=>onStyle({...style,...changes});
  return <section className="preview-studio">
    <div className="row"><div><h3>Automatic font preview</h3><p>Actual glyphs, rendered as images. Your premium font file stays private.</p></div><ImageIcon size={23}/></div>
    {!source&&onLoad&&<button className="under preview-regenerate" type="button" onClick={onLoad} disabled={loading||disabled}><RefreshCw size={16}/> {loading?"Loading font…":"Generate from stored font"}</button>}
    <div className="preview-controls">
      <label>Player / preview name<input maxLength={24} disabled={disabled||(!source&&!!onLoad)} value={style.text} onChange={e=>patch({text:e.target.value})}/></label>
      <label>Shirt / preview number<input maxLength={3} inputMode="numeric" disabled={disabled||(!source&&!!onLoad)} value={style.number} onChange={e=>patch({number:e.target.value.replace(/[^0-9]/g,"")})}/></label>
      <label>Background<input type="color" aria-label="Preview background" disabled={disabled||(!source&&!!onLoad)} value={style.background} onChange={e=>patch({background:e.target.value})}/></label>
      <label>Letter color<input type="color" aria-label="Preview letter color" disabled={disabled||(!source&&!!onLoad)} value={style.foreground} onChange={e=>patch({foreground:e.target.value})}/></label>
    </div>
    <button type="button" className="under" disabled={disabled||(!source&&!!onLoad)} onClick={onReset}>Use team default name, number & colors</button>
    {status==="generating"&&<p role="status">Reading font and drawing supported characters…</p>}
    {status==="error"&&<p className="demo error" role="alert">{error}</p>}
    {images?<><div className="preview-generated"><img src={images.thumbnail} alt="Generated font thumbnail"/><img src={images.specimen} alt="Generated character specimen"/></div><p className="field-note">{images.meta.glyphCount} supported preview characters. {images.note}</p></>:
      !source&&existing?<div className="preview-generated"><img src={existing} alt="Current font thumbnail"/>{existingSpecimen&&<img src={existingSpecimen} alt="Current character specimen"/>}</div>:
      <div className="preview-studio-empty"><ImageIcon size={35}/><span>{source?"Preview will appear here":"Choose a font file to generate its preview."}</span></div>}
  </section>;
}
