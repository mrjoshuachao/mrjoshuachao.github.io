// Each browser publishes only its own snapshots. Receivers merge completed work
// by union and mutable results by revision, including removed review questions.
const studySync=(()=>{
 const prefix='hkstudy1-',configKey=storeKey+':cloud',rootKey=prefix+'head-'
 const readConfig=()=>{try{return JSON.parse(localStorage.getItem(configKey)||'null')}catch{return null}}
 let config=readConfig(),mode=config?'wait':'off',note='',loaded,waiting,connecting=false,active=false,rerun=false,pendingView=false
 const cache=new Map(),json=JSON.stringify
 let clock=0
 const rand=()=>Array.from(crypto.getRandomValues(new Uint8Array(9)),n=>n.toString(16).padStart(2,'0')).join('')
 const stamp=()=>`${clock=Math.max(clock+1,Date.now())}-${rand()}`
 const valid=t=>typeof t==='string'&&/^\d{13}-[a-f0-9]{18}$/.test(t)
 const guard=ok=>{if(!ok)throw Error('invalid snapshot')}
 function metadata(m){
  if(!m||typeof m!=='object')return {at:{}}
  const at=Object.fromEntries(Object.entries(m.at||{}).filter(([k,v])=>/^(last|plan|[emq]:.+)$/.test(k)&&valid(v)))
  return {at,last:Number.isInteger(m.last)&&m.last>0&&m.last<1100?m.last:undefined,rev:valid(m.rev)?m.rev:undefined}
 }
 const meta=()=>db.sync??={at:{}}
 function touch(...keys){
  const m=meta(),time=stamp()
  for(const key of keys)m.at[key]=time
  m.rev=time
  if(config)queue()
 }
 function remember(d){
  if(!Number.isInteger(d)||d<1||d>maxDay())return
  meta().last=d;touch('last');save()
 }
 function progress(d,k){
  if(isKanaDay(d)){touch(...(k==='quiz'?['q:'+d]:[]));return}
  meta().last=d
  touch('last',...(k==='quiz'?['q:'+d]:k==='kanaFill'?['q:'+d+':kanaFill']:[]))
 }
 function answer(q,a,e){
  const keys=[]
  if(!a.correct||(e&&today>=e.due))keys.push('e:'+q.id)
  if(q.type==='letter'&&q.id.startsWith('rom:'))keys.push('m:'+q.id.slice(4))
  touch(...keys)
 }
 function resume(){
  const d=meta().last
  return d&&d<=maxDay()?d:dayNow()
 }
 // No access tokens, notes, submission files or handwriting images are serialized.
 function portable(s){
  const {start,term,progress,errors,history,master={},sync={}}=s
  return {curriculum:2,introDays:111,calendarBase:defaultStart,start,term,progress,errors,master,sync:{last:sync.last,at:sync.at||{}},
   history:history.map(({d,date,kind,right,total,items,sid,papers,spent,trip})=>({d,date,kind,right,total,sid,papers,spent,
    trip:['fill','row','photo','street'].includes(trip)?trip:undefined,
    items:items.map(({q,a})=>({q:{...q,hints:q.hints?.[a.value]?{[a.value]:q.hints[a.value]}:undefined},
       a:{value:a.value,correct:a.correct,feedback:a.feedback,score:a.score}}))}))}
 }
 function checked(raw){
  const s=validateProgress({...raw,rate:.85,notes:{},boxes:{}})
  const dayKey=k=>/^[1-9]\d{0,3}$/.test(k)&&+k<1100
  guard(Object.entries(s.errors).every(([k,e])=>k===e.q.id&&/[:_]/.test(k)&&typeof e.wrong==='string'))
  guard(Object.values(s.master).every(v=>typeof v==='boolean'))
  for(const [k,p] of Object.entries(s.progress)){
   guard(dayKey(k)&&(!p.trained||p.trained.every(c=>typeof c==='string'&&KanaPad.supports(c))))
   guard(!p.quiz||[p.quiz.right,p.quiz.total].every(Number.isInteger))
  }
  guard(s.history.every(h=>!h.sid||valid(h.sid)))
  return portable(s)
 }
 // Old local records predate revisions. Keep both when they differ.
 const recordId=r=>r.sid||json([r.date,r.d,r.kind,r.items.map(({q,a})=>[q.id,a.value])])
 function merge(s){
  const before=json(portable(db)),m=meta(),at=s.sync.at
  const wins=k=>!!at[k]&&(!m.at[k]||at[k]>m.at[k])
  if(wins('plan')||(!m.at.plan&&db.start===defaultStart&&db.term===10)){db.start=s.start;db.term=s.term}
  if(wins('last'))m.last=s.sync.last
  for(const [d,p] of Object.entries(s.progress)){
   const l=db.progress[d]??={}
   if(p.read)l.read=true
   if(p.write)l.write=true
   if(p.souvenir)l.souvenir=true
   if(p.priorComplete)l.priorComplete=true
   if(p.trained){
    l.trained=uniq([...(l.trained||[]),...p.trained])
    if(lesson(+d).chars.every(c=>l.trained.includes(c)))l.write=true
   }
   if(p.quiz&&(!l.quiz||wins('q:'+d)))l.quiz=p.quiz
   if(p.kanaFill&&(!l.kanaFill||wins('q:'+d+':kanaFill')))l.kanaFill=p.kanaFill
   for(const k of exams.keys.slice(1)){
    if(p.exams?.[k]&&(!l.exams?.[k]||wins('q:'+d+':'+k))){
     l.exams??={};l.exams[k]=p.exams[k]
    }
   }
  }
  db.master??={}
  for(const [id,v] of Object.entries(s.master)){
   if(!Object.hasOwn(db.master,id)||wins('m:'+id))db.master[id]=v
  }
  for(const [id,v] of Object.entries(s.errors)){
   if(wins('e:'+id)||(!m.at['e:'+id]&&(!Object.hasOwn(db.errors,id)||v.due>db.errors[id].due)))db.errors[id]=v
  }
  for(const [k,t] of Object.entries(at)){
   if(!wins(k))continue
   if(k.startsWith('e:')&&!Object.hasOwn(s.errors,k.slice(2)))delete db.errors[k.slice(2)]
   m.at[k]=t
   clock=Math.max(clock,+t.slice(0,13))
  }
  const rows=new Map(db.history.map(r=>[recordId(r),r]))
  for(const r of s.history)if(!rows.has(recordId(r)))rows.set(recordId(r),r)
  db.history=[...rows.values()].sort((a,b)=>b.date.localeCompare(a.date)||(b.sid||'').localeCompare(a.sid||'')).slice(0,35)
  return before!==json(portable(db))
 }
 const labels={off:'雲端同步',wait:'等待同步',busy:'同步中',ok:'已同步',offline:'離線中',login:'請登入',fail:'同步暫停'}
 const cloudIcon=icon('CloudUpload',21)
 function badge(){
  return `<button class="syncBadge ${mode}" onclick="studySync.open()" aria-label="雲端同步，${labels[mode]}" title="${labels[mode]}">${mode==='ok'?icon('CircleCheck',19):mode==='busy'?icon('RefreshCw',19):['fail','login','offline'].includes(mode)?icon('TriangleAlert',19):cloudIcon}<span>${labels[mode]}</span></button>`
 }
 const lastTime=()=>config?.time?new Date(config.time).toLocaleString('zh-TW',{hour12:false,month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):'尚無'
 function paint(m=mode,n=''){
  mode=m;note=n
  $$('.syncBadge').forEach(b=>b.outerHTML=badge())
  if(modal.open&&$('#syncPanel'))$('#syncPanel').innerHTML=panelBody()
 }
 function panelBody(){
  const linked=!!config,need=!linked||mode==='login'
  const status=`<div class="syncStatus ${mode}"><div class="row">${cloudIcon}<b>${labels[mode]}</b>${linked?`<span>${htm(config.user)}</span>`:''}</div>
   ${linked?`<small>上次完成同步　${lastTime()}</small>`:''}${note?`<p>${htm(note)}</p>`:''}</div>`
  const ready=!!window.puter?.auth
  const actions=need?btn(connecting?'正在登入…':!ready?(loaded?'連線中…':'重新連線'):linked?'重新登入 Puter':'登入 Puter 並啟用','studySync.connect()','btn','UserRound','',(connecting||(!ready&&loaded))?'disabled':''):
    btn('立即同步','studySync.run()','btn','RefreshCw','',active?'disabled':'')
  return `${status}
   ${linked?'':deviceStudy.info()}
   <p>在 iPad 和 Mac 各開啟一次這個頁面，登入<strong>同一個 Puter 帳號</strong>。之後完成練習、交卷或重新開啟網頁時會自動同步。</p>
   <ul><li>同步課表日期、上次選課、已練的字、成績、錯題排程和最近 35 份答卷的文字。</li>
   <li>面試筆記、申請清單、手寫圖與觸控筆設定只留在這個瀏覽器。</li></ul>
   <p>第一次會合併兩邊的紀錄。離線時先存本機，恢復連線並開著網站就會補傳。換裝置前請確認顯示「已同步」。</p>
   <div class="row wrapbuttons">${actions}${linked?btn('關閉這台的同步','studySync.stop()','link') :btn('先用本機','closeBox()','link')}</div>
   <p class="helper">進度儲存在你的 Puter 帳號，適用該服務的額度與條款。本站不會自動購買額度。只在自己的裝置上登入。</p>
   <div class="row wrapbuttons">${ext('https://docs.puter.com/security/','帳號與權限')}${ext('https://docs.puter.com/user-pays-model/','服務額度')}${btn('本機備份','settings()','link','Download')}</div>`
 }
 function sdk(){
  if(window.puter?.auth)return Promise.resolve()
  if(!loaded)loaded=new Promise((resolve,reject)=>{
   const t=document.createElement('script')
   t.src='https://js.puter.com/v2/'
   t.referrerPolicy='origin'
   const bad=()=>{t.remove();loaded=null;reject(Error('sdk unavailable'))}
   const timeout=setTimeout(bad,18000)
   t.onload=()=>{clearTimeout(timeout);window.puter?.auth?resolve():bad()}
   t.onerror=()=>{clearTimeout(timeout);bad()}
   document.head.append(t)
  })
  return loaded
 }
 function open(){
  lightbox('跨裝置自動同步',`<div id="syncPanel">${panelBody()}</div>`)
  if(!window.puter?.auth){
   const task=sdk()
   paint(mode,note)
   task.then(()=>paint(mode,note)).catch(()=>paint('fail','暫時無法載入 Puter，請確認網路或內容阻擋設定。'))
  }
 }
 async function connect(){
  if(!window.puter?.auth)return open()
  if(connecting||active)return
  connecting=true
  paint(config?'login':'off','請在新視窗完成登入，允許這個網站使用你的 Puter 空間。')
  try{
   const p=window.puter
   await p.auth.signIn({attempt_temp_user_creation:false,request_auth:true})
   const user=await p.auth.getUser()
   if(user.is_temp||!user.uuid||!user.username){await p.auth.signOut();return paint(config?'login':'off','請使用可在兩台裝置登入的正式帳號。')}
   if(config&&config.uid!==user.uuid){await p.auth.signOut();return paint('login','帳號不同，沒有上傳。請登入原本的帳號。')}
   if(!config&&!confirm(`請先確認這個瀏覽器的進度都是你的。要將這些學習紀錄與 Puter 帳號 ${user.username} 合併並開啟自動同步嗎？`)){
    await p.auth.signOut();return paint('off')
   }
   const c=config||{uid:user.uuid,user:user.username,device:rand()}
   localStorage.setItem(configKey,json(c));config=c
   if(!c.sent&&(db.start!==defaultStart||db.term!==10)&&!meta().at.plan)touch('plan')
   if(!db.sync?.rev)touch()
   save()
  }catch(e){
   return paint(config?'login':'off',e?.error==='popup_blocked'?'請允許此網站開啟彈出式視窗後再登入。':'尚未完成登入。請確認網路和彈出式視窗設定後重試。')
  }finally{connecting=false;paint(mode,note)}
  return run()
 }
 async function stop(){
  if(!confirm('要關閉這台裝置的同步嗎？已存的本機和雲端紀錄都會保留。使用相同瀏覽器設定檔的人仍能看到本機資料。'))return
  clearTimeout(waiting)
  localStorage.removeItem(configKey);config=null;cache.clear()
  paint('off','已關閉自動同步。')
  try{await window.puter?.auth.signOut()}catch{}
 }
 // Chunks are immutable. Publish a new manifest only after every write succeeds.
 // Cap each part below the KV byte limit including JSON string escaping.
 const partKey=(id,i)=>prefix+'part-'+id+'-'+i
 const validManifest=m=>m&&valid(m.id)&&Number.isInteger(m.n)&&m.n>0&&m.n<=160
 async function readSnapshot(kv,manifest,check){
  guard(validManifest(manifest))
  let all=''
  for(let i=0;i<manifest.n;i++){
   check()
   const part=await kv.get(partKey(manifest.id,i))
   guard(typeof part==='string'&&part.startsWith('~'))
   all+=part.slice(1)
  }
  return checked(JSON.parse(all))
 }
 async function writeSnapshot(kv,key,payload,prev,check){
  const id=stamp(),len=100000,n=Math.ceil(payload.length/len),opts={disableSharing:true}
  guard(validManifest({id,n}))
  for(let i=0;i<n;i++){
   check()
   guard(await kv.set(partKey(id,i),'~'+payload.slice(i*len,(i+1)*len),opts)!==false)
  }
  check()
  guard(await kv.set(key,{id,n},opts)!==false)
  cache.set(key,id)
  if(validManifest(prev))for(let i=0;i<prev.n;i++){
   check()
   try{await kv.del(partKey(prev.id,i))}catch{break}
  }
 }
 function refresh(){
  if(!pendingView||modal.open)return
  pendingView=false
  if(page==='home'){day=resume();script='h'}
  week=clamp(week,1,weekOf(maxDay()))
  if(['review','home','plan','kana'].includes(page))goto(page,true)
 }
 function queue(delay=500){
  if(!config||connecting||mode==='login')return
  clearTimeout(waiting)
  if(!active)paint(navigator.onLine?'wait':'offline')
  waiting=setTimeout(run,delay)
 }
 async function run(){
  if(!config||connecting||mode==='login')return
  if(active){rerun=true;return}
  clearTimeout(waiting)
  if(!navigator.onLine)return paint('offline','連線後會自動重試。')
  if(invalidStored||failed)return paint('fail','無法確認這台裝置的進度，請先匯出備份並確認儲存空間。')
  active=true;rerun=false
  const c=config
  paint('busy')
  try{
   await sdk()
   const p=window.puter
   if(!config||c!==config)return
   if(!p.auth.isSignedIn())return paint('login','請重新登入原帳號以接續進度。')
   const token=p.authToken
   const check=()=>guard(config===c&&readConfig()?.device===c.device&&p.auth.isSignedIn()&&token===p.authToken)
   check()
   const u=await p.auth.getUser()
   check()
   if(u.uuid!==c.uid||u.is_temp)return paint('login','登入的帳號不同，已暫停傳輸。請重新登入原本的帳號。')
   check()
   const heads=await p.kv.list(rootKey+'*',true)
   guard(Array.isArray(heads))
   let prev,changed=false
   const key=rootKey+c.device
   const incoming=[]
   for(const h of heads){
    guard(h.key.startsWith(rootKey)&&validManifest(h.value))
    if(h.key===key)prev=h.value
    if(cache.get(h.key)!==h.value.id)incoming.push([h,await readSnapshot(p.kv,h.value,check)])
   }
   check()
   if(incoming.length){
    const savedResult=page==='result'?db.history[viewId]:null
    for(const [h,s] of incoming){
     if(merge(s))changed=true
     cache.set(h.key,h.value.id)
    }
    if(changed){
     if(savedResult)viewId=Math.max(0,db.history.indexOf(savedResult))
     save();guard(!failed);pendingView=true;refresh()
    }
   }
   const rev=meta().rev
   if(!prev||rev!==c.sent){
    const snapshot=portable(db)
    checked(snapshot)
    await writeSnapshot(p.kv,key,json(snapshot),prev,check)
   }
   check()
   c.time=Date.now();c.sent=rev
   localStorage.setItem(configKey,json(c))
   if(meta().rev!==rev)rerun=true
   paint(rerun?'wait':'ok',changed?'已合併這台裝置和雲端的進度。':'')
  }catch(e){
   if(c===config){
    const auth=e?.status===401||e?.code==='unauthorized'
    paint(auth?'login':navigator.onLine?'fail':'offline',auth?'登入已失效，請重新登入。':'尚未完成同步，紀錄仍在本機。請檢查網路或 Puter 額度，網站會自動重試。')
   }
  }finally{
   active=false
   paint(mode,note)
   if(config&&rerun)queue(100)
  }
 }
 // A storage event can arrive after the next edit in another tab. Keep the
 // previous values so an edit to one field need not replace the others.
 let tab
 function rememberLocal(raw){
  tab={db,raw,notes:{...db.notes},boxes:{...db.boxes}}
 }
 function mergeLocal(raw){
  const other=validateProgress(JSON.parse(raw)),snapshot=checked(other)
  const savedResult=page==='result'?db.history[viewId]:null
  let changed=merge(snapshot)
  if(savedResult)viewId=Math.max(0,db.history.indexOf(savedResult))
  if(other.sync.rev&&(!meta().rev||other.sync.rev>meta().rev))meta().rev=other.sync.rev
  // Only the local browser can supply these fields. Never add them to portable().
  for(const field of ['notes','boxes']){
   const prev=tab[field],current=db[field],incoming=other[field]
   for(const id of new Set([...Object.keys(prev),...Object.keys(incoming)])){
    if(!/^\d+$/.test(id)||current[id]!==prev[id])continue
    if(!Object.hasOwn(incoming,id))delete current[id]
    else if(field==='notes'||typeof incoming[id]==='boolean')current[id]=incoming[id]
   }
  }
  const originals=new Map(other.history.map(r=>[recordId(r),r]))
  for(const row of db.history){
   const source=originals.get(recordId(row))
   if(!source)continue
   row.items.forEach(({q,a},i)=>{
    if(q.type!=='ink'||a.img)return
    const item=source.items[i]
    if(item?.q.id===q.id&&item.q.answer===q.answer&&/^data:image\/png;base64,[a-z0-9+/=]+$/i.test(item.a.img)){
     a.img=item.a.img
     changed=true
    }
   })
  }
  return changed
 }
 function beforeSave(){
  // importDb() deliberately replaces the entire db. Never merge the prior
  // browser state into a newly imported backup.
  if(!failed&&tab?.db===db){
   const raw=localStorage.getItem(storeKey)
   if(raw&&raw!==tab.raw)mergeLocal(raw)
  }
  const raw=json(db)
  rememberLocal(raw)
  return raw
 }
 function start(){
  if(!failed)rememberLocal(localStorage.getItem(storeKey))
  for(const v of Object.values(meta().at))clock=Math.max(clock,+v.slice(0,13))
  if(config)run()
  const awake=()=>{if(!document.hidden&&config)queue(150)}
  addEventListener('online',awake)
  addEventListener('focus',awake)
  addEventListener('offline',()=>{if(config&&mode!=='login')paint('offline')})
  addEventListener('storage',e=>{
   if(e.key===configKey&&config&&readConfig()?.device!==config.device){config=null;paint('off')}
   if(e.key===storeKey&&e.newValue&&!failed){
    try{
     if(e.storageArea&&e.storageArea!==localStorage)return
     const raw=localStorage.getItem(storeKey)
     if(!raw||raw===tab?.raw||tab?.db!==db)return
     const changed=mergeLocal(raw)
     rememberLocal(raw)
     if(changed){pendingView=true;refresh()}
    }catch{/* Ignore unreadable data from another tab. */}
   }
  })
  modal.addEventListener('close',()=>setTimeout(refresh,0))
  document.addEventListener('visibilitychange',()=>{
   if(!document.hidden)awake()
   else if(config&&config.sent!==meta().rev)run()
  })
  setInterval(()=>{if(!document.hidden&&config&&navigator.onLine&&!active)run()},90000)
 }
 return {metadata,touch,remember,resume,answer,stamp,progress,badge,open,connect,run,stop,start,beforeSave,enabled:()=>!!config}
})()
window.studySync=studySync
window.rememberDay=studySync.remember
