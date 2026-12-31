import { useState, useEffect, useLayoutEffect, useRef, createContext, useContext, lazy, Suspense, type ReactNode } from "react";
import {
  ArrowRight,
  ArrowLeft,
  ChevronRight,
  FileText,
  Globe2,
  Layers3,
  Shield,
  Menu,
  Play,
  Pause,
  Search,
  ShoppingBag,
  Shirt,
  Trophy,
  X,
} from "lucide-react";
import {
  leagues,
  publicLeagues,
  isNationalCollection,
  isLeagueWideCategory,
  clubRegions,
  normalizeName,
  licenses,
  fontPriceLabel,
  fontLink,
  leagueName,
  shop,
  type Font,
  type LeagueId,
} from "./content";
import { ClubCrest } from "./ClubCrest";
import {GuestCheckout,FontRequest,Receipt,Recover,Downloads} from "./Commerce";
const CatalogueAdmin=lazy(()=>import("./CatalogueAdmin").then(m=>({default:m.CatalogueAdmin})));
import { collectionKey, sameCollection, matchesFont, seasonLabel, clubLabel, collectionRegion, leagueWide, loadCatalogue, selectHotFonts, seasons, calendarSeasons, worldCupSeasons, type CollectionRow } from "./catalogue";
import "@fontsource-variable/dm-sans";
import "@fontsource/archivo-black/latin-400.css";

type Line = { fontId: number | string; licenseId: number; qty: number };
type Add = (font: Font, licenseId: number, qty?: number) => void;
const Catalogue = createContext<Font[]>([]);
const Collections = createContext<CollectionRow[]>([]);
const linePrice=(l:Line,catalog:Font[])=>catalog.some(f=>f.id===l.fontId&&!!f.sourcePath)?1:0;
const leagueLink = (league: string, club?: string, region?:string) => "#fonts?" + new URLSearchParams({league, ...(club ? {club} : {}), ...(region ? {region} : {})}).toString();
const links = (
  <>
    <a href="#fonts">All Fonts</a>
    <a href="#leagues">Leagues</a>
    <a href={leagueLink("club")}>UCL Fonts</a>
    <a href={leagueLink("world-cup")}>World Cup Fonts</a>
    <a href="#licenses">Licensing</a>
    <a href="#request">Request a Font</a>
    
  </>
);
type NavigationMark = LeagueId | "all" | "licenses" | "request";
const leagueImages: Partial<Record<NavigationMark, string>> = {
  "premier-league": "/images/leagues/premier-league.png",
  laliga: "/images/leagues/laliga.png",
  "serie-a": "/images/leagues/serie-a.png",
  bundesliga: "/images/leagues/bundesliga.png",
  "ligue-1": "/images/leagues/ligue-1.png",
  "saudi-pro-league": "/images/leagues/saudi-pro-league.png",
  mls: "/images/leagues/mls.png",
  "world-cup": "/images/leagues/world-cup.png",
};
function CollectionMark({id}: {id: NavigationMark}) {
  const [failed, setFailed] = useState(false);
  const image = leagueImages[id];
  const Icon = id === "all" ? Layers3 : id === "country" ? Globe2 : id === "licenses" || id === "request" ? FileText : id === "club" ? Trophy : Trophy;
  return <span className={"collection-mark mark-" + id} aria-hidden="true">
    {image && !failed ? <img src={image} alt="" width={44} height={44} onError={()=>setFailed(true)}/> : <Icon size={23}/>}
  </span>;
}

function MobileMenu({page}: {page: string}) {
  const rawCategory = page.startsWith("#fonts") ? new URLSearchParams(page.split("?")[1] || "").get("league") : null;
  const category=rawCategory==="country"?"world-cup":rawCategory;
  const active = page.startsWith("#request") ? "request" : page === "#licenses" ? "licenses" : page.startsWith("#fonts") ? category || "all" : null;
  const [hovered,setHovered]=useState<string|null>(null);
  const [focused,setFocused]=useState<string|null>(null);
  const nav=useRef<HTMLElement>(null);
  const glass=useRef<HTMLSpanElement>(null);
  const highlighted=hovered||focused||active;
  useLayoutEffect(()=>{
    const container=nav.current, layer=glass.current;
    if(!container||!layer)return;
    const place=()=>{
      const item=highlighted?Array.from(container.querySelectorAll<HTMLElement>("[data-menu-id]")).find(el=>el.dataset.menuId===highlighted):null;
      if(!item||!item.offsetHeight){layer.dataset.visible="false";return;}
      let top=0;let anchor:HTMLElement|null=item;
      while(anchor&&anchor!==container){top+=anchor.offsetTop;anchor=anchor.offsetParent as HTMLElement|null;}
      layer.style.setProperty("--glass-y",top+"px");
      layer.style.setProperty("--glass-height",item.offsetHeight+"px");
      layer.dataset.visible="true";
    };
    place();
    const frame=requestAnimationFrame(place);
    const resize=new ResizeObserver(place);
    resize.observe(container);
    return ()=>{cancelAnimationFrame(frame);resize.disconnect();};
  },[highlighted]);
  const row = (id: NavigationMark, name: string, href: string) =>
    <a key={id} href={href} className="menu-link" data-menu-id={id}
      aria-current={active===id ? "page" : undefined}
      onPointerEnter={()=>setHovered(id)}
      onPointerDown={()=>{setHovered(id);glass.current?.classList.add("pressed")}}
      onPointerUp={()=>glass.current?.classList.remove("pressed")}
      onPointerCancel={()=>glass.current?.classList.remove("pressed")}
      onPointerMove={e=>{
        const rect=e.currentTarget.getBoundingClientRect();
        glass.current?.style.setProperty("--shine-x",((e.clientX-rect.left)/rect.width*100)+"%");
      }}
      onFocus={()=>setFocused(id)}
      onBlur={()=>setFocused(current=>current===id?null:current)}>
      <CollectionMark id={id}/>
      <span className="menu-link-label">{name}</span>
      <ChevronRight size={15} className="menu-chevron" aria-hidden="true"/>
    </a>;
  const leagueItems=publicLeagues.filter(l=>isLeagueWideCategory(l.id));
  const otherItems=publicLeagues.filter(l=>!isLeagueWideCategory(l.id));
  return <nav ref={nav} className="menu-nav" aria-label="Browse the font catalogue" onPointerLeave={e=>{if(e.pointerType!=="touch")setHovered(null);}}>
    <span className="menu-glass-highlight" ref={glass} data-visible="false" aria-hidden="true"/>
    <div className="menu-group menu-all">{row("all","All Fonts","#fonts")}</div>
    <div className="menu-group">{leagueItems.map(l=>row(l.id,l.name,leagueLink(l.id)))}</div>
    <div className="menu-group">{otherItems.map(l=>row(l.id,l.name,leagueLink(l.id)))}</div>
    <div className="menu-group menu-licensing">{row("request","Request a Font","#request")}{row("licenses","Licensing","#licenses")}</div>
  </nav>;
}

