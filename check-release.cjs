const live=require('./live.cjs')
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const {DatabaseSync}=require('node:sqlite')
const {snapshot}=require('./backup.cjs')
const tmp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'rythm-qa-'))
process.env.DATA_DIR=tmp
process.env.COOKIE_SECURE='1'
const server=require('./server.cjs')
;(async()=>{
 await live.ready()
 const launch=()=>chromium.launchPersistentContext(path.join(tmp,'browser'),{channel:'msedge',slowMo:90})
 let ctx=await launch()
 live.watch({on(){},contexts:()=>[ctx]})
 try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  const url='http://127.0.0.1:'+server.address().port
  let p=ctx.pages()[0]
  async function profile(){
   p.setDefaultTimeout(6000)
   p.on('pageerror',e=>console.error(e.message))
   p.on('dialog',async d=>{console.error(d.message());await d.dismiss()})
   await p.goto(url)
   await p.waitForSelector('.identity',{state:'attached'})
   if(await p.locator('.guest').count())await p.locator('.guest').click()
   await p.locator('.identity').click()
  }
  async function auth(i,create){
   await p.getByText(create?'Создать аккаунт':'Войти',{exact:true}).click()
   await p.fill('[name=login]','person'+i)
   await p.fill('[name=password]','test-only-'+i)
   await p.check('[name=remember]')
   await p.click('dialog .primary')
   await p.waitForSelector('dialog',{state:'hidden'})
   if(!await p.locator('#save-status').count())await p.locator('.nav').last().click()
   await p.waitForSelector('#save-status')
  }
  await profile()
  await p.evaluate(async()=>{
   await navigator.serviceWorker.ready
   const m=await (await fetch(document.querySelector('link[rel=manifest]').href)).json()
   if(m.display!=='standalone')throw Error('manifest')
   for(const icon of m.icons){
    const img=new Image();img.src=icon.src;await img.decode()
    if(img.width+'x'+img.height!==icon.sizes)throw Error('icon')
   }
  })
  console.log('PWA OK')
  for(let i=1;i<=10;i++){
   await auth(i,true)
   assert.equal(await p.inputValue('[name=city]'),'')
   await p.fill('[name=city]','Город '+i)
   await p.click('article form .primary')
   await p.waitForFunction(()=>document.querySelector('#save-status')?.textContent==='Сохранено')
   if(i!==10)await p.getByText('Выйти',{exact:true}).click()
   console.log('Saved',i)
  }
  assert((await ctx.cookies()).some(c=>c.httpOnly&&c.secure&&c.expires>Date.now()/1000))
  await ctx.close()
  ctx=await launch()
  p=ctx.pages()[0]
  p.on('response',r=>{if(r.url().endsWith('/resume'))console.log('Resume',r.status())})
  await profile()
  assert.equal(await p.inputValue('[name=city]'),'Город 10')
  await p.getByText('Выйти',{exact:true}).click()
  await p.waitForSelector('.intro .guest')
  await profile()
  await p.getByText('Создать аккаунт',{exact:true}).waitFor()
  console.log('Resume and logout OK')
  const db=new DatabaseSync(path.join(tmp,'rythm.sqlite'))
  const folder=path.join(tmp,'snapshots')
  for(let i=1;i<=15;i++)await snapshot(db,folder,'2026-01-'+String(i).padStart(2,'0'))
  db.close()
  assert.equal(fs.readdirSync(folder).length,14)
  const copy=path.join(folder,'rythm-2026-01-15.sqlite')
  const restored=new DatabaseSync(copy)
  assert.equal(restored.prepare('select count(*) n from users').get().n,10)
  assert.equal(restored.prepare('select count(*) n from sessions').get().n,0)
  restored.close()
  const restoreDir=path.join(tmp,'restore')
  fs.mkdirSync(restoreDir)
  fs.copyFileSync(copy,path.join(restoreDir,'rythm.sqlite'))
  process.env.DATA_DIR=restoreDir
  for(const name of ['./server.cjs','./accounts.cjs'])delete require.cache[require.resolve(name)]
  const second=require('./server.cjs')
  await new Promise(resolve=>second.listen(0,'127.0.0.1',resolve))
  try{
   await p.goto('http://127.0.0.1:'+second.address().port)
   await p.waitForSelector('.identity',{state:'attached'})
   if(await p.locator('.guest').count())await p.locator('.guest').click()
   await p.locator('.identity').click()
   await auth(1,false)
   assert.equal(await p.inputValue('[name=city]'),'Город 1')
  }finally{second.close()}
  console.log('PASS restore')
  live.finish('Пройдено • 10 аккаунтов, вход, PWA, восстановление')
 }catch(e){live.finish(e.message);throw e}
 finally{await ctx.close();server.close()}
})()
