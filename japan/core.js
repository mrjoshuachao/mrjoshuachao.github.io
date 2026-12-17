const brand=`<svg viewBox="0 0 58 48" width="52" height="44" aria-hidden="true"><circle cx="37" cy="14" r="11" fill="#e4704d"/><path fill="#206660" d="m2 34 18-25 11 15 6-7 19 19-18-3-8 4-12-5z"/><path fill="#fffaf0" d="M13 23l7-10 8 11-6-3-2 4-3-4zm19 3 5-6 7 8-7-3-3 3z"/><path d="M5 38q10-4 22 2 12-6 25-1M14 42q9 0 13 3 7-4 16-3" stroke="#206660" fill="none" stroke-width="2.3" stroke-linecap="round"/></svg>`
const fox=`<svg viewBox="0 0 52 52" width="39" height="39" aria-hidden="true"><circle cx="26" cy="26" r="25" fill="#f4e8d0"/><path d="M10 21 9 7Q15 8 21 15L31 15Q39 8 43 7L42 22 47 31Q38 40 26 44 12 40 5 31Z" fill="#de8043"/><path d="M11 11 13 21 18 16ZM41 11 34 16 39 21Z" fill="#884735"/><path d="M5 31q10-5 21 6 11-11 21-6-13 13-21 13T5 31" fill="ivory"/><g fill="#233d38"><ellipse cx="17" cy="27" rx="1.8" ry="2.2"/><ellipse cx="35" cy="27" rx="1.8" ry="2.2"/><path d="M22 35Q26 33 30 35L26 39Z"/></g></svg>`
const navs=[['home','House','今日學習'],['plan','CalendarDays','讀書計畫'],['kana','BookOpen','五十音表'],['review','BookMarked','錯題本'],['guide','GraduationCap','留學指南']]
function header(){
 clearTimeout(timer); $("#toast").classList.remove("show");let on=isKanaDay(day)?'kana':['lesson','write','result','quiz'].includes(page)?'home':page
 return `<header><div class="bound top"><button class="brand" onclick="todayGo()">${brand}<b>東川日和</b></button>
 <nav>${navs.map(([k,ic,t])=>btn(t, k==='home'?'todayGo()':k==='plan'?'planAt(day)':`goto('${k}')`,on===k?'active':'',ic)).join('')}</nav>
 <div class="row options">${studySync.badge()}${ib("Bell","考試與報名提醒","showNotices()",`ib bell ${db.seen?'':'dot'}`)}<span></span><button class="user" onclick="settings()" title="學習設定與備份" aria-label="學習設定與備份">${fox}${icon('ChevronDown',15)}</button></div></div></header>`
}
function goto(p,keep=false){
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
 page=p
 const content={home:home,plan:plan,kana:chart,review:review,guide:guide,lesson:readPage,write:writePage,quiz:quizPage,result:resultPage}[p]()
 app.innerHTML=header()+`<main class="bound ${p}">${failed?'<div class="notice">進度暫時無法保存。請從右上角設定匯出備份。</div>':''}${content}</main><footer class="bound"><span>東川日和　·　北海道留學手帳</span><div class="row">${btn("語音設定","readingVoice.open()","link","AudioLines")}${btn("考題出處","openPaperIndex()","link","FileText")}${btn("iPad 使用方式","ipadHelp()","link","Tablet")}${btn("教材來源","credits()","link","LibraryBig")}${btn("設定與備份","settings()","link","Settings")}</div></footer>`
 markJapanese(app)
 if(!keep)window.scrollTo(0,0)
 if(p==="write")mountWrite()
 if(p==="quiz")mountQuestion()
}
function lightbox(title,body){halt();document.body.append($('#toast'));modal.innerHTML=`<div class="dialogContent"><div class="row split"><h2>${title}</h2>${ib("X","關閉","closeBox()")}</div>${body}</div>`;markJapanese(modal);if(!modal.open)modal.showModal();modal.scrollTop=0}
function closeBox(){modal.close();halt()}
modal.addEventListener('click',e=>{if(e.target===modal)closeBox()})
modal.addEventListener('close',()=>{if(modal.open)return;document.body.append($('#toast'));if(page==='kana'&&board){board.destroy();board=null}halt()})
function titlebar(){
 if(isKanaDay(day))return `<div class="row split pre">${btn('五十音專區',"goto('kana')","link","ArrowLeft")}<span>第 ${kanaUnit(day)} 組 · ${rows[kanaUnit(day)-1][2]}</span></div>`
 return `<div class="row split pre">${btn("課程首頁","goto('home')","link","ArrowLeft")}<span>第 ${weekOf(day)} 週　 /　 DAY ${n2(day)}　 ·　${md(dateFor(day))}（${dow(dateFor(day))}）</span></div>`}
