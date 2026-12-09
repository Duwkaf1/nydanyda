import test from 'node:test';import assert from 'node:assert/strict';import {allowedCinemaRedirect,cinemaJSON} from '../desktop/cinema-http.js';
test('official Cinemeta migration permits only the identical catalogue route',async()=>{
 const original='https://v3-cinemeta.strem.io/catalog/series/top.json',next='https://cinemeta-catalogs.strem.io/top/catalog/series/top.json';
 assert.equal(allowedCinemaRedirect(original,next),true);
 for(const bad of ['https://evil.test/top/catalog/series/top.json','https://cinemeta-catalogs.strem.io/top/catalog/movie/top.json','https://cinemeta-catalogs.strem.io/top/catalog/series/top.json?other=1','https://cinemeta-catalogs.strem.io:444/top/catalog/series/top.json'])assert.equal(allowedCinemaRedirect(original,bad),false);
 const called=[];const result=await cinemaJSON(original,{fresh:true,fetcher:async url=>{called.push(url);return url===original?new Response(null,{status:307,headers:{location:next}}):new Response('{"metas":[]}');}});assert.deepEqual(called,[original,next]);assert.deepEqual(result,{metas:[]});
});