import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, Plus, Upload, LogOut, Pencil, Archive, Search } from "lucide-react";
import { supabase } from "./supabaseClient";
import { seasons, calendarSeasons, worldCupSeasons, leagueWide, coverUrl, loadCollections, sameCollection, type FontRow, type CollectionRow } from "./catalogue";
import { CollectionAdmin } from "./CollectionAdmin";
import { leagues, publicLeagues, isNationalCollection, adminLeagueName, leagueName, type LeagueId } from "./content";
import { JerseyAdmin } from "./Admin";

const empty = {name:"", league:"premier-league" as LeagueId, club:leagueWide, season:seasons[0], description:"", price:"0", published:false};
const errorText = (e: unknown) => e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String(e.message) : "Request failed. Please try again.";
const allowed = /\.(ttf|otf|woff|woff2)$/i;
const filename = (file: File) => crypto.randomUUID() + "." + file.name.split(".").pop()?.toLowerCase();
async function upload(bucket: string, file: File) {
  const path = filename(file);
  const {error} = await supabase.storage.from(bucket).upload(path,file,{upsert:false});
  if(error) throw error;
  return path;
}
export function CatalogueAdmin({back,onChanged}: {back: () => void;onChanged:()=>void}) {
  const [status,setStatus] = useState<"loading"|"login"|"forbidden"|"admin">("loading");
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [notice,setNotice] = useState("");
  const [busy,setBusy] = useState(false);
  const [tab,setTab] = useState<"catalogue"|"collections"|"jerseys">("catalogue");
  useEffect(() => {
    let alive = true;
    const check = async () => {
      const {data: {session}, error} = await supabase.auth.getSession();
      if (!alive) return;
      if (error || !session) {setStatus("login"); return;}
      const {data,error: rpcError} = await supabase.rpc("is_colefonts_admin");
      if (!alive) return;
      setStatus(data === true && !rpcError ? "admin" : "forbidden");
      if(rpcError) setNotice("Admin database setup is incomplete: " + rpcError.message);
    };
    void check();
    const {data:{subscription}} = supabase.auth.onAuthStateChange(() => {setTimeout(()=> {if(alive) void check();},0);});
    return ()=> {alive=false; subscription.unsubscribe();};
  },[]);
  async function login(e: FormEvent) {
    e.preventDefault();setBusy(true);setNotice("");
    try {
      const {error} = await supabase.auth.signInWithPassword({email,password});
      if(error) throw error;
      setPassword("");
    } catch(e) {setNotice(errorText(e));} finally {setBusy(false);}
  }
  async function logout() {const {error}=await supabase.auth.signOut(); if(error) setNotice(error.message); else {setStatus("login");setNotice("");}}
  if(status !== "admin") return <section className="page"><a className="back" href="#fonts"><ArrowLeft/> Store</a><div className="admin-login">
    <h1>Admin access</h1>
    {status==="loading" ? <p>Checking session…</p> : status==="forbidden" ? <><p>This account is not authorized to manage ColeFonts.</p><button className="cta" onClick={logout}>Sign out</button></> : <form onSubmit={login}>
      <p>Sign in with your authorized Supabase admin account.</p>
      <label>Email<input type="email" required autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)}/></label>
      <label>Password<input type="password" required autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)}/></label>
      <button className="cta" disabled={busy}>{busy?"Signing in…":"Sign in"}</button>
    </form>}
    {notice && <p className="demo error" role="alert">{notice}</p>}
  </div></section>;
  return <section className="page admin"><div className="row admin-top"><button onClick={back}><ArrowLeft/> Store</button><button className="under" onClick={logout}><LogOut size={17}/> Sign out</button></div>
    <h1>Manage ColeFonts</h1><p className="lede">Upload fonts by league, club, country, World Cup and year. Manage collection visibility before publishing to your storefront.</p>
    {notice && <p role="alert">{notice}</p>}
    <div className="filters admin-tabs"><button aria-pressed={tab==="catalogue"} onClick={()=>setTab("catalogue")}>Font catalogue</button><button aria-pressed={tab==="collections"} onClick={()=>setTab("collections")}>Collections</button><button aria-pressed={tab==="jerseys"} onClick={()=>setTab("jerseys")}>Existing jersey photos</button></div>
    {tab==="catalogue"? <ManageFonts onChanged={onChanged}/> : tab==="collections" ? <CollectionAdmin onChanged={onChanged}/> : <JerseyAdmin back={back}/>}
  </section>
}

