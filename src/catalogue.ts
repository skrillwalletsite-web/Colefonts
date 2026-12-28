import { supabase } from "./supabaseClient";
import { fonts, leagues, leagueName, findClub, defaultPreviewStyle, type PreviewStyle, type Font, type LeagueId, type PreviewMetadata } from "./content";

export const leagueWide = "League-wide";
export type CollectionRow = {league: LeagueId; name: string; normalized_name: string; enabled: boolean; club_region?: string; crest_path?: string|null; preview_style?:PreviewStyle|null};
export const collectionPreview = (row:CollectionRow) => defaultPreviewStyle(row.league,row.name,row.preview_style);
export const fontPreviewStyle = (f:Font) => f.previewMetadata || f.previewPreset || defaultPreviewStyle(f.league,clubLabel(f));
export const collectionRegion = (row:CollectionRow) => row.club_region?.trim() || findClub(row.name)?.region || "Other clubs";
export const collectionCrest = (row:CollectionRow) => row.crest_path ? coverUrl(row.crest_path) : findClub(row.name)?.crest || undefined;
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
  competition?:string; preview_path?:string|null; specimen_path?:string|null; preview_metadata?:PreviewMetadata|null;
};
export const coverUrl = (path: string) => supabase.storage.from("font-covers").getPublicUrl(path).data.publicUrl;
export function rowToFont(row: FontRow): Font {
  return {
    id: row.id, name: row.name, league: row.league, club: row.club, season: row.season,
    style: "Jersey lettering", description: row.description, free: Number(row.price) === 0,
    price: Number(row.price), badge: Number(row.price) === 0 ? "Free" : "Premium",
    weights: row.font_path.split(".").pop()?.toUpperCase() + " font file",
    sample: [row.preview_metadata?.actualText,row.preview_metadata?.actualNumber].filter(Boolean).join(" ")||[defaultPreviewStyle(row.league,row.club).text,defaultPreviewStyle(row.league,row.club).number].join(" "), file: "", css: "", stack: '"Anton", sans-serif',
    sourcePath: row.font_path, competition:row.competition||"", previewImage:row.preview_path?coverUrl(row.preview_path):undefined, specimenImage:row.specimen_path?coverUrl(row.specimen_path):undefined, previewMetadata:row.preview_metadata||undefined, jersey: {club: row.club, season: row.season, body: "#1f3862", accent: "#17243b", number: "#ffffff", image: row.cover_path ? coverUrl(row.cover_path) : undefined},
  };
}
export async function loadCatalogue(): Promise<{fonts:Font[]; collections:CollectionRow[]}> {
  const [collections,{data,error}]=await Promise.all([
    loadCollections(),
    supabase.from("font_catalogue").select("*").eq("published", true).order("created_at", {ascending: false}),
  ]);
  if (error) throw error;
  const keys=new Set(collections.filter(c=>c.enabled).map(c=>collectionKey(c.league,c.name)));
  // Applies to built-in examples and authenticated admin browsing too.
  const visibleCollections=collections.filter(c=>c.enabled);
  const catalog=[...(data as FontRow[]).map(rowToFont), ...fonts].filter(f=>keys.has(collectionKey(f.league,clubLabel(f)))).map(f=>{
    const c=visibleCollections.find(x=>x.league===f.league&&sameCollection(x.name,clubLabel(f)));
    return c?{...f,previewPreset:collectionPreview(c),...(f.league==="club"?{clubRegion:collectionRegion(c)}:{})}:f;
  });
  return {collections:visibleCollections,fonts:catalog};
}
export async function getFreeFile(f: Font) {
  if (!f.sourcePath) return f.file;
  if (!f.free) throw new Error("Premium downloads require a verified purchase.");
  const {data, error} = await supabase.storage.from("font-files").createSignedUrl(f.sourcePath, 120);
  if (error) throw error;
  return data.signedUrl;
}
export const fontTitle = (id: LeagueId) => leagues.find(l => l.id === id)?.name || id;