const ctasks=l=>[['read','Headphones',l.kana?'聽音跟讀':l.focus,l.kana?'聽日語發音，用圖像聯想記住字形':l.goal,12,'lesson'],['write','PencilLine','手寫練習',l.kana?'跟著筆順描寫，再試著默寫':'從今天的詞語中，練習手寫假名',10,'write'],['quiz','ClipboardCheck','每日小測驗',`聽辨、選擇與手寫，交卷後逐題解析${dueFor(day).length?' · 含錯題回顧':''}`,8,'quiz']]
function tasks(l){
 return panel(day===dayNow()?'今日任務':'課程任務',ctasks(l).map(([key,ic,label,detail,n,to],i)=>`<button class="task" onclick="${to==='quiz'?'begin()':`goto('${to}')`}"><span class="taskicon c${i}">${icon(ic,23)}</span><span class="grow"><b>${label}</b><small>${detail}</small></span><span class="mins">${n} 分鐘</span>${status(day)[key]?icon("CircleCheck",22):icon('ChevronRight',18)}</button>`).join(''),'ListChecks',`<span class="muted">${steps(day)} / 3 完成</span>`,'tasks')
}
const datesOf=w=>range(7).map(i=>7*(w-1)+i+1).filter(d=>d<=maxDay())
function weekPanel(){
 let w=weekOf(day),ds=datesOf(w),num=ds.filter(done).length
 return panel(w===weekOf(dayNow())?'本週進度':`第 ${w} 週進度`,`<div class="weekday">${ds.map(d=>`<button class="wd ${d===day?'now':''} ${done(d)?'finished':''}" onclick="jump(${d})" title="${md(dateFor(d))} · ${lesson(d).short}"><span>${dow(dateFor(d))}</span><strong>${done(d)?icon('Check',18):+dateFor(d).slice(-2)}</strong></button>`).join("")}</div>
 <div class="row split wstats"><span>已完成 <b>${num}</b> / ${ds.length} 天</span><strong>${Math.round(num/ds.length*100)}%</strong></div>${progress(num,ds.length)}${lesson().kana&&lesson().r.length<=5?'':`<div class="focusnote"><b>這週練習</b><p>${w===1?'依照時段打招呼，練習道別、道謝與道歉。週末用訊息貼圖複習。':uniq(ds.map(n=>lesson(n)).map(x=>x.sprint?'N5 題型與聽力':x.study?x.goal:x.focus)).join('、')}</p></div>`}`,'CalendarDays',btn('月曆選課','openMonth()','link','CalendarDays','ChevronRight'),'wk')
}
function soundTiles(l){
 const cs=l.kana?l.r.map(a=>a[script]):l.pairs.map(p=>p[0])
 return `<div data-count="${cs.length}" class="tiles ${l.kana&&cs.length===3?'three':''} ${l.kana?'':'words'}">${cs.map((c,i)=>`<button class="soundTile ${c.length>1?'long':''}" onclick="${htm(call('playTile',i))}"><span lang="ja" class="glyph ${c.length>=9?'lengthy':''}">${htm(c)}</span><span>${l.kana?l.r[i].r:htm(l.pairs[i][1])}</span>${icon("Volume2",16)}</button>`).join('')}</div>`
}
const playTile=i=>{let l=lesson();speak(l.kana?l.r[i][script]:readVoice(l.pairs[i]),$$('.soundTile')[i])}
function changeScript(k){script=k;goto('home',true)}
function home(){
 let l=lesson(),title=l.heroTitle||l.title,p=status(day),act=!p.read?"goto('lesson')":!p.write?"goto('write')":!p.quiz?"begin()":"goto('lesson')",ds=steps(day),dif=day!==dayNow(),month=db.term
 const legend=l.kana?l.stage:l.stage+`　/　第 ${l.no} 課`,head=dif?'本課':"今日"
 return `${dif?`<div class="row split pre"><span>${dateFor(day)}　星期${dow(dateFor(day))}</span>${btn('回到今天','todayGo()','link','RotateCcw')}</div>`:''}
 <section class="hero"><div class="heroCopy">
 <div class="row kicker"><span>DAY ${n2(day)}</span><i></i>${legend}</div>
 <h1 lang="ja" class="${title.length>=9?'long':''}">${htm(title)}</h1>
 <p>${l.sub}</p>
 <div class="row heroAction">${btn(ds===0?'開始學習':ds===3?'再次複習':'繼續學習',act,'btn mainbtn','','ArrowRight')}<span>${icon('Clock3',17)} 約 30 分鐘</span></div></div>
 ${views.hero()}</section>
 <div class="dash"><div class="stack lessonColumn">
 ${panel(head+'詞語',soundTiles(l)+readingVoice.bar(false),'BookOpen',ext(l.audio,'課本原音'),'cards')}
 <div class="taskGroup">${tasks(l)}${originals.homePanel(l,day)}</div></div>
 <aside class="stack overviewColumn">${weekPanel()}
 <div class="stack">${panel('留學目標',`<div class="destination"><b>東川町立東川日本語學校</b><small>2028 年 ${month} 月入學　·　一年制</small></div><div class="row split targetFoot"><span><b>JLPT N5</b>　2027/7/4</span>${btn("考試資訊","openGuide('exam')","link","","ChevronRight")}</div>`,'Flag',`<div class="stamp">${brand}<small>HOKKAIDO</small></div>`,'goal')}
 <button class="kanaShortcut" onclick="goto('kana')">${icon('BookOpen',21)}<span class="grow"><b>五十音學習專區</b><small>自由練習聽讀與手寫　·　${range(15).filter(n=>done(1051+n)).length} / 15</small></span>${icon('ChevronRight',17)}</button>
 ${due().length?panel('錯題複習',`<p>有 ${due().length} 題等你回想，課程與五十音會分開複習。</p>${btn('開始複習','begin("due")','btn','RotateCcw')}`,'Repeat2'):''}</div></aside></div>`
}
function playHomeList(){const l=lesson();speakList(l.kana?l.r.map(a=>a[script]):l.pairs.map(readVoice))}
function planAt(d){week=weekOf(isKanaDay(+d)?studySync.resume():+d);goto('plan')}
function planWeek(w){week=clamp(+w,1,weekOf(maxDay()));goto("plan",true)}
function plan(){
 let ws=weekOf(maxDay()),ds=datesOf(week),d0=ds[0],last=ds[ds.length-1],num=ds.filter(done).length
 let stages=[[1,'入門 A1'],[127,'N5 複習'],[201,'初級 1'],[327,'初級 2'],[453,'東川行前會話']].filter(([d])=>d<=maxDay())
 let rangeTitle=ds=>{let ls=ds.map(d=>lesson(d));return uniq(ls.map((l,i)=>l.kana?(i===0||i===ls.length-1?l.short:''):l.sprint?'N5 題型演練':l.study?l.level+' '+l.no+'｜'+l.title:'東川生活與面試')).filter(Boolean).join(' → ')}
 return wrap("讀書計畫",`<div class="stack">
 ${monthView()}
 ${panel("到東川的學習進度",`<div class="row phases">${stages.map(([d,t],i)=>btn(`<b>${t}</b><small>${dateFor(d).slice(0,4)}/${md(dateFor(d))} 起</small>`,`planAt(${d})`,last>=d&&d0<(stages[i+1]?.[0]||Infinity)?'phase chosen':'phase')).join('')}</div>
 <p class="helper">每週從計畫第一天起算。第一天從《いろどり》入門第 1 課開始，每週學一課。五十音在「五十音表」隨時加練。日檢前用官方練習題查漏補缺，拿到證書後繼續練生活日語。${db.start!=='2026-12-17'?' 已依你的起算日重排，正式考期不會跟著移動。':''}</p>`, 'Flag',btn("調整日期","settings()","link","Settings2"))}
 ${panel('',`<div class="row split planhead"><div class="row">${ib("ChevronLeft","上一週","planWeek(week-1)")}<select id="weeks" aria-label="選擇週次" onchange="planWeek(this.value)">${range(ws).map(i=>`<option value="${i+1}" ${week===i+1?'selected':''}>第 ${i+1} 週　${md(dateFor(i*7+1))} – ${md(dateFor(Math.min(maxDay(),i*7+7)))}</option>`).join('')}</select>${ib('ChevronRight','下一週','planWeek(week+1)')}</div>${btn("本週","planAt(dayNow())","outline small")}</div>
 <h3>本週目標　${rangeTitle(ds)}</h3>
 <p class="helper">完成 ${num} / ${ds.length} 天　·　預計 ${ds.length*30} 分鐘　·　聽讀 12 分、練字 10 分、測驗與訂正 8 分</p>
 ${progress(num,ds.length)}
 <div class="days">${ds.map(d=>{let l=lesson(d);return `<button class="dayrow ${d===dayNow()?'chosen':''}" onclick="jump(${d})"><div class="date">${md(dateFor(d))}<small>週${dow(dateFor(d))}</small></div><div class="grow"><small>DAY ${n2(d)}　·　${l.stage}</small><b>${l.short}</b><span>${l.kana?l.r.map(p=>p.h).join('　'):l.goal}</span></div><span class="muted">${done(d)?'已完成':steps(d)+'/3'}</span>${icon(done(d)?'CircleCheck':'ChevronRight')}</button>`}).join('')}</div>`,null,null,'calendar')}
 <details class="panel"><summary>查看全部 ${ws} 週的目標</summary>${range(ws).map(i=>`<button class="task" onclick="planWeek(${i+1});document.querySelector('.calendar').scrollIntoView()"><span>第 ${i+1} 週</span><span class="grow">${rangeTitle(datesOf(i+1))}</span>${icon('ChevronRight')}</button>`).join('')}</details></div>`,'每天 30 分鐘，從 '+db.start+' 到 '+dateFor(maxDay())+'，共 '+maxDay()+' 天。點選任一天就可以預習或補課。')
}
