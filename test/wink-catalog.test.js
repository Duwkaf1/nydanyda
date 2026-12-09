import test from 'node:test';
import assert from 'node:assert/strict';
import {winkPage,parseWinkList,parseWinkDetail} from '../src/wink-catalog.js';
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
test('Official source launches exact movie in browser without downloading video',async()=>{
 const item={title:raw.name,media:'movie',winkId:'devyataya-planeta-year-2026'};
 const urls=[];const result=await openCinemaService({service:'wink',item},{openExternal:async u=>urls.push(u)});
 assert.deepEqual(urls,[raw.url]);assert.equal(result.target,'browser');
 assert.equal(cinemaServiceURL('wink',item),raw.url);
 assert.throws(()=>cinemaServiceURL('wink',{...item,winkId:'../search'}));
});
test('Wink search is bounded and filters irrelevant results',async()=>{
 const result=await requestWink({kind:'cinema-list',media:'movie',query:'Девятая планета',page:1},{fetcher:async url=>{assert.equal(new URL(url).origin,'https://wink.ru');return new Response(ld({'@type':'ItemList',itemListElement:[{item:raw},{item:{...raw,name:'Другая лента',url:'https://wink.ru/movies/another'}}]}));}});
 assert.deepEqual(result.items.map(x=>x.title),[raw.name]);
});
