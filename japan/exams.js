window.exams=(()=>{
 const specs=[
  ['daily','每日小測驗',1,[2,1,0,1]],
  ['mid','中測驗',3,[2,1,1,2]],
  ['weekly','週測驗',7,[3,2,1,2]],
  ['biweekly','雙週測驗',14,[3,2,2,3]],
  ['monthly','N5 月考',0,[21,17,5,24]]
 ]
 const keys=specs.map(r=>r[0])
 const label=k=>k==='bundle'?'合併測驗':specs.find(([key])=>key===k)?.[1]
 // Use local civil dates. The first month may be shorter than a whole month.
 function list(d,start){
  if(!Number.isInteger(d)||d<1||d>(start?1004:maxDay()))return []
  const date=start?addDay(start,d-1):dateFor(d),end=addDay(date,1).endsWith('-01')
  return specs.filter(([, ,n])=>n?d%n===0:end).map(([key,name,n,parts])=>({
   key,name,from:Math.max(1,d-(n||+date.slice(-2))+1),to:d,
   parts,count:parts.reduce((s,x)=>s+x,0)
  }))
 }
 function score(p){
  const row=status(p.to)
  if(p.key==='daily')return row.quiz
  const result=row.exams?.[p.key]
  return result?.from===p.from&&(p.key!=='monthly'||result.total===67)?result:null
 }
 const pending=d=>list(d).filter(p=>!score(p))
 const span=p=>p.from===p.to?`第 ${p.to} 天`:`第 ${p.from}–${p.to} 天`
 const section=q=>(q.code||q.officialCode)?.[0]
 const order=['V','G','R','L']
 const group=q=>q.group||q.id
 // Ask shared items once, only credit the papers whose time ranges include them.
 function compose(papers){
  if(papers.length===1&&papers[0].key==='monthly')return n5Mock.prepare(papers[0].to).questions
  papers=papers.filter(p=>p.key!=='monthly')
  const d=papers[0].to
  const byID=new Map(),groups=new Set(),dates=new Set(),codes=new Set()
  const errors=dueFor(d),overdue=new Set(errors.map(e=>e.q.id))
  const avoid=new Set(db.history.slice(0,4).flatMap(r=>r.items.map(i=>i.q.id)))
  for(const paper of papers){
   // Rebuild the candidate pool for each range. A repeated lesson must
   // keep its actual day, even if the same word appeared earlier that week.
   const candidates=mix(examBank.pool(range(d-paper.from+1).map(n=>paper.from+n)))
   const remaining=paper.parts.slice()
   let needed=paper.count
   function take(q){
    if(!byID.has(q.id))byID.set(q.id,{...q,tickets:[],retest:overdue.has(q.id)})
    byID.get(q.id).tickets.push(paper.key)
    groups.add(group(q));dates.add(q.day);codes.add(q.code)
    remaining[order.indexOf(section(q))]--
    needed--
   }
   for(const q of byID.values()){
    if(needed>0&&q.day>=paper.from&&remaining[order.indexOf(section(q))]>0)take(q)
   }
   function pick(matches){
    let best,high=-Infinity
    for(const q of candidates){
     if(byID.has(q.id)||groups.has(group(q))||!matches(q))continue
     const rank=(q.drill?-10:0)+(overdue.has(q.id)?12:0)+
      (!dates.has(q.day)?7:0)+(!codes.has(q.code)?3:0)+(avoid.has(q.id)?0:5)
     if(rank>high){best=q;high=rank}
    }
    if(best)take(best)
    return !!best
   }
   // Pick at least one per section before filling its additional slots.
   // Reading and listening versions of one passage share a group.
   for(const i of [0,1,3,2]){
    if(needed>0&&remaining[i]===paper.parts[i]&&remaining[i]>0)pick(q=>section(q)===order[i])
   }
   for(const i of [3,2,1,0]){
    while(needed>0&&remaining[i]>0&&pick(q=>section(q)===order[i])){}
   }
   // A short first month or introductory dialogue may lack a reading passage.
   for(const q of byID.values()){
    if(needed>0&&q.day>=paper.from&&!q.tickets.includes(paper.key))take(q)
   }
   while(needed>0&&pick(()=>true)){}
   if(needed===paper.count)throw Error('Missing assessment for day '+d)
  }
  const questions=[...byID.values()].sort((a,b)=>order.indexOf(section(a))-order.indexOf(section(b))||a.code.localeCompare(b.code))
  const ink=makePaper(d).find(q=>q.type==='ink')
  if(papers.some(p=>p.key==='daily')){
   const extra=errors.filter(e=>!byID.has(e.q.id)&&e.q.id!==ink.id).slice(0,2)
   for(const {q} of extra)questions.push({...q,tickets:[],retest:true,options:q.type==='past'||!q.options?q.options:mix(q.options)})
  }
  if(overdue.has(ink.id))ink.retest=true
  questions.push(ink)
  return questions
 }
 function start(d,key){
  if(key==='monthly')return n5Mock.open(d)
  const selected=key==='bundle'?pending(d).filter(p=>p.key!=='monthly'):list(d).filter(p=>p.key===key)
  if(!selected.length)return
  if(page==='quiz'&&quiz&&!confirm('要放棄還沒交卷的答案，改做另一份測驗嗎？'))return
  const questions=compose(selected)
  if(modal.open)closeBox()
  day=d;week=weekOf(d);script='h'
  quiz={kind:selected.length===1?selected[0].key:'bundle',day,date:today,questions,answers:[],i:0,
   papers:selected.map(({key,from,to})=>({key,from,to}))}
  rememberDay(d);goto('quiz')
 }
 function tally(items,match){
  const selected=items.filter(({q})=>match(q))
  return {right:selected.filter(i=>i.a.correct).length,total:selected.length}
 }
 function record(d,papers,items){
  const current=status(d),results={...current.exams}
  for(const p of papers){
   const value=tally(items,q=>q.tickets?.includes(p.key))
   if(!value.total)continue
   if(p.key==='daily'){
    current.quiz=value
    studySync.progress(d,'quiz')
   }else{
    results[p.key]={...value,from:p.from}
    studySync.touch('q:'+d+':'+p.key)
   }
  }
  db.progress[d]={...current,exams:results}
 }
 function valid(r){
  if(r.papers==null)return true
  const d=r.day||r.d
  return Array.isArray(r.papers)&&r.papers.length>0&&r.papers.length<=5&&
   r.papers.every(p=>p&&keys.includes(p.key)&&p.to===d&&Number.isInteger(p.from)&&p.from>0&&p.from<=d)
 }
 function name(r){
  if(r.trip)return r.trip==='fill'?'日本生活填空':r.trip==='row'?'五十音分組填空':'五十音練習（舊版）'
  if(r.kind==='past'&&r.questions?.[0]?.officialCode)return 'N5 官方題本選練'
  if(r.kind==='past'&&r.items?.[0]?.q.officialCode)return 'N5 官方題本選練'
  if(r.kind==='monthly'&&r.total!==67&&!r.clock)return '月考（舊版短卷）'
  if(isKanaDay(r.d||r.day)&&r.kind==='daily')return '五十音小測驗'
  if(r.kind==='bundle')return r.papers?.map(p=>label(p.key)).join('、')||label(r.kind)
  return label(r.kind)||({challenge:'基本假名驗收',past:'歷屆選練'})[r.kind]||'錯題複習'
 }
 function official(d,year){
  if(![2012,2018].includes(year)||!list(d).length)return
  const questions=window.n5Examples.filter(x=>x.year===year).map(x=>{
   const id=`n5:${year}:${x.code}:${x.num}`,ex=originals.official(id)
   const options=range(ex.count).map(n=>'第 '+(n+1)+' 項')
   return {id,day:d,type:'past',prompt:ex.name,answer:options[ex.answer-1],options,why:ex.why,officialCode:x.code}
  })
  if(!questions.length)return
  if(page==='quiz'&&quiz&&!confirm('要放棄還沒交卷的答案，改做官方題本選練嗎？'))return
  questions.push(makePaper(d).find(q=>q.type==='ink'))
  if(modal.open)closeBox()
  day=d;week=weekOf(d);script='h'
  quiz={day,date:today,kind:'past',questions,answers:[],i:0}
  rememberDay(d);goto('quiz')
 }
 function editions(d){
  return `<details class="ex-rules ex-extra"><summary>N5 官方題本選練 · 14 種題型</summary>
   <p>兩冊各選 14 題，依正式科目順序，每種題型各一題。開啟題本或音檔，回來選答案編號。需要網路連線，年份為出版年。作答後另練一個假名，錯題照常收入錯題本。這是額外練習，不計入課表進度。</p>
   <div class="ex-editions">${[2012,2018].map(y=>btn(y+' 年 · '+(y===2012?'首冊':'第二集'),`exams.official(${d},${y})`,'outline small','BookOpen')).join('')}</div></details>`
 }
 function complete(d){
  const s=status(d)
  // Preserve records from before the addition of separate scheduled papers.
  return !!s.quiz&&(isKanaDay(d)||!s.exams||!pending(d).length)
 }
 // Default route combines only pending short papers. A month-end timed
 // mock always has its own start screen and cannot join a bundle.
 function shortName(d){
  const rows=pending(d).filter(p=>p.key!=='monthly')
  return rows.length>1?'合併短卷':rows[0]?.name||(!complete(d)&&n5Mock.isMonth(d)?'前往月考':'每日小考')
 }
 function session(d){
  const short=pending(d).filter(p=>p.key!=='monthly')
  if(short.length)return start(d,short.length===1?short[0].key:'bundle')
  if(!complete(d)&&n5Mock.isMonth(d))return n5Mock.open(d)
  if(list(d).length>1)return open(d)
  start(d,'daily')
 }
 function task(d){
  const ps=list(d)
  return ps.length>1?['本日測驗',ps.map(p=>p.name).join('、')+` · ${ps.length-pending(d).length}/${ps.length} 份`,'exams.open('+d+')']:
   ['每日小測驗','N5 分科選擇題與手寫，交卷後逐題解析'+(dueFor(d).length?' · 含錯題回顧':''),'begin()']
 }

 function intro(d){
  const rows=list(d),left=pending(d),short=left.filter(p=>p.key!=='monthly')
  if(!rows.length)return ''
  return `<div class="ex-head"><span>JLPT N5</span><b>第 ${d} 天</b><span>${rows.length-left.length} / ${rows.length} 份完成</span></div>
    ${rows.map(p=>{
     const result=score(p)
     return `<button type="button" class="ex-row ${p.key==='monthly'?'n5-entry':''}" onclick="exams.start(${d},'${p.key}')"><span class="ex-stamp${result?' passed':''}">${result?icon('Check',20):p.key==='monthly'?'月':p.key==='daily'?'日':p.key==='mid'?'三':p.key==='weekly'?'週':'雙'}</span>
     <span class="grow"><b>${p.name}</b><small>${p.key==='monthly'?'67 題 · 90 分鐘 · 獨立計時':span(p)+' · '+p.count+' 題＋手寫'}</small></span>
     <span class="ex-go">${result?`${+result.right} / ${+result.total} · 重考`:'開始'} ${icon('ChevronRight',16)}</span></button>`
    }).join('')}
    ${short.length>1?`<div class="ex-bundle">${btn('合併作答',`exams.start(${d},'bundle')`,'btn small','ClipboardCheck')}<small>約 ${studyPlan.minutes(d).quiz} 分鐘完成 ${short.length} 份短卷。共用題目只答一次，各卷分別計分，最後手寫一次。</small></div>`:''}`
 }
 function how(){
  return `<details class="ex-rules"><summary>測驗安排與檢定依據</summary>
   <p>每天小考，每 3 天中測驗、每 7 天週測驗、每 14 天雙週測驗。月底另有全範圍 N5 模擬月考，必須獨立作答，不參加短卷合併。可以用月曆補考或預習。</p>
   <p>東川長期班要求 JLPT N5 以上或同等能力。平日依 N5 分科順序出短卷，從本課詞句循序練習，部分入門題附中文提示。選擇題按答對題數計分。回考加練和手寫另列。</p>
   <p>正式 N5 為文字・語彙 20 分鐘、文法・讀解 40 分鐘、聽解約 30 分鐘。月考依此分三節計時，聽解播放一次。交卷後可看逐字稿。模擬成績無法換算為官方尺度分數。</p>
   <div class="sources">${ext('https://higashikawa-jls.com/long/','東川入學資格')}${ext(links.old,'台灣事務所')}${ext(links.jf,'N5 官方樣題')}${btn('對照官方題本','openPaperIndex()','link','BookOpen')}</div>
   </details>`
 }
 function next(d){
  const items=[]
  for(let i=d+1;i<=Math.min(d+31,maxDay());i++){
   for(const p of list(i).slice(1))if(!items.some(x=>x.key===p.key))items.push(p)
   if(items.length===4)break
  }
  return items.length?`<h3>接下來的測驗</h3><div class="ex-next">${items.map(p=>btn(`<small>${md(dateFor(p.to))}（${dow(dateFor(p.to))}）</small><b>${p.name}</b>`,`exams.open(${p.to})`,'outline')).join('')}</div>`:''
 }
 function open(d=day){
  if(isKanaDay(d))d=studySync.resume()
  lightbox(`${dateFor(d).replaceAll('-','/')} 測驗`, `<div class="ex-schedule">${intro(d)}${next(d)}${editions(d)}${how()}</div>`)
 }
 function card(d){
  const rows=list(d)
  if(!rows.length)return ''
  const link=btn('查看考程',`exams.open(${d})`,'link','CalendarDays','ChevronRight')
  return panel(rows.length>1?'分卷成績與測驗':'檢定考程',(rows.length>1?intro(d):next(d))+editions(d)+how(),'ClipboardCheck',link,'ex-panel')
 }
 function dates(d){
  return list(d).slice(1).map(p=>p.name).join('、')
 }
 function summary(d){
  const rows=list(d),left=pending(d)
  return `<button class="ex-month" type="button" onclick="exams.open(${d})">${icon('ClipboardCheck',16)}<span>${dates(d)||'每日小測驗'}${rows.length>1?' ＋ 小考':''}</span><small>${rows.length-left.length}/${rows.length}</small>${icon('ChevronRight',15)}</button>`
 }
 function report(r){
  const items=r.items
  const official=r.kind==='past'&&items[0]?.q.officialCode
  if(!r.papers&&!official)return ''
  const line=(title,match)=>{
   const {right,total}=tally(items,match)
   return total?`<div><span>${title}</span><b>${right} / ${total}</b></div>`:''
  }
  const scored=q=>official?!!q.officialCode:q.tickets?.length>0
  const {right,total}=tally(items,scored)
  return `<div class="ex-report">
    <h3>檢定選擇題　${right} / ${total}</h3>
    ${line('文字・語彙',q=>scored(q)&&section(q)==='V')}
    ${line('文法・讀解',q=>scored(q)&&['G','R'].includes(section(q)))}
    ${line('聽解',q=>scored(q)&&section(q)==='L')}
    ${r.papers?.length>1?`<h3>合併作答 · 各卷成績</h3>${r.papers.map(p=>line(label(p.key)+' · '+span(p),q=>q.tickets?.includes(p.key))).join('')}`:''}
    <h3>另計練習</h3>
    ${line('錯題回考',q=>!scored(q)&&q.type!=='ink')}${line('手寫練習',q=>q.type==='ink')}
    ${items.some(i=>i.q.replay)?'<small>這份答卷有重聽練習。</small>':''}<small>此處為練習答對題數，無法換算 JLPT 尺度分數。</small>
    </div>`
 }
 const oral=q=>['L3','L4'].includes(q.code)
 function listen(q){
  return oral(q)?[q.sound,...q.options.map((o,i)=>(i+1)+'番。'+o)].join('。　'):q.sound
 }
 function play(el){
  if(!quiz||el.classList.contains('speaking'))return
  const q=quiz.questions[quiz.i]
  if(!q?.sound)return
  if(q.heard&&!confirm('正式聽解只播放一次。需要切換為重聽練習嗎？'))return
  if(q.heard)q.replay=true
  speak(listen(q),el,()=>{
   q.heard=true
   el.innerHTML=icon('Volume2',18)+'重聽練習'
   deviceStudy.saveDraft()
  })
 }
 function heading(q){
  if(!quiz.papers&&!quiz.questions[0]?.officialCode)return ''
  const names=q.officialCode?'官方題本':q.tickets?.map(label).join('、')
  const s=q.type==='ink'?'手寫加練':!names?'錯題回考':section(q)==='V'?'文字・語彙':section(q)==='L'?'聽解':'文法・讀解'
  return `<div class="ex-section"><b>${names?'JLPT N5　':''}${s}</b><small>${names||'另行批改'}</small></div>`
 }
 function transcript(q){
  if(!q.code||!q.sound)return ''
  return `<p class="ex-script"><b>聽力稿</b>　<span lang="ja">${htm(q.sound)}</span>${oral(q)?`<span lang="ja">${q.options.map((o,i)=>`　${i+1}. ${htm(o)}`).join('')}</span>`:''}</p>`
 }
 return {play,official,complete,shortName,session,task,list,valid,keys,label,pending,score,start,compose,record,card,dates,summary,open,name,report,heading,oral,listen,transcript}
})()
