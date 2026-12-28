import {useEffect,useState} from "react";
import {Shield} from "lucide-react";
import {collectionCrest,type CollectionRow} from "./catalogue";
export function ClubCrest({club}:{club:CollectionRow}){
  const source=collectionCrest(club);
  const [failed,setFailed]=useState(false);
  useEffect(()=>setFailed(false),[source]);
  return <span className="club-crest" aria-hidden="true">{source&&!failed?<img src={source} alt="" width={52} height={52} loading="lazy" onError={()=>setFailed(true)}/>:<Shield size={30}/>}</span>;
}
