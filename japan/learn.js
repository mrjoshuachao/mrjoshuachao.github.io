function wordButton(p,i,full=false,show=false){
 const label='手寫　'+p[0]
 return btn(show?'手寫':'',`wordPad.open(${i},${full})`,show?'wt-practice':'ib wt-pen','PencilLine','',`aria-label="${htm(label)}" title="${htm(label)}"`)
}
function wordReading(p){
 const kana=p[0]===p[2]||hira(p[0])===hira(p[2])?'':`<small lang="ja">${htm(p[2])}</small>`
 return kana+`<small class="wt-roman" lang="ja-Latn">${htm(romaji(p[2],p[0]))}</small>`
}
function vocabRow(p,i,full=false){
 return `<div class="vocab wt-vocab"><b><span lang="ja">${htm(p[0])}</span>${wordReading(p)}</b><span>${htm(p[1])}</span><div class="wt-tools">${voice(readVoice(p))}${wordButton(p,i,full)}</div></div>`
}
function flashMove(i){flash=i;let card=$('#reader');card.innerHTML=reader(lesson());markJapanese(card);deviceStudy.saveDraft();halt()}
function prevNext(i,n,fn){return `<div class="row carousel">${ib('ChevronLeft','上一張',`${fn}(${(i-1+n)%n})`)}<span>${i+1} / ${n}</span>${ib('ChevronRight','下一張',`${fn}(${(i+1)%n})`)}</div>`}
function reader(l){
 let p=l.kana?l.r[flash]:l.pairs[flash],n=(l.r||l.pairs).length
 const label=l.kana?p.h:p[0],sound=l.kana?p.h:readVoice(p)
 return `<div class="studyfront">${l.kana?`<div class="pair ${day===1064?'phrasePair':''}"><div><b lang="ja">${p.h}</b>${day===1064?'':'平假名'}</div>${p.k!==p.h?`<div><b lang="ja">${p.k}</b>片假名</div>`:''}</div><strong class="reading">${p.r}</strong>`:`<div class="word" lang="ja">${htm(label)}</div><div class="wt-deck">${wordReading(p)}</div><strong class="reading">${htm(p[1])}</strong>`}
 <div class="row center">${voice(sound,'聽發音','btn')}${l.kana?'':wordButton(p,flash,false,true)}</div>${btn('語音設定','readingVoice.open()','link deckVoice','AudioLines')}${l.kana?`<div class="hint">${icon('Lightbulb')}<div>${kanaData(p.h)?.memo||l.tip}<small>聯想只幫忙記憶，實際讀音請聽示範。</small></div></div>`:''}</div>
 ${prevNext(flash,n,'flashMove')}
 <div class="row chips">${range(n).map(i=>btn(htm(l.kana?l.r[i].h:l.pairs[i][0]),`flashMove(${i})`,flash===i?'chip chosen':'chip','','','lang="ja"')).join('')}</div>`
}
function readPage(){
 let l=lesson(),ps=l.passage
 return titlebar()+`<div class="stack"><div class="row split"><h1>${l.kana?'聽音跟讀':l.focus}</h1><span class="muted">約 ${studyPlan.minutes(day).read} 分鐘</span></div>
 <div class="cols"><section id="reader" class="panel reader">${reader(l)}</section>
 <div class="stack">${panel(l.kana?'發音筆記':`<span lang="ja">${htm(l.title)}</span>`,`<div class="eyebrow">${l.stage}${l.study?' · '+studyPlan.progressLabel(l,day):l.kana?'':' · '+l.level+' 第 '+l.no+' 課'}</div>
 ${!l.kana?`<h3>${l.goal}</h3>`:''}<p>${l.tip}</p><div class="notice">${l.kana?'先聽三遍，每次跟讀一遍。按箭頭換字，練完後遮住羅馬字，再試一次。':l.action}</div>
 ${studyRefs.lessonDetail(l,day)}${l.kana?"":journal.link()}`,'BookOpenText')}
 ${l.kana?panel("練習順序",`<p>先說出讀音，再跟著示範寫平假名和片假名。覺得相像的字，可以到五十音表單獨慢練。</p>${btn('下一步，練習手寫','finishRead()','btn','','ArrowRight')}`,'PencilLine'):
 panel("今日詞語",l.pairs.map((p,i)=>vocabRow(p,i,false)).join('')+
 `<details><summary>本課全部 ${l.full.length} 組詞語</summary>${l.full.map((p,i)=>vocabRow(p,i,true)).join('')}</details>`,'Headphones')}
 </div></div>
 ${day===1065?proficiency():''}${ps?panel('閱讀練習',`<small>依本課情境自編短文　·　${ext(l.url,l.level+' 第 '+l.no+' 課')}</small><p class="jp" lang="ja">${ps[0]}</p>${voice(ps[0],"聽短文","outline small")}<details><summary${/[ぁ-ヺ]/.test(ps[1])?' lang="ja"':''}>${ps[1]}</summary><p>${ps[3]}</p></details>`,'BookOpen'):''}
 ${!l.kana&&day>7&&(!l.study&&!l.sprint||l.step===3||l.step===6)?interviewCard(interviews.indexOf(l.ip)):''}
 ${!l.kana?`<div class="row end">${btn("下一步，練習手寫","finishRead()","btn","","ArrowRight")}</div>`:''}</div>`
}
function finishRead(){mark(day,"read");goto("write")}
function inkBoard(learning){
 return `<label class="penPref"><input id="penOnly" type="checkbox" onchange="setPenOnly(this.checked)" ${db.penOnly?'checked':''}>僅限手寫筆<span>防手掌誤觸</span></label><div class="board" id="pad"></div><div class="row tools">${ib('Undo2','復原上一筆','board.undo()')}${btn("清除","board.clear()","outline small","Eraser")}${learning?`${btn("看筆順","board.play()","outline small","Play")}${ib(guideOn?"EyeOff":"Eye",guideOn?"隱藏描紅":"顯示描紅","toggleGuide()","ib guideToggle")}`:''}</div><div id="inknote" aria-live="polite"></div>`
}
function toggleGuide(){guideOn=!guideOn;board.setGuide(guideOn);let b=$('.guideToggle');b.title=guideOn?'隱藏描紅':'顯示描紅';b.setAttribute('aria-label',b.title);b.innerHTML=icon(guideOn?'EyeOff':'Eye');deviceStudy.saveDraft()}
function inkHint(n){
 return n?'已寫 '+n+' 筆':db.penOnly?'僅接收 Apple Pencil 等手寫筆，手指不會留下筆跡。':'用 Apple Pencil、手指或滑鼠在格子裡寫字'
}
function setPenOnly(on){
 db.penOnly=on
 db.penModeChosen=true
 if(board){
  board.setPenOnly(on)
  $('#penOnly').checked=on
  $('#inknote').textContent=inkHint(board.count())
 }
 save()
}
function setInk(c,learn,fn){
 board?.destroy()
 board=KanaPad($('#pad'),{target:c,guide:learn&&guideOn,penOnly:!!db.penOnly,onChange:b=>{$('#inknote').textContent=inkHint(b.count());if(fn)fn(b);deviceStudy.queueInk(b)}})
 $('#inknote').textContent=inkHint(0)
}
function checkInk(){
 let g=board.grade()
 $('#inknote').innerHTML=`<div class="${g.pass?'green':'orange'}">${g.pass?'✓ ':''}${htm(g.reason)}</div>`
 return g
}
function learnChar(i){studyChar=+i;goto('write',true)}
function writePage(){
 let l=lesson(),chars=l.chars,c=chars[studyChar],trained=status(day).trained||[],p=kanaData(c)
 return titlebar()+`<div class="stack"><div class="row split"><h1>手寫練習</h1><span class="muted">約 ${studyPlan.minutes(day).write} 分鐘</span></div>
 ${l.kana?'':panel('整詞連寫',`<p>今天先選一組詞語，寫完整句，再練容易忘的字。每組有十行可練。直接在下一行落筆或按「下一遍」，先前的筆跡和範字就會被遮住。範字逐遍減少，最後三遍完全默寫。寫完一行就能進入測驗，也可以往下練單字筆順。</p>
 <div class="row chips">${l.pairs.map((w,i)=>btn(`<span lang="ja">${htm(w[0])}</span>`,`wordPad.open(${i})`,'chip','PencilLine')).join('')}</div>`,'NotebookPen')}
 <div class="cols"><section class="panel center"><div class="row split"><h2 lang="ja">${c}　${p?.r||''}</h2><span class="muted">共 ${KanaPad.strokeCount(c)} 筆</span></div>${inkBoard(true)}
 <div class="row center buttons">${btn('檢查筆跡','checkInk()','outline')}${btn('寫好了，下一字','writeNext()','btn','','ArrowRight')}</div></section>
 <div class="stack">${panel('這組要寫的字',`<div class="chips row">${chars.map((v,i)=>btn(v,`learnChar(${i})`,`chip jp ${i===studyChar?'chosen':''} ${trained.includes(v)?'trained':''}`,'','','lang="ja"')).join('')}</div>
 <p class="helper">已練 ${chars.filter(c=>trained.includes(c)).length} / ${chars.length} 字。點眼睛可以遮住範本。先描寫再默寫，按「檢查筆跡」看提示。</p>
 <div class="notice">${p?.memo||l.tip}</div>
 ${l.kana?'':l.pairs.filter(w=>(w[2]+w[0]).includes(c)).map(w=>vocabRow(w,l.pairs.indexOf(w))).join('')}
 <div class="row end">${voice(p?.h||l.r?.find(q=>(q.h+q.k).includes(c))?.h||c,'聽讀音','outline small')}</div>`,'PenLine')}
 ${panel("準備好測驗了嗎？",`<p>${l.kana?'至少寫完一個字再進入測驗。':'可選整詞連寫或單字筆順。'}練習依筆數、筆順和輪廓提供近似回饋，不影響小考成績。</p>${btn(l.kana?'開始小測驗':afterWriteLabel(),'writeFinish()','btn','ClipboardCheck')}${studyRefs.bookTools(l,day,true)}`,'CircleCheck')}</div></div></div>`
}
function mountWrite(){setInk(lesson().chars[studyChar],true)}
function recordInk(){
 if(!board.hasInk()){msg("請先在格子裡寫一個字。");return false}
 let c=lesson().chars[studyChar],tr=uniq([...(status(day).trained||[]),c]);mark(day,"trained",tr)
 if(lesson().chars.every(ch=>tr.includes(ch)))mark(day,"write")
 return true
}
function writeNext(){if(!recordInk())return;let g=checkInk();let l=lesson(),tr=status(day).trained,i=l.chars.findIndex((c,i)=>i>studyChar&&!tr.includes(c));if(i<0)i=l.chars.findIndex(c=>!tr.includes(c));if(i<0){mark(day,'write');goto('home');if(!done(day))msg('本課手寫完成，接著做下一項練習。')}else {learnChar(i);msg(g.reason)}}
function afterWriteLabel(){
 return !status(day).kanaFill&&!status(day).priorComplete?'接著練五十音五題':exams.complete(day)?'回到課程':exams.shortName(day)
}
function afterWrite(){
 if(isKanaDay(day))return begin()
 if(!status(day).kanaFill&&!status(day).priorComplete)return kanaTrip.start(day)
 if(exams.complete(day))return goto('home')
 exams.session(day)
}
function writeFinish(){const wasDone=done(day);if(board.hasInk())recordInk();if(!status(day).write&&!status(day).trained?.length){msg("先試著寫一個字，再開始測驗。");return}mark(day,'write');if(!wasDone&&done(day)&&!isKanaDay(day))return goto('home');afterWrite()}
function chartSwitch(k){modeK=k;goto("kana",true);deviceStudy.saveDraft()}
function chart(){
 let f=rs=>`<div class="chartgrid">${rs.map(row=>`<div>${row.map(p=>`<button onclick="${htm(call('openChar',p[modeK]))}"><b lang="ja">${p[modeK]}</b><small>${p.r}</small></button>`).join('')}</div>`).join('')}</div>`
 const selected=lastKana;lastKana=null
 return wrap('五十音表',`${kanaPath(selected)}${proficiency()}<section class="kt-switch row split"><div><h2>切換假名表</h2><small>基本假名、濁音與半濁音、拗音一起切換</small></div><div class="seg" role="group" aria-label="全部假名表的字體">${['h','k'].map(k=>btn(k==='h'?'平假名':'片假名',call('chartSwitch',k),modeK===k?'on':'','','',`aria-pressed="${modeK===k}"`)).join('')}</div></section>
 <div class="cols chartcols">${panel("基本假名",f(kanaRows.slice(0,10)),'BookType')}
 <div class="stack">${panel("濁音與半濁音",f([10,11].flatMap(i=>range(kanaRows[i].length/5).map(j=>kanaRows[i].slice(j*5,j*5+5)))),'AudioLines')}
 ${panel('拗音',f([0,3,6].map(n=>kanaRows[12].slice(n,n+3)).concat(yoon)),'Volume2')}</div>
 </div>${studyRefs.bookTools(lesson(1051),1051,true)}`,'點字聽發音、看筆順並手寫。お 和 を 都讀 o，表中用 wo 標示後者。')
}
let chartLetters='',letterIndex=0
function openChar(s){chartLetters=s;letterIndex=0;guideOn=true;drawChar();if(kanaData(s))speak(s)}
function drawChar(){
 let s=chartLetters,c=s[letterIndex],p=kanaData(s),mem=p?.memo
 lightbox(`<span lang="ja">${htm(s)}　${p?.r||''}</span>`,`<div class="center">${s.length>1?`<div class="row center chips">${[...s].map((v,i)=>btn(`練 <span lang="ja">${htm(v)}</span>`,`letterIndex=${i};drawChar()`,letterIndex===i?'chip chosen':'chip')).join('')}</div>`:''}
 ${mem?`<p>${mem}</p>`:''}<p class="muted"><span lang="ja">${htm(c)}</span> 共 ${KanaPad.strokeCount(c)} 筆　·　${kanaData(s)?voice(s,'聽發音','outline small'):''}</p>${inkBoard(true)}
 ${btn('檢查筆跡','checkInk()','btn','CircleCheck')}</div>`);setInk(c,true);deviceStudy.saveDraft()
}
