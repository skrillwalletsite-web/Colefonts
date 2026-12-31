import clubSeed from "./club-directory.json";
import teamPresets from "./team-preview-presets.json";
import {homeKitPalette,isKitColor,isKitPattern,type KitPattern} from "./homeKits";

export const shop = {
  name: "ColeFonts",
  tagline:
    "Football fonts and namesets by league, club and season.",
  story:
    "ColeFonts was started by a designer who spent more weekends on the terraces than at a desk. Every font here is drawn for the beautiful game: scoreboard numerals, terrace banners, matchday graphics and kit lettering.",
  licensing:
    "Every available font is priced at $2.00 or ₦2,000. Use your purchased font according to its applicable licence; do not redistribute the original font file.",
};

export type LeagueId =
  | "premier-league"
  | "laliga"
  | "bundesliga"
  | "serie-a"
  | "ligue-1"
  | "saudi-pro-league"
  | "mls"
  | "country"
  | "world-cup"
  | "club";

export const leagues: {
  id: LeagueId;
  name: string;
  note: string;
}[] = [
  {
    id: "premier-league",
    name: "Premier League",
    note: "Broadcast-style condensed lettering, the classic PL look.",
  },
  {
    id: "laliga",
    name: "LaLiga",
    note: "Flowing Spanish league style with strong, wide letterforms.",
  },
  {
    id: "serie-a",
    name: "Serie A",
    note: "Italian flair — elegant squarish lettering with attitude.",
  },
  {
    id: "bundesliga",
    name: "Bundesliga",
    note: "German precision — sharp, engineered, built for numbers.",
  },
  {
    id: "ligue-1",
    name: "Ligue 1",
    note: "French league namesets and matchday lettering.",
  },
  {
    id: "saudi-pro-league",
    name: "Saudi Pro League",
    note: "Modern Middle-Eastern league style, sleek and tall.",
  },
  {
    id: "mls",
    name: "Major League Soccer (MLS)",
    note: "Jersey lettering from North American football clubs.",
  },
  {
    id: "club",
    name: "UCL Fonts",
    note: "Champions League and club-specific lettering. Browse by country, club and season.",
  },
  {
    id: "country",
    name: "Legacy country collections",
    note: "National team namesets and international tournament lettering.",
  },
  {
    id: "world-cup",
    name: "World Cup Fonts",
    note: "Tournament lettering and national team namesets across World Cup editions.",
  },
];

