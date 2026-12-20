// A browser profile already owns an isolated store for this site. No hardware
// identifier or login is needed. Never include this draft in a cloud snapshot.
const deviceStudy=(()=>{
 const key=storeKey+':current-v1'
 let restoring=false,owned=null,unavailable=false
 const inRange=(n,size)=>Number.isInteger(n)&&n>=0&&n<size
 const active=()=>page==='lesson'||page==='write'||(page==='quiz'&&quiz)
 function valid(d){
  if(!d||d.plan!==db.curriculum||!Number.isInteger(d.day)||(!isKanaDay(d.day)&&!inRange(d.day-1,maxDay())))return false
  const l=lesson(d.day)
  if(d.page==='lesson')return inRange(d.flash,(l.r||l.pairs).length)
  if(d.page==='write')return inRange(d.pos,l.chars.length)&&l.chars[d.pos]===d.letter
  if(d.page==='chart')return Number.isInteger(d.unit)&&isKanaDay(d.unit)&&['h','k'].includes(d.mode)&&
   (!d.letter||(typeof d.letter==='string'&&d.letter.length<=4&&inRange(d.pos,d.letter.length)&&[...d.letter].every(ch=>KanaPad.supports(ch))))
  const q=d.quiz
  if(d.page!=='quiz'||!q||q.day!==d.day||!['daily','past','all','one','due','challenge','mid','weekly','biweekly','monthly','bundle'].includes(q.kind)||
   !exams.valid(q)||!Array.isArray(q.questions)||!inRange(q.i,q.questions.length)||!n5Mock.valid(q)||
   !Array.isArray(q.answers)||q.answers.length>q.questions.length||!/^\d{4}-\d\d-\d\d$/.test(q.date))return false
  return q.questions.every((item,i)=>{
   if(!validQuestion(item))return false
   const a=q.answers[i]
   if(a==null)return !!q.clock||i>=q.i
   if(item.type==='ink')return Array.isArray(a.strokes)&&typeof a.correct==='boolean'
   return item.options.includes(a.value)&&a.correct===(a.value===item.answer)
  })
 }
 function read(){
  try{
   const raw=localStorage.getItem(key),d=JSON.parse(raw)
   if(d&&d.introDays==null&&Number.isInteger(d.day)&&d.day>=1&&d.day<=1004){
    if(d.page==='quiz'&&Array.isArray(d.quiz?.questions)){
     for(const q of d.quiz.questions)q.previousPlan=true
    }else if(d.page==='lesson'||d.page==='write'){
     const old=d.day
     d.day=studyPlan.revisedDay(old)
     if(old<=126&&studyPlan.placement(d.day).length===6){
      const unit=studyPlan.placement(d.day)
      d.day=unit.first+Math.min(5,(old-1)%7)
      if((old-1)%7===6){
       const field=d.page==='lesson'?'pairs':'chars'
       const choices=range(6).map(i=>unit.first+i).filter(n=>lesson(n)[field].length===6)
       const found=d.page==='write'?choices.find(n=>lesson(n).chars[5]===d.letter):
        choices.find(n=>lesson(n).pairs[5]===studyPlan.previousCard(lesson(n).full,d.flash))
       if(found){d.day=found;d[d.page==='write'?'pos':'flash']=5}
      }
     }
    }
    d.introDays=111
   }
   if(valid(d)){
    Object.defineProperty(d,'original',{value:raw})
    return d
   }
  }catch{}
 }
 // Keep JSON serialization and synchronous storage off the pen event path.
 let waitingFor=null,inkTimer
 function flushInk(){
  if(!waitingFor)return
  if(waitingFor!==board){waitingFor=null;return}
  if(board.writing()&&!document.hidden){queueInk(board);return}
  saveDraft()
 }
 function queueInk(pad){
  waitingFor=pad
  clearTimeout(inkTimer)
  inkTimer=setTimeout(flushInk,320)
 }
 window.addEventListener('pagehide',flushInk)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)flushInk()})
 function clear(force=false){
  waitingFor=null;clearTimeout(inkTimer)
  // A second tab may already have started a newer task.
  try{if(force||owned&&localStorage.getItem(key)===owned)localStorage.removeItem(key)}catch{}
  owned=null
 }
 function saveDraft(){
  waitingFor=null;clearTimeout(inkTimer)
  if(invalidStored||restoring)return
  const d={plan:db.curriculum,introDays:111,page,day}
  if(page==='lesson')d.flash=flash
  else if(page==='write'){
   d.pos=studyChar;d.letter=lesson().chars[studyChar];d.guide=guideOn
  }else if(page==='quiz'&&quiz)d.quiz=quiz
  else if(page==='kana'){
   d.page='chart';d.mode=modeK;d.unit=Number($('[data-kp-unit]')?.dataset.kpUnit)
   if(modal.open&&modal.querySelector('#pad')&&board){
    d.letter=chartLetters;d.pos=letterIndex;d.guide=guideOn
   }
  }else return clear()
  if(board&&(active()||d.letter))d.ink=board.getStrokes()
  try{
   const raw=JSON.stringify(d)
   localStorage.setItem(key,raw)
   owned=raw;unavailable=false
  }catch{
   if(!unavailable)msg('這次無法儲存練習位置，請檢查瀏覽器的儲存空間與網站設定。')
   unavailable=true
  }
 }
 function resume(){
  if(invalidStored)return false
  const d=read()
  if(!d)return false
  restoring=true
  try{
   day=d.day;week=weekOf(isKanaDay(day)?studySync.resume():day)
   flash=d.flash||0;studyChar=d.pos||0;guideOn=d.guide!==false
   if(d.page==='chart'){
    modeK=d.mode;lastKana=d.unit;goto('kana',true)
    if(d.letter){chartLetters=d.letter;letterIndex=d.pos;drawChar()}
   }else{
    quiz=d.quiz||null
    goto(d.page,true)
   }
   if(board&&d.ink){
    board.setStrokes(d.ink,true)
    $('#inknote').textContent=inkHint(board.count())
   }
   owned=d.original
   return true
  }catch{
   quiz=null;day=studySync.resume();week=weekOf(day)
   return false
  }finally{restoring=false}
 }
 function hint(){
  const d=read()
  if(!d)return ''
  const what=d.page==='quiz'?`${exams.name(d.quiz)}第 ${d.quiz.i+1} 題`:d.page==='lesson'?`第 ${d.flash+1} 張詞卡`:d.page==='chart'?'五十音表':'手寫練習'
  return `<div class="row split resumeLine">${btn(`接續${unitName(d.unit||d.day)} · ${what}`,'deviceStudy.resume()','link','Bookmark','ChevronRight')}</div>`
 }
 function info(){
  return `<div class="localInfo"><b>${icon('Bookmark',17)} ${invalidStored||failed||unavailable?'本機儲存需要檢查':'這台裝置自動儲存'}</b>
   <p>免登入。用同一個瀏覽器再開啟，就能接續詞卡、手寫和未交卷的測驗。草稿只留在本機。</p>
   <small>同一瀏覽器設定檔會共用紀錄。換瀏覽器、使用私密瀏覽或清除網站資料，可能無法接續。多人共用裝置時請分開使用瀏覽器設定檔。</small></div>`
 }
 return {resume,saveDraft,queueInk,clear,hint,info,hasExam:()=>!!read()?.quiz?.clock}
})()
