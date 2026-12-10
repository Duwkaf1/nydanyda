import {characterDialogue} from './cast-dialogue.js';
import {copyCastImage} from './cast-export.js';
import {genderLabel} from './anidb.js';
import {discoveryRequest} from './discovery-transport.js';
import {parseAniDBPage,parseJikanCast,parseAniListCast} from './anime-online.js';
import { parseAniDB, readCastCache, saveCastCache, castForEpisode, anidbPage, anidbReleaseId, characterRole } from './anidb.js';
import { mergeCastPhotos, validateCharacterPhoto, combineVerifiedCasts } from './character-photos.js';
import { characterPhotoPicker } from './character-photo-picker.js';
import { icon } from './icons.js';
import { characterDetailsEditor } from './character-details-editor.js';
import {parseEpisodeAppearances,episodeSource,unmatchedEpisodeNames} from './episode-cast.js';
export function castPanel({ $, node, active, persist, toast }) {
  let exportRows=[];let exportTitle='';let exporting=false;const dialogueByEpisode=new Map();const dialogueKey=v=>v.title.id+':'+v.episode.id;
  const exportButton=$('#copy-cast-image');
  exportButton.onclick=async()=>{
    if(exporting||!exportRows.length)return;
    exporting=true;exportButton.disabled=true;exportButton.setAttribute('aria-busy','true');
    try{const missing=await copyCastImage(exportTitle||$('#cast-context').textContent,exportRows);toast(missing?'Каст скопирован. Недоступные фотографии отмечены.':'Каст скопирован в буфер обмена.');}
    catch(error){toast(error.message||'Не удалось скопировать каст.');}
    finally{exporting=false;exportButton.removeAttribute('aria-busy');exportButton.disabled=!exportRows.length;}
  };
  let cache = readCastCache(); let serial = 0;let autoRequest,autoKey='',autoSequence=0,rateRetries=0,retryTimer;const autoMessages=new Map();
  let episodeRequest,episodeKey='',episodeSequence=0;const episodeMessages=new Map();
  const episodeContext=()=>`${active()?.title.id}:${id()}:${active()?.episode.number}`;
  const details = characterDetailsEditor({ $, node, changed: () => render() });
  const photos = characterPhotoPicker({ $, node, save: (releaseId, characterId, photo) => {
    const data = cache[releaseId]; const character = data?.characters.find(item => item.id === characterId);
    if (!character) throw new Error('Данные персонажа изменились. Открой выбор фотографии заново.');
    if (photo) character.photo = validateCharacterPhoto(photo); else delete character.photo;
    const saved = save(data); render(); toast(saved ? 'Фотография персонажа сохранена.' : 'Фотография изменена только до закрытия приложения: не удалось сохранить её.');
  } });
  const season = () => Number($('#cast-season').value) || 1;
  const mapping = () => active()?.title.seasons?.find(item => item.number === season());
  const id = () => mapping()?.anidbId || (season() === 1 ? active()?.title.anidbId : null) || Object.values(cache).find(c=>c.id>100000000&&c.catalogProvider===active()?.title.catalog?.provider&&c.catalogReleaseId===active()?.title.catalog?.releaseId)?.id;
  const message = text => { $('#cast-status').textContent = text; $('#cast-settings-status').textContent = text; };
  $('#open-cast-settings').onclick = () => { $('#cast-settings-status').textContent = ''; $('#cast-settings-dialog').showModal(); };
  for (const selector of ['#close-cast-settings', '#done-cast-settings']) $(selector).onclick = () => $('#cast-settings-dialog').close();
  function save(data) { cache[data.id] = data; try { saveCastCache(cache); return true; } catch { toast('Каст показан до закрытия приложения: не удалось сохранить его на диске.'); return false; } }
  function render() {
    details.flush();
    serial++; exportRows=[];exportTitle='';exportButton.disabled=true;const value = active(); if (!value) return;
    const perEpisode = $('#cast-scope').value === 'episode';
    $('#cast-view').value=$('#cast-scope').value;
    $('#cast-context').textContent=perEpisode?`Серия ${value.episode.number}`:$('#cast-season').options.length>1?$('#cast-season').selectedOptions[0]?.textContent||'Весь сезон':'Весь сезон';
    $('#cast-settings-context').textContent=value.title.title+' · '+$('#cast-context').textContent;
    $('#cast-season-label').hidden = $('#cast-season').options.length < 2;
    $('#anidb-open').disabled=!id()||id()>100000000;$('#anidb-id').value = id()&&id()<=100000000 ? anidbPage(id()) : ''; $('#cast-list').replaceChildren(); $('#cast-episode-editor').replaceChildren();
    const data = cache[id()]; const known = data && Array.isArray(data.characters) && Array.isArray(data.episodes);
    const episode = known ? data.episodes.find(item => item.number === String(value.episode.number)) : null;
    $('#anidb-episode').disabled = !episode?.id || season() !== (value.episode.season || 1);
    $('#save-episode-cast').disabled = !known || season() !== (value.episode.season || 1);
    $('#cast-settings-label').textContent = known || value.title.catalog ? 'Настроить' : 'Добавить персонажей';
    $('#retry-auto-cast').hidden=!value.title.catalog||(!autoMessages.has(value.title.id)&&!(known&&data.characters.length<=2&&!autoRequest));
    $('#cast-show-all').hidden=true;$('#retry-episode-cast').hidden=true;
    $('#cast-episode-settings').hidden = !known;
    if (!known) {
      const loading=Boolean(value.title.catalog&&!autoMessages.has(value.title.id));
      $('#cast-status').textContent=value.title.catalog?autoMessages.get(value.title.id)||'Загружаем персонажей…':'Персонажей пока нет';
      $('#cast-list').setAttribute('aria-busy',String(loading));
      if(loading)for(let i=0;i<6;i++)$('#cast-list').append(node('div',undefined,'cast-skeleton'));
      return;
    }
    $('#cast-list').setAttribute('aria-busy','false');
    const manual=Array.isArray(data.manualEpisodes?.[String(value.episode.number)]);
    const single=data.singleRelease===true&&value.episode.number===1&&value.title.episodes.length===1;
    const resolvedCast=perEpisode?(single&&!manual?data.characters:castForEpisode(data,value.episode.number)):null;
    const unmatched=perEpisode&&!manual&&!single?unmatchedEpisodeNames(data,value.episode.number):[];
    const episodeCast=!manual&&resolvedCast?.length===0&&!unmatched.length?null:resolvedCast;
    const knownSpeech=perEpisode?characterDialogue(data.characters,dialogueByEpisode.get(dialogueKey(value))||new Map()):new Map();
    const speechCast=episodeCast===null&&knownSpeech.size?data.characters.filter(c=>knownSpeech.has(c.id)):null;
    const seasonFallback=perEpisode&&episodeCast===null&&!speechCast;
    const characters=perEpisode?(episodeCast??speechCast??data.characters):data.characters;
    exportTitle=seasonFallback?value.title.title+' · Весь сезон':speechCast?value.title.title+' · Серия '+value.episode.number+' (по субтитрам)':value.title.title+' · '+$('#cast-context').textContent;
    const episodeLoading=Boolean(episodeRequest&&episodeKey===episodeContext());
    $('#cast-status').textContent=seasonFallback?(episodeLoading?'Весь сезон · ищем состав серии…':'Известные персонажи сезона · состав серии не подтверждён'):speechCast?'По субтитрам · '+characters.length:perEpisode&&!manual&&!single&&!data.automaticEpisodes?.[String(value.episode.number)]?'Известные появления · '+characters.length:(characters.length+unmatched.length)+' персонажей';
    $('#cast-show-all').hidden=!perEpisode||seasonFallback||characters.length===data.characters.length;
    $('#retry-episode-cast').hidden=!perEpisode||!value.title.catalog||!episodeMessages.has(episodeContext());
    if(seasonFallback&&episodeLoading)$('#cast-list').setAttribute('aria-busy','true');
    const speech=perEpisode?characterDialogue(characters||[],dialogueByEpisode.get(dialogueKey(value))||new Map()):new Map();
    let lastRank=-1,position=0;
    for (const character of [...(characters || [])].sort((a,b)=>characterRole(a.role).rank-characterRole(b.role).rank||(speech.get(b.id)||0)-(speech.get(a.id)||0))) {
      const classification=characterRole(character.role);
      if(classification.rank!==lastRank){lastRank=classification.rank;const heading=node('h3',classification.group,'cast-group-heading');heading.dataset.rank=String(lastRank);$('#cast-list').append(heading);}
      const cueCount=speech.get(character.id);
      const personal = details.attach(character, { titleId: value.title.id, releaseId: data.id, characterId: character.id });
      const card = node('article', undefined, 'cast-card'); const role = characterRole(character.role).label;
      card.dataset.characterId = character.id;card.dataset.role=String(classification.rank);card.style.setProperty('--cast-order',String(Math.min(position++,8)));
      const portrait = node('div', undefined, 'character-portrait'); const fallback = node('span', undefined, 'character-photo-fallback'); fallback.append(icon('portrait'), node('span', 'Фотографии пока нет')); portrait.append(fallback);
      const source = character.photo?.url || character.imageUrl;
      exportRows.push({name:personal.name,gender:genderLabel(character.gender),role:cueCount?role+' · '+cueCount+' репл.':role,imageUrl:source});
      if (source) {
        const image = node('img', undefined, 'character-photo'); image.alt = personal.name; image.loading = 'lazy'; image.decoding = 'async'; image.referrerPolicy = 'no-referrer';
        image.onload = () => { fallback.hidden = true; }; image.onerror = () => { image.remove(); fallback.lastElementChild.textContent = 'Фото недоступно'; };
        image.src = source; portrait.append(image);
      }
      const edit = node('button', undefined, 'character-photo-edit icon-button'); edit.type = 'button'; edit.append(icon('image')); edit.setAttribute('aria-label', `Выбрать фото: ${personal.name}`); edit.title = 'Выбрать фотографию'; edit.onclick = () => photos.open(character, data.id); portrait.append(edit);if(classification.rank===0)portrait.append(node('span','Главный герой','cast-lead-label'));
      const body = node('div', undefined, 'character-body'); body.append(personal.heading, personal.note, node('p', role, 'character-role'), node('p', 'Пол: '+genderLabel(character.gender), 'character-gender'));if(cueCount){const count=node('span',cueCount+' репл.','character-dialogue');count.title='Число подписанных реплик в загруженных субтитрах';body.append(count);}
      const actors = node('div', undefined, 'character-actors');
      for (const actor of character.actors) {
        const row = node('div', undefined, 'character-actor');
        if (actor.imageUrl) { const image = node('img'); image.alt = ''; image.loading = 'lazy'; image.decoding = 'async'; image.referrerPolicy = 'no-referrer'; image.onerror = () => image.remove(); image.src = actor.imageUrl; row.append(image); }
        row.append(node('span', actor.name)); actors.append(row);
      }
      if(character.actors.length)body.append(actors);
      card.append(portrait, body);
      $('#cast-list').append(card);
    }
    if(unmatched.length){$('#cast-list').append(node('h3','Другие появления в серии','cast-group-heading'));for(const appearance of unmatched){const card=node('article',undefined,'cast-card');const portrait=node('div',undefined,'character-portrait');portrait.append(node('span','Фото не найдено','character-photo-fallback'));const body=node('div',undefined,'character-body');body.append(node('h3',appearance.name),node('p','Роль не указана','character-role'));card.append(portrait,body);$('#cast-list').append(card);exportRows.push({name:appearance.name,gender:'Не указан',role:'Роль не указана'});}}
    exportButton.disabled=exporting||!exportRows.length;
    const marked = data.manualEpisodes?.[String(value.episode.number)] || castForEpisode(data,value.episode.number)?.map(c=>c.id) || [];
    for (const character of data.characters) {
      const label = node('label'); const input = node('input'); input.type = 'checkbox'; input.value = character.id; input.checked = marked.includes(character.id);
      const name = details.name(character, { titleId: value.title.id, releaseId: data.id, characterId: character.id });
      label.append(input, node('span', name)); $('#cast-episode-editor').append(label);
    }
  }
  function episodeChanged() {
    const value = active(); if (!value) return;
    const numbers = [...new Set([1, ...value.title.episodes.map(ep => ep.season || 1), ...(value.title.seasons || []).map(item => item.number)])].sort((a, b) => a - b);
    $('#cast-season').replaceChildren(...numbers.map(number => { const option = node('option', value.title.seasons?.find(s => s.number === number)?.title || `Сезон ${number}`); option.value = number; return option; }));
    $('#cast-season').value = value.episode.season || 1; render();ensureAutomatic();ensureEpisode();
  }
  async function ensureEpisode(force=false){
    const value=active(),data=cache[id()];const key=episodeContext();
    if(!value?.title.catalog||!data||season()!==(value.episode.season||1))return;
    if(!force&&(data.singleRelease&&value.title.episodes.length===1||(data.characters.some(c=>c.episodeNumbers?.includes(value.episode.number))&&!episodeSource(data.malId,value.episode.number))||data.automaticEpisodes?.[String(value.episode.number)]&&Date.now()-data.automaticEpisodes[String(value.episode.number)].updatedAt<86400000||episodeKey===key&&(episodeRequest||episodeMessages.has(key))))return;
    episodeRequest?.abort();const controller=new AbortController();episodeRequest=controller;episodeKey=key;const token=++episodeSequence;episodeMessages.delete(key);render();
    try{
      const result=await discoveryRequest({kind:'anime-episode-cast',provider:value.title.catalog.provider,releaseId:value.title.catalog.releaseId,number:value.episode.number},{signal:controller.signal});
      if(token!==episodeSequence||episodeContext()!==key||active()!==value)return;
      if(result.id!==data.id||result.number!==value.episode.number)throw new Error('Источник вернул другой релиз или серию.');
      const latest=cache[result.id];if(!latest)throw new Error('Список персонажей изменился. Повтори загрузку.');
      if(result.singleRelease===true){latest.singleRelease=true;save(latest);}
      else if(result.supported===false)episodeMessages.set(key,'Состав серии неизвестен.');
      else{const appearances=parseEpisodeAppearances(result,value.episode.number);latest.automaticEpisodes||={};latest.automaticEpisodes[String(value.episode.number)]=appearances;save(latest);}
    }catch(error){if(token===episodeSequence&&!controller.signal.aborted)episodeMessages.set(key,'Состав серии недоступен.');}
    finally{if(token===episodeSequence){episodeRequest=null;render();}}
  }
  async function ensureAutomatic(force=false){
    const value=active();if(!value?.title.catalog){clearTimeout(retryTimer);autoRequest?.abort();autoSequence++;autoRequest=null;episodeRequest?.abort();episodeSequence++;episodeRequest=null;return;}const key=`${value.title.id}:${season()}`;
    if(season()!==(value.episode.season||1))return;
    if(!force&&((autoKey===key&&autoRequest)||cache[id()]?.characters?.length&&cache[id()].castSchema===4&&Date.now()-cache[id()].updatedAt<(cache[id()].characters.length<=2?300000:86400000)))return;
    clearTimeout(retryTimer);if(autoKey!==key)rateRetries=0;autoRequest?.abort();const controller=new AbortController();autoRequest=controller;autoKey=key;const token=++autoSequence;const titleId=value.title.id;autoMessages.delete(titleId);$('#retry-auto-cast').hidden=true;render();
    try{
      const request={kind:'anime-cast',provider:value.title.catalog.provider,releaseId:value.title.catalog.releaseId};
      let result;
      try{result=await discoveryRequest(request,{signal:controller.signal});}
      catch(error){
        if(controller.signal.aborted)throw error;
        try{result=await discoveryRequest({...request,castSource:'xml'},{signal:controller.signal});}catch{throw error;}
      }if(token!==autoSequence||active()?.title.id!==titleId||autoKey!==key||season()!==(value.episode.season||1))return;
      const current=active();if(mapping()?.anidbId&&mapping().anidbId!==result.id)throw new Error('Для этого сезона сохранена собственная страница AniDB. Автоматически её не меняем.');
      const expectedId=result.id;let data;try{data=result.xml?{...parseAniDB(result.xml,result.id),source:'AniDB (архив animap)'}:result.anilist?parseAniListCast(result.anilist,result.id):result.fallback?parseJikanCast(result.fallback,result.id):parseAniDBPage(result.html,result.id);}catch(error){
       if(result.fallback||result.anilist||result.xml)throw error;
       result=await discoveryRequest({kind:'anime-cast',provider:value.title.catalog.provider,releaseId:value.title.catalog.releaseId,castSource:'jikan'},{signal:controller.signal});
       if(token!==autoSequence||active()?.title.id!==titleId||autoKey!==key||season()!==(value.episode.season||1))return;
       if(result.id!==expectedId)throw new Error('Резервный каталог вернул другой релиз.');
       data=result.anilist?parseAniListCast(result.anilist,result.id):parseJikanCast(result.fallback,result.id);
      }// Render verified data before requesting optional metadata.
      const stillCurrent=()=>token===autoSequence&&!controller.signal.aborted&&active()?.title.id===titleId&&autoKey===key&&season()===(value.episode.season||1);
      if(!stillCurrent())return;
      if(result.id<=100000000&&season()===1)current.title.anidbId=result.id;
      else if(result.id<=100000000)current.title.seasons=[...(current.title.seasons||[]).filter(s=>s.number!==season()),{...(mapping()||{}),number:season(),anidbId:result.id}];
      data.castSchema=4;data.catalogProvider=value.title.catalog.provider;data.catalogReleaseId=value.title.catalog.releaseId; if(result.malId||result.anilist?.malId||result.fallback?.malId)data.malId=result.malId||result.anilist?.malId||result.fallback?.malId;
      const prior=cache[result.id];
      if(prior?.catalogProvider===data.catalogProvider&&prior?.catalogReleaseId===data.catalogReleaseId&&(!prior.malId||!data.malId||prior.malId===data.malId)){data=combineVerifiedCasts({...prior,...data,characters:prior.characters},data);}
      save(mergeCastPhotos(data,prior));persist();autoMessages.delete(titleId);render();ensureEpisode();
      // A one-character AniDB response is not a complete cast. Fetch a separate, exact-release catalogue.
      if(data.characters.length<=8&&!result.fallback&&!result.anilist&&stillCurrent()){
        try{let supplement;try{supplement=await discoveryRequest({...request,castSource:'anilist'},{signal:controller.signal});}catch(error){if(controller.signal.aborted)throw error;supplement=await discoveryRequest({...request,castSource:'jikan'},{signal:controller.signal});}
          if(stillCurrent()&&supplement.id===result.id){const extra=supplement.anilist?parseAniListCast(supplement.anilist,result.id):parseJikanCast(supplement.fallback,result.id);extra.malId=supplement.malId||supplement.anilist?.malId||supplement.fallback?.malId;
            const latest=cache[result.id];const combined=combineVerifiedCasts(latest,extra);save(combined);data=combined;render();}
        }catch{/* An unavailable secondary source must not erase the existing cast. */}
      }
      if(!data.characters.some(c=>c.episodeNumbers?.length)||data.characters.some(c=>!c.gender||c.gender==='unknown')){
        let rich;
        if(result.id<=100000000&&window.kadr?.fetchAniDB&&$('#anidb-client').value.trim()){
          try{
            const xml=await window.kadr.fetchAniDB({id:result.id,client:$('#anidb-client').value.trim(),version:Number($('#anidb-client-version').value)});
            rich=parseAniDB(xml,result.id);
          }catch{/* Keep the verified cast. */}
        }
        if(result.id<=100000000&&!rich&&!result.xml&&stillCurrent()){
          try{
            const archived=await discoveryRequest({...request,castSource:'xml'},{signal:controller.signal});
            if(archived.id===result.id&&archived.xml)rich=parseAniDB(archived.xml,result.id);
          }catch{/* Optional source; no guessed appearances. */}
        }
        if(rich&&stillCurrent()){
          const latest=combineVerifiedCasts(cache[result.id],rich);
          const keyFor=name=>String(name||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu,' ').split(/\s+/).filter(Boolean).sort().join(' ');
          const matches=new Map(),existing=new Map();
          for(const c of rich.characters){const k=keyFor(c.name);matches.set(k,matches.has(k)?null:c);}
          for(const c of latest.characters){const k=keyFor(c.name);existing.set(k,(existing.get(k)||0)+1);}
          const richIds=new Map(rich.characters.map(c=>[c.id,c]));
          latest.characters=latest.characters.map(c=>{
            const key=keyFor(c.name);const candidate=c.id<1000000000?richIds.get(c.id):existing.get(key)===1?matches.get(key):null;
            if(!candidate)return c;
            return {...c,...((!c.gender||c.gender==='unknown')&&candidate.gender!=='unknown'?{gender:candidate.gender}:{}),...(candidate.episodeNumbers?.length?{episodeNumbers:candidate.episodeNumbers}:{}),...(!c.imageUrl&&candidate.imageUrl?{imageUrl:candidate.imageUrl}:{})};
          });
          if(!latest.episodes.length)latest.episodes=rich.episodes;
          save(latest);render();
        }
      }
      if(stillCurrent())ensureEpisode();
    }catch(error){if(token===autoSequence&&!controller.signal.aborted&&active()?.title.id===titleId){autoMessages.set(titleId,(error.message||'Не удалось загрузить персонажей.').replace(/^Error invoking remote method '[^']+': (?:Error: )?/,''));render();if(/подождать перед следующей/.test(error.message)&&rateRetries++<1)retryTimer=setTimeout(()=>{if(active()?.title.id===titleId)ensureAutomatic(true);},5100);}}
    finally{if(token===autoSequence){autoRequest=null;render();}}
  }
  $('#retry-auto-cast').onclick=()=>ensureAutomatic(true);
  $('#cast-show-all').onclick=()=>{$('#cast-scope').value='season';render();};
  $('#retry-episode-cast').onclick=()=>{ensureEpisode(true);if((cache[id()]?.characters?.length||0)<=8)ensureAutomatic(true);};
  $('#cast-view').onchange=()=>{$('#cast-scope').value=$('#cast-view').value;$('#cast-scope').onchange();};
  $('#cast-season').onchange = () => { if (season() !== (active()?.episode.season || 1)) $('#cast-scope').value = 'season'; render(); ensureAutomatic();ensureEpisode(); }; $('#cast-scope').onchange = () => {
    if ($('#cast-scope').value === 'episode') $('#cast-season').value = active()?.episode.season || 1;
    render();ensureAutomatic();ensureEpisode();
  };
  $('#bind-anidb').onclick = () => {
    try {
      const value = active(); const entry = { ...(mapping() || {}), number: season(), anidbId: anidbReleaseId($('#anidb-id').value) };
      value.title.seasons = [...(value.title.seasons || []).filter(item => item.number !== season()), entry].sort((a, b) => a.number - b.number);
      const saved = persist(); render(); $('#cast-settings-status').textContent = saved ? 'Страница сохранена. Если список ещё пуст, выбери способ загрузки ниже.' : 'Ссылка применена только до закрытия приложения: не удалось сохранить её.';
    } catch (error) { $('#cast-settings-status').textContent = error.message; }
  };
  async function open(episode = false) {
    try {
      const value = active(); const data = cache[id()]; const episodeId = episode ? data?.episodes.find(item => item.number === String(value.episode.number))?.id : undefined;
      if (!id()) throw new Error('Сначала сохрани ссылку на аниме.');
      if (window.kadr?.openAniDB) await window.kadr.openAniDB({ id: id(), episodeId });
      else window.open(anidbPage(id(), episodeId), '_blank', 'noopener,noreferrer');
    } catch (error) { message(error.message); }
  }
  $('#anidb-open').onclick = () => open(); $('#anidb-episode').onclick = () => open(true);
  $('#anidb-xml-button').onclick = () => $('#anidb-xml').click();
  $('#anidb-xml').onchange = async event => {
    const target = id(); const token = serial; const file = event.target.files[0];
    try {
      if (!target||target>100000000) throw new Error('Укажи AniDB ID.');
      if (!file || file.size > 2 * 1024 * 1024) throw new Error('Нужен XML-файл до 2 МиБ.');
      const data = parseAniDB(await file.text(), target);
      if (token !== serial) return;
      const saved = save(mergeCastPhotos(data, cache[target])); render(); $('#cast-settings-status').textContent = saved ? 'Персонажи добавлены. Можно закрыть настройки.' : 'Персонажи добавлены только до закрытия приложения: не удалось сохранить их.';
    } catch (error) { if (token === serial) message(error.message); }
    event.target.value = '';
  };
  $('#anidb-fetch').onclick = async () => {
    const target = id(); const token = serial; const button = $('#anidb-fetch'); button.disabled = true;
    try {
      if (!target) throw new Error('Сначала сохрани ссылку на аниме.');
      if (!window.kadr?.fetchAniDB) throw new Error('Прямой запрос AniDB доступен в настольном приложении. Здесь можно импортировать XML.');
      const client = $('#anidb-client').value.trim(); const version = Number($('#anidb-client-version').value);
      if (!client) throw new Error('Для API нужно зарегистрированное имя клиента AniDB. Укажи его ниже или импортируй XML.');
      const xml = await window.kadr.fetchAniDB({ id: target, client, version });
      if (token !== serial) return;
      const data = parseAniDB(xml, target); const saved = save(mergeCastPhotos(data, cache[target])); render(); $('#cast-settings-status').textContent = saved ? 'Список обновлён.' : 'Список обновлён только до закрытия приложения: не удалось сохранить его.';
    } catch (error) { if (token === serial) message(`Не удалось обновить: ${error.message}`); }
    finally { button.disabled = false; }
  };
  $('#save-episode-cast').onclick = () => {
    const data = cache[id()]; if (!data || season() !== (active()?.episode.season || 1)) return;
    data.manualEpisodes ||= {}; data.manualEpisodes[String(active().episode.number)] = [...$('#cast-episode-editor').querySelectorAll('input:checked')].map(input => Number(input.value));
    data.updatedAt = Date.now(); save(data); $('#cast-scope').value = 'episode'; render();
  };
  const config = (() => { try { const value = JSON.parse(localStorage.getItem('yoru.anidb.client') || '{}'); return value && typeof value === 'object' && !Array.isArray(value) ? value : {}; } catch { return {}; } })();
  $('#anidb-client').value = typeof config.client === 'string' ? config.client.slice(0, 32) : ''; $('#anidb-client-version').value = Number.isInteger(config.version) && config.version > 0 ? config.version : 1;
  for (const input of [$('#anidb-client'), $('#anidb-client-version')]) input.onchange = () => {
    if (!input.checkValidity()) return;
    try { localStorage.setItem('yoru.anidb.client', JSON.stringify({ client: $('#anidb-client').value.trim(), version: Number($('#anidb-client-version').value) })); } catch { toast('Не удалось сохранить параметры AniDB.'); }
  };
  return { episodeChanged , setDialogue(owner,counts){if(active()!==owner)return;const k=dialogueKey(owner);if(dialogueByEpisode.size>=30)dialogueByEpisode.delete(dialogueByEpisode.keys().next().value);dialogueByEpisode.set(k,counts);if($('#cast-panel').open)render();}};
}
