// The published order is fixed. The study-day number, not wall time or completion order,
// maps a lesson to its article on every device. Reading an article never changes a grade.
window.japanNotes=(()=>{
 const gradeSource='https://www.mext.go.jp/content/20230120-mxt_kyoiku02-100002604_01.pdf#page=44'
 const mapSource='https://maps.pispace.eu/data/japan/'
 const topic={town:'走讀日本',life:'日常文化',flavor:'鄉土料理',season:'四季手帳',school:'日本小學的漢字'}
 const issue=d=>String(d).padStart(3,'0')
 function map(code){
  const [name,,x,y]=jpRegions[code]
  const paths=Object.entries(jpRegions).map(([key,data])=>`<path fill="${key===code?'#a43b27':'#809a7a'}" stroke="#ffebbf" stroke-width=".55" d="${data[1]}"/>`).join('')
  return `<svg class="jn-map" viewBox="-12 -4 272 263" role="img" aria-label="${htm(name)}在日本的位置示意圖">${paths}
  <path fill="none" d="M16 113H116L150 79V27" stroke="#947259" stroke-dasharray="3 4"/>
  <g transform="translate(${x} ${y})"><circle r="12" opacity=".23" fill="#a43b27"/><circle r="5.5" stroke="#fff4cb" stroke-width="2" fill="#ad3927"/></g></svg>`
 }
 function art(a,category){
  const [,,word,,,image,, ,station,date]=a
  if(image.startsWith('map:')){
   const code=image.slice(4),[name]=jpRegions[code]
   return `<div class="jn-art jn-geo${code==='01'&&category==='town'?' jn-higashi':''}">${map(code)}<div><span>日本地圖</span><strong lang="ja">${htm(name)}</strong>${category==='season'?`<small>${htm(station)} · ${htm(date)}</small>`:`<small>都道府縣代碼 ${code}</small>`}</div></div>`
  }
  if(image.startsWith('kanji:')){
   return `<div class="jn-art jn-school"><strong lang="ja">${htm(image.slice(6))}</strong><img src="./kita.svg" alt="小狐陪你認漢字"></div>`
  }
  if(image.endsWith('.webp')||image==='cover.jpg')return `<div class="jn-art jn-print"><img alt="${htm(a[0])}的北海道風景插畫" src="./${htm(image)}"></div>`
  return `<div class="jn-art jn-snack"><div>${snackArt(image)}</div><strong lang="ja">${htm(word)}</strong></div>`
 }
 function sources(a,category){
  const img=a[5]
  const refs=[ext(a[6],{town:'在地介紹',life:'延伸閱讀',flavor:'日本農林水產省',season:'日本氣象廳',school:'查閱詞義'}[category])]
  if(category==='season'&&a[7])refs.push(ext(a[7],'對照紀錄'))
  if(category==='school')refs.push(ext(gradeSource,'文部科學省配當表'))
  if(img.startsWith('map:'))refs.push(ext(mapSource,'地圖資料'))
  return `<div class="jn-refs">${refs.join('　')}</div>`
 }
 function open(d,auto=false){
  if(!done(d)||isKanaDay(d)||!Number.isInteger(d)||d>maxDay())return
  const [category,...a]=japanIssues[d-1]
  const [title,body,jp,reading,zh]=a
  const label=category==='school'?topic.school+' · '+(a[7]||''):topic[category]
  const onReport=page==='result'
  lightbox('日本小知識',`<article class="jn-note">
   <div class="jn-meta"><b>${htm(label)}</b><span>第 ${issue(d)} 篇　·　${md(dateFor(d))}</span></div>
   ${art(a,category)}
   <h3>${htm(title)}</h3>
   <p>${htm(body)}</p>
   <div class="jn-word"><div><strong lang="ja">${htm(jp)}</strong>${hira(jp)!==hira(reading)?`<small lang="ja">${htm(reading)}</small>`:''}</div><span>${htm(zh)}</span>${voice(reading)}</div>
   ${category==='season'?'<small>採用氣象廳各地觀測紀錄，實際花期每年會變動。</small>':''}
   ${sources(a,category)}
   <div class="row split jn-nav">${btn('小知識收藏冊','japanNotes.shelf()','link','BookMarked')}${btn(onReport?'看成績':auto?'讀完了':'回到課程','closeBox()','btn','','Check')}</div>
  </article>`)
 }
 function shelf(){
  const unlocked=range(maxDay()).map(i=>i+1).filter(done)
  lightbox('日本小知識',`<p>已收藏 ${unlocked.length} 篇。每天完成聽讀、手寫、五十音五題和當天測驗，就能打開當天的故事。</p><section class="jn-list">${unlocked.map(d=>btn(`<span>第 ${issue(d)} 篇 · ${md(dateFor(d))}</span><b>${htm(japanIssues[d-1][1])}</b>`,`japanNotes.open(${d})`,'task','','ChevronRight')).join('')}</section>`)
 }
 function link(d){
  if(isKanaDay(d)||!done(d)||!japanIssues[d-1])return ''
  return `<button class="jn-link" onclick="japanNotes.open(${d})"><img src="./kita.svg" alt=""><span><small>日本小知識　·　第 ${issue(d)} 篇</small><b>${htm(japanIssues[d-1][1])}</b></span>${icon('ChevronRight')}</button>`
 }
 function unlock(d,wasDone){
  if(wasDone||isKanaDay(d)||!done(d))return
  queueMicrotask(()=>{if(page!=='quiz'&&d===day)open(d,true)})
 }
 return {open,link,shelf,unlock}
})()
