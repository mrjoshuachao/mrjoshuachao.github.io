// Games share the paper, draft, scoring and spaced review mechanisms with the regular course.
window.kanaTrip=(()=>{
 const names={find:'招牌找字',fish:'聽音撈金魚',photo:'實景尋寶',match:'結緣繪馬',spell:'點心拼盤',beat:'太鼓節拍',ink:'手寫御守'}
 const active=()=>!!quiz?.questions[quiz.i]?.game
 const curr=()=>quiz.questions[quiz.i]
 const parts=s=>s.match(/.[ゃゅょャュョァィゥェォ]?/gu)||[]
 const pick=a=>mix(a)[0]
 const localWord=q=>kanaStops.flat().find(w=>w.word===q.word)
 const orig=q=>kanaPhotos.find(p=>p.word===q.photo)
 const target=g=>g==='ー'?'長音符號':g==='ッ'?'表示停一拍的小 tsu':kanaData(g)?.r||romaji(g,g).toLowerCase()
 const mascot='<img class="kt-fox" src="./kita.svg" alt="揮手的小狐">'
 const prizes='noodles curry sushi goldfish rice tea milk fruit snack bread fish dango ice cake lantern'.split(' ')
 function banner(d){
  const n=kanaUnit(d),earned=prizes.filter((_,i)=>status(1051+i).souvenir).length
  return `<section class="kt-banner"><div class="kt-street">${snackArt('lantern')}${mascot}${snackArt('lantern')}</div>
   <div class="kt-copy"><span>第 ${n2(n)} 站　·　七關集一枚章</span><h2>小狐的假名商店街</h2>
   <p>撈金魚、敲太鼓，跟著小狐在日本街頭找假名。</p>
   <div class="row">${btn('出發闖關',`openKanaUnit(${d},'quiz')`,'btn','Flag','ArrowRight')}${btn('實景尋寶',`kanaTrip.start(${d},true)`,'outline','Search')}</div></div>
   <div class="kt-pass">${btn(`集章冊　${earned} / 15`,'kanaTrip.book()','link','BookMarked')}${btn('玩法與出處','kanaTrip.about()','link','BookOpen')}</div></section>`
 }
 function about(){
  lightbox('商店街探險指南',`${mascot}<p>選好上方的假名組別，按「出發闖關」。找出店名裡的聲音，撈起同音金魚，在真實照片找到文字，把寫著平、片假名的繪馬配對，拼出商品名，打出音拍，最後寫一張御守。</p>
   <p>完成七關並交卷就能收集這一站的印章。繪馬以第一次配對計分，答錯可以慢慢配完。錯題排進下一次到期複習。只想看照片時，選「實景尋寶」連玩三張，不影響課程進度。</p>
   <h3>學習方法與素材</h3><p>以 ${ext(KP,'《いろどり》假名表')} 的假名為範圍。遊戲設計參考 ${ext('https://www.jpf.go.jp/j/kansai/clip/kanamemoryhint/','國際交流基金的圖像聯想')}、${ext('https://jp.ikuchannel.com/practice','Iku 老師的配對練習')} 與 ${ext('https://learnaboutjapan.com/katakana/','生活招牌辨讀')}。</p><p>插圖題取材自店家官網，實景題使用 Wikimedia Commons 授權照片。每題附個別出處。這裡是自編練習，不列入日檢考古題。</p>`)
 }
 function book(){
  lightbox('小狐的集章冊',`<p>每一站都藏著不同的圖章。選一站開始探險！</p><div class="kt-stamps">${prizes.map((art,i)=>{
   const d=i+1051,on=status(d).souvenir
   return btn(`${on?snackArt(art):'<i>？</i>'}<b>第 ${n2(i+1)} 站</b>`, `openKanaUnit(${d},'quiz')`,'kt-stamp'+(on?' earned':''))
  }).join('')}</div>`)
 }
 function freshOrder(seq){
  const shuffled=mix(seq)
  if(shuffled.join('')===seq.join(''))shuffled.push(shuffled.shift())
  return shuffled
 }
 function newQ(day,game,prompt,answer,why,data={}){
  return {day,game,prompt,answer,why,id:`kt:${game}:${data.word||answer}`,type:'letter',options:[answer],...data}
 }
 function selectPhoto(d,kind){
  const pool=kanaPhotos.filter(p=>!kind||p.kind===kind)
  const seen=db.history.flatMap(r=>r.items.map(x=>x.q.photo)).filter(Boolean)
  const rank=p=>seen.includes(p.word)?seen.indexOf(p.word):Infinity
  const p=mix(pool).sort((a,b)=>rank(b)-rank(a))[0]
  return newQ(d,'photo',`在照片裡點出「${p.word}」的位置`,p.word,`${p.hint} ${p.why}`,{photo:p.word,sound:p.word,options:[p.word,'點到其他位置']})
 }
 function paper(d){
  const n=kanaUnit(d),pool=mix(n===15?base:n===14?[...'こひのときぷ'].map(kanaData):lesson(d).r)
  const visits=db.history.filter(r=>r.d===d&&r.kind==='daily'&&r.trip).length
  const [a,b,c]=cycle(kanaStops[n-1],visits%3,3)
  const p=pool[0],items=pool.slice(0,3),targetLetter=p[modeK],m=parts(c.word)
  const fish=pool.slice(0,4).map(t=>t[modeK]),tiles=parts(a.word)
  const ink=makePaper(d).filter(q=>q.type==='ink')
  const finish=ink.find(q=>modeK==='h'?hira(q.answer)===q.answer:kata(q.answer)===q.answer)||ink[0]
  const qs=[
   newQ(d,'find',`在「${a.zh}」裡，點出 ${target(a.focus)}`,a.focus,a.tip,{options:uniq(tiles),word:a.word,sound:a.reading,tiles}),
   newQ(d,'fish','聽一聽，撈起讀這個音的金魚',targetLetter,`${p.h}／${p.k} 讀 ${p.r==='wo'?'o（記作 wo）':p.r}。${kanaData(p.h)?.memo||rows[p.row][3]}`,{type:'sound',sound:p.h,options:mix(fish),hints:Object.fromEntries(fish.map(x=>[x,`你撈到的 ${x} 標作 ${kanaData(x).r}。`]))}),
   selectPhoto(d),
   newQ(d,'match','把同音的平假名與片假名結成對',items.map(t=>t.h+'・'+t.k).join('　'),items.map(t=>`${t.h} 與 ${t.k} 都讀 ${t.r==='wo'?'o':t.r}`).join('，')+'。',{type:'pair',left:items.map(t=>t.h),right:freshOrder(items.map(t=>t.k))}),
   newQ(d,'spell',`聽發音，把「${b.zh}」的招牌拼回去`,b.word,`${parts(b.word).join(' → ')}。${b.tip}`,{type:'word',word:b.word,sound:b.reading,tiles:freshOrder(parts(b.word))}),
   newQ(d,'beat',`「${c.word}」有幾拍？`,m.length+' 拍',`${m.join('・')}，一共 ${m.length} 拍。${c.tip}`,{word:c.word,sound:c.reading}),
   {...finish,game:'ink'}
  ]
  const extra=dueFor(d).filter(e=>!qs.some(q=>q.id===e.q.id)).slice(0,2).map(e=>({...e.q,retest:true}))
  return [...qs,...extra]
 }
 function start(d,photo=false){
  if(!isKanaDay(d))return
  day=d
  const questions=photo?mix(['招牌','菜單','包裝']).map(k=>selectPhoto(d,k)):paper(d)
  quiz={day:d,kind:photo?'challenge':'daily',trip:photo?'photo':'street',i:0,questions,answers:[],date:today}
  goto('quiz')
 }
 function credit(p){
  return `<figcaption>${htm(p.scene)} · ${ext(p.url,p.title)} · ${htm(p.author)} · ${ext(p.licenseUrl,p.license)}<br>原圖未修改，框線為互動提示。</figcaption>`
 }
 function photoCard(q,answer=false,point=null){
  const p=orig(q)
  if(!p)return ''
  const [x,y,w,h]=p.box
  const picture=`<img alt="${htm(p.scene)}" src="./${p.file}" draggable="false">${answer?`<span class="kt-region" style="left:${x}%;top:${y}%;width:${w}%;height:${h}%"></span>`:''}${point?`<i style="left:${clamp(+point[0],0,100)}%;top:${clamp(+point[1],0,100)}%"></i>`:''}`
  return `<figure class="kt-photo">${answer?`<div class="kt-lens">${picture}</div>`:`<button class="kt-lens" aria-label="在${htm(p.scene)}上找字，鍵盤按下 Enter 可改用拼字" onclick="kanaTrip.locate(event)">${picture}</button>`}${credit(p)}</figure>`
 }
 function locate(e){
  if(!e.detail){return alternate()}
  const r=e.currentTarget.getBoundingClientRect(),x=100*(e.clientX-r.left)/r.width,y=100*(e.clientY-r.top)/r.height
  const p=orig(curr()),[l,t,w,h]=p.box
  const hit=Math.abs(x-l-w/2)<=Math.max(w/2+1,20*100/r.width)&&Math.abs(y-t-h/2)<=Math.max(h/2+1,20*100/r.height)
  grade(hit?p.word:'點到其他位置',hit?{}:{point:[x,y]})
 }
 function alternate(){
  const q=curr()
  q.tiles=freshOrder(parts(q.photo));state().alternate=true;redraw()
 }
 function source(q){
  const w=localWord(q)
  return w?`<small class="kt-cite">${w.kind}取材自 ${ext(w.url,w.shop)}　·　情境插畫</small>`:''
 }
 function opening(w){
  return `<div class="kt-shop">${snackArt(w.art)}<span>${w.kind}<b>${htm(w.zh)}</b></span></div>`
 }
 const state=()=>quiz.play??={picks:[],paired:[],beats:0}
 function redraw(){
  const root=$('#kt-zone')
  root.innerHTML=game(curr());markJapanese(root);deviceStudy.saveDraft()
 }
 function grade(value,more={}){
  if(quiz.answers[quiz.i])return
  const q=curr()
  if(!q.options.includes(value))q.options.push(value)
  quiz.answers[quiz.i]={value,correct:q.answer===value,...more}
  delete quiz.play;goto('quiz')
 }
 function handIn(){
  if(!board?.hasInk())return msg('先在御守寫一個字。')
  captureInk();delete quiz.play;goto('quiz')
 }
 function choose(i){
  const q=curr(),s=state()
  if(q.game==='find'||q.game==='fish')return grade((q.tiles||q.options)[i])
  if(i===-1)s.picks.pop()
  else if(!s.picks.includes(i))s.picks.push(i)
  redraw()
 }
 function pair(col,i){
  const s=state(),q=curr(),v=q[col][i]
  if(s.paired.includes(hira(v)))return
  s[col]=v;s.notice=''
  if(s.left&&s.right){
   if(kata(s.left)===s.right){
    s.paired.push(s.left);s.notice=`${s.left} ・ ${s.right}　配對成功！`
    if(s.paired.length===q.left.length)return grade(s.miss||q.answer,s.miss?{feedback:s.explain}:{})
   }else{
    if(!s.miss){s.miss=s.left+'・'+s.right;s.explain=`第一次錯配了 ${s.miss}。${s.left} 要找的是 ${kata(s.left)}。`}
    s.notice=`${s.left} 和 ${s.right} 沒有配成對。找找 ${kata(s.left)}，再試一次。`
   }
   delete s.left;delete s.right
  }
  redraw()
 }
 let ac
 function beat(delta){
  const s=state()
  if(delta>0&&s.beats>=12)return msg('先復原一拍或送出答案。')
  s.beats=Math.max(0,s.beats+delta)
  if(delta>0)try{
   ac??=new (window.AudioContext||window.webkitAudioContext)()
   if(ac.state==='suspended')ac.resume()
   const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime
   o.frequency.setValueAtTime(155,t);o.frequency.exponentialRampToValueAtTime(55,t+.13)
   g.gain.setValueAtTime(.2,t);g.gain.exponentialRampToValueAtTime(.001,t+.22)
   o.connect(g).connect(ac.destination);o.start(t);o.stop(t+.23)
  }catch{}
  $('#kt-dots').innerHTML=dots(s);$('#kt-submit').disabled=!s.beats
  deviceStudy.saveDraft()
 }
 const dots=s=>`<span aria-hidden="true">${'● '.repeat(s.beats)}</span><strong>${s.beats} 拍</strong>`
 function submit(){
  const s=state(),q=curr()
  if(q.game==='beat')return s.beats&&grade(s.beats+' 拍')
  if(s.picks.length===q.tiles.length)grade(s.picks.map(i=>q.tiles[i]).join(''))
 }
 const hint=text=>`<details class="kt-hint"><summary>${icon('Lightbulb',17)} 看提示</summary>${htm(text)}</details>`
 const button=(c,i,used=false)=>btn(htm(c),`kanaTrip.choose(${i})`,'kt-tile','','',`lang="ja"${used?' disabled':''}`)
 function game(q){
  const s=state(),w=localWord(q),p=orig(q),listen=voice(q.sound,'聽發音','outline')
  if(q.game==='ink')return `<div class="kt-ink">${q.extra?`<small>${htm(q.extra)}</small>`:''}${inkBoard(false)}${btn('封好御守','kanaTrip.handIn()','btn','Check')}</div>`
  if(q.game==='photo'&&!s.alternate)return `<div class="row center">${listen}<span>${htm(p.zh)}</span></div>${photoCard(q)}${hint(p.hint)}${btn('改用拼字作答','kanaTrip.alternate()','link small')}`
  if(q.game==='find')return `${opening(w)}<div class="kt-tiles">${q.tiles.map((c,i)=>button(c,i)).join('')}</div>${listen}${hint(w.tip)}${source(q)}`
  if(q.game==='fish')return `${voice(q.sound,'聽金魚的聲音','btn')}<div class="kt-pond">${q.options.map((c,i)=>btn(`${snackArt('goldfish')}<b lang="ja">${htm(c)}</b>`,`kanaTrip.choose(${i})`,'kt-swim')).join('')}</div>${hint('找標作 '+kanaData(q.answer).r+' 的假名。')}`
  if(q.game==='match')return `<p>左右各選一塊繪馬。配完三組就能過關，第一次配錯會記入錯題。</p><div class="kt-ema">${['left','right'].map(side=>`<div>${q[side].map((v,i)=>{
   const ok=s.paired.includes(hira(v))
   return btn(`${ok?snackArt(['dango','rice','ice'][q.left.indexOf(hira(v))]):''}<b lang="ja">${htm(v)}</b>`,call('kanaTrip.pair',side,i),'kt-wood'+(s[side]===v?' active':''),'','',ok?'disabled':`aria-pressed="${s[side]===v}"`)
  }).join('')}</div>`).join('')}</div><p role="status">${htm(s.notice||'三組繪馬裡藏著三樣小點心。')}</p>`
  if(q.game==='beat')return `${listen}<button class="kt-drum" aria-label="敲一拍" onclick="kanaTrip.beat(1)">${snackArt('drum')}</button><div id="kt-dots" role="status">${dots(s)}</div><div class="row center">${btn('退一拍','kanaTrip.beat(-1)','outline','Undo2')}${btn('送出節拍','kanaTrip.submit()','btn','','ArrowRight',`id="kt-submit"${s.beats?'':' disabled'}`)}</div>${hint('每敲一下算一拍。小っ、ッ、ん、ン、ー 各占一拍。きゃ、シュ、チョ 這類拗音合起來各算一拍。')}${source(q)}`
  return `${w?opening(w):''}${listen}<div class="kt-tiles kt-slots">${q.tiles.map((_,i)=>`<b lang="ja">${htm(q.tiles[s.picks[i]]||'')}</b>`).join('')}</div>
   <div class="kt-tiles">${q.tiles.map((v,i)=>button(v,i,s.picks.includes(i))).join('')}</div>
   <div class="row center">${btn('退一格','kanaTrip.choose(-1)','outline','Undo2')}${btn('送出拼盤','kanaTrip.submit()','btn','','ArrowRight',s.picks.length===q.tiles.length?'':'disabled')}</div>${hint(w?w.tip:p.hint)}${source(q)}`
 }
 function view(){
  const {i,questions,answers}=quiz,q=questions[i],a=answers[i],end=i+1===questions.length
  let streak=0
  for(let j=i;j>=0&&answers[j]?.correct;j--)streak++
  const feedback=a?`<div class="kt-feedback ${a.correct?'kt-win':''}" role="status">
   ${mascot}<div><h2>${a.correct?(streak>1?`連續 ${streak} 關答對！`:['找到了！','好眼力！','太棒了！'][i%3]):'小狐陪你記一次'}</h2>
   <p>${htm(q.prompt)}</p></div></div>
   ${photoCard(q,true,a.point)}${correction(q,a)}${source(q)}
   <div class="row center">${btn(end?'交卷看成績':'下一關','nextQ()','btn','','ArrowRight','id="next"')}</div>`:''
  return `<div class="quizwrap kt-round"><div class="row split pre">${btn('離開闖關',"goto('kana')",'link','ArrowLeft')}<span>${q.retest?'錯題回顧':quiz.trip==='photo'?'實景尋寶':'小狐的假名商店街'}</span></div>
  <section class="panel"><div class="row split"><strong>${htm(names[q.game])}</strong><b>${i+1} / ${questions.length}</b></div>
  ${progress(i+Number(!!a),questions.length)}
  ${a?feedback:`<h2>${htm(q.prompt)}</h2><div id="kt-zone">${game(q)}</div>`}</section></div>`
 }
 function mount(){
  const q=curr()
  if(quiz.answers[quiz.i])return
  if(q.game==='ink')setInk(q.answer,false)
  const img=$('.kt-lens img')
  if(img)img.addEventListener('error',()=>{if(img.isConnected)alternate()},{once:true})
 }
 function result(r){
  if(!r.trip)return ''
  const photo=r.trip==='photo',d=r.d,n=kanaUnit(d)
  return `<section class="panel kt-prize">${snackArt(photo?'goldfish':prizes[n-1])}<div><h2>${photo?'街頭尋寶完成':`第 ${n2(n)} 站集章成功`}</h2><div class="row">${btn(photo?'再找三張照片':'下一站',`kanaTrip.start(${photo?d:d===1065?1051:d+1},${photo})`,'btn small','','ArrowRight')}${btn('集章冊','kanaTrip.book()','link','BookMarked')}</div></div></section>`
 }
 return {active,view,mount,banner,start,paper,result,book,about,source,photoCard,choose,grade,pair,locate,alternate,submit,beat,handIn,label:q=>names[q.game]}
})()
