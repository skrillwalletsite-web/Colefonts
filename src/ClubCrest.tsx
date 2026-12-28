import {useEffect,useState} from "react";
import {Shield} from "lucide-react";
import {collectionCrest,signAsset,type CollectionRow} from "./catalogue";
export function ClubCrest({club}:{club:CollectionRow}){
  const fallback=collectionCrest(club);
  const [source,setSource]=useState(fallback);
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    let active=true;
    const refresh=()=>{
      if(!club.crest_path)return;
      signAsset("font-covers",club.crest_path).then(url=>{if(active){setSource(url||fallback);setFailed(false);}}).catch(()=>{});
    };
    setSource(fallback);setFailed(false);refresh();
    const timer=window.setInterval(refresh,480000);
    return()=>{active=false;clearInterval(timer)};
  },[club.crest_path,fallback]);
  return <span className="club-crest" aria-hidden="true">{source&&!failed?<img src={source} alt="" width={52} height={52} loading="lazy" onError={()=>{if(source!==fallback&&fallback)setSource(fallback);else setFailed(true)}}/>:<Shield size={30}/>}</span>;
}
