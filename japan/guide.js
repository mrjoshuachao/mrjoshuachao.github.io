links.time="https://www.jlpt.tw/WebFile/exam_schedule.pdf#page=2"
links.announce="https://web.archive.org/web/20260929032602/https://www.jlpt.tw/Info/RegInfo.aspx"
links.score="https://web.archive.org/web/20261012233658/https://www.jlpt.tw/Info/ScoreReport.aspx"
const ticks=[
["2027-03-12","09:00","查 7 月 JLPT 報名公告","自訂提醒","台灣通常 3 月中公告。先註冊、驗證信箱、準備照片，公告後確認正式報名起訖與費用。",links.jlpt],
["2027-03-19","09:00","確認 N5 報名是否已開放","自訂提醒","登入台灣考區，填資料、選考區、上傳照片，繳款後確認繳費及審核狀態。",links.jlpt],
["2027-05-03","09:00","向東川詢問 2028 春班","自訂提醒","若希望 4 月入學，確認證書截止日和可用的同等證照。7 月日檢成績可能趕不上。",links.snark],
["2027-06-25","09:00","核對 N5 准考證及路線","自訂提醒","確認考場與入場時間，備妥符合規定的證件正本、准考證與文具。",links.jlpt],
["2027-07-04","14:00","JLPT N5 台灣考區","考日預告","現行試程 14:00 入場、14:10 停止入場、約 16:45 結束。預留交通時間，以當期准考證和官方試程為準。",links.jlpt,165],
["2027-07-30","09:00","評估 J.TEST F 級備案","自訂提醒","夏季日檢可能尚未放榜。若需要備援，先核對東川新簡章，再決定是否報考 9 月場。",links.jdate],
["2027-08-06","09:00","第 194 回 J.TEST 報名截止日","備案已公告","今天是公告的截止日，09:00 是自行提醒時間。要考請提早完成 FG 報名與繳費，以當期規定為準。",links.jdate],
["2027-08-25","09:00","查 N5 成績公告及寄證時程","自訂提醒","第一回通常在 8 月下旬開放線上查分，正式日期請查當期通知。",links.jlpt],
["2027-09-12","09:50","J.TEST 第 194 回 FG 級","備案已公告","僅已報名者應考。現行 09:50 預備、10:00 後不可入場，預留到 11:40。依准考證為準。",links.jtest,110],
["2027-10-01","09:00","追蹤東川 2028 秋班首輪","自訂提醒","每週查看台灣事務所。確認當期班別、接受證書、留學目標限制與文件效期。",links.snark],
["2027-10-04","12:00","J.TEST 第 194 回查分","備案預定","登入台灣事務局核對成績，10/28 預計寄出紙本，實際以當期通知為準。",links.jdate],
["2027-10-18","09:00","確認收到日檢紙本證明","自訂提醒","依往年時程預留。核對姓名、成績與合格證書，有疑問請洽 LTTC。",links.jlpt],
["2027-11-15","09:00","東川申請文件與面試演練","自訂提醒","檢查招生公告及第一輪收件時間，完成動機、畢業規劃、學歷及財力文件盤點。",links.snark],
["2027-11-26","09:00","再次查東川長期班公告","自訂提醒","前一期首輪在前一年 11 月底開放。今天是追蹤提醒，實際開放與截止以 2028 簡章為準。",links.snark],
["2028-01-05","09:00","確認申請進度及追加招募","自訂提醒","查收台灣窗口通知。補件、面試和追加招募依各期情況辦理，沒有保證名額。",links.snark],
["2028-08-10","09:00","秋班行前確認","自訂提醒","已錄取者核對在留資格認定、簽證程序、宿舍、學費及說明會安排，依校方通知辦理。",links.snark]]
const termEvents=()=>db.term===10?ticks:ticks.filter(t=>t[0]<'2027-10-01'||t[0]==='2027-10-04').concat([["2028-02-10","09:00","春班行前確認","自訂提醒","已錄取者核對在留、簽證、校方說明會及住宿。",links.snark]])
function eventList(brief=false){
 let a=termEvents().filter(e=>!brief||e[0]>=today)
 return (brief?a.slice(0,3):a).map(([d,t,k,z,txt,u],i)=>`<div class="event ${d<today?'past':''}"><div><small>${d}（${dow(d)}） ${t}　·　${z}</small><b>${k}</b><p>${txt}　${ext(u,'查公告')}</p></div>${ib('CalendarPlus','加入行事曆',`exportIcs('${d}')`)}</div>`).join('')||'<p>目前沒有接下來的提醒，請查看最新公告。</p>'
}
function showNotices(){db.seen=true;save();$('.bell')?.classList.remove('dot');lightbox("考試與報名提醒",`${eventList(true)}<div class="row wrapbuttons">${btn('全部日期',"openGuide('dates')","outline","CalendarDays")}${btn("匯出行事曆","exportIcs()","btn","Download")}</div><p>${btn('查看離線版與原始提醒檔','journal.desktop()','link','Download','ChevronRight')}</p>`)}
function download(file,txt,mime='application/json'){
 let a=document.createElement('a');let url=URL.createObjectURL(new Blob([txt],{type:mime}));a.download=file;a.href=url;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)
}
function ical(rows){
 const fmt=d=>d.toISOString().replace(/[-:]|\.\d+/g,'')
 const clean=s=>s.replace(/\\/g,'\\\\').replace(/[,;]/g,'\\$&').replace(/\n/g,'\\n')
 let lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Higashikawa Biyori//Study TW//ZH','CALSCALE:GREGORIAN','X-WR-CALNAME:東川日和・留學準備']
 rows.forEach(([d,t,k,z,txt,u,min])=>{
  const start=new Date(d+'T'+t+':00+08:00')
  lines.push('BEGIN:VEVENT','UID:day-'+d+'@higashikawa.study.local','DTSTAMP:'+fmt(new Date()),'DTSTART:'+fmt(start),'DTEND:'+fmt(new Date(+start+(min||20)*60000)),'SUMMARY:'+clean(`【${z}】${k}`),'DESCRIPTION:'+clean(txt+'\n'+u),'URL:'+u)
  for(let delay of min?['-P7D','-P1D','-PT3H']:['-P1D','-PT0M'])lines.push('BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+clean(k),'TRIGGER:'+delay,'END:VALARM')
  lines.push('END:VEVENT')
 })
 lines.push('END:VCALENDAR')
 return lines.map(line=>{let s='',len=0;for(let c of line){let b=new TextEncoder().encode(c).length;if(len+b>73){s+='\r\n ';len=1}s+=c;len+=b}return s}).join('\r\n')+'\r\n'
}
function exportIcs(d){download('東川日和・'+(d||'考試與報名提醒')+'.ics',ical(termEvents().filter(e=>d?e[0]===d:e[0]>=today)),'text/calendar;charset=utf-8');msg("下載後請用行事曆開啟，確認加入與通知權限。")}
function openGuide(k){section=k;goto('guide')}
const guideBlock=a=>a.map(t=>`<article class="article"><h3>${htm(t.title)}</h3><p>${htm(t.text)}</p>${ext(t.url,t.source)}</article>`).join('')
function interviewCard(i){
 let [k,q,t]=interviews[i]
 return panel(k,`<p class="jp" lang="ja">${q}</p>${voice(q,'聽問題','outline small')}<p>${t}</p>
 <textarea placeholder="寫下自己的回答，會自動存在這台裝置。" aria-label="我的回答" rows="4" maxlength="1500" oninput="db.notes[${i}]=this.value;save()">${htm(db.notes[i]||'')}</textarea>
 <div class="row split"><small>情境練習，非校方考古題</small>${btn('朗讀回答',`if(db.notes[${i}]?.trim())speak(db.notes[${i}],this,null,true);else msg('先寫下日文回答。')`,'link','Volume2')}</div>`,'MessageCircle')
}
const checks=['查本期招生時間與資格，確認班別和畢業後的目標相符','拿到認可的日語能力證書，向台灣窗口核對證件','用自己的話完成志望理由書和畢業規劃','整理學歷、成績、經歷、照片及護照資料','備妥經費支付及證明文件，核對效期和緊急聯絡人','完成當期表單，留意初審來信和限期補件','練熟日文自我介紹，依通知完成面試及後續程序','確認 COE、簽證、住宿、繳費和行前說明']
function checklist(){return checks.map((s,i)=>`<label class="checkrow"><input type="checkbox" ${db.boxes[i]?'checked':''} onchange="db.boxes[${i}]=this.checked;save()"><span>${s}</span></label>`).join('')}
function guide(){
 let S=SCHOOL_GUIDE,school=S.schools[0]
 let bar=tags([['school','入學條件'],['exam','考試報名'],['dates','日期提醒'],['apply','申請清單'],['talk','面試練習'],['stories','學長姐心得']],section,'openGuide')
 let content=''
 if(section==='school')content=`<div class="cols"><div class="stack">${panel("初級班怎麼準備",guideBlock(school.items.slice(0,3)),'GraduationCap')}${panel('課程與生活',guideBlock(school.items.slice(6)),'BookOpen')}</div>
 <div class="stack">${panel("選考重點",guideBlock(school.items.slice(3,6)),'ClipboardCheck')}${panel("從台灣申請",guideBlock(S.notes.slice(0,2)),'Flag')}</div></div>`
 if(section==='apply')content=`<div class="cols"><div class="stack">${panel('申請前逐項確認',checklist(),'ListChecks')}${panel('窗口與時間',guideBlock(S.notes.slice(0,3)),'CalendarDays')}</div>${panel('文件和費用',guideBlock(S.notes.slice(3)),'FileText')}</div>`
 if(section==='dates')content=panel("台灣時間",`<p>標示「自訂提醒」的日期是查公告或準備資料的日子。加入 Apple 行事曆後可收到通知。網站本身不會在背景推播，記得依准考證更正時間。</p>${eventList()}${db.term===10?'<a class="out" href="./reminders.ics">直接開啟完整秋班行事曆（.ics）</a>':''} `,'CalendarDays',btn('匯出全部提醒','exportIcs()','btn small','CalendarPlus'))
 if(section==='stories')content=`<div class="cols">${panel('日檢考生經驗',guideBlock(S.stories.slice(0,2).concat([{title:'聽解別只靠反覆重播',text:'一位通過 N5 的考生提到，平常模擬題會重聽，到了考場卻被速度和選項中的相似資訊打亂。練習時可先只聽一次就選，再重播找原因。',url:'https://www.dcard.tw/f/japanese/p/254528879',source:'Dcard・N5 通過心得'}])),'Headphones')}
 ${panel('東川學員與校友',guideBlock(S.stories.slice(2))+'<div class="notice">這些是個人經歷。長期班的固定面試考題未公開，申請仍以當期簡章為準。</div>','GraduationCap')}</div>`
 if(section==='talk')content=`<p>依招生評估面向及教材情境編寫。先回答「為什麼想來東川」和「畢業後的計畫」，再練習其他生活問題。正式申請時請據實回答。</p><div class="talkGrid">${[0,17,2,1,...range(14).map(i=>i+3)].map(interviewCard).join('')}</div>`
 if(section==='exam')content=`<div class="row split exam-sources"><b>考古題與官方練習</b>${btn("查年份與題號","openPaperIndex()","outline small","FileText","ChevronRight")}</div><div class="cols"><div class="stack">
 ${panel('主線　JLPT N5',`<h3>2027 年 7 月 4 日（週日）</h3><p>台灣考區已預告考日，報名起訖、費用與寄證日待當期公布。依現行下午試程，14:00 入場，14:10 停止入場，約 16:45 結束。實際時間依准考證。</p>
 <p>${ext(links.announce,'台灣考日預告存檔')}　${ext(links.time,'台灣試程表')}</p>
 <h3>報名與查分</h3><p>3 月中旬起查公告。在台灣官網完成會員註冊及信箱驗證，選 N5 和考區、填表、上傳照片、繳費，再確認審核與繳款完成。2026 年第 2 回 N5 費用 NT$1,650，僅供預算參考。</p>
 <p>往年 8 月下旬查成績，約 10 月中旬起寄發紙本。若要用於申請，請先確認東川收件期限。</p>
 <div class="sources">${ext(links.jlpt,'台灣報名入口')}${ext(links.info,'報名流程')}${ext(links.month,'公告月份')}${ext('https://twgps.moe.edu.tw/Post/31733','上期費用')}${ext(links.score,'寄證說明存檔')}</div>`,'GraduationCap',ib('CalendarPlus','加入行事曆',"exportIcs('2027-07-04')"))}
 ${panel("日檢考什麼",`<p>文字與語彙 20 分鐘，練漢字讀音、寫法、上下文和近義表達。文法與讀解 40 分鐘，練句型、排序、短文及找資訊。聽解約 30 分鐘，練抓重點、選回應與聽懂要做的事。</p><p>總分至少 80／180，且語言知識與讀解至少 38／120、聽解至少 19／60。三節都要應試。月考依 N5 題型與三節時限獨立出卷，不計入額外手寫練習。正式 JLPT 不考手寫或口說。</p><div class="sources">${ext(links.grade,'官方及格標準')}${ext(links.jf,'認識題型')}${ext(links.book,'官方練習集')}</div>`,'BookOpen')}</div>
 <div class="stack">${panel("備案　J.TEST FG",`<h3>2027 年 9 月 12 日（第 194 回）</h3>
 <p>8 月 6 日報名截止，通常早於 7 月日檢放榜。若需要備援，7 月底前決定。預定 10 月 4 日中午查分、10 月 28 日寄出紙本。</p>
 <p>現行 FG 級 09:50 預備，10:00 後不得入場。讀解 60 分鐘、聽解 25 分鐘，預留到 11:40。依台灣事務局要求備妥證件影像與大頭照，英文姓名須與護照一致，網路報名後完成繳費，再列印准考證。</p>
 <p>現行 FG 一般費用 NT$1,200。要取得 F 級需 250／350 以上且八項無零分。先核對 2028 入學簡章是否仍採認。G 級不符合上一期初級要求。</p>
 <div class="sources">${ext(links.jdate,'2027 年完整日程')}${ext(links.jtest,'考試規定與報名')}${ext(school.items[2].url,'東川證照表')}</div>`,'CalendarDays',ib('CalendarPlus','加入行事曆',"exportIcs('2027-09-12')"))}
 ${panel("其他已公告場次",`<p>2027 年台灣 J.TEST 檢定日與報名截止日如下。各期開放考場請查看官網。</p>${[['191','2/5','3/14'],['192','4/9','5/16'],['193','6/11','7/11'],['194','8/6','9/12'],['195','10/8','11/7']].map(([n,r,t])=>`<div class="vocab">第 ${n} 回<span>${r} 截止</span><b>${t} 考試</b></div>`).join('')}<p>${ext(links.jdate,'台灣事務局公告')}</p>`,'CalendarCheck2')}
 </div></div>`
 return wrap('東川留學指南',`<div class="stack"><div class="guideTop"><div><h2>東川町立東川日本語學校</h2><p>2028 年 ${db.term} 月入學　·　長期初級班　·　台灣申請</p></div><div class="row wrapbuttons">${ext(school.website,'學校官網')}${ext(links.snark,'台灣窗口')}</div></div>
 <div class="guideTabs">${bar}</div>${db.term===4?`<div class="notice">春班可能在 2027 年 6 月已收件，7 月日檢恐來不及。請在 5 月前確認資格與提前取證方案，必要時改選 10 月班。</div>`:''}${content}</div>`,'資料核對至 2026 年 12 月 17 日。2028 招生簡章尚待公告，以下採最近一期台灣資料規劃。')
}
