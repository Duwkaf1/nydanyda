// Public movie catalogue metadata only. Never fetch media or emulate player authorization.
export const WINK_ORIGIN='https://wink.ru';
export const winkSlug=value=>typeof value==='string'&&/^[a-z0-9][a-z0-9-]{0,179}$/.test(value);
export function winkPage(value){
 try{const u=new URL(value,WINK_ORIGIN),slug=u.pathname.match(/^\/movies\/([a-z0-9-]+)\/?$/)?.[1];return u.origin===WINK_ORIGIN&&!u.username&&!u.password&&!u.search&&!u.hash&&winkSlug(slug)?{slug,url:WINK_ORIGIN+'/movies/'+slug}:null;}catch{return null;}
}
const entities={'amp':'&','quot':'"','apos':"'",'lt':'<','gt':'>','nbsp':' '};
export const winkText=value=>typeof value==='string'?value.replace(/<[^>]*>/g,'').replace(/&(#x[0-9a-f]+|#\d+|amp|quot|apos|lt|gt|nbsp);/gi,(m,k)=>{if(k[0]!=='#')return entities[k.toLowerCase()]||m;const n=k[1].toLowerCase()==='x'?parseInt(k.slice(2),16):Number(k.slice(1));return n>0&&n<=0x10ffff?String.fromCodePoint(n):m;}).trim():'';
function poster(value){try{const u=new URL(value,'https://images.restream-media.net');return u.origin==='https://images.restream-media.net'&&!u.username&&!u.password&&!u.search&&!u.hash&&/^\/(?:imo\/transform\/profile=[a-z0-9]+\/)?images\/[a-z0-9]+\.(?:jpg|jpeg|png|webp)$/i.test(u.pathname)?u.href:'';}catch{return '';}}
export function winkItem(raw){
 const page=winkPage(raw?.url);const title=winkText(raw?.name).slice(0,160);
 if(!page||!title||raw?.['@type']!=='Movie')return null;
 const year=String(raw.dateCreated||page.slug.match(/-year-(\d{4})(?:-|$)/)?.[1]||'').match(/^\d{4}/)?.[0]||'';
 const rating=Number(raw.aggregateRating?.ratingValue);
 return {id:'movie:wink:'+page.slug,sourceId:page.slug,provider:'wink',media:'movie',title,year,description:winkText(raw.description).slice(0,6000),posterUrl:poster(raw.image),genres:(Array.isArray(raw.genre)?raw.genre:[]).filter(x=>typeof x==='string').slice(0,15),rating:Number.isFinite(rating)&&rating>0&&rating<=10?rating:null,imdbId:null,episodes:[],officialUrl:page.url};
}
function structured(html){
 return [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].slice(0,30).flatMap(m=>{try{const raw=JSON.parse(m[1]);return Array.isArray(raw)?raw:[raw];}catch{return[];}});
}
export function parseWinkList(html){
 if(typeof html!=='string'||html.length>4*1024*1024)throw new Error('Не удалось прочитать каталог Wink.');
 const found=new Map();const add=raw=>{const item=winkItem(raw);if(!item)return;const old=found.get(item.sourceId);found.set(item.sourceId,old?{...old,posterUrl:old.posterUrl||item.posterUrl,rating:old.rating??item.rating}:item);};
 for(const raw of structured(html))for(const row of raw?.itemListElement||[])add(row.item);
 // Search and collection pages publish cards in their server-rendered HTML.
 for(const m of html.matchAll(/<a\b([^>]*\bhref=["']\/movies\/[a-z0-9-]+["'][^>]*)>([\s\S]*?)<\/a>/gi)){
  const slug=m[1].match(/\bhref=["'](\/movies\/[a-z0-9-]+)["']/i)?.[1];
  if(!/\bdata-type=["']media_item["']/.test(m[1]))continue;
  const name=m[2].match(/data-test=["']mic-name["'][^>]*>([\s\S]*?)<\/(?:span|h\d)>/i)?.[1];
  const year=m[2].match(/data-test=["']mic-year["'][^>]*>([\s\S]*?)<\/span>/i)?.[1];
  const image=m[2].match(/<img\b[^>]*\bsrc=["']([^"']+)["']/i)?.[1];
  const rating=m[2].match(/class=["'][^"']*r2wuh73[^"']*["'][^>]*>(\d(?:\.\d)?|10)<\/span>/)?.[1];
  add({'@type':'Movie',url:slug,name,dateCreated:year,image,aggregateRating:{ratingValue:rating}});
  if(found.size>=500)break;
 }
 return [...found.values()];
}
export function parseWinkDetail(html,slug){
 if(!winkSlug(slug)||typeof html!=='string'||html.length>4*1024*1024)throw new Error('Не удалось открыть фильм.');
 const found=structured(html).map(winkItem).find(x=>x?.sourceId===slug);if(!found)throw new Error('Wink не подтвердил карточку фильма.');return found;
}