const countryRegions = new Map<string,string>();
const regionNames = new Intl.DisplayNames(["en"], {type:"region",fallback:"none"});
for (let a=65;a<=90;a++) for(let b=65;b<=90;b++){
  const code = String.fromCharCode(a,b);
  const name = regionNames.of(code);
  if(name) countryRegions.set(name,code);
}
for(const [name,code] of Object.entries({"Congo":"CG","DR Congo":"CD","Palestine":"PS"})) countryRegions.set(name,code);
function CountryFlag({name}: {name:string}){
  const code=countryRegions.get(name);
  const homeNation: Record<string,string>={England:"gbeng",Scotland:"gbsct",Wales:"gbwls"};
  const tag=homeNation[name];
  const flag=tag ? String.fromCodePoint(0x1f3f4,...Array.from(tag,c=>0xe0000+c.charCodeAt(0)),0xe007f) : code ? String.fromCodePoint(...Array.from(code,c=>0x1f1e6+c.charCodeAt(0)-65)) : null;
  return <span className="country-flag" aria-hidden="true">{flag || <Globe2 size={19}/>}</span>;
}
function Brand({menu=false,href="#home"}:{menu?:boolean;href?:string}) {
  return <a href={href} className={"logo"+(menu?" menu-brand":"")} aria-label="ColeFonts home">COLE<span>F<img className="logo-ball" src="/images/colefonts-ball.webp" alt="" width={128} height={128}/>NTS</span></a>;
}
const logo=<Brand/>;
const browse = (
  <a className="cta" href="#fonts">
    Browse fonts <ArrowRight />
  </a>
);

