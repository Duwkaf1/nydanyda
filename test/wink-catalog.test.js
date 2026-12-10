import test from 'node:test';
import assert from 'node:assert/strict';
import {winkPage,winkEpisodePage,parseWinkList,parseWinkDetail} from '../src/wink-catalog.js';
import {requestWink} from '../desktop/wink-network.js';
import {cinemaServiceURL,cinemaDiscovery,cinemaWebURL} from '../src/cinema-services.js';
import {openCinemaService} from '../desktop/cinema-services.js';
const raw={'@type':'Movie',name:'Девятая планета',url:'https://wink.ru/movies/devyataya-planeta-year-2026',dateCreated:'2026',image:'/images/dbupi88mifefesmtitkg.jpg'};
const ld=data=>'<script type="application/ld+json">'+JSON.stringify(data)+'</script>';
test('Wink accepts only official movie pages and rejects untrusted or ambiguous destinations',()=>{
 assert.equal(winkPage(raw.url).slug,'devyataya-planeta-year-2026');
 for(const url of ['https://wink.ru.evil.test/movies/film','https://wink.ru/movies/film?redirect=x','https://wink.ru/movies/../search','https://evil.test/movies/film','https://wink.ru@evil.test/movies/film'])assert.equal(winkPage(url),null);
 assert.equal(cinemaWebURL(raw.url),raw.url);
 assert.equal(cinemaDiscovery({provider:'wink',media:'movie',id:'devyataya-planeta-year-2026'}).provider,'wink');
});
test('Official catalogue parses movie JSON-LD and search cards, never executable HTML',()=>{
 const html=ld({'@type':'ItemList',itemListElement:[{item:raw},{item:{...raw,url:'https://evil.test/movies/fake'}}]});
 assert.equal(parseWinkList(html).length,1);assert.equal(parseWinkList(html)[0].title,raw.name);
 const search='<a href="/movies/devyataya-planeta-year-2026" data-type="media_item"><img src="https://images.restream-media.net/images/dbupi88mifefesmtitkg.jpg"><span data-test="mic-name">Девятая планета</span><span data-test="mic-year">2026</span></a>';
 assert.equal(parseWinkList(search)[0].sourceId,'devyataya-planeta-year-2026');
 assert.throws(()=>parseWinkDetail(ld(raw),'another-film'));
});
test('Official source launches exact movie in isolated Yoru view without downloading video',async()=>{
 const item={title:raw.name,media:'movie',winkId:'devyataya-planeta-year-2026'};
 const pages=[];const result=await openCinemaService({service:'wink',item},{openExternal:async()=>assert.fail('External browser'),openPlayer:async p=>pages.push(p)});
 assert.deepEqual(pages,[{key:'cinema-wink',url:raw.url,title:raw.name}]);assert.equal(result.target,'yoru');
 assert.equal(cinemaServiceURL('wink',item),raw.url);
 assert.throws(()=>cinemaServiceURL('wink',{...item,winkId:'../search'}));
});
test('Wink search is bounded and filters irrelevant results',async()=>{
 const result=await requestWink({kind:'cinema-list',media:'movie',query:'Девятая планета',page:1},{fetcher:async url=>{assert.equal(new URL(url).origin,'https://wink.ru');return new Response(ld({'@type':'ItemList',itemListElement:[{item:raw},{item:{...raw,name:'Другая лента',url:'https://wink.ru/movies/another'}}]}));}});
 assert.deepEqual(result.items.map(x=>x.title),[raw.name]);
});

const series={'@type':'TVSeries',name:'Остров сокровищ',url:'https://wink.ru/series/ostrov-sokrovishch-year-2026',dateCreated:'2026',image:raw.image};
const ep=(s,n)=>'/episodes/ostrov-sokrovishch-sezon-'+s+'-seriya-'+n+'-year-2026';
const card=(url)=>'<a href="'+url+'" data-test="episode-card-current">Серия</a>';
test('official drama collection accepts series only and keeps exact episode identity',async()=>{
 const items=parseWinkList(ld({'@type':'ItemList',itemListElement:[{item:raw},{item:series}]}),'series');assert.equal(items.length,1);assert.equal(items[0].id,'series:wink:ostrov-sokrovishch-year-2026');
 const slug='ostrov-sokrovishch-year-2026';const item=parseWinkDetail(ld(series)+card(ep(1,1))+card(ep(1,2))+card('/episodes/wrong-sezon-1-seriya-1-year-2026'),slug,'series');
 assert.equal(item.episodes.length,2);
 assert.equal(cinemaServiceURL('wink',{media:'series',title:series.name,winkId:slug},item.episodes[1]),'https://wink.ru'+ep(1,2));
 assert.throws(()=>cinemaServiceURL('wink',{media:'series',title:series.name,winkId:slug},{season:1,number:1,url:'https://wink.ru'+ep(1,2)}));
 assert.equal(winkEpisodePage('https://wink.ru.evil.test'+ep(1,1)),null);
 const pages=[];await openCinemaService({service:'wink',item:{media:'series',title:series.name,winkId:slug},episode:item.episodes[0]},{openPlayer:async p=>pages.push(p),openExternal:async()=>assert.fail('external')});assert.equal(pages[0].url,'https://wink.ru'+ep(1,1));
 const result=await requestWink({kind:'cinema-list',media:'series',collection:'doramy',query:'',page:1},{fetcher:async url=>{assert.equal(url,'https://wink.ru/collections/doramy');return new Response(ld({'@type':'ItemList',itemListElement:[{item:raw},{item:series}]}));}});assert.equal(result.items.length,1);
});
test('series detail discovers published additional seasons without guessing episode paths',async()=>{
 const slug='ostrov-sokrovishch-year-2026';const requests=[];
 const result=await requestWink({kind:'cinema-detail',media:'series',id:slug},{fetcher:async url=>{requests.push(url);return new Response(url.includes('/seasons/')?card(ep(2,1)):ld(series)+card(ep(1,1))+'<a href="/seasons/ostrov-sokrovishch-sezon-2-year-2026">Сезон 2</a>');}});
 assert.deepEqual(result.item.episodes.map(e=>[e.season,e.number]),[[1,1],[2,1]]);
 assert.equal(requests.length,2);
});
