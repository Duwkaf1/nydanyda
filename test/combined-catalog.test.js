import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogKey,combineCatalogItems,createAnimeCatalog} from '../src/anime-catalog.js';
const a={id:7,provider:'anilibria',malId:128,year:2020,title:'A'};
const b={id:7,provider:'yummyani',malId:129,year:2021,title:'B'};
const duplicate={...a,id:81,provider:'yummyani'};
test('Provider IDs are distinct and only matching MAL release and year merge',()=>{
 const combined=combineCatalogItems([a,b,duplicate]);assert.equal(combined.length,2);
 assert.equal(combined[0].provider,'anilibria');assert.equal(combined[0].alternate.id,81);assert.equal(catalogKey(combined[1]),'yummyani:7');
 const next=combineCatalogItems([...combined,duplicate]);assert.equal(next.length,2);assert.equal(next[0].provider,'anilibria');
 assert.equal(combineCatalogItems([a,{...duplicate,year:2022}]).length,2);
});
test('Combined catalog remains available when one provider fails and excludes announcements',async()=>{
 const api=createAnimeCatalog({transport:async data=>{
  if(data.provider==='anilibria')throw new Error('offline');
  return {response:[{anime_id:7,anime_url:'ready',title:'Ready',year:2020,anime_status:{alias:'released'}},{anime_id:8,anime_url:'announcement',title:'Announcement',anime_status:{alias:'announcement'}}]};
 }});
 const result=await api.list({provider:'combined'});assert.deepEqual(result.items.map(x=>x.title),['Ready']);
});
test('Both provider lists are combined without collisions',async()=>{
 const api=createAnimeCatalog({transport:async data=>data.provider==='anilibria'?{data:[{id:7,name:{main:'A'},episodes_total:1}],meta:{pagination:{total_pages:1}}}:{response:[{anime_id:7,anime_url:'b',title:'B',anime_status:{alias:'released'}}]}});
 const result=await api.list({provider:'combined'});assert.deepEqual(result.items.map(catalogKey),['anilibria:7','yummyani:7']);
});
