import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, Plus, Upload, LogOut, Pencil, Archive, Search } from "lucide-react";
import { supabase } from "./supabaseClient";
import { PreviewStudio } from "./PreviewStudio";
import { slideAssetKey,type PreviewAssets,type PreviewOptions } from "./fontPreview";
import { kitReference,isPL,PL_TEAMS,formatForPath,type ArtworkSettings } from "./seasonKits";
import { readArtwork,writeArtwork,generateAndUpload,collectionCrestPaths,VALID_ARTWORK_TYPES } from "./previewAssets";
import { seasons, calendarSeasons, worldCupSeasons, leagueWide, PREVIEW_BUCKET, hasProtectedPreview, needsWatermarkRefresh, signPreviews, loadCollections, sameCollection, collectionRegion, collectionPreview, type FontRow, type CollectionRow } from "./catalogue";
import { CollectionAdmin } from "./CollectionAdmin";
import { leagues, publicLeagues, isNationalCollection, isLeagueWideCategory, adminLeagueName, leagueName, defaultPreviewStyle, FONT_PRICE_USD, fontPriceLabel, type PreviewStyle, type LeagueId } from "./content";
import { JerseyAdmin } from "./Admin";
import {AdminCommerce} from "./Commerce";

const empty = {name:"", league:"premier-league" as LeagueId, club:leagueWide, season:seasons[0], description:"", competition:"", price:"2", published:false,is_hot:false};
const errorText = (e: unknown) => e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String(e.message) : "Request failed. Please try again.";
const rawFont = /\.(ttf|otf|woff|woff2)$/i;
const archiveFile = /\.(zip|rar|7z)$/i;
const allowed = /\.(ttf|otf|woff|woff2|zip|rar|7z)$/i;
const validFile = (file:File,pattern:RegExp)=>pattern.test(file.name) && file.size>0 && file.size<=10*1024*1024;
const filename = (file: File) => crypto.randomUUID() + "." + file.name.split(".").pop()?.toLowerCase();
async function upload(bucket: string, file: File) {
  const path = (bucket===PREVIEW_BUCKET?"v4/":"")+filename(file);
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
  const [tab,setTab] = useState<"catalogue"|"collections"|"jerseys"|"orders"|"requests">("catalogue");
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
  if(status !== "admin") return <section className="page"><a className="back" href="/#fonts"><ArrowLeft/> Store</a><div className="admin-login">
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
    <div className="filters admin-tabs"><button aria-pressed={tab==="catalogue"} onClick={()=>setTab("catalogue")}>Font catalogue</button><button aria-pressed={tab==="collections"} onClick={()=>setTab("collections")}>Collections</button><button aria-pressed={tab==="jerseys"} onClick={()=>setTab("jerseys")}>Existing jersey photos</button><button aria-pressed={tab==="orders"} onClick={()=>setTab("orders")}>Orders & payments</button><button aria-pressed={tab==="requests"} onClick={()=>setTab("requests")}>Font requests</button></div>
    {tab==="catalogue"? <ManageFonts onChanged={onChanged}/> : tab==="collections" ? <CollectionAdmin onChanged={onChanged}/> : tab==="jerseys" ? <JerseyAdmin back={back}/> : <AdminCommerce key={tab} kind={tab}/>}
  </section>
}

