function settings(){
 lightbox("學習設定",`${deviceStudy.info()}<div class="row split cloudPref"><b>跨裝置學習</b>${studySync.badge()}</div><form class="stack settings" onsubmit="applySettings(event)">
 <button type="button" class="outline" onclick="readingVoice.open()">${icon('AudioLines')} 日語聲音與試聽 ${icon('ChevronRight',16)}</button>
 <label>計畫第一天<input type="date" required id="start" value="${db.start}" min="2026-01-01" max="2028-09-15"></label>
 <label>目標入學月份<select id="term">${[10,4].map(t=>`<option value="${t}" ${db.term===t?'selected':''}>2028 年 ${t} 月 · ${t===10?'秋季':'春季'}</option>`).join('')}</select></label>
 <small>預設 2027/1/1 開課，《いろどり》入門共 111 天，接著用 74 天練習 N5。進度按課程天數保存，調整第一天會移動課表日期。JLPT N5 預告考日為 2027/7/4，以當期公告為準。</small>
 <button class="btn" type="submit">套用設定</button></form>
 <hr><h3>進度與備份</h3><p>在不同裝置登入同一個帳號即可自動同步。也可以匯出完整 JSON 備份，保留本機筆跡與私人筆記。匯入會取代本機紀錄，啟用同步時再與雲端合併。</p>
 <div class="row wrapbuttons">${btn("匯出進度","exportDb()","outline small","Download")}${btn("匯入備份","$('#loadDb').click()","outline small","Upload")}<input type="file" accept=".json,application/json" id="loadDb" hidden onchange="importDb(this.files[0]);this.value=\'\'"></div><hr>
 <div class="row split">${btn('iPad 使用方式','ipadHelp()','link','Tablet')}${btn('離線工具','journal.desktop()','link','Download')}${btn('教材來源與授權','credits()','link','LibraryBig')}</div>`)
}
function applySettings(e){
 e.preventDefault();let d=$('#start').value,t=+$('#term').value
 if(d>=`2028-${n2(t)}-01`){msg('請把第一天設在入學月份之前。');return}
 if(db.start!==d||db.term!==t)studySync.touch("plan");db.start=d;db.term=t;save();closeBox();todayGo()
}
function exportDb(){download('東川日和-'+today+'.json',JSON.stringify({app:storeKey,db}));msg('備份包含答卷、錯題和面試筆記，請妥善保存。')}
// Migrate backups, browser storage and cloud replicas at the same boundary.
// The first 15 legacy dates become optional kana units. A1 and the original
// N5 sequence shift forward, and teaching after the exam keeps its dates.
function upgradePlan(o){
 if(!o||o.curriculum===2)return o
 if(o.curriculum!=null)throw Error('Unsupported plan')
 const remap=d=>d<=15?1050+Number(d):d<=200?d-15:Number(d)
 const qfix=q=>({...q,day:remap(q.day),id:q.day<=15&&q.type==='ink'&&q.id.startsWith('ink:')?'kana-'+q.id:q.id})
 const at={}
 for(const [k,v] of Object.entries(o.sync?.at||{})){
  if(k==='last')continue
  if(k.startsWith('e:ink:')){
   const entry=o.errors[k.slice(2)]
   if(!entry||entry.q.day<=15)at[k.replace('e:ink:','e:kana-ink:')]=v
   if(entry&&entry.q.day<=15)continue
  }
  at[k.replace(/^q:(\d+)$/,(_,d)=>'q:'+remap(d))]=v
 }
 return {...o,curriculum:2,sync:{at,rev:o.sync?.rev},
  progress:Object.fromEntries(Object.entries(o.progress).map(([d,v])=>[remap(d),v])),
  errors:Object.fromEntries(Object.entries(o.errors).map(([,e])=>[qfix(e.q).id,{...e,q:qfix(e.q)}])),
  history:o.history.map(r=>({...r,d:remap(r.d),items:r.items.map(i=>({...i,q:qfix(i.q)}))}))}
}
const validQuestion=q=>q&&(!q.tickets||Array.isArray(q.tickets)&&q.tickets.every(k=>exams.keys.includes(k)))&&(!q.code||typeof q.code==="string")&&Number.isInteger(q.day)&&q.day>0&&q.day<1100&&typeof q.type==='string'&&Object.hasOwn(labelType,q.type)&&(q.sound==null||typeof q.sound==='string')&&typeof q.prompt==='string'&&typeof q.answer==='string'&&(q.type==='ink'?KanaPad.supports(q.answer):Array.isArray(q.options)&&q.options.every(s=>typeof s==="string")&&q.options.includes(q.answer))&&typeof q.id==='string'&&!Object.hasOwn(Object.prototype,q.id)
function validateProgress(o){
 o=upgradePlan(upgradeCalendar(o))
  const date=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&iso(asDate(s))===s
  const assert=b=>{if(!b)throw 0}
  const isRecord=x=>x&&typeof x==='object'&&!Array.isArray(x)
  const dayNum=n=>Number.isInteger(n)&&n>0&&n<1100
  assert(isRecord(o)&&[10,4].includes(o.term)&&[.65,.85,1].includes(o.rate)&&date(o.start)&&o.start>='2026-01-01'&&o.start<`2028-${n2(o.term)}-01`)
  assert([o.errors,o.progress,o.notes,o.boxes,o.master||{}].every(isRecord))
  assert(Object.values(o.errors).every(e=>validQuestion(e.q)&&date(e.due)&&Number.isInteger(e.round)&&e.round>=0&&e.round<3&&Number.isInteger(e.times)))
  assert(Object.values(o.progress).every(v=>isRecord(v)&&(!v.trained||Array.isArray(v.trained))&&(!v.exams||isRecord(v.exams)&&Object.entries(v.exams).every(([k,x])=>exams.keys.slice(1).includes(k)&&dayNum(x.from)&&Number.isInteger(x.right)&&Number.isInteger(x.total)&&x.right>=0&&x.total>=x.right))))
  assert(Object.values(o.notes).every(s=>typeof s==='string')&&Array.isArray(o.history)&&o.history.length<=35&&o.history.every(r=>exams.valid(r)&&date(r.date)&&dayNum(r.d)&&Number.isInteger(r.right)&&Number.isInteger(r.total)&&r.items.every(({q,a})=>validQuestion(q)&&typeof a.correct==='boolean')))
  assert(Object.values(o.progress).every(({kanaFill:k})=>k==null||k.total===5&&Number.isInteger(k.right)&&k.right>=0&&k.right<=5))
  // Do not remove a previously earned day or relock a knowledge article.
  if(o.introDays==null){
   for(const [key,p] of Object.entries(o.progress)){
    const d=Number(key)
    if(!dayNum(d)||isKanaDay(d)||!p.read||!p.write||!p.quiz||p.kanaFill)continue
    if(!p.exams||exams.list(d,o.start).every(t=>t.key==='daily'||p.exams[t.key]?.from===t.from&&
       (t.key!=='monthly'||p.exams[t.key].total===67)))p.priorComplete=true
   }
   for(const e of Object.values(o.errors))e.q.previousPlan=true
   for(const r of o.history)for(const i of r.items)i.q.previousPlan=true
  }
  return {curriculum:2,introDays:111,calendarBase:defaultStart,sync:studySync.metadata(o.sync),start:o.start,term:o.term,rate:o.rate,progress:o.progress,errors:o.errors,boxes:o.boxes,notes:o.notes,history:o.history,master:o.master||{},seen:!!o.seen,penOnly:o.penOnly===true||(!o.penModeChosen&&defaultPenOnly),penModeChosen:o.penModeChosen===true}
}
async function importDb(file){
 if(!file)return
 try{
  if(file.size>20000000)throw 0
  const json=JSON.parse(await file.text())
  if(json.app!==storeKey)throw 0
  const o=validateProgress(json.db)
  if(confirm(`即將用 ${o.start} 開始的計畫取代這台裝置的紀錄，確定匯入？`)){localStorage.setItem(storeKey,JSON.stringify(o));db=o;deviceStudy.clear(true);invalidStored=false;failed=false;studySync.touch();closeBox();jump(studySync.resume());msg('進度已匯入。')}
 }catch(e){msg('無法匯入。請確認是本站備份，且瀏覽器空間充足。')}
}
function credits(){lightbox("教材與授權",`<h3>學習內容</h3><p>參考日本國際交流基金《いろどり 生活の日本語》入門（A1）、初級 1、初級 2（A2）共 54 課。每課詞語與句型連結原課本。中文講解、情境短文和每日基本題依教材重新編寫。選練歷屆試題會連到原題，另附本站撰寫的解析。A1、A2 是教材分級，不能直接換算 JLPT 級數。</p><div class="sources">${ext(KP,'官方假名表')}${ext(KIT,'課程詞表與句型')}${ext(links.tw,'繁體中文教材')}${ext(links.jf,'JLPT 題型')}</div>
 ${btn('查看官方問題集與歷屆出處','openPaperIndex()','link','FileText','ChevronRight')}<h3>發音與記憶</h3><p>可在「語音設定」切換課程音檔、裝置日文朗讀和假名真人錄音。104 個假名示範由 FUN Japanese Learning（Asuka Tsuchiya）錄音、Arsalan Anwari 彙編，取自 ${ext('https://huggingface.co/datasets/arsalan-anwari/kana-sounds','Kana Sounds')}，依 ${ext('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0')} 使用，原始 MP3 未變更。</p><p>本站以 Open JTalk 和 ${ext('https://github.com/icn-lab/htsvoice-tohoku-f01','HTS voice tohoku-f01（neutral）')} 合成公開教材的日語音檔，經剪裁、音量調整與 MP3 編碼。聲音模型 © 2015 Intelligent Communication Network (Ito-Nose) Laboratory, Tohoku University，依 ${ext('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0')} 使用。重音及斷句以各課真人原音為準。若朗讀沒有聲音，請檢查音量與日文語音設定。圖像、台語和華語聯想僅幫助記憶。</p>
 <div class="sources">${ext(links.memo,'王可樂日語')}${ext(links.wunan,'五南・聯想法')}</div>
 <h3>手寫、圖示與插畫</h3><p>假名筆順圖取自 ${ext('https://kanjivg.tagaini.net/','KanjiVG')} © 2009–2026 Ulrich Apel，擷取、重繪與動畫依 ${ext('https://creativecommons.org/licenses/by-sa/3.0/','CC BY-SA 3.0')} 分享。依筆畫特徵做近似比對，可能誤判個人筆跡。網站標誌與主要圖示為原創，部分操作圖示採用 ${ext('https://lucide.dev/license','Lucide')}，授權文字保留於 icons.js。</p>
 <h3>網站字型</h3><p>中文標題使用 ${ext('https://seed.line.me/index_tw.html','LINE Seed TW')} 700 與 800，採用 ${ext('./LINESeedTW-OFL.txt','SIL Open Font License 1.1')}。日文使用裝置提供的日文字型。</p>
 <details><summary>北海道三十一景</summary><p>以內建 ImageGen 繪製的浮世繪風當代創作。靈感來自北海道四季、和紙與木版套色，景色與年代皆為藝術想像。每天依裝置的本地日期輪替。地名可參閱 ${ext('https://www.visit-hokkaido.jp/spot/','北海道官方觀光網站')}。</p>${btn('翻閱風景','views.open()','link','MapPin','ChevronRight')}</details>`)}
