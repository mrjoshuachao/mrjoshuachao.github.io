const missed=()=>Object.values(db.errors).sort((a,b)=>a.due.localeCompare(b.due)||a.round-b.round)
const due=()=>missed().filter(e=>e.due<=today)
const dueFor=d=>due().filter(e=>!kanaTrip.fill(e.q)&&isKanaDay(e.q.day)===isKanaDay(d))
const labelType={past:'歷屆試題',sound:'聽音辨識',letter:'假名辨讀',pair:'平片對照',ink:'手寫題',mean:'詞義',word:'詞彙',grammar:'句型與情境',read:'短文理解',listen:'聽解',pron:'讀音'}
function makePaper(d){
 let id=d,l=lesson(id),qs=[],push=q=>qs.push({...q,day:id}),opts=(v,items)=>mix([v,...mix(uniq(items.filter(x=>x!==v))).slice(0,3)])
 const ink=(c,extra='')=>{
 let f=hira(c)===c?'平假名':'片假名',a=kanaData(c),rom=a?.r,sp={'を':'助詞 wo','ヲ':'助詞對應的 wo','ぢ':'ち 加濁點','ヂ':'チ 加濁點','づ':'つ 加濁點','ヅ':'ツ 加濁點','じ':'し 加濁點','ジ':'シ 加濁點','ず':'す 加濁點','ズ':'ス 加濁點'}[c]||rom
 if(!rom)return
 push({id:(l.kana?'kana-ink:':'ink:')+c,type:'ink',prompt:`請寫出「${sp}」的${f}`,extra,answer:c,sound:a.h,why:`${f}「${c}」有 ${KanaPad.strokeCount(c)} 筆。${a.memo||rows[a.row][3]}`})
 }
 if(l.kana){
  d=kanaUnit(id)
  let pool=d===15?base:l.r,arr=mix(pool),mapK=p=>script==='k'?p.k:p.h
  const extraKana=d<11?kanaRows.slice(0,d).flat():d===15?base:pool
  let at=i=>arr[i%arr.length],col=d===14?'h':(Math.random()>.5?'k':'h'),p=at(0)
  const explain=z=>`${z.h}${z.h===z.k?'':'／'+z.k} 讀 ${z.r==='wo'?'o（用 wo 標示）':z.r}。${z.memo||rows[z.row][3]}`
  let pronChoices=z=>opts(z.r,(pool.length<4?pool.concat(extraKana):pool).map(b=>b.r).filter(r=>!(['o','wo'].includes(z.r)&&['wo','o'].includes(r))))
  push({id:'rom:'+p[col],type:'letter',prompt:`「${p[col]}」的羅馬字標記是哪個？`,answer:p.r,options:pronChoices(p),why:explain(p),hints:Object.fromEntries(extraKana.map(z=>[z.r,`${z.r} 對應 ${z.h}／${z.k}。`]))})
  p=at(1);let q=pool.filter(z=>z.r!==p.r&&!(["o","wo"].includes(z.r)&&["o","wo"].includes(p.r)))
  push({id:'snd:'+p[col],type:'sound',prompt:'聽發音，選出聽到的字。',answer:p[col],options:opts(p[col],q.map(b=>b[col])),sound:p.h,why:explain(p),hints:Object.fromEntries(q.map(z=>[z[col],`${z[col]} 的讀音是 ${z.r}。`]))})
  p=at(2)
  if(d===14||p.k===p.h){
   push({id:"beat:14",type:'letter',prompt:'「コーヒー」有幾拍？',answer:'四拍',options:mix(['兩拍','三拍','四拍','五拍']),why:'コ・ー・ヒ・ー 共四拍。兩個長音符都各占一拍。'})
  }else push({id:'pair:'+p.h,type:'pair',prompt:`「${p.h}」對應的片假名是哪個？`,answer:p.k,options:opts(p.k,pool.map(z=>z.k)),why:explain(p),hints:Object.fromEntries(pool.map(z=>[z.k,`${z.k} 對應的是 ${z.h}。`]))})
  p=at(3);let c=d<13||d===15?p.h:hira(p.h.charAt(0)),c2=d<13||d===15?at(4).k:kata(at(4).h.charAt(0))
  if(d===13){
   const py=at(3),pk=at(4)
   ink(py.h[0])
   const target=pk.k[1]
   push({id:'kana-ink:'+target,type:'ink',prompt:'請寫出「'+pk.r+'」後面的小片假名',extra:'只寫第二個字，注意大小。',answer:target,sound:pk.h,why:pk.r+' 寫成 '+pk.k+'。'+pk.k[0]+' 搭配小字 '+target+'，一起念一拍。'})
  }else if(d===14){
   push({id:'kana-ink:っ',type:'ink',prompt:'補上「き＿ぷ」中間的平假名',extra:'只寫缺少的那個字，注意大小。',answer:'っ',sound:'きっぷ',why:'きっぷ 的促音要寫小字 っ，在 p 之前停一拍，共三拍。'})
   push({id:'kana-ink:ー',type:'ink',prompt:'補上「ノ＿ト」中間的符號',extra:'只寫缺少的長音符號。',answer:'ー',sound:'ノート',why:'ノート 的 o 多念一拍。橫寫片假名時，長音符號由左往右寫。'})
  }else{ink(c);ink(c2)}
  if(d===15){for(let i=5;i<10;i++){p=arr[i];let k=i%2?'k':'h';push({id:'rom:'+p[k],type:'letter',prompt:`「${p[k]}」的羅馬字標記是哪個？`,answer:p.r,options:pronChoices(p),why:explain(p)})}}
 }else{
  let a=mix(l.pairs),t=a[0],pool=l.pairs
  const help=w=>`「${w[0]}」（${w[2]}）在本課表示「${w[1]}」。`
  const vocab=(p,col,type,prompt,sound)=>push({type,id:`${l.index}_${type}_${p[0]}`,prompt,answer:p[col],sound,options:opts(p[col],pool.map(v=>v[col])),hints:Object.fromEntries(pool.map(v=>[v[col],help(v)])),why:help(p)})
  vocab(t,1,"mean",`「${t[0]}」在這一課是什麼意思？`)
  vocab(a[1],1,'sound','聽日語，再選出意思。',readVoice(a[1]))
  let read=a.slice(2).find(p=>/[一-龯0-9]/.test(p[0]))
  if(read&&l.step%2===1)vocab(read,2,'pron',`「${read[0]}」在本課怎麼讀？`)
  else vocab(a[2],0,'word',`「${a[2][1]}」用日語怎麼說？`)
  let g=l.grammar
  if(l.passage&&[1,4,5,6].includes(l.step)){
   let [body,prompt,answers,why]=l.passage,listen=l.step===5
   push({id:`${l.index}_read_${listen}`,type:listen?'listen':'read',prompt,extra:listen?'請先聽完內容再作答。':body,sound:listen?body:null,answer:answers.split('|')[0],options:mix(answers.split('|')),why:(listen?body+'　':'')+why})
  }else push({id:l.index===0&&l.study?'0:grammar:'+l.step:l.index+':grammar',type:'grammar',prompt:g.prompt,answer:g.options[0],options:mix(g.options),why:g.why})
  let c=mix(l.chars).find(a=>kanaData(a));ink(c||'あ','回想本課練過的假名，留意起筆位置。')
 }
 return qs
}
function begin(kind='daily',idx=0){
 if(kind==='daily'&&isKanaDay(day))return kanaTrip.start(day)
 if(kind==='daily'&&!isKanaDay(day))return exams.start(day,kind)
 if(modal.open)modal.close()
 let q=kind==='daily'?makePaper(day):[]
 let batch=(kind==='all'?missed():kind==='one'?[missed()[idx]]:kind==='daily'?dueFor(day):due()).filter(Boolean).slice(0,kind==='daily'?2:8)
 q=q.filter(z=>!batch.some(e=>e.q.id===z.id))
 q=[...batch.map(e=>({...e.q,heard:false,replay:false,retest:true,options:e.q.type==='past'?e.q.options:e.q.options?mix(e.q.options):undefined})),...q]
 if(!q.length){msg("目前沒有要複習的題目。");return}
 if(kind!=='daily'&&!q.some(z=>z.type==='ink'||kanaTrip.fill(z)))q.push(makePaper(q[0].day).find(z=>z.type==='ink'))
 quiz={questions:q,answers:[],i:0,kind,day,date:today};goto("quiz")
}
function quizSound(q){
 if(q.code&&q.sound)return exams.listen(q)
 if(q.type==='sound'&&!isKanaDay(q.day)){
  const word=q.id.split('_').slice(2).join('_')
  const p=studyPlan.origin(q).full.find(p=>p[0]===word)
  if(p)return readVoice(p)
 }
 return q.sound
}
// 字卡與題目以題型判定語言。「雨」「学校」等純漢字也要使用日文字形。
function quizAnswerLang(q){
 const jp=kanaTrip.fill(q)||exams.oral(q)||['word','pron','grammar','pair'].includes(q.type)
  ||q.type==='sound'&&isKanaDay(q.day)
  ||['read','listen'].includes(q.type)&&/[ぁ-ヺ]/.test(q.prompt)
 return jp?' lang="ja"':''
}
function quizPrompt(q){
 const s=q.prompt
 if(kanaTrip.fill(q))return '<span lang="ja">'+htm(s)+'</span>　<small>'+htm(q.cue)+'</small>'
 if(q.code&&/[ぁ-ヺ]/.test(s))return '<span lang="ja">'+htm(s)+'</span>'
 if(q.type==='mean'||q.type==='pron'){
  return htm(s).replace(/^「([^」]+)」/,'「<span lang="ja">$1</span>」')
 }
 if(q.type==='grammar'&&s.includes('（　）')){
  const start=s.slice(0,s.indexOf('（　）')).search(/[^。？！）」]*$/)
  return htm(s.slice(0,start))+'<span lang="ja">'+htm(s.slice(start))+'</span>'
 }
 return ['read','listen'].includes(q.type)&&/[ぁ-ヺ]/.test(s)?'<span lang="ja">'+htm(s)+'</span>':htm(s)
}
function quizExplanation(q,s){
 s=String(s)
 if(q.type==='listen'&&q.sound&&s.startsWith(q.sound)){
  if(q.code)return htm(s.slice(q.sound.length).trim())
  return '<span lang="ja">'+htm(q.sound)+'</span>'+htm(s.slice(q.sound.length))
 }
 // 詞義提示開頭依固定格式顯示日文詞語與假名，避免把後面的中文翻譯一併改字型。
 return htm(s).replace(/^「([^」]+)」（([^）]+)）在本課/,'<span lang="ja">「$1」（$2）</span>在本課')
}
function quizPage(){
 if(quiz.clock)return n5Mock.view()
 if(kanaTrip.active())return kanaTrip.view()
 let {i,questions:qs,kind,answers}=quiz,q=qs[i],ink=q.type==='ink',a=answers[i]
 return `<div class="quizwrap">
 <div class="row split pre">${btn("離開測驗","goto('home')","link","ArrowLeft")}<span>${unitTag(quiz.day)} · ${exams.name(quiz)}</span></div>
 <section class="panel qbox">${exams.heading(q)}
 <div class="row split"><div class="row"><span class="badge">${studyRefs.questionKind(q)}</span>${q.retest?'<span class="badge warm">錯題回顧</span>':''}</div><b>${i+1} / ${qs.length}</b></div>
 ${originals.present(q)}
 ${progress(i+1,qs.length)}
 ${q.instructions?`<p class="ex-instruction">${htm(q.instructions)}</p>`:""}
 ${q.extra?`<p class="notice"${q.type==='read'?' lang="ja"':''}>${htm(q.extra)}</p>`:''}
 ${n5Mock.picture(q)}<h2>${quizPrompt(q)}</h2>
 ${q.sound?`<div class="center">${q.code?btn(q.heard?'重聽練習':'播放聽解','exams.play(this)','outline','Volume2'):voice(quizSound(q),'播放發音','outline')}</div>`:''}
 ${ink?`<div class="center">${inkBoard(false)}</div>`:`<div class="answerlist ${exams.oral(q)?"ex-oral":""}">${q.options.map((o,j)=>btn(`${q.type==='past'?'':'<span>'+(q.code?j+1:'ABCD'[j])+'</span>'}${exams.oral(q)?'番':htm(o)}`,`selectAnswer(${j})`,a?.value===o?'answer chosen':'answer','','',quizAnswerLang(q))).join('')}</div>`}
 ${q.type==='past'&&kind!=='past'?btn('無法開啟原題，留到下次複習','originals.defer()','link'):''}
 <div class="row split qnav">${i?btn('上一題','backQ()','link','ChevronLeft'):'<span></span>'}${btn(i===qs.length-1?'交卷批改':'下一題','nextQ()','btn','','ArrowRight','id="next"')}</div></section></div>`
}
function mountQuestion(){
 if(quiz.clock)return n5Mock.mount()
 if(kanaTrip.active())return kanaTrip.mount()
 let i=quiz.i,q=quiz.questions[i]
 if(q.type==='ink'){
  setInk(q.answer,false,()=>{quiz.answers[i]=null})
  if(quiz.answers[i]?.strokes)board.setStrokes(quiz.answers[i].strokes,true)
 }
}
function selectAnswer(j){
 if(quiz.clock)return n5Mock.choose(j)
 let i=quiz.i,q=quiz.questions[i],v=q.options[j]
 quiz.answers[i]={value:v,correct:v===q.answer}
 deviceStudy.saveDraft()
 $$('.answer').forEach((b,k)=>b.classList.toggle('chosen',k===j))
}
function captureInk(){
 if(board?.hasInk()){
  const g=board.grade();quiz.answers[quiz.i]={value:g.pass?'筆跡相符':'筆跡需修正',correct:g.pass,feedback:g.reason,score:g.score,img:board.snapshot(128),strokes:board.getStrokes()}
 }
}
function backQ(){if(quiz.clock)return n5Mock.move(quiz.i-1);captureInk();quiz.i--;goto('quiz')}
function nextQ(){
 if(quiz.clock)return n5Mock.move(quiz.i+1)
 captureInk()
 if(!quiz.answers[quiz.i]){msg(board?'請先在方格裡寫字。':'請先選一個答案。');return}
 if(++quiz.i<quiz.questions.length)goto('quiz')
 else finishPaper()
}
function finishPaper(){
 let {kind,day:d,questions,answers,date}=quiz,right=answers.filter(a=>a.correct).length,total=questions.length
 const completed=done(d)
 const items=questions.map((q,i)=>{
  let a=answers[i],e=db.errors[q.id]
  window.studySync?.answer(q,a,e)
  if(q.type==='letter'&&q.id.startsWith('rom:')){db.master??={};db.master[q.id.slice(4)]=a.correct}
  delete a.strokes
  if(!a.correct)db.errors[q.id]={q:{...q,heard:false,replay:false,tickets:undefined},round:0,due:addDay(today,1),times:(e?.times||0)+1,wrong:a.value,feedback:a.feedback||''}
  else if(e&&today>=e.due){
   e.round++
   if(e.round>=3)delete db.errors[q.id];else e.due=addDay(today,[1,3,7][e.round])
  }
  return {q,a}
 })
 const papers=quiz.papers
 if(papers)exams.record(d,papers,items)
 else if(kind==='daily')mark(d,'quiz',{right,total})
 if(quiz.trip==='fill')mark(d,'kanaFill',{right,total})
 db.history.unshift({d,date:today,kind,papers,trip:quiz.trip,right,total,items,spent:quiz.clock?.spent,sid:window.studySync?.stamp()})
 db.history=db.history.slice(0,35)
 save();deviceStudy.clear();quiz=null;viewId=0;goto('result')
 japanNotes.unlock(d,completed)
}
function correction(q,a){
 if(kanaTrip.fill(q))return kanaTrip.correction(q,a)
 let c=a.correct,ink=q.type==='ink'
 const wrongHint=!c&&q.hints?.[a.value]?q.hints[a.value]:''
 const lang=quizAnswerLang(q)
 return `${q.instructions?`<p class="ex-instruction">${htm(q.instructions)}</p>`:""}${n5Mock.picture(q)}${exams.transcript(q)}${q.extra?`<p${q.type==='read'?' lang="ja"':''}>${htm(q.extra)}</p>`:''}
 <div class="row compare">${ink?`<div class="center">${/^data:image\/png;base64,[a-z0-9+/=]+$/i.test(a.img)?`<img width="98" height="98" alt="作答筆跡" src="${a.img}"><small>你的筆跡</small>`:'<small>原裝置保留筆跡</small>'}</div><div class="center"><div class="diagram">${KanaPad.diagram(q.answer)}</div><small>範本 <span lang="ja">${htm(q.answer)}</span></small></div>`:
 `<span class="${c?'green':'orange'}">你的答案　<b${lang}>${htm(a.value)}</b></span>${c?'':`<span>正解　<b${lang}>${htm(q.answer)}</b></span>`}`}
 ${q.sound?voice(quizSound(q)):''}</div>
 <p>${a.feedback?htm(a.feedback)+' ':''}${quizExplanation(q,wrongHint)}${quizExplanation(q,q.why)}</p>`
}
function showResult(i){viewId=i;goto('result')}
function resultPage(){
 let r=db.history[viewId],n=r.total-r.right
 const next=!isKanaDay(r.d)&&r.d<=maxDay()&&(r.trip==='fill'||r.papers)?dailyNext(r.d):null
 if(n5Report.isFull(r))return n5Report.view(r)
 return `<div class="quizwrap stack"><div class="row split pre">${btn('回到課程',`jump(${r.d})`,'link','ArrowLeft')}<span>${unitTag(r.d)} · ${r.date}</span></div>
 <section class="panel resulttop"><small>${exams.name(r)}</small><h1>${r.right} <i>/ ${r.total} 題答對${(r.papers||r.items[0]?.q.officialCode)?"（含加練）":""}</i></h1>${exams.report(r)}
 <p>${n?'下方每題都有訂正。新錯題隔天起再考，答對後隔 3 天、7 天追蹤。':'這次全部答對了！回到讀書計畫，看看下一個學習目標。'}</p>
 ${next?'<div class="row center">'+btn('接著做'+next[0],next[1],'btn','','ArrowRight')+'</div>':''}
 <div class="row center buttons">${btn('查看錯題本',"goto('review')",'outline','BookMarked')}${btn('回到課程',`jump(${r.d})`,'btn','','ArrowRight')}</div></section>
 ${r.papers&&exams.pending(r.d).length?btn('查看當天剩餘測驗',call('exams.open',r.d),'outline','ClipboardCheck','ChevronRight'):''}
 ${kanaTrip.result(r)}${japanNotes.link(r.d)}<h2>逐題解析</h2>
 ${r.items.map(({q,a},i)=>`<section class="panel correction ${a.correct?'':'wrong'}"><div class="row split"><b class="${a.correct?'green':'orange'}">${a.correct?'✓ 答對':'✕ 再練習'}　${i+1}. ${studyRefs.questionKind(q)}</b></div><h3>${quizPrompt(q)}</h3>${q.game?kanaTrip.photoCard(q):""}${correction(q,a)}${q.type==='ink'?btn('再練這個字',call('retryChar',q.answer),'outline small','PenLine'):''}${originals.present(q,true)}</section>`).join('')}
 <p class="helper">僅記錄練習答對題數。手寫題只看字形，不限筆順。JLPT 正式測驗採尺度分數。</p></div>`
}
function retryChar(c){goto('kana');openChar(c)}
function setLog(k){logTab=k;goto('review',true)}
function review(){
 let all=missed(),cur=due(),tab=tags([['due',`錯題 ${all.length}`],['records','測驗紀錄']],logTab,'setLog')
 return wrap('錯題本',`<div class="row split pre">${tab}${logTab==='due'&&all.length?btn(cur.length?'複習到期題':'提前練習',cur.length?'begin("due")':'begin("all")','btn small','Repeat2'):''}</div>
 <div class="stack">${logTab==='records'?(db.history.length?panel("最近 35 份答卷",db.history.map((r,i)=>`<button class="task" onclick="showResult(${i})"><div class="grow"><b>${unitName(r.d)} · ${exams.name(r)}</b><small>${r.date}</small></div><span>${r.right} / ${r.total} 正確</span>${icon("ChevronRight")}</button>`).join(''),'History'):emptyBox('尚未交卷','完成小測驗後，可以回來看逐題批改與手寫筆跡。')):
 (all.length?all.map((e,i)=>panel(studyRefs.questionKind(e.q)+` · ${unitName(e.q.day)}`, `<h3>${quizPrompt(e.q)}</h3><p class="helper">已錯 ${e.times} 次　·　間隔複習 ${e.round} / 3　·　${e.due<=today?'今天到期':e.due+' 複習'}</p><details><summary>看上次訂正</summary>${e.q.game?kanaTrip.photoCard(e.q):""}${correction(e.q,{value:e.wrong,correct:false,feedback:e.feedback})}</details>${originals.present(e.q,true)}`,'Bookmark',btn("重考",`begin("one",${i})`,'outline small','RotateCcw'))).join(''):emptyBox('目前沒有錯題','交卷後，答錯的題目會收在這裡。'))}</div>`,'五種測驗的錯題會排入每日小考，日本生活填空每天固定五題，答錯的詞可在這裡另外重練。到期答對後隔 3 天、7 天再考，連續通過三次便移出。提前練習答對不會跳過排程。')
}
const emptyBox=(t,p)=>`<div class="panel center empty">${brand}<h2>${t}</h2><p>${p}</p>${btn('回到今日學習','todayGo()','btn','','ArrowRight')}</div>`
function proficiency(){
 const total=base.flatMap(p=>[p.h,p.k]).filter(c=>db.master?.[c]).length
 return `<details class="panel chartCheck" ${day===1065?'open':''}><summary>基本假名驗收　${total} / 92 字</summary>
 <p>每回考一行的平假名和片假名，最後再默寫一字。讀對的字會累計，錯題排入後續複習。可以先練最不熟的一行。</p>${progress(total,92)}
 <div class="chips row learnCheck">${kanaRows.slice(0,10).map((r,i)=>{
 let chars=r.flatMap(p=>[p.h,p.k]),done=chars.filter(c=>db.master?.[c]).length
 return btn(`<b>${r[0].h}行</b><small>${done}/${chars.length}</small>`,`challenge(${i})`,'chip'+(done===chars.length?' finished':''))
 }).join('')}</div></details>`
}
function challenge(i){
 const r=kanaRows[i],qs=mix(r.flatMap(p=>[p.h,p.k])).map(c=>{
 let p=kanaData(c),alternatives=base.filter(x=>x.r!==p.r&&!(['o','wo'].includes(p.r)&&['o','wo'].includes(x.r)))
 let others=mix(alternatives).slice(0,3)
 return {day:1051+i,id:'rom:'+c,master:c,type:'letter',prompt:`「${c}」的羅馬字標記是哪個？`,answer:p.r,options:mix([p.r,...others.map(x=>x.r)]),why:`${p.h}／${p.k} 的標記是 ${p.r}。${p.h==='を'?'助詞讀作 o。':''}${p.memo}`,hints:Object.fromEntries(others.map(x=>[x.r,x.r+' 對應 '+x.h+'／'+x.k+'。']))}
 })
 qs.push(mix(makePaper(1051+i).filter(q=>q.type==='ink'))[0])
 day=1051+i;quiz={questions:qs,answers:[],i:0,kind:'challenge',day,date:today};goto("quiz")
}
