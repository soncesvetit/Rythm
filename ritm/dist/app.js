const $=s=>document.querySelector(s),modal=$('dialog'),esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const paths=[
'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
'M14 2L4 14h7l-1 8 10-12h-7l1-8Z',
'M21 12a9 9 0 1 1-9-9M17 12a5 5 0 1 1-5-5M12 12l9-9M16 8V4l4-3v3h3l-4 4z',
'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
'M4 5h16v16H4zM8 3v4M16 3v4M4 10h16M8 15l3 3 5-5',
'M3 3v6q3 5 6 0V3M6 3v18M19 21V3Q13 6 14 14h5',
'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12zM17 3v6M14 6h6',
'M2 10v4M5 6v12M8 8v8M8 12h8M16 8v8M19 6v12M22 10v4',
'M4 12l8-8a5.65 5.65 0 0 1 8 8l-8 8a5.65 5.65 0 0 1-8-8M8 8l8 8',
'M4 6h1M9 6h11M4 12h1M9 12h11M4 18h1M9 18h11',
'M12 5v14M5 12h14','M5 12l5 5 9-10','M15 6l-6 6 6 6','M9 6l6 6-6 6',
'M3 14L14 3l7 7-11 11H3zM11 6l7 7',
'M12 3C8 9 5 11 5 15a7 7 0 0 0 14 0c0-4-3-6-7-12z',
'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
'M21 4v6h-6M3 20v-6h6M3.5 9a9 9 0 0 1 17.3 1M20.5 15a9 9 0 0 1-17.3-1']
const icon=(i,w=21)=>`<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[i]}"/></svg>`
const btn=(s,a,c='',title='')=>`<button type="button" class="${c}" onclick="${a}" title="${title}">${s}</button>`
// Keep the ripple alive when a click redraws the button or opens a dialog.
document.addEventListener('click',event=>{
 const button=event.target.closest?.('button:enabled')
 if(!button||matchMedia('(prefers-reduced-motion: reduce)').matches||
    document.documentElement.dataset.aquaEffects==='reduced')return
 const rect=button.getBoundingClientRect()
 const x=event.detail?event.clientX:rect.left+rect.width/2
 const y=event.detail?event.clientY:rect.top+rect.height/2
 requestAnimationFrame(()=>{
  const wave=document.createElement('span')
  wave.className='tap-wave'
  wave.setAttribute('aria-hidden','true')
  wave.style.left=x+'px'
  wave.style.top=y+'px'
  wave.onanimationend=wave.onanimationcancel=()=>wave.remove()
  ;(modal.open?modal:document.body).append(wave)
 })
},true)
const key=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,0),String(d.getDate()).padStart(2,0)].join('-')
let date=new Date(),page=0,D
const fresh=()=>({days:{},later:[],goals:[],habits:[],med:[],night:[],water:2000,sleep:8,kcal:0,name:''})
const onlineAccounts=!!globalThis.serverAccounts
const guestStore=onlineAccounts?sessionStorage:localStorage
let data=JSON.parse(guestStore.getItem('ritm1')||'null')||fresh()
function day(){return data.days[key(date)]??={plan:[],food:[],sport:[],water:0,marks:{},note:''}}
if(!guestStore.ritm1){
 data.demo=true
 const rows=a=>a.map(([name,time,done])=>({name,time,done,id:Math.random()}))
 Object.assign(day(),{plan:rows([['Утренняя зарядка','07:30',1],['Завтрак','08:00',1],['Созвон с командой','10:00',1],['Работа над проектом','12:30'],['Тренировка','18:00'],['Прогулка','20:00']]),water:1250,food:[{name:'Овсянка с ягодами',time:'08:00',kcal:340},{name:'Рис с курицей',time:'13:00',kcal:520}],bed:'23:15',wake:'07:00',sport:[{name:'Приседания',sets:3,reps:12}]})
 data.habits=rows([['Зарядка'],['Чтение'],['Прогулка']]);data.night=rows([['Без телефона'],['Проветрить комнату']]);data.later=rows([['Разобрать фотографии'],['Купить блокнот']]);data.med=rows([['Витамины','09:00']])
 for(let x of [...data.habits.slice(0,2),data.med[0]])day().marks[x.id]=true
}
history.scrollRestoration='manual'
function dateMotion(){
 return !matchMedia('(prefers-reduced-motion: reduce)').matches&&document.documentElement.dataset.aquaEffects!=='reduced'
}
function centerDate(offset=0){
 const strip=$('.week')
 if(!strip)return
 const active=strip.querySelector('.active')
 const center=active.offsetLeft-(strip.clientWidth-active.offsetWidth)/2
 if(typeof offset==='number'&&offset&&dateMotion()){
  strip.scrollLeft=center-offset
  active.animate([{transform:'scale(1)'},{transform:'scale(1.065)'}],{duration:260,easing:'ease-out'})
  strip.scrollTo({left:center,behavior:'smooth'})
 }else strip.scrollLeft=center
}
window.addEventListener('pageshow',centerDate)
window.addEventListener('resize',centerDate)
let today=key(new Date()),lastScan=null,scanDay=''
function carryPlans(){
 const now=key(new Date())
 if(today!==now){
  if(key(date)===today)date=new Date()
  today=now
 }
 if(key(date)<now){lastScan=null;return}
 if(lastScan===data&&scanDay===now)return
 lastScan=data
 scanDay=now
 for(const past of Object.keys(data.days).sort()){
  if(past>=now||!/^\d{4}-\d\d-\d\d$/.test(past))continue
  const from=data.days[past]
  for(const item of from.plan){
   if(item.done||item.movedTo)continue
   const target=data.days[now]??={plan:[],food:[],sport:[],water:0,marks:{},note:''}
   target.topics??=[]
   const task={...item,due:item.due||past}
   const group=from.topics?.find(t=>t.id===item.topic)
   if(group){
    let dest=target.topics.find(t=>t.id===group.id||t.name===group.name)
    if(!dest)target.topics.push(dest={id:group.id,name:group.name})
    task.topic=dest.id
    dest.folded=false
   }
   target.plan.push(task)
   item.movedTo=now
  }
 }
 data.days[now]?.plan.sort((a,b)=>(a.time||'99').localeCompare(b.time||'99'))
}
function checkDay(){
 if(today!==key(new Date())&&!modal.open&&!document.querySelector('input:focus,textarea:focus'))draw()
}
setInterval(checkDay,30000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkDay()})
function lateBadge(x){
 if(x.done||!x.due)return ''
 const n=(Date.parse(today)-Date.parse(x.due))/86400000
 if(!Number.isInteger(n)||n<1)return ''
 const word=n%100>=11&&n%100<=14?'дней':n%10===1?'день':[2,3,4].includes(n%10)?'дня':'дней'
 const tip='Дело просрочено на '+n+' '+word+', обратите на него внимание'
 return '<button type="button" class="late level-'+Math.min(3,n)+'" aria-label="'+tip+'" onclick="this.focus()"><b aria-hidden="true">!</b><span role="tooltip">'+tip+'</span></button>'
}
function draw(dateOffset=0){
 carryPlans()
 D=day();D.topics??=[];if(key(date)>=key(new Date())||!D.limits)D.limits={water:data.water,sleep:data.sleep,kcal:data.kcal}
 syncGroups()
 persist()
 const avatar=data.avatar?'<img class="profile-photo" alt="" src="'+esc(data.avatar)+'">':''
 $('aside').innerHTML='<div class="logo"><svg width="36" height="36" viewBox="0 0 36 36">'+Array.from({length:12},(_,i)=>`<rect x="16" width="4" height="12" rx="2" fill="currentColor" transform="rotate(${i*30} 18 18)"/>`).join('')+'</svg>Ритм</div>'+['Главное','Мысль','Цели','Профиль'].map((s,i)=>btn((i===3&&avatar?avatar:icon(i))+s,'page='+i+';draw();window.scrollTo(0,0)', 'nav '+(page===i?'active':''))).join('')
 const face=avatar?'':icon(3,18)
 const identity=account?esc(data.name||account.id)+'<small>@'+esc(account.id)+'</small>':'Войти или создать аккаунт'
 $('aside').insertAdjacentHTML('beforeend',btn(face+'<span class="grow">'+identity+'</span>','page=3;draw()','identity'))
 let html='<header class="af-glass"><div class="grow"><h1>'+[greeting(),'Мысль','Цели','Профиль'][page]+'</h1>'+(page<2?btn(date.toLocaleDateString('ru',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).replace(/^./,x=>x.toUpperCase()),'calendar()','muted'):'')+'</div>'

 const profileShortcut=avatar?btn(avatar,'page=3;draw()','profile-shortcut','Открыть профиль'):''
 html+=(page===3?appearanceButtons():profileShortcut)+'</header>'
 if(page<2){
  html+='<div class="week" aria-label="Выбор даты">'
  for(let n=-45;n<=45;n++){
   const t=new Date(date);t.setDate(t.getDate()+n)
   const label=t.toLocaleDateString('ru',{day:'numeric',month:'long',year:'numeric'})
   const weekday=['Вс','Пн','Вт','Ср','Чт','Пт','Сб'][t.getDay()]
   const stamp=String(t.getDate()).padStart(2,'0')+'.'+String(t.getMonth()+1).padStart(2,'0')
   html+=btn(weekday+' <b>'+stamp+'</b>','shift('+n+',this)',n?'':'active',label)
  }
  html+='</div>'
 }else html+='<br>'
 $('main').innerHTML=html+[home,journal,goals,profile][page]()
 if(onlineAccounts&&account){
  $('main header .grow').insertAdjacentHTML('beforeend','<button type="button" id="sync-status" onclick="plannerSync.details()" aria-live="polite" title="Синхронизация"></button>')
  plannerSync.render()
 }
 showInstall()
 $('.nav.active').setAttribute('aria-current','page')
 document.querySelectorAll('.check').forEach(el=>{
  el.setAttribute('aria-pressed',el.classList.contains('done'))
  el.setAttribute('aria-label',el.parentElement.querySelector('.grow')?.textContent||'Отметить')
 })
 const strip=$('.week')
 if(strip){
  strip.querySelector('.active').setAttribute('aria-current','date')
  centerDate(dateOffset)
  let destination,frame
  strip.onwheel=e=>{
   if(!e.deltaY||e.deltaX||e.ctrlKey||e.shiftKey)return
   e.preventDefault()
   const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?strip.clientWidth:1)
   if(!dateMotion()){strip.scrollLeft+=delta;return}
   destination=Math.max(0,Math.min(strip.scrollWidth-strip.clientWidth,(frame?destination:strip.scrollLeft)+delta))
   if(frame)return
   function step(){
    if(!strip.isConnected)return
    const remaining=destination-strip.scrollLeft
    if(Math.abs(remaining)<3){strip.scrollLeft=destination;frame=null;return}
    strip.scrollLeft+=remaining*.22
    frame=requestAnimationFrame(step)
   }
   frame=requestAnimationFrame(step)
  }
  strip.onpointerdown=()=>{cancelAnimationFrame(frame);frame=null}
 }
}
function greeting(){
 const words=['Как дела?','Чем займёмся сегодня?','Ещё один шаг к твоей цели!','Что сегодня важнее всего?','С чего начнём?','Найди время для себя']
 return words[Math.floor(Date.now()/1800000)%words.length]
}
setInterval(()=>{if(page===0&&$('h1'))$('h1').textContent=greeting()},60000)
function shift(n,button){
 const strip=button.parentElement
 const offset=button.offsetLeft+button.offsetWidth/2-strip.scrollLeft-strip.clientWidth/2
 date.setDate(date.getDate()+n)
 draw(offset)
}
function resetDemo(){if(confirm('Очистить все записи, включая изменения в демо-режиме?')){data=fresh();draw()}}
const types={plan:['План на день',4,'var(--af-action)'],food:['Питание и вода',5,'var(--af-extra-text)'],sport:['Тренировка',7,'var(--af-action)'],later:['На потом',9,'var(--af-extra-text)'],med:['Лекарства и витамины',8,'var(--af-action)'],night:['Ритуалы перед сном',6,'var(--af-extra-text)'],habits:['Привычки',17,'var(--af-extra-text)'],goals:['Мои цели',2,'var(--af-action)']}
const list=k=>k==='later'?data.later:(data[k]||D[k]), repeat=k=>['night','habits','med'].includes(k),checked=(k,x)=>repeat(k)?D.marks[x.id]:x.done
function toggle(k,i){let x=list(k)[i];if(repeat(k))D.marks[x.id]=!D.marks[x.id];else x.done=!x.done;if(k==='goals')x.completed=x.done?key(new Date()):null;if(k==='habits')D.habitIds=data.habits.map(h=>h.id);draw()}
function deleteButton(k,i,x){
 const cross='<svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M4 4L12 12M12 4L4 12"/></svg>'
 return btn(cross,`removeEntry('${k}',${i})`,'delete-entry','Удалить «'+esc(x.name)+'»')
}
function removeEntry(k,i){
 const items=list(k),entry=items[i]
 const name='«'+entry.name+'»'
 let question='Удалить '+name+'?'
 if(repeat(k))question='Удалить '+name+' из ежедневного списка для всех дней?'
 if(k==='topics')question='Удалить тему '+name+'? Дела останутся в плане без темы.'
 if(!confirm(question))return
 if(k==='topics'){
  for(const task of D.plan)if(task.topic===entry.id)task.topic=''
 }
 items.splice(i,1)
 if(modal.open)modal.close()
 draw()
}
function rows(k,include=()=>true,empty){return '<div>'+ (list(k).map((x,i)=>{
 if(!include(x))return ""
 if(k==='plan'&&x.movedTo)return '<div class="row moved"><span class="grow">'+esc(x.name)+'</span><small>Перенесено на '+esc(x.movedTo.split('-').reverse().join('.'))+'</small></div>'
 let on=checked(k,x),a="'"+k+"',"+i
 return '<div class="row">'+(k==='food'?'':btn(on?icon(11,15):'','toggle('+a+')','check '+(on?'done':''),'Отметить'))+(k!=='later'&&x.time?'<span class="time">'+esc(x.time)+'</span>':'')+btn(esc(x.name),'edit('+a+')','grow','Изменить')+'<small>'+(k==='sport'?esc(x.sets)+' × '+esc(x.reps)+(x.weight!=null&&x.weight!==''?' · '+Number(x.weight).toLocaleString('ru')+' кг':''):x.kcal?esc(x.kcal)+' ккал':k==='later'?'':esc(x.until))+'</small>'+(k==='plan'?lateBadge(x):'')+deleteButton(k,i,x)+'</div>'
}).join('')||(empty??btn('+ Добавить запись',"edit('"+k+"')",'empty')))+'</div>'}
function card(title,i,color,action,body,extra='',id=''){return `<article class="af-glass" id="${id}"><h2><span class="icon" style="color:${color}">${icon(i)}</span><span class="grow">${title}</span>${extra}${action?btn(icon(10,18),action,'plus','Добавить · '+title):''}</h2>${body}</article>`}
const count=k=>list(k).filter(x=>checked(k,x)).length
const tile=(k,b='')=>card(...types[k],"edit('"+k+"')",b+rows(k),k==='plan'?'<small>'+count(k)+' из '+D.plan.length+'</small>':'')
function rings(){
 let svg='<svg class="rings" viewBox="0 0 200 200">',labels='',sum=0,active=0
 ;[['Дела',count('plan'),D.plan.length,'var(--af-action)'],['Привычки',count('habits'),data.habits.length,'var(--af-primary)'],['Вода',D.water,data.water,'var(--af-extra-text)']].forEach(([s,v,total,c],i)=>{
 const included=total>0&&(i!==2||v>0)
 let p=included?Math.min(1,v/total):0,r=88-i*20;sum+=p
 if(included)active++
 for(let j=0;j<2;j++)svg+=`<circle cx="100" cy="100" r="${r}" fill="none" stroke="${c}" stroke-opacity="${j?1:.16}" stroke-width="15" stroke-linecap="round" transform="rotate(-90 100 100)" pathLength="100" stroke-dasharray="${j?p*100:100} 101" visibility="${j&&!p?'hidden':'visible'}"/>`
 labels+='<div><span class="dot" style="background:'+c+'"></span>'+s+'<br><b style="margin-left:18px">'+(i===2?(v/1000).toLocaleString('ru'):v)+'</b><small> / '+(i===2?(total/1000).toLocaleString('ru')+' л':total)+'</small></div>'
 })
 return card('День в кольцах',16,'var(--af-action)','','<div class="flex" style="justify-content:space-around">'+svg+'<text x="100" y="107" font-size="21" font-weight="300" text-anchor="middle" fill="currentColor">'+Math.round(sum/(active||1)*100)+'%</text></svg><div class="legend">'+labels+'</div></div>','','rings')
}
function waterGlass(){
 const level=Math.max(0,Math.min(1,D.water/data.water))
 const y=56-46*level
 return `<svg class="water-glass" viewBox="0 0 54 64" aria-hidden="true">
  <defs>
   <clipPath id="cup"><path d="M7 9H47L42 52Q42 57 37 57H17Q12 57 12 52Z"/></clipPath>
   <linearGradient id="drink" x2="0" y2="1">
    <stop stop-color="var(--water-light)"/><stop offset="1" stop-color="var(--water-deep)"/>
   </linearGradient>
  </defs>
  <path d="M5 7H49L44 53Q43 60 37 60H17Q11 60 10 53Z" fill="var(--af-soft)" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
  <g clip-path="url(#cup)">
   <g transform="translate(0 ${y})" opacity="${level?1:0}">
    <path d="M4 0Q16 -5 27 0T50 0V55H4Z" fill="var(--water-deep)" opacity=".55"/>
    <path d="M4 0Q16 5 27 0T50 0V55H4Z" fill="url(#drink)"/>
    <circle cx="34" cy="10" r="2.4" fill="var(--af-highlight)" opacity=".8"/>
    <circle cx="29" cy="17" r="1.5" fill="var(--af-highlight)"/>
   </g>
   <path d="M13 15L16 47" stroke="var(--af-highlight)" stroke-width="3" stroke-linecap="round" opacity=".82"/>
  </g>
 </svg>`
}
function workout(){
 const add=D.sport.length?'+ Добавить упражнение':'+ Добавить тренировку'
 return card(...types.sport,'',rows('sport',()=>true,'')+
  '<div id="exercise">'+btn(add,'exercise()','box')+'</div>','','workout')
}
function exercise(i){
 const x=D.sport[i]||{}
 const fields=[['sets','Подходы'],['reps','Повторы'],['weight','Вес, кг']]
 const slot=$('#exercise')
 slot.innerHTML=`<form class="exercise">
  <label>Упражнение<input name="name" value="${esc(x.name)}" required pattern=".*\\S.*"></label>
  <div class="loads">${fields.map(([k,label])=>`<label>${label}<input name="${k}" type="number" value="${esc(x[k])}" ${k==='weight'?'min="0" step="any" placeholder="—"':'min="1" required'}></label>`).join('')}</div>
  <div class="flex"><button class="primary">Сохранить</button>${btn('Отмена','draw()','link')}${i===undefined?'':btn('Удалить',"removeEntry('sport',"+i+")",'link remove')}</div>
 </form>`
 const form=slot.querySelector('form')
 form.elements.namedItem('name').focus()
 form.onkeydown=e=>{if(e.key==='Escape')draw()}
 form.onsubmit=e=>{
  e.preventDefault()
  const values=Object.fromEntries(new FormData(form))
  for(const [k] of fields)if(values[k]!=='')values[k]=Number(values[k])
  if(i===undefined)D.sport.push({id:Math.random(),...values})
  else Object.assign(x,values)
  draw()
 }
}
function home(){
 let water='<div class="water flex">'+waterGlass()+'<div class="grow">'+btn(D.water+' / '+data.water+' мл','waterEdit()','water-value','Изменить количество воды')+'</div>'+btn('+ 250 мл','D.water+=250;draw()','box')+'</div>'+btn('Цели','targets()','link')+' · '+D.food.reduce((a,x)=>a+(+x.kcal||0),0)+(data.kcal?' / '+data.kcal:'')+' ккал'

 let sleep=card('Сон',6,'var(--af-extra-text)','sleepEdit()','<div id="sleepPanel">'+sleepPanel()+'</div>'+'<b>Перед сном</b> '+btn('+ Добавить',"edit('night')",'link')+rows('night'))
 return '<div class="grid"><div class="col">'+planCard()+tile('food',water)+workout()+matrix()+'</div><div class="col">'+rings()+tile('habits')+sleep+tile('med')+'</div></div>'
}

