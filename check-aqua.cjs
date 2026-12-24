const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
process.env.DATA_DIR=require('node:fs').mkdtempSync(require('node:path').join(require('node:os').tmpdir(),'rythm-test-'))
const server=require('./server.cjs')
const themes=['emerald','aqua-crystal','lagoon','glacier','ocean-pearl','tropical','blue-aurora','deep-aqua']
const widths=[360,768,1280,1440]

// Sample the rendered area under the text, including the translucent layers.
async function contrast(page,selectors){
 const points=await page.evaluate(list=>list.map(selector=>{
  const el=document.querySelector(selector), rect=el.getBoundingClientRect()
  return {x:Math.floor(rect.x+rect.width/2),y:Math.floor(rect.y+rect.height/2),
   color:getComputedStyle(el).color.match(/\d+/g).map(Number)}
 }),selectors)
 const shot=await page.screenshot({style:selectors.join(',')+'{-webkit-text-fill-color:transparent!important}'})
 return page.evaluate(async({points,image})=>{
  const bitmap=await createImageBitmap(new Blob([Uint8Array.from(atob(image),c=>c.charCodeAt(0))],{type:'image/png'}))
  const ctx=new OffscreenCanvas(bitmap.width,bitmap.height).getContext('2d')
  ctx.drawImage(bitmap,0,0)
  function luminance(rgb){
   return [0.2126,0.7152,0.0722].reduce((v,k,i)=>{
    const x=rgb[i]/255
    return v+k*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
   },.05)
  }
  return points.map(({x,y,color})=>{
   const ratio=luminance(color)/luminance(ctx.getImageData(x,y,1,1).data)
   return Math.max(ratio,1/ratio)
  })
 },{points,image:shot.toString('base64')})
}

