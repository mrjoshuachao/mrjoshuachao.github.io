'use strict';
(()=>{
const {cuts,clips}=ARCHIVE;
const $=id=>document.getElementById(id);
const pad=n=>String(n).padStart(2,'0');
const tc=frames=>[Math.floor(frames/1800),Math.floor(frames/30)%60,frames%30].map(pad).join(':');
const clock=seconds=>Math.floor(seconds/60)+':'+pad(Math.round(seconds%60));
const cutTitle=(n,c)=>n===56?'RNN 新聞片尾':n===8?'RNN 新聞轉場':c.title;
const icon=name=>'<svg aria-hidden="true"><use href="#'+name+'"/></svg>';
const flat=c=>c.tokens.map(t=>t[1]).join('');
const buttons=[];
const ratios={"03.webp":1.778,"02.webp":1.778,"08.webp":1.778,"01.webp":1.778,"09.webp":1.778,"10.webp":1.778,"11.webp":1.778,"12.webp":0.665,"13.webp":0.665,"14.webp":0.665,"15.webp":1.778,"16.webp":1.778,"17.webp":1.25,"18.webp":0.8,"20.webp":0.667,"19.webp":0.8,"22.webp":1.778,"23.webp":1.778,"30.webp":1.778,"31.webp":1.25,"32.webp":1.25,"33.webp":0.667,"34.webp":1.778,"35.webp":1.25,"36.webp":1.25,"37.webp":0.667,"38.webp":1.373,"39.webp":1.778,"40.webp":1.78,"41.webp":1.778,"42.webp":1.778,"43.webp":1.778,"44.webp":1.778,"45.webp":1.784,"46.webp":1.778,"47.webp":0.789,"48.webp":0.667,"49.webp":0.667,"50.webp":1.789,"51.webp":1.776,"52.webp":1.778};
const video=$('player'),main=$('main'),rail=$('rail'),track=$('track'),light=$('light');
let current=-1,clip,ref=0,attempt=0,resetCopy;
const hashIndex=()=>{const m=/^#shot-(\d{1,2})$/.exec(location.hash);return m&&+m[1]>=1&&+m[1]<=cuts.length?Number(m[1])-1:0};
function reveal(force=false){
 const b=buttons[current];if(!b)return;
 const horizontal=track.offsetWidth>track.offsetHeight;
 const bounds=b.getBoundingClientRect(), view=rail.getBoundingClientRect();
 if(horizontal){
  if(force||bounds.left<view.left+1||bounds.right>view.right-1)rail.scrollLeft+=(bounds.left+bounds.right-view.left-view.right)/2;
 }else if(force||bounds.top<view.top+2||bounds.bottom>view.bottom-2)rail.scrollTop+=(bounds.top+bounds.bottom-view.top-view.bottom)/2;
}
function showImage(i){
 const len=clip.refs.length;
 ref=(i+len)%len;
 const [tag,path,name]=clip.refs[ref];
 $('big').src='stills/'+path;
 $('big').alt=cutTitle(current,clip)+'，參考原圖 '+tag;
 $('bigName').textContent=(tag===name.split('.')[0]?name:tag+' · '+name);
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
 }else if(n<3){row(0,n);height=9/(16*n)}
 else{
  const sum=arr=>arr.reduce((a,b)=>a+b,0);
  const half=sum(aspect)/2;let split=1;
  for(let i=2;i<n;i++)if(Math.abs(sum(aspect.slice(0,i))-half)<Math.abs(sum(aspect.slice(0,split))-half))split=i;
  row(0,split);row(split,n);
  height=1/sum(aspect.slice(0,split))+1/sum(aspect.slice(split));
 }
 document.querySelector('article').style.setProperty('--ratio',(height+9/16).toFixed(4));
}
function prompt(){
 const area=$('prompt');
 area.replaceChildren(); $('spec').replaceChildren();
 for(const param of clip.params){
  const span=document.createElement('span');span.textContent=param;$('spec').append(span);
 }
 const still=!clip.tokens.length;
 $('promptTitle').textContent=still?'剪輯說明':'生成提示詞';
 $('copy').hidden=still;
 if(still){
  area.textContent='科展海報是靜態原圖，剪輯時以交叉淡化切入，再切回主播畫面。這一段沒有使用影片生成提示詞。';
  return;
 }
 for(const [type,t] of clip.tokens){
  if(type==='text'){area.append(document.createTextNode(t));continue}
  const img=type==='img';
  const tag=document.createElement(img?'button':'span');
  tag.className=img?'chip':'chip audio';
  tag.innerHTML=icon(img?'picture':'sound');tag.append(document.createTextNode(t));
  if(img){
   const i=clip.refs.findIndex(x=>x[0]===t);
   tag.title='查看原圖 '+clip.refs[i][2];
   tag.setAttribute('aria-label','查看參考圖 '+t);tag.setAttribute('aria-haspopup','dialog');
   connect(tag,i);
  }else{tag.title='參考音檔 '+t}
  area.append(tag);
 }
}
function stop(){
 ++attempt;
 video.pause();video.removeAttribute('src');video.load();video.hidden=true;
 $('play').hidden=false;$('failure').hidden=true;
}
async function playback(){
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
function select(i,save=true){
 if(i<0||i>=cuts.length)return;
 stop();restoreCopy();
 if(current!==-1)buttons[current].removeAttribute('aria-current');
 if(current>=0)buttons[current].tabIndex=-1;buttons[i].tabIndex=0;
 current=i;
 const [name,a,b]=cuts[i];clip=clips[name];
 document.title=pad(i+1)+' '+cutTitle(i,clip)+' — RNN 002 Annual Science Fair';
 buttons[i].setAttribute('aria-current','true');
 $('filename').textContent=clip.tokens.length?name+'.mp4':'3.png';
 $('platform').textContent=clip.platform;
 $('videoLabel').textContent=clip.tokens.length?'生成影片':'成片節錄';
 $('duration').textContent=clock(clip.seconds);
 $('duration').title=Number(clip.seconds.toFixed(2))+' 秒';
 $('poster').src='posters/'+clip.id+'.webp';
 video.poster=$('poster').src;
 video.setAttribute('aria-label',cutTitle(i,clip)+'影片');
 prompt();gallery();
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
  const label=name+'　'+info.platform+'　'+tc(a)+' – '+tc(b);
  const btn=document.createElement('button');
  btn.className='cut'+(sound?' sound':'');btn.style.setProperty('--frames',b-a);
  btn.tabIndex=-1;btn.title=label;btn.setAttribute('aria-label','第 '+(i+1)+' 段　'+label);
  const text=document.createElement('span');text.textContent=name;btn.append(text);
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
for(const d of [light])d.addEventListener('click',e=>{
 if(e.target!==d)return;
 const v=d.getBoundingClientRect();
 if(e.clientX<v.left||e.clientX>v.right||e.clientY<v.top||e.clientY>v.bottom)d.close();
});
document.addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey||e.target===video)return;
 const offset=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;
 if(light.open){if(offset){e.preventDefault();showImage(ref+offset)}return}
 const inRail=track.contains(e.target);
 let direction=offset;
 if(inRail&&!offset)direction=e.key==='ArrowUp'?-1:e.key==='ArrowDown'?1:0;
 if(direction){
  e.preventDefault();select(current+direction);
  if(inRail)buttons[current].focus({preventScroll:true});
 }
});
window.addEventListener('hashchange',()=>{if(current!==hashIndex())select(hashIndex(),false)});
window.addEventListener('resize',()=>reveal());
create();select(hashIndex(),false);
})();
