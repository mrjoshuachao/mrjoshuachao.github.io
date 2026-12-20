const brand=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60" width="52" height="44" aria-hidden="true">
 <circle cx="30" cy="30" r="27" fill="#faebd4" stroke="#563327" stroke-width="1.6"/>
 <circle cx="36" cy="19" r="10" fill="#bc4a35"/>
 <path fill="#faebd4" d="M23 16h11l-1.5 1h-6zm14 5h14v1H35zm-13-1h5v1h-6z"/>
 <path d="M5 35 16 23l3 1 7-9 12 14 4-4 4 4 2-1 8 8-13 6-23 1-13-3Z" fill="#563327"/>
 <path fill="#faebd4" d="m12 31 4-6 3 2 7-10 8 11-6-4 2 5-5-4-2 5-2-2-5 4 1-4zm23 2 7-6 4 5-4-2-2 3-1-2z"/>
 <path fill="#b4855b" d="m15 37 10-10-4 8 6-5-2 5 8-3-5 5zm26 0 7-7 5 6-5-3-4 4z"/>
 <path fill="#563327" d="M5 37q25 9 50 0C49 62 13 64 5 37"/>
 <g fill="#faebd4"><path d="M6 37q9-1 20 0t28 0c-6 3-16 2-24 2l-3 1 11 1c6 1 4 3-1 3l-11 1c-2 .4-2 1 2 2l10 3-5 3-12-5q-6-3 5-4l8-1q5-.6-2-1l-12-1q-5-1 2-3L7 39z"/><path d="M9 41h9l-2 1h-6zm3 3h7l-2 1h-4zm27 2h7l-2 1h-9zm4-5h8l-1 1h-5z"/></g>
</svg>`
const fox=`<svg viewBox="0 0 48 48" width="39" height="39" aria-hidden="true">
 <circle cx="24" cy="24" r="23" fill="#f6dbba" stroke="#be9067"/>
 <path d="M8 8Q15 8 20 15Q24 14 28 15Q33 8 40 8L38 24Q39 31 29 37L24 41L19 37Q9 31 10 24Z" fill="#fff0d5" stroke="#563327" stroke-width="1.6" stroke-linejoin="round"/>
 <path fill="#ac3928" d="M11 11 18 16 12 22ZM37 11 30 16 36 22ZM21 16 24 22 27 16 24 18zM11 24l9 5-7-1zm26 0-9 5 7-1zM14 30l3 4 4 1-3-3zm20 0-3 4-4 1 3-3z"/>
 <path d="M14 21q5 0 7 6-5-1-7-6m20 0q-5 0-7 6 5-1 7-6M21 31q3-1 6 0l-3 3z" fill="#563327"/>
 <path d="m21 36 3-2 3 2" stroke="#ac3928" stroke-width="1.1" fill="none"/>