function TypographyArt({f,detail=false}: {f:Font;detail?:boolean}) {
  const src=f.previewImage;
  const [failed,setFailed]=useState(false);
  useEffect(()=>setFailed(false),[src]);
  return <div className={"typography-art"+(detail?" typography-detail":"")}>
    {src&&!failed?<img className="type-preview-image" src={src} alt={f.name+" — watermarked alphabet A–Z and numbers 0–9"} loading={detail?"eager":"lazy"} draggable={false} onError={()=>setFailed(true)}/>:
      <div className="type-preview-pending"><Layers3 size={38}/><span>Protected preview coming soon</span></div>}
    {!detail&&f.previewMetadata?.layoutVersion!==12&&<span className="type-price-tag">{f.sourcePath?"Font":"Reference"}</span>}
  </div>;
}
function FontCard({f}: {f: Font; add?: Add}) {
  return <article className="font-card">
    <a href={fontLink(f)} className="font-card-link">
      <TypographyArt f={f}/>
      <div className="font-card-info">
        <small>{leagueName(f.league)} · {seasonLabel(f)}</small>
        <h3>{f.name}</h3><p>{clubLabel(f)}{f.competition?" · "+f.competition:""}</p>
        <div className="row card-bottom"><b className="fixed-card-price">{fontPriceLabel()}{!f.sourcePath&&<small>Coming soon</small>}</b><span>View font <ArrowRight size={17}/></span></div>
      </div>
    </a>
  </article>;
}
function ProductPreview({f}:{f:Font}){
  const slides=(f.previewSlides||[]);
  const [index,setIndex]=useState(0);
  const [paused,setPaused]=useState(false);
  const reduced=typeof window!=="undefined"&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const total=1+slides.length;
  useEffect(()=>{setIndex(0);setPaused(false)},[f.id]);
  useEffect(()=>{
    if(total<2||paused||reduced)return;
    const timer=window.setInterval(()=>setIndex(i=>(i+1)%total),3000);
    return ()=>window.clearInterval(timer);
  },[total,paused,reduced]);
  const i=index%total;const active=slides[i-1];
  const display=active?{...f,previewImage:active.url}:f;
  return <div className="product-preview-gallery">
    <TypographyArt f={display} detail/>
    {slides.length>0&&<div className="specimen-gallery-controls">
      <div className="row"><button type="button" aria-label="Previous preview" onClick={()=>{setPaused(true);setIndex((i-1+total)%total)}}>‹</button><strong>{active?.team||"Premier League"} · {seasonLabel(f)}</strong><button type="button" aria-label="Next preview" onClick={()=>{setPaused(true);setIndex((i+1)%total)}}>›</button></div>
      <div className="specimen-gallery-tabs">{["League",...slides.map(s=>s.team)].map((team,n)=><button type="button" aria-pressed={i===n} key={team} onClick={()=>{setPaused(true);setIndex(n)}}>{team}</button>)}</div>
      {!reduced&&<button className="under gallery-pause" type="button" onClick={()=>setPaused(p=>!p)}>{paused?"Play slideshow":"Pause slideshow"}</button>}
    </div>}
    {f.previewMetadata?.layoutVersion===12&&<p className="field-note">{active?.backgroundStatus||f.previewMetadata.backgroundStatus}</p>}
  </div>;
}
function Detail({f,add}: {f:Font;add:Add}) {
  const catalog = useContext(Catalogue);
  return <section className="page detail-page">
    <a href={leagueLink(f.league)} className="back"><ArrowLeft/> {leagueName(f.league)}</a>
    <div className="split detail-split"><div>
      <ProductPreview f={f}/>
      <p className="field-note preview-protection-note"><Shield size={16}/> Watermarked A–Z and 0–9 specimen. Only supported characters are shown.</p>
    </div><div>
      <small>{leagueName(f.league)} · {clubLabel(f)} · {seasonLabel(f)}{f.competition?" · "+f.competition:""}</small>
      <h1>{f.name}</h1><h2 className="detail-price">{fontPriceLabel()}</h2>
      <p>{f.description}</p><p className="weights">{f.previewMetadata?.artwork?.formats?.length?f.previewMetadata.artwork.formats.join(" · "):f.weights}</p>{f.sourcePath&&f.previewImage&&<p className="field-note">Image previews show real glyphs. Decorative effects and added emblems are for presentation purposes. Original premium files remain private.</p>}
      {!f.sourcePath && <p className="sample-note">Illustrative reference, not a verified official font. The original uploaded font will replace this sample.</p>}
      {!f.sourcePath ? <a className="cta" href={"#request?"+new URLSearchParams({category:f.league,club:clubLabel(f),season:seasonLabel(f)})}>Request this font <ArrowRight/></a> : <><button className="cta" onClick={()=>add(f,1,1)}>Add to cart <ShoppingBag size={20}/></button><p className="field-note">Secure guest checkout. Your receipt and download link are sent by email.</p></>}
      <details><summary>Font details</summary><p>{clubLabel(f)} · {seasonLabel(f)}. Only use files according to the applicable font licence.</p></details>
    </div></div>
    <div className="heading"><h2>More football fonts</h2></div><div className="grid">{catalog.filter(x=>x.id!==f.id).slice(0,4).map(x=><FontCard key={x.id} f={x}/>)}</div>
  </section>
}
function Listing({page}: {page:string}) {
  const catalog=useContext(Catalogue);
  const collections=useContext(Collections);
  const params=new URLSearchParams(page.split("?")[1]||"");
  const requestedLeague=params.get("league");
  const initial=requestedLeague==="country"?"world-cup":publicLeagues.some(l=>l.id===requestedLeague)?requestedLeague!:"all";
  const [league,setLeague]=useState(initial);
  const [club,setClub]=useState(params.get("club")||(isLeagueWideCategory(initial)?leagueWide:"all"));
  const [region,setRegion]=useState(params.get("region")||"all");
  const [season,setSeason]=useState("all");
  const [query,setQuery]=useState(params.get("q")||"");
  const leagueWideView=isLeagueWideCategory(league);
  const inClubDirectory=league==="club";
  const availableRegions=[...new Set(collections.filter(c=>c.league==="club"&&c.name!==leagueWide).map(collectionRegion))].sort();
  const eligibleCollections=collections.filter(c=>(league==="all"||c.league===league)&&(!inClubDirectory||region==="all"||collectionRegion(c)===region)&&(!inClubDirectory||c.name!==leagueWide||catalog.some(f=>f.league==="club"&&sameCollection(clubLabel(f),c.name))));
  const clubOptions=Array.from(new Set(eligibleCollections.map(c=>c.name))).sort((a,b)=>a.localeCompare(b));
  const hiddenClub=club!=="all"&&!clubOptions.some(c=>sameCollection(c,club));
  const scoped=catalog.filter(f=>(league==="all"||f.league===league)&&(!inClubDirectory||region==="all"||f.clubRegion===region)&&
    (leagueWideView?(club!=="all"&&club!==leagueWide?sameCollection(clubLabel(f),club):sameCollection(clubLabel(f),leagueWide)):true));
  const suggested=league==="world-cup"?worldCupSeasons:league==="mls"?calendarSeasons:league==="all"?[...seasons,...calendarSeasons,...worldCupSeasons]:seasons;
  const seasonOptions=Array.from(new Set([...suggested,...scoped.filter(f=>club==="all"||sameCollection(clubLabel(f),club)).map(seasonLabel).filter(Boolean)])).sort().reverse();
  const shown=scoped.filter(f=>(club==="all"||sameCollection(clubLabel(f),club))&&(season==="all"||seasonLabel(f)===season)&&matchesFont(f,query));
  const changeLeague=(id:string)=>{setLeague(id);setClub(isLeagueWideCategory(id)?leagueWide:"all");setRegion("all");setSeason("all");};
  const selectedClub=inClubDirectory&&club!=="all"?eligibleCollections.find(c=>sameCollection(c.name,club)):undefined;
  return <section className="page catalogue-page">
    <div className="catalogue-heading">
      <small>Football typography</small>
      {selectedClub&&<div className="club-heading-mark"><ClubCrest club={selectedClub}/></div>}
      <h1>{selectedClub?selectedClub.name+" UCL Fonts":league==="all"?"Explore fonts":leagueName(league as LeagueId)}</h1>
      <p className="lede">{leagueWideView?"Browse league namesets by season.":inClubDirectory?"Browse Champions League and club-specific namesets by country, club and season.":"Find your next nameset by club, country, font name or year."}</p>
      {selectedClub&&<a className="back" href={leagueLink("club",undefined,region==="all"?undefined:region)}><ArrowLeft size={17}/> Browse club directory</a>}
    </div>
    <div className="catalogue-search"><Search size={22}/><input type="search" aria-label="Search by font name, club, country or year" placeholder="Search — e.g. Argentina 2022, Arsenal 2024" value={query} onChange={e=>setQuery(e.target.value)}/></div>
    <div className="catalogue-filters">
      <label>Category<select aria-label="League" value={league} onChange={e=>changeLeague(e.target.value)}><option value="all">All categories</option>{publicLeagues.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
      {inClubDirectory&&<label>Club country<select aria-label="Club country" value={region} onChange={e=>{setRegion(e.target.value);setClub("all");setSeason("all");}}><option value="all">All countries</option>{availableRegions.map(r=><option key={r}>{r}</option>)}</select></label>}
      {!leagueWideView&&<label>{inClubDirectory?"Club":isNationalCollection(league)?"Country / team":"Club / country"}<select aria-label="Club" value={hiddenClub?"all":club} onChange={e=>{setClub(e.target.value);setSeason("all");}}><option value="all">{inClubDirectory?"All clubs":isNationalCollection(league)?"All national teams":"All collections"}</option>{clubOptions.map(c=><option key={c} value={c}>{c}</option>)}</select></label>}
      <label>Year / season<select aria-label="Season" value={season} onChange={e=>setSeason(e.target.value)}><option value="all">All seasons</option>{seasonOptions.map(y=><option key={y} value={y}>{y}</option>)}</select></label>
    </div>
    {leagueWideView&&club!==leagueWide&&club!=="all"&&<p className="sample-note">You are viewing an older club collection. New club-specific typefaces are organized in <a className="under" href={leagueLink("club")}>UCL Fonts</a>.</p>}
    {leagueWideView&&club===leagueWide&&<a className="club-crosslink" href={leagueLink("club")}><Shield size={21}/> Looking for club-specific lettering? Browse UCL Fonts <ArrowRight size={17}/></a>}
    {inClubDirectory&&club==="all"&&<ClubBrowser region={region}/>}
    {league==="world-cup"&&club==="all"&&<ClubDirectory key={league} league={league}/>}
    <div className="row result-bar"><p aria-live="polite">{shown.length} {shown.length===1?"font":"fonts"} found</p><button className="under" onClick={()=>{setQuery("");changeLeague("all");}}>Clear filters</button></div>
    {hiddenClub?<div className="empty-state"><h2>Collection unavailable</h2><p>This collection is hidden or has not been enabled.</p><button className="cta" onClick={()=>setClub(leagueWideView?leagueWide:"all")}>Browse available collections</button></div>:shown.length?<div className="grid">{shown.map(f=><FontCard f={f} key={f.id}/>)}</div>:<div className="empty-state"><h2>No fonts found</h2><p>Try another name or season. New fonts will appear here when published.</p><button className="cta" onClick={()=>{setQuery("");setClub(leagueWideView?leagueWide:"all");setSeason("all");}}>Reset search</button></div>}
    <div className="request-strip"><div><strong>Can’t find your font?</strong><p>Request the club, competition and season you need.</p></div><a className="under" href={"#request?"+new URLSearchParams({category:league==="all"?"club":league,club:club==="all"?"":club,season:season==="all"?"":season})}>Request a Font <ArrowRight size={17}/></a></div>
  </section>
}
function ClubBrowser({region}:{region:string}){
  const collections=useContext(Collections);
  const catalog=useContext(Catalogue);
  const [search,setSearch]=useState("");
  const [expanded,setExpanded]=useState(false);
  const clubs=collections.filter(c=>c.league==="club"&&c.name!==leagueWide&&(region==="all"||collectionRegion(c)===region));
  const filtered=clubs.filter(c=>normalizeName(c.name+" "+collectionRegion(c)).includes(normalizeName(search)));
  const groups=[...new Set([...clubRegions,...filtered.map(collectionRegion)])].filter(r=>filtered.some(c=>collectionRegion(c)===r));
  const displayed=expanded||search.trim()||region!=="all"?groups:groups.slice(0,5);
  return <section className="club-browser">
    <div className="row heading"><div><h2>Explore UCL club collections</h2><p>{filtered.length} {filtered.length===1?"club":"clubs"} · {groups.length} {groups.length===1?"country":"countries"}</p></div></div>
    <div className="catalogue-search directory-search"><Search size={20}/><input type="search" aria-label="Find a club" placeholder="Find a club or country…" value={search} onChange={e=>setSearch(e.target.value)}/></div>
    {displayed.map(r=><section key={r} className="club-region">
      <div className="club-region-title"><CountryFlag name={r}/><h3>{r}</h3><span>{filtered.filter(c=>collectionRegion(c)===r).length} clubs</span></div>
      <div className="crest-grid">{filtered.filter(c=>collectionRegion(c)===r).sort((a,b)=>a.name.localeCompare(b.name)).map(c=>{
        const count=catalog.filter(f=>f.league==="club"&&sameCollection(clubLabel(f),c.name)).length;
        return <a key={c.normalized_name} className="crest-card" href={leagueLink("club",c.name,r)}><ClubCrest club={c}/><div><strong>{c.name}</strong><small>{count?count+" font"+(count===1?"":"s"):"Coming soon"}</small></div><ChevronRight size={16}/></a>;
      })}</div>
    </section>)}
    {!groups.length&&<p className="empty-state">No matching club collections.</p>}
    {groups.length>displayed.length&&<button className="under directory-more" onClick={()=>setExpanded(true)}>Show all {groups.length} countries <ArrowRight size={16}/></button>}
  </section>;
}
function ClubDirectory({league}: {league:string}) {
  const catalog=useContext(Catalogue);
  const collections=useContext(Collections);
  const [query,setQuery]=useState("");
  const [limit,setLimit]=useState(24);
  const country=isNationalCollection(league);
  const featured=["Argentina","Brazil","France","England","Portugal","Germany","Spain","Nigeria","Italy","Netherlands","Belgium","Morocco","Tournament-wide"];
  const rank=(n:string)=>featured.includes(n)?featured.indexOf(n):featured.length;
  const names=collections.filter(c=>c.league===league).map(c=>c.name).sort((a,b)=>rank(a)-rank(b)||a.localeCompare(b));
  const norm=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  const filtered=names.filter(c=>norm(c).includes(norm(query.trim())));
  return <div className="club-directory">
    <div className="row heading"><div><h2>{league==="world-cup"?"World Cup collections":country?"National team collections":leagueName(league as LeagueId)+" collections"}</h2><p>{names.length} available {league==="world-cup"?"tournament and national team collections":country?"countries and national teams":"club and league collections"}.</p></div></div>
    <div className="catalogue-search directory-search"><Search size={20}/><input type="search" aria-label={country?"Find a country":"Find a club"} placeholder={country?"Find a country…":"Find a club…"} value={query} onChange={e=>{setQuery(e.target.value);setLimit(24)}}/></div>
    <div className="club-grid">{filtered.slice(0,limit).map(c=>{
      const n=catalog.filter(f=>f.league===league&&sameCollection(clubLabel(f),c)).length;
      return <a key={c} href={leagueLink(league,c)}><span className="directory-team-name">{country&&<CountryFlag name={c}/>}<span>{c}</span></span><small>{n? n+" font"+(n===1?"":"s"):"Coming soon"}</small><ArrowRight size={16}/></a>;
    })}</div>
    {!filtered.length && <p className="empty-state">No available collections match your search.</p>}
    {filtered.length>limit && <button className="under directory-more" onClick={()=>setLimit(n=>n+48)}>Show more ({filtered.length-limit} remaining)</button>}
  </div>;
}
function Leagues() {
  const collections=useContext(Collections);
  return <section className="page"><h1>Leagues, UCL & World Cup</h1><p className="lede">Explore football lettering from club and national teams, across seasons and tournaments.</p><div className="league-cards">{publicLeagues.map(l=><a className="league-card" href={leagueLink(l.id)} key={l.id}><div className="league-card-heading"><CollectionMark id={l.id}/><h3>{l.name}</h3></div><p>{l.note}</p><span>{isLeagueWideCategory(l.id)?"League-wide fonts":collections.filter(c=>c.league===l.id&&c.name!==leagueWide).length+" collections"}</span><ArrowRight/></a>)}</div></section>
}
function Basket({
  lines,
  change,
}: {
  lines: Line[];
  change?: (i: number, n: number) => void;
}) {
  const catalog = useContext(Catalogue);
  const total = lines.reduce((s, l) => s + linePrice(l, catalog), 0);
  if (!lines.length)
    return (
      <>
        <p>Your cart is empty.</p>
        {browse}
      </>
    );
  return (
    <>
      {lines.map((l, i) => {
        const f = catalog.find(f=>f.id===l.fontId);
        if(!f) return null;
        return (
          <div className="line" key={l.fontId}>
            <div className="glyph chip" aria-hidden="true"><FileText size={21}/></div>
            <div><a href={fontLink(f)}>{f.name}</a><div>Digital font</div></div>
            <div>
              <b>{fontPriceLabel(linePrice(l,catalog))}</b>
              {change && (
                <button className="under" onClick={() => change(i, 0)}>
                  Remove
                </button>
              )}
            </div>
          </div>
        );
      })}
      <h3 className="row">
        Total <span>{fontPriceLabel(total)}</span>
      </h3>
      {change && (
        <a className="cta" href="#checkout">
          Checkout <ArrowRight />
        </a>
      )}
    </>
  );
}

function Find() {
  const [query,set]=useState("");
  const catalog=useContext(Catalogue);
  const results=catalog.filter(f=>matchesFont(f,query));
  return <><input autoFocus aria-label="Search fonts by name, club or year" type="search" placeholder="Font name, club or season" value={query} onChange={e=>set(e.target.value)}/>{results.map(f=><a className="line search-result" href={fontLink(f)} key={f.id}><span className="glyph chip" aria-hidden="true"><FileText size={21}/></span><div><b>{f.name}</b><p>{clubLabel(f)} · {seasonLabel(f)}</p></div><ArrowRight/></a>)}{!results.length&&<p>No fonts found.</p>}</>
}
function Drawer({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const closeTimer=useRef<number|null>(null);
  const isMenu=title==="Menu";
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    if (isMenu) el.querySelector<HTMLElement>(".menu-heading")?.focus({preventScroll:true});
    return () => {
      if(closeTimer.current!==null)window.clearTimeout(closeTimer.current);
      el.close();
    };
  }, [isMenu]);
  function dismiss(href?:string){
    const el=ref.current;
    if(!isMenu||!el){close();return;}
    if(closeTimer.current!==null)return;
    const finish=()=>{
      el.close();
      close();
      if(href)location.hash=href;
    };
    if(window.matchMedia("(prefers-reduced-motion: reduce)").matches){finish();return;}
    el.dataset.closing=href?"navigate":"true";
    closeTimer.current=window.setTimeout(finish,href?340:230);
  }
  return (
    <dialog
      ref={ref}
      aria-label={title}
      id={isMenu?"site-navigation":undefined}
      className={isMenu ? "menu-dialog" : undefined}
      onCancel={e=>{e.preventDefault();dismiss();}}
      onClick={(e) => {
        const link=(e.target as Element).closest("a");
        if(e.target===ref.current){dismiss();return;}
        if(link&&isMenu){
          const href=link.getAttribute("href");
          if(href?.startsWith("#")&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey){
            e.preventDefault();
            dismiss(href);
          }
        }else if(link){close();}
      }}
    >
      <div className={isMenu ? "drawer menu-drawer" : "drawer"}>
        {isMenu ? <div className="menu-top">
          <div className="menu-brand-block">
            <Brand menu/>
            <h2 className="menu-heading" tabIndex={-1}>Menu</h2>
          </div>
          <button className="menu-close" aria-label="Close menu" onClick={()=>dismiss()}><X size={19}/></button>
        </div> : <div className="row">
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}><X /></button>
        </div>}
        {children}
      </div>
    </dialog>
  );
}

