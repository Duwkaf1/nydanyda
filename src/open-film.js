// Only reviewed complete open movies, not arbitrary archive uploads.
const host='https://upload.wikimedia.org/wikipedia/commons/';
const rows=[
 ['pendatang','Переселенцы (Pendatang)',2023,'1 ч 38 мин 22 с','3.0','6/62','PENDATANG_(2023)_full_movie.webm','yue','Малайзийский антиутопический триллер о семье, которая переезжает в новый дом. Полнометражный фильм.',false,'Kuman Pictures',5902],
 ['wing-it','WING IT!',2023,'3 мин 58 с','4.0','3/38','WING_IT%21_-_Blender_Open_Movie-full_movie.webm','zxx','Комедийная короткометражка о неудачном эксперименте с полётом.',true],
 ['spring','Весна (Spring)',2019,'7 мин 44 с','4.0','a/a5','Spring_-_Blender_Open_Movie.webm','zxx','Пастушка и её собака встречают древних духов природы.',false],
 ['big-buck-bunny','Big Buck Bunny',2008,'10 мин 35 с','3.0','c/c0','Big_Buck_Bunny_4K.webm','zxx','Анимационная комедия о большом кролике.',false],
 ['tears-of-steel','Слёзы стали (Tears of Steel)',2012,'12 мин 14 с','3.0','c/cb','Tears_of_Steel_1080p.webm','en','Научно-фантастический короткометражный фильм.',false]
];
const entries=new Map(rows.map(([slug,title,year,duration,version,hash,file,language,description,original1080,creator='Blender Foundation',expectedSeconds])=>{
 const sourceId=slug,id='movie:openfilm:'+slug,license='https://creativecommons.org/licenses/by/'+version+'/',officialUrl='https://commons.wikimedia.org/wiki/File:'+file;
 const posterUrl=host+'thumb/'+hash+'/'+file+'/800px--'+file+'.jpg';
 const recommendedQuality=['big-buck-bunny','tears-of-steel'].includes(slug)?720:1080;
 const item={creator,expectedSeconds,recommendedQuality,id,sourceId,provider:'openfilm',media:'movie',title,year:String(year),description,posterUrl,genres:[],episodes:[],rating:null,imdbId:null,license,officialUrl,duration,language};
 const sources=(slug==='pendatang'?[1080]:[1080,720]).map(quality=>({id:'openfilm:'+slug+':'+quality,quality,language,audioType:'original',voice:creator,label:'Оригинальная дорожка',url:quality===1080&&original1080?host+hash+'/'+file:host+'transcoded/'+hash+'/'+file+'/'+file+'.'+quality+'p.vp9.webm'}));
 return [slug,{item,title:{id,title,posterUrl,discovery:{provider:'openfilm',media:'movie',id:slug},episodes:[{id:'openfilm:'+slug,number:1,sources}]}}];
}));
export const openFilmId=id=>entries.has(id);
export function openFilmRequest(data){
 if(data.media!=='movie'||data.provider!=='openfilm')throw new Error('Неизвестный каталог.');
 if(data.kind==='cinema-detail'){const row=entries.get(data.id);if(!row)throw new Error('Фильм отсутствует в проверенной коллекции.');return {item:structuredClone(row.item)};}
 if(data.kind!=='cinema-list')throw new Error('Неизвестный запрос.');
 const q=String(data.query||'').trim().toLowerCase();const items=[...entries.values()].map(row=>row.item).filter(row=>!q||row.title.toLowerCase().includes(q));
 return {provider:'openfilm',items:data.page===1?structuredClone(items):[],hasMore:false,total:items.length};
}
export function openFilmVideo(id){const row=entries.get(id);return row?structuredClone(row.title):null;}
