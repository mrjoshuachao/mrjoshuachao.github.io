window.wordPad=(function wordPadModule(){
  // This separate, local-only database never enters a study sync or export payload.
  // A character is identified by position in the word, including repeated glyphs.
  let session, penOnly=false, opening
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
  function open(i,full=false){
    const l=lesson(),pair=(full?l.full:l.pairs)?.[i]
    if(!pair)return
    const [word,meaning,kana]=pair,reading=kana||word
    const letters=[...word.normalize('NFC')]
    if(!letters.length)return
    session?.()
    const key=JSON.stringify(['lines',db.curriculum,day,word,reading])
    const latin=window.romaji?.(reading,word)||''
    const tool=(id,name,label)=>`<button type="button" data-wp="${id}">${icon(name,18)}${label}</button>`
    lightbox(`${icon('NotebookPen',22)} 整句練習簿`,`
      <div class="wp-book">
        <div class="wp-heading">
          <div><strong lang="ja">${htm(word)}</strong>
          <div class="wp-reading">${word===reading||hira(word)===hira(reading)?'':'<span lang="ja">'+htm(reading)+'</span> · '}${htm(latin)}</div>
          <div>${htm(meaning)}</div></div>
          <button type="button" data-wp="listen" aria-label="聽整個詞的發音">${icon('Volume2',24)}</button>
        </div>
        <div class="wp-nav"><b>前 7 遍漸淡，後 3 遍默寫</b>${tool('guide','EyeOff','隱藏範字')}</div>
        <div class="wp-paper"><div class="wp-gutter" aria-hidden="true"></div><div class="wp-sheet">
          <div class="wp-guides" lang="ja" aria-hidden="true"></div>
          <canvas aria-label="整詞連寫練習紙"></canvas>
        </div></div>
        <div class="wp-controls">${tool('undo','Undo2','復原')}${tool('clear','Eraser','清空此頁')}${tool('cover','EyeOff','進入默寫')}</div>
        <label class="wp-pen"><input type="checkbox">僅限觸控筆（防手掌誤觸）</label>
        <div class="wp-status" role="status">讀取本機筆跡中…</div>
        ${page==='write'?'<div class="center wp-next">'+tool('next','ArrowRight','寫好了，進入測驗')+'</div>':''}
      </div>`)
    const root=modal.querySelector('.wp-book'),field=q=>root.querySelector(q)
    const button=id=>field(`[data-wp="${id}"]`)
    const canvas=field('canvas'),ctx=canvas.getContext('2d'),guide=field('.wp-guides'),sheet=field('.wp-sheet')
    const status=field('.wp-status')
    let cells=[],copies=10,undoClear,stroke=null,pointer=null,handle,ready=false,revision=0
    let cols=1,rows=1,size=40,ratio=2,lastPoint=null
    const alive=()=>root.isConnected&&modal.open
    const report=(text,warn=false)=>{status.textContent=text;status.classList.toggle('wp-warn',warn)}
    const saved='沿左邊數字滑動捲頁。筆跡只存於此瀏覽器。'
    const temporary='無法存取本機筆跡，這次練習只會保留到網頁重新載入。'
    function save(){
      const value={copies,cells:cells.slice()},serial=++revision
      if(!handle){fallback.set(key,value);report(temporary,true);return}
      report('儲存筆跡中…')
      store(handle,key,value).then(()=>{
        if(serial===revision){fallback.delete(key);report(saved)}
      },()=>{
        if(serial===revision){fallback.set(key,value);report('筆跡尚未儲存。請檢查瀏覽器儲存空間。',true)}
      })
    }
    function refresh(){
      button('undo').disabled=!cells.length&&!undoClear
      button('clear').disabled=!cells.length

      root.classList.toggle('wp-waiting',!ready)
    }
    async function fetchInk(){
      try{
        const storage=await database(),data=await store(storage,key)
        if(data){
          if(!Number.isInteger(data.copies)||data.copies<1||data.copies>12||
            !Array.isArray(data.cells)||!data.cells.every(s=>Array.isArray(s)&&s.every(pt=>Array.isArray(pt)&&pt.length===4&&pt.every(Number.isFinite))))throw new Error('Invalid word draft')
          cells=data.cells;copies=10
        }
        handle=storage
        report(saved)
      }catch{report(temporary,true)}
      if(!alive())return
      if(fallback.has(key)){
        const draft=fallback.get(key)
        cells=draft.cells;copies=10
        // A failed read may mask a saved page. Do not overwrite it.
        handle=null
        report(temporary,true)
      }
      ready=true;refresh();layout()
    }
    // One continuous canvas. Each point belongs to a repetition and a fractional
    // character position, so strokes follow the text during tablet rotation.
    function layout(){
      if(!alive()||!sheet.clientWidth)return
      end()
      const width=sheet.clientWidth
      cols=Math.max(1,Math.round(width/40))
      rows=Math.ceil(letters.length/cols)
      size=width/cols
      const height=size*rows*copies
      guide.style.setProperty('--wp-cols',cols)
      guide.style.setProperty('--wp-size',`${size}px`)
      field('.wp-gutter').innerHTML=Array.from({length:copies},(_,i)=>`<b style="height:${rows*size}px">${i+1}</b>`).join('')
      guide.innerHTML=Array.from({length:copies},(_,i)=>`<div style="--guide-strength:${[.68,.56,.46,.36,.27,.19,.11,0,0,0][i]}">${letters.map(c=>`<span>${i<7?htm(c):''}</span>`).join('')}</div>`).join('')
      root.style.setProperty('--wp-curtain',`${7*rows*size}px`)
      ratio=Math.min(3,window.devicePixelRatio||1.5,3900/height)
      canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio)
      ctx.setTransform(ratio,0,0,ratio,0,0)
      ctx.strokeStyle=ctx.fillStyle='#35231d'
      ctx.lineCap=ctx.lineJoin='round'
      repaint()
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
    function repaint(){
      ctx.clearRect(0,0,canvas.width/ratio,canvas.height/ratio)
      for(const line of cells)line.forEach((pt,n)=>segment(line[n-1],pt))
    }
    function sample(e,r){
      const x=clamp((e.clientX-r.left)/r.width*cols,0,cols-.001)
      const y=clamp((e.clientY-r.top)/r.height*rows*copies,0,rows*copies-.001)
      if(y/rows>=7&&!root.classList.contains('wp-recall'))cover(true)
      if(y/rows<7&&root.classList.contains('wp-recall'))return
      const width=e.pointerType==='pen'?1+e.pressure*2:1.8
      const [sx,sy]=lastPoint||[x,y]
      const steps=Math.max(1,Math.ceil(Math.hypot(x-sx,y-sy)))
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
    function end(){
      if(pointer===null)return
      const id=pointer
      pointer=null
      if(stroke.length)cells.push(stroke)
      stroke=null;lastPoint=null;undoClear=null
      if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id)
      refresh();save()
    }
    canvas.oncontextmenu=e=>e.preventDefault()
    canvas.onpointerdown=e=>{
      if(!ready||pointer!==null||e.button!==0||penOnly&&e.pointerType!=='pen')return
      e.preventDefault()
      const bounds=canvas.getBoundingClientRect()
      const blind=(e.clientY-bounds.top)/bounds.height>=.7
      if(blind){if(!root.classList.contains('wp-recall'))cover(true)}
      else if(root.classList.contains('wp-recall'))return
      pointer=e.pointerId
      stroke=[]
      try{canvas.setPointerCapture(pointer)}catch{}
      sample(e,canvas.getBoundingClientRect())
    }
    canvas.onpointermove=e=>{
      if(pointer!==e.pointerId)return
      const r=canvas.getBoundingClientRect()
      const events=e.getCoalescedEvents?.()
      if(events?.length)for(const point of events)sample(point,r)
      sample(e,r)
    }
    canvas.onpointerup=e=>{
      if(pointer!==e.pointerId)return
      sample(e,canvas.getBoundingClientRect());end()
    }
    canvas.onlostpointercapture=canvas.onpointercancel=e=>{if(pointer===e.pointerId)end()}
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
    field('input').checked=penOnly
    field('input').onchange=e=>{end();penOnly=e.target.checked}
    button('undo').onclick=()=>{
      end()
      if(undoClear){cells=undoClear;undoClear=null}
      else cells.pop()
      refresh();repaint();save()
    }
    button('clear').onclick=()=>{
      end()
      undoClear=cells;cells=[]
      refresh();repaint();save()
    }
    if(button('next'))button('next').onclick=()=>{
      end()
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
    function close(){
      end()
      window.removeEventListener('pagehide',end)
      window.removeEventListener('blur',end)
      watcher.disconnect()
      resize.disconnect()
      session=null
    }
    const watcher=new MutationObserver(()=>{if(!alive())close()})
    watcher.observe(modal,{childList:true,attributes:true,attributeFilter:['open']})
    const resize=new ResizeObserver(()=>{if(Math.abs(sheet.clientWidth-size*cols)>.25)layout()})
    resize.observe(sheet)
    window.addEventListener('pagehide',end)
    window.addEventListener('blur',end)
    session=close
    layout();refresh();fetchInk()
  }
  return {open}
})()
