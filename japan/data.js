const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s)), htm=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const n2=n=>String(n).padStart(2,'0'),range=n=>Array.from({length:n},(_,i)=>i),uniq=a=>Array.from(new Set(a)),clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const iso=d=>`${d.getFullYear()}-${n2(d.getMonth()+1)}-${n2(d.getDate())}`,asDate=d=>new Date(d+"T12:00:00"),addDay=(d,n)=>{let t=asDate(d);t.setDate(t.getDate()+n);return iso(t)},diff=(a,b)=>Math.round((asDate(a)-asDate(b))/86400000),md=d=>`${+d.slice(5,7)}/${+d.slice(8)}`,dow=d=>"日一二三四五六"[asDate(d).getDay()];
let today=iso(new Date())
const storeKey="higashikawa-studies-v1", app=$("#app"), modal=$("#modal")
// iPadOS can request desktop sites with a Mac user agent.
const defaultPenOnly=/iPad/.test(navigator.userAgent)||(/Mac/.test(navigator.platform||navigator.userAgent)&&navigator.maxTouchPoints>1)
const defaultStart='2027-01-01'
let db={penOnly:defaultPenOnly,curriculum:2,introDays:111,calendarBase:defaultStart,start:defaultStart,term:10,progress:{},errors:{},history:[],boxes:{},notes:{},rate:1,calendar:{},seen:false},failed=false
// Migrate only the old default. An explicit selection of the same date on
// the new calendar carries calendarBase and survives reloading or syncing.
function upgradeCalendar(o){
 if(o?.start!=='2026-12-17'||o.calendarBase)return o
 const sync=studySync.metadata(o.sync)
 // Open the new calendar on its current day, without resetting any lessons.
 delete sync.last
 delete sync.at.last
 return {...o,start:defaultStart,calendarBase:defaultStart,sync}
}
// Do not overwrite an unreadable backup, even if the user keeps studying.
let invalidStored=false
function loadProgress(){
 try{
  const raw=localStorage.getItem(storeKey)
  if(raw){
   invalidStored=true
   const stored=JSON.parse(raw),migrated=upgradeCalendar(stored)
   db=validateProgress(migrated)
   invalidStored=false
   if(migrated!==stored)localStorage.setItem(storeKey,JSON.stringify(migrated))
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
  localStorage.setItem(storeKey,studySync.beforeSave());failed=false
 }catch(e){failed=true;msg('這次進度無法儲存。請到設定匯出備份。')}
}
const maxDay=()=>Math.max(1,diff(`2028-${n2(db.term)}-01`,db.start)),dateFor=d=>addDay(db.start,d-1),dayNow=()=>clamp(diff(today,db.start)+1,1,maxDay()),weekOf=d=>Math.ceil(d/7)
// Kana units live outside every supported calendar (at most 1004 study days).
const isKanaDay=d=>d>=1051&&d<=1065
const kanaUnit=d=>d-1050
const unitName=d=>isKanaDay(d)?'五十音 · 第 '+kanaUnit(d)+' 組':'第 '+d+' 天'
const unitTag=d=>isKanaDay(d)?unitName(d):'DAY '+n2(d)
const status=d=>db.progress[d]||{}
const taskCount=d=>isKanaDay(d)||status(d).priorComplete&&!status(d).kanaFill?3:4
const steps=d=>['read','write'].filter(k=>status(d)[k]).length+Number(exams.complete(d))+Number(!isKanaDay(d)&&!!status(d).kanaFill)
const done=d=>steps(d)===taskCount(d)
let day=dayNow(),week=weekOf(day),page='home',script='h',board=null,flash=0,studyChar=0,modeK='h',guideOn=true,section="school",quiz=null,viewId=0,picked=0,logTab="due",nonce=0,lastPage='home'
let lastKana=null
let timer, audio=null,speakingToken=0,tts=null
function msg(t){const s=$("#toast");(modal.open?modal:document.body).append(s);s.textContent=t;s.classList.add("show");clearTimeout(timer);timer=setTimeout(()=>s.classList.remove("show"),3700)}
const mark=(d,k,v=true)=>{
 const completed=done(d)
 db.progress[d]={...status(d),[k]:v}
 studySync.progress(d,k);save()
 if(k==='read'||k==='write')japanNotes.unlock(d,completed)
}
const icon=(k,size=20)=>`<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconset[k]||''}</svg>`
const ext=(href,t)=>`<a class="out" target="_blank" rel="noopener noreferrer" href="${htm(href)}">${htm(t)} ${icon('ArrowUpRight',15)}</a>`
const btn=(t,act,cl='btn',ic='',after='',extra='')=>`<button class="${cl}" onclick="${htm(act)}" ${extra}>${ic?icon(ic,cl.includes('small')?16:19):''}${t}${after?icon(after,18):''}</button>`
const ib=(ic,t,act,cl='ib')=>btn('',act,cl,ic,'',`title="${htm(t)}" aria-label="${htm(t)}"`)
const call=(f,...args)=>`${f}(${args.map(a=>JSON.stringify(a)).join(',')})`
const wrap=(title,inside,sub='')=>`<div class="pageHead"><div><h1>${title}</h1>${sub?`<p>${sub}</p>`:''}</div></div>${inside}`
const panel=(title,content,ic='',right='',cl='')=>`<section class="panel ${cl}">${title?`<div class="row split paneltitle"><h2>${ic?icon(ic,22):''}${title}</h2>${right}</div>`:''}${content}</section>`
const tags=(arr,sel,fn)=>`<div class="seg">${arr.map(([id,label])=>btn(label,call(fn,id),id===sel?'on':'')).join('')}</div>`
const progress=(n,total)=>`<div class="bar" role="progressbar" aria-label="完成進度" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${n}"><i style="width:${100*n/total}%"></i></div>`
const jump=(d,where='home')=>{if(isKanaDay(+d))return openKanaUnit(+d,where==='home'?'kana':where);const prev=day;day=clamp(+d,1,maxDay());script='h';goto(where);if(page!==where)day=prev;else rememberDay(day)}
const todayGo=()=>jump(dayNow())
function voice(s,t='',cl='ib'){return btn(t,`speak(${JSON.stringify(s)},this)`,cl,'Volume2','',`aria-label="播放日文發音"`)}
const mix=a=>{let b=[...a];for(let i=b.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[b[i],b[j]]=[b[j],b[i]]}return b}
const cycle=(a,i,n)=>range(Math.min(a.length,n)).map(j=>a[(i+j)%a.length])
const focuses=['認識新詞','聽音辨義','句型拆解','情境跟讀','短文與對話','聽寫練習','整課驗收']
const actions=['先看本課目標和例句，認讀新詞，再用每個詞各說一次。','不看中文，先聽一遍。第二遍邊念邊比對假名，圈出沒聽清楚的音。','讀句型筆記，找出關鍵助詞或句尾，換一個本課名詞再造句。','開啟課本音檔，挑第一段會話，先聽大意，再逐句暫停跟讀三遍。','讀課文或下方短文，圈出人物、地點、時間。用自己的話說明情境。','先聽再寫出指定讀音，檢查長音、小字與濁點，再回去聽完整對話。','蓋住中文回想今天的字詞。翻開教材末尾的自我評量，試著不看例句完成課程目標。']
const n5Topics=['漢字讀音與寫法','詞彙與上下文','助詞與句型','短文理解','找出關鍵資訊','聽解與即時回應','限時綜合複習']
const drills=['打開官方 N5 練習，做文字題兩題。遮住假名，從讀音反查漢字。','從選項找語意相符的字，逐一說明其他選項在句中為何不合適。','做一題官方文法選擇或排列題，把助詞與它搭配的動詞一起念。','計時四分鐘閱讀短文，先看問句，找時間或否定詞，再作答。','選官方讀解中的告示或表格。先圈日期、費用、地點，再核對限制條件。','播放官方聽解範例，第一遍不暫停。選完答案再看逐字稿，找出漏聽的關鍵詞。','做五分鐘官方練習，重看本週錯題，聽一次對話後用中文說出結果。']
const links={jlpt:'https://www.jlpt.tw/',info:'https://www.jlpt.tw/WebFile/FAQ01.pdf',jf:'https://web.archive.org/web/20260906160904/https://www.jlpt.jp/tw/samples/sample09.html',book:'https://web.archive.org/web/20261006140147/https://www.jlpt.jp/tw/samples/sampleindex.html',snark:'https://snark.com.tw/Snark/study/school',old:'https://snark.com.tw/Snark/archives/107865',jtest:'https://www.j-test.org.tw/exam',jdate:'https://www.j-test.org.tw/news/detail/58',tw:'https://sites.google.com/view/irodorihongkong/home',memo:'https://colanekojp.com.tw/blog_detail/22',wunan:'https://www.wunan.com.tw/www2/download/KA05_1%E7%89%881%E5%88%B7_%E8%A9%A6%E9%96%B1_102.4.12.PDF',grade:'https://www.jlpt.jp/tw/faq/',time:'https://www.jlpt.tw/k8m4x9v2q7/files/schedule.pdf',month:'https://www.jlpt.tw/WebFile/ForeignerRegNotice.pdf'}
function openKanaUnit(d,dest='lesson'){
 if(!isKanaDay(d))return
 if(quiz&&page==='quiz'){
  if(!confirm('這份測驗還沒交卷。確定要離開並放棄這次作答嗎？'))return
  quiz=null
 }
 day=d;script='h'
 if(dest==='quiz')begin()
 else goto(dest)
}
function lesson(d=day){
 if(isKanaDay(d)){
  let i=kanaUnit(d)-1,r=kanaRows[i],details=rows[i],intro=i<10, chars=uniq(r.flatMap(p=>[...p.h,...p.k])).filter(KanaPad.supports)
  let title=intro?(i===9?'わ行與撥音':`${r[0].h}行・${i===0?'五個母音':'平假名與片假名'}`):details[2]
  let sub=i===0?'聽讀 あ、い、う、え、お，練寫第一組假名。':intro?`聽熟 ${r.map(x=>x.h).join('、')}，練習平假名與片假名的寫法。`:details[3].split('。')[0]+'。'
  if(i===13)chars=uniq(r.flatMap(p=>[...p.h])).filter(KanaPad.supports); if(i===14)chars=[...'ぬめねれわシツソン']
  return {kana:true,r,chars,tip:details[3],title,sub,short:i===0?'あ行・五個母音':i>0&&i<9?details[2]+'・'+r.map(p=>p.h).join(''):details[2],stage:'五十音入門',focus:'聽音與跟讀',url:KP,audio:KIT}
 }
 const unit=studyPlan.placement(d)
 const {sprint,study,step,index,part,activities}=unit
 const intro=study&&index===0?starterLesson(step):null
 const reviewStage=sprint&&dateFor(d)>'2027-07-04'?'N5 考後複習':'N5 考前練習'
 let L=IRODORI[index],stage=sprint?reviewStage:study?`いろどり ${L.level}`:'東川行前會話'
 const full=[...L.pairs,...(EXTRA[index]||[])]
 const compact=study&&unit.length===6?studyPlan.compact(unit,full):null
 const stride=Math.ceil(full.length/7)
 const pairs=intro?.pairs||compact?.pairs||(study?(index<18?cycle(full,step*stride,Math.max(5,stride)):cycle(full,(step*3)%8,5)):cycle(full,part*5+step,6))
 let ip=interviews[(sprint||study?index:Math.floor((d-studyPlan.travel)/3))%18]
 let focus=sprint?n5Topics[step]:study?activities.map(i=>focuses[i]).join("與"):ip[0]
 let action=sprint?drills[step]:study?activities.map(i=>actions[i]).join(""):`${ip[2]} ${actions[step]}`
 if(intro){focus=intro.focus;action=intro.action;L={...L,...intro}}
 const write=compact?.chars||studyPlan.handwriting(pairs,step)
 return {...L,...unit,full,pairs,chars:write,stage,action,focus,ip,short:`${L.level} ${n2(L.no)}・${focus}`,sub:L.goal+'。',tip:L.tip,title:L.title,passage:index<18&&!intro?passages[index]:null}
}
function sources(l){
 return `<div class="sources">${icon('BookMarked',16)} ${ext(l.url,l.kana?'《いろどり》假名表':`${l.level} 第 ${l.no} 課 PDF`)} ${l.kana?ext(IRODORI[0].audio,'平假名原音 01-30 起')+' '+ext(IRODORI[1].audio,'片假名原音 02-24 起'):ext(l.audio,'課本原音')}${l.kana?' '+ext(links.memo,'圖像諧音法')+' '+ext(links.wunan,'台語聯想法'):' '+ext(links.tw,'繁中課本')}${l.sprint?' '+ext(links.book,'N5 官方練習集'):''}</div>`
}
