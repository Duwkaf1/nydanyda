import test from 'node:test';
import assert from 'node:assert/strict';
import {episodeNumbers,normalizeGender,genderLabel,castForEpisode,saveCastCache,readCastCache} from '../src/anidb.js';
import {parseAniListCast} from '../src/anime-online.js';
import {createAnimeCatalog} from '../src/anime-catalog.js';
import {mergeCastPhotos} from '../src/character-photos.js';
test('explicit episode numbers are deduplicated and invalid or special numbers excluded',()=>{
  assert.deepEqual(episodeNumbers('1, 3-5, 4, S1, 0, 8-7, 2'),[1,2,3,4,5]);
  assert.deepEqual(episodeNumbers(''),[]);
  assert.deepEqual(episodeNumbers('1-99999'),[]);
});
test('only confirmed characters appear in an episode and manual selections override',()=>{
  const data={characters:[{id:1,episodeNumbers:[1,3]},{id:2,episodeNumbers:[2]},{id:3}],manualEpisodes:{3:[2],4:[]}};
  assert.deepEqual(castForEpisode(data,1).map(c=>c.id),[1]);
  assert.deepEqual(castForEpisode(data,2).map(c=>c.id),[2]);
  assert.deepEqual(castForEpisode(data,3).map(c=>c.id),[2]);
  assert.deepEqual(castForEpisode(data,4),[]);
  assert.equal(castForEpisode(data,5),null);
});
test('gender comes from the source; unavailable gender is not inferred',()=>{
  assert.equal(normalizeGender('Female'),'female');assert.equal(genderLabel('Male'),'Мужской');assert.equal(genderLabel(''),'Не указан');
  const data=parseAniListCast({malId:1,title:'Test',characters:[{role:'MAIN',node:{id:123,name:{full:'Test'},gender:'Female'}}]},7);
  assert.equal(data.characters[0].gender,'female');
  data.characters[0].episodeNumbers=[1,3];
  const values=new Map(),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
  saveCastCache({7:data},storage);const saved=readCastCache(storage)[7];
  assert.deepEqual(saved.characters[0].episodeNumbers,[1,3]);assert.equal(saved.characters[0].gender,'female');
  const updated=mergeCastPhotos({...data,characters:[{...data.characters[0],gender:'unknown',episodeNumbers:[]}]},saved);
  assert.deepEqual(updated.characters[0].episodeNumbers,[1,3]);assert.equal(updated.characters[0].gender,'female');
});
test('catalog hides known zero-episode and blocked releases but retains unknown counts',async()=>{
  const api=createAnimeCatalog({transport:async()=>({data:[{id:1,name:{main:'Zero'},episodes_total:0},{id:2,name:{main:'Available'},episodes_total:1},{id:3,name:{main:'Unknown'}},{id:4,name:{main:'Blocked'},episodes_total:1,is_blocked_by_geo:true}],meta:{pagination:{total:4,total_pages:2}}})});
  const result=await api.list();assert.deepEqual(result.items.map(i=>i.id),[2,3]);assert.equal(result.hasMore,true);
});