export const publicLeagues = leagues.filter(l=>l.id!=="country");
export const isNationalCollection = (league: string) => league === "country" || league === "world-cup";
export const isLeagueWideCategory = (league: string) => ["premier-league","laliga","serie-a","bundesliga","ligue-1","saudi-pro-league","mls"].includes(league);
export const adminLeagueName = (id: LeagueId) => id==="country"?"Legacy country (existing only)":leagueName(id);
export const clubDirectorySeed = clubSeed;
export const clubRegions = [...new Set(clubSeed.map(c=>c.region))];
export const normalizeName = (s:string) => s.normalize("NFD").replace(/[̀-ͯ]/g,"").trim().toLowerCase();
export const findClub = (name:string) => clubSeed.find(c=>normalizeName(c.name)===normalizeName(name));
export type PreviewStyle = { text: string; number: string; background: string; foreground: string; accent?:string; kitPattern?:KitPattern };
export const PREVIEW_WATERMARK_STYLE = "center-v1";
export const FONT_PRICE_USD = 2;
export const FONT_PRICE_NGN = 2000;
export const fontPriceLabel=(count=1)=>"$"+(FONT_PRICE_USD*count).toFixed(2)+" / ₦"+(FONT_PRICE_NGN*count).toLocaleString("en-NG");
export type PreviewMetadata = PreviewStyle & { actualText:string; actualNumber:string; characters:string; glyphCount:number; version?:number; watermarkStyle?:string; kitBackgroundVersion?:string; layoutVersion?:number; artwork?:import("./seasonKits").ArtworkSettings; backgroundStatus?:string; slides?:{team:string;path:string;backgroundStatus:string}[] };
type PlayerPreset = PreviewStyle & { reference: string };
const playerPresets = teamPresets as {clubs: Record<string,PlayerPreset>; countries: Record<string,PlayerPreset>; leagues:Record<string,PlayerPreset>};
const teamKey = (name:string)=>normalizeName(name).replace(/[’']/g,"");
export function findPlayerPreset(league:string,club:string):PlayerPreset|undefined {
  const key=teamKey(club);
  if (isNationalCollection(league) && club!=="Tournament-wide") return playerPresets.countries[key];
  if (club && club!=="League-wide" && club!=="Tournament-wide") return playerPresets.clubs[key];
  return playerPresets.leagues[league];
}
export const defaultPreviewStyle = (league: string, club: string, override?: PreviewStyle|null):PreviewStyle => {
  const preset=findPlayerPreset(league,club), palette=homeKitPalette(league,club), c=findClub(club);
  const fallback:PreviewStyle={
    text:preset?.text||"ALPHABET",number:preset?.number||"10",
    background:preset?.background||c?.color||"#172943",foreground:preset?.foreground||c?.ink||"#ffffff"
  };
  const base:PreviewStyle={...fallback,...(palette||{accent:fallback.background,kitPattern:"plain"})};
  if(override&&typeof override.text==="string"&&typeof override.number==="string"&&isKitColor(override.background)&&isKitColor(override.foreground)){
    // Old custom colors remain editable; explicit new pattern settings win.
    if(isKitPattern(override.kitPattern))return {...override,accent:isKitColor(override.accent)?override.accent:override.background};
    if(palette&&override.background.toLowerCase()===fallback.background.toLowerCase()&&override.foreground.toLowerCase()===fallback.foreground.toLowerCase())return base;
    return {...override,accent:override.background,kitPattern:"plain"};
  }
  return base;
};

export type Font = {
  id: number | string;
  name: string;
  league: LeagueId;
  club?: string;
  season?: string;
  sourcePath?: string;
  hot?: boolean;
  competition?: string;
  clubRegion?: string;
  previewImage?: string;
  previewSlides?: {team:string;url:string;backgroundStatus:string}[];
  specimenImage?: string;
  previewMetadata?: PreviewMetadata;
  previewPreset?: PreviewStyle;
  style: string;
  description: string;
  free: boolean;
  price: number;
  badge: string;
  weights: string;
  sample: string;
  file: string;
  css: string;
  stack: string;
  // jersey showcase: which club's latest kit this font is displayed on
  jersey: {
    club: string;
    season: string;
    // optional admin-uploaded jersey photo (public URL)
    image?: string;
    // kit colors
    body: string;
    accent: string;
    number: string;
    pattern?: "stripes" | "pinstripes" | "plain";
  };
};

// Illustrative watermarked images, not saleable font files. Actual uploads replace
// the matching league/club/season sample without changing other records.
function referenceFont(id:string, name:string, league:LeagueId, club:string, season:string, image:string, color:string, ink:string, competition?:string):Font {
  return {
    id:"sample-"+id,name,league,club,season,competition,
    description:league==="bundesliga"?"Bayern-inspired visual reference only; not a verified league-wide font. The sample will be replaced when the original file is uploaded.":"Illustrative visual reference only. The actual font and exact glyphs will be available when the original font file is uploaded.",
    style:"Illustrative nameset preview",free:false,price:FONT_PRICE_USD,badge:"Preview only",
    weights:"Reference artwork · not a downloadable font",sample:"ABCDEFGHIJKLMNOPQRSTUVWXYZ 0123456789",
    file:"",css:"",stack:"system-ui, sans-serif",previewImage:"/images/specimens/"+image,
    jersey:{club,season,body:color,accent:color,number:ink,pattern:"plain"}
  };
}
export const fonts: Font[] = [
  referenceFont("premier-league-2627","Premier League 2026/27","premier-league","League-wide","2026/27","premier-league-2627.webp","#c8102e","#fff"),
  referenceFont("laliga-2627","LaLiga 2026/27","laliga","League-wide","2026/27","laliga-2627.webp","#861332","#ffde37"),
  referenceFont("serie-a-2627","Serie A 2026/27","serie-a","League-wide","2026/27","serie-a-2627.webp","#153c91","#fff"),
  referenceFont("bundesliga-2627","Bundesliga 2026/27","bundesliga","League-wide","2026/27","bundesliga-2627.webp","#bb1232","#fff"),
  // Illustrations are distinct from verified, uploaded font files.
  referenceFont("arsenal-ucl-2627","Arsenal UCL 2026/27","club","Arsenal","2026/27","arsenal-ucl-2627.webp","#bc1026","#fff","Champions League"),
  referenceFont("barcelona-ucl-2627","Barcelona UCL 2026/27","club","Barcelona","2026/27","barcelona-ucl-2627.webp","#a50044","#ffd700","Champions League"),
  referenceFont("bayern-ucl-2627","Bayern Munich UCL 2026/27","club","Bayern München","2026/27","bayern-ucl-2627.webp","#dc052d","#fff","Champions League"),
  referenceFont("inter-ucl-2526","Inter Milan UCL 2025/26","club","Inter Milan","2025/26","inter-ucl-2526.webp","#102451","#56e2ee","Champions League"),

];
export const legacyJerseyFonts: Font[] = [
  {
    id: 0,
    name: "Premier League",
    league: "premier-league",
    club: "League-wide",
    style: "The Premier League look",
    description: "Legacy admin jersey record",
    free: true,
    price: 0,
    badge: "Flagship",
    weights: "Single weight · Uppercase-optimised",
    sample: "MATCHDAY 90+3",
    file: "/fonts/anton-latin-400-normal.woff2",
    css: "@fontsource/anton",
    stack: '"Anton", sans-serif',
    jersey: {
      club: "Arsenal",
      season: "2026/27 home kit",
      body: "#ef0107",
      accent: "#ffffff",
      number: "#ffffff",
      pattern: "plain",
    },
  },
  {
    id: 1,
    name: "Barcelona",
    league: "club",
    style: "LaLiga showcase font",
    description: "Legacy admin jersey record",
    free: false,
    price: 24,
    badge: "LaLiga",
    weights: "Single weight · Numerals tuned for kits",
    sample: "MÉS QUE UN CLUB",
    file: "/fonts/archivo-black-latin-400-normal.woff2",
    css: "@fontsource/archivo-black",
    stack: '"Archivo Black", sans-serif',
    jersey: {
      club: "Barcelona",
      season: "2026/27 home kit",
      body: "#a50044",
      accent: "#004d98",
      number: "#ffd700",
      pattern: "stripes",
    },
  },
  {
    id: 2,
    name: "Bayern Munich",
    league: "club",
    style: "Bundesliga showcase font",
    description: "Legacy admin jersey record",
    free: false,
    price: 22,
    badge: "Bundesliga",
    weights: "Single weight · Numerals tuned for kits",
    sample: "MIA SAN MIA",
    file: "/fonts/saira-condensed-latin-600-normal.woff2",
    css: "@fontsource/saira-condensed",
    stack: '"Saira Condensed", sans-serif',
    jersey: {
      club: "Bayern München",
      season: "2026/27 home kit",
      body: "#dc052d",
      accent: "#0066b2",
      number: "#ffffff",
      pattern: "pinstripes",
    },
  },
  {
    id: 3,
    name: "Inter Milan",
    league: "club",
    style: "Serie A showcase font",
    description: "Legacy admin jersey record",
    free: false,
    price: 24,
    badge: "Serie A",
    weights: "Single weight · Numerals tuned for kits",
    sample: "PAZZA INTER",
    file: "/fonts/rajdhani-latin-700-normal.woff2",
    css: "@fontsource/rajdhani",
    stack: '"Rajdhani", sans-serif',
    jersey: {
      club: "Inter Milan",
      season: "2026/27 home kit",
      body: "#0b1f3f",
      accent: "#1e78d7",
      number: "#ffdf00",
      pattern: "stripes",
    },
  },
  {
    id: 4,
    name: "Al Hilal",
    league: "club",
    style: "Saudi Pro League showcase font",
    description: "Legacy admin jersey record",
    free: false,
    price: 22,
    badge: "Saudi Pro",
    weights: "Single weight · Numerals tuned for kits",
    sample: "الهلال · HILAL",
    file: "/fonts/chakra-petch-latin-700-normal.woff2",
    css: "@fontsource/chakra-petch",
    stack: '"Chakra Petch", sans-serif',
    jersey: {
      club: "Al Hilal",
      season: "2026/27 home kit",
      body: "#1560bd",
      accent: "#0a3d75",
      number: "#ffffff",
      pattern: "plain",
    },
  },
  {
    id: 5,
    name: "Liverpool",
    league: "club",
    style: "Squad numbers & banners",
    description: "Legacy admin jersey record",
    free: false,
    price: 29,
    badge: "Club font",
    weights: "Light · Regular · Bold",
    sample: "TOP OF THE LEAGUE",
    file: "/fonts/oswald-latin-wght-normal.woff2",
    css: "@fontsource-variable/oswald",
    stack: '"Oswald Variable", sans-serif',
    jersey: {
      club: "Liverpool",
      season: "2026/27 home kit",
      body: "#c8102e",
      accent: "#f6eb61",
      number: "#ffffff",
      pattern: "plain",
    },
  },
  {
    id: 6,
    name: "Manchester United",
    league: "club",
    style: "Old-school grounds",
    description: "Legacy admin jersey record",
    free: false,
    price: 24,
    badge: "Club font",
    weights: "Single weight · Numerals tuned for scores",
    sample: "FULL TIME 3-2",
    file: "/fonts/bebas-neue-latin-400-normal.woff2",
    css: "@fontsource/bebas-neue",
    stack: '"Bebas Neue", sans-serif',
    jersey: {
      club: "Manchester United",
      season: "2026/27 home kit",
      body: "#da291c",
      accent: "#fbe122",
      number: "#ffffff",
      pattern: "plain",
    },
  },
  {
    id: 7,
    name: "Real Madrid",
    league: "club",
    style: "Fanzines & stickers",
    description: "Legacy admin jersey record",
    free: false,
    price: 19,
    badge: "Club font",
    weights: "Single weight · Full A–Z, a–z & figures",
    sample: "AWAY DAYS ALL SEASON",
    file: "/fonts/bungee-latin-400-normal.woff2",
    css: "@fontsource/bungee",
    stack: '"Bungee", sans-serif',
    jersey: {
      club: "Real Madrid",
      season: "2026/27 home kit",
      body: "#febe10",
      accent: "#00529f",
      number: "#00529f",
      pattern: "plain",
    },
  },
];

export const uses = [
  "Shirt & squad numbering",
  "Scoreboards & match graphics",
  "Club social media",
  "Fanzines & match programmes",
  "Terrace banners",
  "Podcast & YouTube covers",
];

export type License = { id: number; name: string; note: string };

export const licenses: License[] = [
  {
    id: 0,
    name: "Personal licence",
    note: "Personal use according to the applicable licence. All available fonts cost $2.00 or ₦2,000.",
  },
  {
    id: 1,
    name: "Commercial licence",
    note: "Commercial use according to the applicable licence. Verify permitted use before distributing work.",
  },
];

export const fontLink = (f: Font) =>
  "#font/" + (typeof f.id === "string" ? f.id : f.name.toLowerCase().replaceAll(" ", "-"));
export const leagueName = (id: LeagueId) =>
  leagues.find((l) => l.id === id)?.name || id;
