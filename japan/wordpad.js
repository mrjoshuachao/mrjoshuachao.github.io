window.wordPad=(function wordPadModule(){
  // This separate, local-only database never enters a study sync or export payload.
  // A character is identified by position in the word, including repeated glyphs.
  let session, opening
  const fallback=new Map()
  function database(){
    if(opening)return opening
    opening=new Promise((resolve,reject)=>{
      const request=indexedDB.open('higashikawa-wordpad',1)
      request.onupgradeneeded=()=>request.result.createObjectStore('words')
      let failed=false
      const wait=setTimeout(fail,6000)
      function fail(){failed=true;clearTimeout(wait);reject(new Error('Unable to open local word notebook'))}
      request.onblocked=request.onerror=fail
      request.onsuccess=()=>{
        clearTimeout(wait)
        const handle=request.result
        if(failed){handle.close();return}
        handle.onversionchange=handle.onclose=()=>{handle.close();opening=null}
        resolve(handle)
      }
    }).catch(e=>{opening=null;throw e})
    return opening
  }
  function store(handle,key,value){
    return new Promise((resolve,reject)=>{
      const tx=handle.transaction('words',value?'readwrite':'readonly')
      const words=tx.objectStore('words')
      const req=!value?words.get(key):value.cells.length?words.put(value,key):words.delete(key)
      tx.oncomplete=()=>resolve(req.result)
      tx.onabort=()=>reject(tx.error)
    })
  }
  const reads=new Map()
  // Keep the surviving hints in their original cells. Short words run out
  // of letters before row 8. A missing letter never reappears further down.
  function examples(letters){
    const indexes=letters.map((c,i)=>/[、。！？・\s]/u.test(c)?-1:i).filter(i=>i>=0)
    const n=indexes.length,order=[]
    while(order.length<n){
      const free=indexes.filter(i=>!order.includes(i))
      const distance=x=>Math.min(...order.map(i=>Math.abs(i-x)))
      order.push(order.length?free.reduce((a,b)=>distance(b)>distance(a)?b:a):free[0])
    }
    return Array.from({length:10},(_,i)=>{
      const left=i>=7?0:Math.max(0,n-Math.round(i*Math.max(1,(n-1)/6)))
      const shown=new Set(order.slice(0,left))
      return letters.map((c,j)=>left&&(!indexes.includes(j)||shown.has(j))?c:'')
    })
  }
  const sizeKey='higashikawa-wordpad-size'
  let large=false
  try{large=localStorage.getItem(sizeKey)==='large'}catch{}
  function open(i,full=false){
    const l=lesson(),pair=(full?l.full:l.pairs)?.[i]
    if(!pair)return
    const [word,meaning,kana]=pair,reading=kana||word
    const letters=[...word.normalize('NFC')]
    if(!letters.length)return
    session?.()
    const key=JSON.stringify(['lines',db.curriculum,day,word,reading])
    const clues=examples(letters),copies=clues.length
    const latin=window.romaji?.(reading,word)||''
    const tool=(id,name,label)=>`<button type="button" data-wp="${id}">${name?icon(name,18):''}${label}</button>`
    lightbox(`${icon('NotebookPen',22)} 整句練習簿`,`
      <div class="wp-book">
        <div class="wp-heading">
          <div><strong lang="ja">${htm(word)}</strong>
          <div class="wp-reading">${word===reading||hira(word)===hira(reading)?'':'<span lang="ja">'+htm(reading)+'</span> · '}${htm(latin)}</div>
          <div>${htm(meaning)}</div></div>
          <button type="button" data-wp="listen" aria-label="聽整個詞的發音">${icon('Volume2',24)}</button>
        </div>
        <div class="wp-nav"><b>範字逐遍減少，最後三遍默寫</b><label class="wp-pen"><input type="checkbox" ${db.penOnly?'checked':''}>僅限手寫筆<span>防手掌誤觸</span></label></div>
        <div class="wp-controls">
          ${tool('undo','Undo2','復原')}${tool('clear','Eraser','清空此頁')}
          ${tool('size','',large?'還原格子':'加大格子')}${tool('guide','EyeOff','隱藏範字')}${tool('cover','PenLine','進入默寫')}
        </div>
        <div class="wp-paper"><div class="wp-gutter" aria-hidden="true"></div><div class="wp-sheet">
          <div class="wp-guides" lang="ja" aria-hidden="true"></div>
          <canvas aria-label="整詞連寫練習紙"></canvas>
        </div></div>
        <div class="wp-status" role="status">可以開始寫字，正在讀取舊筆跡…</div>
        ${page==='write'?'<div class="center wp-next">'+tool('next','ArrowRight','寫好了，進入測驗')+'</div>':''}
      </div>`)
    const root=modal.querySelector('.wp-book'),field=q=>root.querySelector(q)
    const button=id=>field(`[data-wp="${id}"]`)
    const canvas=field('canvas'),ctx=canvas.getContext('2d',{desynchronized:true}),guide=field('.wp-guides'),sheet=field('.wp-sheet')
    const status=field('.wp-status')
    let cells=[],undoClear,stroke=null,handle,ready=false,revision=0
    let cols=1,rows=1,size=64,ratio=2,lastPoint=null
    let closed=false,dirty=false,timer
    const alive=()=>!closed&&root.isConnected&&modal.open
    const report=(text,warn=false)=>{status.textContent=text;status.classList.toggle('wp-warn',warn)}
    const saved='沿左邊數字滑動捲頁。筆跡只存於此瀏覽器。'
    const temporary='無法存取本機筆跡，這次練習只會保留到網頁重新載入。'
    function flush(){
      clearTimeout(timer)
      if(!dirty||!ready)return
      const value={copies,cells:cells.slice()},serial=revision
      dirty=false
      if(!handle){fallback.set(key,value);report(temporary,true);return}
      return store(handle,key,value).then(()=>{
        if(serial===revision){fallback.delete(key);report(saved)}
      },()=>{
        if(serial===revision){fallback.set(key,value);report('筆跡尚未儲存。請檢查瀏覽器儲存空間。',true)}
      })
    }
    function schedule(){
      clearTimeout(timer)
      if(dirty&&ready)timer=setTimeout(flush,350)
    }
    function save(){
      if(!dirty&&handle)report('正在記錄筆跡…')
      dirty=true;revision++;schedule()
    }
    function refresh(){
      button('undo').disabled=!cells.length&&!undoClear
      button('clear').disabled=!ready||!cells.length
      root.classList.toggle('wp-waiting',!ready)
    }
    async function fetchInk(){
      // If the notebook was quickly reopened, first let its previous instance
      // finish restoring and saving. The canvas stays writable during this read.
      await reads.get(key)
      let old=[]
      try{
        const storage=await database(),data=await store(storage,key)
        if(data){
          if(!Number.isInteger(data.copies)||data.copies<1||data.copies>12||
            !Array.isArray(data.cells)||!data.cells.every(s=>Array.isArray(s)&&s.every(pt=>Array.isArray(pt)&&pt.length===4&&pt.every(Number.isFinite))))throw new Error('Invalid word draft')
          old=data.cells
        }
        handle=storage
        report(saved)
      }catch{report(temporary,true)}
      if(fallback.has(key)){
        old=fallback.get(key).cells
        handle=null
        report(temporary,true)
      }
      ready=true
      if(old.length)cells=old.concat(cells)
      if(!alive())return flush()
      // Never resize or clear a live stroke to restore older work.
      if(old.length)paint(old)
      refresh()
      if(!stroke)schedule()
    }
    function layout(){
      if(!alive()||!sheet.clientWidth)return
      input.commit()
      const width=sheet.clientWidth
      const pitch=width<430?(large?70:54):(large?86:66)
      cols=Math.max(1,Math.round(width/pitch))
      // If only one character would wrap, nudge the pitch down to fit the word.
      if(cols+1===letters.length&&width/letters.length>=pitch*.89)cols++
      rows=Math.ceil(letters.length/cols)
      size=width/cols
      const height=size*rows*copies
      guide.style.setProperty('--wp-cols',cols)
      guide.style.setProperty('--wp-size',`${size}px`)
      field('.wp-gutter').innerHTML=clues.map((_,i)=>`<b style="height:${rows*size}px">${i+1}</b>`).join('')
      guide.innerHTML=clues.map(row=>`<div>${row.map(c=>`<span>${htm(c)}</span>`).join('')}</div>`).join('')
      root.style.setProperty('--wp-curtain',`${7*rows*size}px`)
      ratio=Math.min(3,window.devicePixelRatio||1.5,3900/height,3900/width,Math.sqrt(12000000/(height*width)))
      canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio)
      ctx.setTransform(canvas.width/width,0,0,canvas.height/height,0,0)
      ctx.strokeStyle=ctx.fillStyle='#35231d'
      ctx.lineCap=ctx.lineJoin='round'
      paint(cells)
    }
    function locate([copy,char,y]){
      // Compress unused end-of-line paper separately when the viewport narrows.
      if(char>=letters.length)char=letters.length+(char-letters.length)*(rows*cols-letters.length)
      const row=Math.min(rows-1,Math.floor(char/cols))
      return [(char-row*cols)*size,(copy*rows+row+y)*size]
    }
    function segment(a,b){
      const [x,y]=locate(b)
      ctx.beginPath()
      if(!a){ctx.arc(x,y,b[3]/2,0,2*Math.PI);ctx.fill();return}
      const [sx,sy]=locate(a)
      // A new line wrap must never create a long diagonal through the word.
      if(Math.abs(x-sx)>size*2||Math.abs(y-sy)>size*2)return segment(null,b)
      ctx.lineWidth=(a[3]+b[3])/2
      ctx.moveTo(sx,sy);ctx.lineTo(x,y);ctx.stroke()
    }
    function paint(lines){
      for(const line of lines)line.forEach((pt,n)=>segment(line[n-1],pt))
    }
    function repaint(){
      ctx.clearRect(0,0,cols*size,rows*copies*size)
      paint(cells)
    }
    function sample(e,r,kind){
      const x=clamp((e.clientX-r.left)/r.width*cols,0,cols-.001)
      const y=clamp((e.clientY-r.top)/r.height*rows*copies,0,rows*copies-.001)
      if(y/rows>=7&&!root.classList.contains('wp-recall'))cover(true)
      if(y/rows<7&&root.classList.contains('wp-recall'))return
      const width=kind==='pen'?(e.pressure>0?1.25+e.pressure*2.4:stroke.at(-1)?.[3]||2.2):2.2
      const [sx,sy]=lastPoint||[x,y]
      const distance=Math.hypot(x-sx,y-sy)
      if(lastPoint&&distance*size<.3)return
      const steps=Math.max(1,Math.ceil(distance))
      for(let n=1;n<=steps;n++){
        const px=sx+(x-sx)*n/steps,py=sy+(y-sy)*n/steps
        let char=Math.floor(py%rows)*cols+px
        if(char>=letters.length)char=letters.length+(char-letters.length)/(rows*cols-letters.length)
        const pt=[Math.floor(py/rows),char,py%1,width]
        segment(stroke[stroke.length-1],pt)
        stroke.push(pt)
      }
      lastPoint=[x,y]
    }
    const input=KanaPad.listen(canvas,{
      onlyPen:()=>db.penOnly,
      begin(e,r){
        if((e.clientY-r.top)/r.height<.7&&root.classList.contains('wp-recall'))return false
        clearTimeout(timer)
        stroke=[]
        sample(e,r,e.pointerType)
      },
      sample,
      finish(commit,kind){
        if(commit&&stroke.length&&(kind!=='touch'||stroke.length>1)){
          cells.push(stroke);undoClear=null
          refresh();save()
        }else{
          repaint();schedule()
        }
        stroke=null;lastPoint=null
      }
    })
    button('size').onclick=e=>{
      large=!large
      try{localStorage.setItem(sizeKey,large?'large':'standard')}catch{}
      e.currentTarget.textContent=large?'還原格子':'加大格子'
      layout()
      if(root.classList.contains('wp-recall'))guide.children[7].scrollIntoView({block:'center'})
    }
    button('listen').onclick=e=>speak(readVoice(pair),e.currentTarget)
    function cover(on){
      root.classList.toggle('wp-recall',on)
      button('cover').innerHTML=on?icon('Eye',18)+'看前七遍':icon('EyeOff',18)+'進入默寫'
      button('guide').disabled=on
      field('.wp-heading').inert=on
      if(on)halt()
    }
    button('cover').onclick=()=>{
      const on=!root.classList.contains('wp-recall')
      cover(on)
      guide.children[on?7:0].scrollIntoView({block:'center'})
    }
    button('guide').onclick=e=>{
      const hidden=guide.classList.toggle('wp-hide')
      e.currentTarget.innerHTML=hidden?icon('Eye',18)+'顯示範字':icon('EyeOff',18)+'隱藏範字'
    }
    field('input').onchange=e=>{input.cancel();setPenOnly(e.target.checked)}
    button('undo').onclick=()=>{
      input.commit()
      if(undoClear){cells=undoClear;undoClear=null}
      else cells.pop()
      refresh();repaint();save()
    }
    button('clear').onclick=()=>{
      input.commit()
      undoClear=cells;cells=[]
      refresh();repaint();save()
    }
    if(button('next'))button('next').onclick=()=>{
      input.commit()
      const coverage=Array.from({length:copies},()=>new Set())
      for(const line of cells)for(const [copy,pos] of line)coverage[copy]?.add(Math.floor(pos))
      if(!coverage.some(row=>letters.every((c,i)=>/[、。！？・\s]/u.test(c)||row.has(i)))){
        msg('請先寫完一整遍，每個字都要在對應的格子留下筆跡。')
        return
      }
      closeBox()
      const wasDone=done(day)
      mark(day,'write')
      if(!wasDone&&done(day))return goto('home')
      if(exams.dates(day))exams.open(day)
      else begin()
    }
    function saveNow(){input.commit();flush()}
    function hidden(){if(document.hidden)saveNow()}
    function close(){
      if(closed)return
      closed=true
      saveNow()
      input.destroy()
      window.removeEventListener('pagehide',saveNow)
      window.removeEventListener('blur',saveNow)
      document.removeEventListener('visibilitychange',hidden)
      watcher.disconnect()
      resize.disconnect()
      session=null
      canvas.width=canvas.height=1
    }
    const watcher=new MutationObserver(()=>{if(!alive())close()})
    watcher.observe(modal,{childList:true,attributes:true,attributeFilter:['open']})
    const resize=new ResizeObserver(()=>{if(Math.abs(sheet.clientWidth-size*cols)>.25)layout()})
    resize.observe(sheet)
    window.addEventListener('pagehide',saveNow)
    window.addEventListener('blur',saveNow)
    document.addEventListener('visibilitychange',hidden)
    session=close
    layout();refresh()
    const task=fetchInk()
    reads.set(key,task)
    task.finally(()=>{if(reads.get(key)===task)reads.delete(key)})
  }
  return {open}
})()