function ipadHelp(){lightbox('用 iPad 與 Apple Pencil 練習',`<ol>
<li>用 iPad 的 Safari 開啟本站。點「分享」再選「加入主畫面」，之後可從圖示直接開始學習。</li>
<li>打開「手寫練習」或測驗的手寫題，把筆尖落在方格內。點眼睛可切換範本，按「看筆順」可以重播示範。</li>
<li>iPad 預設開啟「僅限手寫筆」。整句練習簿、單字和測驗都會忽略手掌及手指，並記住這台裝置的選擇。要用手指寫字，請取消勾選。</li>
<li>整句練習簿可按「加大格子」，沿左側數字欄捲頁。寫下一遍時會遮住前面的筆跡、完整詞句和拼音。第一遍有完整範字，接著隨機輪換空格，第十遍完全默寫。寫完可按「完成對照」查看筆跡。</li>
<li>需要捲動網頁時，請從方格外側滑動。交卷後可以在錯題本的「測驗紀錄」看到筆跡與訂正。</li></ol>
 ${deviceStudy.info()}<p class="notice">若想在不同裝置接續學習，請用 Safari 或主畫面圖示開啟網站，在常用的入口點「雲端同步」，與 Mac 登入同一個 Puter 帳號。交卷後等到顯示「已同步」，就可以換裝置。面試筆記與筆跡圖片保留在原本的瀏覽器。</p>
 ${btn('雲端同步','studySync.open()','btn','RefreshCw')}`)}
