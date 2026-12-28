import { useEffect,useState,type FormEvent } from "react";
import { Plus, Search, Eye, EyeOff } from "lucide-react";
import { supabase } from "./supabaseClient";
import { leagues, leagueName, adminLeagueName, isNationalCollection, type LeagueId } from "./content";
import { loadCollections, sameCollection, type CollectionRow } from "./catalogue";
const errorText=(e:unknown)=>e instanceof Error?e.message:typeof e==="object"&&e&&"message" in e?String(e.message):"Request failed.";
export function CollectionAdmin({onChanged}:{onChanged:()=>void}) {
  const [rows,setRows]=useState<CollectionRow[]>([]);
  const [league,setLeague]=useState<LeagueId>("premier-league");
  const [query,setQuery]=useState("");
  const [status,setStatus]=useState("all");
  const [limit,setLimit]=useState(40);
  const [newName,setNewName]=useState("");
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
  const filtered=selected.filter(r=>(status==="all"||(status==="visible"?r.enabled:!r.enabled))&&normalize(r.name).includes(normalize(query.trim())));
  const visibleCount=selected.filter(r=>r.enabled).length;
  async function toggle(r:CollectionRow) {
    setBusy(r.league+":"+r.normalized_name);setError("");setNotice("");
    try {
      const {data,error}=await supabase.from("catalogue_collections").update({enabled:!r.enabled}).eq("league",r.league).eq("normalized_name",r.normalized_name).select("league,name,normalized_name,enabled").single();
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
      const {data,error}=await supabase.from("catalogue_collections").update({enabled}).eq("league",target).select("league,name,normalized_name,enabled");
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
    setBusy("add");
    try{
      const {data,error}=await supabase.from("catalogue_collections").insert({league,name,enabled:true}).select("league,name,normalized_name,enabled").single();
      if(error)throw error;
      setRows(prev=>[...prev,data as CollectionRow].sort((a,b)=>a.name.localeCompare(b.name)));
      setNewName("");setQuery("");setStatus("all");setNotice(name+" collection added.");onChanged();
    }catch(e){setError(errorText(e));}finally{setBusy(null);}
  }
  return <section className="collection-admin">
    <div className="manage-form collection-toolbar">
      <div><h2>Manage collections</h2><p>Turn any club, country or World Cup collection on or off. Hidden collections and their fonts are removed from the public catalogue, while your files, prices and publish settings are kept.</p></div>
      <label>Category<select aria-label="Collection category" disabled={busy!==null} value={league} onChange={e=>{setLeague(e.target.value as LeagueId);setQuery("");setStatus("all");setNewName("");setLimit(40);setNotice("")}}>{leagues.map(l=><option key={l.id} value={l.id}>{adminLeagueName(l.id)}</option>)}</select></label>
      <div className="collection-metrics"><div><strong>{selected.length}</strong><span>Total collections</span></div><div><strong>{visibleCount}</strong><span>Visible</span></div><div><strong>{selected.length-visibleCount}</strong><span>Hidden</span></div></div>
      <div className="collection-bulk"><button className="under" disabled={busy!==null||loading||visibleCount===selected.length} onClick={()=>setCategoryVisibility(true)}>Show all</button><button className="under" disabled={busy!==null||loading||visibleCount===0} onClick={()=>setCategoryVisibility(false)}>Hide all</button></div>
      <form className="collection-add" onSubmit={add}><label>{league==="world-cup"?"Add World Cup collection / team":league==="country"?"Add national team / country":"Add club or collection"}<input required maxLength={100} placeholder={isNationalCollection(league)?"Country / collection name":"Club name"} value={newName} onChange={e=>setNewName(e.target.value)}/></label><button className="cta" disabled={busy!==null||loading}><Plus size={18}/> Add collection</button></form>
    </div>
    <div className="manage-list collection-list">
      <h2>{leagueName(league)}</h2>
      <div className="collection-filters"><div className="admin-search"><Search size={18}/><input type="search" aria-label="Search collections" placeholder={isNationalCollection(league)?"Search countries / teams…":"Search clubs…"} value={query} onChange={e=>{setQuery(e.target.value);setLimit(40)}}/></div><select aria-label="Filter by visibility" value={status} onChange={e=>{setStatus(e.target.value);setLimit(40)}}><option value="all">All visibility</option><option value="visible">Visible</option><option value="hidden">Hidden</option></select></div>
      {notice && <p className="status-note" role="status">{notice}</p>}{error && <p className="demo error" role="alert">{error}</p>}
      {loading?<p>Loading collections…</p>:!filtered.length?<p className="empty-state">No collections match.</p>:<div className="collection-rows">{filtered.slice(0,limit).map(r=><div className="collection-row" key={r.league+":"+r.normalized_name}><div><strong>{r.name}</strong><span className={r.enabled?"visibility-on":"visibility-off"}>{r.enabled?<Eye size={15}/>:<EyeOff size={15}/>} {r.enabled?"Visible":"Hidden"}</span></div><button className="visibility-switch" role="switch" aria-label={r.name+" visibility"} aria-checked={r.enabled} disabled={busy!==null} onClick={()=>toggle(r)}><span/></button></div>)}</div>}
      {filtered.length>limit&&<button className="under directory-more" onClick={()=>setLimit(n=>n+60)}>Show more ({filtered.length-limit} remaining)</button>}
    </div>
  </section>;
}
