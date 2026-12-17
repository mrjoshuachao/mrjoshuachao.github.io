// Three independent timed sessions. Only absolute deadlines and local answers
// belong in the draft. A timer tick updates the display, never the time budget.
window.n5Mock=(()=>{
 const parts=[
  {title:'文字・語彙',from:0,to:21,min:20},
  {title:'文法・讀解',from:21,to:43,min:40},
  {title:'聽解',from:43,to:67,min:30}
 ]
 const shape={V1:7,V2:5,V3:6,V4:3,G1:9,G2:4,G3:4,R4:2,R5:2,R6:1,L1:7,L2:6,L3:5,L4:6}
 const sequence=Object.entries(shape).flatMap(([code,n])=>Array(n).fill(code))
 const itemName={V1:'漢字讀音',V2:'文字寫法',V3:'上下文選詞',V4:'近義改寫',G1:'文法形式',G2:'句子排序',G3:'篇章文法',R4:'短文理解',R5:'中篇理解',R6:'資訊檢索',L1:'課題理解',L2:'掌握重點',L3:'看圖選說法',L4:'即時應答'}
 const isMonth=d=>exams.list(d).some(x=>x.key==='monthly')
 const active=()=>page==='quiz'&&!!quiz?.clock
 const display=ms=>{const s=Math.max(0,Math.ceil(ms/1000));return n2(Math.floor(s/60))+':'+n2(s%60)}
 const source='https://www.jlpt.jp/topics/202008171597200631.html'
 const current=()=>parts[quiz.clock.stage]
 const answered=()=>quiz.answers.slice(current().from,current().to).filter(Boolean).length
 const orderNo=q=>q.code[0]==='L'?quiz.i-sequence.indexOf(q.code)+1:quiz.i-current().from+1
 let interval=0,speechToken=0,playing=-1,watchdog
 function valid(q){
  const c=q.clock
  if(!c)return q.questions.length<=30
  if(q.kind!=='monthly'||q.questions.length!==67||!Number.isInteger(c.stage)||!parts[c.stage]||!Array.isArray(c.spent)||!Array.isArray(c.flags)||!Array.isArray(c.played))return false
  const p=parts[c.stage]
  return q.i>=p.from&&q.i<p.to&&Number.isFinite(c.deadline)&&Number.isFinite(c.restUntil)&&
   (c.restUntil===0||c.stage>0)&&q.questions.every((item,i)=>item.code===sequence[i]&&item.options?.length===(i>=56?3:4))
 }
 function prepare(d){
  const seed=crypto.getRandomValues(new Uint32Array(1))[0]
  const questions=[...n5Written(d,seed),...n5Listening(d,seed)].map(q=>({...q,tickets:['monthly']}))
  const p=exams.list(d).find(x=>x.key==='monthly')
  const paper={kind:'monthly',day:d,date:today,i:0,questions,answers:Array(67).fill(null),
   papers:[{key:p.key,from:p.from,to:d}],clock:{stage:0,deadline:0,restUntil:0,flags:[],spent:[],played:[],cue:0}}
  if(!valid(paper)||new Set(questions.map(q=>q.id)).size!==67||questions.some(q=>!validQuestion(q)||new Set(q.options).size!==q.options.length))throw Error('N5 paper shape')
  return paper
 }
 function open(d){
  if(active())return
  if(!isMonth(d)){
   d=isKanaDay(d)||!Number.isInteger(d)?dayNow():d
   while(d<maxDay()&&!isMonth(d))d++
  }
  if(!isMonth(d))return
  const when=dateFor(d)
  const record=db.history.findIndex(r=>r.d===d&&r.kind==='monthly'&&r.total===67)
  lightbox('JLPT N5 模擬月考',`<div class="n5-intro">
   <div class="n5-date"><span>${icon('CalendarDays',18)} ${when.replaceAll('-','/')}</span><b>全卷 67 題 · 90 分鐘</b></div>
   <div class="n5-outline">${parts.map((p,i)=>`<div><i>${n2(i+1)}</i><b>${p.title}</b><span>${p.to-p.from} 題</span><strong>${p.min} 分鐘</strong></div>`).join('')}</div>
   <p>全範圍日文選擇題。前兩節可跳題、標記和檢查。每節獨立計時，到時收卷，未答算錯。休息後由你開始下一節。</p>
   <div class="n5-test">${btn('試聽日語',"speak('これは、日本語の音声テストです。よく聞こえますか。',this)",'outline small','Volume2')}<small>聽解依序播放一次。請開啟聲音，保持螢幕亮著。重整或離開分頁不會暫停計時。</small></div>
   <details><summary>出題與計分依據</summary><p>依 2020 年 12 月起的 N5 題數目安編製，實際題數和錄音長度可能略有差異。聽解模擬固定 30 分鐘。本站自編，參考《いろどり》入門，並非歷屆原題。按答對率分析，無法換算官方尺度分數。手寫、到期錯題及其他短卷另練。</p><div class="sources">${ext(source,'題數調整公告')}${ext('https://jlpt.jp/e/guideline/pdf/n5_e_revised.pdf','N5 題型')}${ext(links.time,'台灣試程')}</div></details>
   ${record>=0?btn('上次的月考分析',`showResult(${record})`,'link','BookMarked','ChevronRight'):''}
   ${btn('開始第一節 · 20 分鐘',`n5Mock.start(${d})`,'btn n5-wide','Clock3','ArrowRight')}</div>`)
 }
 function start(d){
  if(!isMonth(d)||active())return
  if(page==='quiz'&&quiz&&!confirm('要放棄目前作答，開始月考嗎？'))return
  let paper
  try{paper=prepare(d)}catch(e){console.error(e);msg('無法載入完整試卷，請重新整理再開考。');return}
  if(modal.open)closeBox()
  day=d;week=weekOf(day);script='h';quiz=paper
  rememberDay(d)
  beginPart()
 }
 function beginPart(){
  const c=quiz.clock
  if(c.deadline&&!c.restUntil)return
  c.restUntil=0
  c.deadline=Date.now()+current().min*60000
  c.cue=0
  goto('quiz')
 }
 function stop(){
  clearInterval(interval);clearTimeout(watchdog)
  interval=0;speechToken++;playing=-1
 }
 function guard(){
  if(!active()||quiz.clock.restUntil)return false
  if(Date.now()<quiz.clock.deadline)return true
  seal(true)
  return false
 }
 function seal(expired=false){
  if(!active()||quiz.clock.restUntil)return
  const p=current(),c=quiz.clock,blank=p.to-p.from-answered()
  if(!expired&&!confirm(`交出「${p.title}」後不能再改答案。${blank?'尚有 '+blank+' 題未答，將計為答錯。':''}確定交卷嗎？`)){
   tick();return
  }
  const total=p.min*60000
  stop();halt()
  c.spent.push(clamp(Math.ceil((Date.now()-c.deadline+total)/1000),0,total/1000))
  if(c.stage===2){
   // Materialise blanks only now, so earlier pages can never expose a key.
   quiz.answers=quiz.questions.map((_,i)=>quiz.answers[i]||{value:'未作答',correct:false})
   finishPaper()
   return
  }
  c.stage++
  c.restUntil=Date.now()+15*60000
  quiz.i=current().from
  goto('quiz')
 }
 function leave(){
  if(!active())return
  if(!confirm('確定放棄這份月考？已填的答案會清除。要保留答案，請直接關閉分頁，計時仍會繼續。'))return
  stop();halt();quiz=null;deviceStudy.clear();goto('home')
 }
 function move(i){
  if(!guard()||quiz.clock.stage===2||i<current().from||i>=current().to||quiz.i===i)return
  quiz.i=i;goto('quiz')
 }
 function flag(){
  if(!guard())return
  const c=quiz.clock
  c.flags[quiz.i]=!c.flags[quiz.i]
  update();deviceStudy.saveDraft()
 }
 function choose(j){
  if(!guard())return
  const i=quiz.i,q=quiz.questions[i],value=q.options[j]
  if(value==null)return
  quiz.answers[i]={value,correct:q.answer===value}
  deviceStudy.saveDraft()
  update()
 }
 function update(){
  const c=quiz.clock,p=current()
  $$('.n5-pick').forEach((b,j)=>{
   const on=quiz.answers[quiz.i]?.value===quiz.questions[quiz.i].options[j]
   b.classList.toggle('chosen',on);b.setAttribute('aria-pressed',String(on))
  })
  $$('.n5-no').forEach((b,j)=>{
   const n=p.from+j
   b.classList.toggle('noted',!!c.flags[n]);b.classList.toggle('filled',!!quiz.answers[n])
   b.setAttribute('aria-label',`${j+1}，${quiz.answers[n]?'已作答':'未答'}${c.flags[n]?'，已標記':''}`)
  })
  const b=$('#n5Flag')
  if(b){b.setAttribute('aria-pressed',String(!!c.flags[quiz.i]));b.classList.toggle('chosen',!!c.flags[quiz.i]);b.lastChild.textContent=c.flags[quiz.i]?'已標記':'標記'}
  $('#n5Count').textContent=`已答 ${answered()} / ${p.to-p.from}`
 }
 // A section's remaining time is independent of timers throttled in the background.
 function tick(){
  if(!active()){stop();return}
  const c=quiz.clock,now=Date.now()
  if(c.restUntil){
   const rest=$('#n5Rest')
   if(rest)rest.textContent=c.restUntil>now?'建議休息　'+display(c.restUntil-now):'可以開始下一節了'
   return
  }
  if(!guard())return
  const el=$('#n5Clock')
  if(!el)return
  const left=c.deadline-now
  el.textContent=display(left)
  el.parentNode.classList.toggle('urgent',left<=60000)
  if(c.stage!==2||document.hidden)return
  if(!c.cue){
   // Keep the whole track at 30 minutes. Longer dialogues receive more time.
   c.cue=now+slot(quiz.i)
   deviceStudy.saveDraft()
  }
  if(c.cue<=now&&quiz.i<66&&playing<0){
   do{
    quiz.i++
    c.cue+=slot(quiz.i)
   }while(c.cue<=now&&quiz.i<66)
   goto('quiz');return
  }
  const cue=$('#n5Cue')
  if(cue)cue.textContent=quiz.i===66?'最後一題':`下一題　${display(Math.min(c.cue-now,left))}`
 }
 const slot=i=>(i<56?90:i<61?66:50)*1000
 function nextSound(){
  if(!guard()||quiz.clock.stage!==2||playing>=0||quiz.i>=66)return
  quiz.i++;quiz.clock.cue=0;goto('quiz')
 }
 function audioUI(state){
  const controls=$('#n5Audio')
  if(!controls)return
  const last=quiz.i===66
  controls.innerHTML=`<span>${icon('Volume2',17)} ${state==='play'?'播放中':state==='done'?'已播放一次':'聲音未完成'}</span>`+
    (state==='retry'?btn('恢復播放','n5Mock.play()','outline small','Volume2'):state==='done'&&!last?btn('提前進入下一題','n5Mock.nextSound()','outline small','','ChevronRight'):'')
 }
 function play(){
  if(!guard()||quiz.clock.stage!==2||playing>=0)return
  const i=quiz.i,q=quiz.questions[i],c=quiz.clock
  if(c.played[i]){audioUI('done');return}
  if(document.hidden){audioUI('retry');return}
  const token=++speechToken
  playing=i;audioUI('play')
  function end(ok){
   if(token!==speechToken||quiz?.clock!==c||quiz.i!==i||playing!==i)return
   clearTimeout(watchdog);playing=-1
   if(ok){c.played[i]=true;deviceStudy.saveDraft()}
   audioUI(ok?'done':'retry')
  }
  const text=orderNo(q)+'番。'+exams.listen(q)
  const indicator=$('#n5Audio')
  readingVoice.play(text,indicator,()=>end(true),false,false,()=>end(false))
  // Some browsers refuse audio until another user gesture.
  let wait=0
  const check=()=>{
   if(token!==speechToken||playing!==i)return
   if(!indicator.classList.contains('speaking')||++wait>=65){halt();end(false)}
   else watchdog=setTimeout(check,1000)
  }
  watchdog=setTimeout(check,1800)
 }
 function mount(){
  stop()
  if(!active())return
  interval=setInterval(tick,250)
  if(quiz.clock.restUntil){tick();return}
  // Restoration must finish before an expired last section is submitted.
  if(quiz.clock.deadline<=Date.now()){queueMicrotask(tick);return}
  update()
  if(quiz.clock.stage===2){
   const i=quiz.i
   tick()
   if(quiz?.i===i)play()
  }else tick()
 }
 document.addEventListener('visibilitychange',()=>{if(active())tick()})
 window.addEventListener('pageshow',()=>{if(active())tick()})
 function picture(q){
  const table=Array.isArray(q.table)&&q.table.every(Array.isArray)?`<div class="n5-scroll"><table lang="ja">${q.table.map((row,i)=>`<tr>${row.map(v=>i?`<td>${htm(v)}</td>`:`<th>${htm(v)}</th>`).join('')}</tr>`).join('')}</table></div>`:''
  return table+(q.fig?n5Figure(q):'')
 }
 function rest(){
  const c=quiz.clock,prev=parts[c.stage-1],p=current()
  return `<section class="panel n5-rest"><div class="n5-round">${icon('Check',34)}</div>
    <h1>第 ${c.stage} 節已收卷</h1>
    <p>${prev.title}　已答 ${quiz.answers.slice(prev.from,prev.to).filter(Boolean).length} / ${prev.to-prev.from} 題</p>
    <p id="n5Rest" class="n5-rest-time"></p>
    <h2>下一節　${p.title}</h2><p>${p.to-p.from} 題　·　${p.min} 分鐘</p>
    ${c.stage===2?`<p>聽解自動依序播放，每題一次，不能返回。第 3、4 大題依錄音選擇編號。請保持本頁開啟並先確認音量。</p>${btn('試聽日語',"speak('日本語の音声テストです。',this)",'outline small','Volume2')}`:''}
    ${btn(`開始第 ${c.stage+1} 節`,'n5Mock.beginPart()','btn n5-wide','','ArrowRight')}
    <small>休息可略過，不占作答時間。三節結束後一起批改。</small></section>`
 }
 function prompt(q){
  const text=htm(q.prompt)
  return ['V1','V2'].includes(q.code)?text.replace(/「([^」]+)」/,'「<u>$1</u>」'):text
 }
 function view(){
  const {clock:c,questions:qs,i}=quiz,p=current(),q=qs[i],audio=c.stage===2
  const head=`<div class="n5-banner"><span>${brand}<b>JLPT N5　模擬月考</b></span>${btn('放棄月考','n5Mock.leave()','link','X')}</div>`
  if(c.restUntil)return head+rest()
  return head+`<div class="n5-stat"><span>第 ${c.stage+1} 節 <b>${p.title}</b></span><div>${icon('Clock3',20)}<strong role="timer" aria-label="本節剩餘時間" id="n5Clock">${display(c.deadline-Date.now())}</strong></div></div>
   <div class="n5-work">
    <section class="panel n5-sheet">
     <div class="n5-row"><b lang="ja">もんだい ${q.code[1]}　／　${orderNo(q)} 番</b>
      ${audio?'<small id="n5Cue"></small>':btn('標記','n5Mock.flag()','link','Flag','','id="n5Flag"')}</div>
     <p class="n5-directions" lang="ja">${htm(q.instructions||'いちばん いい ものを 一つ えらんで ください。')}</p>
     ${!audio&&q.extra?`<div class="n5-text" lang="ja">${htm(q.extra)}</div>`:''}
     ${picture(q)}
     ${audio?'<div id="n5Audio"></div>':`<h2 lang="ja">${prompt(q)}</h2>`}
     <div class="n5-options ${exams.oral(q)?'oral':''}">${q.options.map((o,j)=>btn(`<span>${j+1}</span>${exams.oral(q)?'番':htm(o)}`,`n5Mock.choose(${j})`,'n5-pick','','','lang="ja"')).join('')}</div>
     ${audio?'':`<div class="n5-row n5-nav">${btn('上一題',`n5Mock.move(${i-1})`,'link','ChevronLeft','',i===p.from?'disabled':'')}${i===p.to-1?btn('檢查答題卡',"document.querySelector('.n5-map').scrollIntoView({block:'center'})",'outline small','ClipboardCheck'):btn('下一題',`n5Mock.move(${i+1})`,'btn small','','ArrowRight')}</div>`}
    </section>
    <aside class="panel n5-map">
     <div class="n5-row"><b>答題卡</b><small id="n5Count"></small></div>
     <div class="n5-grid">${range(p.to-p.from).map(j=>btn(n2(j+1),`n5Mock.move(${p.from+j})`,'n5-no','','',`${i===p.from+j?'aria-current="step" ':''}${audio?'disabled':''}`)).join('')}</div>
     <p>${audio?'按錄音順序作答，已播放的題目不重播。':'深色為已答，◆ 為標記。點題號可回到該題。'}</p>
     ${btn(audio?'交卷並批改':'交出本節','n5Mock.seal()','outline n5-wide','ClipboardCheck')}
    </aside></div>`
 }
 return {open,start,prepare,valid,active,parts,itemName,isMonth,display,beginPart,stop,tick,seal,leave,move,flag,choose,nextSound,play,mount,picture,view,prompt}
})()
