const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s)), htm=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const n2=n=>String(n).padStart(2,'0'),range=n=>Array.from({length:n},(_,i)=>i),uniq=a=>Array.from(new Set(a)),clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const iso=d=>`${d.getFullYear()}-${n2(d.getMonth()+1)}-${n2(d.getDate())}`,asDate=d=>new Date(d+"T12:00:00"),addDay=(d,n)=>{let t=asDate(d);t.setDate(t.getDate()+n);return iso(t)},diff=(a,b)=>Math.round((asDate(a)-asDate(b))/86400000),md=d=>`${+d.slice(5,7)}/${+d.slice(8)}`,dow=d=>"日一二三四五六"[asDate(d).getDay()];
let today=iso(new Date())
const storeKey="higashikawa-studies-v1", app=$("#app"), modal=$("#modal")
let db={start:'2026-12-17',term:10,progress:{},errors:{},history:[],boxes:{},notes:{},rate:.85,calendar:{},seen:false},failed=false
// Do not overwrite an unreadable backup, even if the user keeps studying.
let invalidStored=false
function loadProgress(){
 try{
  const raw=localStorage.getItem(storeKey)
  if(raw){
   invalidStored=true
   db=validateProgress(JSON.parse(raw))
   invalidStored=false
  }else{
   localStorage.setItem(storeKey+':check','1')
   localStorage.removeItem(storeKey+':check')
  }
  failed=false
 }catch(e){failed=true}
}
function save(){
 try{
  if(invalidStored)throw Error('Unreadable saved progress')
  localStorage.setItem(storeKey,JSON.stringify(db));failed=false
 }catch(e){failed=true;msg('這次進度無法儲存。請到設定匯出備份。')}
}
const maxDay=()=>Math.max(1,diff(`2028-${n2(db.term)}-01`,db.start)),dateFor=d=>addDay(db.start,d-1),dayNow=()=>clamp(diff(today,db.start)+1,1,maxDay()),weekOf=d=>Math.ceil(d/7)
const status=d=>db.progress[d]||{},steps=d=>['read','write','quiz'].filter(k=>status(d)[k]).length,done=d=>steps(d)===3
let day=dayNow(),week=weekOf(day),page='home',script='h',board=null,flash=0,studyChar=0,modeK='h',guideOn=true,section="school",quiz=null,viewId=0,picked=0,logTab="due",nonce=0,lastPage='home'
let timer, audio=null,speakingToken=0,tts=null
function msg(t){const s=$("#toast");(modal.open?modal:document.body).append(s);s.textContent=t;s.classList.add("show");clearTimeout(timer);timer=setTimeout(()=>s.classList.remove("show"),3700)}
const mark=(d,k,v=true)=>{db.progress[d]={...status(d),[k]:v};studySync.progress(d,k);save()}
const icon=(k,size=20)=>`<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconset[k]||''}</svg>`
const ext=(href,t)=>`<a class="out" target="_blank" rel="noopener noreferrer" href="${htm(href)}">${htm(t)} ${icon('ArrowUpRight',15)}</a>`
const btn=(t,act,cl='btn',ic='',after='',extra='')=>`<button class="${cl}" onclick="${htm(act)}" ${extra}>${ic?icon(ic,cl.includes('small')?16:19):''}${t}${after?icon(after,18):''}</button>`
const ib=(ic,t,act,cl='ib')=>btn('',act,cl,ic,'',`title="${htm(t)}" aria-label="${htm(t)}"`)
const call=(f,...args)=>`${f}(${args.map(a=>JSON.stringify(a)).join(',')})`
const wrap=(title,inside,sub='')=>`<div class="pageHead"><div><h1>${title}</h1>${sub?`<p>${sub}</p>`:''}</div></div>${inside}`
const panel=(title,content,ic='',right='',cl='')=>`<section class="panel ${cl}">${title?`<div class="row split paneltitle"><h2>${ic?icon(ic,22):''}${title}</h2>${right}</div>`:''}${content}</section>`
const tags=(arr,sel,fn)=>`<div class="seg">${arr.map(([id,label])=>btn(label,call(fn,id),id===sel?'on':'')).join('')}</div>`
const progress=(n,total)=>`<div class="bar" role="progressbar" aria-label="完成進度" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${n}"><i style="width:${100*n/total}%"></i></div>`
const jump=(d,where='home')=>{const prev=day;day=clamp(+d,1,maxDay());script='h';goto(where);if(page!==where)day=prev;else rememberDay(day)}
const todayGo=()=>jump(dayNow())
function halt(){speakingToken++;if(audio){audio.pause();audio=null}window.speechSynthesis?.cancel();$$('.speaking').forEach(el=>el.classList.remove('speaking'))}
function speak(s,el,after,privateText=false){
 halt();let token=speakingToken
 const finish=()=>{if(token!==speakingToken)return;el?.classList.remove('speaking');if(after)setTimeout(()=>{if(token===speakingToken)after()},400)}
 const fail=()=>{if(token!==speakingToken)return;msg('無法播放。請啟用日語語音或開啟本課原音。');el?.classList.remove('speaking')}
 el?.classList.add('speaking')
 let key=hira(s)
 if(!privateText&&Object.hasOwn(clips,key)){
  audio=new Audio("data:audio/mpeg;base64,"+clips[key])
  audio.playbackRate=db.rate/.85;audio.onended=finish
  audio.play().catch(()=>{if(token===speakingToken)synth()})
 }else synth()
 function synth(){
  if(!window.speechSynthesis)return fail()
  const japanese=speechSynthesis.getVoices().filter(v=>/^ja(-|_)/i.test(v.lang))
  const local=japanese.find(v=>v.localService===true)
  if(privateText&&!local){
   el?.classList.remove('speaking')
   msg('朗讀私人筆記需要本機日語語音，請先在裝置上下載。')
   return
  }
  const single={'を':'オ','は':'ハ','へ':'ヘ','ん':'ン','ぢ':'ジ','づ':'ズ'}
  const reading=Object.hasOwn(single,key)?single[key]:s.replaceAll("東川","ひがしかわ")
  tts=new SpeechSynthesisUtterance(reading)
  tts.lang='ja-JP';tts.rate=db.rate;let v=local||japanese[0];if(v)tts.voice=v
  tts.onend=finish;tts.onerror=fail;speechSynthesis.speak(tts)
 }
}
function voice(s,t='',cl='ib'){return btn(t,`speak(${JSON.stringify(s)},this)`,cl,'Volume2','',`aria-label="播放日文發音"`)}
function speakList(list,i=0){if(i>=list.length){halt();return}let els=$$(".soundTile");speak(list[i],els[i],()=>speakList(list,i+1))}
const readVoice=p=>p[2].replace(/こんにちは/g,'こんにちわ').replace(/こんばんは/g,'こんばんわ')
const mix=a=>{let b=[...a];for(let i=b.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[b[i],b[j]]=[b[j],b[i]]}return b}
const cycle=(a,i,n)=>range(Math.min(a.length,n)).map(j=>a[(i+j)%a.length])
const focuses=['認識新詞','聽音辨義','句型拆解','情境跟讀','短文與對話','聽寫練習','整課驗收']
const actions=['先看本課目標和例句，認讀新詞，再用每個詞各說一次。','不看中文，先聽一遍。第二遍邊念邊比對假名，圈出沒聽清楚的音。','讀句型筆記，找出關鍵助詞或句尾，換一個本課名詞再造句。','開啟課本音檔，挑第一段會話，先聽大意，再逐句暫停跟讀三遍。','讀課文或下方短文，圈出人物、地點、時間。用自己的話說明情境。','先聽再寫出指定讀音，檢查長音、小字與濁點，再回去聽完整對話。','蓋住中文回想今天的字詞。翻開教材末尾的自我評量，試著不看例句完成課程目標。']
const n5Topics=['漢字讀音與寫法','詞彙與上下文','助詞與句型','短文理解','找出關鍵資訊','聽解與即時回應','限時綜合複習']
const drills=['打開官方 N5 練習，做文字題兩題。遮住假名，從讀音反查漢字。','從選項找語意相符的字，逐一說明其他選項在句中為何不合適。','做一題官方文法選擇或排列題，把助詞與它搭配的動詞一起念。','計時四分鐘閱讀短文，先看問句，找時間或否定詞，再作答。','選官方讀解中的告示或表格。先圈日期、費用、地點，再核對限制條件。','播放官方聽解範例，第一遍不暫停。選完答案再看逐字稿，找出漏聽的關鍵詞。','做五分鐘官方練習，重看本週錯題，聽一次對話後用中文說出結果。']
const links={jlpt:'https://www.jlpt.tw/',info:'https://www.jlpt.tw/WebFile/FAQ01.pdf',jf:'https://web.archive.org/web/20260906160904/https://www.jlpt.jp/tw/samples/sample09.html',book:'https://web.archive.org/web/20261006140147/https://www.jlpt.jp/tw/samples/sampleindex.html',snark:'https://snark.com.tw/Snark/study/school',old:'https://snark.com.tw/Snark/archives/107865',jtest:'https://www.j-test.org.tw/exam',jdate:'https://www.j-test.org.tw/news/detail/58',tw:'https://sites.google.com/view/irodorihongkong/home',memo:'https://colanekojp.com.tw/blog_detail/22',wunan:'https://www.wunan.com.tw/www2/download/KA05_1%E7%89%881%E5%88%B7_%E8%A9%A6%E9%96%B1_102.4.12.PDF',grade:'https://www.jlpt.jp/tw/faq/',time:'https://www.jlpt.tw/k8m4x9v2q7/files/schedule.pdf',month:'https://www.jlpt.tw/WebFile/ForeignerRegNotice.pdf'}
function lesson(d=day){
 if(d<=15){
  let i=d-1,r=kanaRows[i],details=rows[i],intro=i<10, chars=uniq(r.flatMap(p=>[...p.h,...p.k])).filter(KanaPad.supports)
  let title=intro?(i===9?'わ行與撥音':`${r[0].h}行・${i===0?'五個母音':'平假名與片假名'}`):details[2]
  let sub=i===0?'聽讀 あ、い、う、え、お，練寫第一組假名。':intro?`聽熟 ${r.map(x=>x.h).join('、')}，練習平假名與片假名的寫法。`:details[3].split('。')[0]+'。'
  if(i===13)chars=uniq(r.flatMap(p=>[...p.h])).filter(KanaPad.supports); if(i===14)chars=[...'ぬめねれわシツソン']
  return {kana:true,r,chars,tip:details[3],title,sub,short:i===0?'あ行・五個母音':i>0&&i<9?details[2]+'・'+r.map(p=>p.h).join(''):details[2],stage:'五十音入門',focus:'聽音與跟讀',url:KP,audio:KIT}
 }
 const sprint=d>=142&&d<=200,study=d<=141||d>=201&&d<=452
 let j=d-(sprint?142:d<=141?16:study?201:453),step=j%7,index=study?Math.floor(j/7)+(d<=141?0:18):sprint?j%18:(j*7+Math.floor(j/54))%54
 let L=IRODORI[index],stage=sprint?'N5 考前練習':study?`いろどり ${L.level}`:'東川行前會話'
 const full=[...L.pairs,...(EXTRA[index]||[])],part=sprint?Math.floor(j/18):Math.floor(j/54)
 let pairs=study?(index<18?cycle(full,step*Math.ceil(full.length/7),Math.max(5,Math.ceil(full.length/7))):cycle(full,(step*3)%8,5)):cycle(full,part*5+step,6)
 let ip=interviews[(sprint||study?index:Math.floor(j/3))%18]
 let focus=sprint?n5Topics[step]:study?focuses[step]:ip[0]
 let action=sprint?drills[step]:study?actions[step]:`${ip[2]} ${actions[step]}`
 let chars=uniq(pairs.flatMap(p=>[...(p[0].match(/^[ァ-ヶー]+$/)?p[0]:p[2])]).filter(c=>KanaPad.supports(c)&&!/[っッゃゅょャュョー]/.test(c)))
 let write=cycle(chars,(step*2)%chars.length,5)
 return {...L,full,pairs,chars:write,index,step,stage,sprint,study,action,focus,ip,short:`${L.level} ${n2(L.no)}・${focus}`,sub:L.goal+'。',tip:L.tip,title:L.title,passage:index<18?passages[index]:null}
}
function sources(l){
 return `<div class="sources">${icon('BookMarked',16)} ${ext(l.url,l.kana?'《いろどり》假名表':`${l.level} 第 ${l.no} 課 PDF`)} ${l.kana?ext(IRODORI[0].audio,'平假名原音 01-30 起')+' '+ext(IRODORI[1].audio,'片假名原音 02-24 起'):ext(l.audio,'課本原音')}${l.kana?' '+ext(links.memo,'圖像諧音法')+' '+ext(links.wunan,'台語聯想法'):' '+ext(links.tw,'繁中課本')}${l.sprint?' '+ext(links.book,'N5 官方練習集'):''}</div>`
}
