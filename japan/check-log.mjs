import {readFileSync} from 'node:fs'
const read=name=>readFileSync(new URL('./'+name,import.meta.url),'utf8')
const rows=JSON.parse(read('study-log.json'))
const ids=new Set(Array.from(read('official.js').matchAll(/code:'(\w+)',year:(\d+),num:(\d+)/g),m=>`n5:${m[2]}:${m[1]}:${m[3]}`))
for(const [,round,key] of read('papers.js').matchAll(/^\s*(\d{3}):'([1-4]{31})'/gm)){
 for(let n=8;n<=31;n++)if(+key[n-1]<=3)ids.add(`fg:${round}:${n}`)
}
const text=v=>typeof v==='string'&&v.trim().length>0
const list=v=>Array.isArray(v)&&v.length&&v.every(text)
let previous='9999-12-31'
if(!Array.isArray(rows)||!rows.length)throw Error('No entries')
for(const r of rows){
 const check=(v,s)=>{if(!v)throw Error(`${r.date} ${s}`)}
 check(/^\d{4}-\d\d-\d\d$/.test(r.date)&&new Date(r.date).toISOString().startsWith(r.date)&&r.date<previous,'Dates must be unique and newest first')
 previous=r.date
 check(/^([01]\d|2[0-3]):[0-5]\d$/.test(r.checkedAt),'Taipei time')
 check(text(r.title)&&text(r.summary)&&list(r.changes),'Missing summary or changes')
 const p=r.practice
 check(p&&Number.isInteger(p.minutes)&&p.minutes>0&&p.minutes<=90&&Number.isInteger(p.day)&&p.day>0&&p.day<=654&&list(p.steps),'Invalid practice')
 check(!p.official||ids.has(p.official),'Unknown reference')
 if(r.search){
  check(Array.isArray(r.search.checks)&&r.search.checks.length>0&&r.search.checks.every(s=>text(s.name)&&typeof s.ok==='boolean'&&Number.isInteger(s.count)&&s.count>=0),'Invalid search details')
  check(typeof r.search.complete==='boolean'&&(!r.search.run||/^\d+$/.test(r.search.run)),'Invalid search status')
  check(new Set(r.sources.map(s=>s.url)).size===r.sources.length,'Duplicate source')
 }
 check(Array.isArray(r.sources)&&r.sources.length>0,'Missing sources')
 for(const s of r.sources){
  check([s.type,s.name,s.published,s.note,s.url].every(text),'Incomplete source')
  const url=new URL(s.url)
  check(url.protocol==='https:'&&!url.username&&!url.password,'Invalid URL')
 }
}
console.log('Verified',rows.length,'study log entries. Latest',rows[0].date)
