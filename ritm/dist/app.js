const $=s=>document.querySelector(s),modal=$('dialog'),esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const paths=[
'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
'M5 3h14v18H5Q2 21 2 18V6Q2 3 5 3M6 3v18M10 8h5M10 12h4',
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
'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0']
const icon=(i,w=21)=>`<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[i]}"/></svg>`
const btn=(s,a,c='',title='')=>`<button type="button" class="${c}" onclick="${a}" title="${title}">${s}</button>`
const key=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,0),String(d.getDate()).padStart(2,0)].join('-')
let date=new Date(),page=0,D
const fresh=()=>({days:{},later:[],goals:[],habits:[],med:[],night:[],water:2000,sleep:8,kcal:0,name:''})
let data=JSON.parse(localStorage.getItem('ritm1')||'null')||fresh()
function day(){return data.days[key(date)]??={plan:[],food:[],sport:[],water:0,marks:{},note:''}}
if(!localStorage.ritm1){
 data.demo=true
 const rows=a=>a.map(([name,time,done])=>({name,time,done,id:Math.random()}))
 Object.assign(day(),{plan:rows([['Утренняя зарядка','07:30',1],['Завтрак','08:00',1],['Созвон с командой','10:00',1],['Работа над проектом','12:30'],['Тренировка','18:00'],['Прогулка','20:00']]),water:1250,food:[{name:'Овсянка с ягодами',time:'08:00',kcal:340},{name:'Рис с курицей',time:'13:00',kcal:520}],bed:'23:15',wake:'07:00',sport:[{name:'Приседания',sets:3,reps:12}]})
 data.habits=rows([['Зарядка'],['Чтение'],['Прогулка']]);data.night=rows([['Без телефона'],['Проветрить комнату']]);data.later=rows([['Разобрать фотографии'],['Купить блокнот']]);data.med=rows([['Витамины','09:00']])
 for(let x of [...data.habits.slice(0,2),data.med[0]])day().marks[x.id]=true
}
history.scrollRestoration='manual'
function centerDate(){
 const strip=$('.week')
 if(!strip)return
 const active=strip.querySelector('.active')
 strip.scrollLeft=active.offsetLeft-(strip.clientWidth-active.offsetWidth)/2
}
window.addEventListener('pageshow',centerDate)
window.addEventListener('resize',centerDate)
function draw(){
 D=day();D.topics??=[];if(key(date)>=key(new Date())||!D.limits)D.limits={water:data.water,sleep:data.sleep,kcal:data.kcal}
 persist()
 $('aside').innerHTML='<div class="logo"><svg width="36" height="36" viewBox="0 0 36 36">'+Array.from({length:12},(_,i)=>`<rect x="16" width="4" height="12" rx="2" fill="#b9ffed" transform="rotate(${i*30} 18 18)"/>`).join('')+'</svg>Ритм</div>'+['Главное','Мысль','Цели','Профиль'].map((s,i)=>btn(icon(i)+s,'page='+i+';draw()', 'nav '+(page===i?'active':''))).join('')+(data.demo?'<div class="demo"><small>Демо-данные</small> '+btn('Начать с нуля','resetDemo()','link')+'</div>':'')
 const face=data.avatar?'<img alt="" src="'+esc(data.avatar)+'">':icon(3,18)
 $('aside').insertAdjacentHTML('beforeend',btn(face+'<span class="grow">'+esc(account?data.name||account.id:'Гость')+'<small>'+esc(account?'@'+account.id:'Войти или создать аккаунт')+'</small></span>','page=3;draw()','identity'))
 let html='<header><div class="grow"><h1>'+[greeting(),'Мысль','Цели','Профиль'][page]+'</h1>'+(page<2?btn(date.toLocaleDateString('ru',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).replace(/^./,x=>x.toUpperCase()),'calendar()','muted'):'')+'</div>'

 html+=themeButton()+'</header>'
 if(page<2){
  html+='<div class="week" aria-label="Выбор даты">'
  for(let n=-45;n<=45;n++){
   const t=new Date(date);t.setDate(t.getDate()+n)
   const label=t.toLocaleDateString('ru',{day:'numeric',month:'long',year:'numeric'})
   html+=btn(t.toLocaleDateString('ru',{weekday:'short'})+' <b>'+t.getDate()+'</b>','shift('+n+')',n?'':'active',label)
  }
  html+='</div>'
 }else html+='<br>'
 $('main').innerHTML=html+[home,journal,goals,profile][page]()
 const strip=$('.week')
 if(strip){
  centerDate()
  strip.onwheel=e=>{
   if(e.deltaY&&!e.ctrlKey&&!e.shiftKey){e.preventDefault();strip.scrollLeft+=e.deltaY}
  }
 }
}
function greeting(){
 const words=['Чем займёмся сегодня?','Ещё один шаг к твоей цели!','Что сегодня важнее всего?','С чего начнём?','Найди время для себя']
 return words[Math.floor(Date.now()/1800000)%words.length]
}
setInterval(()=>{if(page===0)$('h1').textContent=greeting()},60000)
function shift(n){date.setDate(date.getDate()+n);draw()}
function resetDemo(){if(confirm('Очистить все записи, включая изменения в демо-режиме?')){data=fresh();draw()}}
const types={plan:['План на день',4,'#005647'],food:['Питание и вода',5,'#007958'],sport:['Тренировка',7,'#005647'],later:['На потом',9,'#007958'],med:['Лекарства и витамины',8,'#005647'],night:['Ритуалы перед сном',6,'#007958'],habits:['Привычки',11,'#007958'],goals:['Мои цели',2,'#005647']}
const list=k=>data[k]||D[k], repeat=k=>['night','habits','med'].includes(k),checked=(k,x)=>repeat(k)?D.marks[x.id]:x.done
function toggle(k,i){let x=list(k)[i];if(repeat(k))D.marks[x.id]=!D.marks[x.id];else x.done=!x.done;if(k==='goals')x.completed=x.done?key(new Date()):null;if(k==='habits')D.habitIds=data.habits.map(h=>h.id);draw()}
function rows(k,include=()=>true,empty){return '<div>'+ (list(k).map((x,i)=>{
 if(!include(x))return ""
 let on=checked(k,x),a="'"+k+"',"+i
 return '<div class="row">'+(k==='food'?'':btn(on?icon(11,15):'','toggle('+a+')','check '+(on?'done':''),'Отметить'))+(x.time?'<span class="time">'+esc(x.time)+'</span>':'')+btn(esc(x.name),'edit('+a+')','grow','Изменить')+'<small>'+(k==='sport'?esc(x.sets)+' × '+esc(x.reps)+(x.weight!=null&&x.weight!==''?' · '+Number(x.weight).toLocaleString('ru')+' кг':''):x.kcal?esc(x.kcal)+' ккал':esc(x.until))+'</small></div>'
}).join('')||(empty??btn('+ Добавить запись',"edit('"+k+"')",'empty')))+'</div>'}
function card(title,i,color,action,body,extra='',id=''){return `<article id="${id}"><h2><span class="icon" style="color:${color};background:${color}19">${icon(i)}</span><span class="grow">${title}</span>${extra}${action?btn(icon(10,18),action,'plus','Добавить · '+title):''}</h2>${body}</article>`}
const count=k=>list(k).filter(x=>checked(k,x)).length
const tile=(k,b='')=>card(...types[k],"edit('"+k+"')",b+rows(k),k==='plan'?'<small>'+count(k)+' из '+D.plan.length+'</small>':'')
function rings(){
 let svg='<svg class="rings" viewBox="0 0 200 200">',labels='',sum=0
 ;[['Дела',count('plan'),D.plan.length,'#003f35'],['Привычки',count('habits'),data.habits.length,'#00956c'],['Вода',D.water,data.water,'#202825']].forEach(([s,v,total,c],i)=>{
 let p=Math.min(1,v/(total||1)),r=88-i*20;sum+=p
 for(let j=0;j<2;j++)svg+=`<circle cx="100" cy="100" r="${r}" fill="none" stroke="${c}" stroke-opacity="${j?1:.16}" stroke-width="15" stroke-linecap="round" transform="rotate(-90 100 100)" pathLength="100" stroke-dasharray="${j?p*100:100} 101" visibility="${j&&!p?'hidden':'visible'}"/>`
 labels+='<div><span class="dot" style="background:'+c+'"></span>'+s+'<br><b style="margin-left:18px">'+(i===2?(v/1000).toLocaleString('ru'):v)+'</b><small> / '+(i===2?(total/1000).toLocaleString('ru')+' л':total)+'</small></div>'
 })
 return card('День в кольцах',16,'#005647','','<div class="flex" style="justify-content:space-around">'+svg+'<text x="100" y="110" font-size="29" font-weight="700" text-anchor="middle" fill="#202825">'+Math.round(sum/3*100)+'%</text></svg><div class="legend">'+labels+'</div></div>','','rings')
}
function home(){
 let water='<div class="water flex">'+icon(15)+'<div class="grow">'+btn(D.water+' / '+data.water+' мл','waterEdit()')+'<div class="bar"><div style="width:'+Math.min(100,D.water/data.water*100)+'%"></div></div></div>'+btn('+ 250 мл','D.water+=250;draw()','box')+'</div>'+btn('Цели','targets()','link')+' · '+D.food.reduce((a,x)=>a+(+x.kcal||0),0)+(data.kcal?' / '+data.kcal:'')+' ккал'

 let sleep=card('Сон',6,'#007958','sleepEdit()','<div id="sleepPanel">'+sleepPanel()+'</div>'+'<b>Перед сном</b> '+btn('+ Добавить',"edit('night')",'link')+rows('night'))
 return '<div class="grid"><div class="col">'+planCard()+tile('food',water)+tile('sport')+matrix()+'</div><div class="col">'+rings()+tile('habits')+sleep+tile('med')+'</div></div>'
}

