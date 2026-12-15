'use strict';
(()=>{
const {cuts,clips}=ARCHIVE;
const $=id=>document.getElementById(id);
const pad=n=>String(n).padStart(2,'0');
const tc=frames=>[Math.floor(frames/1800),Math.floor(frames/30)%60,frames%30].map(pad).join(':');
const clock=seconds=>Math.floor(seconds/60)+':'+pad(Math.round(seconds%60));
const cutTitle=(n,c)=>n===cuts.length-1?'RNN 新聞片尾':n===8?'RNN 新聞轉場':c.title;
const icon=name=>'<svg aria-hidden="true"><use href="#'+name+'"/></svg>';
const flat=c=>c.tokens.map(t=>t[1]).join('');
const buttons=[];
const ratios=ARCHIVE.ratios;
const video=$('player'),main=$('main'),rail=$('rail'),track=$('track'),light=$('light');
let current=-1,clip,ref=0,attempt=0,resetCopy;
const hashIndex=()=>{const m=/^#shot-(\d{1,2})$/.exec(location.hash);return m&&+m[1]>=1&&+m[1]<=cuts.length?Number(m[1])-1:0};
const nav=rail.closest('nav');
const horizontalRail=()=>getComputedStyle(track).flexDirection==='row';
function syncFades(){
 const horizontal=horizontalRail();
 const offset=horizontal?rail.scrollLeft:rail.scrollTop;
 const limit=horizontal?rail.scrollWidth-rail.clientWidth:rail.scrollHeight-rail.clientHeight;
 // Allow for fractional scroll offsets and Safari overscroll at the ends.
 nav.classList.toggle('can-scroll-back',limit>1&&offset>1);
 nav.classList.toggle('can-scroll-forward',limit>1&&limit-offset>1);
}
rail.addEventListener('scroll',syncFades,{passive:true});
if('ResizeObserver' in window){
 const sizeWatcher=new ResizeObserver(syncFades);
 sizeWatcher.observe(rail);sizeWatcher.observe(track);
}
function reveal(force=false){
 const b=buttons[current];if(!b)return;
 const horizontal=horizontalRail();
 const bounds=b.getBoundingClientRect(), view=rail.getBoundingClientRect();
 if(horizontal){
  const inset=Math.min(52,view.width*.09);
  if(force||bounds.left<view.left+inset||bounds.right>view.right-inset)
   rail.scrollLeft+=(bounds.left+bounds.right-view.left-view.right)/2;
 }else{
  const inset=Math.min(52,view.height*.09);
  if(force||bounds.top<view.top+inset||bounds.bottom>view.bottom-inset)
   rail.scrollTop+=(bounds.top+bounds.bottom-view.top-view.bottom)/2;
 }
 syncFades();
}
function showImage(i){
 const len=clip.refs.length;
 ref=(i+len)%len;
 const [tag,path,name]=clip.refs[ref];
 $('big').src='stills/'+path;
 $('big').alt=cutTitle(current,clip)+'，參考圖 '+tag;
 $('bigName').textContent=name;
 $('bigCount').textContent=(ref+1)+' / '+len;
 $('bl').hidden=$('br').hidden=len===1;
 if(!light.open)light.showModal();
}
function highlight(tag){
 for(const el of document.querySelectorAll('[data-ref]'))el.classList.toggle('linked',el.dataset.ref===tag);
}
function connect(el,i){
 const tag=clip.refs[i][0];
 el.dataset.ref=tag;
 el.onclick=()=>showImage(i);
 el.onmouseenter=el.onfocus=()=>highlight(tag);
 el.onmouseleave=el.onblur=()=>highlight(null);
}
function gallery(){
 const box=$('gallery'),rows=[],refs=clip.refs,n=refs.length;
 box.replaceChildren();
 box.dataset.size=n;
 $('original').textContent=n===1?refs[0][2]:n+' 張';
 const aspect=refs.map(r=>ratios[r[1]]||16/9);
 let height=9/16;
 function photo(i){
  const [tag,path,name]=refs[i];
  const button=document.createElement('button');
  button.className='tile';button.title=tag+' · '+name;
  button.setAttribute('aria-label','放大原圖 '+tag);button.setAttribute('aria-haspopup','dialog');
  button.style.flex=aspect[i]+' 1 0';
  const img=new Image();img.alt=tag;img.decoding='async';img.style.aspectRatio=String(aspect[i]);
  img.src=(n===1||n===3&&i===0?'preview/':'tiles/')+path;
  button.append(img);connect(button,i);return button;
 }
 function row(from,to){
  const band=document.createElement('div');band.className='band';
  for(let i=from;i<to;i++)band.append(photo(i));
  box.append(band);
 }
 if(n===3){
  box.append(photo(0));row(1,3);height=3/8;
 }else if(n<3){row(0,n);height=1/aspect.reduce((a,b)=>a+b,0)}
 else{
  const sum=arr=>arr.reduce((a,b)=>a+b,0);
  const half=sum(aspect)/2;let split=1;
  for(let i=2;i<n;i++)if(Math.abs(sum(aspect.slice(0,i))-half)<Math.abs(sum(aspect.slice(0,split))-half))split=i;
  row(0,split);row(split,n);
  height=1/sum(aspect.slice(0,split))+1/sum(aspect.slice(split));
 }
 document.querySelector('article').style.setProperty('--ratio',(height+9/16).toFixed(4));
}
const voice=$('voice'),voicePanel=$('voicePanel');
let activeVoice=null;
function updateVoiceButton(button,playing){
 if(!button)return;
 const name=button.dataset.voice;
 const text=(playing?'暫停':'播放')+'音檔 '+name+'.mp3';
 button.title=text;
 button.setAttribute('aria-label',text);
 button.setAttribute('aria-pressed',String(playing));
 button.querySelector('use').setAttribute('href',playing?'#pauseVoice':'#listen');
}
function closeVoice(){
 if(!activeVoice)return;
 voice.pause();
 updateVoiceButton(activeVoice,false);
 activeVoice=null;
 voice.removeAttribute('src');
 voice.load();
 voicePanel.hidden=true;
 $('voiceFile').removeAttribute('href');
}
function playVoice(button){
 if(button===activeVoice&&!voice.paused){voice.pause();return}
 video.pause();
 if(button!==activeVoice||voice.error){
  closeVoice();
  activeVoice=button;
  const file=button.dataset.voice+'.mp3';
  voice.src='voice/'+encodeURIComponent(file);
  voice.setAttribute('aria-label','參考音檔 '+file);
  const link=$('voiceFile');
  link.href=voice.src;link.download=file;link.textContent=file;link.title='下載 '+file;
  voicePanel.hidden=false;
 }
 $('voiceError').hidden=true;
 voice.play().catch(e=>{
  if(e.name!=='AbortError'&&activeVoice===button)$('voiceError').hidden=false;
 });
}
voice.onplay=()=>{video.pause();updateVoiceButton(activeVoice,true)};
voice.onpause=voice.onended=()=>updateVoiceButton(activeVoice,false);
voice.onerror=()=>{
 if(activeVoice){updateVoiceButton(activeVoice,false);$('voiceError').hidden=false}
};
video.addEventListener('play',()=>voice.pause());
$('closeVoice').onclick=()=>{
 const button=activeVoice;
 closeVoice();button?.focus({preventScroll:true});
};
function prompt(){
 const area=$('prompt');
 area.replaceChildren(); $('spec').replaceChildren();
 for(const param of clip.params){
  const span=document.createElement('span');span.textContent=param;$('spec').append(span);
 }
 const still=!clip.tokens.length;
 $('promptTitle').textContent=still?'剪輯說明':clip.platform+' 提示詞';
 $('copy').hidden=still;
 if(still){
  area.textContent='校方的「帶機器人上學日」海報在主播介紹活動時淡入，再淡出回到攝影棚。這段使用靜態海報，沒有影片生成提示詞。';
  return;
 }
 for(const [type,t] of clip.tokens){
  if(type==='text'){area.append(document.createTextNode(t));continue}
  const tag=document.createElement('button');
  tag.className='chip';
  if(type==='img'){
   tag.innerHTML=icon('picture');tag.append(t);
   const i=clip.refs.findIndex(x=>x[0]===t);
   tag.title='查看原圖 '+clip.refs[i][2];
   tag.setAttribute('aria-label','查看參考圖 '+t);tag.setAttribute('aria-haspopup','dialog');
   connect(tag,i);
   area.append(tag);
  }else if(type==='media'){
   tag.classList.add('audio');tag.dataset.voice=t;
   tag.innerHTML=icon('listen');tag.append(t);
   tag.setAttribute('aria-controls','voicePanel');
   updateVoiceButton(tag,false);
   tag.onclick=()=>playVoice(tag);
   area.append(tag);
  }
 }
}
function stop(){
 if(takeDialog.open)takeDialog.close();
 closeVoice();
 ++attempt;
 video.pause();video.removeAttribute('src');video.load();video.hidden=true;
 $('play').hidden=false;$('failure').hidden=true;
}
async function playback(){
 voice.pause();
 const seq=++attempt;
 $('failure').hidden=true;
 video.src='clips/'+clip.id+'.mp4';
 video.hidden=false;
 $('play').hidden=true;
 try{await video.play()}catch(e){
  if(seq===attempt&&e.name!=='AbortError'&&e.name!=='NotAllowedError')$('failure').hidden=false;
 }
}
function restoreCopy(){
 clearTimeout(resetCopy);
 $('copy').innerHTML=icon('paper')+'<span>複製提示詞</span>';$('message').textContent='';
}
const split=$('split');
const pairButtons=Array.from(split.querySelectorAll('button'));
pairButtons.forEach((button,side)=>{
 button.onclick=()=>{const name=ARCHIVE.splits[current]?.[side];if(name&&clip.id!==name)select(current,true,name)};
});
function select(i,save=true,source){
 if(i<0||i>=cuts.length)return;
 stop();restoreCopy();
 if(current!==-1)buttons[current].removeAttribute('aria-current');
 if(current>=0)buttons[current].tabIndex=-1;buttons[i].tabIndex=0;
 current=i;
 const pair=ARCHIVE.splits[i];
 const name=source||cuts[i][0];
 clip=clips[name];
 split.hidden=!pair;
 if(pair)pairButtons.forEach((button,j)=>{
  button.setAttribute('aria-pressed',String(pair[j]===name));
  button.title=clips[pair[j]].title+' · '+pair[j]+'.mp4';
 });
 document.title=pad(i+1)+' '+cutTitle(i,clip)+' — RNN 001 Bring Your Robot to School Day';
 buttons[i].setAttribute('aria-current','true');
 $('filename').textContent=clip.tokens.length?name+'.mp4':'poster.jpg';
 $('platform').textContent=clip.platform;
 $('videoLabel').textContent=clip.tokens.length?'生成影片':'成片節錄';
 $('duration').textContent=clock(clip.seconds);
 $('duration').title=Number(clip.seconds.toFixed(2))+' 秒';
 $('poster').src='posters/'+clip.id+'.webp';
 video.poster=$('poster').src;
 video.setAttribute('aria-label',cutTitle(i,clip)+'影片');
 prompt();gallery();selectTakes(name);
 main.scrollTop=0;
 if(save){
  const hash='#shot-'+pad(i+1);
  try{history.replaceState(null,'',hash)}catch{location.hash=hash}
 }
 reveal();
}
function create(){
 cuts.forEach(([name,a,b,sound],i)=>{
  const info=clips[name];
  const sources=ARCHIVE.splits[i]?.join(' / ')||name;
  const label=sources+'　'+info.platform+'　'+tc(a)+' – '+tc(b);
  const btn=document.createElement('button');
  btn.className='cut'+(sound?' sound':'');btn.style.setProperty('--frames',b-a);
  btn.tabIndex=-1;btn.title=label;btn.setAttribute('aria-label','第 '+(i+1)+' 段　'+label);
  const text=document.createElement('span');
  if(name.startsWith('Interview-')){
   btn.classList.add('long');
   const suffix=document.createElement('span');suffix.className='mobile-break';
   suffix.textContent=name.slice('Interview'.length);
   text.append('Interview',suffix);
  }else{text.textContent=name}
  btn.append(text);
  btn.onclick=()=>select(i);track.append(btn);buttons.push(btn);
 });
}
$('copy').onclick=async()=>{
 const t=flat(clip);
 let done=false;
 try{await navigator.clipboard.writeText(t);done=true}catch{
  const temp=document.createElement('textarea');temp.value=t;temp.style.cssText='position:fixed;top:0;opacity:0';document.body.append(temp);
  temp.select();try{done=document.execCommand('copy')}catch{}temp.remove();$('copy').focus({preventScroll:true});
 }
 if(!done){const r=document.createRange();r.selectNodeContents($('prompt'));window.getSelection().removeAllRanges();window.getSelection().addRange(r)}
 const status=done?'已複製':'請手動複製';
 $('message').textContent=status;$('copy').innerHTML=icon(done?'ok':'paper')+'<span>'+status+'</span>';
 clearTimeout(resetCopy);resetCopy=setTimeout(restoreCopy,1900);
};
$('play').onclick=$('retry').onclick=playback;
$('bl').onclick=()=>showImage(ref-1);
$('br').onclick=()=>showImage(ref+1);
for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>b.closest('dialog').close();
// Show only alternatives for the selected source, including split-screen selections.
const takes=[
 {"id":"01","title":"01x","seconds":4.1,"ratio":1.7778,"sources":["01"]},
 {"id":"02","title":"01xx","seconds":4.1,"ratio":1.7778,"sources":["01"]},
 {"id":"08","title":"block-1x","seconds":15.1,"ratio":1.0,"sources":["01"]},
 {"id":"09","title":"00","seconds":4.1,"ratio":1.7778,"sources":["01"]},
 {"id":"06","title":"C1x","seconds":10.08,"ratio":1.7778,"sources":["C1-2"]},
 {"id":"10","title":"01","seconds":15.1,"ratio":1.7778,"sources":["02-1"]},
 {"id":"14","title":"Dreamina 3277","seconds":4.1,"ratio":1.7778,"sources":["02-1"]},
 {"id":"18","title":"Dreamina 9969","seconds":15.1,"ratio":1.7778,"sources":["02-1"]},
 {"id":"11","title":"02","seconds":15.1,"ratio":1.7778,"sources":["02-2"]},
 {"id":"12","title":"03","seconds":5.09,"ratio":1.7778,"sources":["02-2"]},
 {"id":"13","title":"Dreamina 2597","seconds":15.1,"ratio":1.7778,"sources":["02-2"]},
 {"id":"16","title":"Dreamina 8597","seconds":15.1,"ratio":1.7778,"sources":["02-2"]},
 {"id":"04","title":"A0x","seconds":4.1,"ratio":1.0,"sources":["A0"]},
 {"id":"07","title":"Interview-3x","seconds":15.1,"ratio":1.7778,"sources":["Interview-3"]},
 {"id":"05","title":"Ax","seconds":15.1,"ratio":1.7778,"sources":["Z2"]},
 {"id":"03","title":"02x","seconds":10.08,"ratio":1.7778,"sources":["ZZ"]},
 {"id":"15","title":"Dreamina 6825","seconds":15.1,"ratio":1.7778,"sources":["ZZ"]},
 {"id":"17","title":"Dreamina 9363","seconds":10.08,"ratio":1.7778,"sources":["ZZ"]},
 {"id":"19","title":"z1","seconds":15.1,"ratio":1.7778,"sources":["ZZ"]},
 {"id":"20","title":"z2","seconds":10.08,"ratio":1.7778,"sources":["ZZ"]}
];
const outtakes=$('outtakes'), takeGrid=$('takeGrid'), moreTakes=$('moreTakes');
const takeDialog=$('takeDialog'), takePlayer=$('takePlayer');
let relatedTakes=[], expanded=false;
function playTake(take){
 video.pause();voice.pause();
 $('takeName').textContent=take.title+'.mp4';
 $('takeError').hidden=true;
 takePlayer.style.aspectRatio=String(take.ratio);
 takePlayer.poster='outtakes/'+take.id+'.webp';
 takeDialog.showModal();
 takePlayer.src='outtakes/'+take.id+'.mp4';
 takePlayer.play().catch(e=>{
  if(takeDialog.open&&e.name!=='AbortError'&&e.name!=='NotAllowedError')$('takeError').hidden=false;
 });
}
takePlayer.onerror=()=>{if(takeDialog.open)$('takeError').hidden=false};
takeDialog.addEventListener('close',()=>{
 takePlayer.pause();
 takePlayer.removeAttribute('src');
 takePlayer.removeAttribute('poster');
 takePlayer.load();
});
function renderTakes(){
 if(!relatedTakes.length)return;
 const columns=parseInt(getComputedStyle(takeGrid).getPropertyValue('--columns'),10)||3;
 const count=relatedTakes.length;
 moreTakes.hidden=count<=columns;
 if(moreTakes.hidden)expanded=false;
 const limit=expanded?count:Math.min(count,columns);
 while(takeGrid.childElementCount>limit)takeGrid.lastElementChild.remove();
 for(const take of relatedTakes.slice(takeGrid.childElementCount,limit)){
  const b=document.createElement('button');
  b.type='button';b.className='take';
  const length=clock(take.seconds);
  b.title=take.title+'.mp4 · '+length;
  b.setAttribute('aria-label','播放未使用片段 '+b.title);
  b.setAttribute('aria-haspopup','dialog');
  const img=new Image(256,144);
  img.alt='';img.decoding='async';img.loading='lazy';img.fetchPriority='low';
  img.src='outtakes/'+take.id+'.webp';
  const time=document.createElement('span');time.textContent=length;
  b.append(img,time);
  b.onclick=()=>playTake(take);
  takeGrid.append(b);
 }
 moreTakes.setAttribute('aria-expanded',String(expanded));
 $('takesText').textContent=expanded?'收合':'全部 '+count+' 支';
}
function selectTakes(name){
 expanded=false;
 relatedTakes=takes.filter(take=>take.sources.includes(name));
 takeGrid.replaceChildren();
 outtakes.hidden=relatedTakes.length===0;
 moreTakes.hidden=true;
 moreTakes.setAttribute('aria-expanded','false');
 $('takesText').textContent='';
 renderTakes();
}
moreTakes.onclick=()=>{expanded=!expanded;renderTakes()};
if('ResizeObserver' in window)new ResizeObserver(()=>renderTakes()).observe(takeGrid);
// Let mobile operating systems handle the direct YouTube link as a native app link.
const filmLink=$('filmLink');
const mobileOS=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||
 navigator.userAgentData?.platform==='Android'||
 (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
if(mobileOS)filmLink.removeAttribute('target');
filmLink.addEventListener('click',()=>{video.pause();voice.pause()});
for(const d of [light,takeDialog])d.addEventListener('click',e=>{
 if(e.target!==d)return;
 const v=d.getBoundingClientRect();
 if(e.clientX<v.left||e.clientX>v.right||e.clientY<v.top||e.clientY>v.bottom)d.close();
});
document.addEventListener('keydown',e=>{
 if(takeDialog.open||e.altKey||e.ctrlKey||e.metaKey||e.target===video||e.target===voice)return;
 const offset=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;
 if(light.open){if(offset){e.preventDefault();showImage(ref+offset)}return}
 const inRail=track.contains(e.target);
 if(e.target===filmLink){
  if(e.key==='ArrowUp'||e.key==='ArrowLeft'){e.preventDefault();select(cuts.length-1);buttons[cuts.length-1].focus({preventScroll:true})}
  return;
 }
 let direction=offset;
 if(inRail&&!offset)direction=e.key==='ArrowUp'?-1:e.key==='ArrowDown'?1:0;
 if(direction){
  if(inRail&&direction===1&&e.target===buttons[cuts.length-1]){e.preventDefault();filmLink.focus();return}
  e.preventDefault();select(current+direction);
  if(inRail)buttons[current].focus({preventScroll:true});
 }
});
window.addEventListener('hashchange',()=>{if(current!==hashIndex())select(hashIndex(),false)});
window.addEventListener('resize',()=>reveal());
create();select(hashIndex(),false);
})();
