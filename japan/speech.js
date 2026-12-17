// Browser voice identifiers and installed voices vary by device. Never sync them.
const readingVoice=(()=>{
 const prefKey=storeKey+':speech-v1'
 let choice='',useClips=false,sequence=false,engine=window.speechSynthesis
 const identity=v=>v.voiceURI||v.name+'|'+v.lang
 const character=v=>/eloquence|novelty|\b(Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley)\b/i.test(`${v.voiceURI} ${v.name}`)
 const score=v=>{
  const id=`${v.name} ${v.voiceURI}`
  const tier=/premium|特級|最高品質|プレミアム|siri/i.test(id)?70:
   /enhanced|增強|增强|提高品質|高品質|拡張|neural|natural/i.test(id)?55:0
  return (character(v)?-500:0)+(v.localService?150:0)+tier+
   (/com\.apple\.(voice|speech)|kyoko|otoya|きょうこ|おとや/i.test(id)?15:0)+
   (/^ja[-_]jp$/i.test(v.lang)?5:0)+(v.default?1:0)
 }
 function list(){
  const entries=new Map()
  let voices
  try{voices=engine?.getVoices?.()||[]}catch{return []}
  for(const v of voices){
   if(/^ja(?:[-_]|$)/i.test(v.lang)&&!entries.has(identity(v)))entries.set(identity(v),v)
  }
  return [...entries.values()].sort((a,b)=>score(b)-score(a)||a.name.localeCompare(b.name))
 }
 function pick(localOnly=false,items=list()){
  const pool=localOnly?items.filter(v=>v.localService===true):items
  return pool.find(v=>identity(v)===choice)||pool[0]
 }
 function readPrefs(){
  try{
   const o=JSON.parse(localStorage.getItem(prefKey)||'{}')
   choice=typeof o.voice==='string'?o.voice:''
   useClips=o.recorded===true
   db.rate=[.65,.85,1].includes(o.rate)?o.rate:(db.rate===.65 ? .65 : 1)
  }catch{}
 }
 function savePrefs(){
  try{localStorage.setItem(prefKey,JSON.stringify({voice:choice,recorded:useClips,rate:db.rate}))}
  catch{msg('這次調整只在目前分頁生效。')}
  refresh()
 }
 const speedLabel=()=>db.rate===1?'自然':db.rate===.85?'跟讀':'慢速'
 const sample='おはようございます。今日は、いい天気ですね。'
 function setSequence(on){
  sequence=on
  const b=$('#playRow')
  if(b){b.innerHTML=icon(on?'Pause':'Play',16)+(on?'停止播放':'依序播放');b.setAttribute('aria-pressed',String(on))}
 }
 function stop(){
  speakingToken++
  clearTimeout(speechTimer)
  if(typeof coursePlayer!=='undefined')coursePlayer.stop()
  if(tts){tts.onend=tts.onerror=null;tts=null;engine?.cancel()}
  $$('.speaking').forEach(el=>el.classList.remove('speaking'))
  if(sequence)setSequence(false)
 }
 // Keep the Japanese spelling for prosody. Use the textbook reading for
 // counters, dates and ambiguous words, without changing the displayed text.
 function word([text,meaning,kana]){
  if(/[0-9０-９]/.test(text)||/^(何階|何時|何日|私|日本|今日|明日|昨日|上|下|中|家|辛い|大雪|分別する|片面)$/.test(text))return kana
  if(text==='あめ'&&meaning==='糖果')return '飴'
  if(text==='はし'&&meaning==='筷子')return '箸'
  if(text==='のり'&&meaning==='膠水')return '糊'
  return text
 }
 function pronounce(text){
  const k=hira(text)
  const single={'を':'オ','は':'ハ','へ':'ヘ','ん':'ン','ぢ':'ジ','づ':'ズ'}
  if(Object.hasOwn(single,k))return single[k]
  return text.replaceAll('東川','ひがしかわ').replaceAll('こんにちわ','こんにちは').replaceAll('こんばんわ','こんばんは')
   .replace('十二時から一時まで','じゅうにじから、いちじまで').replace('夏祭り　七月七日、午後六時','夏祭り。しちがつなのか、午後ろくじ')
   .replace('歩いて10分','歩いてじゅっぷん').replace('バスで20分','バスでにじゅっぷん')
   .replace('一階は食品、二階は服と靴、三階は家具','いっかいは食品、にかいは服と靴、さんがいは家具')
   .replace(/^昨日は/,'きのうは').replace(/(ます|です|たいです|ました)か。$/,'$1か？')
 }
 const mobile=()=>/iPhone|iPod|iPad|Android|Mobile/i.test(navigator.userAgent)||defaultPenOnly
 const autoFiles=v=>mobile()||!v||character(v)||!v.localService
 const preferFiles=v=>choice==='course'||(!(v&&identity(v)===choice)&&autoFiles(v))
 function label(v,kana){
  if(kana&&(useClips||preferFiles(v)))return '真人錄音'
  return preferFiles(v)?'課程音檔':v.name
 }
 let speechTimer
 function play(text,el,after,isNote=false,inRow=false,onFailure){
  if(!inRow)stop()
  const token=++speakingToken,v=pick(isNote)
  let ended=false
  const live=()=>!ended&&token===speakingToken
  const finish=err=>{
   if(!live())return
   ended=true
   clearTimeout(speechTimer)
   el?.classList.remove('speaking')
   tts=null
   if(err){
    setSequence(false)
    if(onFailure)onFailure(err);else msg(err);return
   }
   if(onFailure&&after){after();return}
   if(after)setTimeout(()=>{if(token===speakingToken)after()},db.rate<1?650:400)
  }
  function system(failed){
   if(!engine||!window.SpeechSynthesisUtterance||!v)return failed()
   const fail=()=>{
    if(!live()||tts!==u)return
    clearTimeout(speechTimer)
    tts=null
    engine.cancel()
    failed()
   }
   let u
   try{
    u=tts=new SpeechSynthesisUtterance(isNote?text.replaceAll('東川','ひがしかわ'):pronounce(text))
    u.lang='ja-JP'
    u.voice=v
    u.rate=db.rate
    u.onend=()=>{if(tts===u)finish()}
    u.onerror=fail
    u.onstart=()=>{
     if(tts!==u)return
     clearTimeout(speechTimer)
     speechTimer=setTimeout(fail,8000+text.length*750/db.rate)
    }
    if(engine.paused)engine.resume()
    speechTimer=setTimeout(fail,3000)
    engine.speak(u)
   }catch{if(u)fail();else failed()}
  }
  el?.classList.add('speaking')
  // Answer text must never enter the public catalog or a remote synthesizer.
  if(isNote){
   const unavailable=()=>finish('朗讀私人筆記需要本機日文聲音。請先在裝置下載日語音色，再重新偵測。')
   if(v?.localService!==true)return unavailable()
   return system(unavailable)
  }
  const key=hira(text)
  const files=typeof coursePlayer!=='undefined'
  const clip=files&&Object.hasOwn(clips,key)?clips[key]:null
  const parts=files&&coursePlayer.resolve(text)
  const options=[]
  if(clip&&(useClips||preferFiles(v)))options.push('kana')
  if(parts&&preferFiles(v))options.push('course')
  if(v)options.push('system')
  if(clip&&!options.includes('kana'))options.push('kana')
  if(parts&&!options.includes('course'))options.push('course')
  if(clip||parts)coursePlayer.unlock(options[0]==='course')
  function attempt(){
   if(!live())return
   const mode=options.shift()
   if(!mode)return finish('無法播放日語。請確認網路和媒體音量，再點一次播放，或到語音設定改選本機音色。')
   if(mode==='system')return system(attempt)
   coursePlayer.play(parts,mode==='kana'?clip:null,db.rate,()=>finish(),attempt)
  }
  attempt()
 }
 function playRow(list){
  if(sequence){stop();return}
  stop();setSequence(true)
  const els=$$('.soundTile')
  const next=i=>{
   if(!sequence)return
   if(i>=list.length)return setSequence(false)
   play(list[i],els[i],()=>next(i+1),false,true)
  }
  next(0)
 }
 function refresh(){
  const items=list(),preferred=pick(false,items)
  $$('[data-speaker]').forEach(el=>{el.textContent=label(preferred,el.dataset.speaker==='kana')})
  if(!modal.open||!$('#voiceChoice'))return
  const sel=$('#voiceChoice')
  const names=items.map(v=>v.name)
  const option=v=>{
   let extra=''
   if(names.filter(n=>n===v.name).length>1)extra=/premium/i.test(v.voiceURI)?' · Premium':/enhanced/i.test(v.voiceURI)?' · Enhanced':/compact/i.test(v.voiceURI)?' · 標準':''
   return `<option value="${htm(identity(v))}">${htm(v.name+extra)}${v.localService?'':' · 線上'}</option>`
  }
  const group=(label,vs)=>vs.length?`<optgroup label="${label}">${vs.map(option).join('')}</optgroup>`:''
  const auto=autoFiles(items[0])?'課程音檔':items[0].name
  const html=`<option value="">自動選擇 · ${htm(auto)}</option><option value="course">課程音檔 · 日語合成女聲</option>`+group('日文聲音',items.filter(v=>!character(v)))+group('其他音色',items.filter(character))
  if(sel.dataset.signature!==html){sel.innerHTML=html;sel.dataset.signature=html}
  const available=choice==='course'||items.some(v=>identity(v)===choice)
  sel.value=available?choice:''
  $('#voiceHint').textContent=choice&&!available?'原選音色目前無法使用，暫用自動選擇。':(preferFiles(preferred)?'課程音檔 · 不必安裝日文音色':(preferred.localService?'本機朗讀':'線上朗讀')+' · '+preferred.name)+'　／　'+speedLabel()
  $('#voiceKana').value=useClips?'clips':'system'
  $('#voiceRate').value=String(db.rate)
 }
 function open(){
  lightbox('日語發音',`<div class="talkPrefs">
   <div class="voiceSample"><p lang="ja">${sample}</p>
    <div class="row center wrapbuttons">${btn('試聽句子','readingVoice.preview(this)','btn small','Volume2','','id="sampleVoice"')}${btn('試聽「あ」','readingVoice.preview(this,true)','outline small','Play')}${ib('Pause','停止播放','halt()')}</div></div>
   <div class="voiceSelect"><label for="voiceChoice">日文聲音</label>${btn('重新偵測','readingVoice.refresh()','link','RefreshCw')}</div>
   <select id="voiceChoice" onchange="readingVoice.change(this)"></select>
   <small id="voiceHint" role="status"></small>
   <div class="voiceFields"><label>朗讀速度<select id="voiceRate" onchange="readingVoice.change(this)"><option value="1">自然 · 1×</option><option value="0.85">跟讀 · 0.85×</option><option value="0.65">慢速 · 0.65×</option></select></label>
   <label>假名單音<select id="voiceKana" onchange="readingVoice.change(this)"><option value="system">跟隨日文聲音</option><option value="clips">真人錄音</option></select></label></div>
   <small>手機與平板預設播放課程音檔，假名單音使用真人錄音。電腦優先使用本機日語音色。私人回答只能使用本機日語音色。設定只儲存在此瀏覽器。</small>
   <details><summary>在 Apple 裝置加入更多日語聲音</summary>
   <p>在 ${ext('https://support.apple.com/zh-tw/guide/ipad/ipad9a247097/ipados','iPad')} 或 ${ext('https://support.apple.com/zh-tw/guide/iphone/iph96b214f0/ios','iPhone')} 開啟「設定」→「輔助使用」→「閱讀與朗讀」（舊版稱「語音內容」）→「聲音」→「日文」。</p>
   <p>在 ${ext('https://support.apple.com/zh-tw/guide/mac-help/mchlp2290/mac','Mac')} 開啟「系統設定」→「輔助使用」→「閱讀與朗讀」，到「系統聲音」旁的資訊按鈕找日文。</p>
   <p>若有增強版可下載，完成後回來按「重新偵測」。網頁只能使用瀏覽器提供的音色，無法直接指定 Siri。私人面試筆記一律使用本機語音。</p></details>
   <div class="row end">${btn('完成','closeBox()','btn','Check')}</div></div>`)
  refresh()
 }
 function change(el){
  stop()
  if(el.id==='voiceChoice')choice=el.value
  if(el.id==='voiceRate')db.rate=Number(el.value)
  if(el.id==='voiceKana')useClips=el.value==='clips'
  savePrefs()
 }
 function start(){
  readPrefs()
  engine?.addEventListener?.('voiceschanged',refresh)
  addEventListener('pagehide',stop)
  addEventListener('pageshow',refresh)
  addEventListener('focus',refresh)
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
  refresh()
 }
 function bar(kana){
  const v=pick()
  return `<div class="row split speechbar"><button class="link voicePrefs" onclick="readingVoice.open()" aria-label="語音設定與試聽">${icon('AudioLines',18)}語音設定<span data-speaker="${kana?'kana':'word'}">${htm(label(v,kana))}</span>${icon('ChevronDown',15)}</button>${btn('依序播放','playHomeList()','link','Play','','id="playRow" aria-pressed="false"')}</div>`
 }
 return {play,playRow,stop,word,open,start,bar,refresh,change,preview:(el,kana=false)=>play(kana?'あ':sample,el)}
})()
function halt(){readingVoice.stop()}
function speak(s,el,after,privateText=false){readingVoice.play(s,el,after,privateText)}
const readVoice=p=>readingVoice.word(p)
function speakList(list){readingVoice.playRow(list)}
