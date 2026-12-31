import {defaultPreviewStyle,findClub,isLeagueWideCategory,leagueName,type LeagueId,type PreviewStyle} from "./content";
import type {KitPattern} from "./homeKits";
export const PL_TEAMS=["Arsenal","Chelsea","Manchester United","Liverpool","Aston Villa","Tottenham Hotspur"] as const;
export type KitIdentity={name:string;league:LeagueId;club:string;season:string;competition?:string};
export type Format="TTF"|"OTF"|"WOFF"|"WOFF2";
export const FORMATS:Format[]=["TTF","OTF","WOFF","WOFF2"];
export type ArtworkSettings={effect:"plain"|"print"|"outline";formats:Format[];manual:boolean;assets?:Record<string,string>};
export type KitReference={style:PreviewStyle;status:"league"|"season-reference"|"unverified";reference?:string;patternNote:string;crest?:string};
type Entry=[string,string,KitPattern,string,string,string];
const refs:Record<string,Entry>={};
const put=(team:string,season:string,entry:Entry)=>{refs[team.toLowerCase()+":"+season]=entry;};
const pl25="https://www.premierleague.com/en/news/4309019/premier-league-club-kits-for-the-202526-season";
const pl26="https://www.premierleague.com/en/news/4658330/premier-league-club-kits-for-202627-season";
const pl24="https://www.premierleague.com/en/news/4025167";
const kit=(team:string,year:string,bg:string,accent:string,pattern:KitPattern,fg:string,note:string,source:string)=>put(team,year,[bg,accent,pattern,fg,note,source]);
// Reference-informed fabric illustrations, not extracted photographs. Never reuse a different season automatically.
kit("Arsenal","2024/25","#bc1528","#f5f4ee","side-panels","#ffffff","Red and white panels",pl24);
kit("Chelsea","2024/25","#153d9e","#2663c6","geometric","#ffffff","Blue tonal graphic",pl24);
kit("Manchester United","2024/25","#c11e2e","#9b1223","gradient-stripes","#ffffff","Red tonal fabric",pl24);
kit("Liverpool","2024/25","#b6192b","#d2a949","pinstripes","#ffffff","Red with fine gold detailing",pl24);
kit("Aston Villa","2024/25","#771b42","#a1c8e7","side-panels","#ffffff","Claret and sky-blue panels",pl24);
kit("Tottenham Hotspur","2024/25","#f3f3f1","#172541","side-panels","#16243e","White and navy",pl24);
kit("Arsenal","2025/26","#bd1426","#f7f5ed","side-panels","#ffffff","Red body, white panels",pl25);
kit("Chelsea","2025/26","#123c97","#1f50b7","geometric","#ffffff","Blue graphic fabric",pl25);
kit("Manchester United","2025/26","#bd1527","#8d1020","pinstripes","#ffffff","Red tonal texture",pl25);
kit("Liverpool","2025/26","#b81729","#8d1220","pinstripes","#ffffff","Red tonal fabric",pl25);
kit("Aston Villa","2025/26","#771d42","#9ac7e9","side-panels","#ffffff","Claret and sky-blue panels",pl25);
kit("Tottenham Hotspur","2025/26","#f4f4f1","#182b49","side-panels","#17253f","White and navy panels",pl25);
kit("Arsenal","2026/27","#b91424","#f7f5ed","side-panels","#ffffff","Red and white home colours",pl26);
kit("Chelsea","2026/27","#1544a4","#102f84","geometric","#ffffff","Blue home palette",pl26);
kit("Manchester United","2026/27","#c51729","#961122","pinstripes","#ffffff","Red home palette",pl26);
kit("Liverpool","2026/27","#b91a2b","#d44245","geometric","#ffffff","Red graphic fabric",pl26);
kit("Aston Villa","2026/27","#761c42","#97c8e8","side-panels","#ffffff","Claret and sky blue",pl26);
kit("Tottenham Hotspur","2026/27","#f4f4f0","#14233d","side-panels","#14233d","White and navy",pl26);
kit("AC Milan","2024/25","#ad0e27","#14151b","stripes","#ffffff","Red and black vertical stripes","https://www.acmilan.com/en/news/articles/media/2024-05-23/ac-milan-and-puma-launch-2024-25-home-kit");
kit("Newcastle United","2024/25","#f3f1eb","#17191d","stripes","#ffffff","Black and white stripes","https://www.newcastleunited.com/en/news/newcastle-united-and-adidas-unveil-home-kit-for-2024-25-season");
kit("Real Madrid","2024/25","#f3f2ef","#dad9d6","houndstooth","#171c25","White tonal woven pattern","https://news.adidas.com/sports-performance/adidas-and-real-madrid-reveal-white-home-kit-rooted-in-tradition-for-2024-25-season/s/6c62faf7-a3a5-4b7b-a66f-bb7858d5d548");
kit("Real Madrid","2025/26","#faf9f6","#dedbd3","geometric","#17223a","White stadium-inspired texture","https://www.adidas.com/us/real-madrid-25-26-home-jersey/JN8869.html");
kit("Bayern München","2024/25","#be1529","#8b1021","pinstripes","#ffffff","Treble red design","https://fcbayern.com/fcbayerntv/en/videos/2024/05/video-bayern-new-home-kit-for-2024-25");
kit("Al Nassr","2024/25","#f5d324","#172b5d","side-panels","#172b5d","Yellow with blue panels","https://www.footyheadlines.com/2024/03/al-nassr-2024-home-kit.html");
kit("Inter Milan","2015/16","#153b93","#111318","stripes","#ffffff","Blue and black stripes","https://www.footballkitarchive.com/inter-milan-2015-16-home-kit-1966/");
kit("Manchester City","2025/26","#98c7e8","#f0f6fc","sash","#172744","Sky blue with diagonal white sash","https://live.mancity.com/news/club/202526-puma-home-kit-launch-63882581");
const nike22="https://about.nike.com/en/newsroom/releases/introducing-nike-s-2022-men-s-national-team-collections";
kit("Brazil","2022","#f7da26","#dbba0d","geometric","#173a29","Yellow tonal jaguar-inspired fabric",nike22);
kit("England","2022","#f5f6f4","#182b51","side-panels","#152544","White and blue contrast",nike22);
kit("Argentina","2024","#85c8e8","#f7f8f4","stripes","#172c43","Sky-blue and white stripes; gold detailing reference","https://www.footballkitarchive.com/argentina-2024-home-kit-152366/");
kit("Argentina","2026","#79b9e1","#f6f8f6","gradient-stripes","#142e45","Gradient sky-blue stripes and white","https://www.footyheadlines.com/2025/02/argentina-2026-home-kit.html");
kit("Portugal","2024","#bf2034","#175435","side-panels","#f9ebd3","Red with green and dark trim","https://www.footballkitarchive.com/portugal-2024-home-kit-218888/");
kit("Nigeria","2020","#137951","#f3f5ec","geometric","#ffffff","Green and white Agbada-inspired graphic","https://www.footballkitarchive.com/nigeria-2020-home-kit-7628/");
kit("Barcelona","2019/20","#143c86","#a81538","checkerboard","#ffdf42","Blue and red checkerboard","https://www.fcbarcelona.com/en/news/1234297/");
kit("Argentina","2022","#87c6e9","#f7f7f4","stripes","#192842","Sky-blue and white stripes","https://www.footballkitarchive.com/argentina-2022-home-kit-61780/");
kit("Ajax","2024/25","#f7f6f3","#b81b2b","center-stripe","#161b26","White and red central panel","https://english.ajax.nl/articles/ajax-and-adidas-introduce-home-kit-and-pre-match-shirt");
kit("Chelsea","2019/20","#1740a3","#123584","geometric","#ffffff","Rush blue with tonal stadium-inspired graphic","https://www.footyheadlines.com/2018/10/nike-chelsea-19-20-home-kit.html");
kit("Corinthians","2016","#f5f5f3","#1c1e20","plain","#171717","White with dark collar accent","https://www.footballkitarchive.com/sc-corinthians-paulista-2016-home-kit-21679/");
const leaguePalettes:Record<string,[string,string,string]>={
 "premier-league":["#310832","#7c165f","#ffffff"],laliga:["#b81b25","#6b0925","#ffffff"],"serie-a":["#10274e","#1064aa","#ffffff"],bundesliga:["#b81726","#79111e","#ffffff"],"ligue-1":["#112049","#2059a3","#ffffff"],"saudi-pro-league":["#123a39","#357760","#ffffff"],mls:["#12233f","#b22138","#ffffff"],"world-cup":["#191b29","#67522e","#ffffff"]
};
function normalize(s:string){return s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();}
export function canonicalTeam(s:string){const key=normalize(s);return ({"bayern munich":"bayern munchen","fc bayern munchen":"bayern munchen","fc barcelona":"barcelona","barça":"barcelona","al nasr":"al nassr","al-nassr":"al nassr","inter":"inter milan","man utd":"manchester united","man u":"manchester united","tottenham":"tottenham hotspur","psg":"paris saint-germain","newcastle":"newcastle united","sc corinthians paulista":"corinthians","ajax amsterdam":"ajax"} as Record<string,string>)[key]||key;}
export function isShared(identity:KitIdentity){return isLeagueWideCategory(identity.league)&&identity.club.trim().toLowerCase()==="league-wide" || identity.league==="world-cup"&&identity.club==="Tournament-wide";}
export function isPL(identity:KitIdentity){return identity.league==="premier-league"&&isShared(identity);}
export function kitReference(identity:KitIdentity,team?:string):KitReference{
 const club=team||identity.club;const key=canonicalTeam(club);
 const named=team? "club":identity.league;
 const base=defaultPreviewStyle(named,club);
 if(!team&&isShared(identity)){
  const p=leaguePalettes[identity.league]||["#24212d","#70204b","#ffffff"];
  return {style:{...base,background:p[0],accent:p[1],foreground:p[2],kitPattern:"league-graphic"},status:"league",patternNote:leagueName(identity.league)+"-inspired graphics",crest:"/images/leagues/"+identity.league+".png"};
 }
 const c=findClub(club)||findClub(key)|| (key==="bayern munchen"?findClub("Bayern München"):undefined);
 const entry=Object.entries(refs).find(([ref])=>{const i=ref.lastIndexOf(":");return canonicalTeam(ref.slice(0,i))===key&&ref.slice(i+1)===identity.season;})?.[1];
 if(entry)return {style:{...base,background:entry[0],accent:entry[1],kitPattern:entry[2],foreground:entry[3]},status:"season-reference",patternNote:entry[4],reference:entry[5],crest:c?.crest};
 return {style:base,status:"unverified",patternNote:"Team-colour illustration — exact season background not verified",crest:c?.crest};
}
export const formatForPath=(path:string):Format[]=>{const ext=path.split(".").pop()?.toUpperCase();return FORMATS.filter(f=>f===ext);};
