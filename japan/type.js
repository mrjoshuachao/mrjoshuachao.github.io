// 詞卡、題目本身已有語言標記。這裡只處理中文段落夾用的教材名稱、例句和假名。
const markJapanese=(()=>{
 const kana=/[ぁ-ゖァ-ヺー]/
 const titles=IRODORI.map(l=>l.title).concat('いろどり 生活の日本語','日本語能力試験公式問題集 第二集','日本語能力試験公式問題集')
 const examples=IRODORI.flatMap(l=>l.grammar.options).filter(s=>s.length>1&&kana.test(s))
 const names=[...new Set([...titles,...examples])].sort((a,b)=>b.length-a.length)
  .map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'))
 const parts=new RegExp([...names,'「[^「」\\n]*[ぁ-ゖァ-ヺー][^「」\\n]*」','[ぁ-ゖァ-ヺー]+'].join('|'),'gu')
 return function markJapanese(root){
  root.querySelectorAll('textarea[aria-label="我的回答"]').forEach(el=>el.lang='ja')
  const walk=document.createTreeWalker(root,NodeFilter.SHOW_TEXT)
  const nodes=[]
  for(let t=walk.nextNode();t;t=walk.nextNode()){
   if(!kana.test(t.data)&&!t.data.includes('日本語能力試験'))continue
   if(t.parentElement.closest('[lang|="ja"],.mixed-label,textarea,select,option,input,script,style,svg,.answer,[contenteditable]'))continue
   nodes.push(t)
  }
  for(const node of nodes){
   // 用一個行內容器保留原文字在 flex / grid 的位置。只處理文字節點，保留按鈕及事件。
   const text=node.data,outer=document.createElement('bdi')
   outer.className='mixed-label'
   let i=0
   for(const match of text.matchAll(parts)){
    if(i<match.index)outer.append(text.slice(i,match.index))
    const jp=document.createElement('bdi')
    jp.lang='ja'
    jp.textContent=match[0]
    outer.append(jp)
    i=match.index+match[0].length
   }
   if(i){
    if(i<text.length)outer.append(text.slice(i))
    node.replaceWith(outer)
   }
  }
 }
})()