function goalsList(){return '<div class="grid">'+card('Ежедневные цели',2,'var(--af-action)','',data.water+' мл воды · '+data.sleep+' ч сна'+(data.kcal?' · '+data.kcal+' ккал':'')+'<p>'+btn('Изменить','targets()','link')+'</p>')+tile('goals')+tile('habits')+'</div>'}

function backup(){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));a.download='ritm-'+key(new Date())+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
async function restore(file){
 if(!file)return
 const original=data
 try{let x=JSON.parse(await file.text());if(original!==data)return
 if((x.avatar&&!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(x.avatar))||!x.days||!Number.isFinite(x.water)||!Number.isFinite(x.sleep)||!['habits','med','goals','later','night'].every(k=>Array.isArray(x[k]))||Object.values(x.days).some(d=>!d.marks||!Array.isArray(d.plan)||!Array.isArray(d.food)||!Array.isArray(d.sport)||d.bed&&typeof d.wake!=="string"||d.bed&&!/^\d\d:\d\d$/.test(d.bed))||/[<>]/.test(JSON.stringify(x,(k,v)=>['name','note','bio','city'].includes(k)?'':v)))throw Error()
 if(confirm('Заменить все записи данными из копии?')){data=x;draw()}
 }catch{alert('Не удалось прочитать копию Ритма')}}
