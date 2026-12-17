// The date of the device controls the print. Choosing a lesson on the calendar
// or resuming a lesson from another device must not move the gallery.
const views=(()=>{
 const prints=[
  ["大雪山","cover.jpg","大雪山","だいせつざん","雪松下的旅人"],
  ["小樽運河","scene-otaru.webp","小樽運河","おたるうんが","倉庫前的雪燈"],
  ["中富良野・薰衣草","scene-nakafurano.webp","中富良野町","なかふらのちょう","紫色花田"],
  ["知床五湖","scene-shiretoko.webp","知床五湖","しれとこごこ","湖畔雙鹿"],
  ["函館・八幡坂","scene-hachiman.webp","八幡坂","はちまんざか","通往港口的坡道"],
  ["美瑛・青池","scene-aoi.webp","白金青い池","しろがねあおいいけ","白樺與碧水"],
  ["洞爺湖","scene-toya.webp","洞爺湖","とうやこ","湖心秋色"],
  ["札幌・大通公園","scene-odori.webp","大通公園","おおどおりこうえん","丁香盛開"],
  ["釧路濕原","scene-kushiro.webp","釧路湿原","くしろしつげん","蘆葦與飛鶴"],
  ["積丹・神威岬","scene-kamui.webp","神威岬","かむいみさき","海角小徑"],
  ["層雲峽・銀河瀑布","scene-sounkyo.webp","銀河の滝","ぎんがのたき","秋林飛瀑"],
  ["網走・流冰","scene-abashiri.webp","網走","あばしり","破冰之旅"],
  ["函館・五稜郭","scene-goryokaku.webp","五稜郭","ごりょうかく","星形城郭的春天"],
  ["登別・地獄谷","scene-noboribetsu.webp","登別地獄谷","のぼりべつじごくだに","谷間白煙"],
  ["禮文島望利尻富士","scene-rishiri.webp","利尻富士","りしりふじ","海上孤峰"],
  ["音更・十勝牧場","scene-tokachi.webp","十勝牧場","とかちぼくじょう","牧場午後"],
  ["摩周湖","scene-mashu.webp","摩周湖","ましゅうこ","霧中湖心島"],
  ["函館・金森倉庫","scene-kanemori.webp","金森赤レンガ倉庫","かねもりあかれんがそうこ","紅磚倉庫"],
  ["旭川・旭橋","scene-asahibashi.webp","旭橋","あさひばし","雪中的鋼橋"],
  ["大空町・芝櫻","scene-shibazakura.webp","ひがしもこと芝桜公園","ひがしもことしばざくらこうえん","滿山芝櫻"],
  ["支笏湖","scene-shikotsu.webp","支笏湖","しこつこ","湖畔紅橋"],
  ["宗谷岬","scene-soya.webp","宗谷岬","そうやみさき","北端之海"],
  ["二世谷・羊蹄山","scene-yotei.webp","羊蹄山","ようていざん","雪原遠行"],
  ["美瑛・拼布之路","scene-patchwork.webp","美瑛町","びえいちょう","丘陵與麥田"],
  ["阿寒湖","scene-akan.webp","阿寒湖","あかんこ","秋日浮舟"],
  ["室蘭・地球岬","scene-chikyu.webp","地球岬","ちきゅうみさき","岬上的白燈塔"],
  ["定山溪・二見吊橋","scene-jozankei.webp","二見吊橋","ふたみつりばし","楓林吊橋"],
  ["鶴居村","scene-tsurui.webp","鶴居村","つるいむら","雪中鶴舞"],
  ["帶廣・幸福車站","scene-kofuku.webp","幸福駅","こうふくえき","原野小站"],
  ["七飯・大沼公園","scene-onuma.webp","大沼公園","おおぬまこうえん","湖上的小橋"],
  ["東川町・稻田","scene-higashikawa.webp","東川町","ひがしかわちょう","山下金色稻田"]
 ]
 const wrapIndex=i=>(i%prints.length+prints.length)%prints.length
 const index=(date=iso(new Date()))=>wrapIndex(diff(date,'2026-12-17'))
 const imageURL=i=>'./'+prints[i][1]+(i===0?'?ed=ukiyoe-1':'')
 function pin(i){
  return `${icon('MapPin',15)} 北海道・${prints[i][0]} ${icon('ChevronRight',14)}`
 }
 function hero(){
  const i=index()
  return `<img class="viewArt" alt="" fetchpriority="high" src="${imageURL(i)}" data-print="${i}" onerror="views.failure(this)">
   <button type="button" class="pin" onclick="views.open()" title="翻閱北海道三十一景" aria-haspopup="dialog">${pin(i)}</button>`
 }
 function failure(el){
  if(el.classList.contains('viewArt')&&el.dataset.print!=='0'){
   el.dataset.print='0';el.src=imageURL(0)
   const badge=el.parentElement?.querySelector('.pin')
   if(badge)badge.innerHTML=pin(0)
  }else el.hidden=true
 }
 function update(){
  const el=$('.viewArt'),i=index()
  if(!el||Number(el.dataset.print)===i)return
  el.dataset.print=i;el.hidden=false;el.src=imageURL(i)
  $('.hero .pin').innerHTML=pin(i)
 }
 function open(){
  lightbox('北海道三十一景',`<section class="album">
   <div id="postcard" aria-live="polite" aria-atomic="true"></div>
   <div class="row split albumTools">
    ${ib('ChevronLeft','上一景','views.turn(-1)','outline')}
    ${btn('回到今天','views.turn(0)','link','RotateCcw','','id="resetView"')}
    ${ib('ChevronRight','下一景','views.turn(1)','outline')}
   </div>
   <small>每天換一景，31 天一輪。翻閱插畫不會改變首頁或學習進度。</small>
  </section>`)
  turn(0)
 }
 function turn(direction){
  halt()
  const box=$('#postcard'),i=direction?wrapIndex(Number(box.dataset.print)+direction):index()
  const [zh,,jp,kana,title]=prints[i]
  box.dataset.print=i
  box.innerHTML=`<a href="${imageURL(i)}" target="_blank" rel="noopener" title="查看大圖"><img src="${imageURL(i)}" alt="${zh}・${title}的浮世繪風景插畫"></a>
   <div class="row split viewCount"><b>${zh===jp?title:zh}</b><span>${i===index()?'今日　':''}${n2(i+1)} / ${prints.length}</span></div>
   <div class="row split placeRead"><div lang="ja"><h3 lang="ja">${jp}</h3><span>${kana}</span></div>${voice(kana)}</div>`
  const reset=$('#resetView')
  reset.disabled=i===index()
  reset.innerHTML=reset.disabled?'今日風景':icon('RotateCcw',17)+'回到今天'
 }
 modal.addEventListener('keydown',e=>{
  if(!modal.open||!$('#postcard')||e.altKey||e.ctrlKey||e.metaKey||!['ArrowLeft','ArrowRight'].includes(e.key))return
  e.preventDefault();turn(e.key==='ArrowRight'?1:-1)
 })
 return {index,update,hero,failure,open,turn}
})()