function goalsList(){return '<div class="grid">'+card('Ежедневные цели',2,'#005647','',data.water+' мл воды · '+data.sleep+' ч сна'+(data.kcal?' · '+data.kcal+' ккал':'')+'<p>'+btn('Изменить','targets()','link')+'</p>')+tile('goals')+tile('habits')+'</div>'}

function backup(){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));a.download='ritm-'+key(new Date())+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
async function restore(file){
 if(!file)return
 const original=data
 try{let x=JSON.parse(await file.text());if(original!==data)return
 if((x.avatar&&!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(x.avatar))||!x.days||!Number.isFinite(x.water)||!Number.isFinite(x.sleep)||!['habits','med','goals','later','night'].every(k=>Array.isArray(x[k]))||Object.values(x.days).some(d=>!d.marks||!Array.isArray(d.plan)||!Array.isArray(d.food)||!Array.isArray(d.sport)||d.bed&&typeof d.wake!=="string"||d.bed&&!/^\d\d:\d\d$/.test(d.bed))||/[<>]/.test(JSON.stringify(x,(k,v)=>['name','note','bio','city'].includes(k)?'':v)))throw Error()
 if(confirm('Заменить все записи данными из копии?')){data=x;draw()}
 }catch{alert('Не удалось прочитать копию Ритма')}}
