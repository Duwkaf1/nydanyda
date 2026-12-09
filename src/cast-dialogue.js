const key=value=>String(value||'').normalize('NFKC').toLowerCase().replace(/ё/g,'е').replace(/[^\p{L}\p{N}\s]/gu,' ').split(/\s+/).filter(Boolean).sort().join(' ');
export function attributedDialogue(content,format){
 const counts=new Map();
 if(typeof content!=='string'||content.length>2*1024*1024)return counts;
 const add=name=>{const k=key(name);if(k&&k.length<=160&&counts.size<1000)counts.set(k,(counts.get(k)||0)+1);};
 if(format==='ass'||format==='ssa'){
  let events=false,fields=[];
  for(const line of content.split(/\r?\n/)){
   if(/^\s*\[/.test(line)){events=/^\s*\[Events\]\s*$/i.test(line);fields=[];continue;}
   if(!events)continue;
   if(/^\s*Format:/i.test(line)){fields=line.slice(line.indexOf(':')+1).split(',').map(x=>x.trim().toLowerCase());continue;}
   if(!/^\s*Dialogue:/i.test(line))continue;
   const index=fields.findIndex(x=>x==='name'||x==='actor');
   if(index<0||index>=fields.length-1||fields.at(-1)!=='text')continue;
   const parts=line.slice(line.indexOf(':')+1).split(',');if(parts.length<fields.length)continue;
   add(parts[index]);
  }
 }else if(format==='vtt'){
  for(const block of content.replace(/\r/g,'').split(/\n\s*\n/)){
   const lines=block.split('\n'),index=lines.findIndex(l=>l.includes('-->'));if(index<0)continue;
   const speakers=new Set();
   for(const match of lines.slice(index+1).join('\n').matchAll(/<v(?:\.[^\s>]+)*\s+([^<>]+)>/gi))speakers.add(match[1]);
   for(const speaker of speakers)add(speaker);
  }
 }
 return counts;
}
export function characterDialogue(characters,counts){
 const aliases=new Map(),result=new Map();
 for(const c of characters)for(const name of new Set([c.name,...(c.aliases||[])].map(key).filter(Boolean))){
  if(!aliases.has(name))aliases.set(name,c.id);else if(aliases.get(name)!==c.id)aliases.set(name,null);
 }
 for(const [name,count] of counts){const id=aliases.get(name);if(id!=null)result.set(id,(result.get(id)||0)+count);}
 return result;
}
