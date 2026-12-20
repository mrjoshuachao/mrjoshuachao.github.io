// A fixed selection per study day keeps dates, retries, and device restores in sync.
window.kanaTrip=(()=>{
 const fill=q=>q?.game==='fill'
 const curr=()=>quiz.questions[quiz.i]
 const active=()=>fill(quiz?.questions[quiz.i])
 const kanaType=g=>g==='ー'?'長音符號':kata(g)===g?'片假名':'平假名'
 const english={ゲーム:'Game',バス:'Bus',カメラ:'Camera',テレビ:'Television',コーヒー:'Coffee',ミルク:'Milk',タクシー:'Taxi',ノート:'Notebook',ホテル:'Hotel',ケーキ:'Cake',コンビニ:'Convenience store',スマホ:'Smartphone',アイス:'Ice cream',レジ:'Cash register',トイレ:'Toilet',スーパー:'Supermarket',チケット:'Ticket',エアコン:'Air conditioner',ハンバーガー:'Hamburger',スプーン:'Spoon',サラダ:'Salad',カレー:'Curry',ラジオ:'Radio',エレベーター:'Elevator',バター:'Butter',ピアノ:'Piano',パン:'Bread',チーズ:'Cheese',マスク:'Mask',カレンダー:'Calendar',テーブル:'Table',メニュー:'Menu',ギター:'Guitar',ペン:'Pen',ピザ:'Pizza',ジュース:'Juice',サッカー:'Soccer',テニス:'Tennis',トマト:'Tomato',ヨーグルト:'Yogurt',チョコ:'Chocolate'}
 const topics=('日常問候 課堂會話 初次見面 認識朋友 飲食喜好 餐廳點餐 房間設備 找人問路 日常作息 工作用品 休閒興趣 邀約朋友 大眾運輸 街頭問路 商店採買 結帳付款 休閒活動 週末出遊 '+
  '生活與工作 興趣喜好 季節變化 天氣預報 居住環境 指路問路 朋友聚會 休閒活動 日語學習 社區課程 購買食材 午餐時間 工作進度 請假休息 看病買藥 健康管理 收送禮物 挑選禮物 '+
  '初到日本 人物介紹 餐廳用餐 飲食習慣 旅遊安排 觀光旅行 戶外活動 祭典攤位 節日習俗 穿搭禮儀 商店會員 家電採買 公共設施 理髮美容 節能生活 地震防災 學習心得 未來規劃').split(' ')
 const special={ゲーム:'電玩店',おにぎり:'便利商店',バス:'公車站',すし:'壽司店',カメラ:'電器行',コーヒー:'咖啡店',パン:'麵包店',アイス:'冰品店'}
 // Only custom plans starting before 2027 can exceed 639 days. Extend those
 // with another letter of earlier words, never the same gap or exercise.
 let extension
 function longerPlan(){
  if(extension)return extension
  extension=[]
  for(const [word,r,zh,src,j,scene] of lifeWords){
   const k=[...hira(r)].findIndex((c,i)=>i!==j&&kanaData(c)&&!/[をぢづはへあいうえお]/.test(c)&&!/[ゃゅょぁぃぅぇぉ]/.test(hira(r[i+1]||'')))
   if(k>=0)extension.push([word,r,zh,src,k,scene])
  }
  return extension
 }
 function question(item,d){
  const [word,reading,zh,src,gap,scene]=item
  const answer=reading.slice(gap,gap+(d===1063?2:1))
  const cue=kanaData(answer)?.r||({'っ':'促音','ッ':'促音','ー':'長音'})[answer]
  const prompt=reading.slice(0,gap)+'＿'+reading.slice(gap+answer.length)
  const tip=answer==='ー'?'把前面的母音拉長一拍。':hira(answer)==='っ'?'下一個子音前停一拍，記得用小字。':
   cue+' 寫成'+kanaType(answer)+'「'+answer+'」。'+(answer.length===2?'拗音的小字要縮小，兩個字合念一拍。':'')
  return {day:d,id:'kf:'+reading+':'+gap,type:'letter',game:'fill',word,reading,zh,src,gap,answer,cue,prompt,
    scene:special[word]||scene||topics[src-1]||'日本生活',sound:reading,options:[answer],
    why:tip+'「'+word+'」的意思是「'+zh+'」'+(english[word]?'（'+english[word]+'）':'')+'。'}
 }
 function paper(d){
  const row=isKanaDay(d),offset=((row?kanaUnit(d):d)-1)*5
  if(!Number.isInteger(offset)||offset<0||!row&&d>maxDay())return []
  const data=row?rowWords:lifeWords
  return range(5).map(i=>question(data[offset+i]||longerPlan()[offset+i-data.length],d))
 }
 function start(d=day){
  if(n5Mock.active())return
  const row=isKanaDay(d)
  if(!row&&(!Number.isInteger(d)||d<1||d>maxDay()))return
  if(page==='quiz'&&quiz&&!confirm('要結束目前測驗並開始生活填空嗎？'))return
  quiz={day:d,kind:row?'daily':'challenge',trip:row?'row':'fill',questions:paper(d),answers:[],i:0,date:today}
  day=d
  if(!row){week=weekOf(d);rememberDay(d)}
  goto('quiz')
 }
 function banner(d,compact=false){
  const score=status(d).kanaFill,date=dateFor(d)
  const title=score?'再練一次':'開始填空'
  return `<section class="kf-banner${compact?' kf-home':''}"><div class="kf-store">${snackArt('store')}</div>
  <div class="kf-intro"><small>${md(date)}　·　五十音每日五題 · ${studyPlan.minutes(d).fill} 分鐘</small><h2>日本生活填空</h2>
  <p>${score?'已完成，答對 '+score.right+' / 5 題':'看羅馬拼音，補上生活詞裡的假名。'}</p></div>
  <div class="kf-go">${btn(title,call('kanaTrip.start',d),'btn','','ArrowRight')}
  ${btn('換日期',call('planAt',d),'link small','CalendarDays')}</div></section>`
 }
 function source(q){
  if(!fill(q))return ''
  const lessonRef=IRODORI[q.src-1],note=japanIssues[-q.src-1]
  const ref=lessonRef?ext(lessonRef.url,'《いろどり》'+lessonRef.level+' 第 '+lessonRef.no+' 課'):
   note?ext(note[7],'日本小知識 · '+note[1]):ext('https://jisho.org/search/'+encodeURIComponent(q.word),'查日文詞典')
  return `<div class="kf-source">${ref}<span>本站自編填空 · ${ext(KP,'假名表')}</span></div>`
 }
 function picture(q){
  const art={おにぎり:'rice',すし:'sushi',コーヒー:'coffee',カレー:'curry',アイス:'ice',ケーキ:'cake',ラーメン:'noodles',コンビニ:'store',パン:'bread',ミルク:'milk',魚:'fish',お茶:'tea',団子:'dango',お団子:'dango'}
  if(q.word==='ゲーム')return `<svg viewBox="0 0 120 110" aria-hidden="true" stroke="#532f24" stroke-width="3" stroke-linejoin="round">
   <ellipse cx="60" cy="94" rx="45" ry="6" fill="#cca675" opacity=".4" stroke="none"/>
   <path d="M58 41C34 6 104 29 75 6" fill="none"/><path d="M29 32Q16 33 12 54L6 80Q6 99 24 90L41 74H78L96 90Q114 99 114 80L108 54Q104 32 91 32Z" fill="#447062"/>
   <rect x="12" y="31" width="96" height="41" rx="20" fill="#ffe2ad"/><path fill="#653d2c" d="M28 40h8v8h8v8h-8v8h-8v-8h-8v-8h8Z"/>
   <circle cx="80" cy="56" r="6" fill="#bb432f"/><circle cx="94" cy="47" r="6" fill="#dc8845"/><path d="M49 59h8m4 0h8M20 21l6 4m5-14 2 9m63-3-4 7" stroke-linecap="round"/></svg>`
  if(art[q.word])return snackArt(art[q.word])
  return '<img src="./kita.svg" alt="">'
 }
 function keys(q){
  const k=kata(q.answer)===q.answer?'k':'h'
  const glyphs=base.map(p=>p[k]).concat(kanaRows.slice(10,12).flat().map(p=>p[k]),[...(k==='k'?'ャュョッー':'ゃゅょっー')])
  return `<details class="kf-keys"><summary>沒有日文鍵盤？點這裡選字</summary><div lang="ja">${glyphs.map(c=>btn(c,call('kanaTrip.key',c),'kf-key')).join('')}</div></details>`
 }
 function key(c){
  const el=$('#kf-input'),q=curr()
  el.value=q.answer.length===2&&el.value.length===1?el.value+c:c
  edit(el)
  if(el.value.length===q.answer.length){
   $('.kf-keys').open=false
   el.scrollIntoView({block:'center',behavior:'instant'})
  }
 }
 function edit(el){
  quiz.entry=el.value.normalize('NFKC').replace(/[^ぁ-ゖァ-ヶー]/gu,'').slice(0,2)
  deviceStudy.saveDraft()
 }
 function toggle(){
  quiz.pen=!quiz.pen
  goto('quiz',true)
 }
 function submit(skip=false){
  if(!active()||quiz.answers[quiz.i])return
  const q=curr(),el=$('#kf-input')
  let value,feedback='',img
  if(skip)value='未作答'
  else if(quiz.pen){
   if(!board?.hasInk())return msg('請先在方格裡寫下假名。')
   const g=board.grade()
   value=g.pass?q.answer:'筆跡需修正';feedback=g.reason;img=board.snapshot(128)
  }else{
   value=el.value.trim().normalize('NFKC')
   if(!/^[ぁ-ゖァ-ヶー]+$/.test(value)||value.length!==q.answer.length){
    msg('請填入 '+q.answer.length+' 個假名。可展開下方的假名鍵盤。');return
   }
   if(value!==q.answer){
    const r=kanaData(value)?.r
    feedback=hira(value)===hira(q.answer)?'讀音相同，這一格要用'+kanaType(q.answer)+'。':
     r?'你填的「'+value+'」讀 '+r+'。':'留意字的大小、濁點和長音符號。'
   }
  }
  // Keep the answer in the same validated format as existing review drafts.
  if(!q.options.includes(value))q.options.push(value)
  quiz.answers[quiz.i]={value,correct:value===q.answer,feedback,img}
  delete quiz.entry
  if(quiz.questions[quiz.i+1]?.answer.length!==1)quiz.pen=false
  goto('quiz')
 }
 function wordLine(q,answered){
  const [l,r]=q.prompt.split('＿')
  const middle=answered?'<b>'+htm(q.answer)+'</b>':quiz.pen?'<span class="kf-empty"></span>':
   `<input id="kf-input" lang="ja" aria-label="填入${kanaType(q.answer)} ${htm(q.cue)}" autocomplete="off" autocapitalize="off" spellcheck="false" value="${htm(quiz.entry||'')}" oninput="if(!event.isComposing)kanaTrip.edit(this)" oncompositionend="kanaTrip.edit(this)">`
  return `<div class="kf-line" lang="ja" style="--count:${q.reading.length+1}">${htm(l)}<span class="kf-slot${q.answer.length===2?' kf-pair':''}">${middle}<small lang="ja-Latn">${htm(q.cue)}</small></span>${htm(r)}</div>`
 }
 function view(){
  const q=curr(),{i,answers,questions,pen}=quiz,a=answers[i],row=quiz.trip==='row'
  const caption=q.retest?'錯題回顧':row?unitName(quiz.day):md(dateFor(quiz.day))+'　·　五題約 '+studyPlan.minutes(quiz.day).fill+' 分鐘'
  const exit=q.retest?'review':row?'kana':'home'
  const spell=q.word===q.reading?'':`<b lang="ja">${htm(q.word)}</b>　`
  const englishLabel=english[q.word]?' <span lang="en">('+english[q.word]+')</span>':''
  const hand=KanaPad.supports(q.answer)
  const feedback=a?`<section class="kf-result" role="status">
   <h2 class="${a.correct?'green':'orange'}">${a.correct?'答對了！':a.value==='未作答'?'一起記住這個詞':'再看一次'} </h2>
   <div class="kf-meaning">${spell}${htm(q.zh)}${englishLabel}</div>
   ${!a.correct?'<p>你的答案　<b lang="ja">'+htm(a.value)+'</b>　正解　<b lang="ja">'+htm(q.answer)+'</b></p>':''}
   <p>${htm(a.feedback||'')} ${htm(q.why.split('「'+q.word+'」的意思')[0])}</p>
   ${a.img?inkCompare(q,a):''}
   <div class="row center">${voice(q.sound,'聽整個詞','outline')}${btn(i===questions.length-1?'交卷看成績':'下一題','nextQ()','btn','','ArrowRight','id="next"')}</div>
  </section>`:''
  return `<div class="quizwrap kf-wrap"><div class="row split pre">${btn('離開練習',call('goto',exit),'link','ArrowLeft')}<span>${caption}</span></div>
   <section class="panel kf-card"><div class="row split"><h2>日本生活填空</h2><b>${i+1} / ${questions.length}</b></div>
   ${progress(i+Number(!!a),questions.length)}
   <form id="kf-form" onsubmit="event.preventDefault();kanaTrip.submit()">
   <div class="kf-sign"><div class="kf-art">${picture(q)}</div><div><small>日本生活</small><strong>${htm(q.scene)}</strong></div></div>
   ${wordLine(q,!!a)}
   ${a?'':`<div class="row center kf-mode"><b>${pen?'寫下':'填入'}${kanaType(q.answer)}${q.answer.length===2?'（兩字一拍）':''}</b>
    ${voice(q.sound,'聽發音','link small')}${hand?btn(pen?'切換鍵盤':'用手寫','kanaTrip.toggle()','link small',pen?'Undo2':'PenLine'):''}</div>
    ${pen?inkBoard(false):keys(q)}
    <div class="row center kf-submit">${btn('還不會','kanaTrip.submit(true)','link')}${btn('確認答案','kanaTrip.submit()','btn','Check','','id="kf-check"')}</div>`}
   </form>
   ${feedback}${a?source(q):''}</section></div>`
 }
 function correction(q,a){
  return `<div class="row compare"><span class="${a.correct?'green':'orange'}">你的答案　<b lang="ja">${htm(a.value)}</b></span><span>正解　<b lang="ja">${htm(q.answer)}</b></span>${voice(q.sound)}</div>
   ${inkCompare(q,a)}<p>${htm(a.feedback||'')} ${htm(q.why)}</p>`
 }
 function inkCompare(q,a){
  if(!/^data:image\/png;base64,[a-z0-9+/=]+$/i.test(a.img))return ''
  return `<div class="kf-ink-pair"><img alt="作答筆跡" src="${a.img}"><div>${KanaPad.diagram(q.answer)}</div></div>`
 }
 function mount(){
  const form=$('#kf-form')
  for(const b of form.querySelectorAll('button'))b.type='button'
  if(quiz.answers[quiz.i])return
  if(quiz.pen&&KanaPad.supports(curr().answer))setInk(curr().answer,false)
  const el=$('#kf-input')
  if(el)el.addEventListener('keydown',e=>{
   if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229){e.preventDefault();submit()}
  })
 }
 // Keep corrections from retired activities readable in saved reports.
 function photoCard(q){
  const p=q.photo&&kanaPhotos.find(p=>p.word===q.photo)
  if(!p)return ''
  const [x,y,w,h]=p.box
  return `<figure class="kt-photo"><div class="kt-lens"><img alt="${htm(p.scene)}" src="./${p.file}"><span class="kt-region" style="left:${x}%;top:${y}%;width:${w}%;height:${h}%"></span></div>
   <figcaption>${ext(p.url,p.title)} · ${htm(p.author)} · ${ext(p.licenseUrl,p.license)}</figcaption></figure>`
 }
 function result(r){
  if(!['fill','row'].includes(r.trip))return ''
  const next=r.d+1,row=r.trip==='row'
  return `<section class="panel kf-list"><h2>這次學到的五個詞</h2>${r.items.map(({q,a})=>`<div class="row"><b class="${a.correct?'green':'orange'}">${a.correct?'✓':'✕'}</b><div class="grow"><b lang="ja">${htm(q.word)}</b>　${htm(q.zh)} ${english[q.word]||''}<small lang="ja">${htm(q.reading)}</small></div>${voice(q.sound)}</div>`).join('')}
    <div class="row center">${btn('五十音表',"goto('kana')",'outline','BookOpen')}${next<=(row?1065:maxDay())?btn(row?'下一組':'下一天的五題',call('kanaTrip.start',next),'btn','','ArrowRight'):''}</div></section>`
 }
 return {active,fill,paper,start,banner,view,mount,submit,key,edit,toggle,source,result,photoCard,correction,label:q=>fill(q)?'日本生活填空':'五十音複習'}
})()
