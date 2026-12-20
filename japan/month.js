// Study dates are local civil dates. The underlying plan still counts weeks from its own first day.
(() => {
  'use strict';
  const weekdays = [...'日一二三四五六'];
  const atDay = d => clamp(Math.round(+d || 1), 1, maxDay());
  const ordinal = s => +s.slice(0,4)*12 + (+s.slice(5,7)-1);
  const firstOf = m => Math.floor(m/12)+'-'+n2(m%12+1)+'-01';
  const dayOf = s => diff(s,db.start)+1;
  const nameOf = m => Math.floor(m/12)+' 年 '+(m%12+1)+' 月';
  const monthOf = d => ordinal(dateFor(d));
  const within = d => Number.isInteger(d) && d>=1 && d<=maxDay();

  function inMonth(d,m) {
    const length = diff(firstOf(m+1), firstOf(m));
    const number = Math.min(+dateFor(d).slice(-2),length);
    return atDay(dayOf(firstOf(m))+number-1);
  }
  function arrow(key,label,amount,disabled) {
    return '<button type="button" class="mc-nav" data-mc-shift="'+amount+'" aria-label="'+label+'" title="'+label+'"'+(disabled?' disabled':'')+'>'+icon(key,20)+'</button>';
  }
  function dateCell(s,d,selected,sameMonth) {
    const label = +s.slice(-2);
    if(!within(d)) return '<span class="mc-blank" aria-hidden="true">'+label+'</span>';
    const l = lesson(d), complete = done(d), partial = !complete && (steps(d)>0 || !!status(d).quiz || exams.list(d).some(exams.score));
    const current = s===today, active = d===selected;
    const description = s+' 星期'+dow(s)+'，第 '+d+' 天，'+l.short+'，每日小測驗'+(exams.dates(d)?'、'+exams.dates(d):'')+'，'+(complete?'已完成':'完成 '+steps(d)+' 項，共 '+taskCount(d)+' 項');
    const extra = exams.dates(d);
    const cls = [extra?"ex-mark":"",'mc-day',!sameMonth?'mc-adjacent':'',current?'mc-today':'',active?'mc-selected':'',complete?'mc-done':partial?'mc-started':''].filter(Boolean).join(' ');
    return `<button type="button" class="${cls}" data-mc-day="${d}" tabindex="${active?'0':'-1'}" aria-pressed="${active}" ${current?'aria-current="date"':''} title="${htm(description)}" aria-label="${htm(description)}">
      <span>${label}</span>${complete?icon('Check',13):partial?'<i></i>':''}
    </button>`;
  }
  function summary(d) {
    const date=dateFor(d), l=lesson(d), task=status(d), result=task.quiz;
    const title=l.kana?l.title:l.focus;
    const intro=l.kana?l.sub:l.sprint?l.action:l.study?l.goal:l.ip[2];
    const stage=l.study?l.stage+' 第 '+l.no+' 課':l.stage;
    const t=studyPlan.minutes(d);
    const score=Number.isInteger(result?.right)&&Number.isInteger(result?.total)?result.right+' / '+result.total:'';
    const sessions = [
      ['lesson','Headphones',task.read?'複習課程':'開始上課',t.read,task.read],
      ['write','PencilLine',task.write?'再練手寫':'手寫練習',t.write,task.write],
      ['fill','Kana','五十音五題',t.fill,task.kanaFill],
      ['quiz','ClipboardCheck',t.monthly?'本日測驗':exams.shortName(d),t.quiz,exams.complete(d)]
    ];
    return `<div class="mc-detail">
      <div class="mc-kicker"><span>DAY ${n2(d)}</span><b>第 ${weekOf(d)} 週</b>
        <button type="button" class="mc-home" data-mc-go="home">當日首頁 ${icon('ArrowUpRight',15)}</button>
      </div>
      <div class="mc-copy" aria-live="polite" aria-atomic="true">
        <div class="mc-date"><time datetime="${date}">${+date.slice(5,7)} 月 ${+date.slice(-2)} 日（${dow(date)}）</time><span>${htm(stage)}</span></div>
        <h3>${htm(title)}</h3><p>${htm(intro)}</p>
        <small>${l.study?'本課第 '+l.position+' 天（共 '+l.length+' 天）':studyPlan.progressLabel(l,d)}　·　${l.pairs.length} 組詞卡</small>
      </div>
      ${exams.summary(d)}
      <div class="mc-session-title"><span>已完成 ${steps(d)} / ${taskCount(d)} 項</span><span>${t.monthly?'含月考 90 分鐘，':''}約 ${t.total} 分鐘</span></div>
      <div class="mc-actions">${sessions.map(([to,ic,text,time,done])=>`<button type="button" data-mc-go="${to}" class="${done?'mc-achieved':''}" aria-label="${text}，${time} 分鐘${done?'，已完成':''}">
        ${icon(ic,18)}<strong>${text}</strong><small>${time} 分鐘</small>${icon(done?'CircleCheck':'ChevronRight',17)}
      </button>`).join('')}
      </div>
      ${score||task.kanaFill?`<small>${[score?'小考 '+score:'',task.kanaFill?'五十音 '+task.kanaFill.right+' / 5':''].filter(Boolean).join('　·　')}</small>`:''}
    </div>`;
  }
  function render(d) {
    const m=monthOf(d), first=firstOf(m), from=monthOf(1), to=monthOf(maxDay());
    const count=diff(firstOf(m+1),first), offset=asDate(first).getDay();
    const firstIndex=dayOf(first), dates=range(count).map(n=>firstIndex+n).filter(within);
    const finished=dates.filter(done).length;
    const target=dayNow(), nowLabel=today<db.start?'第一天':today>dateFor(maxDay())?'最後一天':'回本月';
    const legend=`<div class="mc-legend"><span><i class="mc-ring"></i>今天</span><span><i class="mc-mark"></i>進行中</span><span>${icon('Check',15)}已完成</span></div>`;
    return `<div class="mc-layout">
      <div class="mc-main">
        <div class="mc-toolbar">
          ${arrow('ChevronLeft','上一個月',-1,m<=from)}
          <label class="mc-month">
            <select aria-label="選擇年月" data-mc-month>${range(to-from+1).map(n=>`<option value="${from+n}"${from+n===m?' selected':''}>${nameOf(from+n)}</option>`).join('')}</select>
            ${icon('ChevronDown',17)}
          </label>
          ${arrow('ChevronRight','下一個月',1,m>=to)}
          <button type="button" class="mc-return" data-mc-now="${target}">${nowLabel}</button>
        </div>
        <div class="mc-days" role="group" aria-label="${nameOf(m)}，點日期選課">
          ${weekdays.map(s=>'<span class="mc-weekday" aria-hidden="true">'+s+'</span>').join('')}
          ${range(Math.ceil((count+offset)/7)*7).map(i=>dateCell(addDay(first,i-offset),firstIndex+i-offset,d,i>=offset&&i<count+offset)).join('')}
        </div>
        <div class="mc-foot">${legend}<span>完成 <b>${finished}</b> / ${dates.length} 天</span></div>
      </div>
      ${summary(d)}
    </div>`;
  }
  function initial(d) {
    if(d!=null) return atDay(d);
    return atDay(week===weekOf(day)?day:7*(week-1)+1);
  }
  window.monthView = function monthView(d) {
    const selected=initial(d);
    return `<section class="panel mc" data-mc="${selected}" aria-label="學習月曆">
      <div class="mc-heading"><h2>${icon('CalendarDays',22)}學習月曆</h2><span>點日期選課，◆ 表示另有測驗</span></div>
      ${render(selected)}
    </section>`;
  };
  window.openMonth = function openMonth(d=day) {
    const selected=atDay(d);
    lightbox('月曆選課',`<div class="mc mc-popup" data-mc="${selected}">${render(selected)}</div>`);
  };

  // A dialog is a preview until a destination is chosen. In the plan, changing a
  // date also updates the existing week list below the calendar.
  function pick(root,d,focus) {
    if(!within(d)) return;
    const isPopup=root.classList.contains('mc-popup');
    if(isPopup) {
      root.dataset.mc=String(d);
      root.innerHTML=render(d);
      markJapanese(root);
    } else {
      day=d;week=weekOf(d);script='h';
      goto('plan',true);
      window.rememberDay?.(day);
      root=document.querySelector('main .mc');
    }
    if(!root) return;
    const next=focus?root.querySelector(focus):null;
    const active=next&&!next.disabled?next:root.querySelector('.mc-selected');
    active?.focus({preventScroll:true});
  }
  function enter(d,dest) {
    if(within(d)&&dest==='fill') return kanaTrip.start(d);
    if(!within(d) || !['home','lesson','write','quiz'].includes(dest)) return;
    if(page==='quiz' && quiz) {
      if(!confirm('這份測驗還沒交卷。確定要離開並放棄這次作答嗎？')) return;
      quiz=null;
    }
    day=d;week=weekOf(d);script='h';
    if(dest==='quiz') exams.session(d);
    else goto(dest);
    window.rememberDay?.(day);
  }
  document.addEventListener('click',e=>{
    const button=e.target.closest?.('.mc button');
    if(!button) return;
    const root=button.closest('[data-mc]'), d=+root.dataset.mc, data=button.dataset;
    if(data.mcGo) return enter(d,data.mcGo);
    if(data.mcDay) return pick(root,+data.mcDay);
    if(data.mcNow) return pick(root,dayNow(),'[data-mc-now]');
    if(data.mcShift) return pick(root,inMonth(d,monthOf(d)+Number(data.mcShift)),'[data-mc-shift="'+data.mcShift+'"]');
  });
  document.addEventListener('change',e=>{
    if(!e.target.matches?.('[data-mc-month]')) return;
    const root=e.target.closest('[data-mc]'), n=+e.target.value;
    if(Number.isInteger(n) && n>=monthOf(1) && n<=monthOf(maxDay()))
      pick(root,inMonth(+root.dataset.mc,n),'[data-mc-month]');
  });
  document.addEventListener('keydown',e=>{
    const cell=e.target.closest?.('[data-mc-day]');
    if(!cell || e.altKey || e.ctrlKey || e.metaKey) return;
    const d=+cell.dataset.mcDay, m=monthOf(d);
    const moves={ArrowRight:d+1,ArrowLeft:d-1,ArrowUp:d-7,ArrowDown:d+7,
      Home:dayOf(firstOf(m)),End:dayOf(firstOf(m+1))-1,
      PageUp:inMonth(d,m-1),PageDown:inMonth(d,m+1)};
    if(!Object.hasOwn(moves,e.key)) return;
    e.preventDefault();
    pick(cell.closest('[data-mc]'),atDay(moves[e.key]));
  });
})();