function ManageFonts({onChanged}:{onChanged:()=>void}) {
  const [rows,setRows] = useState<FontRow[]>([]);
  const [collections,setCollections]=useState<CollectionRow[]>([]);
  const [customClub,setCustomClub]=useState(false);
  const [editing,setEditing] = useState<FontRow|null>(null);
  const [form,setForm] = useState(empty);
  const [formVersion,setFormVersion] = useState(0);
  const [font,setFont] = useState<File|null>(null);
  const [cover,setCover] = useState<File|null>(null);
  const [query,setQuery] = useState("");
  const [filter,setFilter] = useState("all");
  const [message,setMessage] = useState("");
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  const [loading,setLoading] = useState(true);
  async function refresh() {
    setLoading(true);
    try {const [c,{data,error}]=await Promise.all([loadCollections(true),supabase.from("font_catalogue").select("*").order("created_at",{ascending:false})]);if(error)throw error;setCollections(c);setRows(data as FontRow[]);}catch(e){setError(errorText(e));}finally{setLoading(false);}
  }
  useEffect(()=>{void refresh()},[]);
  function reset() {setCustomClub(false);setFormVersion(v=>v+1);setForm({...empty});setEditing(null);setFont(null);setCover(null);}
  function edit(r:FontRow) {setCustomClub(!collections.some(c=>c.league===r.league&&sameCollection(c.name,r.club)));setFormVersion(v=>v+1);setEditing(r);setFont(null);setCover(null);setForm({name:r.name,league:r.league,club:r.club,season:r.season,description:r.description,price:String(r.price),published:r.published});setMessage("");setError("");document.getElementById("catalogue-form")?.scrollIntoView({behavior:"smooth"});}
  async function save(e: FormEvent) {
    e.preventDefault();setError("");setMessage("");
    if(loading || !collections.length){setError("Collection setup must load before saving.");return;}
    if(form.league==="world-cup"&&!collections.some(c=>c.league==="world-cup")) {setError("Run WORLD_CUP_SETUP.sql in Supabase before uploading World Cup fonts.");return;}
    if(!form.name.trim() || !form.club.trim()) {setError("Name and collection are required.");return;}
    if(!editing && !font) {setError("Choose an actual font file.");return;}
    if(font && (!allowed.test(font.name) || font.size > 10*1024*1024 || font.size === 0)) {setError("Use a TTF, OTF, WOFF or WOFF2 file up to 10 MB.");return;}
    if(cover && (!["image/jpeg","image/png","image/webp"].includes(cover.type) || cover.size>5*1024*1024)) {setError("Use a JPG, PNG or WebP image up to 5 MB.");return;}
    const price=Number(form.price);
    if(!Number.isFinite(price)||price<0||price>99999999.99) {setError("Enter a valid USD price.");return;}
    if(form.published && price>0 && !cover && !editing?.cover_path) {setError("Add a preview image before publishing a premium font.");return;}
    setBusy(true);
    let newFont:string|undefined, newCover:string|undefined, committed=false;
    try {
      if(font) newFont = await upload("font-files",font);
      if(cover) newCover = await upload("font-covers",cover);
      const values={...form,name:form.name.trim(),club:form.club.trim(),description:form.description.trim(),price,font_path:newFont||editing?.font_path,cover_path:newCover||editing?.cover_path||null};
      const q=editing ? supabase.from("font_catalogue").update(values).eq("id",editing.id).select("id").single() : supabase.from("font_catalogue").insert(values).select("id").single();
      const {error}=await q;
      if(error) throw error;
      committed=true;
      const cleanup = [];
      if(newFont && editing?.font_path) cleanup.push(supabase.storage.from("font-files").remove([editing.font_path]));
      if(newCover && editing?.cover_path) cleanup.push(supabase.storage.from("font-covers").remove([editing.cover_path]));
      const results = await Promise.allSettled(cleanup);
      setMessage(results.some(r=>r.status==="rejected" || (r.status==="fulfilled" && r.value.error)) ? "Font saved. Old asset cleanup needs attention." : "Font saved successfully.");
      reset(); await refresh(); onChanged();
    } catch(e) {
      if(!committed) {
        if(newFont) await supabase.storage.from("font-files").remove([newFont]);
        if(newCover) await supabase.storage.from("font-covers").remove([newCover]);
      }
      setError(errorText(e));
    } finally {setBusy(false);}
  }
  async function archive(r:FontRow) {
    if(!confirm("Unpublish "+r.name+"? The file and record will be kept.")) return;
    setBusy(true);setError("");setMessage("");
    try {const {error}=await supabase.from("font_catalogue").update({published:false}).eq("id",r.id).select("id").single();if(error) throw error;if(editing?.id===r.id) reset();setMessage("Font unpublished.");await refresh();onChanged();} catch(e){setError(errorText(e));}finally{setBusy(false);}
  }
  const visible = rows.filter(r=>(filter==="all"||filter===r.league)&&[r.name,r.club,r.season,leagueName(r.league)].join(" ").toLowerCase().includes(query.toLowerCase()));
  const patch = (values:Partial<typeof empty>)=>setForm(s=>({...s,...values}));
  const clubChoices=collections.filter(c=>c.league===form.league);
  const match=clubChoices.find(c=>sameCollection(c.name,form.club));
  const isCustomClub=customClub||(!match&&Boolean(form.club)&&form.club!==leagueWide);
  const calendar=isNationalCollection(form.league)||form.league==="mls";
  const yearSuggestions=form.league==="world-cup"?worldCupSeasons:calendar?calendarSeasons:seasons;
  return <div className="manage-layout">
    <form id="catalogue-form" className="manage-form" onSubmit={save}>
      <div className="row"><h2>{editing?"Edit font":"Upload font"}</h2>{editing && <button type="button" className="under" onClick={reset}>New font <Plus size={16}/></button>}</div>
      <label>Font name<input required maxLength={120} value={form.name} placeholder="e.g. Madrid European 2017/18" onChange={e=>patch({name:e.target.value})}/></label>
      <label>Category<select aria-label="Upload league" value={form.league} onChange={e=>{const league=e.target.value as LeagueId;setCustomClub(false);patch({league,club:league==="world-cup"?"Tournament-wide":league==="country"?"":leagueWide,season:isNationalCollection(league)||league==="mls"?calendarSeasons[0]:seasons[0]})}}>{publicLeagues.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}{form.league==="club"&&<option value="club">Club Fonts (legacy)</option>}</select></label>
      <label>{form.league==="world-cup"?"World Cup collection / national team":form.league==="country"?"Country / national team":"Club / collection"}<select aria-label="Upload club" value={isCustomClub?"__custom":match?.name||""} onChange={e=>{setCustomClub(e.target.value==="__custom");patch({club:e.target.value==="__custom"?"":e.target.value})}}><option value="">Select collection</option>{clubChoices.map(c=><option key={c.normalized_name} value={c.name}>{c.name}{c.enabled?"":" (Hidden)"}</option>)}<option value="__custom">Add custom {isNationalCollection(form.league)?"country / team":"club"}</option></select></label>
      {isCustomClub && <label>Custom collection name<input required maxLength={100} value={form.club} onChange={e=>patch({club:e.target.value})}/></label>}
      {match&&!match.enabled&&<p className="sample-note">This collection is hidden. Publishing the font will not make it visible until you enable the collection.</p>}
      <label>Year / season<input aria-label="Upload season" required list="seasons" pattern="[0-9]{4}(/[0-9]{2})?" placeholder={calendar?"2026":"2025/26"} value={form.season} onChange={e=>patch({season:e.target.value})}/><datalist id="seasons">{yearSuggestions.map(y=><option key={y} value={y}/>)}</datalist></label>
      <label>Description<textarea rows={3} maxLength={5000} value={form.description} onChange={e=>patch({description:e.target.value})}/></label>
      <label>Price (USD — 0 for free)<input type="number" min="0" step=".01" required value={form.price} onChange={e=>patch({price:e.target.value})}/></label>
      <label>Font file (TTF, OTF, WOFF, WOFF2){editing && <span className="field-note">Leave blank to keep existing file</span>}<input key={"font-"+formVersion} type="file" accept=".ttf,.otf,.woff,.woff2" onChange={e=>setFont(e.target.files?.[0]||null)}/>{font && <span className="field-note">{font.name}</span>}</label>
      <label>Preview image (JPG, PNG, WebP)<input key={"cover-"+formVersion} type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>setCover(e.target.files?.[0]||null)}/>{cover && <span className="field-note">{cover.name}</span>}{editing?.cover_path && <img className="edit-cover" src={coverUrl(editing.cover_path)} alt="Existing cover"/>}</label>
      <label className="check-label"><input type="checkbox" checked={form.published} onChange={e=>patch({published:e.target.checked})}/> Publish on storefront</label>
      <button className="cta" disabled={busy}><Upload size={18}/> {busy?"Saving…":editing?"Save changes":"Save font"}</button>
      <p className="field-note">Only upload fonts and imagery you have permission to distribute. Paid files stay private until payment is implemented.</p>
      {error && <p className="demo error" role="alert">{error}</p>}{message && <p className="status-note" role="status">{message}</p>}
    </form>
    <div className="manage-list">
      <h2>Uploaded fonts <span>({rows.length})</span></h2>
      <div className="admin-search"><Search size={18}/><input type="search" aria-label="Search uploaded fonts" placeholder="Name, club or season" value={query} onChange={e=>setQuery(e.target.value)}/></div>
      <select aria-label="Filter admin by league" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All leagues</option>{leagues.map(l=><option key={l.id} value={l.id}>{adminLeagueName(l.id)}</option>)}</select>
      {loading ? <p>Loading fonts…</p> : !visible.length ? <p className="empty-state">No uploaded fonts match. Use the upload form to add one.</p> : visible.map(r=><article className="manage-row" key={r.id}>
        {r.cover_path && <img src={coverUrl(r.cover_path)} alt=""/>}
        <div><h3>{r.name}</h3><p>{leagueName(r.league)} · {r.club} · {r.season}</p><span className="status-note">{r.published?(collections.some(c=>c.enabled&&c.league===r.league&&sameCollection(c.name,r.club))?"Published":"Published · collection hidden"):"Draft"} · {Number(r.price)===0?"Free":"$"+r.price}</span></div>
        <div className="manage-actions"><button disabled={busy} className="under" onClick={()=>edit(r)}><Pencil size={16}/> Edit</button>{r.published && <button disabled={busy} className="under" onClick={()=>archive(r)}><Archive size={16}/> Unpublish</button>}</div>
      </article>)}
    </div>
  </div>
}
