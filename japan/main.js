function settings(){
 lightbox("學習設定",`<div class="row split cloudPref"><b>跨裝置學習</b>${studySync.badge()}</div><form class="stack settings" onsubmit="applySettings(event)">
 <label>計畫第一天<input type="date" required id="start" value="${db.start}" min="2026-01-01" max="2028-09-15"></label>
 <label>目標入學月份<select id="term">${[10,4].map(t=>`<option value="${t}" ${db.term===t?'selected':''}>2028 年 ${t} 月 · ${t===10?'秋季':'春季'}</option>`).join('')}</select></label>
 <label>日語播放速度<select id="rate">${[.65,.85,1].map((r,i)=>`<option value="${r}" ${db.rate===r?'selected':''}>${['慢速','跟讀','正常'][i]}</option>`).join('')}</select></label>
 <small>進度按課程天數保存，調整第一天會移動課表日期，請另外核對考期。原計畫自 2026/12/17 開始，至 2027/7/4 完成 N5 複習。正式日期以當期公告為準。</small>
 <button class="btn" type="submit">套用設定</button></form>
 <hr><h3>進度與備份</h3><p>在不同裝置登入同一個帳號即可自動同步。也可以匯出完整 JSON 備份，保留本機筆跡與私人筆記。匯入會取代本機紀錄，啟用同步時再與雲端合併。</p>
 <div class="row wrapbuttons">${btn("匯出進度","exportDb()","outline small","Download")}${btn("匯入備份","$('#loadDb').click()","outline small","Upload")}<input type="file" accept=".json,application/json" id="loadDb" hidden onchange="importDb(this.files[0]);this.value=\'\'"></div><hr>
 <div class="row split">${btn('iPad 使用方式','ipadHelp()','link','Tablet')}${btn('教材來源與授權','credits()','link','LibraryBig')}</div>`)
}
function applySettings(e){
 e.preventDefault();let d=$('#start').value,t=+$('#term').value
 if(d>=`2028-${n2(t)}-01`){msg('請把第一天設在入學月份之前。');return}
 if(db.start!==d||db.term!==t)studySync.touch("plan");db.start=d;db.term=t;db.rate=+$('#rate').value;save();closeBox();todayGo()
}
function exportDb(){download('東川日和-'+today+'.json',JSON.stringify({app:storeKey,db}));msg('備份包含答卷、錯題和面試筆記，請妥善保存。')}
function validateProgress(o){
  const date=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&iso(asDate(s))===s
  const assert=b=>{if(!b)throw 0}
  const isRecord=x=>x&&typeof x==='object'&&!Array.isArray(x)
  const dayNum=n=>Number.isInteger(n)&&n>0&&n<1100
  const checkQ=q=>q&&dayNum(q.day)&&typeof q.type==='string'&&Object.hasOwn(labelType,q.type)&&(q.sound==null||typeof q.sound==='string')&&typeof q.prompt==='string'&&typeof q.answer==='string'&&(q.type==='ink'?KanaPad.supports(q.answer):Array.isArray(q.options)&&q.options.every(s=>typeof s==="string")&&q.options.includes(q.answer))&&typeof q.id==='string'&&!Object.hasOwn(Object.prototype,q.id)
  assert(isRecord(o)&&[10,4].includes(o.term)&&[.65,.85,1].includes(o.rate)&&date(o.start)&&o.start>='2026-01-01'&&o.start<`2028-${n2(o.term)}-01`)
  assert([o.errors,o.progress,o.notes,o.boxes,o.master||{}].every(isRecord))
  assert(Object.values(o.errors).every(e=>checkQ(e.q)&&date(e.due)&&Number.isInteger(e.round)&&e.round>=0&&e.round<3&&Number.isInteger(e.times)))
  assert(Object.values(o.progress).every(v=>isRecord(v)&&(!v.trained||Array.isArray(v.trained))))
  assert(Object.values(o.notes).every(s=>typeof s==='string')&&Array.isArray(o.history)&&o.history.length<=35&&o.history.every(r=>date(r.date)&&dayNum(r.d)&&Number.isInteger(r.right)&&Number.isInteger(r.total)&&r.items.every(({q,a})=>checkQ(q)&&typeof a.correct==='boolean')))
  return {sync:studySync.metadata(o.sync),start:o.start,term:o.term,rate:o.rate,progress:o.progress,errors:o.errors,boxes:o.boxes,notes:o.notes,history:o.history,master:o.master||{},seen:!!o.seen,penOnly:o.penOnly===true}
}
async function importDb(file){
 if(!file)return
 try{
  if(file.size>20000000)throw 0
  const json=JSON.parse(await file.text())
  if(json.app!==storeKey)throw 0
  const o=validateProgress(json.db)
  if(confirm(`即將用 ${o.start} 開始的計畫取代這台裝置的紀錄，確定匯入？`)){localStorage.setItem(storeKey,JSON.stringify(o));db=o;invalidStored=false;failed=false;studySync.touch();closeBox();jump(studySync.resume());msg('進度已匯入。')}
 }catch(e){msg('無法匯入。請確認是本站備份，且瀏覽器空間充足。')}
}
function credits(){lightbox("教材與授權",`<h3>學習內容</h3><p>參考日本國際交流基金《いろどり 生活の日本語》入門（A1）、初級 1、初級 2（A2）共 54 課。每課詞語與句型連結原課本。中文講解、情境短文和每日基本題依教材重新編寫。選練歷屆試題會連到原題，另附本站撰寫的解析。A1、A2 是教材分級，不能直接換算 JLPT 級數。</p><div class="sources">${ext(KP,'官方假名表')}${ext(KIT,'課程詞表與句型')}${ext(links.tw,'繁體中文教材')}${ext(links.jf,'JLPT 題型')}</div>
 ${btn('查看官方問題集與歷屆出處','openPaperIndex()','link','FileText','ChevronRight')}<h3>發音與記憶</h3><p>104 個假名示範由 FUN Japanese Learning（Asuka Tsuchiya）錄音、Arsalan Anwari 彙編，取自 ${ext('https://huggingface.co/datasets/arsalan-anwari/kana-sounds','Kana Sounds')}，依 ${ext('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0')} 使用，原始 MP3 未變更。詞句則使用瀏覽器的日語合成語音。重音及斷句以各課真人原音為準。若朗讀沒有聲音，請檢查音量與日文語音設定。圖像、台語和華語聯想僅幫助記憶。</p>
 <div class="sources">${ext(links.memo,'王可樂日語')}${ext(links.wunan,'五南・聯想法')}</div>
 <h3>手寫、圖示與插畫</h3><p>假名筆順圖取自 ${ext('https://kanjivg.tagaini.net/','KanjiVG')} © 2009–2026 Ulrich Apel，擷取、重繪與動畫依 ${ext('https://creativecommons.org/licenses/by-sa/3.0/','CC BY-SA 3.0')} 分享。依筆畫特徵做近似比對，可能誤判個人筆跡。圖示採用 ${ext('https://lucide.dev/license','Lucide')}，授權文字保留於 icons.js。</p>
 <details><summary>北海道意象插畫製作</summary><p>使用內建 ImageGen 生成，非東川實景。提示詞為日本復古鐵道旅行海報風、冬日大雪山、紅色單節列車、雪松與小屋、紙張質感，左側留白。</p></details>`)}
