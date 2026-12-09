// Render the complete cast independently of viewport, lazy images and scrollbars.
function lines(ctx,text,width){
  const result=[];let line='';
  for(const word of String(text||'').split(/\s+/)){
    const next=line?line+' '+word:word;
    if(ctx.measureText(next).width<=width){line=next;continue;}
    if(line){result.push(line);line='';}
    for(const ch of word){if(line&&ctx.measureText(line+ch).width>width){result.push(line);line='';}line+=ch;}
  }
  if(line)result.push(line);return result;
}
async function portrait(url){
  if(!url)return null;
  try{
    const source=await window.kadr?.castPortrait?.(url)||url;
    const img=new Image();img.crossOrigin='anonymous';img.referrerPolicy='no-referrer';
    return await new Promise(resolve=>{const timer=setTimeout(()=>resolve(null),6500);img.onload=()=>{clearTimeout(timer);resolve(img);};img.onerror=()=>{clearTimeout(timer);resolve(null);};img.src=source;});
  }catch{return null;}
}
export async function copyCastImage(title,rows){
  if(!rows.length)throw new Error('Нет персонажей для копирования.');
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  if(!ctx)throw new Error('Не удалось создать изображение.');
  const count=rows.length,cols=Math.min(count,Math.max(4,Math.ceil(Math.sqrt(count*1.6)))),cell=176,gap=12,pad=24;
  ctx.font='600 15px sans-serif';const names=rows.map(row=>lines(ctx,row.name,cell-16));
  const rowHeights=[];for(let i=0;i<count;i+=cols)rowHeights.push(190+Math.max(...names.slice(i,i+cols).map(n=>n.length))*19+44);
  const width=pad*2+cols*cell+(cols-1)*gap;
  ctx.font='600 23px sans-serif';const headings=lines(ctx,title,width-pad*2);const head=pad+headings.length*29+26;
  canvas.width=width;canvas.height=head+rowHeights.reduce((s,n)=>s+n+gap,0)+pad;
  if(canvas.width>16000||canvas.height>16000||canvas.width*canvas.height>42000000)throw new Error('Слишком большой каст для одного изображения.');
  ctx.fillStyle='#151719';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#f0d39a';ctx.font='600 23px sans-serif';headings.forEach((s,i)=>ctx.fillText(s,pad,pad+22+i*29));ctx.fillStyle='#b8bcc3';ctx.font='14px sans-serif';ctx.fillText('Персонажей: '+count,pad,head-12);
  let missing=0,y=head;
  for(let base=0;base<count;base+=cols){
    const rowIndex=Math.floor(base/cols),height=rowHeights[rowIndex];
    for(let start=base;start<Math.min(base+cols,count);start+=6){
      const batch=rows.slice(start,Math.min(start+6,base+cols,count));const photos=await Promise.all(batch.map(r=>portrait(r.imageUrl)));
      for(let j=0;j<batch.length;j++){
        const i=start+j,row=batch[j],x=pad+(i-base)*(cell+gap),img=photos[j];
        ctx.fillStyle='#24282c';ctx.fillRect(x,y,cell,height);ctx.fillStyle='#343a40';ctx.fillRect(x+8,y+8,cell-16,174);
        if(img){const scale=Math.min((cell-16)/img.naturalWidth,174/img.naturalHeight),w=img.naturalWidth*scale,h=img.naturalHeight*scale;ctx.drawImage(img,x+(cell-w)/2,y+8+(174-h)/2,w,h);}
        else{missing++;ctx.fillStyle='#bbc0c6';ctx.font='12px sans-serif';ctx.fillText('Фото недоступно',x+18,y+96);}
        ctx.fillStyle='#f5f5f5';ctx.font='600 15px sans-serif';names[i].forEach((line,n)=>ctx.fillText(line,x+8,y+200+n*19));
        ctx.fillStyle='#bac1c7';ctx.font='12px sans-serif';ctx.fillText('Пол: '+row.gender,x+8,y+200+names[i].length*19);
        ctx.fillText(row.role,x+8,y+216+names[i].length*19,cell-16);
      }
    }
    y+=height+gap;
  }
  if(window.kadr?.copyCastImage)await window.kadr.copyCastImage(canvas.toDataURL('image/png'));
  else{if(!navigator.clipboard?.write||typeof ClipboardItem==='undefined')throw new Error('Копирование изображения недоступно в этом браузере.');const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw new Error('Не удалось создать PNG.');await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);}
  return missing;
}
