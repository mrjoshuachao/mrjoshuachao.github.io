// The first lesson has seven distinct dialogues. Units 9 and 12 have 36 and
// 41 words, respectively. Keep seven days for those three longer units.
window.studyPlan=(()=>{
 const intro=[],longUnits=[1,9,12]
 for(let index=0;index<18;index++){
  const length=longUnits.includes(index+1)?7:6,first=intro.length+1
  for(let i=0;i<length;i++){
   // Listen to the new cards and repeat them in one pass on short units.
   const activities=length===7?[i]:i===0?[0,1]:[i+1]
   intro.push({index,first,length,position:i+1,step:activities[0],activities,study:true,sprint:false,part:0})
  }
 }
 const n5=intro.length+1,elementary=n5+74,second=elementary+126,travel=second+126
 const stages=[[1,'入門 A1'],[n5,'N5 衝刺'],[elementary,'初級 1'],[second,'初級 2'],[travel,'東川行前會話']]
 function placement(d){
  if(d<n5)return intro[d-1]
  const sprint=d<elementary,study=!sprint&&d<travel
  const j=d-(sprint?n5:study?elementary:travel),step=j%7
  const index=sprint?j%18:study?18+Math.floor(j/7):(7*j+Math.floor(j/54))%54
  return {sprint,study,index,step,activities:[step],part:Math.floor(j/(sprint?18:54)),
   first:d-step,length:7,position:step+1}
 }
 // Daily, three-day, weekly and fortnightly papers share questions. Budget
 // for the longest short paper, with a separate 90-minute month-end exam.
 function minutes(d){
  if(isKanaDay(d))return {read:12,write:10,fill:0,quiz:8,monthly:0,total:30}
  const count=Math.max(4,...exams.list(d).filter(p=>p.key!=='monthly').map(p=>p.count))
  const [read,write,quiz]=count>=10?[8,6,12]:count>=8?[9,6,11]:count>=6?[9,7,10]:[10,8,8]
  const fill=4,monthly=n5Mock.isMonth(d)?90:0
  return {read,write,fill,quiz,monthly,total:read+write+fill+quiz+monthly}
 }
 function handwriting(pairs,step){
  const chars=uniq(pairs.flatMap(p=>[...(/^[ァ-ヶー]+$/.test(p[0])?p[0]:p[2])]).filter(c=>KanaPad.supports(c)&&!/[っッゃゅょャュョー]/.test(c)))
  return cycle(chars,(step*2)%chars.length,5)
 }
 // Keep all seven original groups, including repeated practice. Hand out
 // group seven one card per day. Prefer lighter test days; avoid duplicate
 // cards in a single session. Try a different assignment if a slot is taken.
 function spread(groups,first){
  const days=groups.slice(0,6),review=groups[6]
  const slots=range(6).sort((a,b)=>minutes(first+a).quiz-minutes(first+b).quiz||b-a)
  function place(i,available){
   if(i===review.length)return true
   for(const slot of available){
    if(days[slot].includes(review[i]))continue
    days[slot].push(review[i])
    if(place(i+1,available.filter(n=>n!==slot)))return true
    days[slot].pop()
   }
   return false
  }
  if(!place(0,slots))review.forEach((x,i)=>days[slots[i]].push(x))
  return days
 }
 // This matches the seventh group in the previous seven-day course.
 function previousCard(full,offset){
  return cycle(full,6*Math.ceil(full.length/7),5)[offset]
 }
 const lessons=new Map()
 function compact(unit,full){
  if(!lessons.has(unit.index)){
   const source=range(7).map(i=>cycle(full,i*Math.ceil(full.length/7),Math.max(5,Math.ceil(full.length/7))))
   const letters=source.map(handwriting)
   const pairs=spread(source,unit.first),chars=spread(letters,unit.first)
   lessons.set(unit.index,pairs.map((words,i)=>({pairs:words,chars:chars[i]})))
  }
  return lessons.get(unit.index)[unit.position-1]
 }
 function progressLabel(l,d){
  if(l.sprint)return 'N5 練習 '+(d-n5+1)+' / '+(elementary-n5)
  return l.study?'第 '+l.no+' 課 · 第 '+l.position+' 天（共 '+l.length+' 天）':'行前會話'
 }
 // Report dates stay fixed. An old question still links to the unit
 // it came from, even if the course now reaches that unit earlier.
 function revisedDay(d){
  if(isKanaDay(d))return d
  if(d>126)return d-15
  const index=Math.floor((d-1)/7),offset=(d-1)%7
  const lesson=intro.find(l=>l.index===index)
  return lesson.first+offset-Number(lesson.length===6&&offset>0)
 }
 function origin(q){
  if(q.previousPlan!==true||isKanaDay(q.day)||q.day>1004)return lesson(q.day)
  const l=lesson(revisedDay(q.day))
  return q.day<=126?{...l,step:(q.day-1)%7}:l
 }
 // Preserve the original, local-only notebook keys for each word.
 function notebookDay(d,l,word){
  if(isKanaDay(d))return d
  if(d>=n5)return d+15
  const review=l.length===6&&l.pairs[5]?.[0]===word
  return 7*l.index+(review?7:l.position)
 }
 return {placement,minutes,compact,handwriting,progressLabel,stages,n5,elementary,travel,
  origin,notebookDay,revisedDay,previousCard}
})()