loadProgress()
day=studySync.resume()
week=weekOf(day)
readingVoice.start()
// A suspended mobile tab can skip midnight. Refresh the date when it returns
// as well as when it stays open. Never interrupt writing, a quiz or a dialog.
let rolloverTimer
function refreshDate(){
 clearTimeout(rolloverTimer)
 const now=new Date(),date=iso(now),next=new Date(now)
 next.setHours(24,0,0,50)
 rolloverTimer=setTimeout(refreshDate,Math.max(250,next-now))
 if(date===today)return
 const follow=page==='home'&&!modal.open&&day===dayNow()
 today=date
 if(follow)todayGo()
 else views.update()
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshDate()})
addEventListener('pageshow',refreshDate)
refreshDate()
if((location.hash&&!deviceStudy.hasExam())||!deviceStudy.resume())goto('home')
studySync.start()
const shortLinks={'#offline':()=>journal.desktop(),'#monthly':()=>n5Mock.open(day),'#updates':()=>journal.open(),'#exams':()=>exams.open(day),'#views':()=>views.open(),'#voice':()=>readingVoice.open(),'#knowledge':()=>japanNotes.shelf(),'#play':()=>kanaTrip.start(dayNow()),'#photos':()=>kanaTrip.start(dayNow()),'#kana':()=>goto('kana'),'#calendar':()=>planAt(day),'#sync':()=>studySync.open(),'#papers':()=>openPaperIndex()}
function sharedView(){
 if(n5Mock.active()){history.replaceState(null,"",location.pathname+location.search);return}
 const open=shortLinks[location.hash]
 if(typeof open==='function'){
  history.replaceState(null,'',location.pathname+location.search)
  open()
 }
}
if(location.protocol==='https:'){sharedView();addEventListener('hashchange',sharedView)}