function form(title,fields,obj,save,del){
 modal.innerHTML='<form><h2 id="dialog-title" class="grow"><span class="grow">'+title+'</span>'+btn('<svg width=22 height=22 viewBox="0 0 24 24" stroke=currentColor stroke-width=1.35 stroke-linecap=round><path d="M4 4L20 20M20 4L4 20"/></svg>','modal.close()','close','Закрыть')+'</h2>'+fields.map(([k,label,type='text',attr='required'])=>type==='select'?selectField(k,label,attr,obj[k]):`<label>${label}<input name="${k}" type="${type}" value="${esc(obj[k])}" ${attr}></label>`).join('')+'<div class="flex"><button class="primary">Сохранить</button>'+(del?'<button type="button" id="remove" class="link">Удалить</button>':'')+'</div></form>'
 modal.querySelector('form').onsubmit=e=>{e.preventDefault();let v=Object.fromEntries(new FormData(e.target));for(let [k,,t] of fields)if(t==='number'&&!(k==='weight'&&v[k]===''))v[k]=Number(v[k]);if(v.name!==undefined&&!v.name.trim())return alert('Введите название');save(v);modal.close();draw()}
 if(del)$('#remove').onclick=del
 modal.showModal()
}
function edit(k,i,group=""){
 if(k==='sport')return exercise(i)
 let a=list(k),x=a[i]||{id:Math.random()},f=[['name','Название']]
 if(k==='plan'){
  f.push(['time','Время (необязательно)','time',''],['topic','Тема','select',[['','Без темы'],...D.topics.map(t=>[t.id,t.name])]])
  if(i===undefined)x.topic=group
 }
 if(k==='later'){
  f.push(['cell','Сложность и срочность','select',cells.map((c,j)=>[String(j),c])])
  if(i===undefined)x.cell=group
 }
 if(['food','med'].includes(k))f.push(['time','Время','time'])
 if(k==='food')f.push(['kcal','Ккал, если известны','number','min=0'])
 if(k==='goals')f.push(['until','Срок','date',''])
 form(types[k][0]+(repeat(k)?' · каждый день':''),f,x,v=>{Object.assign(x,v);if(i===undefined)a.push(x);if(k==='plan'){const owner=D.topics.find(t=>t.id===x.topic)||D;delete owner.folded;if(key(date)<today)lastScan=null}if(k==='plan'||x.time)a.sort((l,r)=>(l.time||'99').localeCompare(r.time||'99'))},i===undefined?null:()=>removeEntry(k,i))
}
function targets(){form('Ежедневные цели',[['water','Вода, мл','number','min=1 required'],['sleep','Сон, ч','number','min=0.1 max=24 step=0.1 required'],['kcal','Ккал (0 — без цели)','number','min=0']],data,v=>Object.assign(data,v))}
function sleepEdit(){form('Сон',[['bed','Заснул','time'],['wake','Проснулся','time']],D,v=>Object.assign(D,v),duration(D)!=null?()=>{if(confirm('Удалить запись?')){delete D.bed;delete D.wake;delete D.duration;modal.close();draw()}}:null)}
function waterEdit(){form('Вода',[['water','Выпито за день, мл','number','min=0 required']],D,v=>Object.assign(D,v))}
function renameUser(){form('Профиль',[['name','Имя']],data,v=>Object.assign(data,v))}
function calendar(){form('Выбрать день',[['date','Дата','date']],{date:key(date)},v=>date=new Date(v.date+'T12:00'))}

