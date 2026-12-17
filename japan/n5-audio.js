// Original N5-style listening practice, keyed to いろどり 入門 topics.
// Structure: https://www.jlpt.jp/guideline/pdf/n5_revised.pdf
// Lesson references: https://www.irodori.jpf.go.jp/starter/pdf.html
// Every graphic is assembled from the static, local drawings below.
;(function(root){
 'use strict'
 const instructions={
  L1:'話を 聞いて、つぎに 何を するか 考えて ください。いちばん いい ものを 一つ えらんで ください。',
  L2:'しつもんを 聞いてから、話を 聞いて ください。こたえを 一つ えらんで ください。',
  L3:'絵を 見ながら、話を 聞いて ください。矢印の 人は 何と 言いますか。三つの 中から 一つ えらんで ください。',
  L4:'はじめの ことばを 聞いて、いちばん いい へんじを 三つの 中から 一つ えらんで ください。'
 }
 // The id follows the content, including the spoken question, but not the
 // display order. A missed item can thus be shuffled safely on its next visit.
 function tag(s) {
  let h=2166136261,t=0x9e3779b1
  for(let i=0;i<s.length;i++) {
   h=Math.imul(h^s.charCodeAt(i),16777619)
   t=Math.imul(t^s.charCodeAt(s.length-1-i),2246822519)
  }
  return (h>>>0).toString(36)+'-'+(t>>>0).toString(36)
 }
 function n5Listening(d,seed=0) {
  const n=Math.trunc(d),s=Math.trunc(seed)
  const date=typeof dateFor==='function'?dateFor(n):''
  const month=date?(+date.slice(0,4)-2026)*12+(+date.slice(5,7)-1):Math.floor(n/30.44)
  let state=(Math.imul(n,1664525)^Math.imul(s,2246822519)^Math.floor(s/4294967296)^0x678fea61)>>>0
  function rand(n){
   state=(state+0x6d2b79f5)>>>0
   let x=Math.imul(state^(state>>>15),state|1)
   x^=x+Math.imul(x^(x>>>7),x|61)
   return ((x^(x>>>14))>>>0)%n
  }
  function shuffle(items){
   const a=typeof items==='string'?items.split('|'):items.slice()
   for(let i=a.length-1;i>0;i--){const j=rand(i+1);[a[j],a[i]]=[a[i],a[j]]}
   return a
  }
  const one=a=>a.split('|')[rand(a.split('|').length)]
  const speaker=()=>one('たなか|やまだ|さとう|きむら|なかむら|おがわ|まつだ|やまぐち|こばやし|みやざき|いとう|かとう')+'さん'
  const groups={L1:[],L2:[],L3:[],L4:[]}
  const rotation=(month + (Math.imul(s,0x9e3779b1)>>>6))
  const turn=(count,offset=0)=>(rotation+offset)%count
  function add(code,lesson,prompt,sound,answer,why,wrong,fig) {
   const options=shuffle([answer,...wrong.map(pair=>pair[0])])
   const id='m5:'+code+':'+tag([lesson,sound,answer,fig].join('|'))
   const q={id,day:1+(lesson-1)*7,type:'listen',code,prompt,sound,options,answer,why,
    hints:Object.fromEntries(wrong),instructions:instructions[code]}
   if(fig)q.fig=fig
   groups[code].push(q)
  }
  function dialogue(code,lesson,scene,ask,lines,answer,why,others,fig){
   // Blank lines and full stops leave room for a voice change or TTS pause.
   add(code,lesson,ask,[scene,ask,...lines,ask].join('\n'),answer,why,others,fig)
  }
  const task=(...args)=>dialogue('L1',...args)
  const detail=(...args)=>dialogue('L2',...args)

  // 問題１　課題理解。Decide who acts, which instruction changed and what comes first.
  {
   const name=speaker()
   if(turn(2)){
    const [a,b,c,d]=shuffle('はさみ|えんぴつ|ホチキス|テープ|のり|ペン')
    task(10,'会社で、二人が 話して います。',`${name}は、何を 持って いきますか。`,
     [`${name}、会議室に ${b}と ${a}を 持って きて ください。`,`${b}も ですか。会議室に ありますよ。`,`あ、そうですか。じゃ、${a}だけ お願いします。`,`${c}は いいですか。`,`ええ、${c}は 私が 持って いきます。`],a,
     `「${a}だけ」中的「だけ」把範圍縮小到這一樣。最後確認由另一個人帶「${c}」。`,
     [[b,'會議室裡已經有這樣文具，後來取消了。'],[c,'「私が」指交代工作的人自己會帶。'],[d,'對話沒有要求帶這件文具。']])
   }else{
    const [a,b,c,d]=shuffle('つくえの 上|つくえの 下|はこの 中|はこの となり|いすの 上')
    const obj=one('かばん|じしょ|本|しんぶん|ノート')
    task(8,'教室で、先生と 学生が 話して います。',`学生は、${obj}を どこに 置きますか。`,
     [`${name}、その ${obj}を ${b}に 置いて ください。`,'でも、そこに 花が ありますよ。',`あ、そうですね。じゃ、${a}に しましょう。`,`この 紙も いっしょに 置きますか。`,`いいえ、紙は ${c}に お願いします。`],a,
     `「じゃ」後面換了位置，${obj} 要放在「${a}」。聽到「紙は」時，話題已換成紙張。`,
     [[b,'這是最初的位置，那裡有花，老師改了指示。'],[c,'這是紙張要放的地方。'],[d,'老師沒有指定這個位置。']])
   }
  }
  {
   const labels=['くつ','かばん','服','文房具'],stairs=['１かい','２かい','３がい','４かい']
   const [i,j,k,l]=shuffle([0,1,2,3])
   const place=one('デパート|大きい 店'),friend=speaker()
   task(15,`${place}の 入り口で、友だちと 話して います。`,`${friend}は、まず 何階に 行きますか。`,
    [`${friend}、先に ${labels[j]}を 見ませんか。`,`でも、${labels[i]}を 先に 買いたいです。あとで ${labels[k]}も 見たいです。`,`いいですよ。じゃ、まず ${labels[i]}ですね。`,`はい。${labels[j]}は その あとに しましょう。`],stairs[i],
    `「先に買いたい」指定先買「${labels[i]}」。樓層圖上「${labels[i]}」在 ${stairs[i]}。`,
    [[stairs[j],`這層是「${labels[j]}」，兩人決定晚一點再看。`],[stairs[k],`「あとで」表示之後才看「${labels[k]}」。`],[stairs[l],`這層賣「${labels[l]}」，對話沒有提到。`]],'floors')
  }
  {
   const [a,b,c,d]=shuffle('病院|大学|図書館|空港|公園|ホテル|学校|デパート')
   if(turn(2,1)){
    task(13,'バスの 中で、お客さんが 運転手に 聞いて います。','お客さんは、どこで この バスを 降りますか。',
     [`すみません。この バスは ${b}まで 行きますか。`,`いいえ。${b}へは、${a}で 降りて、五番の バスに 乗って ください。`,`つぎは ${a}ですか。`,`つぎは ${c}です。その つぎが ${a}ですよ。`,'わかりました。ありがとうございます。'],a,
     `目的地是「${b}」，但問題問從這班公車下車的地點。「${a}で降りて」說明要在 ${a} 轉車。`,
     [[b,'這是最後要去的地方，現在這班車不到。'],[c,'這是下一站，還要再坐一站。'],[d,'司機沒有提到這一站。']])
   }else{
    const [x,y,z,w]=shuffle('一番|二番|三番|五番|六番|八番')
    task(13,'駅の 前で、女の 人が 男の 人に 聞いて います。','女の 人は、何番の バスに 乗りますか。',
     [`すみません。${a}へ 行きたいんですが、${y}ですか。`,`${y}は ${b}へ 行きます。${a}なら、${x}か ${z}です。`,'早いのは どちらですか。',`${x}ですよ。${z}は いろいろな ところに 止まりますから。`,`じゃ、${x}に します。`],x,
     `「${x}か${z}」兩班都能到。問完哪班快以後，用「${x}にします」做決定。`,
     [[y,`這班車去的是 ${b}。`],[z,'這班也能到，但沿途停靠的站比較多。'],[w,'這個車號沒出現在對話中。']])
   }
  }
  {
   const hours=one('一|二|三|四|五|六'),next=({一:'二',二:'三',三:'四',四:'五',五:'六',六:'七'})[hours]
   const [a,b,c,d]=[hours+'時半',hours+'時',next+'時',next+'時半']
   const event=one('映画|コンサート|お祭り|サッカーの 試合')
   if(turn(2)){
    task(12,`友だちが ${event}の 話を して います。`,'二人は、何時に 会いますか。',
     [`${event}は ${c}からですね。${b}に 駅で 会いませんか。`,`${b}は ちょっと 早いです。三十分 あとでも いいですか。`,`ええ、じゃ、${a}ですね。`,`はい。駅から 歩いて 十分ですから、大丈夫です。`],a,
     `問的是會合時刻。最早提議 ${b}，對方要求晚三十分鐘，最後確認為 ${a}。`,
     [[b,'原先提議的時間太早，後來改了。'],[c,'這是活動開始的時刻。'],[d,'若這時才會合，活動已開始半小時。']])
   }else{
    const name=speaker()
    task(9,'店で、二人が あしたの 仕事の 話を して います。',`${name}は、あした 何時に 店に 来ますか。`,
     [`${name}、あしたは ${d}から 仕事ですね。`,'はい。いつもと 同じですね。',`すみませんが、あしたは 一時間 早く 来て ください。`,`${a}ですね。わかりました。`,`ありがとうございます。私は ${b}から 店に います。`],a,
     `「一時間早く」要比平常的 ${d} 早一小時到店。${name} 也複述了 ${a}。`,
     [[b,'這是說話者自己到店的時間。'],[c,'這只比平常早了半小時。'],[d,'這是平日的上班時間，明天有調整。']])
   }
  }
  {
   const [a,b]=shuffle('カレー|サンドイッチ|ハンバーガー|うどん|ラーメン')
   const [x,y]=shuffle('コーヒー|お茶|りんごジュース|オレンジジュース|牛乳')
   const duo=(f,g)=>f+'と '+g
   const lines=turn(2)?
    [`何に しますか。`,`${b}と ${x}を お願いします。`,`すみません。今日は もう ${b}が ありません。`,`じゃ、${a}に します。`,`飲み物は ${y}に しますか。`,`いいえ。${x}で お願いします。`]:
    [`今日は ${b}が 安いですよ。`,`そうですか。でも、${a}を ください。飲み物は ${y}に します。`,'はい。',`あ、すみません。やっぱり、${y}じゃなくて、${x}を ください。`,'はい、わかりました。']
   task(6,'食堂で、お客さんと 店の 人が 話して います。','店の 人は、何と 何を 持って きますか。',lines,duo(a,x),
    `分開確認餐點和飲料。客人最後要「${a}」，飲料指定「${x}」。`,
    [[duo(a,y),`餐點沒錯，飲料最後選的是「${x}」。`],[duo(b,x),`飲料沒錯，但最後要送的是「${a}」。`],[duo(b,y),'兩項都不是客人最後確認的內容。']])
  }
  {
   const [a,b,c,d]=shuffle('名前|住所|電話番号|国の 名前|学校の 名前')
   const person=speaker()
   task(3,'日本語の 学校で、学生と 先生が 話して います。','学生は、今から 何を 書きますか。',
    [`先生、${b}を 書きました。これで いいですか。`,`${person}、下に ${a}も 書いて ください。`,
     `はい。${c}も 書きますか。`,`いいえ、そこは 私が 書きます。`,`じゃ、${a}だけですね。`],a,
    `老師用「${a}も書いてください」交代學生補填這一欄。注意問題問「今から」，要排除已寫好的內容。`,
    [[b,'「書きました」表示已經填完。'],[c,'「私が書きます」是老師要填寫。'],[d,'這個欄位沒有被提到。']])
  }
  {
   const [a,b,c,d]=shuffle('パン屋|本屋|銀行|花屋|郵便局|スーパー')
   const person=speaker()
   if(turn(2,1)){
    task(14,'駅の 前で、二人が 話して います。',`${person}は、まず どこへ 行きますか。`,
     [`${person}、これから ${b}へ 行きますか。`,`はい。でも、その 前に ${a}に 行きます。`,`${c}は いいですか。`,
      `${c}には もう 行きました。${b}の あとで ${d}にも 行きます。`],a,
     `「その前に」把 ${a} 排到 ${b} 前面。${c} 已經去過，${d} 要最後去。`,
     [[b,'一開始提到這裡，但前面還要先去一個地方。'],[c,'「もう行きました」表示已去過。'],[d,'「あとで」表示這裡排在後面。']])
   }else{
    task(14,'電話で、友だちと 待ち合わせの 場所を 決めて います。','二人は、どこで 会いますか。',
     [`もしもし、${person}。${b}の 前に いますか。`,`いいえ、今、${c}の 前です。そこへ 行きましょうか。`,
      `雨が 強いですね。近くの ${a}の 中で 会いませんか。`,`${d}の となりですか。`,'はい、そうです。','わかりました。すぐ 行きます。'],
     a+'の 中',`下大雨後，兩人約在「${a}の中」碰面。「の中」表示進到建築物裡。`,
     [[b+'の 前','這是打電話時詢問對方是否在的地方。'],[c+'の 前','這是接電話的人現在所在的位置。'],[d+'の 中',`這是用來確認 ${a} 在哪裡的地標。`]])
   }
  }

  // 問題２　ポイント理解。Separate people, dates and quantities before choosing.
  {
   const [a,b,c,d]=shuffle('東京|大阪|札幌|京都|神戸|長崎|横浜')
   const name=speaker(),kin=one('お兄さん|お姉さん|弟さん|妹さん')
   const self=({お兄さん:'兄',お姉さん:'姉',弟さん:'弟',妹さん:'妹'})[kin]
   detail(4,'学校で、二人が 家族の 話を して います。',`${name}の ${kin}は、今 どこに 住んで いますか。`,
    [`${name}の ご家族は みんな ${b}ですか。`,`ええと、父と 母は ${b}です。${self}は 今、${a}に います。`,`あれ、${c}じゃ ありませんか。`,
     `去年まで ${c}に 住んで いました。今の うちは ${a}です。`,`そうですか。じゃ、${d}に いるのは ${name}だけですね。`,'そうです。'],a,
    `鎖定「${kin}」和「今」。回答的人說自己的手足時用「${self}」，現在的家在 ${a}。`,
    [[b,'這是父母居住的城市。'],[c,'「去年まで」只住到去年。'],[d,`這裡只有 ${name} 本人住。`]])
  }
  {
   const [a,b,c,d]=shuffle('月曜日|火曜日|水曜日|木曜日|金曜日|土曜日|日曜日')
   const place=one('図書館|プール|パン屋|花屋|食堂')
   if(turn(2)){
    detail(14,`二人が ${place}の 話を して います。`,`今週、${place}が 休みなのは 何曜日ですか。`,
     [`${place}は、いつも ${b}が 休みですね。`,`ええ、でも 今週は ${b}も 開いて いますよ。`,
      `じゃ、今週は 休みが ないんですか。`,`いいえ、今週は ${a}だけ 休みです。`,`そうですか。私は ${c}に 行きます。`],a,
     `通常的休息日是 ${b}，但「今週は」另有安排。這週只有 ${a} 休息。`,
     [[b,'平常這天休息，這星期照常營業。'],[c,'這是說話的人打算前往的日期。'],[d,'對話沒有說這天休息。']])
   }else{
    const name=speaker()
    detail(9,'アルバイトの 店で、二人が 話して います。',`${name}は、何曜日に 午前中だけ 働きますか。`,
     [`${name}、来週は 何曜日に 来ますか。`,`${b}と ${c}と ${a}です。`,`三日とも、朝から 夕方まで ですか。`,
      `${b}は そうです。${c}は 午後からです。${a}は 朝から 昼の 十二時までです。`,'はい、わかりました。'],a,
     `「午前中だけ」限定只做上午。只有 ${a} 從早上工作到中午十二點。`,
     [[b,'「そうです」肯定了從早上一直做到傍晚。'],[c,'「午後から」表示下午才開始。'],[d,'這天沒排班。']])
   }
  }
  {
   const [a,b,c,d]=shuffle('本を 読みます|映画を 見ます|音楽を 聞きます|写真を とります|泳ぎます|走ります')
   const who=speaker()
   detail(11,'二人が 休みの 日の 話を して います。',`${who}は、日曜日の 朝、いつも 何を しますか。`,
    [`${who}、休みの 日も 早く 起きますか。`,'はい、七時ごろ 起きます。',`朝は、何を しますか。`,
     `土曜日の 朝は ${b}。日曜日の 朝は いつも ${a}。`,'日曜日の 午後も ですか。',`いいえ、午後は よく ${c}。夜は ときどき ${d}。`],a,
    `同時符合「日曜日」「朝」「いつも」的是「${a}」。前一句雖然也談早上，說的是星期六。`,
    [[b,'這是週六早上的活動。'],[c,'「午後はよく」指週日下午常做的事。'],[d,'「夜はときどき」指晚上偶爾做的事。']])
  }
  {
   const food=one('りんご|みかん|ケーキ|パン|トマト'),unit='個'
   const c=one('二|三|四|五'),count=({二:2,三:3,四:4,五:5})[c]
   const price=shuffle([100,200,300,400,500])[0],sum=price*count
   const yen=v=>v+'円'
   detail(16,`店で お客さんが ${food}を 買って います。`,'お客さんは、ぜんぶで いくら 払いますか。',
    [`この ${food}は、いくらですか。`,`大きいのは 一個 ${price+50}円、小さいのは 一個 ${price}円です。`,
     `じゃ、小さいのを ${c}${unit} ください。`,'ふくろは いりますか。十円です。','いいえ、ふくろは いいです。'],yen(sum),
    `選小的，一個 ${price} 日圓。「${c}${unit}」是 ${count} 個，共 ${price} × ${count} ＝ ${sum} 日圓。「ふくろはいいです」在此是婉拒袋子。`,
    [[yen(price),'只算到一個小的，還要乘上數量。'],[yen(sum+10),'客人沒有要收費的購物袋。'],[yen((price+50)*count),'這是採用大尺寸單價的總額。']],'price'+price)
  }
  {
   const [a,b,c,d]=shuffle('ベッド|テレビ|冷蔵庫|エアコン|つくえ|いす|本だな')
   const who=speaker()
   detail(7,`${who}が 新しい 部屋の 話を して います。`,'新しい 部屋に、はじめから あった ものは どれですか。',
    [`${who}、新しい 部屋は どうですか。`,'広くて、明るいですよ。',`${b}と ${a}は 買いましたか。`,
     `${b}は 買いました。でも、${a}は 前から 部屋に ありました。`,`${c}は どうしましたか。`,
     `友だちに もらいました。あとは ${d}が ほしいです。`],a,
    `題目問原來就有的設備。「前から部屋にありました」和「はじめからあった」意思相近，都指 ${a}。`,
    [[b,'搬入後自己買的物品。'],[c,'朋友後來送的物品。'],[d,'「ほしいです」表示還想要。']])
  }
  {
   const [a,b,c,d]=shuffle('美術館|動物園|水族館|博物館|遊園地|プール|温泉')
   const name=speaker()
   if(turn(2)){
    detail(17,`${name}が 家族の 旅行の 話を して います。`,'二日目に、家族は どこへ 行きましたか。',
     [`先週の 旅行、どうでしたか。`,`楽しかったです。一日目は ${b}に 行きました。`,`二日目は、たしか ${c}でしたね。`,
      `その つもりでしたが、休みでした。それで、${a}に 行きました。`,`${d}にも 行きましたか。`,'いいえ、時間が ありませんでした。'],a,
     `原定第二天去 ${c}，但當天休息。「それで」引出實際去的 ${a}。`,
     [[b,'這是第一天的行程。'],[c,'這是原先的安排，當天沒有開放。'],[d,'最後回答沒有時間去。']])
   }else{
    detail(18,'友だちが 写真を 見ながら 話して います。',`${name}は、今度 どこへ 行きたいですか。`,
     [`わあ、きれいですね。${name}、これは どこですか。`,`${b}ですよ。去年、家族と 行きました。`,`この ${c}の 写真も いいですね。`,
      `それは 父が とりました。私が 今度 行きたいのは ${a}です。`,`そうですか。私は ${d}に 行きたいです。`],a,
     `問的是 ${name} 接下來「想去」的地方。聽到「今度行きたいのは」之後的 ${a} 就能確定。`,
     [[b,'這是去年已經去過的地方。'],[c,'這是父親拍攝的照片。'],[d,'最後發言的是看照片的朋友。']])
   }
  }


  // 問題３　発話表現。The arrow indicates the speaker. Relevant visual
  // information (e.g. the object to borrow) is not read as part of the cue.
  function say(l,fig,situation,ask,answer,why,b,c){
   add('L3',l,ask,situation+'\n'+ask,answer,why,[b,c],fig)
  }
  {
   const [fig,item,alt]=[
    ['cut','はさみ','えんぴつ'],['write','えんぴつ','はさみ'],['rain','かさ','かばん'],['shoot','カメラ','時計']
   ][turn(4)]
   const name=speaker()
   say(10,fig,`${name}が 持って いる ものを、少し 借りたいです。`,`${name}に 何と 言いますか。`,
    `その ${item}、ちょっと 貸して ください`,`圖中的物品是「${item}」。自己要借來用，向對方說「貸してください」，請他借出。`,
    [`その ${alt}、ちょっと 貸して ください`,`借物說法沒問題，但圖中拿著的是「${item}」。`],
    [`この ${item}、貸しましょうか`,'這是問對方要不要借用自己的物品，借貸方向相反。'])
  }
  {
   const [fig,item]=[['shirt','シャツ'],['hat','ぼうし'],['bag','かばん'],['shoes','くつ']][turn(4,2)]
   const shop=one('デパート|小さい 店|駅前の 店|新しい 店|大きい 店')
   if(turn(3)===0) {
    say(16,fig,`${shop}に います。この 品物の 値段を 知りたいです。`,'店の 人に 何と 聞きますか。',
     `この ${item}は いくらですか`,`圖中指的是「${item}」。「値段」表示價錢，要用「いくら」詢問。`,
     [`この ${item}は いくつ ありますか`,'「いくつ」問數量。'],[`この ${item}を ください`,'這是決定購買時的說法。'])
   }else{
    const color=turn(3)===1?'白い':'黒い'
    say(15,fig,`${shop}で 買い物を して います。これと 同じ 形で、${color}のが ほしいです。`,'店の 人に 何と 言いますか。',
     `この ${item}、${color}のは ありますか`,`圖中商品是「${item}」。用「${color}の」指相同款式、想要的顏色。`,
     [`この ${item}、もう少し 安いのは ありますか`,'「安いの」是想找便宜一點的商品。'],[`この ${item}、もう少し 大きいのは ありますか`,'「大きいの」問的是更大的尺寸。'])
   }
  }
  {
   const [fig,act,other]=[
    ['ball','サッカーを し','映画を 見'],['cinema','映画を 見','ご飯を 食べ'],
    ['tea','お茶を 飲み','サッカーを し'],['rice','ご飯を 食べ','お茶を 飲み']
   ][turn(4,1)]
   const when=one('あした|土曜日に|日曜日に|つぎの 休みに|今度'),name=speaker()
   say(12,fig,`${when}、これを 友だちと いっしょに したいです。`,`友だちの ${name}を さそいます。何と 言いますか。`,
    `いっしょに ${act}ませんか`,`圖中的活動對應「${act}ます」。用「いっしょに〜ませんか」邀請朋友參加。`,
    [`いっしょに ${other}ませんか`,'這也是邀請，但圖中的活動不同。'],[`きのう、${act}ましたか`,'「ましたか」在問昨天有沒有做過這件事。'])
  }
  {
   const name=speaker()
   switch(turn(4,3)){
    case 0:
     say(1,'leave',`会社です。${name}は まだ 仕事を して います。あなたは 先に 帰ります。`,'帰る とき、何と 言いますか。',
      'お先に 失礼します','自己比同事早離開時，用「お先に失礼します」告辭。',
      ['いってらっしゃい','這是送別要出門的人時說的。'],['ただいま','這是回到家時向家人說的。'])
     break
    case 1:
     say(1,'spill',`${name}の ノートに 飲み物を こぼしました。`,'あやまります。何と 言いますか。',
      '本当に ごめんなさい','不小心弄濕別人的筆記本，要向對方道歉。「本当に」加重歉意。',
      ['どういたしまして','這是對方道謝後回應「不客氣」。'],['おめでとうございます','這是道賀，不適用於打翻飲料的場面。'])
     break
    case 2:
     say(2,'again',`先生が ${name}の 電話番号を 言いましたが、よく 聞こえませんでした。`,'もう一度 聞きたいです。何と 言いますか。',
      'すみません、もう一度 お願いします','沒聽清楚號碼，想請老師重複剛剛的話，可以說「もう一度お願いします」。',
      ['電話を かけて ください','這是請老師打電話。'],['はい、よく わかりました','這是表示自己已完全聽懂。'])
     break
    default:
     say(3,'meet',`学校で、はじめて ${name}に 会いました。今、自分の 名前を 言いました。`,'名前の あとで、何と 言いますか。',
      'どうぞ よろしく お願いします','初次介紹完名字，接著說「よろしくお願いします」，表示請多指教。',
      ['おかえりなさい','這是迎接回來的人。'],['おひさしぶりです','這是對久未見面的熟人說的。'])
   }
  }
  {
   const place=one('空港|駅|病院|大学|図書館|動物園|美術館|学校|公園|水族館|博物館|デパート|ホテル|スーパー')
   switch(turn(3,2)){
    case 0:
     say(13,'bus',`${place}に 行きたいです。今 来た バスが そこへ 行くか、わかりません。`,'運転手に 何と 聞きますか。',
      `この バスは ${place}へ 行きますか`,`想確認眼前這班公車是否前往 ${place}，地點後面用「へ」表示方向。`,
      [`${place}から 来ましたか`,'「から」問的是從哪裡來。'],[`${place}は 何時に 開きますか`,'這句問的是幾點開門。'])
     break
    case 1:
     say(14,'map',`${place}へ 歩いて 行きたいですが、道が わかりません。`,'近くの 人に 何と 聞きますか。',
      `すみません、${place}は どちらですか`,`不知道往哪個方向走，用「${place}はどちらですか」問路。`,
      [`${place}で 会いませんか`,'這是在邀請對方約在那裡碰面。'],[`${place}へ よく 行きますか`,'「よく」問對方是否常去。'])
     break
    default:
     say(18,'camera',`${place}の 前です。友だちと 二人の 写真が ほしいです。`,'近くの 人に お願いします。何と 言いますか。',
      'すみません、写真を とって ください','希望自己和朋友都入鏡，所以要請旁人幫忙拍照。「〜てください」表示請求。',
      ['写真を とりましょうか','這是自己主動要為對方拍照。'],['写真を 見せて ください','這是請對方把照片給自己看。'])
   }
  }


  // 問題４　即時応答。A single short utterance followed by three oral replies.
  function reply(l,who,utterance,answer,why,b,c){
   add('L4',l,who+'に 何と 答えますか。',utterance,answer,why,[b,c])
  }
  {
   const name=speaker()
   if(turn(2)){
    const item=one('かさ|ぼうし|ノート|さいふ|ペン|かばん|時計|カメラ')
    reply(1,'話しかけた 人',`${name}、この ${item}、落としましたよ。`,
     'あ、どうも ありがとうございます',`「落としましたよ」是提醒你掉了 ${item}，對方特地告知，回應時應道謝。`,
     ['どういたしまして','這是回應對方道謝時說的「不客氣」。'],['ええ、明日 落とします','「明日」和「落とします」指未來，對方提醒的是已經發生的事。'])
   }else{
    const item=one('お茶|コーヒー|ジュース|牛乳|お水|紅茶')
    reply(5,'飲み物を 出した 人',`${name}、${item}、もう 一杯 いかがですか。`,
     'はい、お願いします','「もう一杯いかがですか」是在問要不要再來一杯。表示接受時可說「お願いします」。',
     ['ええ、一杯 いかがですか','重複了邀請，沒有回答自己要不要。'],['いいえ、一つ 食べました','「一つ食べました」說吃了某樣東西，而對方在問是否續杯。'])
   }
  }
  {
   const name=speaker()
   switch(turn(3)){
    case 0:{
     const job=one('会社員です|日本語の 教師です|病院で 働いて います|店で パンを 作って います')
     reply(3,'初めて 会った 人',`${name}、お仕事は 何ですか。`,job,'「お仕事は何ですか」問職業或從事的工作。',
      ['いいえ、仕事は あしたです','這句說工作日期。'],['九時から 五時までです','這是回答上班時段。'])
     break
    }
    case 1:{
     const [k,kin]=shuffle([['お兄さん','兄'],['お姉さん','姉'],['妹さん','妹'],['弟さん','弟']])[0]
     const city=one('札幌|東京|台北|横浜|大阪')
     reply(4,'写真を 見て いる 人',`この 人は、${name}の ${k}ですか。`,`はい、${city}に 住んで いる ${kin}です`,
      `問照片中的人是不是自己的「${k}」。介紹自己家人時改用「${kin}」。`,
      ['はい、写真を とります','回答的是拍照的動作。'],['いいえ、一人で 行きます','這句在說自己會單獨前往。'])
     break
    }
    default:{
     const country=one('台湾|中国|韓国|アメリカ|タイ|インド')
     reply(3,'クラスの 人',`${name}は、どちらから いらっしゃいましたか。`,`${country}から 来ました`,
      '「どちらから」是在問從何處來，回答地名接「から来ました」。',
      ['日本へ 行きたいです','這是在說想前往的地方。'],['去年の 四月です','只說了時間。'])
    }
   }
  }
  {
   const event=one('日本語の クラス|会議|映画|コンサート|試合|テスト')
   const h=one('一|二|三|四|五|六')
   if(turn(2,1)){
    reply(9,'時間を 聞いた 人',`午後の ${event}は、何時からですか。`,
     `${h}時半からです`,'「何時から」問開始的時刻，回答幾點幾分接「から」。',
     ['五時までです','「まで」說的是結束時刻。'],['一時間半です','「一時間半」是持續一個半小時。'])
   }else{
    reply(12,'時間を 聞いた 人',`あしたの ${event}は、何時に 終わりますか。`,
     `午後 ${h}時ごろです`,'「何時に終わりますか」要回答結束的鐘點。「ごろ」表示約在那個時間。',
     ['朝 九時に 始まります','這是開始時刻。'],['二時間ぐらいです','這是經過的時長。'])
   }
  }
  {
   const name=speaker(),act=one('泳ぎ|映画を 見|買い物に 行き|お昼を 食べに 行き|テニスを し|遊びに 行き')
   if(turn(2)){
    reply(12,'さそって くれた 人',`${name}、日曜日に、いっしょに ${act}ませんか。`,
     '日曜日は ちょっと。土曜日は どうですか','「ませんか」是邀約。「日曜日はちょっと」委婉表示不方便，再提議換成星期六。',
     ['はい、日曜日に なりました','這是陳述時間已到星期天。'],['いえ、きのうは しませんでした','是過去的否定，無法回答接下來的邀約。'])
   }else{
    const item=one('映画|音楽|スポーツ|マンガ|料理|写真')
    const answer=({映画:'こわい 映画です',音楽:'静かな 音楽です',スポーツ:'テニスが 好きです',マンガ:'おもしろい マンガです',料理:'辛い 料理です',写真:'海の 写真です'})[item]
    reply(11,'趣味を 聞いた 人',`${name}は、どんな ${item}が 好きですか。`,answer,`「どんな」要說喜歡哪一類的「${item}」，可以舉例或說明特色。`,
     ['一週間に 二回です','回答的是頻率。'],['兄と 二人です','回答的是一起活動的人。'])
   }
  }
  {
   const place=one('駅|大学|空港|図書館|学校|病院|公園|町の 中心')
   const [mode,distr]=shuffle([['バス','バス停'],['電車','駅'],['タクシー','乗り場'],['地下鉄','駅']])[0]
   const min=one('十分|十五分|二十分|三十分|四十分')
   if(turn(2)){
    reply(13,'道を 聞いた 人',`ここから ${place}まで、${mode}で どのくらい かかりますか。`,
     `${min}ぐらいです`,'交通方式已經說明，「どのくらいかかりますか」在這裡問路程要花多久。',
     [`${distr}の 前です`,'這是位置。'],['八時 十分に 出ます','這是出發時刻。'])
   }else{
    const where=one('右|左|前|むこう')
    reply(14,'道を 聞いた 人',`すみません、${place}は この 近くですか。`,
     `ええ、あの ビルの ${where}ですよ`,`對方先確認是否在附近，回答「ええ」，再用「ビルの${where}」給方向。`,
     ['いいえ、近くへ 行きません','回答的是自己不去附近，和目的地遠近無關。'],['いいえ、きのう 行きませんでした','否定昨天有去過，和是否在附近無關。'])
   }
  }
  {
   const where=one('北海道|東京|大阪|京都|札幌|神戸|函館')
   const who=one('父|母|兄|姉|弟|妹|友だち')
   if(turn(2,1)){
    reply(17,'いっしょに 働いて いる 人',`先週、だれと ${where}へ 行ったんですか。`,
     `${who}と 行きました`,'「だれと」問一起出發的同伴，人名或稱謂後面接「と」。',
     ['金曜日です','這回答了哪一天。'],['飛行機で 行きました','「で」前面是交通工具。'])
   }else{
    const act=one('雪を 見たいです|おいしい 魚を 食べたいです|写真を たくさん とりたいです|友だちに 会いたいです|買い物が したいです')
    reply(18,'旅行の 話を して いる 人',`今度、${where}で 何を したいですか。`,act,
     '「何をしたい」在問想做的事。回答時用動詞接「たいです」表示願望。',
     [`${who}と 二人で 行きます`,'這只說明旅伴。'],['来年の 春に 行きたいです','有「たい」但只說想哪時候去。'])
   }
  }
  return Object.values(groups).flatMap(shuffle)
 }


 // Original line art. Use a closed lookup because q may have come from a
 // local backup or another browser. Only the keys, never SVG, go into storage.
 const ink='#453527',paper='#fffaf0',clay='#bb4d37',gold='#edbd69',sky='#a7c7bf',sand='#e8dac0',dark='#5b5045',skin='#ffe0bd'
 const path=(d,f='none',a='')=>`<path d="${d}" fill="${f}" ${a}/>`
 const box=(x,y,w,h,f=paper,r=3)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}"/>`
 const dot=(x,y,r,f=paper,a='')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${a}/>`
 const at=(x,y,s,body)=>`<g transform="translate(${x} ${y}) scale(${s})">${body}</g>`
 const person=(x,y,s,right=false,outfit=right?sky:gold)=>at(x,y,s,`<g transform="scale(${right?-1:1} 1)">
   <path d="M-20 112l1-52q0-23 23-23q22 0 22 23v52" fill="${outfit}"/>
   <path d="M1 40l8 14l8-14M10 56v56"/><path d="M-6 28v11q9 12 18 0V28" fill="${skin}"/>
   <path d="M-19-4q0-23 22-23q23 0 23 29l1 7l4 6l-5 2q-1 14-18 14q-27 0-27-35" fill="${skin}"/>
   ${right?path('M-18 11q-6-24 6-36q11-11 26-5q14 1 17 19Q6-6 0-15L-7 4L-10 22Z',dark)+dot(-22,-20,10,dark)
           :path('M-16 17q-14-19-4-29q-8-16 16-13q19-11 31 7q8 2 4 12l-16-8l-2 6l-15-5L-6 5l-4 12Z',dark)}
   <path d="M-3 6c-8-8-13 5 0 8" fill="${skin}"/>
   <path d="M13-2q4-2 8 0M12 20q4 3 9-1"/>
   ${dot(18,6,1.8,ink,'stroke="none"')+dot(7,12,3.5,'#efae8d','stroke="none"')}
  </g>`)
 const arm=(x,y,dx,dy,f=gold)=>path(`M${x} ${y}q${dx*.24} ${dy+26} ${dx} ${dy}`,'none','stroke-width="17"')+
  path(`M${x} ${y}q${dx*.24} ${dy+26} ${dx} ${dy}`,'none',`stroke="${f}" stroke-width="12.5"`)+dot(x+dx,y+dy,7,skin)
 const left=person(62,68,1),right=person(297,68,1,true)
 const arrow=path('M55 6h14v12h9L62 34L46 18h9Z',clay,'stroke-width="1.6"')
 const table=box(-4,145,368,40,sand)+box(-4,142,368,9,'#d6b283')
 function illustration(title,body,show=true) {
  return `<svg xmlns="http://www.w3.org/2000/svg" lang="ja" class="n5-figure" viewBox="0 0 360 172" width="360" role="img" aria-label="${title}" style="display:block;width:100%;max-width:390px;height:auto;margin:12px auto 16px" stroke="${ink}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"><title>${title}</title>
    ${box(1.2,1.2,357.6,169.6,paper,12).replace('fill=',`stroke="${sand}" fill=`)}
    <svg x="3" y="3" width="354" height="166" viewBox="3 3 354 166" overflow="hidden">${body}${show?arrow:''}</svg>
   </svg>`
 }
 const art={
  cut:path('M-1 6L-26-28Q-11-30 4-3L14 20H7L1 9L-8 20H-14Z',sand)+path('M-10 12L19-30Q28-24 3 7Z',paper)+dot(1,4,2,ink)+dot(-12,20,8,clay)+dot(12,20,8,clay)+dot(-12,20,4,paper)+dot(12,20,4,paper),
  write:path('M-27 26L-24 12L13-26L24-15L-14 23Z',gold)+path('M-27 26L-24 12L-14 23Z',paper)+path('M-27 26L-26 20L-21 25Z',ink)+path('M9-22L17-30L28-19L20-11Z',clay)+path('M-20 17L11-14'),
  rain:path('M-36 1q4-29 36-29q32 0 36 29Q27-5 18 1Q9-5 0 1Q-9-5-18 1Q-28-5-36 1Z',clay)+path('M0-33v5M-18 1Q-18-19 0-28Q18-19 18 1M0 1v24a6 6 0 0 1-12 0'),
  shoot:path('M-28-15H-13L-9-22H9L14-15H27V20H-28Z',dark)+box(-29,-12,57,11,sand,1)+dot(0,1,14,paper)+dot(0,1,9,sky)+dot(3,-2,2,paper)+box(17,-9,7,4,paper,0),
  shirt:path('M-9-28L-23-22L-35-3L-22 4L-16-6V29H16V-6L22 4L35-3L23-22L9-28Q0-16-9-28Z',clay)+path('M-12-26Q0-8 12-26M-16 21H16M3-8h9v8H3Z'),
  hat:path('M-27 8Q-24-26 0-26Q24-26 27 8Z',clay)+path('M-28-3Q0 3 28-3V7H-28Z',sand)+path('M-27 7Q-46 13-31 20Q0 30 31 20Q46 13 27 7Q0 11-27 7Z',clay),
  bag:path('M-15-9V-17Q-15-35 0-35Q15-35 15-17V-9','none','stroke-width="5"')+path('M-24-12H24L30 27H-30Z',clay)+path('M-22-6Q0 8 22-6')+box(-5,-3,10,9,gold,1),
  shoes:path('M-28-19L-8-21Q-2-8 15-8Q31-8 25 4H-28Z',clay)+path('M-30-1H26V6H-30Z',paper)+path('M-7-11l7-4M-2-7l6-4')+
   path('M-23 4L-3 2Q3 15 20 15Q36 15 30 27H-23Z',clay)+path('M-25 22H31V29H-25Z',paper)+path('M-2 12l7-4M3 16l6-4'),
  ball:dot(0,0,28,paper)+path('M-9-5L0-12L9-5L6 6H-6Z M-8-26L0-19L8-26Z M-27-6L-19-3L-21 6L-27 9Z M27-6L19-3L21 6L27 9Z M-20 18L-9 16L-5 26L-12 25Z M20 18L9 16L5 26L12 25Z',dark)+path('M0-10V-21M-9-5L-19-3M9-5L19-3M-6 6L-9 16M6 6L9 16'),
  cinema:box(-27,-9,54,36,dark)+path('M-28-11L25-29L28-18L-25 0Z',paper)+path('M-23-11l8 6m4-10l8 6m5-11l8 6m4-10l8 6','none','stroke-width="6"')+path('M-5 2L10 11L-5 20Z',paper),
  tea:path('M21-5Q40-6 23 10H14',paper)+path('M-24-7H22Q20 19 5 20H-7Q-23 18-24-7Z',sky)+path('M-30 23H31M-9-13c-8-8 7-8 0-16M6-13c-7-6 6-8 1-14'),
  rice:path('M-24-2Q-20-22-9-17Q0-25 11-17Q24-20 24-2Z',paper)+box(-12,15,24,9,sand)+path('M-30-2H30Q25 20 0 20Q-25 20-30-2Z',clay)+path('M9-9l26-20M15-6l23-17'),
  book:path('M-38-18L-20-22L0-18L20-22L38-18V22L20 18L0 22L-20 18L-38 22Z',paper)+path('M0-18V22M-29-10h18m-18 8h18m-18 8h18M10-10h18M10-2h18M10 6h18')
 }
 const figs=Object.create(null)
 const label=(x,y,s)=>`<text x="${x}" y="${y}" stroke="none" fill="${ink}" font-family="Hiragino Sans, Noto Sans CJK JP, Yu Gothic, system-ui, sans-serif" font-weight="600" font-size="18">${s}</text>`
 figs.floors=illustration('店の案内。１階くつ、２階かばん、３階服、４階文房具。',box(36,12,288,148,paper,7)+
   [['文房具','write'],['服','shirt'],['かばん','bag'],['くつ','shoes']].map(([text,key],i)=>{
    const y=12+i*37
    return box(36,y,62,37,i%2?sand:gold,1)+path(`M98 ${y}H317`)+label(54,y+25,4-i+'F')+label(132,y+25,text)+at(265,y+19,.46,art[key])
   }).join(''),false)
 for(const price of [100,200,300,400,500]) {
  const grid=box(8,10,344,153,paper,8)+path('M124 10V163M236 10V163')+
    dot(66,65,38,gold)+dot(180,71,25,gold)+at(293,69,1,art.bag)+
    label(32,139,'大 ¥'+(price+50))+label(146,139,'小 ¥'+price)+label(273,139,'¥10')
  figs['price'+price]=illustration('大きいものは'+(price+50)+'円、小さいものは'+price+'円、ふくろは10円。',grid,false)
 }
 for(const [key,name] of Object.entries({cut:'はさみ',write:'えんぴつ',rain:'かさ',shoot:'カメラ'})){
  figs[key]=illustration('左の人が右の人の'+name+'を見ています。',left+right+arm(72,123,61,-11)+arm(286,124,-64,-10,sky)+at(key==='write'?230:214,87,1.05,art[key])+path('M144 101l18-10m-21 4l14-17'))
 }
 for(const [key,name] of Object.entries({hat:'ぼうし',shirt:'シャツ',bag:'かばん',shoes:'くつ'})){
  figs[key]=illustration('左のお客さんが店の人に'+name+'を指しています。',box(238,13,99,20,sand)+path('M244 15v15m9-15v15m9-15v15m9-15v15m9-15v15m9-15v15m9-15v15m9-15v15m9-15v15')+
    left+right+box(303,104,21,13,paper,2)+arm(65,122,67,-14)+path('M134 103l16-4q6 2 0 6l-15 6',skin)+table+at(190,102,1.3,art[key]))
 }
 for(const [key,name] of Object.entries({ball:'サッカーボール',cinema:'映画のマーク',tea:'お茶のカップ',rice:'ご飯とおはし'})){
  figs[key]=illustration('左の人のふきだしに'+name+'があります。',left+right+arm(69,128,43,-20)+path('M131 14H219Q230 14 230 25V80Q230 91 219 91H134L101 83L120 72V25Q120 14 131 14Z',paper)+at(175,54,1.04,art[key]))
 }
 figs.leave=illustration('左の人はかばんを持っています。右の人は机で仕事をしています。',box(10,42,108,132,sand)+box(19,49,84,126,paper)+left+at(106,146,.8,art.bag)+arm(49,124,54,-1)+right+
  box(176,144,189,30,sand)+path('M197 100H251L266 139H309V145H215Z',sky)+dot(233,120,5,paper))
 figs.spill=illustration('左の人のコップがたおれて、右の人のノートがぬれています。',left+right+table+at(226,137,.93,art.book)+path('M133 136Q157 131 173 136Q194 122 210 133Q240 139 218 148Q127 154 133 136Z','#b6d9e8')+
  path('M96 117L129 104L140 137L103 139Z',sky)+path('M138 103l6-13m-1 20l14-8M147 115l15-1'))
 figs.again=illustration('右の先生が話しています。左の人は耳に手をあてています。',left+right+arm(49,125,-13,-51)+path('M99 61q19 13 0 26m9-34q25 20 0 42M248 58q-24 18 0 31m-10-39q-27 22 0 46')+path('M149 48q-3-21 18-21q21 0 19 18c0 14-20 15-20 30','none','stroke-width="6"')+dot(166,90,3,ink))
 figs.meet=illustration('二人が向かい合って、あくしゅをしています。',left+right+arm(78,118,97,8)+arm(282,118,-99,8,sky)+path('M177 97V81M154 100l-10-11m55 11l10-11'))
 figs.bus=illustration('左の人はバスの外にいます。右の人は運転手です。',left+box(173,19,205,139,gold,15)+box(180,36,57,125,sky,2)+box(247,35,118,93,'#e7f3ee')+
  person(307,72,.78,true,sky)+path('M251 131L265 102M253 95L282 109','none','stroke-width="7"')+box(240,128,125,29,gold,0)+dot(304,153,18,dark)+dot(304,153,8,sand)+dot(129,51,20,paper)+path('M129 72V162M115 50H143','none','stroke-width="5"'))
 figs.map=illustration('左の人は地図を開いて、右の人に話しています。',left+right+arm(62,125,66,2)+path('M125 78L157 67L191 77L220 68V138L191 147L157 137L125 147Z','#e6eee1')+path('M157 67V137M191 77V147M129 105L153 97L189 114L215 97M177 81L166 137')+dot(193,112,6,clay))
 figs.camera=illustration('左の人と友だちが並んでいます。左の人は右の人にカメラを差し出しています。',person(125,76,.9,false,sky)+left+right+arm(68,127,113,7)+at(191,115,.88,art.shoot))
 root.n5Figure=q=>typeof q?.fig==='string'&&Object.hasOwn(figs,q.fig)?figs[q.fig]:''
 root.n5Listening=n5Listening
})(window)

