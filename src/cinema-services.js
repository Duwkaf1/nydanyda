import {openFilmId} from './open-film.js';
import {winkSlug,winkPage,winkEpisodePage} from './wink-catalog.js';
import {lordfilmCatalogURL,lordfilmPage} from './lordfilm.js';
import {CINEMA_MIRRORS,cinemaMirrorURL,cinemaMirrorPage} from './cinema-mirrors.js';
export const CINEMA_SERVICES={wink:{name:'Wink',hint:'На Wink может потребоваться подписка.'},lordfilm:{name:'Lordfilm',kind:'catalog',hint:'Каталог и просмотр — в главном окне Yoru. Фильм, сезон и серию выбери на странице источника.'},...Object.fromEntries(Object.entries(CINEMA_MIRRORS).map(([id,info])=>[id,{name:info.name,kind:'player',hint:'Плеер откроется в Yoru по ID Кинопоиска. Сезон, серия, качество и перевод выбираются внутри плеера.'}])),youtube:{name:'YouTube',hint:'Поиск видео на YouTube. Полная версия может быть недоступна.'},kinopoisk:{name:'Кинопоиск',hint:'Может потребоваться подписка. Воспроизведение зависит от региона.'},rutube:{name:'Rutube',hint:'Поиск видео на Rutube. Доступность полной версии определяет сервис.'},vkvideo:{name:'VK Видео',hint:'Может потребоваться вход. Доступность видео определяет сервис.'}};
export function cinemaServiceURL(service,item,episode){
 if(!Object.hasOwn(CINEMA_SERVICES,service)||typeof item?.title!=='string'||!item.title.trim()||item.title.length>160||!['movie','series'].includes(item.media))throw new Error('Не удалось открыть сервис.');
 if(episode&&(!Number.isInteger(episode.season)||episode.season<1||episode.season>100||!Number.isInteger(episode.number)||episode.number<1||episode.number>10000))throw new Error('Некорректная серия.');
 if(service==='wink'){if(!winkSlug(item.winkId))throw new Error('Карточка Wink не найдена.');if(item.media==='series'&&episode){const page=winkEpisodePage(episode.url,item.winkId,episode.season,episode.number);if(!page)throw new Error('Ссылка на серию не подтверждена.');return page.url;}return 'https://wink.ru/'+(item.media==='movie'?'movies':'series')+'/'+item.winkId;}
 if(service==='lordfilm')return lordfilmCatalogURL(item.media);
 if(Object.hasOwn(CINEMA_MIRRORS,service))return cinemaMirrorURL(service,item);
 const year=typeof item.year==='string'?item.year.match(/\d{4}/)?.[0]||'':'';
 let query=[item.title.trim(),year].filter(Boolean).join(' ');
 if(episode){if(!Number.isInteger(episode.season)||episode.season<1||episode.season>100||!Number.isInteger(episode.number)||episode.number<1||episode.number>10000)throw new Error('Некорректная серия.');query+=` ${episode.season} сезон ${episode.number} серия`;}
 const encoded=encodeURIComponent(query);
 return {youtube:`https://www.youtube.com/results?search_query=${encoded}`,kinopoisk:`https://www.kinopoisk.ru/index.php?kp_query=${encoded}`,rutube:`https://rutube.ru/search/?query=${encoded}`,vkvideo:`https://vkvideo.ru/?q=${encoded}`}[service];
}
export function cinemaDiscovery(value){
 if(value===undefined)return undefined;
 if(!value||['archive','openfilm'].includes(value.provider)&&value.media!=='movie'||value.provider==='tvmaze'&&value.media!=='series'||!['movie','series'].includes(value.media)||!['cinemeta','tvmaze','archive','wink','openfilm'].includes(value.provider)||typeof value.id!=='string'||value.id.length>180||!value.id)throw new Error('Некорректная карточка кино.');
 if(value.provider==='openfilm'&&!openFilmId(value.id))throw new Error('Неизвестный открытый фильм.');
 if(value.provider==='wink'&&!winkSlug(value.id))throw new Error('Некорректный фильм Wink.');
 if(value.provider==='cinemeta'&&!/^tt\d{7,10}$/.test(value.id)||value.provider==='tvmaze'&&!/^\d{1,9}$/.test(value.id)||value.provider==='archive'&&!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,179}$/.test(value.id))throw new Error('Некорректный идентификатор кино.');
 return {media:value.media,provider:value.provider,id:value.id};
}
export function cinemaWebURL(value){
 const url=new URL(value);if(url.protocol!=='https:'||url.username||url.password||url.port)throw new Error('Некорректная ссылка сервиса.');
 if(winkPage(value)||winkEpisodePage(value))return url.href;
 if(lordfilmPage(value))return url.href;
 if(cinemaMirrorPage(value))return url.href;
 const allowed={'www.youtube.com':['/results','search_query'],'www.kinopoisk.ru':['/index.php','kp_query'],'rutube.ru':['/search/','query'],'vkvideo.ru':['/','q']};const rule=allowed[url.hostname];
 if(rule&&url.pathname===rule[0]&&[...url.searchParams.keys()].every(key=>key===rule[1])&&url.searchParams.get(rule[1])?.length<=260&&!url.hash)return url.href;
 if(url.hostname==='archive.org'&&/^\/details\/[a-zA-Z0-9][a-zA-Z0-9._-]{0,179}$/.test(url.pathname)&&!url.search&&!url.hash)return url.href;
 throw new Error('Поддерживается только поиск на выбранном видеосервисе.');
}
