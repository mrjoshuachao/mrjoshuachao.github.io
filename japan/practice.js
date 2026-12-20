// Reference only the original number and link. Never relabel a textbook drill as an exam item.
const originals=(()=>{
 const n5Id=x=>`n5:${x.year}:${x.code}:${x.num}`
 const fgId=x=>`fg:${x.round}:${x.n}`
 const ready=x=>x&&x.playable&&x.why&&+x.answer>0&&+x.answer<4
 const options=k=>range(k).map(n=>'第 '+(n+1)+' 項')
 function official(id){
  const x=(window.n5Examples||[]).find(r=>n5Id(r)===id)
  if(x){
   const s=x.code[0],listen=s==='L',page=x.page
   const title=`JLPT N5 · ${x.year} 年出版${x.year===2018?'《日本語能力試験公式問題集 第二集》':'《日本語能力試験公式問題集》'}`
   const name=studyRefs.title(x.code)+` 第 ${x.num} 題`
   const links=ext(studyRefs.pdf(x.year,s,page),`題本存檔 p.${page}`)+ext(studyRefs.pdf(x.year,s,page,false),'官網原檔')+
    (listen?ext(studyRefs.audio(x.year,x.code[1]),'該大題音檔'):'')
   return {id,title,name,links,key:ext(studyRefs.pdf(x.year,'answer',/^[RL]/.test(s)?2:1),'官方正解')+
     (listen?ext(studyRefs.pdf(x.year,'script',x.scriptPage),'逐字稿'):''),
    note:`年份為出版年，書中未標示這題的施測年份。請開啟分科題本第 ${page}${x.endPage?'–'+x.endPage:''} 頁${listen?'，播放音檔並作答例題後的第 1 題':''}，回來選擇原題的答案編號。`,
    why:x.why,answer:+x.answer,count:x.count||x.choices||(listen&&+x.code[1]>=3?3:4)}
  }
  const m=/^fg:(183|184|185|186|189):([89]|[12]\d|3[01])$/.exec(id)
  if(!m||typeof paperInfo!=='function')return
  const r=paperInfo(+m[1],+m[2])
  if(!ready(r))return
  return {id,title:`J.TEST F–G · ${r.name}`,name:`聽解 ${r.type} 第 ${r.n} 題 · ${r.topic}`,
    links:ext(`${r.url}#page=${r.p}`,`B 卷聽力稿 p.${r.p}`),key:ext(`${r.url}#page=1`,'B 卷聽解正解'),
    note:`請從官方 PDF 第 ${r.p} 頁找第 ${r.n} 題，先讀聽力稿。回到這裡選擇原題的答案編號。這是文字練習，非計時聽力測驗。`,
    why:r.why,answer:+r.answer,count:3}
 }
 function choose(d){
  const l=lesson(d),all=window.n5Examples||[]
  function pick(step){
   const want=l.kana?'V2':l.sprint?['V1','V3','G1','R4','R6','L2','G2'][step]:['V3','L2','G1','L4','R4','V1','V4'][step]
   let rows=all.filter(x=>x.code===want)
   if(!rows.length)rows=all.filter(x=>x.code[0]===want[0])
   if(!rows.length)rows=all
   const source=l.kana?d:d>=studyPlan.n5?d+15:l.index*7+step+1
   const item=rows[Math.floor((source-1)/7+(l.kana?d:0))%rows.length]
   return item&&official(n5Id(item))
  }
  const fg=typeof paperDayInfo==='function'&&paperDayInfo(d,true)
  return [...(l.activities||[0]).map(pick),ready(fg)&&official(fgId(fg))].filter(Boolean)
 }
 function start(id){
  const ex=official(id)
  if(!ex)return msg('找不到這一題，請重新整理後再試一次。')
  if(quiz&&page==='quiz'&&!confirm('目前的測驗還沒交卷。確定要放棄作答並開始選練嗎？'))return
  const choices=options(ex.count)
  const q={day,id,type:'past',prompt:ex.name,answer:choices[ex.answer-1],options:choices,why:ex.why}
  const ink=makePaper(day).find(r=>r.type==='ink')
  quiz={questions:[q,ink],answers:[],i:0,kind:'past',day,date:today}
  rememberDay(day);goto('quiz')
 }
 function offer(code,year){
  if(!window.n5Examples||page==='quiz')return ''
  return n5Examples.filter(x=>x.code===code&&x.year===year).map(x=>btn('練第 '+x.num+' 題',call('originals.start',n5Id(x)),'outline small')).join('')
 }
 function present(q,graded){
  if(q.type!=='past')return studyRefs.question(q,graded)
  const ex=official(q.id)
  if(!ex)return '<p>原卷索引已更新。請依題號查看官方資料。</p>'
  return `<div class="ref-question ref-practice"><b>${htm(ex.title)}</b>
   <p>${htm(ex.note)}${graded?'以下解析由本站撰寫。':''}</p><div class="ref-actions">${ex.links}${graded?ex.key:''}</div></div>`
 }
 function homePanel(l,d){
  const qs=choose(d)
  return `<div class="source-strip">${refSummary(l,d)}
   ${qs.length?`<details class="real-exams"><summary>選練歷屆試題 <span>${qs.some(q=>q.id.startsWith('fg:'))?'JLPT N5 ／ J.TEST F–G':qs[0].title.split(' · ')[0]}</span></summary>
    <p>每次看原題作答一題，再寫一個本課假名。答錯會排入複習。${l.kana?'五十音階段可以先認字，學完基礎句型再回來做。':'這是額外練習，不影響當日完成度。'}</p>
    ${qs.map(ex=>`<button class="task" onclick="${htm(call('originals.start',ex.id))}"><span class="grow"><small>${htm(ex.title)}</small><b>${htm(ex.name)}</b></span>${icon('ChevronRight',18)}</button>`).join('')}
    ${btn('查看所有官方出處','openPaperIndex()','link','BookMarked','ChevronRight')}</details>`:''}</div>`
 }
 function defer(){
  if(!quiz||quiz.questions[quiz.i].type!=='past'||quiz.kind==='past')return
  if(quiz.i===quiz.questions.length-1&&quiz.i===0)return
  quiz.questions.splice(quiz.i,1);quiz.answers.splice(quiz.i,1)
  if(quiz.i===quiz.questions.length)quiz.i--
  goto('quiz')
  msg('這題保留在錯題本，本次不計分。')
 }
 return {homePanel,start,present,defer,choose,official,offer}
})()
