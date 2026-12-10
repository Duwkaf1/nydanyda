import {boundedText} from '../src/subtitles.js';
import {WINK_ORIGIN,winkSlug,parseWinkList,parseWinkDetail,winkSeasonPages,winkEpisodeLinks} from '../src/wink-catalog.js';
const cache=new Map();
async function get(path,{fetcher,signal}){
 const url=new URL(path,WINK_ORIGIN);
 if(url.origin!==WINK_ORIGIN)throw new Error('Недопустимый адрес.');
 const old=cache.get(url.href);if(old&&Date.now()-old.time<120000)return old.html;
 const response=await fetcher(url.href,{credentials:'omit',redirect:'error',signal,headers:{Accept:'text/html','Accept-Language':'ru-RU,ru;q=0.9'}});
 if(!response.ok){await response.body?.cancel();throw new Error('Wink: HTTP '+response.status);}
 const html=await boundedText(response,4*1024*1024);if(cache.size>=12)cache.delete(cache.keys().next().value);cache.set(url.href,{time:Date.now(),html});return html;
}
export async function requestWink(data,{fetcher=globalThis.fetch,signal}={}){
 const deadline=AbortSignal.timeout(10000);const options={fetcher,signal:signal?AbortSignal.any([signal,deadline]):deadline};
 if(!['movie','series'].includes(data.media)||data.collection!==undefined&&data.collection!==''&&data.collection!=='doramy'||data.collection==='doramy'&&data.media!=='series')throw new Error('Неизвестный каталог.');
 const media=data.media,section=media==='movie'?'movies':'series';
 if(data.kind==='cinema-detail'){if(!winkSlug(data.id))throw new Error('Некорректный фильм.');const html=await get('/'+section+'/'+data.id,options),item=parseWinkDetail(html,data.id,media);if(media==='series'){const have=new Set(item.episodes.map(e=>e.season));const seasons=winkSeasonPages(html,data.id).filter(s=>!have.has(s.season));let at=0,partial=false;await Promise.all(Array.from({length:3},async()=>{while(at<seasons.length){const season=seasons[at++];try{const body=await get(new URL(season.url).pathname,options);const rows=winkEpisodeLinks(body,data.id).filter(e=>e.season===season.season);if(!rows.length)partial=true;item.episodes.push(...rows);}catch{partial=true;}}}));item.episodes=[...new Map(item.episodes.map(e=>[e.id,e])).values()].sort((a,b)=>a.season-b.season||a.number-b.number);if(partial)item.episodesPartial=true;}return {item};}
 if(data.kind!=='cinema-list'||typeof data.query!=='string'||data.query.length>100||!Number.isInteger(data.page)||data.page<1||data.page>1000)throw new Error('Некорректный поиск.');
 const query=data.query.trim();const yearSuffix=query.match(/\s+(19\d{2}|20\d{2})$/);const needle=yearSuffix?query.slice(0,yearSuffix.index).trim():query;const path=data.collection==='doramy'?'/collections/doramy':query?'/search?query='+encodeURIComponent(needle||query):data.order==='newest'?'/collections/'+(media==='movie'?'novinki-filmov':'novinki-serialov'):'/'+section;
 const html=await get(path,options);const rows=parseWinkList(html,media);
 if(!rows.length&&!query)throw new Error('Каталог Wink недоступен.');
 const normalized=value=>String(value).normalize('NFKC').toLowerCase().replace(/ё/g,'е');
 const words=normalized(needle).split(/\s+/).filter(Boolean);
 let items=rows.filter(x=>(!query||words.every(word=>normalized(x.title).includes(word)))&&(!yearSuffix||x.year===yearSuffix[1])&&(!data.yearFrom||Number(x.year)>=data.yearFrom)&&(!data.yearTo||Number(x.year)<=data.yearTo));
 if(query){const exact=item=>Number(normalized(item.title)===normalized(needle));items.sort((a,b)=>exact(b)-exact(a)||Number(b.year)-Number(a.year));}else if(data.order==='newest')items.sort((a,b)=>Number(b.year)-Number(a.year));else if(data.order==='imdb')items.sort((a,b)=>(b.rating??-1)-(a.rating??-1));
 const offset=(data.page-1)*24;return {items:items.slice(offset,offset+24),hasMore:offset+24<items.length,total:items.length,provider:'wink',scope:'official-catalog'};
}
