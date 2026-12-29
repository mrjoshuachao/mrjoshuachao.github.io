import {createView} from './view.js'
import {stop,fitFrame,sample,compileCard,startCamera,captureImage,fileImage} from './tracking.js'

const el = id=>document.getElementById(id)
const show = (id,visible=true)=>el(id).hidden=!visible
const click = (id,fn)=>el(id).onclick=fn
const text = (id,string)=>el(id).textContent=string
const tip = (message,rotate=false)=>{
  el('tip').querySelector('span').textContent=message
  el('tip').querySelector('svg').style.visibility=rotate?'visible':'hidden'
  el('tip').querySelector('svg').style.width=rotate?'1.35em':'0'
}
let mode='home',current=sample,aspect=1.5,panel,score=0,task=0,wonTimer,scanTimer,view
const modal = el('sheet')

function sheet(which,title) {
  panel=which
  for (const k of ['card','guide','notice','win']) show(k+'Panel',k===which)
  text('sheetTitle',title)
  if (!modal.open) modal.showModal()
  modal.scrollTop=0
}
function dismiss() {
  if (modal.open) modal.close()
  if (panel==='win') home()
  panel=null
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
  text('cardHelp',isDefault?'把範例印出來，或在另一台螢幕上顯示。也可以換成你手邊的彩色圖案。':current.weak?'圖案細節較少，可能不易辨識。可先試試看，或換成明暗對比更強的圖。':'已設定自己的圖案。開始 AR 後，請對準這張圖案的實體卡片或螢幕。')
  sheet('card',isDefault?'AR 卡片':'我的 AR 卡片')
}
function useCard(card) {
  current=card
  document.querySelectorAll('.current').forEach(i=>i.src=card.src)
  cards()
}
function displayCard() {
  dismiss()
  show('display')
  el('menu').inert=true
  el('stopDisplay').focus()
}
function hideCard() {
  show('display',false)
  el('menu').inert=false
  cards()
}
function progress(message,info) {
  text('progress',message)
  text('busyInfo',info)
  show('busy')
}
function resetScore() {
  score=0
  el('score').querySelector('b').textContent='0'
}
function setMode(next) {
  ++task
  clearTimeout(wonTimer)
  clearTimeout(scanTimer)
  stop()
  mode=document.body.dataset.mode=next
  if (modal.open) modal.close()
  panel=null
  show('busy',false)
  show('menu',mode==='home')
  show('hud',mode==='ar'||mode==='demo')
  show('tip',mode==='demo')
  show('finder',false)
  show('capture',false)
  resetScore()
  view?.setMode(mode)
}
function home() {setMode('home')}
function check3D() {
  if(view) return true
  notice('無法啟動 3D','請在支援 WebGL 的 Safari 或 Chrome 開啟遊戲。你也可以先在這台裝置上顯示卡片。','顯示卡片',displayCard,'重新載入',()=>location.reload())
  return false
}
function demo() {
  if(!check3D()) return
  tip('拖曳旋轉小島，點擊收集 5 顆星星',true)
  setMode('demo')
}
function resize() {
  view?.resize()
  if (mode==='ar'||mode==='capture') fitFrame(mode==='ar'?current.aspect:aspect,mode==='capture')
}
function scanState(found) {
  clearTimeout(scanTimer)
  show('finder',!found)
  show('tip',found)
  if (found) {
    tip('移動裝置，點擊金色星星')
  } else {
    const caption=el('scanHelp').querySelector('span')
    text('changeCard',score?'換卡重玩':'更換卡片')
    caption.textContent=score?'重新對準卡片就能繼續':'請將整張卡片對準鏡頭'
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
function collected() {
  ++score
  el('score').querySelector('b').textContent=String(score)
  el('score').classList.remove('pop')
  void el('score').offsetWidth
  el('score').classList.add('pop')
  if(score===5) {
    tip('五顆星星都找到了！')
    wonTimer=setTimeout(()=>sheet('win','全數收集！'),610)
  } else if(mode==='demo') tip('拖曳旋轉小島，尋找其他星星',true)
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
    notice('請換一張圖案',e.message,'選擇圖片',()=>el('file').click(),'回到 AR 卡片',cards)
  }
}
function cancelTask() {
  const previous=mode
  home()
  if(previous==='capture'||previous==='home') cards()
}

click('cards',cards)
click('changeCard',()=>{home();cards()})
click('goCards',cards)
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
    notice('請重新拍攝',e.message,'重新拍攝',()=>launch(true),'回到 AR 卡片',cards)
  }
})
click('cancel',cancelTask)
click('start',()=>launch())
click('use',()=>launch())
click('try',demo)
click('leave',home)
click('return',home)
click('replay',()=>{
  panel=null
  modal.close()
  resetScore()
  view.reset()
  if (mode==='demo') demo()
  else tip('移動裝置，點擊金色星星')
})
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
for(let i=0;i<25;i++) {
  const spark=document.createElement('i')
  const w=i%3?8:18
  spark.style.cssText='width:'+w+'px;height:'+w*1.4+'px;left:'+((i*33.9+7)%97)+'%;top:'+((i*17.1+12)%68)+'%;animation-delay:'+(-i*.53)+'s'
  el('twinkles').appendChild(spark)
}
try {view=createView(collected)} catch(e){console.warn('WebGL',e)}
if(new URLSearchParams(location.search).has('card')) displayCard()
