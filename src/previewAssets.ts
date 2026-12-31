import {supabase} from "./supabaseClient";
import {PREVIEW_BUCKET,type CollectionRow} from "./catalogue";
import {generateFontPreviews,type PreviewOptions,type PreviewAssets} from "./fontPreview";
import type {PreviewStyle,PreviewMetadata} from "./content";
export const ARTWORK_BUCKET="font-preview-artwork-v12";
export const VALID_ARTWORK_TYPES=["image/jpeg","image/png","image/webp"];
export async function readArtwork(paths:Record<string,string>={}):Promise<PreviewAssets>{
 const entries=await Promise.all(Object.entries(paths).map(async ([key,path])=>{
  const {data,error}=await supabase.storage.from(ARTWORK_BUCKET).download(path);
  if(error||!data)throw error||new Error("Artwork not available.");
  return [key,data] as const;
 }));
 return Object.fromEntries(entries);
}
export async function writeArtwork(assets:PreviewAssets,existing:Record<string,string>={}):Promise<Record<string,string>>{
 const results:Record<string,string>={};
 for(const [key,blob] of Object.entries(assets)){
   if(!blob)continue;
   if(existing[key]&&!(blob instanceof File)){results[key]=existing[key];continue;}
   if(!VALID_ARTWORK_TYPES.includes(blob.type)||!blob.size||blob.size>5*1024*1024)throw new Error("Artwork must be JPG, PNG or WebP, up to 5 MB.");
   const path="v12/"+crypto.randomUUID()+"."+({"image/jpeg":"jpg","image/png":"png","image/webp":"webp"}[blob.type]||"png");
   const {error}=await supabase.storage.from(ARTWORK_BUCKET).upload(path,blob,{contentType:blob.type,upsert:false});
   if(error)throw error;results[key]=path;
 }
 return results;
}
export async function generateAndUpload(source:Blob,style:PreviewStyle,options:PreviewOptions,upload:(bucket:string,file:File)=>Promise<string>):Promise<{path:string;metadata:PreviewMetadata}>{
 const generated=await generateFontPreviews(source,style,options);
 const path=await upload(PREVIEW_BUCKET,new File([generated.thumbnail],"preview.png",{type:"image/png"}));
 const slides:NonNullable<PreviewMetadata["slides"]>=[];
 for(const slide of generated.slides||[]){
   slides.push({team:slide.team,backgroundStatus:slide.backgroundStatus,path:await upload(PREVIEW_BUCKET,new File([slide.thumbnail],"preview.png",{type:"image/png"}))});
 }
 return {path,metadata:{...generated.metadata,slides}};
}
// Existing collection crests may be private. Resolve approved uploaded images as signed URLs.
export async function collectionCrestPaths(collections:CollectionRow[],keys:Record<string,string>,league:string){
 const result:Record<string,string>={};
 await Promise.all(Object.entries(keys).map(async ([key,team])=>{
  const c=collections.find(r=>r.name.toLowerCase()===team.toLowerCase()&&r.crest_path&&(key==="main"?r.league===league:r.league==="club"));
  if(!c?.crest_path)return;
  const {data,error}=await supabase.storage.from("font-covers").createSignedUrl(c.crest_path,600);
  if(!error&&data?.signedUrl)result[key]=data.signedUrl;
 }));
 return result;
}
