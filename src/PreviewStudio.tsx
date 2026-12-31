import {useEffect,useState} from "react";
import {Image as ImageIcon, RefreshCw, ShieldCheck} from "lucide-react";
import type {PreviewStyle} from "./content";
import {kitPatterns,type KitPattern} from "./homeKits";
import {generateFontPreviews,slideAssetKey,type GeneratedPreview,type PreviewOptions} from "./fontPreview";
import {FORMATS,PL_TEAMS,isPL,kitReference,type ArtworkSettings} from "./seasonKits";
export function PreviewStudio({source,style,onStyle,existing,onLoad,onReset,loading,disabled,options,onArtwork,onAsset,archive}:{
  source:Blob|null;style:PreviewStyle;onStyle:(s:PreviewStyle)=>void;existing?:string;
  onLoad?:()=>void;onReset:()=>void;loading:boolean;disabled:boolean;options:PreviewOptions;
  onArtwork:(a:ArtworkSettings)=>void;onAsset:(key:string,file:File|undefined)=>void;archive:boolean;
}){
  const [images,setImages]=useState<{url:string;team:string;status:string}[]>([]);
  const [index,setIndex]=useState(0);
  const [meta,setMeta]=useState<GeneratedPreview|null>(null);
  const [status,setStatus]=useState<"idle"|"generating"|"ready"|"error">("idle");
  const [error,setError]=useState("");
  const {identity,artwork,assets}=options;
  const ref=kitReference(identity);
  const optionsKey=JSON.stringify([identity,artwork,options.crestPaths]);
  useEffect(()=>{
    let active=true;const urls:string[]=[];
    setImages([]);setMeta(null);setIndex(0);setError("");
    if(!source){setStatus("idle");return;}
    setStatus("generating");
    const timer=window.setTimeout(()=>{
      generateFontPreviews(source,style,options).then(r=>{
        if(!active)return;
        const list=[{team:"Main preview",thumbnail:r.thumbnail,backgroundStatus:r.metadata.backgroundStatus||""},...(r.slides||[])];
        setImages(list.map(s=>{const url=URL.createObjectURL(s.thumbnail);urls.push(url);return {url,team:s.team,status:s.backgroundStatus};}));
        setMeta(r);setStatus("ready");
      }).catch(e=>{if(active){setError(e instanceof Error?e.message:"Could not generate preview.");setStatus("error");}});
    },250);
    return ()=>{active=false;window.clearTimeout(timer);urls.forEach(url=>URL.revokeObjectURL(url));};
  },[source,style,optionsKey,assets]);
  const patch=(changes:Partial<PreviewStyle>)=>{onArtwork({...artwork,manual:true});onStyle({...style,...changes});};
  const uploadControl=(key:string,label:string)=><label>{label}<input key={key+(!assets[key]?"-empty":"-chosen")} type="file" accept="image/png,image/jpeg,image/webp" disabled={disabled} onChange={e=>{const file=e.target.files?.[0];if(file)onAsset(key,file)}}/>{assets[key]&&<button type="button" className="under" disabled={disabled} onClick={()=>onAsset(key,undefined)}>Use automatic artwork</button>}</label>;
  return <section className="preview-studio">
    <div className="row"><div><h3>Season-matched font preview</h3><p>Genuine A–Z and 0–9 with one subtle, permanent watermark.</p></div><ShieldCheck size={23}/></div>
    {!source&&onLoad&&<button className="under preview-regenerate" type="button" onClick={onLoad} disabled={loading||disabled}><RefreshCw size={16}/> {loading?"Loading font…":"Generate from stored font"}</button>}
    <p className="field-note">{assets["main-background"]?"Custom background selected.":ref.patternNote}{ref.reference&&<> · <a href={ref.reference} target="_blank" rel="noreferrer">Season reference</a></>}</p>
    <div className="preview-controls">
      <label>Background<input type="color" aria-label="Preview background" disabled={disabled} value={style.background} onChange={e=>patch({background:e.target.value})}/></label>
      <label>Kit pattern<select aria-label="Home kit pattern" disabled={disabled} value={style.kitPattern||"plain"} onChange={e=>patch({kitPattern:e.target.value as KitPattern})}>{kitPatterns.map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
      <label>Accent<input type="color" aria-label="Kit accent color" disabled={disabled} value={style.accent||style.background} onChange={e=>patch({accent:e.target.value})}/></label>
      <label>Letter color<input type="color" aria-label="Preview letter color" disabled={disabled} value={style.foreground} onChange={e=>patch({foreground:e.target.value})}/></label>
    </div>
    <button type="button" className="under" disabled={disabled} onClick={onReset}>Reset to season defaults</button>
    {uploadControl("main-background","Custom season background (optional)")}
    {uploadControl("main-crest","Custom club / country / league crest (optional)")}
    {!assets["main-crest"]&&!options.crestPaths?.main&&!ref.crest&&<p className="sample-note">No verified crest for this collection yet. Upload its correct crest to show it on the specimen and inside digits.</p>}
    <p className="field-note">Use a licensed flat jersey-texture photo or artwork for an exact design. Unverified seasons use team colours only. The reference-based textures are illustrations.</p>
    <label>Number finish<select disabled={disabled} value={artwork.effect} onChange={e=>onArtwork({...artwork,effect:e.target.value as ArtworkSettings["effect"]})}><option value="plain">Original glyphs</option><option value="print">Subtle printed texture</option><option value="outline">Internal outline</option></select></label>
    <div className="preview-formats"><span>Included font formats {archive?"(select only what is in your archive)":"(detected from the original file)"}</span>{FORMATS.map(f=><label className="check-label" key={f}><input type="checkbox" disabled={disabled||!archive} checked={artwork.formats.includes(f)} onChange={e=>onArtwork({...artwork,formats:e.target.checked?[...artwork.formats,f]:artwork.formats.filter(v=>v!==f)})}/>{f}</label>)}</div>
    {isPL(identity)&&<details className="preview-team-assets"><summary>Premier League — six club slides</summary><p className="field-note">The same league font is used throughout. For a precise season match, upload a flat home-kit background for any club that needs one.</p>{PL_TEAMS.map(team=><div key={team}><strong>{team}</strong><p className="field-note">{kitReference(identity,team).patternNote}</p>{uploadControl(slideAssetKey(team)+"-background","Club kit background")}{uploadControl(slideAssetKey(team)+"-crest","Club crest override")}</div>)}</details>}
    {status==="generating"&&<p role="status">Rendering protected previews…</p>}
    {status==="error"&&<p className="demo error" role="alert">{error}</p>}
    {images.length? <><div className="preview-generated protected-generated"><img src={images[index]?.url||images[0].url} alt="Watermarked alphabet and digit preview"/></div>{images.length>1&&<label>Preview slide<select value={index} onChange={e=>setIndex(Number(e.target.value))}>{images.map((s,i)=><option key={s.team} value={i}>{s.team}</option>)}</select></label>}<p className="field-note">{images[index]?.status} · {meta?.metadata.glyphCount} supported characters. {meta?.note}</p></>:
      !source&&existing?<div className="preview-generated protected-generated"><img src={existing} alt="Current protected preview"/></div>:
      <div className="preview-studio-empty"><ImageIcon size={35}/><span>{source?"Preview will appear here":"Load a font to generate a protected preview."}</span></div>}
  </section>;
}