function Footer({ open }: { open: (s: string) => void }) {
  return (
    <footer>
      <div>
        {logo}
        <p>Fonts for the beautiful game</p>
      </div>
      <nav>{links}<a href="#recover">Recover receipt</a></nav>
      <div>
        {"Licence terms|Contact us|Privacy policy"
          .split("|")
          .map((t) => (
            <button key={t} onClick={() => open(t)}>
              {t}
            </button>
          ))}
      </div>
      <div>
        <h3>New releases</h3>
        <p>Newsletter signup is in preview and will be available at launch.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            e.currentTarget.reset();
            alert("Newsletter preview only. No subscription was created.");
          }}
        >
          <input type="email" required placeholder="Email address" />
          <button className="cta">
            Subscribe <ArrowRight />
          </button>
        </form>
      </div>
    </footer>
  );
}

// V5 — approved dressing-room mockups. Each image contains three equal-width bays.
const KIT_TEAMS = [
  {id:"arsenal",label:"Arsenal",name:"Arsenal",club:"Arsenal",region:"England",league:"premier-league",player:"COLE 27",competitions:["Premier League","Champions League","Champions League"],leagueKit:0},
  {id:"barcelona",label:"Barça",name:"Barcelona",club:"Barcelona",region:"Spain",league:"laliga",player:"LAMINE YAMAL 10",competitions:["LaLiga","Champions League","Champions League"],leagueKit:0},
  {id:"bayern",label:"Bayern",name:"Bayern Munich",club:"Bayern München",region:"Germany",league:"bundesliga",player:"KANE 9",competitions:["Bundesliga","Champions League","Champions League"],leagueKit:0},
  {id:"inter",label:"Inter",name:"Inter Milan",club:"Inter Milan",region:"Italy",league:"serie-a",player:"LAUTARO MARTÍNEZ 10",competitions:["Serie A","Champions League","Champions League"],leagueKit:0},
  {id:"psg",label:"PSG",name:"Paris Saint-Germain",club:"Paris Saint-Germain",region:"France",league:"ligue-1",player:"DEMBÉLÉ 10",competitions:["Ligue 1","Champions League","Champions League"],leagueKit:0},
  {id:"al-nassr",label:"Al Nassr",name:"Al Nassr",club:"Al Nassr",region:"Saudi Arabia",league:"saudi-pro-league",player:"RONALDO 7",competitions:["Super Cup","Saudi Pro League","Club lettering"],leagueKit:1},
  {id:"inter-miami",label:"Inter Miami",name:"Inter Miami",club:"Inter Miami",region:"United States",league:"mls",player:"MESSI 10",competitions:["MLS","MLS","MLS"],leagueKit:-1},
] as const;
const KIT_NAMES=["Home","Away","Third"] as const;
// One snap = one entire club's three-kit landscape. No individual shirt slides.
const TEAM_COUNT=KIT_TEAMS.length;
const wrapTeam=(i:number)=>((i%TEAM_COUNT)+TEAM_COUNT)%TEAM_COUNT;
function Hero() {
  const slider=useRef<HTMLDivElement>(null);
  const activeRef=useRef(0);
  const settle=useRef<number|undefined>(undefined);
  const [active,setActive]=useState(0);
  const [paused,setPaused]=useState(()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [reduced,setReduced]=useState(()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [interacting,setInteracting]=useState(false);
  const [focused,setFocused]=useState(false);
  const [visible,setVisible]=useState(true);
  const [inView,setInView]=useState(true);
  const [tick,setTick]=useState(0);
  const select=(i:number)=>{activeRef.current=wrapTeam(i);setActive(activeRef.current)};
  function moveTo(indexOrClone:number,animate=true) {
    const el=slider.current;if(!el)return;
    const i=Math.max(0,Math.min(TEAM_COUNT,indexOrClone));
    if(settle.current!==undefined)window.clearTimeout(settle.current);
    select(i);
    if(i===TEAM_COUNT&&(!animate||reduced)){el.scrollTo({left:0,behavior:"instant"});}
    else {el.scrollTo({left:i*el.clientWidth,behavior:animate&&!reduced?"smooth":"instant"});}
    setTick(n=>n+1);
  }
  function onTrackScroll(){
    if(settle.current!==undefined)window.clearTimeout(settle.current);
    settle.current=window.setTimeout(()=>{
      const el=slider.current;if(!el||!el.clientWidth)return;
      const i=Math.round(el.scrollLeft/el.clientWidth);
      select(i);
      if(i>=TEAM_COUNT)el.scrollTo({left:0,behavior:"instant"});
      // Do not restart the automatic timer after programmatic scroll: each club
      // advances at three-second intervals, not three seconds plus animation.
    },150);
  }
  useEffect(()=>{
    const media=window.matchMedia("(prefers-reduced-motion: reduce)");
    const change=()=>{setReduced(media.matches);if(media.matches)setPaused(true)};
    media.addEventListener("change",change);
    const visibility=()=>setVisible(!document.hidden);
    document.addEventListener("visibilitychange",visibility);visibility();
    const el=slider.current;
    const observer=new IntersectionObserver(entries=>setInView(entries[0]?.isIntersecting??true),{threshold:.15});
    let previousWidth=el?.clientWidth||0;
    const resize=new ResizeObserver(()=>{if(el&&el.clientWidth!==previousWidth){previousWidth=el.clientWidth;el.scrollTo({left:activeRef.current*previousWidth,behavior:"instant"})}});
    if(el){observer.observe(el);resize.observe(el)}
    return()=>{media.removeEventListener("change",change);document.removeEventListener("visibilitychange",visibility);observer.disconnect();resize.disconnect();if(settle.current!==undefined)window.clearTimeout(settle.current)};
  },[]);
  useEffect(()=>{
    if(paused||interacting||focused||!visible||!inView)return;
    const timer=window.setTimeout(()=>moveTo(activeRef.current+1),3000);
    return()=>window.clearTimeout(timer);
  },[active,paused,interacting,focused,visible,inView,reduced,tick]);
  const displayed=[...KIT_TEAMS,KIT_TEAMS[0]];
  const selected=KIT_TEAMS[active];
  return <section className="hero arsenal-hero dressing-room-hero v6-hero welcome-hero">
    <div className="copy"><small>Football fonts &amp; namesets</small><h1 className="welcome-headline" aria-label="Every Club. Every Season. Every Font."><span>Every Club.</span><span>Every Season.</span><span>Every Font.</span></h1><p>Discover football lettering, numbers and namesets from your favourite clubs, leagues and seasons.</p><div className="cta-row"><a className="cta" href="#fonts">Explore fonts <ArrowRight/></a></div></div>
    <div className="arsenal-showcase" aria-label="Club dressing-room kit showcase" role="region" aria-roledescription="carousel"
      onFocusCapture={e=>{if(e.target.matches(":focus-visible"))setFocused(true)}}
      onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))setFocused(false)}}>
      <span className="arsenal-season">{selected.name} · 2026/27</span>
      <div className="kit-track" ref={slider} onScroll={onTrackScroll}
        onPointerDown={()=>setInteracting(true)}
        onPointerUp={()=>{setInteracting(false);setTick(n=>n+1)}}
        onPointerCancel={()=>{setInteracting(false);setTick(n=>n+1)}}
        onPointerLeave={()=>setInteracting(false)}>
        {displayed.map((team,i)=><article key={team.id+"-"+i} className="kit-room-slide" aria-hidden={i>=TEAM_COUNT?true:undefined} aria-label={team.name+" home, away and third kits"}>
          <img className="kit-room-image" src={"/images/"+team.id+"-2627-hero.webp"} srcSet={"/images/"+team.id+"-2627-hero-960.webp 960w, /images/"+team.id+"-2627-hero.webp 1560w"} sizes="(max-width: 700px) 95vw, 65vw" alt={team.name+" dressing-room illustration showing all three shirts, "+team.player} width={1560} height={976} loading={i===0||i===active||i===active+1?"eager":"lazy"} fetchPriority={i===0?"high":"low"} decoding="async" draggable={false}/>
          <div className="kit-room-captions">{KIT_NAMES.map((name,pos)=>{
            const isUCL=team.competitions[pos]==="Champions League";
            return <a key={name} href={isUCL?leagueLink("club",team.club,team.region):leagueLink(team.league)} className="kit-caption" tabIndex={i>=TEAM_COUNT||i!==active?-1:undefined} aria-label={"Browse "+team.competitions[pos]+" fonts, "+team.name+" "+name+" kit"}><strong>{name}</strong><span>{team.competitions[pos]}</span></a>;
          })}</div>
        </article>)}
      </div>
      <div className="kit-controls">
        <div className="kit-teams" aria-label="Choose a club">{KIT_TEAMS.map((team,i)=><button key={team.id} type="button" aria-pressed={active===i} onClick={()=>moveTo(i)}>{team.label}</button>)}</div>
        <div className="kit-pagination" aria-label="Carousel controls">
          <button type="button" aria-label="Previous club" onClick={()=>moveTo(wrapTeam(active-1))}><ArrowLeft size={18}/></button>
          <span className="kit-position">{active+1}/{TEAM_COUNT}</span>
          <button type="button" aria-label="Next club" onClick={()=>moveTo(active+1)}><ArrowRight size={18}/></button>
          <button type="button" className="kit-playback" aria-label={paused?"Play club carousel":"Pause club carousel"} onClick={()=>setPaused(v=>!v)}>{paused?<Play size={16}/>:<Pause size={16}/>}</button>
        </div>
      </div>
      <p className="kit-mockup-note">Kit illustrations · 2026/27 collection</p>
    </div>
  </section>;
}
function Home() {
  const catalog=useContext(Catalogue);
  const [q,setQ]=useState("");
  const hotFonts=selectHotFonts(catalog);
  const latest=catalog.filter(f=>!!f.sourcePath).slice(0,8);
  return <><Hero/>
    <section className="quick-browse"><div className="quick-league"><a href={leagueLink("premier-league")}><CollectionMark id="premier-league"/><div><strong>Premier League</strong><small>English football fonts</small></div><ArrowRight/></a><a href={leagueLink("laliga")}><CollectionMark id="laliga"/><div><strong>LaLiga</strong><small>Spanish football fonts</small></div><ArrowRight/></a></div>
    <form className="catalogue-search" onSubmit={e=>{e.preventDefault();location.hash="#fonts?"+new URLSearchParams({q}).toString();}}><Search size={22}/><input aria-label="Search fonts by name or year" type="search" placeholder="Search by name, club, country or year…" value={q} onChange={e=>setQ(e.target.value)}/><button className="search-submit" type="submit">Search</button></form></section>
    <section className="page home-featured hot-section"><div className="row heading"><div><h2>HOT FONTS <span aria-hidden="true">🔥</span></h2></div><a href="#fonts">All fonts <ArrowRight/></a></div>{hotFonts.length?<div className="grid">{hotFonts.map(f=><FontCard key={f.id} f={f}/>)}</div>:<p className="empty-state">Featured fonts will appear here when available.</p>}</section>
    <section className="page home-featured latest-section"><div className="row heading"><div><h2>Latest fonts</h2></div><a href="#fonts">All fonts <ArrowRight/></a></div>{latest.length?<div className="grid">{latest.map(f=><FontCard key={f.id} f={f}/>)}</div>:<p className="empty-state">New fonts will appear here when published.</p>}</section>
    <section className="page league-directory"><div className="row heading"><div><small>Find your team</small><h2>Browse leagues, UCL & World Cup</h2></div><a href="#leagues">All collections <ArrowRight/></a></div><div className="league-cards">{publicLeagues.map(l=><a className="league-card" href={leagueLink(l.id)} key={l.id}><div className="league-card-heading"><CollectionMark id={l.id}/><h3>{l.name}</h3></div><p>{l.note}</p><ArrowRight/></a>)}</div></section>
    <section className="page"><div className="request-strip"><div><strong>Looking for a particular nameset?</strong><p>Request a football font by club, competition and season.</p></div><a className="cta" href="#request">Request a Font <ArrowRight size={18}/></a></div></section>
    </>;
}
export function resolvePage(pathname:string,hash:string) {
  return pathname.replace(/\/+$/,"")==="/admin"||hash==="#admin"?"#admin":hash;
}
export function App() {
  const [page,go]=useState(()=>{const ref=new URLSearchParams(location.search).get("reference");return ref&&location.pathname==="/"?"#receipt?"+new URLSearchParams({reference:ref}):resolvePage(location.pathname,location.hash)});
  useEffect(()=>{
    if(page.startsWith("#receipt")&&location.search)window.history.replaceState(null,"","/"+page);
    // Keep /#admin usable even if a hosting rewrite is not yet deployed.
    document.title=page==="#admin"?"Admin · ColeFonts":"ColeFonts — Football Fonts";
    // Search indexing is discouraged; Supabase authorization is the real access control.
    const existing=document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if(page!=="#admin")return;
    const meta=existing||document.createElement("meta");
    const prev=existing?.content;
    meta.name="robots";meta.content="noindex, nofollow";if(!existing)document.head.append(meta);
    return()=>{if(existing)existing.content=prev||"";else meta.remove()};
  },[page]);
  const [panel, open] = useState("");
  const [cart, save] = useState(restore);
  const [catalog,setCatalog] = useState<Font[]>([]);
  const [collections,setCollections] = useState<CollectionRow[]>([]);
  const [catalogRevision,setCatalogRevision] = useState(0);
  const [catalogError,setCatalogError] = useState("");
  const [catalogLoading,setCatalogLoading] = useState(true);
  useEffect(() => {
    if(page==="#admin")return;
    let active=true;let sequence=0;
    const refresh=async()=>{
      const id=++sequence;
      try {
        const result=await loadCatalogue();
        if(active&&sequence===id) {setCatalog(result.fonts);setCollections(result.collections);setCatalogError("");}
      } catch {
        if(active&&sequence===id) {setCatalog([]);setCollections([]);setCatalogError("Collections are temporarily unavailable. Please try again shortly.");}
      } finally {if(active&&sequence===id)setCatalogLoading(false);}
    };
    setCatalogLoading(true);
    void refresh();
    const timer=window.setInterval(()=>{if(document.visibilityState==="visible")void refresh();},30000);
    const onFocus=()=>void refresh();
    window.addEventListener("focus",onFocus);
    return ()=>{active=false;clearInterval(timer);window.removeEventListener("focus",onFocus);};
  },[page==="#admin",catalogRevision]);
  useEffect(() => {
    const visit = () => {
      go(resolvePage(location.pathname,location.hash));
      window.scrollTo(0, 0);
      document.querySelector("main")?.focus({ preventScroll: true });
    };
    window.addEventListener("hashchange", visit);
    return () => window.removeEventListener("hashchange", visit);
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem("colefonts", JSON.stringify(cart));
    } catch {
      /* Storage may be disabled. */
    }
  }, [cart]);
  const add: Add = (f) => {
    if(!f.sourcePath)return;
    save(old=>old.some(l=>l.fontId===f.id)?old:[...old,{fontId:f.id,licenseId:1,qty:1}]);
    open("Your cart");
  };
  const allFonts=catalog;
  const font=allFonts.find(f=>page===fontLink(f));
  const activeCart=cart.filter(l=>allFonts.some(f=>f.id===l.fontId&&!!f.sourcePath));
  if(page==="#admin")return <main className="admin-route"><div className="admin-route-brand"><Brand href="/"/></div><Suspense fallback={<section className="page"><p>Loading admin…</p></section>}><CatalogueAdmin onChanged={()=>setCatalogRevision(n=>n+1)} back={()=>location.assign("/#fonts")}/></Suspense></main>;
  return (
    <Collections.Provider value={collections}><Catalogue.Provider value={allFonts}>
      <header>
        <button className="menu" aria-label="Menu" aria-haspopup="dialog" aria-expanded={panel==="Menu"} aria-controls={panel==="Menu"?"site-navigation":undefined} onClick={() => open("Menu")}>
          <Menu />
        </button>
        {logo}
        <nav>{links}</nav>
        <div>
          <button aria-label="Search" onClick={() => open("Search")}>
            <Search />
          </button>
          <button aria-label="Open cart" onClick={() => open("Your cart")}>
            <ShoppingBag />
            <span>Cart</span> ({activeCart.reduce((s, l) => s + l.qty, 0)})
          </button>
        </div>
      </header>
      <main tabIndex={-1}>
        {catalogError && <p className="catalogue-warning" role="status">{catalogError}</p>}
        {font ? (
          <Detail key={font.id} f={font} add={add} />
        ) : page.startsWith("#font/") ? (
          <section className="page"><h1>{catalogLoading?"Loading font…":"Font not found"}</h1><p>{catalogLoading?"Fetching the collection.":"This font may have been unpublished or its collection is hidden."}</p>{browse}</section>
        ) : page === "#checkout" ? (
          <GuestCheckout ids={activeCart.map(l=>String(l.fontId))} summary={<Basket lines={activeCart}/>} loading={catalogLoading}/>
        ) : page.startsWith("#request") ? (
          <FontRequest key={page} params={new URLSearchParams(page.split("?")[1]||"")}/>
        ) : page.startsWith("#receipt") ? (
          <Receipt reference={new URLSearchParams(page.split("?")[1]||"").get("reference")||""} onPaid={()=>{try{const ref=new URLSearchParams(page.split("?")[1]||"").get("reference");const pending=JSON.parse(sessionStorage.getItem("colefonts-pending")||"null");if(pending?.reference===ref){save(old=>old.filter(l=>!pending.ids.includes(String(l.fontId))));sessionStorage.removeItem("colefonts-pending")}}catch{}}}/>
        ) : page.startsWith("#recover") ? (
          <Recover reference={new URLSearchParams(page.split("?")[1]||"").get("reference")||""}/>
        ) : page.startsWith("#download") ? (
          <Downloads reference={new URLSearchParams(page.split("?")[1]||"").get("reference")||""} token={new URLSearchParams(page.split("?")[1]||"").get("token")||""}/>
        ) : page.startsWith("#fonts") ? (
          <Listing key={page} page={page} />
        ) : page === "#leagues" ? (
          <Leagues />
        ) : page === "#licenses" ? (
          <section className="page">
            <h1>Licensing</h1>
            <p className="lede">{shop.licensing}</p>
            <div className="grid">
              {licenses.map((l) => (
                <figure className="review" key={l.id}>
                  <small>{fontPriceLabel()}</small>
                  <blockquote>{l.name}</blockquote>
                  <p>{l.note}</p>
                </figure>
              ))}
            </div>
            <div className="row heading">
              <h2>Pick a font</h2>
              <a href="#fonts">
                Browse fonts <ArrowRight />
              </a>
            </div>
            <div className="grid">
              {allFonts.map((f) => (
                <FontCard f={f} add={add} key={f.id} />
              ))}
            </div>
          </section>
        ) : page === "#about" ? (
          <section className="page split story">
            <div>
              <small>
                <Trophy /> ColeFonts
              </small>
              <h1>Our story</h1>
              <p>{shop.story}</p>
              <p>{shop.licensing}</p>
              {browse}
            </div>
            <img
              src="/images/stadium-hero.webp"
              alt="Football jersey in a stadium tunnel"
            />
          </section>
        ) : (
          <Home />
        )}
      </main>
      <Footer open={open} />
      {panel && (
        <Drawer key={panel} title={panel} close={() => open("")}>
          {panel === "Licence terms" ? (
            <>
              <h3>Font pricing</h3>
              <p>Every available font costs {fontPriceLabel()}. Use the file according to its applicable licence. Do not resell or redistribute the font file itself.</p>
              <button className="under" onClick={() => open("Contact us")}>
                Contact us
              </button>
            </>
          ) : panel === "Contact us" ? (
            <>
              <p>
                Questions about a licence or a font file? Ask away — we reply
                between matches.
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  e.currentTarget.reset();
                  alert("Thanks for your message. (Demo only.)");
                }}
              >
                <input type="email" required placeholder="Email address" />
                <textarea
                  required
                  rows={6}
                  placeholder="How can we help?"
                  onChange={(e) =>
                    e.target.setCustomValidity(
                      e.target.value.trim() ? "" : "Enter a message.",
                    )
                  }
                />
                <button className="cta">
                  Send message <ArrowRight />
                </button>
              </form>
            </>
          ) : panel === "Privacy policy" ? (
            <>
              <h3>Local storage</h3>
              <p>
                Your cart is saved in this browser. Remove items or
                clear site data to delete them.
              </p>
              <h3>Forms</h3>
              <p>
                Checkout email and order details are stored securely to verify purchases and deliver receipts. Font request information is used to respond to your request. Card details are handled by Paystack, not ColeFonts. Contact and newsletter forms remain previews.
              </p>
            </>
          ) : panel === "Menu" ? (
            <MobileMenu page={page}/>
          ) : panel === "Search" ? (
            <Find />
          ) : (
            <Basket
              lines={activeCart}
              change={(i, n) =>
                save(
                  activeCart
                    .map((l, j) => (j === i ? { ...l, qty: n } : l))
                    .filter((l) => l.qty),
                )
              }
            />
          )}
        </Drawer>
      )}
    </Catalogue.Provider></Collections.Provider>
  );
}

function restore():Line[] {
  try {
    const raw:unknown=JSON.parse(localStorage.getItem("colefonts")||"[]");
    if(!Array.isArray(raw))return [];
    const ids=[...new Set(raw.filter(l=>l&&typeof l.fontId==="string").map(l=>l.fontId as string))];
    return ids.filter(id=>!id.startsWith("sample-")).map(fontId=>({fontId,licenseId:1,qty:1}));
  }catch{return []}
}