function ManageFonts({onChanged}:{onChanged:()=>void}) {
  const [rows,setRows] = useState<FontRow[]>([]);
  const [previewUrls,setPreviewUrls] = useState<Map<string,string>>(new Map());
  const [migrationProgress,setMigrationProgress]=useState("");
  const [collections,setCollections]=useState<CollectionRow[]>([]);
  const [customClub,setCustomClub]=useState(false);
  const [editing,setEditing] = useState<FontRow|null>(null);
  const [form,setForm] = useState(empty);
  const [formVersion,setFormVersion] = useState(0);
  const [font,setFont] = useState<File|null>(null);
  const [previewFont,setPreviewFont] = useState<File|null>(null);
  const [deliveryPassword,setDeliveryPassword]=useState("");
  const [removePassword,setRemovePassword]=useState(false);
  const [passwordSaved,setPasswordSaved]=useState<boolean|null>(null);
  const [passwordCheckError,setPasswordCheckError]=useState(false);
  const replacementArchive=!!font && archiveFile.test(font.name);
  const existingArchive=!!editing && !font && archiveFile.test(editing.font_path);
  const [cover,setCover] = useState<File|null>(null);
  const [region,setRegion]=useState("");
  const [previewStyle,setPreviewStyle]=useState<PreviewStyle>(defaultPreviewStyle(empty.league,empty.club));
  const [storedSource,setStoredSource]=useState<Blob|null>(null);
  const [artwork,setArtwork]=useState<ArtworkSettings>({effect:"print",formats:[],manual:false});
  const [assets,setAssets]=useState<PreviewAssets>({});
  const [assetsLoading,setAssetsLoading]=useState(false);
  const [assetError,setAssetError]=useState(false);
  const [crestPaths,setCrestPaths]=useState<Record<string,string>>({});
  const identity={name:form.name,league:form.league,club:form.club,season:form.season,competition:form.competition};
  const previewOptions:PreviewOptions={identity,artwork,assets,crestPaths};
  function setAsset(key:string,file:File|undefined){
    if(file&&(!VALID_ARTWORK_TYPES.includes(file.type)||file.size>5*1024*1024||!file.size)){setError("Use a JPG, PNG or WebP artwork image up to 5 MB.");return;}
    setAssets(a=>({...a,[key]:file}));
  }
  useEffect(()=>{
    let active=true;
    setAssetsLoading(false);setAssetError(false);setAssets({});
    if(editing?.preview_metadata?.artwork?.assets){
      setAssetsLoading(true);
      readArtwork(editing.preview_metadata.artwork.assets).then(a=>{if(active)setAssets(a);}).catch(()=>{if(active){setAssetError(true);setError("Could not load saved preview artwork. Retry editing before saving.");}}).finally(()=>{if(active)setAssetsLoading(false);});
    }
    return ()=>{active=false;};
  },[editing?.id,formVersion]);
  useEffect(()=>{
    let active=true;
    const keys:Record<string,string>={main:form.club};
    if(isPL(identity))for(const team of PL_TEAMS)keys[slideAssetKey(team)]=team;
    setCrestPaths({});
    collectionCrestPaths(collections,keys,form.league).then(p=>{if(active)setCrestPaths(p)});
    return ()=>{active=false;};
  },[collections,form.club,form.league]);
  useEffect(()=>{
    if(!artwork.manual)setPreviewStyle(kitReference(identity).style);
  },[form.league,form.club,form.season,artwork.manual]);
  useEffect(()=>{
    if(font){setArtwork(a=>({...a,formats:formatForPath(font.name)}));}
    else if(editing&&!archiveFile.test(editing.font_path))setArtwork(a=>({...a,formats:formatForPath(editing.font_path)}));
  },[font,editing?.id]);

  const previewSource=replacementArchive||existingArchive?previewFont:font||storedSource;
  const [query,setQuery] = useState("");
  const [filter,setFilter] = useState("all");
  const [message,setMessage] = useState("");
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  const [loading,setLoading] = useState(true);
  async function refresh() {
    setLoading(true);
    try {const [c,{data,error}]=await Promise.all([loadCollections(true),supabase.from("font_catalogue").select("*").order("created_at",{ascending:false})]);if(error)throw error;setCollections(c);const records=(data||[]) as FontRow[];setRows(records);setPreviewUrls(await signPreviews(records));}catch(e){setError(errorText(e));}finally{setLoading(false);}
  }
  useEffect(()=>{void refresh()},[]);
  useEffect(()=>{
    let active=true;
    setPasswordSaved(null);setPasswordCheckError(false);
    if(editing){
      void (async()=>{try{
        const {data,error}=await supabase.rpc("colefonts_has_file_password",{p_path:editing.font_path});
        if(error)throw error;
        if(active)setPasswordSaved(data===true);
      }catch{if(active)setPasswordCheckError(true);}})();
    }
    return ()=>{active=false};
  },[editing?.font_path,formVersion]);
  function teamStyle(league:LeagueId,club:string,season=form.season){return kitReference({name:form.name,league,club,season}).style;}
  function reset() {
    setArtwork({effect:"print",formats:[],manual:false});setAssets({});setCustomClub(false);setFormVersion(v=>v+1);setForm({...empty});setRegion("");setEditing(null);setFont(null);setPreviewFont(null);setDeliveryPassword("");setRemovePassword(false);setCover(null);setStoredSource(null);setPreviewStyle(teamStyle(empty.league,empty.club,empty.season));
  }
  function edit(r:FontRow) {
    const matched=collections.find(c=>c.league===r.league&&sameCollection(c.name,r.club));
    setCustomClub(!matched);setFormVersion(v=>v+1);setEditing(r);setFont(null);setPreviewFont(null);setDeliveryPassword("");setRemovePassword(false);setPasswordSaved(null);setPasswordCheckError(false);setCover(null);setStoredSource(null);
    setRegion(r.league==="club"&&matched?collectionRegion(matched):"");
    setForm({name:r.name,league:r.league,club:r.club,season:r.season,description:r.description,competition:r.competition||"",price:"2",published:r.published,is_hot:r.is_hot===true});
    setArtwork(r.preview_metadata?.artwork||{effect:"print",formats:formatForPath(r.font_path),manual:false});
    setPreviewStyle(r.preview_metadata?.artwork?.manual?defaultPreviewStyle(r.league,r.club,r.preview_metadata):teamStyle(r.league,r.club,r.season));
    setMessage("");setError("");document.getElementById("catalogue-form")?.scrollIntoView({behavior:"smooth"});
  }
  async function loadExistingFont(){
    if(!editing||archiveFile.test(editing.font_path))return;
    setBusy(true);setError("");
    try{const {data,error}=await supabase.storage.from("font-files").download(editing.font_path);if(error||!data)throw error||new Error("Stored font could not be loaded.");setStoredSource(data);}catch(e){setError(errorText(e));}finally{setBusy(false);}
  }
  function chooseLeague(league:LeagueId){
    const prior=collections.find(c=>c.league==="club"&&c.name!==leagueWide&&sameCollection(c.name,form.club));
    const club=league==="club"?(prior?.name||""):league==="world-cup"?"Tournament-wide":league==="country"?"":leagueWide;
    setRegion(league==="club"&&prior?collectionRegion(prior):"");setCustomClub(false);
    patch({league,club,competition:league==="club"?"Champions League":"",season:editing?form.season:isNationalCollection(league)||league==="mls"?calendarSeasons[0]:seasons[0]});
    setArtwork(a=>({...a,manual:false}));setPreviewStyle(teamStyle(league,club));
  }
  async function save(e: FormEvent) {
    e.preventDefault();setError("");setMessage("");
    if(loading || !collections.length){setError("Collection setup must load before saving.");return;}
    if(!collections.some(c=>"club_region" in c)){setError("Run CLUB_FONTS_PREVIEW_SETUP.sql in Supabase before saving this update.");return;}
    if(form.league==="club"&&(!collections.some(c=>c.league==="club"&&sameCollection(c.name,form.club))||(form.club===leagueWide&&!(editing?.league==="club"&&editing.club===leagueWide)))){setError("Select a club from Collections. Add new clubs there first.");return;}
    if(isLeagueWideCategory(form.league)&&form.club!==leagueWide&&!(editing&&editing.league===form.league&&sameCollection(editing.club,form.club))){setError("Use UCL Fonts for club-specific fonts.");return;}
    if(form.league==="country"&&editing?.league!=="country"){setError("Use World Cup Fonts for new national team uploads.");return;}
    if(!form.name.trim() || !form.club.trim()) {setError("Name and collection are required.");return;}
    if(!editing && !font) {setError("Choose an actual font file.");return;}
    if(font && !validFile(font,allowed)) {setError("Use a TTF, OTF, WOFF, WOFF2, ZIP, RAR or 7z file up to 10 MB.");return;}
    if(replacementArchive&&!previewFont){setError("Choose an extracted TTF, OTF, WOFF or WOFF2 from the archive to create its protected preview.");return;}
    if(previewFont&&!validFile(previewFont,rawFont)){setError("Choose a valid preview font up to 10 MB.");return;}
    if(deliveryPassword.length>256||/[\x00-\x1f\x7f-\x9f]/.test(deliveryPassword)){setError("Use a file password of up to 256 characters without line breaks or control characters.");return;}
    if(editing&&!font&&passwordSaved===null&&!passwordCheckError){setError("Wait for the private password status to load.");return;}
    if(editing&&!font&&passwordCheckError){setError("Private password storage is unavailable. Run the V11 SQL and reload.");return;}
    if(assetsLoading||assetError){setError("Wait for saved artwork to load, or retry editing.");return;}
    if(cover && (!["image/jpeg","image/png","image/webp"].includes(cover.type) || cover.size>5*1024*1024)) {setError("Use a JPG, PNG or WebP image up to 5 MB.");return;}
    const price=FONT_PRICE_USD;
    // New and replaced files always receive previews automatically. Existing records remain editable.
    if(editing && form.published && !editing.published && !previewSource && !hasProtectedPreview(editing) && archiveFile.test(editing.font_path)){setError("Generate a protected preview from the stored font before publishing.");return;}
    setBusy(true);
    let newFont:string|undefined, newCover:string|undefined, newPreview:string|undefined, committed=false, savingRecord=false;
    try {
      let source=previewSource;
      // Raw original files can be regenerated without any re-upload.
      const identityChanged=!!editing&&(editing.club!==form.club||editing.league!==form.league||editing.season!==form.season||editing.name!==form.name);
      const settingsChanged=!!editing&&(JSON.stringify(artwork)!==JSON.stringify(editing.preview_metadata?.artwork||{effect:"print",formats:formatForPath(editing.font_path),manual:false}) || (artwork.manual&&["background","foreground","accent","kitPattern"].some(key=>previewStyle[key as keyof PreviewStyle]!==editing.preview_metadata?.[key as keyof PreviewStyle])));
      const assetChanged=Object.entries(assets).some(([k,b])=>b instanceof File||(!b&&!!editing?.preview_metadata?.artwork?.assets?.[k]));
      if(!source&&editing&&!archiveFile.test(editing.font_path)&&(needsWatermarkRefresh(editing)||identityChanged||settingsChanged||assetChanged)){
        const {data,error}=await supabase.storage.from("font-files").download(editing.font_path);
        if(error||!data)throw error||new Error("Cannot load stored font.");source=data;
      }
      if(!source&&editing&&archiveFile.test(editing.font_path)&&(identityChanged||settingsChanged||assetChanged))throw new Error("Select the extracted matching preview font to update the artwork. Your original archive stays unchanged.");
      if(source&&identityChanged&&editing&&(editing.club!==form.club||editing.season!==form.season||editing.league!==form.league)&&Object.values(assets).some(b=>b&&!(b instanceof File)))throw new Error("You changed the season or collection. Replace or reset the saved custom artwork before updating the preview.");
      const savedAssets=source?await writeArtwork(assets,editing?.preview_metadata?.artwork?.assets):undefined;
      const generated=source?await generateAndUpload(source,previewStyle,{...previewOptions,artwork:{...artwork,assets:savedAssets}},upload):null;
      if(font) newFont = await upload("font-files",font);
      if(cover) newCover = await upload("font-covers",cover);
      if(generated){
        newPreview=generated.path;
      }
      const values={...form,name:form.name.trim(),club:form.club.trim(),description:form.description.trim(),competition:form.competition.trim(),price,font_path:newFont||editing?.font_path,cover_path:newCover||editing?.cover_path||null,preview_path:newPreview||editing?.preview_path||null,specimen_path:generated?null:editing?.specimen_path||null,preview_metadata:generated?.metadata||editing?.preview_metadata||null};
      const passwordAction=deliveryPassword.length>0?"set":(font||!editing||removePassword)?"clear":"keep";
      savingRecord=true;
      const {error}=await supabase.rpc("colefonts_save_font_with_password",{
        p_id:editing?.id||null,p_expected_path:editing?.font_path||null,p_values:values,
        p_password_action:passwordAction,p_password:passwordAction==="set"?deliveryPassword:null
      });
      if(error) throw error;
      committed=true;
      const cleanup = [];
      // Preserve previous original: paid and pending orders can reference this version.
      if(newCover && editing?.cover_path) cleanup.push(supabase.storage.from("font-covers").remove([editing.cover_path]));
      if(newPreview && editing && hasProtectedPreview(editing)) cleanup.push(supabase.storage.from(PREVIEW_BUCKET).remove([editing.preview_path!,...(editing.preview_metadata?.slides||[]).map(s=>s.path)]));
      const results = await Promise.allSettled(cleanup);
      setMessage(results.some(r=>r.status==="rejected" || (r.status==="fulfilled" && r.value.error)) ? "Font saved. Old asset cleanup needs attention." : "Font saved successfully.");
      reset(); await refresh(); onChanged();
    } catch(e) {
      if(!committed) {
        // If a network error interrupted the save response, the database may already
        // have committed. Never delete an asset unless it is confirmed unreferenced.
        const cleanupUnreferenced=async(bucket:string,column:string,path?:string)=>{
          if(!path)return;
          if(savingRecord){
            const {data,error}=await supabase.from("font_catalogue").select("id").eq(column,path).limit(1);
            if(error||!data||data.length)return;
          }
          await supabase.storage.from(bucket).remove([path]);
        };
        await Promise.allSettled([
          cleanupUnreferenced("font-files","font_path",newFont),
          cleanupUnreferenced("font-covers","cover_path",newCover),
          cleanupUnreferenced(PREVIEW_BUCKET,"preview_path",newPreview)
        ]);
      }
      setError(errorText(e));
    } finally {setBusy(false);}
  }
  // Upgrade older published or draft records without replacing their original font,
  // price, collection, publish flag, or private legacy artwork.
  async function regenerateLegacy(){
    const pending=rows.filter(r=>needsWatermarkRefresh(r)&&!archiveFile.test(r.font_path)&&!r.preview_metadata?.artwork);
    if(!pending.length)return;
    if(!confirm("Regenerate A–Z previews with their home-kit backgrounds and one centered watermark for "+pending.length+" fonts? Original files and publish settings will stay unchanged."))return;
    setBusy(true);setError("");setMessage("");
    let succeeded=0;const failed:string[]=[];
    for(let i=0;i<pending.length;i++){
      const row=pending[i];setMigrationProgress((i+1)+" / "+pending.length+": "+row.name);
      let path:string|undefined,committed=false;
      try{
        const {data,error}=await supabase.storage.from("font-files").download(row.font_path);
        if(error||!data)throw error||new Error("No font file returned.");
        const rowIdentity={name:row.name,league:row.league,club:row.club,season:row.season,competition:row.competition};
        const style=kitReference(rowIdentity).style;
        const keys:Record<string,string>={main:row.club};
        if(isPL(rowIdentity))for(const team of PL_TEAMS)keys[slideAssetKey(team)]=team;
        const generated=await generateAndUpload(data,style,{identity:rowIdentity,artwork:{effect:"print",formats:formatForPath(row.font_path),manual:false},assets:{},crestPaths:await collectionCrestPaths(collections,keys,row.league)},upload);
        path=generated.path;
        const {error:saveError}=await supabase.from("font_catalogue").update({preview_path:path,specimen_path:null,preview_metadata:generated.metadata}).eq("id",row.id).eq("font_path",row.font_path).select("id").single();
        if(saveError)throw saveError;
        committed=true;succeeded++;
      }catch(e){
        failed.push(row.name+": "+errorText(e));
        // Preserve unreferenced raster on ambiguous network failure; RLS keeps it private.
      }
    }
    setMigrationProgress("");setBusy(false);
    setMessage(succeeded+" home-kit previews regenerated. "+(failed.length?failed.length+" failed; retry or edit those fonts.":"All previews are up to date."));
    if(failed.length)setError(failed.join(" | "));
    reset();await refresh();onChanged();
  }
  async function toggleHot(r:FontRow) {
    setBusy(true);setError("");setMessage("");
    try {
      const next=!r.is_hot;
      const {error}=await supabase.from("font_catalogue").update({is_hot:next}).eq("id",r.id).select("id").single();
      if(error)throw error;
      if(editing?.id===r.id)patch({is_hot:next});
      setMessage(next?"Featured in HOT FONTS.":"Removed from HOT FONTS.");
      await refresh();onChanged();
    }catch(e){setError(errorText(e));}finally{setBusy(false);}
  }
  async function archive(r:FontRow) {
    if(!confirm("Unpublish "+r.name+"? The file and record will be kept.")) return;
    setBusy(true);setError("");setMessage("");
    try {const {error}=await supabase.from("font_catalogue").update({published:false}).eq("id",r.id).select("id").single();if(error) throw error;if(editing?.id===r.id) reset();setMessage("Font unpublished.");await refresh();onChanged();} catch(e){setError(errorText(e));}finally{setBusy(false);}
  }
  const visible = rows.filter(r=>(filter==="all"||filter===r.league)&&[r.name,r.club,r.season,leagueName(r.league)].join(" ").toLowerCase().includes(query.toLowerCase()));
  const patch = (values:Partial<typeof empty>)=>setForm(s=>({...s,...values}));
  const allClubChoices=collections.filter(c=>c.league==="club");
  const availableRegions=[...new Set(allClubChoices.filter(c=>c.name!==leagueWide).map(collectionRegion))].sort();
  const clubChoices=collections.filter(c=>c.league===form.league&&
    (form.league==="club"?(!region||collectionRegion(c)===region)&& (c.name!==leagueWide||sameCollection(c.name,form.club)):
    isLeagueWideCategory(form.league)?c.name===leagueWide||(editing?.league===form.league&&sameCollection(c.name,editing.club)):true));
  const match=clubChoices.find(c=>sameCollection(c.name,form.club));
  const isCustomClub=!isLeagueWideCategory(form.league)&&form.league!=="club"&&(customClub||(!match&&Boolean(form.club)&&form.club!==leagueWide));
  const calendar=isNationalCollection(form.league)||form.league==="mls";
  const yearSuggestions=form.league==="world-cup"?worldCupSeasons:calendar?calendarSeasons:seasons;
  return <div className="manage-layout">
    <form id="catalogue-form" className="manage-form" onSubmit={save}>
      <div className="row"><h2>{editing?"Edit font":"Upload font"}</h2>{editing && <button type="button" className="under" onClick={reset}>New font <Plus size={16}/></button>}</div>
      <label>Font name<input required maxLength={120} value={form.name} placeholder="e.g. Arsenal UCL 2026/27" onChange={e=>patch({name:e.target.value})}/></label>
      <label>Category<select aria-label="Upload league" value={form.league} disabled={busy} onChange={e=>chooseLeague(e.target.value as LeagueId)}>{publicLeagues.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}{editing?.league==="country"&&<option value="country">Legacy country (existing only)</option>}</select></label>
      {isLeagueWideCategory(form.league)&&<p className="field-note">One league-wide font for all clubs in this league. Choose UCL Fonts for team-specific lettering.</p>}
      {form.league==="club"&&<label>Club country<select aria-label="Upload club country" value={region} disabled={busy} onChange={e=>{setRegion(e.target.value);patch({club:""});setArtwork(a=>({...a,manual:false}));setPreviewStyle(teamStyle(form.league,""));}}><option value="">All countries</option>{availableRegions.map(r=><option key={r}>{r}</option>)}</select></label>}
      <label>{form.league==="world-cup"?"World Cup collection / national team":form.league==="country"?"Country / national team":form.league==="club"?"Club":"League collection"}<select aria-label="Upload club" disabled={busy} value={isCustomClub?"__custom":match?.name||""} onChange={e=>{const custom=e.target.value==="__custom";setCustomClub(custom);const club=custom?"":e.target.value;patch({club});setArtwork(a=>({...a,manual:false}));setPreviewStyle(teamStyle(form.league,club));}}><option value="">Select collection</option>{clubChoices.map(c=><option key={c.normalized_name} value={c.name}>{c.name}{c.enabled?"":" (Hidden)"}</option>)}{!isLeagueWideCategory(form.league)&&form.league!=="club"&&<option value="__custom">Add custom team</option>}</select></label>
      {form.league==="club"&&<p className="field-note">Add new clubs, countries and crests in Collections.</p>}
      {editing&&isLeagueWideCategory(form.league)&&form.club!==leagueWide&&<p className="sample-note">This older upload has a club-specific collection. Select UCL Fonts to move it to the new club directory, or select League-wide if it is shared by the league.</p>}
      {isCustomClub&&<label>Custom collection name<input required maxLength={100} value={form.club} onChange={e=>{patch({club:e.target.value});setArtwork(a=>({...a,manual:false}));setPreviewStyle(teamStyle(form.league,e.target.value));}}/></label>}
      {match&&!match.enabled&&<p className="sample-note">This collection is hidden. Publishing the font will not make it visible until you enable the collection.</p>}
      <label>Year / season<input aria-label="Upload season" required list="seasons" pattern="[0-9]{4}(/[0-9]{2})?" placeholder={calendar?"2026":"2025/26"} value={form.season} onChange={e=>patch({season:e.target.value})}/><datalist id="seasons">{yearSuggestions.map(y=><option key={y} value={y}/>)}</datalist></label>
      <label>Competition (optional)<input maxLength={100} placeholder="e.g. Champions League, domestic cup, league" value={form.competition} onChange={e=>patch({competition:e.target.value})}/></label>
      <label>Description<textarea rows={3} maxLength={5000} value={form.description} onChange={e=>patch({description:e.target.value})}/></label>
      <label>Fixed font price<input type="text" readOnly value={fontPriceLabel()}/></label>
      <label>Font file or archive (TTF, OTF, WOFF, WOFF2, ZIP, RAR, 7z){editing && <span className="field-note">Leave blank to keep existing file</span>}<input key={"font-"+formVersion} type="file" disabled={busy} accept=".ttf,.otf,.woff,.woff2,.zip,.rar,.7z" onChange={e=>{setFont(e.target.files?.[0]||null);setStoredSource(null);setPreviewFont(null);setDeliveryPassword("");setRemovePassword(false);}}/>{font && <span className="field-note">{font.name}</span>}</label>
      <label>File password (optional)<input type="password" name="font-file-password" autoComplete="off" spellCheck={false} maxLength={256} disabled={busy||removePassword} value={deliveryPassword} placeholder={editing&&!font&&passwordSaved?"Password saved — leave blank to keep":"Enter the file password, if any"} onChange={e=>{setDeliveryPassword(e.target.value);setRemovePassword(false);}}/></label>
      <p className="field-note">{font?"Enter the password for this new file. The old password is not carried over.":editing?passwordCheckError?"Run the V11 password SQL and reload.":passwordSaved===null?"Checking private password status…":passwordSaved?"Password saved. Leave blank to keep or enter a new password.":"No password saved.": "Leave blank if the file is not password-protected."} Only verified paying customers receive it by email; it never appears on the storefront.</p>
      {editing&&!font&&passwordSaved&&<label className="check-label"><input type="checkbox" disabled={busy} checked={removePassword} onChange={e=>{setRemovePassword(e.target.checked);if(e.target.checked)setDeliveryPassword("");}}/> Remove saved file password</label>}
      {(replacementArchive||existingArchive)&&<label>{replacementArchive?"Extracted preview font (required)":"Extracted preview font (optional)"}<input key={"preview-source-"+formVersion+":"+String(font?.name||"")} type="file" accept=".ttf,.otf,.woff,.woff2" required={replacementArchive} disabled={busy} onChange={e=>setPreviewFont(e.target.files?.[0]||null)}/><span className="field-note">Extract the matching font on your computer using its password. It is only used here to render the watermarked image, never uploaded as the download file.</span></label>}
      <p className="field-note">The preview uses A–Z and 0–9 with home-kit patterns and colors. Missing glyphs are omitted, never substituted.</p>
      <PreviewStudio source={previewSource} style={previewStyle} onStyle={setPreviewStyle} existing={editing&&hasProtectedPreview(editing)?previewUrls.get(editing.preview_path!):undefined} onLoad={editing&&!font&&!existingArchive?loadExistingFont:undefined} onReset={()=>{setArtwork(a=>({...a,manual:false}));setPreviewStyle(kitReference(identity).style);setAssets(a=>({...a,"main-background":undefined}));}} loading={busy||assetsLoading} disabled={busy||assetsLoading} options={previewOptions} onArtwork={setArtwork} onAsset={setAsset} archive={replacementArchive||existingArchive}/>
      <label>Optional private artwork (admin archive only)<input key={"cover-"+formVersion} type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>setCover(e.target.files?.[0]||null)}/>{cover && <span className="field-note">{cover.name}</span>}{editing?.cover_path && <span className="field-note">Existing artwork is kept privately.</span>}</label>
      <label className="check-label"><input type="checkbox" checked={form.is_hot} onChange={e=>patch({is_hot:e.target.checked})}/> Feature in HOT FONTS</label>
      <label className="check-label"><input type="checkbox" checked={form.published} onChange={e=>patch({published:e.target.checked})}/> Publish on storefront</label>
      <button className="cta" disabled={busy}><Upload size={18}/> {busy?"Saving…":editing?"Save changes":"Save font"}</button>
      <p className="field-note">Only upload fonts and imagery you have permission to distribute. Original font files stay private. Verified buyers receive signed download links and any file password by email.</p>
      {error && <p className="demo error" role="alert">{error}</p>}{message && <p className="status-note" role="status">{message}</p>}
    </form>
    <div className="manage-list">
      <h2>Uploaded fonts <span>({rows.length})</span></h2>
      {rows.some(r=>needsWatermarkRefresh(r)&&!archiveFile.test(r.font_path)&&!r.preview_metadata?.artwork)&&<div className="migration-note"><p>{rows.filter(r=>needsWatermarkRefresh(r)&&!archiveFile.test(r.font_path)&&!r.preview_metadata?.artwork).length} fonts can be regenerated with home-kit backgrounds and the centered watermark. Original files are unchanged. Current protected previews remain available until replaced.</p><button type="button" className="cta" disabled={busy||loading} onClick={regenerateLegacy}>Regenerate all V12 previews</button>{migrationProgress&&<p role="status">{migrationProgress}</p>}</div>}
      <div className="admin-search"><Search size={18}/><input type="search" aria-label="Search uploaded fonts" placeholder="Name, club or season" value={query} onChange={e=>setQuery(e.target.value)}/></div>
      <select aria-label="Filter admin by league" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All leagues</option>{leagues.map(l=><option key={l.id} value={l.id}>{adminLeagueName(l.id)}</option>)}</select>
      {loading ? <p>Loading fonts…</p> : !visible.length ? <p className="empty-state">No uploaded fonts match. Use the upload form to add one.</p> : visible.map(r=><article className="manage-row" key={r.id}>
        {hasProtectedPreview(r)&&previewUrls.get(r.preview_path!)&&<img src={previewUrls.get(r.preview_path!)} alt="Watermarked preview"/>}
        <div><h3>{r.name}</h3><p>{leagueName(r.league)} · {r.club} · {r.season}{r.competition?" · "+r.competition:""}</p><span className="status-note">{r.is_hot?"🔥 Hot · ":""}{r.published?(collections.some(c=>c.enabled&&c.league===r.league&&sameCollection(c.name,r.club))?"Published":"Published · collection hidden"):"Draft"} · {fontPriceLabel()} · {needsWatermarkRefresh(r)?"V12 preview refresh needed":"Protected preview"}</span></div>
        <div className="manage-actions"><button disabled={busy} className="under" onClick={()=>toggleHot(r)}>{r.is_hot?"Remove hot":"🔥 Feature"}</button><button disabled={busy} className="under" onClick={()=>edit(r)}><Pencil size={16}/> Edit</button>{r.published && <button disabled={busy} className="under" onClick={()=>archive(r)}><Archive size={16}/> Unpublish</button>}</div>
      </article>)}
    </div>
  </div>
}