</svg>`
const navs=[['home','House','今日學習'],['plan','CalendarDays','讀書計畫'],['kana','Kana','五十音表'],['review','BookMarked','錯題本'],['guide','Torii','留學指南']]
const siteReading='ひがしかわびより'
const siteName=`<span class="siteName"><b>東川日和</b><small lang="ja">${siteReading}</small></span>`
function showNameStory(){
 lightbox(siteName,`<article class="nameStory">
  <figure><img src="./scene-higashikawa.webp" alt="東川町山下的金色稻田"><figcaption>北海道・東川町</figcaption></figure>
  <div class="row split"><h3>名字的由來</h3>
   ${btn('聽名字發音','speak(siteReading,this)','link small','Volume2')}</div>
  <p><strong>東川</strong>（<span lang="ja">ひがしかわ</span>）取自北海道的東川町。第一課學的「<span lang="ja">おはようございます</span>」，也許有一天，就能在東川的上學路上說給鄰居聽。</p>
  <p><strong>日和</strong>單獨念作「<span lang="ja">ひより</span>」，有好天氣的意思。接在其他詞後面時，常念作「<span lang="ja">びより</span>」。像「<ruby lang="ja">散歩日和<rt>さんぽびより</rt></ruby>」，就是適合散步的好天氣。</p>
  <p>這本手帳取名「東川日和」，是想把一份祝福送給準備去東川留學的你。</p>
  <blockquote>每一天，都是向東川町的夢想<wbr>前進的好日子。</blockquote>
 </article>`)
}
function header(){
 clearTimeout(timer); $("#toast").classList.remove("show");let on=isKanaDay(day)?'kana':['lesson','write','result','quiz'].includes(page)?'home':page
 return `<header><div class="bound top"><button type="button" class="brand" aria-haspopup="dialog" aria-controls="modal" title="東川日和的名字由來" onclick="showNameStory()">${brand}${siteName}</button>
 <nav>${navs.map(([k,ic,t],i)=>btn(`<span>${t}<small lang="ja" aria-hidden="true">${['今日の学び','学習計画','かな練習','復習帳','留学案内'][i]}</small></span>`, k==='home'?'todayGo()':k==='plan'?'planAt(day)':`goto('${k}')`,on===k?'active':'',ic)).join('')}</nav>
 <div class="row options">${studySync.badge()}${ib("Bell","考試與報名提醒","showNotices()",`ib bell ${db.seen?'':'dot'}`)}<span></span><button class="user" onclick="settings()" title="學習設定與備份" aria-label="學習設定與備份">${fox}${icon('ChevronDown',15)}</button></div></div></header>`
}
function goto(p,keep=false,planDay){
 if(n5Mock.active()&&p!=='quiz'){day=quiz.day;week=weekOf(day);return}
 n5Mock.stop()
 if(quiz&&page==='quiz'&&p!=='quiz'&&p!=='result'){
  if(!confirm("這份測驗還沒交卷。確定要離開並放棄這次作答嗎？"))return
  quiz=null
 }
 if(isKanaDay(day)&&!['lesson','write','quiz','result'].includes(p)){
  if(p==='home')p='kana'
  if(p==='kana')lastKana=day
  day=studySync.resume()
 }
 if(modal.open)modal.close()
 halt();board?.destroy();board=null
 if(!keep){
  lastPage=page;flash=0;studyChar=0;guideOn=true
  if(p==='write')studyChar=Math.max(0,lesson().chars.findIndex(c=>!(status(day).trained||[]).includes(c)))
 }
 if(!['quiz','write','lesson','kana'].includes(p))deviceStudy.clear()
 page=p
 const content={home:home,plan:()=>plan(planDay),kana:chart,review:review,guide:guide,lesson:readPage,write:writePage,quiz:quizPage,result:resultPage}[p]()
 if(n5Mock.active())app.innerHTML=`<main class="bound n5-room">${content}</main>`
 else app.innerHTML=header()+`<main class="bound ${p}">${failed?'<div class="notice">進度暫時無法保存。請從右上角設定匯出備份。</div>':''}${content}</main><footer class="bound">${btn("每日更新","journal.open()","link","BookOpen")}${btn("日本小知識","japanNotes.shelf()","link","BookMarked")}<div class="row">${btn("語音設定","readingVoice.open()","link","AudioLines")}${btn("考題出處","openPaperIndex()","link","FileText")}${btn("iPad 使用方式","ipadHelp()","link","Tablet")}${btn("離線工具","journal.desktop()","link","Download")}${btn("教材來源","credits()","link","LibraryBig")}${btn("設定與備份","settings()","link","Settings")}</div></footer>`
 markJapanese(app)
 if(!keep)window.scrollTo(0,0)
 if(p==="write")mountWrite()
 if(p==="quiz")mountQuestion()
 if(!keep||['lesson','quiz','write'].includes(p))deviceStudy.saveDraft()
}
function lightbox(title,body){halt();document.body.append($('#toast'));modal.innerHTML=`<div class="dialogContent"><div class="row split"><h2 id="dialogTitle">${title}</h2>${ib("X","關閉","closeBox()")}</div>${body}</div>`;markJapanese(modal);if(!modal.open)modal.showModal();modal.scrollTop=0}
function closeBox(){modal.close();halt()}
modal.addEventListener('click',e=>{
 if(e.target!==modal)return
 // A resting hand can extend onto the dialog backdrop. Keep the paper open.
 if(db.penOnly&&modal.querySelector('.wp-book,.kana-ink')&&e.pointerType!=='mouse')return
 closeBox()
})
modal.addEventListener('close',()=>{if(modal.open||n5Mock.active())return;document.body.append($('#toast'));if(page==='kana'&&board){board.destroy();board=null;deviceStudy.saveDraft()}halt()})
function titlebar(){
 if(isKanaDay(day))return `<div class="row split pre">${btn('五十音專區',"goto('kana')","link","ArrowLeft")}<span>第 ${kanaUnit(day)} 組 · ${rows[kanaUnit(day)-1][2]}</span></div>`
 return `<div class="row split pre">${btn("課程首頁","goto('home')","link","ArrowLeft")}<span>第 ${weekOf(day)} 週　 /　 DAY ${n2(day)}　 ·　${md(dateFor(day))}（${dow(dateFor(day))}）</span></div>`}
function dailyNext(d){
 const p=status(d)
 if(!p.read)return ['聽讀課程',call('jump',d,'lesson')]
 if(!p.write)return ['手寫練習',call('jump',d,'write')]
 if(!p.kanaFill&&!p.priorComplete)return ['五十音五題',call('kanaTrip.start',d)]
 if(!exams.complete(d))return [n5Mock.isMonth(d)?'本日測驗':exams.shortName(d),call('exams.session',d)]
}
function tasks(l){
 const d=day,t=studyPlan.minutes(d),s=status(d),next=dailyNext(d)
 const rows=[
  ['聽讀課程','Headphones',t.read,"goto('lesson')",s.read],
  ['手寫練習','PencilLine',t.write,"goto('write')",s.write],
  ['五十音五題','Kana',t.fill,call('kanaTrip.start',d),s.kanaFill],
  [t.monthly?'本日測驗':exams.shortName(d),'ClipboardCheck',t.quiz,call('exams.session',d),exams.complete(d)]
 ]
 return `<section class="pace" aria-label="每日時間分配">
  <div class="pace-head"><b>${studyPlan.progressLabel(l,d)}</b><span>${s.priorComplete&&!s.kanaFill?'保留原課表紀錄':t.monthly?'月考另加 90 分鐘':t.quiz>8?'短卷合併作答':'含小測驗與五十音'}　·　${steps(d)} / ${taskCount(d)} 項</span></div>
  <div class="pace-grid">${rows.map(([name,ic,min,action,finished])=>`<button type="button" class="${finished?'pace-done':next?.[0]===name?'pace-next':''}" onclick="${htm(action)}">${icon(finished?'CircleCheck':ic,21)}<b>${name}</b><span>${min} 分鐘</span></button>`).join('')}</div>
 </section>`
}
const datesOf=w=>range(7).map(i=>7*(w-1)+i+1).filter(d=>d<=maxDay())
function weekPanel(){
 let w=weekOf(day),ds=datesOf(w),num=ds.filter(done).length
 return panel(today>=db.start&&w===weekOf(dayNow())?'本週進度':`第 ${w} 週進度`,`<div class="weekday">${ds.map(d=>`<button class="wd ${d===day?'now':''} ${done(d)?'finished':''}" onclick="jump(${d})" title="${md(dateFor(d))} · ${lesson(d).short}" aria-label="${dateFor(d)} 星期${dow(dateFor(d))}${done(d)?'，已完成':''}"><span>${dow(dateFor(d))}</span><strong>${+dateFor(d).slice(-2)}${done(d)?icon('Check',14):''}</strong></button>`).join("")}</div>
 <div class="row split wstats"><span>已完成 <b>${num}</b> / ${ds.length} 天</span><strong>${Math.round(num/ds.length*100)}%</strong></div>${progress(num,ds.length)}${exams.dates(day)?exams.summary(day):""}${lesson().kana&&lesson().r.length<=5?'':`<div class="focusnote"><b>這週練習</b><p>${w===1?'依照時段打招呼，練習道別、道謝與道歉。週末用訊息貼圖複習。':uniq(ds.map(n=>lesson(n)).map(x=>x.sprint?'N5 題型與聽力':x.study?x.goal:x.focus)).join('、')}</p></div>`}`,'CalendarDays',btn('月曆選課','openMonth()','link','CalendarDays','ChevronRight'),'wk')
}
function soundTiles(l){
 if(!l.kana)return `<div data-count="${l.pairs.length}" class="tiles words">${l.pairs.map((p,i)=>`<div class="soundTile wt-card">
  <button class="wt-talk" onclick="playTile(${i})" aria-label="聽發音　${htm(p[0])}"><span lang="ja" class="glyph ${p[0].length>=9?'lengthy':''}">${htm(p[0])}</span><small lang="ja-Latn">${htm(romaji(p[2],p[0]))}</small><span>${htm(p[1])}</span>${icon('Volume2',16)}</button>
  ${wordButton(p,i,false,true)}</div>`).join('')}</div>`
 const cs=l.kana?l.r.map(a=>a[script]):l.pairs.map(p=>p[0])
 return `<div data-count="${cs.length}" class="tiles ${l.kana&&cs.length===3?'three':''} ${l.kana?'':'words'}">${cs.map((c,i)=>`<button class="soundTile ${c.length>1?'long':''}" onclick="${htm(call('playTile',i))}"><span lang="ja" class="glyph ${c.length>=9?'lengthy':''}">${htm(c)}</span><span>${l.kana?l.r[i].r:htm(l.pairs[i][1])}</span>${icon("Volume2",16)}</button>`).join('')}</div>`
}
const playTile=i=>{let l=lesson();speak(l.kana?l.r[i][script]:readVoice(l.pairs[i]),$$('.soundTile')[i])}
function changeScript(k){script=k;goto('home',true)}
function home(){
 let l=lesson(),title=l.heroTitle||l.title,next=dailyNext(day),act=next?.[1]||"goto('lesson')",ds=steps(day),dif=day!==dayNow(),month=db.term
 const preview=today<db.start,legend=l.stage+`　/　第 ${l.no} 課`,head=preview?'預習':dif?'本課':'今日'
 return `${deviceStudy.hint()}${dif?`<div class="row split pre"><span>${dateFor(day)}　星期${dow(dateFor(day))}</span>${btn(preview?'回到第一天':'回到今天','todayGo()','link','RotateCcw')}</div>`:preview?`<div class="row split pre"><span>${db.start.replaceAll('-','/')} 正式開課</span><span>可先預習，進度會保留</span></div>`:''}
 <section class="hero"><span class="landscapeSeal" lang="ja" aria-hidden="true">北海道</span><div class="heroCopy">
 <div class="row kicker"><span>DAY ${n2(day)}</span><i></i>${legend}</div>
 <h1 lang="ja" class="${title.length>=9?'long':''}">${htm(title)}</h1>
 <p>${l.sub}</p>
 <div class="row heroAction">${btn(ds===0?(preview?'開始預習':'開始學習'):!next?'再次複習':'繼續學習',act,'btn mainbtn','','ArrowRight')}<span>${icon('Clock3',17)} ${n5Mock.isMonth(day)?'含月考':''}約 ${studyPlan.minutes(day).total} 分鐘</span></div></div>
 ${views.hero()}</section>
 ${tasks(l)}
 <div class="dash"><div class="stack lessonColumn">
 ${panel(head+'詞語',soundTiles(l)+readingVoice.bar(false),'BookOpen',ext(l.audio,'課本原音'),'cards')}
 ${kanaTrip.banner(day,true)}
 ${japanNotes.link(day)}<div class="taskGroup">${exams.card(day)}${originals.homePanel(l,day)}</div></div>
 <aside class="stack overviewColumn">${weekPanel()}${journal.card()}
 <div class="stack">${panel('留學目標',`<div class="destination"><b>東川町立東川日本語學校</b><small>2028 年 ${month} 月入學　·　一年制</small></div><div class="row split targetFoot"><span><b>JLPT N5</b>　2027/7/4</span>${btn("考試資訊","openGuide('exam')","link","","ChevronRight")}</div>`,'Flag',`<div class="stamp">${brand}<small>HOKKAIDO</small></div>`,'goal')}
 <button class="kanaShortcut" onclick="goto('kana')">${icon('BookOpen',21)}<span class="grow"><b>五十音學習專區</b><small>聽讀、手寫與分組填空　·　${range(15).filter(n=>done(1051+n)).length} / 15</small></span>${icon('ChevronRight',17)}</button>
 ${due().length?panel('錯題複習',`<p>有 ${due().length} 題等你回想，課程與五十音會分開複習。</p>${btn('開始複習','begin("due")','btn','RotateCcw')}`,'Repeat2'):''}</div></aside></div>`
}
function playHomeList(){const l=lesson();speakList(l.kana?l.r.map(a=>a[script]):l.pairs.map(readVoice))}
function planAt(d){
 const target=clamp(isKanaDay(+d)?studySync.resume():+d,1,maxDay())
 const previous=week
 week=weekOf(target)
 goto('plan',false,target)
 if(page!=='plan')week=previous
}
function planWeek(w){week=clamp(+w,1,weekOf(maxDay()));goto("plan",true)}
function plan(planDay){
 let ws=weekOf(maxDay()),ds=datesOf(week),d0=ds[0],last=ds[ds.length-1],num=ds.filter(done).length
 const stages=studyPlan.stages.filter(([d])=>d<=maxDay())
 let rangeTitle=ds=>{let ls=ds.map(d=>lesson(d));return uniq(ls.map((l,i)=>l.kana?(i===0||i===ls.length-1?l.short:''):l.sprint?'N5 題型演練':l.study?l.level+' '+l.no+'｜'+l.title:'東川生活與面試')).filter(Boolean).join(' → ')}
 return wrap("讀書計畫",`<div class="stack">
 ${monthView(planDay)}
 ${panel("到東川的學習進度",`<div class="row phases">${stages.map(([d,t],i)=>btn(`<b>${t}</b><small>${dateFor(d).slice(0,4)}/${md(dateFor(d))} 起</small>`,`planAt(${d})`,last>=d&&d0<(stages[i+1]?.[0]||Infinity)?'phase chosen':'phase')).join('')}</div>
 <p class="helper">《いろどり》入門 18 課共 111 天。第 1、9、12 課各 7 天，其餘各 6 天。接著安排 74 天 N5 練習，初級 1、2 每課 7 天。每日 5～6 組詞卡，另有五十音填空 5 題。${db.start!==defaultStart?' 已依你的起算日重排，正式考期不會跟著移動。':''}</p>`, 'Flag',btn("調整日期","settings()","link","Settings2"))}
 ${panel('',`<div class="row split planhead"><div class="row">${ib("ChevronLeft","上一週","planWeek(week-1)")}<select id="weeks" aria-label="選擇週次" onchange="planWeek(this.value)">${range(ws).map(i=>`<option value="${i+1}" ${week===i+1?'selected':''}>第 ${i+1} 週　${md(dateFor(i*7+1))} – ${md(dateFor(Math.min(maxDay(),i*7+7)))}</option>`).join('')}</select>${ib('ChevronRight','下一週','planWeek(week+1)')}</div>${btn("本週","planAt(dayNow())","outline small")}</div>
 <h3>本週目標　${rangeTitle(ds)}</h3>
 <p class="helper">完成 ${num} / ${ds.length} 天　·　本週約 ${ds.reduce((sum,d)=>sum+studyPlan.minutes(d).total,0)} 分鐘${ds.some(n5Mock.isMonth)?'（含月考 90 分鐘）':''}。同一天的短卷合併作答、分開計分。</p>
 ${progress(num,ds.length)}
 <div class="days">${ds.map(d=>{let l=lesson(d);return `<button class="dayrow ${d===dayNow()?'chosen':''}" onclick="jump(${d})"><div class="date">${md(dateFor(d))}<small>週${dow(dateFor(d))}</small></div><div class="grow"><small>DAY ${n2(d)}　·　${l.stage}</small><b>${l.short}</b><small>${l.pairs.length} 組詞卡 · 五十音 5 題 · 約 ${studyPlan.minutes(d).total} 分鐘</small>${exams.dates(d)?`<small class="ex-note">${exams.dates(d)} · ${exams.list(d).length-exams.pending(d).length}/${exams.list(d).length} 份完成</small>`:""}<span>${l.kana?l.r.map(p=>p.h).join('　'):l.goal}</span></div><span class="muted">${done(d)?'已完成':steps(d)+'/'+taskCount(d)}</span>${icon(done(d)?'CircleCheck':'ChevronRight')}</button>`}).join('')}</div>`,null,null,'calendar')}
 <details class="panel"><summary>查看全部 ${ws} 週的目標</summary>${range(ws).map(i=>`<button class="task" onclick="planWeek(${i+1});document.querySelector('.calendar').scrollIntoView()"><span>第 ${i+1} 週</span><span class="grow">${rangeTitle(datesOf(i+1))}</span>${icon('ChevronRight')}</button>`).join('')}</details></div>`,'每日約 30 分鐘，含聽讀、手寫、五十音五題和小測驗。月底另加 90 分鐘模擬月考。從 '+db.start+' 到 '+dateFor(maxDay())+'，共 '+maxDay()+' 天。點選任一天就可以預習或補課。')
}
