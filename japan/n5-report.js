// Show the raw marks we can observe. The JLPT scaled score cannot be reconstructed.
window.n5Report=(()=>{
 const skills={
  V1:'先遮住讀音，讀出整句。圈出長音和促音，隔天再讀同一個詞。',
  V2:'聽讀音後手寫一次，對照正確漢字或片假名，特別檢查形近字。',
  V3:'先遮住選項，標出句中時間、地點和動詞，再找能搭配的詞。',
  V4:'把原句換成自己的說法，逐一比對時間、否定和頻率有沒有改變。',
  G1:'圈出動詞，再檢查前面的助詞和句尾時態。把正確句子完整說兩次。',
  G2:'先把名詞與助詞配對，再從句尾往前排四個片段。最後只填星號那格。',
  G3:'先讀完整篇，畫出前後句的因果和時間順序，再填每個空格。',
  R4:'先讀問題，在短文裡找出人物、時間和行動。用原文一句話支持答案。',
  R5:'每一段用一句話概括，分清原計畫、後來的變化和最後結果。',
  R6:'先把題目的日期、時段和例外條件列出來，再沿著表格逐項排除。',
  L1:'先聽清楚要做事的人，注意「まず」和「じゃあ」，抓住下一個動作。',
  L2:'播放前先看選項間的差別，聽到更正、否定或數量時記下最後的資訊。',
  L3:'先確認箭頭指的是誰，再想想此時該對誰說什麼，最後聽三個說法。',
  L4:'先分辨問句、邀請或問候，暫停後自己接一句，再對照自然的回答。'
 }
 const sections=[['V','文字・語彙'],['G','文法'],['R','讀解'],['L','聽解']]
 const isFull=r=>r?.kind==='monthly'&&r.total===67&&r.items?.length===67
 function stats(items){
  const total=items.length,right=items.filter(x=>x.a.correct).length,blank=items.filter(x=>x.a.value==='未作答').length
  return {total,right,miss:total-right,wrong:total-right-blank,blank,pct:total?Math.round(right*100/total):0}
 }
 function breakdown(r){
  return Object.entries(n5Mock.itemName).map(([code,name])=>{
   const items=r.items.filter(x=>x.q.code===code)
   return {code,name,...stats(items),sample:items.find(x=>!x.a.correct)?.q}
  })
 }
 const part=(r,key)=>stats(r.items.filter(({q})=>key.includes(q.code[0])))
 const format=s=>`${s.right} / ${s.total}（${s.pct}%）`
 const position=(q,i)=>`${n5Mock.itemName[q.code]} · 第 ${i<21?i+1:i<43?i-20:i-42} 題`
 function view(r){
  const total=stats(r.items),all=breakdown(r)
  const weak=all.filter(x=>x.miss).sort((a,b)=>b.miss-a.miss||a.pct-b.pct)
  const spent=r.spent||[]
  const misses=r.items.filter(x=>!x.a.correct)
  return `<div class="stack n5-report">
   <div class="row split pre">${btn('回到課程',`jump(${r.d})`,'link','ArrowLeft')}<span>${htm(r.date)}　·　N5 模擬月考</span></div>
   <section class="panel n5-summary">
    <div class="n5-score"><div class="n5-ring" style="--pct:${total.pct}%"><b>${total.pct}%</b></div>
    <div><small>全卷答對率</small><h1>${total.right} / 67 題答對</h1>
    <div>答錯 ${total.wrong} 題　·　未答 ${total.blank} 題</div></div></div>
    <div class="n5-groups"><span>語言知識與讀解 <b>${format(part(r,'VGR'))}</b></span><span>聽解 <b>${format(part(r,'L'))}</b></span></div>
    <small>以上為本次練習的原始答對數與比例。JLPT 使用尺度分數，無法由答對題數推算分數或合格結果。${ext('https://www.jlpt.tw/WebFile/FAQ/FAQ5.pdf#page=2','官方計分說明')}</small>
   </section>
   ${panel('各科表現',`<div class="n5-marks">${sections.map(([key,title])=>{
     const s=part(r,key)
     return `<div><div class="n5-row"><b>${title}</b><strong>${format(s)}</strong></div>${progress(s.right,s.total)}<small>答錯 ${s.wrong}　未答 ${s.blank}</small></div>`
    }).join('')}</div>
    <div class="n5-times">${n5Mock.parts.map((p,j)=>`<span><small>${p.title}</small><b>${Number.isFinite(spent[j])?n5Mock.display(spent[j]*1000):'—'} / ${p.min}:00</b></span>`).join('')}</div>
    ${total.blank?`<div class="notice">有 ${total.blank} 題未答。${n5Mock.parts.map((p,j)=>{const n=stats(r.items.slice(p.from,p.to)).blank;return n?`${p.title}漏答 ${n} 題${spent[j]===p.min*60?'，已用完時間':'，提早交卷'}。`:''}).join('')}下次先做有把握的題目，筆試最後 3 分鐘用答題卡檢查空格。</div>`:''}`,'Clock3')}
   ${panel('下一步加強',weak.length?`<p class="helper">依失分題數排列，同數時先練答對率較低的題型。答錯和未答都會排入間隔複習。</p>
     ${weak.slice(0,3).map(({code,name,sample,miss,wrong,blank},j)=>{
      const l=lesson(sample.day)
      return `<div class="n5-tip"><b>${n2(j+1)}　${name}</b><small>答錯 ${wrong} · 未答 ${blank}</small><p>${skills[code]}</p>
       <div class="row">${btn('重練 '+miss+' 題',`n5Report.retry('${code}')`,'outline small','Repeat2')}${ext(l.url,`《いろどり》${l.level} 第 ${l.no} 課`)}</div></div>`
     }).join('')}`:'<p>14 種題型全對。下次換一份試卷，留意每節作答速度，再試一次只聽一次就作答。</p>','Flag')}
   ${panel('14 種題型',`<div class="n5-skills">${all.map(s=>`<button class="${s.miss?'':'ok'}" onclick="n5Report.filter('${s.code}')"><span>${s.name}</span><b>${s.right} / ${s.total}</b>${icon('ChevronRight',15)}</button>`).join('')}</div>`,'ClipboardCheck')}
   <section class="panel n5-detail"><h2>逐題訂正</h2><div class="n5-filters">
    ${btn('全部 67',"n5Report.filter('all')",'outline small')}${btn('錯題 '+misses.length,"n5Report.filter('miss')",'outline small')}${btn('未答 '+total.blank,"n5Report.filter('blank')",'outline small')}</div>
    <div id="n5List">${list(r,misses.length?'miss':'all')}</div></section>
   <div class="row buttons">${btn('錯題本',"goto('review')",'outline','BookMarked')}${btn('另練手寫',`jump(${r.d},'write')`,'outline','PencilLine')}${btn('再考一次',`n5Mock.open(${r.d})`,'btn','Repeat2')}</div>
  </div>`
 }
 function list(r,filter){
  const items=r.items.map(({q,a},i)=>{
   if(filter==='miss'?a.correct:filter==='blank'?a.value!=='未作答':filter!=='all'&&filter!==q.code)return ''
   return `<details ontoggle="n5Report.explain(this,${i})"><summary><span class="${a.correct?'green':'orange'}">${a.correct?'✓ 答對':a.value==='未作答'?'未答':'✕ 答錯'}</span>　${position(q,i)}</summary></details>`
  }).join('')
  return `<div class="n5-list-title">${n5Mock.itemName[filter]||({all:'全部題目',miss:'答錯及未答',blank:'未作答'})[filter]}${n5Mock.itemName[filter]?`　${btn('顯示全部',"n5Report.filter('all')",'link')}`:''}</div>${items||'<p>這個篩選條件下沒有題目。</p>'}`
 }
 function filter(k){
  halt()
  $('#n5List').innerHTML=list(db.history[viewId],k)
  $('.n5-detail').scrollIntoView({block:'start'})
 }
 function explain(el,i){
  if(!el.open||!el.isConnected||el.children.length>1)return
  const {q,a}=db.history[viewId].items[i]
  el.insertAdjacentHTML('beforeend',`<div class="correction"><h3 lang="ja">${n5Mock.prompt(q)}</h3>
   ${correction(q,a)}<ol lang="ja">${q.options.map(o=>`<li class="${o===q.answer?'green':o===a.value?'orange':''}">${htm(o)}${o===q.answer?' ✓':o===a.value?' ✕':''}</li>`).join('')}</ol>
   ${originals.present(q,true)}</div>`)
  markJapanese(el)
 }
 function retry(code){
  const r=db.history[viewId]
  const questions=r.items.filter(({a,q})=>q.code===code&&!a.correct).map(({q})=>({...q,options:mix(q.options),tickets:[],retest:true,heard:false}))
  if(!questions.length)return
  day=r.d;week=weekOf(day)
  questions.push(makePaper(day).find(q=>q.type==='ink'))
  quiz={day,date:today,questions,answers:[],kind:'all',i:0}
  goto('quiz')
 }
 return {view,isFull,filter,explain,retry,stats}
})()