;(async()=>{
 const live=process.argv.includes('--vscode')?require('./live.cjs'):null
 if(live)await live.ready()
 const browser=await chromium.launch({headless:!!live,slowMo:live?85:0,channel:process.env.BROWSER_CHANNEL||(process.platform==='win32'?'msedge':'chrome'),args:['--disable-gpu']})
 if(live)live.watch(browser)
 try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  const p=await browser.newPage({viewport:{width:1280,height:900}})
  p.setDefaultTimeout(4000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto('http://127.0.0.1:'+server.address().port+'/')
  await p.locator('.guest').click()
  await p.evaluate(async()=>{
   for(const text of ['Ритм','09.06']){
    const faces=await document.fonts.load('280 14px Unbounded',text)
    if(!faces.length||faces.some(face=>face.status!=='loaded'))throw Error('Font failed: '+text)
   }
  })
  assert.equal(await p.locator('.row .grow').first().evaluate(el=>getComputedStyle(el).fontWeight),'280')
  live?.stage('Карусель дат • формат, масштаб и плавная прокрутка')
  const testDates=async()=>{
   const item=p.locator('.week .active')
   assert.match(await item.textContent(),/^(Пн|Вт|Ср|Чт|Пт|Сб|Вс) \d\d\.\d\d$/)
   const next=p.locator('.week .active + button')
   const expected=await next.textContent()
   assert((await item.boundingBox()).width>(await next.boundingBox()).width)
   await next.click()
   await p.waitForFunction(()=>{
    const el=document.querySelector('.week .active'),strip=el.parentElement
    return Math.abs(el.offsetLeft-strip.scrollLeft+(el.offsetWidth-strip.clientWidth)/2)<2
   })
   assert.equal(await item.textContent(),expected)
   await p.click('.week button:has(+ .active)')
   await p.waitForTimeout(400)
  }
  await testDates()
  live?.stage('Темы • контраст текста и контроль ширины экрана')
  const theme=()=>p.locator('html').getAttribute('data-aqua-theme')
  const snap=async name=>{if(process.env.AQUA_SHOTS)await p.screenshot({path:'test-results/'+name+'.png'})}
  const fits=async label=>{
   const wide=await p.evaluate(()=>[document.documentElement,...document.querySelectorAll('dialog[open],article,aside,header,.nav,.week button')].filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>[el.tagName,el.scrollWidth,el.clientWidth]))
   assert.deepEqual(wide,[],label+' '+JSON.stringify(wide))
  }
  assert.equal(await theme(),'emerald')
  const task=p.locator('.row .grow').first()
  const fill=()=>task.evaluate(el=>getComputedStyle(el).backgroundColor)
  const originalFill=await fill()
  await task.hover()
  assert.equal(await fill(),originalFill)
  await p.waitForFunction(()=>getComputedStyle(document.querySelector('.row')).boxShadow!=='none')
  const nav=await p.locator('.nav').first().boundingBox()
  const x=Math.floor(nav.x+18),y=Math.floor(nav.y+16)
  await p.mouse.click(x,y)
  const ripple=p.locator('.tap-wave')
  await ripple.waitFor({state:'attached'})
  assert.deepEqual(await ripple.evaluate(el=>[parseFloat(el.style.left),parseFloat(el.style.top)]),[x,y])
  await ripple.waitFor({state:'detached'})
  const original=await p.evaluate(()=>sessionStorage.ritm1)
  const profile=()=>p.locator('.nav').nth(3).click()
  let lowest=Infinity
  for(const id of themes){
   await profile()
   await p.click('.palette')
   await p.click('[data-palette="'+id+'"]')
   await p.mouse.move(1,1)
   assert.equal(await theme(),id)
   const [cta]=await contrast(p,['dialog .primary'])
   await p.click('dialog .primary')
   await p.click('.nav')
   await p.mouse.move(1,1)
   if(id==='deep-aqua'){
    await p.screenshot({path:'test-results/graphite.png'})
    assert.equal(await p.locator('.row').first().evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(41, 42, 47)')
   }
   const ratios=await contrast(p,['h1','header .muted','.row .grow','.week .active b','.nav.active','h2 small'])
   lowest=Math.min(lowest,cta,...ratios)
   console.log(id,'CTA',cta.toFixed(2),'text',ratios.map(v=>v.toFixed(2)).join(' '))
   await snap(id)
   await p.reload()
   assert.equal(await theme(),id)
   assert.equal(await p.evaluate(()=>sessionStorage.ritm1),original)
  }
  assert.ok(lowest>=4.5,'contrast '+lowest)
  await profile()
  await p.click('.theme')
  assert.equal(await theme(),'blue-aurora')
  await p.evaluate(()=>localStorage.setItem('ritm-palette','invalid'))
  await p.reload()
  assert.equal(await theme(),'emerald')
  for(const width of widths){
   await p.setViewportSize({width,height:880})
   if(width===360)await testDates()
   for(const id of ['emerald','deep-aqua']){
    await profile()
    await p.click('.palette')
    await p.click('[data-palette="'+id+'"]')
    await fits('palette '+width)
    if(width===360)await snap('palette-'+id)
    await p.click('dialog .primary')
    for(let i=0;i<4;i++){
     await p.locator('.nav').nth(i).click()
     assert.equal(await p.locator('.appearance').count(),i===3?1:0)
     await fits(id+' '+width+' '+i)
     if(!i)await snap(id+'-'+width)
    }
   }
  }
  await profile()
  await p.click('.palette')
  await p.check('.effects input')
  await p.click('dialog .primary')
  await p.reload()
  assert.equal(await p.locator('article').first().evaluate(el=>getComputedStyle(el).backdropFilter),'none')
  await p.click('.nav')
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>resolve())))
  assert.equal(await ripple.count(),0)
  await snap('reduced')
  await p.emulateMedia({reducedMotion:'reduce'})
  await p.click('article .plus')
  const button=p.locator('dialog .primary')
  await button.hover()
  assert.ok(await button.evaluate(el=>el.matches(':hover')))
  await p.mouse.down()
  assert.ok(await button.evaluate(el=>el.matches(':active')&&getComputedStyle(el).transform==='none'))
  await p.mouse.up()
  assert.ok(await p.locator('dialog input:user-invalid').count())
  await p.keyboard.press('Tab')
  assert.ok(await p.evaluate(()=>getComputedStyle(document.activeElement).outlineStyle!=='none'))
  await button.evaluate(el=>el.disabled=true)
  assert.equal(await button.evaluate(el=>getComputedStyle(el).cursor),'not-allowed')
  await p.keyboard.press('Escape')
  // Force the no-blur branches without changing the app files.
  await p.evaluate(()=>{
   document.documentElement.dataset.aquaEffects='normal'
   const sheet=document.querySelectorAll('style')[1]
   sheet.textContent=sheet.textContent.replace(/@supports not .*\{/g,'@media all {').replace(/@supports \(.*\{/g,'@media not all {')
  })
  assert.equal(await p.locator('article').first().evaluate(el=>getComputedStyle(el).backdropFilter),'none')
  await snap('fallback')
  assert.deepEqual(errors,[])
  console.log('PASS · Aqua Flow')
  live?.finish('Проверки тем и карусели пройдены')
 }catch(e){
  live?.finish(e.message)
  throw e
 }finally{server.close();await browser.close()}
})()
