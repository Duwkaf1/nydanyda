import test from 'node:test';
import assert from 'node:assert/strict';
import {combineVerifiedCasts} from '../src/character-photos.js';
import {openFilmId,openFilmRequest,openFilmVideo} from '../src/open-film.js';
import {validateLibrary,rankSources} from '../src/core.js';
import {matchesCinema} from '../src/cinema-filters.js';
const char=(id,name,extra={})=>({id,name,role:'main character in',actors:[],gender:'unknown',...extra});
test('a sparse exact-release cast expands, preserves original ID, photo and known episode evidence',()=>{
 const old={id:18767,malId:59342,characters:[char(1,'Nueno Meisuke',{photo:{url:'https://example.test/portrait.jpg'},episodeNumbers:[1]})],episodes:[],manualEpisodes:{1:[1]},source:'AniDB'};
 const extra={id:18767,malId:59342,characters:[char(2000000001,'Meisuke Nueno',{episodeNumbers:[2]}),char(2000000002,'Kyouko Inaba'),char(2000000003,'Hiroshi Tateno')],episodes:[],source:'AniList'};
 const result=combineVerifiedCasts(old,extra);assert.equal(result.characters.length,3);assert.equal(result.characters[0].id,1);assert.deepEqual(result.characters[0].episodeNumbers,[1,2]);assert.equal(result.characters[0].photo.url,old.characters[0].photo.url);assert.deepEqual(result.manualEpisodes,{1:[1]});assert.equal(combineVerifiedCasts(old,{...extra,id:19321}),old);assert.equal(combineVerifiedCasts(old,{...extra,malId:61608}),old);
});
test('open films are curated, complete, filterable and support the native quality and original audio modes',()=>{
 const args={kind:'cinema-list',provider:'openfilm',media:'movie',query:'',page:1};const rows=openFilmRequest(args).items;
 assert.equal(rows.length,5);assert.equal(openFilmRequest({...args,query:'spring'}).items.length,1);assert.equal(openFilmRequest({...args,query:'not available'}).items.length,0);
 assert.equal(openFilmId('../video'),false);
 for(const row of rows){assert.match(row.license,/^https:\/\/creativecommons.org\/licenses\/by\/(3|4)\.0\/$/);assert.match(row.officialUrl,/^https:\/\/commons.wikimedia.org\/wiki\/File:/);assert.ok(matchesCinema(row,{yearFrom:2026,minImdb:0,minTomatoes:0}));const saved=validateLibrary([openFilmVideo(row.sourceId)])[0];assert.equal(saved.id,row.id);for(const quality of row.sourceId==='pendatang'?[1080]:[720,1080]){const source=rankSources(saved.episodes[0].sources,quality,{audioMode:'original',originalLanguage:row.language})[0];assert.ok(source);assert.equal(new URL(source.url).hostname,'upload.wikimedia.org');assert.match(source.url,/\.webm$/);}}
 assert.throws(()=>openFilmRequest({kind:'cinema-detail',provider:'openfilm',media:'movie',id:'unknown'}));
});
