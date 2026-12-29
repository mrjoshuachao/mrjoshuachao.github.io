import {createView} from './view.js?v=stand1'
import {stop,fitFrame,sample,compileCard,startCamera,captureImage,fileImage} from './tracking.js?v=stand1'

const el = id=>document.getElementById(id)
const show = (id,visible=true)=>el(id).hidden=!visible
const click = (id,fn)=>el(id).onclick=fn
const text = (id,string)=>el(id).textContent=string
let mode='home',current=sample,aspect=1.5,task=0,scanTimer,view,lastRpm=-1,lastStatus=''
function report(speed,blocked,heat,framing='') {
  const rpm=Math.round(speed*30/Math.PI)
  if(rpm!==lastRpm) {
    lastRpm=rpm
    text('rpm',rpm)
  }
  const status=blocked?'reverse':heat>.15?'fire':rpm>22?'glow':'idle'
  if(status+framing===lastStatus)return
  lastStatus=status+framing
  document.body.dataset.spin=status
  const captions={
    reverse:'順時針會回彈，試試逆時針',
    idle:'逆時針撥動圓環，讓火花綻放',
    glow:'繼續逆時針撥動，加速到 115 RPM',
    fire:'火花綻放！保持轉速'
  }
  el('tip').querySelector('span').textContent=framing||captions[status]
  el('tip').querySelector('use').setAttribute('href',status==='fire'?'#spark':'#ccw')
}
const modal = el('sheet')

function sheet(which,title) {
  for (const k of ['card','guide','notice']) show(k+'Panel',k===which)
  text('sheetTitle',title)
  if (!modal.open) modal.showModal()
  modal.scrollTop=0
}
function dismiss() {
  if (modal.open) modal.close()
}
function notice(title,message,primary,action,secondary,extra) {
  text('message',message)
  text('primary',primary)
  text('secondary',secondary)
  click('primary',()=>{dismiss();action()})
  click('secondary',()=>{dismiss();extra()})
  sheet('notice',title)
}
function cards() {
  const isDefault=current===sample
  show('restore',!isDefault)
  show('printCard',isDefault)
  text('cardHelp',isDefault?'A6 書封可用彩色或黑白列印，也可以在另一台螢幕上顯示。':current.weak?'圖案細節較少，可能不易辨識。可先試試看，或換成明暗對比更強的圖。':'已設定自己的圖案。開始 AR 後，請對準這張圖案的實體卡片或螢幕。')
  sheet('card',isDefault?'AR 書封':'我的 AR 卡片')
}
function useCard(card) {
  current=card
  document.querySelectorAll('.current').forEach(i=>i.src=card.src)
  cards()
}
function displayCard() {
  dismiss()
  show('display')
  el('tools').inert=el('control').inert=true
  el('stopDisplay').focus()
}
function hideCard() {
  show('display',false)
  el('tools').inert=el('control').inert=false
  cards()
}
function progress(message,info) {
  text('progress',message)
  text('busyInfo',info)
  show('busy')
}
function setMode(next) {
  ++task
  clearTimeout(scanTimer)
  stop()
  mode=document.body.dataset.mode=next
  document.body.classList.toggle('scanning',mode==='ar')
  if (modal.open) modal.close()
  show('busy',false)
  show('control',mode==='home')
  show('tools',mode!=='capture')
  show('actions',mode==='home')
  show('leave',mode==='ar')
  show('finder',false)
  show('capture',false)
  view?.setMode(mode)
}
function home() {setMode('home')}
function check3D() {
  if(view) return true
  notice('無法啟動 3D','請在支援 WebGL 的 Safari 或 Chrome 開啟遊戲。你也可以先在這台裝置上顯示卡片。','顯示卡片',displayCard,'重新載入',()=>location.reload())
  return false
}
function demo() {home()}
function resize() {
  view?.resize()
  if (mode==='ar'||mode==='capture') fitFrame(mode==='ar'?current.aspect:aspect,mode==='capture')
}
function scanState(found) {
  clearTimeout(scanTimer)
  show('finder',!found)
  show('control',found)
  document.body.classList.toggle('scanning',!found)
  if (!found) {
    const caption=el('scanHelp').querySelector('span')
    caption.textContent=current===sample?'將書平放，從下緣斜拍整張書封':'請對準整張卡片'
    scanTimer=setTimeout(()=>caption.textContent='靠近一點，避開反光並保持穩定',6500)
  }
}
function launch(shooting=false) {
  if (!check3D()) return
  setMode(shooting?'capture':'ar')
  progress('正在開啟相機','請允許相機使用權限')
  startCamera({
    target:shooting?null:current,view,progress,
    onReady(){
      show('busy',false)
      if(shooting){show('finder');show('capture')}
      else scanState(false)
      resize()
    },
    onFound:scanState,
    onError:msg=>{
      home()
      notice('相機模式無法啟動',msg,'再試一次',()=>launch(shooting),shooting?'從相簿選取':'3D 試玩',shooting?()=>el('file').click():demo)
    }
  })
}
async function prepare(source) {
  home()
  const id=task
  const update=p=>{ if(id===task) progress('正在分析圖案 '+p+'%','請稍候，圖案只會在此裝置上處理') }
  update(0)
  try {
    const c=await source()
    if(id!==task) return
    const result=await compileCard(c,update)
    if(id!==task) return
    show('busy',false)
    useCard(result)
  } catch(e) {
    if(id!==task) return
    show('busy',false)
    notice('請換一張圖案',e.message,'選擇圖片',()=>el('file').click(),'回到 AR 書封',cards)
  }
}
function cancelTask() {
  const previous=mode
  home()
  if(previous==='capture'||previous==='home') cards()
}

