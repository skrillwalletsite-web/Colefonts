import { useEffect,useState,type FormEvent } from "react";
import { Plus, Search, Eye, EyeOff, Pencil } from "lucide-react";
import { supabase } from "./supabaseClient";
import { leagues, leagueName, adminLeagueName, isNationalCollection, isLeagueWideCategory, defaultPreviewStyle, findPlayerPreset, type PreviewStyle, type LeagueId } from "./content";
import { ClubCrest } from "./ClubCrest";
import { clubRegions } from "./content";
import { loadCollections, sameCollection, collectionRegion, collectionPreview, type CollectionRow } from "./catalogue";
import {contrastEnough} from "./fontPreview";
const errorText=(e:unknown)=>e instanceof Error?e.message:typeof e==="object"&&e&&"message" in e?String(e.message):"Request failed.";
export function CollectionAdmin({onChanged}:{onChanged:()=>void}) {
  const [rows,setRows]=useState<CollectionRow[]>([]);
  const [league,setLeague]=useState<LeagueId>("premier-league");
  const [query,setQuery]=useState("");
  const [status,setStatus]=useState("all");
  const [limit,setLimit]=useState(40);
  const [newName,setNewName]=useState("");
  const [newRegion,setNewRegion]=useState("");
  const [regionFilter,setRegionFilter]=useState("all");
  const [editing,setEditing]=useState<CollectionRow|null>(null);
  const [editRegion,setEditRegion]=useState("");
  const [editPreview,setEditPreview]=useState<PreviewStyle>(defaultPreviewStyle("club",""));
  const [resetPreview,setResetPreview]=useState(false);
  const [crest,setCrest]=useState<File|null>(null);
  const [useDefault,setUseDefault]=useState(false);
  const [busy,setBusy]=useState<string|null>(null);
  const [loading,setLoading]=useState(true);
  const [notice,setNotice]=useState("");
  const [error,setError]=useState("");
  useEffect(()=>{
    let active=true;
    loadCollections(true).then(r=>{if(active)setRows(r)}).catch(e=>{if(active)setError(errorText(e))}).finally(()=>{if(active)setLoading(false)});
    return()=>{active=false};
  },[]);
  const selected=rows.filter(r=>r.league===league);
  const normalize=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  const regionOptions=[...new Set([...clubRegions,...rows.filter(r=>r.league==="club").map(collectionRegion)])];
  const filtered=selected.filter(r=>(status==="all"||(status==="visible"?r.enabled:!r.enabled))&&(league!=="club"||regionFilter==="all"||collectionRegion(r)===regionFilter)&&normalize(r.name).includes(normalize(query.trim())));
  const visibleCount=selected.filter(r=>r.enabled).length;
  async function toggle(r:CollectionRow) {
    setBusy(r.league+":"+r.normalized_name);setError("");setNotice("");
    try {
      const {data,error}=await supabase.from("catalogue_collections").update({enabled:!r.enabled}).eq("league",r.league).eq("normalized_name",r.normalized_name).select("*").single();
      if(error)throw error;
      setRows(prev=>prev.map(x=>x.league===r.league&&x.normalized_name===r.normalized_name?data as CollectionRow:x));
      setNotice(r.name+(r.enabled?" is now hidden from the store.":" is now visible in the store."));
      onChanged();
    } catch(e){setError(errorText(e));}finally{setBusy(null);}
  }
  async function setCategoryVisibility(enabled:boolean) {
    if(!selected.length||!confirm((enabled?"Show":"Hide")+" every collection under "+leagueName(league)+"? Individual font publish settings will be preserved."))return;
    const target=league;
    setBusy("bulk");setError("");setNotice("");
    try {
      const {data,error}=await supabase.from("catalogue_collections").update({enabled}).eq("league",target).select("*");
      if(error)throw error;
      if(!data?.length)throw new Error("No collections were updated.");
      const changed=new Map((data as CollectionRow[]).map(r=>[r.normalized_name,r]));
      setRows(prev=>prev.map(r=>r.league===target?(changed.get(r.normalized_name)||r):r));
      setNotice(data.length+" collections "+(enabled?"shown.":"hidden."));onChanged();
    }catch(e){setError(errorText(e));}finally{setBusy(null);}
  }
  async function add(e:FormEvent) {
    e.preventDefault();setError("");setNotice("");
    const name=newName.trim();
    if(!name||name.length>100){setError("Enter a collection name up to 100 characters.");return;}
    if(selected.some(r=>sameCollection(r.name,name))){setError("This collection already exists. Use its visibility switch.");return;}
    if(league==="club"&&!newRegion.trim()){setError("Enter the club's country.");return;}
    setBusy("add");
    try{
      const {data,error}=await supabase.from("catalogue_collections").insert({league,name,enabled:true,...(league==="club"?{club_region:newRegion.trim()}:{})}).select("*").single();
      if(error)throw error;
      setRows(prev=>[...prev,data as CollectionRow].sort((a,b)=>a.name.localeCompare(b.name)));
      setNewName("");setNewRegion("");setQuery("");setStatus("all");setNotice(name+" collection added.");onChanged();
    }catch(e){setError(errorText(e));}finally{setBusy(null);}
  }
  function editClub(row:CollectionRow){
    setEditing(row);setEditRegion(collectionRegion(row));setEditPreview(collectionPreview(row));setResetPreview(false);setCrest(null);setUseDefault(false);setError("");setNotice("");
  }
  async function saveClub(e:FormEvent){
    e.preventDefault();
    if(!editing||(editing.league==="club"&&!editRegion.trim()))return;
    if(!editPreview.text.trim()||editPreview.text.trim().length>24||!/^\d{1,3}$/.test(editPreview.number)||!contrastEnough(editPreview.background,editPreview.foreground)){setError("Enter a name, 1–3 digit shirt number and contrasting colors.");return;}
    if(crest&&(!["image/png","image/jpeg","image/webp"].includes(crest.type)||crest.size>2*1024*1024||crest.size===0)){setError("Use a JPG, PNG or WebP crest up to 2 MB.");return;}
    setBusy("edit");setError("");setNotice("");
    let path:string|undefined;
    try {
      if(crest){
        path="club-crests/"+crypto.randomUUID()+"."+ (crest.type==="image/png"?"png":crest.type==="image/webp"?"webp":"jpg");
        const {error}=await supabase.storage.from("font-covers").upload(path,crest,{upsert:false});if(error)throw error;
      }
      const {data,error}=await supabase.from("catalogue_collections").update({...(editing.league==="club"?{club_region:editRegion.trim(),crest_path:path||(useDefault?null:editing.crest_path||null)}:{}),preview_style:resetPreview?null:{...editPreview,text:editPreview.text.trim()}}).eq("league",editing.league).eq("normalized_name",editing.normalized_name).select("*").single();
      if(error)throw error;
      setRows(prev=>prev.map(r=>r.league===editing.league&&r.normalized_name===editing.normalized_name?data as CollectionRow:r));
      setEditing(null);setNotice("Collection details and preview defaults updated. Existing generated images stay unchanged.");
      onChanged();
      // Custom uploads have unique paths; we intentionally keep prior images for recoverability.
    }catch(e){if(path)await supabase.storage.from("font-covers").remove([path]);setError(errorText(e));}finally{setBusy(null);}
  }
  return <section className="collection-admin">
    <div className="manage-form collection-toolbar">
      <div><h2>Manage collections</h2><p>Turn any club, country or World Cup collection on or off. Hidden collections and their fonts are removed from the public catalogue, while your files, prices and publish settings are kept.</p></div>
      <label>Category<select aria-label="Collection category" disabled={busy!==null} value={league} onChange={e=>{setLeague(e.target.value as LeagueId);setQuery("");setStatus("all");setNewName("");setNewRegion("");setRegionFilter("all");setEditing(null);setLimit(40);setNotice("")}}>{leagues.map(l=><option key={l.id} value={l.id}>{adminLeagueName(l.id)}</option>)}</select></label>
      <div className="collection-metrics"><div><strong>{selected.length}</strong><span>Total collections</span></div><div><strong>{visibleCount}</strong><span>Visible</span></div><div><strong>{selected.length-visibleCount}</strong><span>Hidden</span></div></div>
      <div className="collection-bulk"><button className="under" disabled={busy!==null||loading||visibleCount===selected.length} onClick={()=>setCategoryVisibility(true)}>Show all in category</button><button className="under" disabled={busy!==null||loading||visibleCount===0} onClick={()=>setCategoryVisibility(false)}>Hide all in category</button></div>
      {isLeagueWideCategory(league)?<p className="field-note">New uploads use the League-wide collection. Older club rows are retained for previous uploads; manage new teams in Club Fonts.</p>:<form className="collection-add" onSubmit={add}><label>{league==="world-cup"?"Add World Cup collection / team":league==="country"?"Add national team / country":"Add club or collection"}<input required maxLength={100} placeholder={isNationalCollection(league)?"Country / collection name":"Club name"} value={newName} onChange={e=>setNewName(e.target.value)}/></label>{league==="club"&&<label>Club country<input maxLength={80} required list="club-regions" value={newRegion} onChange={e=>setNewRegion(e.target.value)} placeholder="e.g. England"/><datalist id="club-regions">{regionOptions.map(r=><option value={r} key={r}/>)}</datalist></label>}<button className="cta" disabled={busy!==null||loading}><Plus size={18}/> Add collection</button></form>}
    </div>
    <div className="manage-list collection-list">
      <h2>{leagueName(league)}</h2>
      <div className="collection-filters"><div className="admin-search"><Search size={18}/><input type="search" aria-label="Search collections" placeholder={isNationalCollection(league)?"Search countries / teams…":"Search clubs…"} value={query} onChange={e=>{setQuery(e.target.value);setLimit(40)}}/></div><select aria-label="Filter by visibility" value={status} onChange={e=>{setStatus(e.target.value);setLimit(40)}}><option value="all">All visibility</option><option value="visible">Visible</option><option value="hidden">Hidden</option></select></div>
      {league==="club"&&<label>Club country<select aria-label="Filter clubs by country" value={regionFilter} onChange={e=>{setRegionFilter(e.target.value);setLimit(40)}}><option value="all">All countries</option>{regionOptions.map(r=><option key={r}>{r}</option>)}</select></label>}
      {editing&&<form className="club-edit-form" onSubmit={saveClub}>
        <div className="row"><h3>Edit {editing.name}</h3><button type="button" className="under" disabled={busy!==null} onClick={()=>setEditing(null)}>Cancel</button></div>
        {editing.league==="club"&&<><ClubCrest club={editing}/><label>Club country<input maxLength={80} required value={editRegion} onChange={e=>setEditRegion(e.target.value)}/></label><label>Upload replacement crest<input aria-label="Club crest file" type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{setCrest(e.target.files?.[0]||null);setUseDefault(false);}}/></label>{editing.crest_path&&<label className="check-label"><input type="checkbox" checked={useDefault} onChange={e=>{setUseDefault(e.target.checked);setCrest(null);}}/> Use bundled crest instead</label>}</>}
        <h3>Default player preview</h3>
        <p className="field-note">Used for new font uploads. Change the example for a particular season when uploading. {findPlayerPreset(editing.league,editing.name)?.reference||"Set your own example for this collection."}</p>
        <div className="collection-player-example" style={{background:editPreview.background,color:editPreview.foreground}}><strong>{editPreview.text}</strong><b>{editPreview.number}</b></div>
        <div className="preview-controls">
          <label>Default player name<input aria-label="Default player name" required maxLength={24} value={editPreview.text} onChange={e=>{setResetPreview(false);setEditPreview(s=>({...s,text:e.target.value}));}}/></label>
          <label>Default shirt number<input aria-label="Default shirt number" required inputMode="numeric" maxLength={3} pattern="[0-9]{1,3}" value={editPreview.number} onChange={e=>{setResetPreview(false);setEditPreview(s=>({...s,number:e.target.value.replace(/[^0-9]/g,"")}));}}/></label>
          <label>Background<input aria-label="Default background" type="color" value={editPreview.background} onChange={e=>{setResetPreview(false);setEditPreview(s=>({...s,background:e.target.value}));}}/></label>
          <label>Text color<input aria-label="Default text color" type="color" value={editPreview.foreground} onChange={e=>{setResetPreview(false);setEditPreview(s=>({...s,foreground:e.target.value}));}}/></label>
        </div>
        <button type="button" className="under" onClick={()=>{setEditPreview(defaultPreviewStyle(editing.league,editing.name));setResetPreview(true)}}>Reset to bundled example</button>
        <button className="cta" disabled={busy!==null}>Save {editing.league==="club"?"club":"collection"}</button>
      </form>}
      {notice && <p className="status-note" role="status">{notice}</p>}{error && <p className="demo error" role="alert">{error}</p>}
      {loading?<p>Loading collections…</p>:!filtered.length?<p className="empty-state">No collections match.</p>:<div className="collection-rows">{filtered.slice(0,limit).map(r=><div className="collection-row" key={r.league+":"+r.normalized_name}><div className="collection-row-label">{r.league==="club"&&r.name!=="League-wide"&&<ClubCrest club={r}/>}<div><strong>{r.name}</strong>{r.league==="club"&&<span className="field-note">{collectionRegion(r)}</span>}<span className="field-note">{collectionPreview(r).text} · {collectionPreview(r).number}</span><span className={r.enabled?"visibility-on":"visibility-off"}>{r.enabled?<Eye size={15}/>:<EyeOff size={15}/>} {r.enabled?"Visible":"Hidden"}</span></div></div><div className="collection-row-actions">{<button className="under" aria-label={"Edit "+r.name} disabled={busy!==null} onClick={()=>editClub(r)}><Pencil size={16}/></button>}<button className="visibility-switch" role="switch" aria-label={r.name+" visibility"} aria-checked={r.enabled} disabled={busy!==null} onClick={()=>toggle(r)}><span/></button></div></div>)}</div>}
      {filtered.length>limit&&<button className="under directory-more" onClick={()=>setLimit(n=>n+60)}>Show more ({filtered.length-limit} remaining)</button>}
    </div>
  </section>;
}
