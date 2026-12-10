const SOURCES=Object.freeze({
  34572:{origin:'https://blackclover.fandom.com',offset:0,count:170,label:'Black Clover Wiki'},
  59027:{origin:'https://spy-x-family.fandom.com',offset:37,count:13,label:'Spy x Family Wiki'},
  59342:{origin:'https://hell-teacher-nube.fandom.com',offset:0,count:13,label:'Jigoku Sensei Nube Wiki',format:'nube2025'},
  61608:{origin:'https://hell-teacher-nube.fandom.com',offset:13,count:13,label:'Jigoku Sensei Nube Wiki',format:'nube2025'}
});
export function episodeSource(malId,number){
 const source=SOURCES[malId];
 if(!source||!Number.isInteger(number)||number<1||number>source.count)return null;
 const absolute=number+source.offset;
 const page=source.format==='nube2025'?'Episode '+String(absolute).padStart(2,'0')+' (2025 anime)':'Episode '+absolute;
 return {...source,absolute,page,url:source.origin+'/wiki/'+page.replaceAll(' ','_')};
}
export const nameKey=value=>String(value||'').normalize('NFC').toLocaleLowerCase().replace(/[ōūāēī]/g,c=>({ō:'ou',ū:'uu',ā:'aa',ē:'ee',ī:'ii'})[c]).replace(/ё/g,'е').replace(/[^\p{L}\p{N}\s]/gu,' ').split(/\s+/).filter(Boolean).sort().join(' ');
export function episodeReference(number,malId=34572){const source=episodeSource(malId,number);if(!source)throw new Error('Неизвестная серия.');return source.url;}
export function parseEpisodeAppearances(raw,number,Parser=DOMParser){
 const source=episodeSource(raw?.malId,number);const wikiOrigin=source?.origin;
 if(!source||raw?.number!==number||raw.sourceURL!==source.url||typeof raw.html!=='string'||raw.html.length>2*1024*1024)throw new Error('Источник не подтвердил выбранную серию.');
 const doc=new Parser().parseFromString(raw.html,'text/html');const root=doc.querySelector('.mw-parser-output')||doc.body;
 const headings=[...root.querySelectorAll('h2,h3,h4')];const heading=headings.find(h=>/^(characters_in_order_of_appearance|characters_appearing|characters)$/i.test((h.id||h.querySelector('[id]')?.id||h.textContent.trim().replace(/\s+/g,'_'))));
 if(!heading)throw new Error('В источнике нет подтверждённого списка появлений этой серии.');
 const container=h=>h.parentElement.classList.contains('mw-heading')?h.parentElement:h;
 const following=headings.find(h=>Number(h.tagName[1])<=Number(heading.tagName[1])&&(heading.compareDocumentPosition(h)&4));const range=doc.createRange();range.selectNodeContents(root);range.setStartAfter(container(heading));if(following)range.setEndBefore(container(following));const section=range.cloneContents();
 const names=[],seen=new Set();for(const a of section.querySelectorAll('a[href]')){
  if(!a.closest('li,td,.gallerytext,.nomobile,.mobileonly'))continue;
  let url;try{url=new URL(a.getAttribute('href'),wikiOrigin);}catch{continue;}
  if(url.origin!==wikiOrigin||!url.pathname.startsWith('/wiki/'))continue;let slug;try{slug=decodeURIComponent(url.pathname.slice(6));}catch{continue;}if(/^(File|Category|Template|Help|User|Special|Episode_|Chapter_)/i.test(slug)||slug.includes(':'))continue;
  const name=a.textContent.trim().slice(0,160);const key=slug+url.hash;if(!name||/^(edit|citation|\d+)$/i.test(name)||seen.has(key))continue;seen.add(key);
  names.push({name,aliases:[...(url.hash?[]:[a.getAttribute('title'),slug.replaceAll('_',' ')]),...(url.hash?[decodeURIComponent(url.hash.slice(1)).replaceAll('_',' ')]:[])].filter(x=>typeof x==='string'&&x.length<=160)});if(names.length>=300)break;
 }
 if(!names.length)throw new Error('Источник не вернул имена персонажей этой серии.');
 return {names,source:source.label,sourceURL:raw.sourceURL,malId:raw.malId,updatedAt:Date.now()};
}
export function automaticEpisodeCharacters(data,number){
 const entry=data?.automaticEpisodes?.[String(number)];if(!entry||!episodeSource(entry.malId,Number(number))||data.malId&&data.malId!==entry.malId||!Array.isArray(entry.names))return null;
 const names=new Set(entry.names.flatMap(item=>[item.name,...(item.aliases||[])]).map(nameKey));
 return data.characters.filter(character=>[character.name,...(character.aliases||[])].some(name=>names.has(nameKey(name))));
}
export function validEpisodeAppearances(value){
 const result={};if(!value||typeof value!=='object'||Array.isArray(value))return result;
 for(const [key,entry]of Object.entries(value).slice(0,170)){
  const number=Number(key);if(!Number.isInteger(number)||number<1||number>170||!episodeSource(entry?.malId,number)||entry.sourceURL!==episodeReference(number,entry.malId)||!Number.isFinite(entry.updatedAt)||!Array.isArray(entry.names)||entry.names.length>300)continue;
  const names=entry.names.filter(n=>n&&typeof n.name==='string'&&n.name.length>0&&n.name.length<=160&&Array.isArray(n.aliases)&&n.aliases.length<=8&&n.aliases.every(a=>typeof a==='string'&&a.length<=160));
  if(names.length)result[key]={...entry,names};
 }
 return result;
}

// Keep confirmed names even when the general cast catalogue has no character card.
export function unmatchedEpisodeNames(data,number){
 const entry=data?.automaticEpisodes?.[String(number)];
 if(automaticEpisodeCharacters(data,number)===null)return [];
 const known=new Set(data.characters.flatMap(c=>[c.name,...(c.aliases||[])]).map(nameKey));
 return entry.names.filter(c=>![c.name,...(c.aliases||[])].some(n=>known.has(nameKey(n))));
}
