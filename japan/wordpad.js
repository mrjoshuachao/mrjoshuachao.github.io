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
      const req=!value?words.get(key):(value.cells.length||value.current)?words.put(value,key):words.delete(key)
      tx.oncomplete=()=>resolve(req.result)
      tx.onabort=()=>reject(tx.error)
    })
  }
  const reads=new Map(),positions=new Map()
  const required=c=>!/[、。！？・\s]/u.test(c)
  const tip='每遍輪換空格，第十遍完全默寫'
  // Take consecutive groups from one shuffled cycle of character positions.
  // This minimizes overlap between neighbors. Rows 2–9 use each position
  // exactly four times, even when several short rows need the same count.
  function examples(letters,order){
    const n=order.length
    let cursor=0
    return Array.from({length:10},(_,i)=>{
      if(!i)return letters
      if(i===9||n<=1&&i>=5)return letters.map(()=>'')
      const count=n>1?clamp(Math.round(n*i/9),1,n-1):0
      const hidden=new Set()
      for(let j=0;j<count;j++)hidden.add(order[cursor++%n])
      return letters.map((c,j)=>hidden.has(j)?'':c)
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
    const key=JSON.stringify(['lines',db.curriculum,studyPlan.notebookDay(day,l,word),word,reading])
    const indexes=letters.flatMap((c,i)=>required(c)?[i]:[])
    let order=mix(indexes),clues=examples(letters,order)
    const copies=clues.length
    const latin=window.romaji?.(reading,word)||''
    const tool=(id,name,label)=>`<button type="button" data-wp="${id}">${name?icon(name,18):''}${label}</button>`
    lightbox(`${icon('NotebookPen',22)} 整句練習簿`,`
      <div class="wp-book">
        <div class="wp-heading">
          <div><div class="wp-answer"><strong lang="ja">${htm(word)}</strong>
          <div class="wp-reading">${word===reading||hira(word)===hira(reading)?'':'<span lang="ja">'+htm(reading)+'</span> · '}${htm(latin)}</div>
          <b class="wp-count" aria-live="polite"></b></div>
          <div class="wp-meaning">${htm(meaning)}</div></div>
          <button type="button" data-wp="listen" aria-label="聽整個詞的發音">${icon('Volume2',24)}</button>
        </div>
        <div class="wp-nav"><b class="wp-tip">${tip}</b><label class="wp-pen"><input type="checkbox" ${db.penOnly?'checked':''}>僅限手寫筆<span>防手掌誤觸</span></label></div>
        <div class="wp-controls">
          ${tool('undo','Undo2','復原')}${tool('clear','Eraser','清空此頁')}
          ${tool('size','',large?'還原格子':'加大格子')}${tool('guide','EyeOff','隱藏範字')}${tool('advance','ChevronDown','下一遍')}
        </div>
        <div class="wp-paper"><div class="wp-gutter" aria-hidden="true"></div><div class="wp-sheet">
          <div class="wp-guides" lang="ja" aria-hidden="true"></div>
          <canvas aria-label="整詞連寫練習紙"></canvas>
        </div></div>
        <div class="wp-status" role="status">可以開始寫字，正在讀取舊筆跡…</div>
        ${page==='write'?'<div class="center wp-next">'+tool('next','ArrowRight','寫好了，'+afterWriteLabel())+'</div>':''}
      </div>`)
    const root=modal.querySelector('.wp-book'),field=q=>root.querySelector(q)
    const button=id=>field(`[data-wp="${id}"]`)
    const canvas=field('canvas'),ctx=canvas.getContext('2d',{desynchronized:true}),guide=field('.wp-guides'),sheet=field('.wp-sheet')
    const status=field('.wp-status')
    let cells=[],undoClear,stroke=null,handle,ready=false,revision=0
    let current=positions.get(key)??0,review=false,previous=null
    let cols=1,rows=1,size=64,ratio=2,lastPoint=null
    let closed=false,dirty=false,timer
    const alive=()=>!closed&&root.isConnected&&modal.open
    const report=(text,warn=false)=>{status.textContent=text;status.classList.toggle('wp-warn',warn)}
    const saved='沿左側數字欄滑動捲頁。筆跡只存於此瀏覽器。'
    const temporary='無法存取本機筆跡，這次練習只會保留到網頁重新載入。'
    function flush(){
      clearTimeout(timer)
      if(!dirty||!ready)return
      const value={copies,current,order,cells:cells.slice()},serial=revision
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
      const hasInk=cells.at(-1)?.[0]?.[0]===current||cells.some(line=>line[0]?.[0]===current)
      button('undo').disabled=review||(!hasInk&&!undoClear)
      button('advance').disabled=!ready||(!review&&!hasInk)
      button('clear').disabled=!ready||(!cells.length&&!current)
      root.classList.toggle('wp-waiting',!ready)
    }
    async function fetchInk(){
      // If the notebook was quickly reopened, first let its previous instance
      // finish restoring and saving. The canvas stays writable during this read.
      await reads.get(key)
      let old=[],resume,savedOrder
      try{
        const storage=await database(),data=await store(storage,key)
        if(data){
          if(!Number.isInteger(data.copies)||data.copies<1||data.copies>12||
            !Array.isArray(data.cells)||!data.cells.every(s=>Array.isArray(s)&&s.every(pt=>Array.isArray(pt)&&pt.length===4&&pt.every(Number.isFinite))))throw new Error('Invalid word draft')
          old=data.cells
          resume=data.current
          savedOrder=data.order
        }
        handle=storage
        report(saved)
      }catch{report(temporary,true)}
      if(fallback.has(key)){
        old=fallback.get(key).cells
        resume=fallback.get(key).current
        savedOrder=fallback.get(key).order
        handle=null
        report(temporary,true)
      }
      // Restore the same blanks on a saved page. Older drafts have no order.
      if(Array.isArray(savedOrder)&&savedOrder.length===indexes.length&&
        new Set(savedOrder).size===indexes.length&&savedOrder.every(i=>indexes.includes(i))){
        setOrder(savedOrder)
      }
      ready=true
      // Legacy notebooks only stored strokes. Resume at the last written
      // attempt, unless the learner has already begun writing on this open.
      if(!revision&&!stroke){
        if(!Number.isInteger(resume))resume=old.reduce((n,line)=>Math.max(n,line[0]?.[0]||0),0)
        if(Number.isInteger(resume))current=clamp(resume,0,copies-1)
      }
      if(old.length)cells=old.concat(cells)
      if(!alive())return flush()
      // Never resize or clear a live stroke to restore older work.
      showAttempt()
      if(old.length)paint(old)
      refresh()
      if(!stroke){
        if(current&&!revision)centerLine()
        schedule()
      }
    }
    function setOrder(next){
      order=next
      clues=examples(letters,order)
      for(const [i,row] of Array.from(guide.children).entries()){
        for(const [j,cell] of Array.from(row.children).entries())cell.textContent=clues[i][j]
      }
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
      showAttempt()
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
      // Do not even replay earlier attempts into the live canvas when
      // rotating, restoring a notebook or undoing a stroke.
      for(const line of lines)line.forEach((pt,n)=>{
        if(!review&&pt[0]!==current)return
        const prev=line[n-1]
        segment(prev?.[0]===pt[0]?prev:null,pt)
      })
    }
    function repaint(){
      ctx.clearRect(0,0,cols*size,rows*copies*size)
      paint(cells)
    }
    function sample(e,r,kind){
      const x=clamp((e.clientX-r.left)/r.width*cols,0,cols-.001)
      // A long Pencil stroke can cross a rule. Only a fresh pen-down
      // may advance the attempt, never a move or a coalesced sample.
      const y=clamp((e.clientY-r.top)/r.height*rows*copies,current*rows,(current+1)*rows-.001)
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
        const row=clamp(Math.floor((e.clientY-r.top)/r.height*copies),0,copies-1)
        if(review||row<current)return false
        previous=null
        if(row!==current){
          // Only the active attempt has ink. Clear its rows and rounded
          // stroke caps before drawing the new point, even on a wrapped word.
          const height=rows*size
          ctx.clearRect(0,current*height-4,cols*size,height+8)
          previous=current
          current=row
          showAttempt()
        }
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
          if(previous!==null){current=previous;showAttempt()}
          refresh();repaint();schedule()
        }
        stroke=null;lastPoint=null;previous=null
      }
    })
    button('size').onclick=e=>{
      large=!large
      try{localStorage.setItem(sizeKey,large?'large':'standard')}catch{}
      e.currentTarget.textContent=large?'還原格子':'加大格子'
      layout()
      centerLine()
    }
    button('listen').onclick=e=>speak(readVoice(pair),e.currentTarget)
    function centerLine(){
      guide.children[review?0:current]?.scrollIntoView({block:'center',behavior:'instant'})
    }
    function showAttempt(){
      const recall=!review&&!clues[current].some(Boolean),hidden=guide.classList.contains('wp-hide')
      positions.set(key,current)
      root.dataset.copy=String(current+1)
      root.classList.toggle('wp-review',review)
      root.classList.toggle('wp-recall',recall)
      root.classList.toggle('wp-masked',!review&&(current>0||hidden))
      const count=field('.wp-count')
      const text='第 '+(current+1)+' 遍 ／ '+copies+(recall?'　默寫':'')
      if(count.textContent!==text)count.textContent=text
      const nums=field('.wp-gutter').children
      for(let i=0;i<copies;i++){
        const row=guide.children[i]
        row.classList.toggle('wp-past',!review&&i<current)
        row.classList.toggle('wp-future',!review&&i>current)
        nums[i].classList.toggle('wp-active',!review&&i===current)
        nums[i].classList.toggle('wp-done',!review&&i<current)
      }
      field('.wp-tip').textContent=review?'對照筆跡與範字，這時不能書寫。':tip
      const advance=button('advance')
      const action=review?'return':current===copies-1?'review':'advance'
      if(advance.dataset.action!==action){
        advance.dataset.action=action
        advance.innerHTML=review?icon('PenLine',18)+'回到練習':action==='review'?icon('Eye',18)+'完成對照':icon('ChevronDown',18)+'下一遍'
      }
      button('guide').disabled=recall||review
      button('listen').disabled=recall
      if(recall)halt()
    }
    function completed(copy){
      const coverage=Array.from({length:copies},()=>new Set())
      for(const line of cells)for(const [n,pos] of line)coverage[n]?.add(Math.floor(pos))
      const full=row=>letters.every((c,i)=>!required(c)||row.has(i))
      return copy===undefined?coverage.some(full):full(coverage[copy])
    }
    button('advance').onclick=()=>{
      input.commit()
      if(current<copies-1){
        current++
        undoClear=null
        save()
      }else{
        if(!review&&!completed(current)){
          msg('請先寫完第十遍，每個字都要寫在對應的格子裡。')
          return
        }
        review=!review
      }
      showAttempt();repaint();refresh();centerLine()
    }
    button('guide').onclick=e=>{
      const hidden=guide.classList.toggle('wp-hide')
      e.currentTarget.innerHTML=hidden?icon('Eye',18)+'顯示範字':icon('EyeOff',18)+'隱藏範字'
      showAttempt()
    }
    field('input').onchange=e=>{input.cancel();setPenOnly(e.target.checked)}
    button('undo').onclick=()=>{
      input.commit()
      if(undoClear){
        cells=undoClear.cells;current=undoClear.current;setOrder(undoClear.order);undoClear=null
        showAttempt();centerLine()
      }else{
        // An empty line must never undo a stroke on a covered line.
        const i=cells.findLastIndex(line=>line[0]?.[0]===current)
        if(i<0)return
        cells.splice(i,1)
      }
      refresh();repaint();save()
    }
    button('clear').onclick=()=>{
      input.commit()
      undoClear={cells,current,order};cells=[];current=0;review=false
      setOrder(mix(indexes))
      showAttempt();refresh();repaint();save();centerLine()
    }
    if(button('next'))button('next').onclick=()=>{
      input.commit()
      if(!completed()){
        msg('請先寫完一整遍，每個字都要在對應的格子留下筆跡。')
        return
      }
      closeBox()
      const wasDone=done(day)
      mark(day,'write')
      if(!wasDone&&done(day))return goto('home')
      afterWrite()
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
