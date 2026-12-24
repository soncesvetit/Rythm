// Each open page has its own encrypted outbox. Acknowledgements only clear
// drafts whose generation has not changed since recovery.
const plannerSync=(()=>{
 const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
 const object=x=>x&&typeof x==='object'&&!Array.isArray(x)
 const forbidden=new Set(['__proto__','prototype','constructor'])
 const fields={note:'Мысли',water:'Вода',plan:'План',food:'Питание',sport:'Тренировка',
  habits:'Привычки',name:'Название',mood:'Настроение',city:'Город',bio:'О себе',time:'Время',
  goals:'Цели',later:'На потом',med:'Лекарства',topics:'Разделы',marks:'Отметки',
  night:'Ритуалы',bed:'Засыпание',wake:'Пробуждение',birthday:'Дата рождения',avatar:'Фото'}
 function merge(base,local,remote){
  const issues=[]
  function combine(b,l,r,path){
   if(b===undefined&&path.length===2&&path[0]==='days'&&object(l)&&object(r)){
    b={plan:[],food:[],sport:[],water:0,marks:{},note:'',topics:[]}
   }
   if(equal(l,r)||equal(b,r))return l
   if(equal(b,l))return r
   if(object(l)&&object(r)&&(object(b)||b===undefined)){
    const out={}
    for(const k of new Set([...Object.keys(r),...Object.keys(l)])){
     if(forbidden.has(k))continue
     const v=combine(b?.[k],l[k],r[k],[...path,k])
     if(v!==undefined)out[k]=v
    }
    return out
   }
   if(Array.isArray(l)&&Array.isArray(r)&&(b===undefined||Array.isArray(b))){
    const lists=[b||[],l,r]
    if(lists.every(xs=>xs.every(x=>x?.id!=null)&&new Set(xs.map(x=>x.id)).size===xs.length)){
     const [before,mine,theirs]=lists.map(xs=>new Map(xs.map(x=>[x.id,x])))
     const result=[]
     for(const id of new Set([...theirs.keys(),...mine.keys()])){
      const v=combine(before.get(id),mine.get(id),theirs.get(id),[...path,{id}])
      if(v!==undefined)result.push(v)
     }
     if(path.at(-1)==='plan')result.sort((a,b)=>(a.time||'99').localeCompare(b.time||'99'))
     return result
    }
    if(path.at(-1)==='habitIds')return [...new Set([...l,...r])]
   }
   // Preserve an edited item if another device deleted it.
   const keep=l===undefined?r:l
   issues.push({id:crypto.randomUUID(),path,keep,alternative:l===undefined?l:r})
   return keep
  }
  const merged=combine(base,local,remote,[])
  if(issues.length)merged.syncIssues=[...(merged.syncIssues||[]),...issues]
  return merged
 }
 const cacheDB='rythm-sync-v1'
 const disk=(op,key,value)=>dbAction(op,key,value,cacheDB)
 async function encrypt(user,value){
  const iv=crypto.getRandomValues(new Uint8Array(12))
  const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},user.secret,encoder.encode(JSON.stringify(value)))
  return {iv,cipher,generation:crypto.randomUUID()}
 }
 async function decrypt(user,record){
  const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:record.iv},user.secret,record.cipher)
  return new TextDecoder().decode(bytes)
 }
 async function unpack(user,payload){
  return decrypt(user,{iv:bytesOf(payload.iv),cipher:Uint8Array.from(atob(payload.cipher),c=>c.charCodeAt(0))})
 }
 const keyFor=u=>JSON.stringify([u.id,hex(u.salt)])
 async function prepare(u,offline=false){
  u.prefix=keyFor(u)
  u.slot=u.prefix+':'+crypto.randomUUID()
  u.recovered=[]
  if(offline){
   const cache=await disk('get',u.prefix)
   if(!cache)throw Error('Нет сохранённой копии')
   Object.assign(u,JSON.parse(await decrypt(u,cache)))
   u.offline=true
  }
  let result=JSON.parse(u.saved)
  try{
   const keys=await disk('keys')
   for(const key of keys){
    if(!key.startsWith(u.prefix+':'))continue
    const record=await disk('get',key)
    if(!record)continue
    const draft=JSON.parse(await decrypt(u,record))
    result=merge(JSON.parse(draft.base),JSON.parse(draft.current),result)
    u.recovered.push([key,record.generation])
   }
  }catch{u.storageError=true}
  return result
 }
 async function resume(saved){
  const u={...saved,remember:true}
  try{
   const response=await request('resume',{id:u.id})
   u.salt=bytesOf(response.payload.salt)
   u.saved=await unpack(u,response.payload)
   u.revision=response.revision
   u.expires=response.expires
   await device('put',{id:u.id,secret:u.secret,salt:u.salt,expires:u.expires})
   return [u,await prepare(u)]
  }catch(e){
   if(e.status===401||!saved.salt||!(saved.expires>Date.now()))throw e
   return [u,await prepare(u,true)]
  }
 }
 function status(u){
  if(u.storageError)return 'Не удалось сохранить на устройстве'
  if(u.expired)return 'Войдите повторно'
  if(u.tooLarge)return 'Превышен размер профиля'
  if(u.writing)return 'Сохранение…'
  if(u.serverError)return 'Сервер недоступен · повторим позже'
  if(u.offline||!navigator.onLine)return u.current!==u.saved?'Без сети · на устройстве':'Без сети'
  if(u.deferred)return 'Доступны изменения'
  if(u.current!==u.saved)return 'Синхронизация…'
  if(data.syncIssues?.length)return 'Сравнить версии · '+data.syncIssues.length
  return 'Сохранено'
 }
 function render(){
  if(!account)return
  for(const el of document.querySelectorAll('#save-status,#sync-status')){
   el.textContent=status(account)
   el.dataset.state=el.textContent==='Сохранено'?'ok':account.writing||account.running?'busy':'wait'
  }
 }
 function checkpoint(u,json){
  const saved=u.saved,revision=u.revision
  if(u.current===json&&u.storedBase===saved&&!u.storageError)return
  u.current=json
  u.storedBase=saved
  u.writing=true
  const seq=u.seq=(u.seq||0)+1
  render()
  u.disk=Promise.resolve(u.disk).then(async()=>{
   if(seq!==u.seq)return
   if(saved!==json){
    await disk('put',u.slot,await encrypt(u,{base:saved,current:json}))
   }
   if(u.remember&&u.cachedRevision!==revision){
    const cache=await encrypt(u,{saved,revision})
    await disk('put',u.prefix,cache)
    u.cachedRevision=revision
   }
   if(saved===json)await disk('delete',u.slot)
   for(const [key,generation] of u.recovered)await disk('clearDraft',key,generation)
   u.recovered=[]
   u.storageError=false
  }).catch(()=>{u.storageError=true}).finally(()=>{
   if(seq===u.seq){u.writing=false;render()}
  })
 }
 function changed(u,json){
  const different=u.current!==json
  checkpoint(u,json)
  if(different&&json!==u.saved)schedule(u,180)
 }
 function schedule(u,delay=0){
  if(!u||!onlineAccounts||u.closing||u!==account)return
  clearTimeout(u.timer)
  u.timer=setTimeout(()=>run(u),delay)
 }
 function editing(){
  return modal.open||!!document.querySelector('main form[data-edited],main input:focus,main textarea:focus,main select:focus,.dial[data-pointer]')
 }
 async function pull(u){
  const result=await request('resume',{id:u.id,revision:u.revision},u.token)
  if(result.unchanged){u.deferred=false;return true}
  const remote=await unpack(u,result.payload)
  if(account!==u||u.closing)return false
  if(editing()){u.deferred=true;return false}
  const next=merge(JSON.parse(u.saved),data,JSON.parse(remote))
  u.saved=remote
  u.revision=result.revision
  u.deferred=false
  data=next
  draw()
  return true
 }
 async function run(u){
  if(!u||u!==account||u.closing||u.expired||!onlineAccounts)return
  if(u.running){u.again=true;return}
  if(!navigator.onLine){u.offline=true;render();return}
  u.running=(async()=>{
   try{
    if(u.current===u.saved)await pull(u)
    for(let i=0;i<3&&account===u&&!u.closing&&u.current!==u.saved;i++){
     const json=u.current
     try{
      await write(u,json)
      checkpoint(u,u.current)
      u.tooLarge=false
     }catch(e){
      if(e.status!==409)throw e
      if(!await pull(u))break
     }
    }
    u.offline=false
    u.serverError=false
   }catch(e){
    u.expired=e.status===401
    u.tooLarge=e.status===413
    u.serverError=!!e.status&&!u.expired&&!u.tooLarge
    u.offline=!e.status
   }
  })()
  await u.running
  u.running=null
  if(u.again){u.again=false;schedule(u,200)}
  render()
 }
 async function flush(u){
  clearTimeout(u.timer)
  if(u.running)await u.running
  if(u.current!==u.saved&&navigator.onLine)await run(u)
  await u.disk
  if(u.current!==u.saved){
   if(u.storageError){alert('Не удалось сохранить изменения. Скачайте копию перед выходом.');return false}
   if(!confirm('Изменения сохранены только на устройстве. Они отправятся при следующем входе в этот аккаунт здесь. Выйти?'))return false
  }
  u.closing=true
  return true
 }
 function showValue(v){
  if(v===undefined)return 'Удалено'
  if(typeof v==='string'&&/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(v))return '<img class="avatar" src="'+v+'">'
  return esc(typeof v==='string'?v||'Пусто':JSON.stringify(v,null,2))
 }
 function details(){
  const issues=data.syncIssues||[]
  modal.innerHTML='<h2 id="dialog-title" class="flex"><span class="grow">Синхронизация</span>'+btn('×','modal.close()','close','Закрыть')+'</h2>'+
   '<p>'+esc(status(account))+'</p><p class="muted">Изменения отправляются, когда приложение открыто и есть связь. При разных правках одного поля сохраняются обе версии.</p>'+
   issues.map((issue,i)=>{
    let entry=data
    const title=issue.path.map(k=>{
     if(object(k)){
      entry=Array.isArray(entry)?entry.find(v=>v.id===k.id):null
      return entry?.name
     }
     entry=entry?.[k]
     return k==='days'?'':fields[k]||k
    }).filter(Boolean).join(' · ')
    return '<section class="comparison"><b>'+esc(title)+'</b><p>Сейчас в плане</p><pre>'+showValue(issue.keep)+'</pre><p>Другой вариант</p><pre>'+showValue(issue.alternative)+'</pre>'+
     btn('Оставить текущее','plannerSync.resolve('+i+',false)','box')+' '+btn('Выбрать другой','plannerSync.resolve('+i+',true)','primary')+'</section>'
   }).join('')+'<div class="flex">'+btn('Скачать копию','backup()','link')+
   (account.expired?btn('Выйти','modal.close();logout()','box'):btn('Обновить','modal.close();plannerSync.refresh()','box'))+'</div>'
  if(!modal.open)modal.showModal()
 }
 function resolve(i,replace){
  const issue=data.syncIssues[i]
  if(replace){
   let obj=data
   for(const [n,k] of issue.path.entries()){
    if(!object(obj)&&!Array.isArray(obj)||forbidden.has(k))return
    const index=Array.isArray(obj)?obj.findIndex(x=>x.id===k.id):k
    const value=Object.hasOwn(obj,index)?obj[index]:undefined
    if(n===issue.path.length-1){
     if(!equal(value,issue.keep))return alert('Запись уже изменена. Скачайте копию и сравните версии вручную.')
     if(issue.alternative===undefined){
      if(Array.isArray(obj))obj.splice(index,1)
      else delete obj[index]
     }else obj[index]=issue.alternative
    }else obj=value
   }
  }
  data.syncIssues.splice(i,1)
  modal.close()
  draw()
 }
 function refresh(){if(onlineAccounts&&account)schedule(account)}
 window.addEventListener('online',refresh)
 window.addEventListener('offline',render)
 window.addEventListener('focus',refresh)
 window.addEventListener('pageshow',refresh)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
 document.addEventListener('input',e=>{if(e.target.form?.closest('main'))e.target.form.dataset.edited='1'})
 document.addEventListener('focusout',()=>{if(account?.deferred)schedule(account,300)})
 setInterval(()=>{if(!document.hidden)refresh()},12000)
 return {prepare,resume,changed,status,flush,refresh,details,resolve,render}
})()