function form(title,fields,obj,save,del){
 modal.innerHTML='<form><h2 class="grow"><span class="grow">'+title+'</span>'+btn('<svg width=22 height=22 viewBox="0 0 24 24" stroke=currentColor stroke-width=1.35 stroke-linecap=round><path d="M4 4L20 20M20 4L4 20"/></svg>','modal.close()','close','Закрыть')+'</h2>'+fields.map(([k,label,type='text',attr='required'])=>type==='select'?selectField(k,label,attr,obj[k]):`<label>${label}<input name="${k}" type="${type}" value="${esc(obj[k])}" ${attr}></label>`).join('')+'<div class="flex"><button class="primary">Сохранить</button>'+(del?'<button type="button" id="remove" class="link">Удалить</button>':'')+'</div></form>'
 modal.querySelector('form').onsubmit=e=>{e.preventDefault();let v=Object.fromEntries(new FormData(e.target));for(let [k,,t] of fields)if(t==='number'&&!(k==='weight'&&v[k]===''))v[k]=Number(v[k]);if(v.name!==undefined&&!v.name.trim())return alert('Введите название');save(v);modal.close();draw()}
 if(del)$('#remove').onclick=()=>{if(confirm(title==='Изменить тему'?'Удалить тему? Дела останутся в плане без темы.':'Удалить запись?')){del();modal.close();draw()}}
 modal.showModal()
}
function edit(k,i,group=""){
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
 if(k==='sport')f.push(['sets','Подходы','number','required min=1'],['reps','Повторения','number','required min=1'],['weight','Вес, кг (необязательно)','number','min=0 step=any'])
 if(k==='food')f.push(['kcal','Ккал, если известны','number','min=0'])
 if(k==='goals')f.push(['until','Срок','date',''])
 form(types[k][0]+(repeat(k)?' · каждый день':''),f,x,v=>{Object.assign(x,v);if(i===undefined)a.push(x);if(k==='plan'||x.time)a.sort((l,r)=>(l.time||'99').localeCompare(r.time||'99'))},i===undefined?null:()=>a.splice(i,1))
}
function targets(){form('Ежедневные цели',[['water','Вода, мл','number','min=1 required'],['sleep','Сон, ч','number','min=0.1 max=24 step=0.1 required'],['kcal','Ккал (0 — без цели)','number','min=0']],data,v=>Object.assign(data,v))}
function sleepEdit(){form('Сон',[['bed','Заснул','time'],['wake','Проснулся','time']],D,v=>Object.assign(D,v),duration(D)!=null?()=>{delete D.bed;delete D.wake;delete D.duration}:null)}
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
 },i===undefined?null:()=>{
  for(const x of D.plan)if(x.topic===t.id)x.topic=''
  D.topics.splice(i,1)
 })
}
function planCard(){
 let body=''
 for(const [i,t] of D.topics.entries()){
  const matches=x=>x.topic===t.id,tasks=D.plan.filter(matches)
  const action="edit('plan',undefined,D.topics["+i+"].id)"
  body+='<div class="group">'+btn(esc(t.name)+' '+icon(14,14),'topic('+i+')','grow','Изменить тему')+'<small>'+tasks.filter(x=>x.done).length+' / '+tasks.length+'</small>'+btn(icon(10,16),action,'plus','Добавить дело в тему')+'</div>'+rows('plan',matches,'')
 }
 const free=x=>!D.topics.some(t=>t.id===x.topic)
 if(!D.topics.length||D.plan.some(free)){
  if(D.topics.length)body+='<div class="group">Без темы</div>'
  body+=rows('plan',free)
 }
 return card(...types.plan,"edit('plan')",body+btn('+ Добавить тему','topic()','link'),'<small>'+count('plan')+' из '+D.plan.length+'</small>')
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
root.dataset.theme=localStorage.getItem('ritm-theme')==='dark'?'dark':'light'
function themeButton(){
 const dark=root.dataset.theme==='dark'
 const label=dark?'Светлая тема':'Тёмная тема'
 const sun='<svg width="21" height="21" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/></svg>'
 return btn((dark?sun:icon(6)),'switchTheme()','theme box',label)
}
function switchTheme(){
 root.dataset.theme=root.dataset.theme==='dark'?'light':'dark'
 localStorage.setItem('ritm-theme',root.dataset.theme)
 $('.theme').outerHTML=themeButton()
}
const mins=t=>Number(t.slice(0,2))*60+Number(t.slice(3))
function duration(d){
 return d.bed?(mins(d.wake)-mins(d.bed)+1440)%1440:d.duration
}
function sleepPanel(){
 const m=duration(D)
 return btn(m==null?'Указать время':Math.floor(m/60)+' ч '+m%60+' мин','sleepEdit()','hero')+' <small> / '+data.sleep+' ч</small><p class="muted">'+(D.bed?esc(D.bed)+' — '+esc(D.wake):'')+'</p>'+quality(m)
}
function changeSleep(m){
 if(D.bed){
  const t=(mins(D.bed)+m)%1440
  D.wake=String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')
 }else D.duration=m
 const el=$('#sleepPanel')
 const temp=document.createElement('div')
 temp.innerHTML=sleepPanel()
 for(const sel of ['.hero','.muted','.rating','output'])el.querySelector(sel).outerHTML=temp.querySelector(sel).outerHTML
 persist()
}
function quality(m){
 const label=m==null?'Нет данных':m<=240?'Критически мало':m<420?'Маловато':m<=480?'Оптимально':m<600?'Больше оптимума':'Слишком много'
 return `<div class="quality"><div class="flex"><b class="grow">Длительность</b><span class="rating ${m>=420&&m<=480?'good':''}">${label}</span></div>
 <input aria-label="Длительность сна в минутах" type="range" min="0" max="1439" step="1" value="${m??480}" oninput="changeSleep(+this.value)" onchange="changeSleep(+this.value)">
 <div class="ticks"><small>0 ч</small><output>${D.bed?'Меняет время подъёма':'Без времени подъёма'}</output><small>23:59</small></div></div>`
}
const messages=['Сегодня тяжело. Хочется тишины и поддержки.','День непростой, сил немного.','Всё спокойно, без больших перемен.','В целом всё неплохо, есть небольшие нюансы.','Отличный день! Много сил и радости.']
function moodText(){
 return D.mood==null?'Как проходит твой день?':(D.mood+1)+' из 5 · '+messages[D.mood]
}
function setMood(n){
 D.mood=n-1;$('#description').textContent=moodText();persist()
 $('#moodStats').innerHTML=chart(true)
}
function journal(){
 return `<div class="stack"><article><h2>Как настроение?</h2><p id="description">${moodText()}</p>
 <input type="range" aria-label="Настроение" min="1" max="5" value="${(D.mood??2)+1}" oninput="setMood(+this.value)" onclick="setMood(+this.value)">
 <div class="ticks">${messages.map((s,i)=>btn(i+1,'setMood('+(i+1)+')','box',s)).join('')}</div>
 <label>Мысли за день<textarea oninput="D.note=this.value;persist()">${esc(D.note)}</textarea></label>
 <small>Записи сохраняются автоматически</small></article><article id="moodStats">${chart(true)}</article></div>`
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
function goals(){return '<div class="stack"><article>'+chart(false)+'</article>'+goalsList()+'</div>'}

let account=null,queue=Promise.resolve(),pending=0,failed=false
const encoder=new TextEncoder()
function dbAction(action,id,value){
 return new Promise((resolve,reject)=>{
  const open=indexedDB.open('ritm-accounts',1)
  open.onupgradeneeded=()=>open.result.createObjectStore('users')
  open.onerror=()=>reject(open.error)
  open.onsuccess=()=>{
   const db=open.result,tx=db.transaction('users',action==='get'?'readonly':'readwrite')
   const store=tx.objectStore('users')
   const request=action==='get'?store.get(id):store[action](value,id)
   tx.oncomplete=()=>{db.close();resolve(request.result)}
   tx.onabort=()=>{db.close();reject(tx.error)}
  }
 })
}
async function derive(password,salt){
 const material=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveKey'])
 return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
async function write(user,json,action='put'){
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},user.secret,encoder.encode(json))
 await dbAction(action,user.id,{salt:user.salt,iv,cipher})
}
function persist(){
 const json=JSON.stringify(data)
 if(!account){
  try{localStorage.ritm1=json}catch{alert('Не удалось сохранить данные гостя. Скачайте копию.')}
  return
 }
 const user=account
 pending++
 queue=queue.then(()=>write(user,json)).then(()=>failed=false).catch(()=>{failed=true;alert('Ошибка записи. Скачайте копию в профиле.')}).finally(()=>pending--)
}
window.addEventListener('beforeunload',e=>{if(pending||failed){e.preventDefault();e.returnValue=true}})
function profile(){
 const picture=data.avatar?'<img class="avatar" src="'+esc(data.avatar)+'" alt="Фото профиля">':'<div class="avatar">'+icon(3,40)+'</div>'
 return `<div class="grid"><article><h2>Личные данные</h2><div class="flex">${picture}<div class="grow"><b>${esc(data.name||'Гость')}</b><br><label class="link" style="cursor:pointer">Загрузить фото<input hidden type="file" accept="image/*" onchange="photo(this.files[0])"></label>${data.avatar?btn('Убрать','delete data.avatar;draw()','link'):''}</div></div>
 <form onsubmit="event.preventDefault();Object.assign(data,Object.fromEntries(new FormData(this)));draw()">
 <label>Имя<input required name="name" maxlength="60" value="${esc(data.name)}"></label>
 <label>Дата рождения<input type="date" name="birthday" max="${key(new Date())}" value="${esc(data.birthday)}"></label>
 <label>Город<input name="city" value="${esc(data.city)}"></label>
 <label>О себе<textarea name="bio" maxlength="500">${esc(data.bio)}</textarea></label><button class="primary">Сохранить</button></form></article>
 <div class="col"><article><h2>Учётная запись</h2>
 ${account?'<p>Вход выполнен · '+esc(account.id)+'</p><br>'+btn('Выйти','logout()','box'):'<p>Гостевой режим. Записи доступны всем, кто использует этот браузер.</p><br>'+btn('Войти','auth(false)','primary')+' '+btn('Создать аккаунт','auth(true)','box')}
 <p class="muted">Аккаунты хранятся в этом браузере. После перезагрузки нужно снова войти. При очистке данных сайта записи удалятся.</p></article>
 <article><h2>Резервная копия</h2><p class="muted">Файл содержит записи и фото без пароля.</p><br>${btn('Скачать копию','backup()','primary')}<label>Загрузить копию<input type="file" accept=".json" onchange="restore(this.files[0])"></label></article></div></div>`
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
 const title=create?'Создать аккаунт':'Войти'
 form(title,[['login','Логин','text','required maxlength=60 autocomplete=username'],['password','Пароль (минимум 8 символов)','password','required minlength=8 autocomplete='+(create?'new-password':'current-password')]],{},()=>{})
 const f=modal.querySelector('form'),button=f.querySelector('.primary')
 button.textContent=title
 if(create)button.parentElement.insertAdjacentHTML('beforebegin','<label><input type="checkbox" name="move" style="width:auto"> Перенести записи гостя в аккаунт и очистить гостевой профиль</label><p class="muted">Восстановить забытый пароль нельзя.</p>')
 f.onsubmit=async e=>{
  e.preventDefault()
  const values=new FormData(f),id=values.get('login').trim().toLowerCase()
  if(!id)return
  button.disabled=true
  try{
   const record=await dbAction('get',id)
   if(create&&record)return alert('Логин уже занят')
   if(!create&&!record)return alert('Проверьте логин и пароль')
   const salt=record?.salt||crypto.getRandomValues(new Uint8Array(16))
   const secret=await derive(values.get('password'),salt),user={id,salt,secret}
   if(!modal.open||!f.isConnected)return
   let next
   if(create){
    next=values.has('move')?structuredClone(data):fresh()
    delete next.demo
    next.name||=id
    await write(user,JSON.stringify(next),'add')
   }else{
    const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:record.iv},secret,record.cipher)
    next=JSON.parse(new TextDecoder().decode(plain))
   }
   if(!modal.open||!f.isConnected)return
   if(create&&values.has('move'))localStorage.ritm1=JSON.stringify(fresh())
   account=user;data=next;modal.close();modal.innerHTML='';date=new Date();draw()
  }catch{alert(create?'Не удалось создать аккаунт':'Проверьте логин и пароль')}
  finally{button.disabled=false}
 }
}
async function logout(){
 await queue
 if(failed)return
 account=null;data=JSON.parse(localStorage.ritm1);date=new Date();modal.innerHTML='';draw()
}
draw()