function ipadHelp(){lightbox('用 iPad 與 Apple Pencil 練習',`<ol>
<li>用 iPad 的 Safari 開啟本站。點「分享」再選「加入主畫面」，之後可從圖示直接開始學習。</li>
<li>打開「手寫練習」或測驗的手寫題，把筆尖落在方格內。點眼睛可切換範本，按「看筆順」可以重播示範。</li>
<li>如果手掌碰到畫面會留下筆跡，勾選「僅限手寫筆」。若沒有偵測到筆，確認 Apple Pencil 已配對並有電，也可以先取消勾選測試手指書寫。</li>
<li>需要捲動網頁時，請從方格外側滑動。交卷後可以在錯題本的「測驗紀錄」看到筆跡與訂正。</li></ol>
 <p class="notice">用 Safari 或主畫面圖示開啟網站，在常用的入口點「雲端同步」，與 Mac 登入同一個 Puter 帳號。交卷後等到顯示「已同步」，就可以換裝置。面試筆記與筆跡圖片保留在原本的瀏覽器。</p>
 ${btn('雲端同步','studySync.open()','btn','RefreshCw')}`)}
loadProgress()
day=studySync.resume()
week=weekOf(day)
window.speechSynthesis?.getVoices()
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&iso(new Date())!==today){let same=day===dayNow();today=iso(new Date());if(page==='home'&&same)todayGo()}})
goto('home')
studySync.start()
const shortLinks={'#calendar':()=>planAt(day),'#sync':()=>studySync.open(),'#papers':()=>openPaperIndex()}
function sharedView(){
 const open=shortLinks[location.hash]
 if(typeof open==='function'){
  history.replaceState(null,'',location.pathname+location.search)
  open()
 }
}
if(location.protocol==='https:'){sharedView();addEventListener('hashchange',sharedView)}
