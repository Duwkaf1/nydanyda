// Public official catalogue metadata. No stream extraction or authorization emulation.
export const WINK_ORIGIN='https://wink.ru';
export const winkSlug=value=>typeof value==='string'&&/^[a-z0-9][a-z0-9-]{0,179}$/.test(value);
export function winkPage(value){
 try{const u=new URL(value,WINK_ORIGIN),m=u.pathname.match(/^\/(movies|series)\/([a-z0-9-]+)\/?$/);return u.origin===WINK_ORIGIN&&!u.username&&!u.password&&!u.search&&!u.hash&&winkSlug(m?.[2])?{slug:m[2],media:m[1]==='movies'?'movie':'series',url:WINK_ORIGIN+'/'+m[1]+'/'+m[2]}:null;}catch{return null;}
}
function route(value,kind){
 try{const u=new URL(value,WINK_ORIGIN),m=u.pathname.match(new RegExp('^/'+kind+'/([a-z0-9-]+)/?$'));return u.origin===WINK_ORIGIN&&!u.username&&!u.password&&!u.search&&!u.hash&&winkSlug(m?.[1])?{slug:m[1],url:WINK_ORIGIN+'/'+kind+'/'+m[1]}:null;}catch{return null;}
}
const base=slug=>slug.replace(/-year-\d{4}(?:-\d+)?$/,'');
export function winkEpisodePage(value,seriesSlug,season,number){
 const page=route(value,'episodes');if(!page)return null;
 const match=page.slug.match(/^(.+)-sezon-(\d+)-seriya-(\d+)-year-\d{4}(?:-\d+)?$/);
 if(!match||!Number.isInteger(+match[2])||+match[2]<1||+match[2]>100||+match[3]<1||+match[3]>10000)return null;
 if(seriesSlug&&(!winkSlug(seriesSlug)||match[1]!==base(seriesSlug)))return null;
 if(season!==undefined&&+match[2]!==season||number!==undefined&&+match[3]!==number)return null;
 return {...page,season:+match[2],number:+match[3]};
}
export function winkSeasonPages(html,seriesSlug){
 const found=new Map();for(const m of html.matchAll(/\bhref=["'](\/seasons\/[a-z0-9-]+)["']/gi)){const p=route(m[1],'seasons'),x=p?.slug.match(/^(.+)-sezon-(\d+)-year-\d{4}(?:-\d+)?$/);if(x&&x[1]===base(seriesSlug)&&+x[2]>=1&&+x[2]<=100)found.set(+x[2],{...p,season:+x[2]});}return [...found.values()].sort((a,b)=>a.season-b.season);
}
export function winkEpisodeLinks(html,seriesSlug){
 const found=new Map();for(const m of html.matchAll(/<a\b([^>]*\bhref=["']\/episodes\/[a-z0-9-]+["'][^>]*)>/gi)){if(!/\bdata-test=["']episode-card[^"']*["']/.test(m[1]))continue;const p=winkEpisodePage(m[1].match(/\bhref=["']([^"']+)["']/i)?.[1],seriesSlug);if(p)found.set(p.season+':'+p.number,{id:'wink:'+p.slug,season:p.season,number:p.number,title:'',url:p.url});}return [...found.values()].sort((a,b)=>a.season-b.season||a.number-b.number);
}
const entities={'amp':'&','quot':'"','apos':"'",'lt':'<','gt':'>','nbsp':' '};
export const winkText=value=>typeof value==='string'?value.replace(/<[^>]*>/g,'').replace(/&(#x[0-9a-f]+|#\d+|amp|quot|apos|lt|gt|nbsp);/gi,(m,k)=>{if(k[0]!=='#')return entities[k.toLowerCase()]||m;const n=k[1].toLowerCase()==='x'?parseInt(k.slice(2),16):Number(k.slice(1));return n>0&&n<=0x10ffff?String.fromCodePoint(n):m;}).trim():'';
function poster(value){try{const u=new URL(value,'https://images.restream-media.net');return u.origin==='https://images.restream-media.net'&&!u.username&&!u.password&&!u.search&&!u.hash&&/^\/(?:imo\/transform\/profile=[a-z0-9]+\/)?images\/[a-z0-9]+\.(?:jpg|jpeg|png|webp)$/i.test(u.pathname)?u.href:'';}catch{return '';}}
export function winkItem(raw){
 const page=winkPage(raw?.url);const title=winkText(raw?.name).slice(0,160);
 if(!page||!title||raw?.['@type']!==(page.media==='movie'?'Movie':'TVSeries'))return null;
 const year=String(raw.dateCreated||page.slug.match(/-year-(\d{4})(?:-|$)/)?.[1]||'').match(/^\d{4}/)?.[0]||'';
 const rating=Number(raw.aggregateRating?.ratingValue);
 return {id:page.media+':wink:'+page.slug,sourceId:page.slug,provider:'wink',media:page.media,title,year,description:winkText(raw.description).slice(0,6000),posterUrl:poster(raw.image),genres:(Array.isArray(raw.genre)?raw.genre:[]).filter(x=>typeof x==='string').slice(0,15),rating:Number.isFinite(rating)&&rating>0&&rating<=10?rating:null,imdbId:null,episodes:[],officialUrl:page.url};
}
function structured(html){
 return [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].slice(0,30).flatMap(m=>{try{const raw=JSON.parse(m[1]);return Array.isArray(raw)?raw:[raw];}catch{return[];}});
}
export function parseWinkList(html,media='movie'){
 if(typeof html!=='string'||html.length>4*1024*1024)throw new Error('Не удалось прочитать каталог Wink.');
 const found=new Map();const add=raw=>{const item=winkItem(raw);if(!item||item.media!==media)return;const old=found.get(item.sourceId);found.set(item.sourceId,old?{...old,posterUrl:old.posterUrl||item.posterUrl,rating:old.rating??item.rating}:item);};
 for(const raw of structured(html))for(const row of raw?.itemListElement||[])add(row.item);
 // Search and collection pages publish cards in their server-rendered HTML.
 for(const m of html.matchAll(/<a\b([^>]*\bhref=["']\/(?:movies|series)\/[a-z0-9-]+["'][^>]*)>([\s\S]*?)<\/a>/gi)){
  const slug=m[1].match(/\bhref=["'](\/(?:movies|series)\/[a-z0-9-]+)["']/i)?.[1];
  if(!/\bdata-type=["']media_item["']/.test(m[1]))continue;
  const name=m[2].match(/data-test=["']mic-name["'][^>]*>([\s\S]*?)<\/(?:span|h\d)>/i)?.[1];
  const year=m[2].match(/data-test=["']mic-year["'][^>]*>([\s\S]*?)<\/span>/i)?.[1];
  const image=m[2].match(/<img\b[^>]*\bsrc=["']([^"']+)["']/i)?.[1];
  const rating=m[2].match(/class=["'][^"']*r2wuh73[^"']*["'][^>]*>(\d(?:\.\d)?|10)<\/span>/)?.[1];
  add({'@type':slug?.startsWith('/series/')?'TVSeries':'Movie',url:slug,name,dateCreated:year,image,aggregateRating:{ratingValue:rating}});
  if(found.size>=500)break;
 }
 return [...found.values()];
}
export function parseWinkDetail(html,slug,media='movie'){
 if(!winkSlug(slug)||typeof html!=='string'||html.length>4*1024*1024)throw new Error('Не удалось открыть фильм.');
 const found=structured(html).map(winkItem).find(x=>x?.sourceId===slug&&x.media===media);if(!found)throw new Error('Карточка не подтверждена Wink.');if(media==='series')found.episodes=winkEpisodeLinks(html,slug);return found;
}