function selectField(k,label,options,value){
 return '<label>'+label+'<select name="'+k+'">'+options.map(([id,name])=>'<option value="'+esc(id)+'" '+(value===id?'selected':'')+'>'+esc(name)+'</option>').join('')+'</select></label>'
}
function topic(i){
 const t=D.topics[i]||{id:crypto.randomUUID()}
 form(i===undefined?'Новая тема':'Изменить тему',[['name','Название темы']],t,v=>{
  t.name=v.name.trim()
  if(i===undefined)D.topics.push(t)
 },i===undefined?null:()=>removeEntry('topics',i))
}
function groupTasks(t){return D.plan.filter(x=>t?x.topic===t.id:!D.topics.some(g=>g.id===x.topic))}
function syncGroups(){
 for(const t of [...D.topics,null]){
  const owner=t||D,tasks=groupTasks(t)
  const complete=tasks.length>0&&tasks.every(x=>x.done||x.movedTo)
  if(complete&&!owner.wasComplete){owner.folded=true;owner.wasComplete=true}
  if(!complete&&owner.wasComplete){delete owner.wasComplete;delete owner.folded}
 }
}
function foldGroup(i){
 const owner=D.topics[i]||D
 owner.folded=!owner.folded
 draw()
}
function foldButton(i,owner){
 const title=owner.folded?'Развернуть раздел':'Свернуть раздел'
 return '<button class="fold" type="button" onclick="foldGroup('+i+')" aria-expanded="'+!owner.folded+'" aria-label="'+title+'" title="'+title+'">'+icon(13,17)+'</button>'
}
function planCard(){
 let body=''
 for(const [i,t] of D.topics.entries()){
  const matches=x=>x.topic===t.id,tasks=D.plan.filter(matches)
  const action="edit('plan',undefined,D.topics["+i+"].id)"
  const done=tasks.filter(x=>x.done).length
  body+='<div class="group'+(done&&done===tasks.length?' finished':'')+'">'+foldButton(i,t)+btn(esc(t.name)+' '+icon(14,14),'topic('+i+')','grow','Изменить тему')+'<small>'+(done&&done===tasks.length?'✓ ':'')+done+' / '+tasks.length+'</small>'+btn(icon(10,16),action,'plus','Добавить дело в тему')+deleteButton('topics',i,t)+'</div>'+(t.folded?'':rows('plan',matches,''))
 }
 const free=x=>!D.topics.some(t=>t.id===x.topic)
 if(!D.topics.length||D.plan.some(free)){
  if(D.topics.length)body+='<div class="group">'+foldButton(-1,D)+'Без темы</div>'
  if(!D.topics.length||!D.folded)body+=rows('plan',free,'')
 }
 body+='<div class="plan-actions">'+btn('+ Добавить тему','topic()','link')+btn('+ Добавить запись',"edit('plan')",'link')+'</div>'
 return card(...types.plan,'',body,'<small>'+count('plan')+' из '+D.plan.length+'</small>')
}
const cells=['Сложно · срочно','Просто · срочно','Сложно · не срочно','Просто · не срочно']
function matrix(){
 const boxes=cells.map((label,j)=>{
  const action="edit('later',undefined,'"+j+"')"
  return '<section><strong>'+label+'</strong>'+rows('later',x=>(x.cell||'3')===String(j),'')+btn('+ Дело',action,'link')+'</section>'
 })
 return card(...types.later,'','<div class="matrix">'+boxes.join('')+'</div>')
}
const root=document.documentElement
const palettes={
  "emerald": "Emerald",
  "aqua-crystal": "Aqua Crystal",
  "lagoon": "Lagoon",
  "glacier": "Glacier",
  "ocean-pearl": "Ocean Pearl",
  "tropical": "Tropical",
  "blue-aurora": "Blue Aurora",
  "deep-aqua": "Deep Aqua"
}
function preference(key){
 try{return localStorage.getItem(key)}catch{return null}
}
function remember(key,value){
 try{localStorage.setItem(key,value)}catch{/* Keep the current session usable. */}
}
const savedPalette=preference('ritm-palette')
let lightPalette=Object.hasOwn(palettes,savedPalette)&&savedPalette!=='deep-aqua'?savedPalette:'emerald'
root.dataset.theme=preference('ritm-theme')==='dark'?'dark':'light'
root.dataset.aquaTheme=root.dataset.theme==='dark'?'deep-aqua':lightPalette
root.dataset.aquaEffects=preference('ritm-effects')==='reduced'?'reduced':'normal'
function appearanceButtons(){
 return '<div class="appearance">'+btn('<i></i><span>'+palettes[root.dataset.aquaTheme]+'</span>','showPalettes()','palette box','Оформление')+themeButton()+'</div>'
}
function showPalettes(){
 modal.innerHTML='<h2 id="dialog-title"><span class="grow">Оформление</span>'+btn('×','modal.close()','close','Закрыть')+'</h2><div class="choices">'+
 Object.entries(palettes).map(([id,name])=>`<button type="button" data-palette="${id}" aria-pressed="${id===root.dataset.aquaTheme}"><i class="aqua-flow" data-aqua-theme="${id}"></i>${name}${icon(11,16)}</button>`).join('')+
 '</div><label class="effects"><input type="checkbox" '+(root.dataset.aquaEffects==='reduced'?'checked':'')+'> Уменьшить эффекты</label>'+btn('Готово','modal.close()','primary')
 modal.querySelectorAll('[data-palette]').forEach(b=>b.onclick=()=>choosePalette(b.dataset.palette))
 modal.querySelector('input').onchange=e=>{
  root.dataset.aquaEffects=e.target.checked?'reduced':'normal'
  remember('ritm-effects',root.dataset.aquaEffects)
 }
 modal.showModal()
}
function choosePalette(id){
 if(!Object.hasOwn(palettes,id))return
 if(id!=='deep-aqua'){
  lightPalette=id
  remember('ritm-palette',id)
 }
 root.dataset.aquaTheme=id
 root.dataset.theme=id==='deep-aqua'?'dark':'light'
 remember('ritm-theme',root.dataset.theme)
 $('.palette span').textContent=palettes[id]
 $('.theme').outerHTML=themeButton()
 modal.querySelectorAll('[data-palette]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.palette===id))
}
function themeButton(){
 const dark=root.dataset.theme==='dark'
 const label=dark?'Светлая тема':'Тёмная тема'
 const sun='<svg width="21" height="21" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/></svg>'
 return btn((dark?sun:icon(6)),'switchTheme()','theme box',label)
}
function switchTheme(){
 choosePalette(root.dataset.theme==='dark'?lightPalette:'deep-aqua')
 $('.theme').focus({preventScroll:true})
}
const mins=t=>Number(t.slice(0,2))*60+Number(t.slice(3))
function duration(d){
 return d.bed?(mins(d.wake)-mins(d.bed)+1440)%1440:d.duration
}
function sleepPanel(){
 const m=duration(D)
 return btn(sleepTime(m),'sleepEdit()','hero')+' <small> / '+data.sleep+' ч</small><p class="muted">'+(D.bed?esc(D.bed)+' — '+esc(D.wake):'')+'</p>'+quality(m)
}
function changeSleep(m){
 if(D.bed){
  const t=(mins(D.bed)+m)%1440
  D.wake=String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')
 }else D.duration=m
 const panel=$('#sleepPanel')
 panel.querySelector('.hero').textContent=sleepTime(m)
 panel.querySelector('.muted').textContent=D.bed?D.bed+' — '+D.wake:''
 const badge=panel.querySelector('.rating')
 badge.textContent=sleepLabel(m)
 badge.classList.toggle('good',m>=420&&m<=480)
 panel.querySelector('.needle').setAttribute('transform',`rotate(${sleepAngle(m)} 150 140)`)
 const slider=panel.querySelector('input')
 slider.value=m
 slider.setAttribute('aria-valuetext',sleepTime(m)+' · '+sleepLabel(m))
 if(!panel.querySelector('.dial').dataset.pointer)persist()
}
const sleepTime=m=>m==null?'Указать время':Math.floor(m/60)+' ч '+m%60+' мин'
const sleepLabel=m=>m==null?'Нет данных':m<=240?'Критически мало':m<420?'Маловато':m<=480?'Оптимально':m<600?'Больше оптимума':'Слишком много'
// A wider central band makes the 7–8 h range easy to adjust by touch.
const stops=[0,240,420,480,600,1439],angles=[-90,-60,-18,18,52,90]
function interpolate(v,from,to){
 const i=from.findIndex((n,j)=>j>0&&n>=v)
 if(i<0)return to.at(-1)
 return to[i-1]+(v-from[i-1])/(from[i]-from[i-1])*(to[i]-to[i-1])
}
const sleepAngle=m=>interpolate(m,stops,angles)
function adjustDial(event){
 const svg=event.currentTarget
 if(event.type==='pointerdown'){
  if(!event.isPrimary||event.button!==0)return
  svg.setPointerCapture(event.pointerId)
  svg.dataset.pointer=event.pointerId
  $('#sleepPanel input').focus({preventScroll:true})
 }
 if(svg.dataset.pointer!==String(event.pointerId))return
 if(['pointerup','pointercancel','lostpointercapture'].includes(event.type)){
  delete svg.dataset.pointer
  persist()
  return
 }
 const p=new DOMPoint(event.clientX,event.clientY).matrixTransform(svg.getScreenCTM().inverse())
 if(Math.hypot(p.x-150,140-p.y)<12)return
 const angle=Math.atan2(p.x-150,Math.max(0,140-p.y))*180/Math.PI
 changeSleep(Math.round(interpolate(angle,angles,stops)))
}
function quality(m){
 const point=(a,r)=>[150+r*Math.sin(a*Math.PI/180),140-r*Math.cos(a*Math.PI/180)]
 const arcs=angles.slice(1).map((a,i)=>
  `<path d="M${point(angles[i]+1,106)} A106 106 0 0 1 ${point(a-1,106)}"/>`).join('')
 const labels=angles.map((a,i)=>{
  const [x,y]=point(a,130)
  return `<text x="${x}" y="${y+5}">${['0','4','7','8','10','24'][i]}</text>`
 }).join('')
 return `<div class="quality">
  <div class="flex"><b class="grow">Длительность</b><span class="rating ${m>=420&&m<=480?'good':''}">${sleepLabel(m)}</span></div>
  <div class="dial-control">
   <input type="range" aria-label="Длительность сна в минутах" min="0" max="1439" value="${m??480}" aria-valuetext="${sleepTime(m)} · ${sleepLabel(m)}" oninput="changeSleep(+this.value)">
   <svg class="dial" viewBox="0 0 300 158" aria-hidden="true" onpointerdown="adjustDial(event)" onpointermove="adjustDial(event)" onpointerup="adjustDial(event)" onpointercancel="adjustDial(event)" onlostpointercapture="adjustDial(event)">
    <g class="bands">${arcs}</g>${labels}
    <g class="needle" transform="rotate(${sleepAngle(m??480)} 150 140)">
     <path d="M144 140L149 34Q150 30 151 34L156 140Z"/>
     <circle cx="150" cy="140" r="10"/><circle cx="150" cy="140" r="4" fill="var(--af-solid)"/>
    </g>
   </svg>
  </div>
  <output><b>7–8 ч</b> · ${D.bed?'Меняет время подъёма':'Без времени подъёма'}</output>
 </div>`
}
const moods=[
 ['Ужасный день','Всё валится из рук'],
 ['Трудный день','Сил мало'],
 ['Обычный день','Всё ровно'],
 ['Хороший день','Много радости'],
 ['Прекрасный день','Всё отлично']
]
function moodText(){
 return D.mood==null?'Как проходит твой день?':(D.mood+1)+' из 5 · '+moods[D.mood].join('. ')+'.'
}
function setMood(n){
 D.mood=n-1
 $('#description').textContent=moodText()
 $('#mood').value=n
 $('#mood').setAttribute('aria-valuetext',moodText())
 document.querySelectorAll('.ticks button').forEach((el,i)=>el.setAttribute('aria-pressed',i===D.mood))
 persist()
 $('#moodStats').innerHTML=chart(true)
}
function journal(){
 return `<div class="stack"><article class="af-glass"><h2>Как настроение?</h2><p id="description">${moodText()}</p>
 <input id="mood" type="range" aria-label="Настроение" aria-valuetext="${moodText()}" min="1" max="5" value="${(D.mood??2)+1}" oninput="setMood(+this.value)" onclick="setMood(+this.value)">
 <div class="ticks">${moods.map(([title,hint],i)=>`
  <button type="button" onclick="setMood(${i+1})" aria-pressed="${D.mood===i}" aria-label="${i+1} · ${title}. ${hint}">
   <span>${i+1}</span><span class="mood-title">${title}</span><span>${hint}</span>
  </button>`).join('')}</div>
 <label>Мысли за день<textarea oninput="D.note=this.value;persist()">${esc(D.note)}</textarea></label>
 <small>Записи сохраняются автоматически</small></article><article class="af-glass" id="moodStats">${chart(true)}</article></div>`
}
let yearView=false,period=new Date(),moodPeriod=new Date(),metric='water'
const metrics={water:'Вода',sleep:'Сон',plan:'План на день',habits:'Привычки',kcal:'Калории',goals:'Личные цели'}
function score(d,k){
 const limits=d.limits||data
 switch(k){
 case 'water':return d.water?d.water/limits.water:null
 case 'sleep':return duration(d)!=null?duration(d)/(limits.sleep*60):null
 case 'plan':return d.plan.length?d.plan.filter(t=>t.done).length/d.plan.length:null
 case 'habits':{
 const ids=d.habitIds||data.habits.map(h=>h.id)
 return ids.length&&ids.some(id=>id in d.marks)?ids.filter(id=>d.marks[id]).length/ids.length:null
 }
 case 'kcal':return d.food.length&&limits.kcal?d.food.reduce((a,x)=>a+(Number(x.kcal)||0),0)/limits.kcal:null
 }
}
function movePeriod(mood,n){
 const d=mood?moodPeriod:period
 d.setDate(1);d.setMonth(d.getMonth()+n*(yearView&&!mood?12:1))
 draw()
}
function chart(mood){
 const d=mood?moodPeriod:period,y=d.getFullYear(),m=d.getMonth(),annual=!mood&&yearView
 const count=annual?12:new Date(y,m+1,0).getDate(),buckets=Array.from({length:count},()=>[])
 const personal=!mood&&metric==='goals'
 const records=personal?data.goals.filter(g=>g.done&&g.completed).map(g=>[g.completed,1]):Object.entries(data.days)
 for(const [stamp,day] of records){
  const t=new Date(stamp+'T12:00')
  if(t.getFullYear()!==y||(!annual&&t.getMonth()!==m))continue
  const value=personal?1:mood?(day.mood==null?null:day.mood+1):score(day,metric)
  if(Number.isFinite(value))buckets[annual?t.getMonth():t.getDate()-1].push(Math.min(mood?5:1,value))
 }
 const avg=a=>a.reduce((s,x)=>s+x,0)/a.length
 const values=buckets.map(a=>!a.length?null:personal?a.length:avg(a))
 const max=personal?Math.max(1,...values):mood?5:1,all=buckets.flat()
 const fmt=v=>personal?String(v):mood?Number(v.toFixed(1)).toLocaleString('ru'):Math.round(v*100)+'%'
 const caption=annual?y:d.toLocaleDateString('ru',{month:'long',year:'numeric'})
 const bars=values.map((v,i)=>{
  const label=annual?new Date(y,i,1).toLocaleDateString('ru',{month:'short'}).slice(0,3):i+1
  const tip=label+' · '+(v==null?'Нет записи':fmt(v))
  return `<button class="column" title="${tip}" onclick="this.closest('.plot').nextElementSibling.textContent=this.title"><i style="height:${v==null?0:Math.max(2,100*v/max)}%"></i><small>${annual||i%5===0?label:''}</small></button>`
 }).join('')
 return `<h2>${mood?'Настроение по дням':'Выполнение целей'}</h2>
 ${mood?'':'<div class="controls"><select aria-label="Показатель" onchange="metric=this.value;draw()">'+Object.entries(metrics).map(([k,v])=>'<option value="'+k+'" '+(metric===k?'selected':'')+'>'+v+'</option>').join('')+'</select>'+btn('Месяц','yearView=false;draw()',yearView?'box':'primary')+btn('Год','yearView=true;draw()',yearView?'primary':'box')+'</div>'}
 <div class="controls">${btn(icon(12),'movePeriod('+mood+',-1)','box','Назад')}<b>${caption}</b>${btn(icon(13),'movePeriod('+mood+',1)','box','Вперёд')}</div>
 <p>${all.length?(personal?'Завершено целей · '+all.length:'Среднее · '+fmt(avg(all))+(mood?' из 5':'')+' за '+all.length+' дн.'):'Пока нет записей за период'}</p>
 <div class="plot">${bars}</div><small>${personal?'По дате выполнения':mood?'Показаны только дни с оценкой':'Среднее за дни с записями, до 100% за день'}</small>`
}
function goals(){return '<div class="stack"><article class="af-glass">'+chart(false)+'</article>'+goalsList()+'</div>'}

let account=null,queue=Promise.resolve(),pending=0,failed=false
const encoder=new TextEncoder()
function dbAction(action,id,value,storeName='ritm-accounts'){
 return new Promise((resolve,reject)=>{
  const open=indexedDB.open(storeName,1)
  open.onupgradeneeded=()=>open.result.createObjectStore('users')
  open.onerror=()=>reject(open.error)
  open.onsuccess=()=>{
   const db=open.result,tx=db.transaction('users',action==='get'?'readonly':'readwrite')
   const store=tx.objectStore('users')
   const request=action==='keys'?store.getAllKeys():action==='get'||action==='clearDraft'?store.get(id):action==='delete'?store.delete(id):store[action](value,id)
   if(action==='clearDraft')request.onsuccess=()=>{
    if(request.result?.generation===value)store.delete(id)
   }
   tx.oncomplete=()=>{db.close();resolve(request.result)}
   tx.onabort=()=>{db.close();reject(tx.error)}
  }
 })
}
async function derive(password,salt){
 const material=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveKey'])
 return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
const hex=bytes=>Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('')
const bytesOf=s=>Uint8Array.from(s.match(/../g),x=>parseInt(x,16))
async function request(route,body,token){
 const response=await fetch('/api/'+route,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:token}:{})},body:JSON.stringify(body),signal:AbortSignal.timeout(20000)})
 if(!response.ok)throw Object.assign(new Error(),{status:response.status})
 return response.json()
}
async function write(user,json,action='put',password){
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},user.secret,encoder.encode(json))
 if(onlineAccounts){
  const parts=[],bytes=new Uint8Array(cipher)
  for(let i=0;i<bytes.length;i+=16384)parts.push(String.fromCharCode(...bytes.subarray(i,i+16384)))
  const payload={salt:hex(user.salt),iv:hex(iv),cipher:btoa(parts.join(''))}
  Object.assign(user,action==='add'
   ?await request('register',{id:user.id,password,payload,remember:user.remember})
   :await request('save',{id:user.id,revision:user.revision,payload},user.token))
  user.saved=json
  return
 }
 await dbAction(action,user.id,{salt:user.salt,iv,cipher})
}
let sequence=0
function persist(){
 const json=JSON.stringify(data)
 if(!account){
  try{guestStore.ritm1=json}catch{alert('Не удалось сохранить данные гостя. Скачайте копию.')}
  return
 }
 const user=account
 if(onlineAccounts)return plannerSync.changed(user,json)
 pending++
 const current=++sequence
 queue=queue.then(async()=>{
  if(current!==sequence)return
  await write(user,json)
  failed=false
 }).catch(()=>{
  if(!failed)alert('Ошибка записи. Скачайте копию в профиле перед перезагрузкой.')
  failed=true
  }).finally(()=>{
   pending--
   const status=document.getElementById('save-status')
   if(status)status.textContent=saveStatus()
  })
}
function saveStatus(){
 if(onlineAccounts&&account)return plannerSync.status(account)
 return failed?'Изменения не сохранены':pending?'Сохранение…':'Сохранено'
}
window.addEventListener('beforeunload',e=>{if(pending||failed||account?.writing||(account?.storageError&&account.current!==account.saved)){e.preventDefault();e.returnValue=true}})
function profile(){
 const picture=data.avatar?'<img class="avatar" src="'+esc(data.avatar)+'" alt="Фото профиля">':'<div class="avatar">'+icon(3,40)+'</div>'
 return `<div class="grid"><article class="af-glass"><h2>Личные данные</h2><div class="flex">${picture}<div class="grow"><b>${esc(data.name||'Гость')}</b><br><label class="link" style="cursor:pointer">Загрузить фото<input hidden type="file" accept="image/*" onchange="photo(this.files[0])"></label>${data.avatar?btn('Убрать','delete data.avatar;draw()','link'):''}</div></div>
 <form onsubmit="event.preventDefault();Object.assign(data,Object.fromEntries(new FormData(this)));draw()">
 <label>Имя<input required name="name" maxlength="60" value="${esc(data.name)}"></label>
 <label>Дата рождения<input type="date" name="birthday" max="${key(new Date())}" value="${esc(data.birthday)}"></label>
 <label>Город<input name="city" value="${esc(data.city)}"></label>
 <label>О себе<textarea name="bio" maxlength="500">${esc(data.bio)}</textarea></label><button class="primary">Сохранить</button></form>
 ${data.demo?`<div class="demo"><b>Демо-данные</b><p class="muted">При сбросе удалятся и ваши изменения в демо-режиме.</p>${btn('Начать с нуля','resetDemo()','link')}</div>`:''}
 </article>
 <div class="col"><article class="af-glass"><h2>Учётная запись</h2>
 ${account?'<small id="save-status" role="status">'+saveStatus()+'</small>':''}
 ${account?'<p>Вход выполнен · '+esc(account.id)+'</p><br>'+btn('Выйти','logout()','box'):'<p>Гостевой режим. Записи доступны только в этой сессии.</p><br>'+btn('Войти','auth(false)','primary')+' '+btn('Создать аккаунт','auth(true)','box')}
 <p class="muted">${onlineAccounts?'Записи аккаунта сохраняются на сервере. Гостевые записи хранятся до закрытия вкладки.':'Локальный режим. Аккаунты хранятся только в этом браузере.'} ${account?.remember?'Вход сохранён на этом устройстве на срок до 30 дней.':''}</p></article>
 ${onlineAccounts&&!matchMedia('(display-mode: standalone)').matches&&!navigator.standalone?'<article class="af-glass"><h2>Установить Ритм</h2><p class="muted">На iPhone откройте сайт в Safari, нажмите «Поделиться» и выберите «На экран Домой». В Chrome или Edge откройте меню установки приложения. Для повторного открытия без сети включите «Запомнить меня» при входе на личном устройстве.</p><div id="install"></div></article>':''}
 <article class="af-glass"><h2>Резервная копия</h2>${onlineAccounts&&!account&&localStorage.ritm1?btn('Открыть старые записи гостя','importOldGuest()','link'):''}<p class="muted">Файл содержит записи и фото без пароля.</p><br>${btn('Скачать копию','backup()','primary')}<label>Загрузить копию<input type="file" accept=".json" onchange="restore(this.files[0])"></label></article></div></div>`
}
async function photo(file){
 if(!file)return
 const owner=data
 try{
  const img=await createImageBitmap(file),size=Math.min(img.width,img.height)
  const canvas=document.createElement('canvas');canvas.width=canvas.height=200
  canvas.getContext('2d').drawImage(img,(img.width-size)/2,(img.height-size)/2,size,size,0,0,200,200)
  img.close()
  if(data===owner){data.avatar=canvas.toDataURL('image/jpeg',.85);draw()}
 }catch{alert('Не удалось открыть фото')}
}
function auth(create){
 if(onlineAccounts)document.body.classList.add('auth-screen')
 const title=create?'Создать аккаунт':'Войти'
 form(title,[['login','Логин','text','required maxlength=60 autocomplete=username'],['password','Пароль (минимум 8 символов)','password','required minlength=8 autocomplete='+(create?'new-password':'current-password')]],{},()=>{})
 const f=modal.querySelector('form'),button=f.querySelector('.primary')
 button.textContent=title
 if(onlineAccounts)button.parentElement.insertAdjacentHTML('beforebegin','<label><input type="checkbox" name="remember" style="width:auto"> Запомнить меня на 30 дней</label><small>Только на личном устройстве</small>')
 if(create)button.parentElement.insertAdjacentHTML('beforebegin',(!welcoming?'<label><input type="checkbox" name="move" style="width:auto"> Перенести записи гостя в аккаунт и очистить гостевой профиль</label>':'')+'<p class="muted">Восстановить забытый пароль нельзя.</p>')
 f.onsubmit=async e=>{
  e.preventDefault()
  const values=new FormData(f),id=values.get('login').trim().toLowerCase()
  if(!id)return
  button.disabled=true
  try{
   const password=values.get('password')
   const remember=onlineAccounts&&values.has('remember')
   const session=onlineAccounts&&!create?await request('login',{id,password,remember}):null
   const record=onlineAccounts?(session?{
    salt:bytesOf(session.payload.salt),iv:bytesOf(session.payload.iv),
    cipher:Uint8Array.from(atob(session.payload.cipher),c=>c.charCodeAt(0))
   }:null):await dbAction('get',id)
   if(create&&record)return alert('Логин уже занят')
   if(!create&&!record)return alert('Проверьте логин и пароль')
   const salt=record?.salt||crypto.getRandomValues(new Uint8Array(16))
   const secret=await derive(password,salt),user={id,salt,secret,remember,token:session?.token,revision:session?.revision,expires:session?.expires}
   if(!modal.open||!f.isConnected)return
   let next
   if(create){
    next=values.has('move')?structuredClone(data):fresh()
    delete next.demo
    next.name||=id
    await write(user,JSON.stringify(next),'add',password)
   }else{
    const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:record.iv},secret,record.cipher)
    user.saved=new TextDecoder().decode(plain)
    next=JSON.parse(user.saved)
   }
   if(!modal.open||!f.isConnected)return
   if(onlineAccounts)next=await plannerSync.prepare(user)
   if(create&&values.has('move'))guestStore.ritm1=JSON.stringify(fresh())
   if(onlineAccounts)try{
    if(remember)await device('put',{id,secret,salt,expires:user.expires})
    else await device('delete')
   }catch{if(remember)alert('Браузер не сохранил вход. После перезапуска войдите снова.')}
   account=user;data=next;welcoming=false;document.body.classList.remove('auth-screen');modal.close();modal.innerHTML='';date=new Date();draw()
  }catch(error){alert(error.status===409?'Логин уже занят':error.status===429?'Много попыток. Повторите через минуту.':error.status===401||(!onlineAccounts&&!create)?'Проверьте логин и пароль':create?'Не удалось создать аккаунт':'Не удалось войти. Проверьте соединение.')}
  finally{button.disabled=false}
 }
}
async function logout(){
 while(pending)await queue
 if(failed&&!confirm('Есть несохранённые изменения. Выйти и потерять их?'))return
 failed=false
 const owner=account
 if(onlineAccounts){
  if(!await plannerSync.flush(owner))return
  if(owner.remember)try{
   const stored=await device('get')
   if(stored?.id===owner.id)await device('delete')
  }catch{
   owner.closing=false
   return alert('Не удалось удалить сохранённый вход на устройстве. Повторите выход.')
  }
  if(navigator.onLine)await request('logout',{id:owner.id},owner.token).catch(()=>{})
 }
 account=null;data=JSON.parse(guestStore.ritm1||'null')||fresh();date=new Date();page=0;modal.innerHTML='';draw()
 if(onlineAccounts){
  sessionStorage.removeItem('ritmGuest')
  welcome()
 }
}
let welcoming=false
function welcome(){
 welcoming=true
 document.body.classList.add('auth-screen')
 window.scrollTo(0,0)
 modal.classList.add('welcome')
 modal.innerHTML=`<div class="intro">
  <div class="auth-brand"><img src="/icon-192.png" width="38" height="38" alt="">Ритм</div>
  <h2 id="dialog-title">${greeting()}</h2>
  <p>Планы, привычки и цели<br>в одном месте</p>
  <button class="primary" onclick="enterAccount(false)">Войти</button>
  <button class="box" onclick="enterAccount(true)">Создать аккаунт</button>
  <button class="link guest" onclick="enterGuest()" aria-describedby="guest-note">Войти как гость</button>
  <small id="guest-note" role="tooltip">В гостевом режиме данные не синхронизируются между устройствами и сохраняются только в рамках сессии этой вкладки.</small>
 </div>`
 modal.showModal()
}
function enterAccount(create){
 modal.classList.remove('welcome')
 auth(create)
}
function enterGuest(){
 sessionStorage.ritmGuest='yes'
 document.body.classList.remove('auth-screen')
 welcoming=false
 modal.classList.remove('welcome')
 modal.close()
 modal.innerHTML=''
}
modal.addEventListener('cancel',e=>{if(modal.classList.contains('welcome'))e.preventDefault()})
modal.addEventListener('close',()=>{if(welcoming&&!modal.open)welcome();else if(!modal.open)document.body.classList.remove('auth-screen')})
function importOldGuest(){
 if(!confirm('Заменить текущие гостевые записи старой копией из этого браузера?'))return
 data=JSON.parse(localStorage.ritm1)
 draw()
}
function device(action,value){return dbAction(action,'current',value,'rythm-device')}
async function startPlanner(){
 if(onlineAccounts){
  if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(console.warn)
  try{
   const saved=await device('get')
   if(saved){
    const [user,next]=await plannerSync.resume(saved)
    if(!guestStore.ritm1)guestStore.ritm1=JSON.stringify(data)
    data=next
    account=user
   }
  }catch(e){
   if(e.status===401)await device('delete').catch(()=>{})
   else console.warn('Не удалось восстановить вход',e.name)
  }
 }
 draw()
 if(onlineAccounts&&!account&&!sessionStorage.ritmGuest)welcome()
}
let installation
function showInstall(){
 const slot=document.getElementById('install')
 if(!slot||!installation)return
 const button=document.createElement('button')
 button.className='primary'
 button.textContent='Установить'
 button.onclick=()=>{installation.prompt();installation=null;button.remove()}
 slot.replaceChildren(button)
}
window.addEventListener('beforeinstallprompt',e=>{
 installation=e
 showInstall()
})
startPlanner()
