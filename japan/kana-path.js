// The independent kana course has its own units and progress, outside the dated plan.
(() => {
  'use strict';
  const units=Array.from({length:15},(_,i)=>1051+i);
  let selected=null, previousDay=null;

  function topicName(d) {
    const n=kanaUnit(d), name=rows[n-1][2];
    return n===1?'あ行・'+name:n===11?'が行與ざ行濁音':name;
  }
  function progressLabel(d) {
    const count=steps(d);
    return count===3?'已完成':count>0?count+' / 3 項':status(d).trained?.length?'練習中':'';
  }
  function picker(d,l) {
    const n=kanaUnit(d);
    const choices=units.map(id=>{
      const progress=progressLabel(id);
      return `<option value="${id}"${d===id?' selected':''}>${n2(kanaUnit(id))}　${htm(topicName(id))}${progress?'　'+progress:''}</option>`;
    }).join('');
    const list=l.r.map(p=>p.h);
    const example=n===15?'平假名與片假名對照':n===14?[list[0],list[2]].join('・'):
      list.slice(0,n===13?3:5).join(' ')+(list.length>5?' …':'');
    const arrow=(iconName,word,shift,dis)=>`<button type="button" class="kp-step" data-kp-step="${shift}" aria-label="${word}組" title="${word}組"${dis?' disabled':''}>${icon(iconName,19)}</button>`;
    return `<div class="kp-picker">
      ${arrow('ChevronLeft','上一',-1,n===1)}
      <label class="kp-choice">
        <span class="kp-unit" aria-hidden="true"><span class="kp-index">${n2(n)}</span><b>${htm(topicName(d))}</b>${icon('ChevronDown',17)}</span>
        <span class="kp-sample" ${n===15?'':'lang="ja"'} aria-hidden="true">${htm(example)}</span>
        <select aria-label="選擇五十音學習主題" data-kp-choose>${choices}</select>
      </label>
      ${arrow('ChevronRight','下一',1,n===units.length)}
    </div>`;
  }
  function actions(d,l) {
    const p=status(d), score=p.quiz;
    const practiced=Array.isArray(p.trained)?l.chars.filter(c=>p.trained.includes(c)).length:0;
    const result=Number.isInteger(score?.right)&&Number.isInteger(score?.total)?score.right+' / '+score.total+' 題':'';
    const list=[
      ['read','lesson','Headphones','聽讀','12 分鐘'],
      ['write','write','PencilLine','手寫',practiced?`練了 ${practiced}/${l.chars.length} 字`:'10 分鐘'],
      ['quiz','quiz','PenLine','分組填空','5 題']
    ];
    const next=list.find(([key])=>!p[key])?.[0];
    return `<div class="kp-actions">${list.map(([key,route,ic,name,hint])=>{
      const complete=!!p[key], sub=complete?(key==='quiz'&&result?result:'已完成'):hint;
      const text=htm(topicName(d))+'，'+name+'，'+sub;
      return `<button type="button" data-kp-action="${route}" class="kp-action${key===next?' kp-next':''}${complete?' kp-finished':''}" aria-label="${text}" onclick="openKanaUnit(${d},'${route}')">
        <span>${icon(complete?'CircleCheck':ic,18)}${name}</span><small>${htm(sub)}</small>
      </button>`;
    }).join('')}</div>`;
  }
  function content(d) {
    const l=lesson(d), total=units.filter(id=>steps(id)===3).length;
    return `<div class="kp-head"><h2>${icon('BookOpen',21)}五十音學習專區</h2>
      <div class="kp-total"><span>完成 <b>${total}</b> / 15 組</span>
        <span class="kp-meter" aria-hidden="true">${units.map(id=>`<i class="kp-level-${steps(id)}"></i>`).join('')}</span>
      </div>
    </div>
    <div class="kp-body" data-kp-unit="${d}">${picker(d,l)}${actions(d,l)}</div>
    ${kanaTrip.banner(day)}
    <span class="kp-announce" role="status" aria-atomic="true">第 ${kanaUnit(d)} 組，${htm(topicName(d))}，完成 ${steps(d)} 項，共 3 項</span>`;
  }
  window.kanaPath=function kanaPath(d) {
    if(isKanaDay(d)) selected=+d;
    else if(day!==previousDay && isKanaDay(day)) selected=+day;
    else if(!isKanaDay(selected)) {
      selected=units.find(id=>steps(id)<3 && (steps(id)||status(id).trained?.length))
        ?? units.find(id=>steps(id)<3) ?? units[14];
    }
    previousDay=day;
    return `<section class="panel kp-path" aria-label="五十音學習專區">${content(selected)}</section>`;
  };

  function choose(el,id) {
    const root=el.closest('.kp-path');
    if(!root || !units.includes(id))return;
    selected=id;
    const step=el.dataset.kpStep, focus=step?'[data-kp-step="'+step+'"]':'[data-kp-choose]';
    root.innerHTML=content(id);
    markJapanese(root);
    deviceStudy.saveDraft();
    const matched=root.querySelector(focus);
    (matched?.disabled?root.querySelector('[data-kp-choose]'):matched)?.focus({preventScroll:true});
  }
  document.addEventListener('change',event=>{
    const select=event.target.closest?.('[data-kp-choose]');
    if(select)choose(select,+select.value);
  });
  document.addEventListener('click',event=>{
    const arrow=event.target.closest?.('[data-kp-step]');
    if(!arrow||arrow.disabled)return;
    choose(arrow,+arrow.closest('[data-kp-unit]').dataset.kpUnit+Number(arrow.dataset.kpStep));
  });
})();
