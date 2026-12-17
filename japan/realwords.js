// The illustrated labels use short kana excerpts from store names, menus and product names.
// The hints and drawings are original study aids. Links open the merchant's own page.
window.kanaStops=(()=>{
 const se='https://www.seicomart.co.jp/instore/',rb=se+'rb/'
 const sources={
  shop:['セイコーマート','https://www.seicomart.co.jp/'],
  hot:['セイコーマート・HOT CHEF',se+'lineup.html'],
  candy:['セイコーマート',rb+'rb08_candy.html'],
  food:['セイコーマート',rb+'rb02_food.html'],
  soft:['セイコーマート',rb+'rb01_softdrink.html'],
  dairy:['セイコーマート',rb+'rb03_dailyt.html'],
  rice:['セイコーマート',rb+'rb05_rice.html'],
  bread:['セイコーマート',rb+'rb07_bread.html'],
  frozen:['セイコーマート',rb+'rb10_frozenfood.html'],
  yotsuba:['よつ葉乳業','https://www.yotsuba.co.jp/consumer/product/'],
  maru:['はなまるうどん','https://www.hanamaruudon.com/menu/?vm=r'],
  wakame:['はなまるうどん','https://www.hanamaruudon.com/menu/02_3.html'],
  sushi:['スシロー','https://www.akindo-sushiro.co.jp/menu/menu_detail/?s_id=665'],
  kino:['きのとや','https://shop.kinotoya.com/pages/creamcheesecake'],
  meiji:['明治','https://www.meiji.co.jp/products/brand/mchoco/index.html'],
  kinoko:['明治','https://www.meiji.co.jp/products/brand/global/choco/ja/kinotake/index.html'],
  suki:['すき家','https://sukiya.jp/menu/in/gyudon/100400/index.html'],
  soba:['東洋水産・マルちゃん','https://www.maruchan.co.jp/products/search/205405.html'],
  royce:['ロイズ','https://www.royce.com/brand/shop/'],
  caramel:['森永製菓','https://www.morinaga.co.jp/products/detail.php?id=PRD2009-08-0300'],
  cake:['シャトレーゼ','https://www.chateraise.co.jp/ec/c/ccake/']
 }
 const set=(word,zh,focus,kind,art,source,tip)=>{
  const [shop,url]=sources[source]
  const reading=word.replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96))
  return {word,zh,focus,reading,kind,art,shop,url,tip}
 }
 return [
  [
   set('うどん','烏龍麵','う','菜單','noodles','wakame','麵條彎成了「う」！先念う，再用筷子敲兩拍「ど・ん」。'),
   set('アイス','冰淇淋','ア','包裝','ice','candy','冰得張嘴「啊」！第一拍是ア，後面還有イ・ス。'),
   set('えび','蝦子','え','菜單','sushi','sushi','小蝦彎腰，尾巴往右一翹，像極了「え」的最後一筆。')
  ],[
   set('カレー','咖哩','カ','菜單','curry','hot','用力攪咖哩！「カ」像漢字「力」，最後的ー要多留一拍。'),
   set('きのとや','北海道洋菓子店 KINOTOYA','き','招牌','store','kino','找蛋糕店先找「き」，頭頂兩條橫線像兩層蛋糕。'),
   set('きのこ','菇類','こ','包裝','snack','kinoko','「きのこの山」藏著菇菇。手指在桌上畫兩道短弧，收尾就是こ。')
  ],[
   set('そば','蕎麥麵','そ','包裝','noodles','food','麵條在筷子上折一下又滑下來，跟著它一口氣寫完そ。'),
   set('スシロー','壽司郎','シ','招牌','store','sushi','第二個字是シ，長筆從左下往右上走，像把壽司送進嘴裡。'),
   set('セイコーマート','北海道便利商店 Seicomart','セ','招牌','store','shop','看到便利商店的長招牌，先找開頭的セ，再數數有幾根長音棒。')
  ],[
   set('たまご','雞蛋','た','菜單','sushi','sushi','蛋壽司上綁著海苔，想像它在た的左邊綁出十字。'),
   set('カツ','炸肉排','ツ','菜單','curry','hot','炸肉排切兩刀，ツ的兩短筆都往下，長筆從右上往左下。'),
   set('ほたて','帆立貝','て','菜單','sushi','sushi','把手彎成て接住貝殼。日文的「手」也念て！')
  ],[
   set('おにぎり','飯糰','に','包裝','rice','rice','捏飯糰時念「に」，右邊兩小筆就像兩粒米。'),
   set('きつね','豆皮烏龍麵（菜名）','ね','菜單','noodles','maru','きつね也是狐狸。看牠的尾巴，在ね的右下角捲了一圈！'),
   set('たけのこ','竹筍','の','包裝','snack','kinoko','想像把巧克力淋在筍形餅乾上，繞成一圈の。')
  ],[
   set('ごはん','白飯','は','包裝','rice','food','這個は是單字的一部分，念 ha。開飯了，張口喊「ご・は・ん」！'),
   set('はなまるうどん','花丸烏龍麵','は','招牌','store','maru','把店名分成「はなまる」和「うどん」，兩口就能念完。'),
   set('ソフトクリーム','霜淇淋','フ','包裝','ice','candy','想像フ是一支甜筒，從上方輕吹一口氣，念ふ。')
  ],[
   set('ミルク','牛奶','ミ','包裝','milk','dairy','牛奶濺出三道白線，畫完三筆ミ，嘴唇也先合起來念 mi。'),
   set('まぐろ','鮪魚','ま','菜單','sushi','sushi','鮪魚游過兩道水波。ま的直筆穿過兩條橫線，最後繞圈。'),
   set('みそらーめん','味噌拉麵','め','菜單','noodles','suki','用筷子撈麵時看め，尾端滑出去，別打成ぬ的小結。')
  ],[
   set('ゆず','日本柚子','ゆ','菜單','fruit','maru','像一顆柚子穿過一根竹籤。開頭是大字ゆ，要自己念一拍。'),
   set('やきそば','日式炒麵','や','包裝','noodles','soba','在北海道找「やきそば弁当」。開頭的大や像翻炒麵條的鍋鏟。'),
   set('ヨーグルト','優格','ヨ','包裝','milk','yotsuba','優格盒上找開口向左的ヨ，看到ー就把第一個音拉長一拍。')
  ],[
   set('ロイズ','北海道巧克力品牌 ROYCE’','ロ','招牌','store','royce','找巧克力店就認方方正正的ロ，像一小格巧克力。'),
   set('いくら','鮭魚卵','ら','菜單','sushi','sushi','亮晶晶的魚卵掉了一顆在ら的頭上，記得補上那一小筆。'),
   set('レモン','檸檬','レ','包裝','fruit','soft','レ一筆寫成，尾端向右上挑，像喝到酸檸檬時挑起的眉毛。')
  ],[
   set('わかめ','裙帶菜','わ','菜單','noodles','wakame','裙帶菜隨浪搖，わ右邊是一道大浪，尾巴沒有ね的小圈。'),
   set('パン','麵包','ン','包裝','bread','bread','麵包出爐「ぱ・ん」！最後的ン也要拍一下手。'),
   set('サーモン','鮭魚','ン','菜單','sushi','sushi','尾巴是ン，長筆由左下游向右上。跟ソ的方向相反。')
  ],[
   set('いちご','草莓','ご','包裝','fruit','dairy','把兩顆草莓放在こ的右上角，撒上濁點就變ご。'),
   set('ねぎ','青蔥','ぎ','菜單','noodles','wakame','兩小段蔥花落在き的右上角，き變成ぎ，烏龍麵就加蔥了。'),
   set('ざんぎ','北海道風炸雞','ざ','包裝','snack','frozen','北海道炸雞的第一拍會震動！手指輕碰喉嚨，試念さ、ざ。')
  ],[
   set('バター','奶油','バ','包裝','milk','yotsuba','奶油被切成兩小塊，放在ハ的右上角就是バ。'),
   set('プリン','布丁','プ','包裝','cake','bread','布丁上放一顆圓櫻桃，フ戴上小圓圈就變プ。'),
   set('ヌードル','麵條','ド','包裝','noodles','food','把兩滴湯汁點在ト的右上角，麵碗裡就多了ド。')
  ],[
   set('カスタードシュー','卡士達泡芙','シュ','包裝','cake','bread','看最後的シュー。小ュ貼著シ，合起來一拍，後面的ー再占一拍。'),
   set('キャラメル','牛奶糖／焦糖','キャ','包裝','snack','caramel','把キ和小ャ黏成一顆糖，跟著拍「キャ・ラ・メ・ル」。'),
   set('チョコ','巧克力','チョ','包裝','snack','meiji','チ牽著小ョ一起跳。チョ・コ只有兩拍，剛好咬兩口！')
  ],[
   set('コーヒー','咖啡','ー','包裝','coffee','soft','兩根吸管，兩個長音。手指敲四拍「コ・ー・ヒ・ー」。'),
   set('ポップコーン','爆米花','ッ','包裝','snack','candy','ポ之後先閉唇等一拍，爆米花再「プ」一聲跳出來。'),
   set('ケーキ','蛋糕','ー','菜單','cake','cake','第一口捨不得吞，ケ的母音多留一拍，最後才念キ。')
  ],[
   set('しお','鹽','し','包裝','snack','candy','用手指在鹽堆裡畫個魚鉤し。看到「しお味」，就是鹽味。'),
   set('つぶあんぱん','顆粒紅豆麵包','つ','包裝','bread','bread','第一個つ是大字，自己念一拍。別寫成不念 tsu 的小っ！'),
   set('ハムサンド','火腿三明治','ン','包裝','bread','bread','找夾在サ和ド中間的ン。長筆從左下往右上挑，別寫成ソ。')
  ]
 ]
})()