click('cards',cards)
click('changeCard',()=>{home();cards()})
click('goCards',()=>{home();cards()})
click('instructions',()=>sheet('guide','怎麼玩'))
click('close',dismiss)
modal.addEventListener('cancel',e=>{e.preventDefault();dismiss()})
modal.addEventListener('click',e=>{
  if(e.target!==modal) return
  const r=modal.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) dismiss()
})
click('large',displayCard)
click('show',displayCard)
click('stopDisplay',hideCard)
click('restore',()=>useCard(sample))
click('take',()=>launch(true))
click('choose',()=>el('file').click())
el('file').onchange=e=>{
  const f=e.target.files[0]
  e.target.value=''
  if(f) prepare(()=>fileImage(f))
}
document.querySelectorAll('[data-aspect]').forEach(b=>b.onclick=()=>{
  aspect=Number(b.dataset.aspect)
  document.querySelectorAll('[data-aspect]').forEach(other=>other.setAttribute('aria-pressed',String(other===b)))
  resize()
})
click('stopCapture',cancelTask)
click('snap',()=>{
  try {
    const c=captureImage()
    prepare(()=>c)
  }catch(e) {
    home()
    notice('請重新拍攝',e.message,'重新拍攝',()=>launch(true),'回到 AR 書封',cards)
  }
})
click('cancel',cancelTask)
click('start',()=>launch())
click('use',()=>launch())
click('reset',()=>view?.reset())
click('leave',home)
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||modal.open) return
  if(!el('display').hidden) hideCard()
  else if(!el('busy').hidden) cancelTask()
  else if(mode!=='home') home()
})
window.addEventListener('pagehide',home)
window.addEventListener('resize',resize)
window.addEventListener('pageshow',resize)
el('feed').addEventListener('resize',resize)
window.visualViewport?.addEventListener('resize',resize)
el('world').addEventListener('webglcontextlost',e=>{
  e.preventDefault()
  home()
  notice('3D 畫面中斷','請重新開啟遊戲，或先在此裝置顯示卡片。','重新開啟',()=>location.reload(),'顯示卡片',displayCard)
})
try {view=createView(report)} catch(e){console.warn('WebGL',e);if(!location.search.includes('card')) check3D()}
if(new URLSearchParams(location.search).has('card')) displayCard()
