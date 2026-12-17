// The log is data only. A new daily entry does not require rebuilding lessons.
window.journal=(()=>{
 let rows=[],loaded=0,pending,stale=false
 function summary(){
  const r=rows[0]
  return r?`<small>${htm(r.date)}　·　${+r.practice.minutes} 分鐘練習</small><b>${htm(r.title)}</b><p>${htm(r.summary)}</p>`:`<b>日檢練習與備考心得</b><p>讀最新整理，從官方題型練到日常日語。</p>`
 }
 function accept(data){
  return data.filter(r=>r&&/^\d{4}-\d\d-\d\d$/.test(r.date)&&r.title&&Array.isArray(r.changes)&&Array.isArray(r.sources)&&
   r.sources.every(s=>/^https:\/\/[^\s]+$/i.test(s?.url))&&Array.isArray(r.practice?.steps)&&Number.isInteger(r.practice.day))
 }
 async function load(force=false){
  if(location.protocol==='file:')return
  if(pending)return pending
  if(!force&&Date.now()-loaded<600000)return
  pending=(async()=>{
   try{
    const response=await fetch('./study-log.json',{cache:'no-store'})
    if(!response.ok)throw Error()
    const next=accept(await response.json())
    if(!next.length)throw Error()
    rows=next;loaded=Date.now();stale=false
   }catch{stale=true}
   finally{
    pending=null
    for(const el of $$('[data-daily-summary]')){el.innerHTML=summary();markJapanese(el)}
   }
  })()
  return pending
 }
 const card=()=>`<section class="panel j-card"><div class="row split"><h2>${icon('BookOpen',22)} 每日更新</h2><small lang="ja">学びの便り</small></div>
   <button onclick="journal.open()"><span data-daily-summary>${summary()}</span>${icon('ChevronRight',18)}</button></section>`
 const link=()=>`<div class="j-link">${btn('每日更新與延伸練習','journal.open()','link','BookOpen','ChevronRight')}</div>`
 const li=x=>`<li>${htm(x)}</li>`
 function article(i){
  const r=rows[i],p=r.practice
  const official=typeof p.official==='string'?originals.official(p.official):null
  const log=r.search
  const details=Array.isArray(log?.checks)?`<details class="j-audit">
   <summary>查詢明細 · ${log.checks.filter(c=>c.ok).length} / ${log.checks.length} 個來源可讀</summary>
   <ul>${log.checks.map(c=>li(c.name+'　'+(c.ok?(c.count?'符合 '+c.count+' 筆':'沒有符合項目'):'本次無法核對'))).join('')}</ul>
   ${/^\d+$/.test(log.run)?ext('https://github.com/mrjoshuachao/mrjoshuachao.github.io/actions/runs/'+log.run,'查看 GitHub Actions 執行紀錄'):''}
  </details>`:''
  return `<article>
    <div class="j-hero"><small>${htm(r.date)}　台灣時間 ${htm(r.checkedAt)} ${log?'自動整理':'查核'}</small><h3>${htm(r.title)}</h3><p>${htm(r.summary)}</p></div>
    <h3>更新日誌</h3><ul>${r.changes.map(li).join('')}</ul>${details}
    <div class="j-do"><h3>${icon('Clock3',17)} ${+p.minutes} 分鐘練習</h3>
    <ol>${p.steps.map(li).join('')}</ol>
    <div class="row">${p.day>0&&p.day<=maxDay()?btn('讀第 '+p.day+' 天課程',call('jump',p.day,'lesson'),'outline small','BookOpen'):''}
    ${official?btn('做官方選題',call('originals.start',p.official),'btn small','ClipboardCheck'):btn('開啟題庫','openPaperIndex()','btn small','BookMarked')}</div>
    ${official?`<small>${htm(official.title)}　${htm(official.name)}</small>`:''}</div>
    <h3>來源與重點 · ${r.sources.length} 筆</h3>
    ${r.sources.map(s=>`<section class="j-item"><small><b>${htm(s.type)}</b>　${htm(s.published)}</small>${ext(s.url,s.name)}<p>${htm(s.note)}</p></section>`).join('')}
   </article>`
 }
 function select(i){
  const host=$('#jArticle')
  if(!host||!rows[i])return
  host.innerHTML=article(i)
  markJapanese(host)
  modal.scrollTop=0
 }
 function search(value){
  const selectEl=$('#jDate'),term=value.trim().toLowerCase()
  selectEl.innerHTML=rows.map((r,i)=>JSON.stringify(r).toLowerCase().includes(term)?`<option value="${i}">${htm(r.date)}　${htm(r.title)}</option>`:'').join('')
  selectEl.disabled=!selectEl.options.length
  if(selectEl.disabled)$('#jArticle').textContent='沒有符合的日誌。請試其他關鍵字。'
  else select(+selectEl.value)
 }
 async function open(){
  if(n5Mock.active())return
  lightbox('每日更新',`<div class="j-log"><p>讀取更新日誌…</p></div>`)
  const host=$('.j-log')
  await load(true)
  if(!host.isConnected||!modal.open)return
  if(!rows.length){
   host.innerHTML=`<p>目前無法讀取更新日誌，請確認網路連線。</p>${btn('重新載入','journal.open()','outline')}`
   return
  }
  host.innerHTML=`<small>每日 04:30（台灣時間）由 GitHub Actions 排程搜尋　·　共 ${rows.length} 篇${stale?'　·　暫時顯示上次內容':''}</small>
   <div class="j-toolbar"><select id="jDate" aria-label="選擇更新日期" onchange="journal.select(+this.value)"></select><input type="search" aria-label="搜尋更新日誌" placeholder="搜尋日期、題型、心得" oninput="journal.search(this.value)"></div>
   <div id="jArticle"></div>`
  search('')
 }
 if(location.protocol!=='file:'){
  load()
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)load()})
  setInterval(()=>{if(!document.hidden&&page==='home')load()},600000)
 }
 function desktop(){
  const files=[
   ['東川日和.html','舊版離線課本','先學五十音的初版，含手寫和假名錄音。'],
   ['iPad 連線.command','Mac 區域網路工具','和離線課本放在同一個資料夾。Mac 與 iPad 連上同一個私人 Wi-Fi 後，在 Mac 啟動，再用 iPad 掃描畫面上的 QR Code。'],
   ['先讀我.txt','離線版使用說明','包含配對、備份與還原步驟。'],
   ['考試與報名提醒.ics','行事曆提醒','2026/12/17 整理的 16 個事件，含自訂提醒與預告考日。日期以當期公告為準，已匯入者請勿重複加入。']
  ]
  lightbox('離線工具',`<div class="j-log">
   <div class="j-hero"><small lang="ja">東川日和　保存版</small><h3>把課本帶著走</h3><p>下載後可在 Mac 直接開啟 HTML。平時用 iPad 開線上版就能練習，不需要啟動連線工具。</p></div>
   <p>離線版使用舊課表，進度獨立保存。跨裝置同步、日誌和計時月考請使用線上版。</p>
   ${files.map(([file,title,note])=>`<section class="j-item"><b>${title}</b><p>${note}</p><a class="out" href="./${encodeURIComponent(file)}" download="${file}">${icon('Download',17)} ${file}</a></section>`).join('')}
   <p>要沿用舊進度，請先在舊版匯出備份。開啟新版「設定與備份」並備份現有進度，再匯入舊檔。匯入會取代本機紀錄，原先前 15 天的進度會移到五十音專區。</p>
   ${btn('設定與備份','settings()','outline small','Settings')}
  </div>`)
 }
 return {open,select,search,card,link,desktop}
})()
