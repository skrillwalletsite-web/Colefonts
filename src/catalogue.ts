import { supabase } from "./supabaseClient";
import {KIT_BACKGROUND_VERSION} from "./homeKits";
import { fonts, leagues, leagueName, findClub, defaultPreviewStyle, PREVIEW_WATERMARK_STYLE, FONT_PRICE_USD, type PreviewStyle, type Font, type LeagueId, type PreviewMetadata } from "./content";

export const leagueWide = "League-wide";
export type CollectionRow = {league: LeagueId; name: string; normalized_name: string; enabled: boolean; club_region?: string; crest_path?: string|null; preview_style?:PreviewStyle|null};
export const collectionPreview = (row:CollectionRow) => defaultPreviewStyle(row.league,row.name,row.preview_style);
export const fontPreviewStyle = (f:Font) => f.previewMetadata || f.previewPreset || defaultPreviewStyle(f.league,clubLabel(f));
export const collectionRegion = (row:CollectionRow) => row.club_region?.trim() || findClub(row.name)?.region || "Other clubs";
export const collectionCrest = (row:CollectionRow) => findClub(row.name)?.crest || undefined;
export const collectionKey = (league: string, name: string) => league + ":" + name.trim().toLowerCase();
export const sameCollection = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
export const worldCupSeasons = [...Array.from({length:20},(_,i)=>String(2026-i*4)), "1938", "1934", "1930"];
export const calendarSeasons = Array.from({length: 37}, (_, i) => String(2026-i));
export async function loadCollections(admin=false): Promise<CollectionRow[]> {
  let query=supabase.from("catalogue_collections").select("*").order("name",{ascending:true});
  if(!admin) query=query.eq("enabled",true);
  const {data,error}=await query;
  if(error) throw error;
  return (data||[]) as CollectionRow[];
}
export const seasons = Array.from({length: 37}, (_, i) => { const y = 2026 - i; return y + "/" + String(y+1).slice(-2); });
export const seasonLabel = (f: Font) => f.season || f.jersey.season.match(/\d{4}\/\d{2}/)?.[0] || "";
export const clubLabel = (f: Font) => f.club || f.jersey.club;
export const matchesFont = (f: Font, query: string) => {
  const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[–—-]/g, "/");
  const season = seasonLabel(f);
  const expanded = season.replace(/\/(\d{2})$/, (_, end) => "/" + season.slice(0,2) + end);
  const text = norm([f.name, f.style, f.description, leagueName(f.league), clubLabel(f), f.clubRegion || "", f.competition || "", season, expanded].join(" "));
  return norm(query).trim().split(/\s+/).every(t => text.includes(t));
};
export type FontRow = {
  id: string; name: string; league: LeagueId; club: string; season: string; description: string;
  price: number; font_path: string; cover_path: string | null; published: boolean; created_at: string;
  is_hot?:boolean; competition?:string; preview_path?:string|null; specimen_path?:string|null; preview_metadata?:PreviewMetadata|null;
};
export const PREVIEW_BUCKET = "font-previews-v4";
export const hasProtectedPreview = (row:FontRow) => row.preview_metadata?.version === 4 && !!row.preview_path?.startsWith("v4/");
export const needsWatermarkRefresh = (row:FontRow) => !hasProtectedPreview(row) || row.preview_metadata?.watermarkStyle !== PREVIEW_WATERMARK_STYLE || row.preview_metadata?.kitBackgroundVersion !== KIT_BACKGROUND_VERSION || row.preview_metadata?.layoutVersion !== 12;
export async function signAsset(bucket:string,path:string):Promise<string|undefined>{
  const {data,error}=await supabase.storage.from(bucket).createSignedUrl(path,600);
  return !error?data?.signedUrl:undefined;
}
export async function signPreviews(rows:FontRow[]):Promise<Map<string,string>>{
  const paths=[...new Set(rows.filter(hasProtectedPreview).flatMap(r=>[r.preview_path!,...(r.preview_metadata?.slides||[]).map(s=>s.path).filter(p=>p.startsWith("v4/"))]))];
  const urls=new Map<string,string>();
  for(let i=0;i<paths.length;i+=50){
    const {data,error}=await supabase.storage.from(PREVIEW_BUCKET).createSignedUrls(paths.slice(i,i+50),600);
    if(!error) for(const item of data||[])if(item.path&&item.signedUrl&&!item.error)urls.set(item.path,item.signedUrl);
  }
  return urls;
}
export function rowToFont(row: FontRow, urls = new Map<string,string>()): Font {
  const protectedPreview=hasProtectedPreview(row);
  return {
    id: row.id, name: row.name, league: row.league, club: row.club, season: row.season,
    style: "Jersey lettering", description: row.description, free: false,
    price: FONT_PRICE_USD, badge: "Premium",
    weights: row.font_path.split(".").pop()?.toUpperCase() + " font file",
    sample: "ABCDEFGHIJKLMNOPQRSTUVWXYZ 0123456789", file: "", css: "", stack: 'system-ui, sans-serif',
    sourcePath: row.font_path, hot:row.is_hot===true, competition:row.competition||"",
    previewImage:protectedPreview?urls.get(row.preview_path!):undefined,
    previewMetadata:protectedPreview?row.preview_metadata||undefined:undefined,
    previewSlides:protectedPreview?(row.preview_metadata?.slides||[]).flatMap(s=>{const url=urls.get(s.path);return url?[{team:s.team,url,backgroundStatus:s.backgroundStatus}]:[]}):undefined,
    jersey: {club: row.club, season: row.season, body: "#1f3862", accent: "#17243b", number: "#ffffff"},
  };
}
export async function loadCatalogue(): Promise<{fonts:Font[]; collections:CollectionRow[]}> {
  const [collections,{data,error}]=await Promise.all([
    loadCollections(),
    supabase.from("font_catalogue").select("*").eq("published", true).order("created_at", {ascending: false}),
  ]);
  if (error) throw error;
  // Applies to built-in examples and authenticated admin browsing too.
  const visibleCollections=collections.filter(c=>c.enabled);
  const rows=(data||[]) as FontRow[];
  const urls=await signPreviews(rows);
  return buildPublicCatalogue(visibleCollections,rows.map(r=>rowToFont(r,urls)));
}
// Both the legacy country source AND its World Cup destination must be enabled.
export function buildPublicCatalogue(collections:CollectionRow[],uploaded:Font[]) {
  const visibleCollections=collections.filter(c=>c.enabled);
  const keys=new Set(visibleCollections.map(c=>collectionKey(c.league,c.name)));
  const real=uploaded.filter(f=>keys.has(collectionKey(f.league,clubLabel(f))))
    .map(f=>f.league==="country"?{...f,league:"world-cup" as LeagueId}:f)
    .filter(f=>keys.has(collectionKey(f.league,clubLabel(f))));
  const examples=fonts.filter(f=>keys.has(collectionKey(f.league,clubLabel(f))) &&
    !real.some(r=>r.league===f.league&&sameCollection(clubLabel(r),clubLabel(f))&&seasonLabel(r)===seasonLabel(f)));
  const catalog=[...real,...examples].map(f=>{
    const c=visibleCollections.find(x=>x.league===f.league&&sameCollection(x.name,clubLabel(f)));
    return c?{...f,previewPreset:collectionPreview(c),...(f.league==="club"?{clubRegion:collectionRegion(c)}:{})}:f;
  });
  return {collections:visibleCollections.filter(c=>c.league!=="country"),fonts:catalog};
}
export function selectHotFonts(catalog:Font[]):Font[] {
  const first=["premier-league","laliga"].map(league=>{
    const candidates=catalog.filter(f=>f.league===league&&sameCollection(clubLabel(f),leagueWide));
    return candidates.find(f=>f.sourcePath&&f.hot)||candidates.find(f=>f.sourcePath)||candidates[0];
  }).filter((f):f is Font=>!!f);
  const ordered=[...first,...catalog.filter(f=>f.sourcePath&&f.hot),...catalog.filter(f=>!f.sourcePath),...catalog.filter(f=>f.sourcePath)];
  return [...new Map(ordered.map(f=>[f.id,f])).values()].slice(0,8);
}
export async function getFreeFile(f: Font) {
  if (!f.sourcePath) throw new Error("This is an illustrative preview, not a downloadable font.");
  throw new Error("All fonts require a verified purchase. Use the secure checkout and your emailed download link.");
}
export const fontTitle = (id: LeagueId) => leagues.find(l => l.id === id)?.name || id;
