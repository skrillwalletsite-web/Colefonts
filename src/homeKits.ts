export const KIT_BACKGROUND_VERSION = "home-kit-v1";
export const kitPatterns = [
  ["plain","Plain fabric"],["side-panels","Contrast side panels"],["stripes","Vertical stripes"],
  ["pinstripes","Fine pinstripes"],["center-stripe","Central stripe"],["geometric","Tonal geometric fabric"],["houndstooth","Tonal woven pattern"],["sash","Diagonal sash"],["league-graphic","League graphic"],["checkerboard","Checkerboard"],["gradient-stripes","Gradient stripes"]
] as const;
export type KitPattern = typeof kitPatterns[number][0];
export type KitPalette = {background:string;foreground:string;accent:string;kitPattern:KitPattern};
const home:Record<string,KitPalette>={
  arsenal:{background:"#bc1026",foreground:"#ffffff",accent:"#ffffff",kitPattern:"side-panels"},
  barcelona:{background:"#861332",foreground:"#ffde37",accent:"#122d71",kitPattern:"stripes"},
  "bayern munchen":{background:"#af102a",foreground:"#ffffff",accent:"#811126",kitPattern:"pinstripes"},
  "inter milan":{background:"#153c91",foreground:"#ffffff",accent:"#10151e",kitPattern:"stripes"},
  "paris saint-germain":{background:"#102453",foreground:"#ffffff",accent:"#af1631",kitPattern:"center-stripe"},
  "al nassr":{background:"#ffdc24",foreground:"#122044",accent:"#122044",kitPattern:"side-panels"},
  "inter miami":{background:"#f4a3bf",foreground:"#19171c",accent:"#19171c",kitPattern:"side-panels"},
  "ac milan":{background:"#b60c26",foreground:"#ffffff",accent:"#131418",kitPattern:"stripes"},
  juventus:{background:"#181b20",foreground:"#ffffff",accent:"#32363f",kitPattern:"stripes"},
  "atletico madrid":{background:"#ab1529",foreground:"#ffffff",accent:"#852135",kitPattern:"stripes"},
  "newcastle united":{background:"#17191e",foreground:"#ffffff",accent:"#34383f",kitPattern:"stripes"},
  "manchester city":{background:"#9bcae9",foreground:"#142647",accent:"#b8def3",kitPattern:"pinstripes"},
  "real madrid":{background:"#f4f5f6",foreground:"#161b26",accent:"#dce1e9",kitPattern:"pinstripes"},
  "borussia dortmund":{background:"#f7da23",foreground:"#141414",accent:"#141414",kitPattern:"side-panels"}
};
const representative:Record<string,string>={
  "premier-league":"arsenal","laliga":"barcelona","bundesliga":"bayern munchen",
  "serie-a":"inter milan","ligue-1":"paris saint-germain","saudi-pro-league":"al nassr","mls":"inter miami"
};
const normalize=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
export function homeKitPalette(league:string,club:string):KitPalette|undefined {
  let key=normalize(club);
  if(!key||key==="league-wide")key=representative[league]||"";
  key=({"bayern munich":"bayern munchen","fc barcelona":"barcelona","psg":"paris saint-germain","al nasr":"al nassr","inter":"inter milan"} as Record<string,string>)[key]||key;
  return home[key];
}
export const isKitPattern=(v:unknown):v is KitPattern=>kitPatterns.some(([key])=>v===key);
export const isKitColor=(v:unknown):v is string=>typeof v==="string"&&/^#[0-9a-f]{6}$/i.test(v);
export const patternTouchesGlyphs=(p:KitPattern|undefined)=>p==="stripes"||p==="pinstripes"||p==="center-stripe";
