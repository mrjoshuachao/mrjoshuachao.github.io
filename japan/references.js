// 題號與分卷起始頁核對 N5 官方 PDF 及正答表。教材、試題和錄音均只作連結。
// 網頁存檔時間不等於題目施測時間。sample2017 是 2012 冊聽解第 2 大題的官方檔案路徑。
const studyRefs=(()=>{
 const root='https://www.jlpt.jp/'
 const archive=(url,stamp)=>`https://web.archive.org/web/${stamp}id_/${url}`
 const archiveIndex=(slug,stamp)=>`https://web.archive.org/web/${stamp}/${root}tw/${slug}.html`
 const meta={
  sample:{name:'N5 官方樣題',stamp:{mondai:'20260518125227',seikai:'20260923154853',script:'20251212011819',audio:'20260114231413'}},
  2012:{name:'2012 年出版・首冊',book:'日本語能力試験公式問題集 N5',publisher:'8210',
   stamp:{V:'20260904111503',G:'20261011171620',R:'20261011171621',L:'20261011171621',answer:'20261006140127',script:'20260904111507',audio:['20260904111505','20261011171622','20261011171622','20261011171623']}},
  2018:{name:'2018 年出版・第二集',book:'日本語能力試験公式問題集 第二集 N5',publisher:'9400',
   stamp:{V:'20251201200449',G:'20261006140127',R:'20260515173450',L:'20261006140127',answer:'20251205011209',script:'20261006140127',audio:['20261118182520','20251222200705','20251222190026','20251222190026']}}
 }
 // 題型、問題集分科 PDF 頁、首冊題號、第二集題號、官方樣題 PDF 頁、樣題題號。
 const types={
  V1:['漢字讀音',3,'1–10','1–12',2,'1–2'],
  V2:['文字寫法',5,'11–18','13–20',2,'3–4'],
  V3:['依上下文選詞',7,'19–28','21–30',3,'5–6'],
  V4:['近義改寫',9,'29–33','31–35',4,'7–8'],
  G1:['文法形式判斷',3,'1–16','1–16',6,'1–2'],
  G2:['句子排序',6,'17–21','17–21',7,'3–4'],
  G3:['篇章文法',8,'22–26','22–26',9,'5–9'],
  R4:['短文理解',1,'27–29','27–29',11,'10'],
  R5:['中篇理解',5,'30–31','30–31',12,'11–12'],
  R6:['資訊檢索',7,'32','32',14,'13'],
  L1:['聽懂要做的事',3,'1–7','1–7',17,'1–2'],
  L2:['掌握聽力重點',8,'1–6','1–6',19,'1–2'],
  L3:['看圖選擇說法',12,'1–5','1–5',21,'1–2'],
  L4:['即時回應',16,'1–6','1–6',22,'1–2']
 }
 const sections={V:'文字・語彙',G:'文法',R:'讀解',L:'聽解'}
 const pdf=(year,key,page=1,archived=true)=>{
  const path=year==='sample'?'e/samples/pdf/N5-'+key:`samples/sample${year}/pdf/N5${key}`
  const url=root+path+'.pdf'
  return (archived?archive(url,meta[year].stamp[key]):url)+'#page='+page
 }
 function audio(year,no,archived=true){
  const isSample=year==='sample'
  const url=root+(isSample?'samples/mp3/N5Sample.mp3':`samples/sample${+year===2012&&+no===2?2017:year}/mp3/N5Q${no}.mp3`)
  return archived?archive(url,isSample?meta[year].stamp.audio:meta[year].stamp.audio[+no-1]):url
 }
 function row(code,year){
  const [s,no]=code,[,p,first,second,ps,sampleRange]=types[code]
  const isSample=year==='sample',book=meta[year],num=isSample?sampleRange:year===2012?first:second
  const file=isSample?'mondai':s,page=isSample?ps:p
  const listen=s==='L'
  const listening=listen?ext(audio(year,no),'音檔')+ext(pdf(year,'script'),'逐字稿'):''
  const answer=pdf(year,isSample?'seikai':'answer',!isSample&&(s==='R'||listen)?2:1)
  return `<div class="ref-paper-row"><div><b>${book.name}</b><small>第 ${num} 題 · PDF 第 ${page} 頁起</small></div><div class="ref-actions">${ext(pdf(year,file,page),'題本存檔')}${listening}${ext(answer,'正解')}${ext(pdf(year,file,page,false),'官網原檔')}${typeof originals==='undefined'?'':originals.offer(code,year)}</div></div>`
 }
 const title=code=>`${sections[code[0]]}・問題 ${code[1]}　${types[code][0]}`
 const compare=(code,expand=false)=>`<details class="ref-compare" ${expand?'open':''}><summary>JLPT N5　${title(code)}</summary><div class="ref-compare-body">${['sample',2012,2018].map(y=>row(code,y)).join('')}</div></details>`
 const editionNote='兩冊收錄 2010 年改制後的實際考題。年份是出版年，題目未標明個別施測年月。'
 const archiveNote='官網維護時可用 Internet Archive 存檔。頁碼從各 PDF 首頁算起。'
 function index(){
  return panel('JLPT N5 官方題型對照',`<div class="ref-index">
   <p>先看官方樣題，再選一本練習。展開大題即可查題號、原文和正解。聽解每大題從第 1 題起算，樣題音檔含四大題。</p>
   <div class="ref-catalog">${[2012,2018].map(y=>`<div><small>${meta[y].name}　·　凡人社</small>${ext('https://publishing.bonjinsha.co.jp/books/'+meta[y].publisher,meta[y].book)}</div>`).join('')}</div>
   <p>${editionNote}樣題另列，與兩冊選題分開。正式作答時間請按當期簡章。</p>
   <div class="ref-actions">${ext(archiveIndex('samples/sample09','20260906160904'),'官方樣題目錄存檔')}${ext(archiveIndex('samples/sampleindex','20261006140147'),'兩冊目錄存檔')}${ext(archiveIndex('guideline/testsections','20260417060541'),'官方題型說明存檔')}${ext(root+'tw/samples/forlearners.html','JLPT 官網')}</div>
   <p class="helper">${archiveNote}</p>
   ${Object.keys(types).map(k=>compare(k)).join('')}</div>`,'BookOpenText')
 }
 const is14=d=>d===1064
 const sourceName=l=>`《いろどり 生活の日本語》${l.kana?'入門 第 1、2 課':l.level+' 第 '+l.no+' 課'}`
 const sourceLink=(l,d)=>ext(l.kana?KP+'#page='+(is14(d)?3:1):l.url,sourceName(l))
 const weekly=l=>l.kana?['V2']:l.sprint?
  [['V1','V2'],['V3','V4'],['G1','G2'],['R4','R5'],['R6'],['L4','L2'],['L1','G3']][l.step]:
  l.activities.map(i=>['V3','L2','G1','L4','R4','V1','V4'][i])
 function questionKind(q){
  if(q.game)return kanaTrip.label(q)
  if(q.code==='L3'&&q.fig)return '看圖選說法'
  if(q.code==='L3')return '情境表達（口述版）'
  if(q.drill)return '聽辨暖身'
  if(Object.hasOwn(types,q.code))return types[q.code][0]
  if(q.type==='sound')return isKanaDay(q.day)?'聽音辨字':'聽音辨義'
  if(q.id==='beat:14')return '音拍辨識'
  return labelType[q.type]
 }
 function origin(q){
  if(Object.hasOwn(types,q.code))return "依 N5 題型自編"
  if(q.type==='ink')return '本站手寫練習'
  if(q.type==='listen')return '自編短文聽解'
  if(q.type==='read')return '自編閱讀短文'
  if(q.type==='grammar')return '依課程句型或情境改編'
  if(q.type==='sound')return '自編聽辨題'
  return '自編練習'
 }
 const qSkill=q=>Object.hasOwn(types,q.code)?q.code:q.type==='read'&&[12,14,15,16].includes(studyPlan.origin(q).no)?'R6':
  ({sound:'L2',listen:'L2',read:'R4',grammar:'G1',mean:'V4',word:'V3',pron:'V1',letter:'V2',pair:'V2',ink:'V2'}[q.type])
 function bookTools(l,d,writing=false){
  const kataLinks=ext(KP+'#page='+(is14(d)?3:1),'平假名表')+ext(KP+'#page='+(is14(d)?6:4),'片假名表')
  const audio=l.kana?ext(IRODORI[0].audio,'平假名原音 01-30 起')+ext(IRODORI[1].audio,'片假名原音 02-24 起'):ext(l.audio,'本課原音')
  const other=l.kana?ext(links.memo,'圖像諧音法')+ext(links.wunan,'台語聯想法'):ext(KIT,'詞表與句型')+ext(links.tw,'繁中課本')
  const pen=writing?ext('https://kanjivg.tagaini.net/','KanjiVG 筆順'):''
  return `<div class="ref-tools"><small>國際交流基金　·　教材原文</small>${sourceLink(l,d)}
   <div class="ref-actions">${l.kana?kataLinks:''}${audio}${other}${pen}</div></div>`
 }
 function summary(l,d){
  const kind=l.kana?(is14(d)?'促音、長音與手寫':'假名聽辨與手寫'):l.focus
  return `<div class="ref-summary">${icon('BookMarked',16)}${sourceLink(l,d)}<span>自編練習 · ${htm(kind)}</span></div>`
 }
 function lessonDetail(l,d){
  const topic=l.kana?is14(d)?'第 1 課 L1-16 與第 2 課 L2-17 的長音、促音練習。':'平假名見第 1 課 L1-14，片假名見第 2 課 L2-15。':
    '單字選自本課詞表，中文解說及例句依課程目標編寫。'
  const activity=l.kana?'假名聽辨、平片對照與手寫':l.passage?'詞彙、句型、短文聽讀與手寫':'詞彙、句型、聽辨與手寫'
  return `${bookTools(l,d)}<p class="ref-copy">${topic}本站自編${activity}，正式 JLPT 採選擇題。</p>
   <details class="ref-practice" ${l.sprint?'open':''}><summary>對照官方題型 · ${weekly(l).map(c=>types[c][0]).join("、")}</summary>
   <p>以下是延伸練習，站內小考另行編寫。${editionNote}${archiveNote}</p>
   ${weekly(l).map((c,i)=>compare(c,l.sprint&&i===0)).join('')}
   </details>${typeof paperForDay==='function'?paperForDay(d):''}`
 }
 function question(q,graded=false){
  if(kanaTrip.fill(q))return kanaTrip.source(q)
  const l=studyPlan.origin(q),kind=origin(q)
  const extra=q.type==='ink'?ext('https://kanjivg.tagaini.net/','KanjiVG 筆順'):''
  const compareRef=graded?`<details class="ref-practice"><summary>延伸練習 · JLPT N5 ${types[qSkill(q)][0]}</summary>
   <p>${q.type==='ink'?'JLPT 不考手寫，可改做文字寫法選擇題。':'下列是相關技能的官方練習，本題由本站編寫。'}${editionNote}${archiveNote}</p>
   ${compare(qSkill(q),true)}</details>${typeof paperForQuestion==='function'?paperForQuestion(q):''}`:''
  return `<div class="ref-question"><div class="ref-question-line"><span>${kind} · 非歷屆原題</span>${sourceLink(l,q.day)}${extra}</div>${compareRef}</div>`
 }
 return {summary,lessonDetail,bookTools,question,index,questionKind,pdf,audio,title}
})()
function refSummary(l,d){return studyRefs.summary(l,d)}
function jlptIndex(){return studyRefs.index()}
