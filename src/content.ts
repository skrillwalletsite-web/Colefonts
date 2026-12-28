import clubSeed from "./club-directory.json";
import teamPresets from "./team-preview-presets.json";

export const shop = {
  name: "ColeFonts",
  tagline:
    "Football fonts for every league. Premier League style free forever, LaLiga, Bundesliga, Serie A and Saudi Pro League kits from $19.",
  story:
    "ColeFonts was started by a designer who spent more weekends on the terraces than at a desk. Every font here is drawn for the beautiful game: scoreboard numerals, terrace banners, matchday graphics and kit lettering.",
  licensing:
    "The personal licence is free for fan art, footy podcast graphics, non-commercial designs and anything that never makes money. The commercial licence covers merchandise, club branding, YouTube channels, agencies and client work — one payment, use it forever.",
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
    name: "Club Fonts",
    note: "Club-specific matchday, European and cup namesets. Browse by country and team.",
  },
  {
    id: "country",
    name: "Country Fonts",
    note: "National team namesets and international tournament lettering.",
  },
  {
    id: "world-cup",
    name: "World Cup Fonts",
    note: "Tournament lettering and national team namesets across World Cup editions.",
  },
];

export const publicLeagues = leagues;
export const isNationalCollection = (league: string) => league === "country" || league === "world-cup";
export const isLeagueWideCategory = (league: string) => ["premier-league","laliga","serie-a","bundesliga","ligue-1","saudi-pro-league","mls"].includes(league);
export const adminLeagueName = (id: LeagueId) => leagueName(id);
export const clubDirectorySeed = clubSeed;
export const clubRegions = [...new Set(clubSeed.map(c=>c.region))];
export const normalizeName = (s:string) => s.normalize("NFD").replace(/[̀-ͯ]/g,"").trim().toLowerCase();
export const findClub = (name:string) => clubSeed.find(c=>normalizeName(c.name)===normalizeName(name));
export type PreviewStyle = { text: string; number: string; background: string; foreground: string };
export const PREVIEW_WATERMARK_STYLE = "center-v1";
export type PreviewMetadata = PreviewStyle & { actualText:string; actualNumber:string; characters:string; glyphCount:number; version?:number; watermarkStyle?:string };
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
  if(override&&typeof override.text==="string"&&typeof override.number==="string"&&/^#[0-9a-f]{6}$/i.test(override.background)&&/^#[0-9a-f]{6}$/i.test(override.foreground))return {...override};
  const preset=findPlayerPreset(league,club);
  if(preset){const {text,number,background,foreground}=preset;return {text,number,background,foreground};}
  const c=findClub(club);
  // No invented player names for teams without a verified roster example.
  return {text:(club&&club!=="League-wide"&&club!=="Tournament-wide"?club:"MATCHDAY").toUpperCase().slice(0,24),number:"10",background:c?.color||"#172943",foreground:c?.ink||"#ffffff"};
};

export type Font = {
  id: number | string;
  name: string;
  league: LeagueId;
  club?: string;
  season?: string;
  sourcePath?: string;
  competition?: string;
  clubRegion?: string;
  previewImage?: string;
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

export const fonts: Font[] = [
  {
    id: 0,
    name: "Premier Style",
    league: "premier-league",
    club: "League-wide",
    style: "The Premier League look",
    description:
      "Our flagship font. Heavy condensed letterforms modelled on the lettering used by the Premier League — scoreboard numerals, broadcast graphics and shirt numbering. If you want matchday in a headline, start here.",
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
    name: "Nou Camp",
    league: "club",
    style: "LaLiga showcase font",
    description:
      "Wide, confident letterforms in the Spanish league tradition. Built for Blaugrana graphics, El Clásico watch posters and anything that needs a bit of Catalan swagger.",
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
    name: "Südkurve",
    league: "club",
    style: "Bundesliga showcase font",
    description:
      "Sharp, engineered lettering from the German terraces. Precision-built for scoreboard graphics, Munich ultra banners and any numbers that need to look faster.",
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
    name: "Curva Nord",
    league: "club",
    style: "Serie A showcase font",
    description:
      "Italian flair with an edge — squarish, elegant lettering for Nerazzurri graphics, Derby d'Italia posters and European nights.",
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
    name: "Riyadh Nights",
    league: "club",
    style: "Saudi Pro League showcase font",
    description:
      "Sleek and tall, drawn for the league that took over the transfer window. Made for desert-night matchday graphics and Saudi league watch guides.",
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
    name: "Terrace Condensed",
    league: "club",
    style: "Squad numbers & banners",
    description:
      "A tall condensed workhorse. Built for terrace banners, fixture lists and tight headline spaces where every inch counts.",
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
    name: "Scoreboard Slab",
    league: "club",
    style: "Old-school grounds",
    description:
      "Flat-topped and unapologetic, inspired by the flip-board scoreboards of older grounds. Zero-nonsense capitals that punch through grass-stained photography.",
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
    name: "Away Days",
    league: "club",
    style: "Fanzines & stickers",
    description:
      "A rounded, loud display font with the energy of a coach full of fans. Made for fanzine covers, sticker sheets and club social posts.",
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
    note: "Free forever for fan art, school projects and anything non-commercial.",
  },
  {
    id: 1,
    name: "Commercial licence",
    note: "One payment. Merch, club branding, client work — use it forever.",
  },
];

export const reviews = [
  [
    "Danny M.",
    "Premier Style",
    0,
    "I run a non-league club's social accounts and this font instantly made our graphics look broadcast-level. Fans noticed in a week.",
  ],
  [
    "Priya S.",
    "Nou Camp",
    1,
    "Used it for our Clásico watch party posters. The wide letterforms feel properly LaLiga.",
  ],
  [
    "Tomás R.",
    "Curva Nord",
    3,
    "Our podcast cover went from amateur to proper European nights vibes. Worth every penny.",
  ],
] as const;

export const findFont = (id: number) => fonts.find((f) => f.id === id)!;
export const fontLink = (f: Font) =>
  "#font/" + (typeof f.id === "string" ? f.id : f.name.toLowerCase().replaceAll(" ", "-"));
export const leagueName = (id: LeagueId) =>
  leagues.find((l) => l.id === id)!.name;
