const http=require('node:http')
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
let frame='',label='Ожидаем подключения',seen=0,done=false,page
const html=`<!doctype html><meta charset=utf-8><title>Rythm • Playwright</title>
<style>body{background:#102524;color:#fff;font:16px system-ui;text-align:center}img{max-width:100%;max-height:calc(100vh - 78px)}b{color:#87e6bd}</style>
<p><b>RYTHM / PLAYWRIGHT</b>　<span>Подключение</span></p><img>
<script>async function tick(){
 if(!document.hidden)try{
 const s=await (await fetch('/live',{headers:{'X-Live':'1'}})).json()
 document.querySelector('span').textContent=s.label
 if(s.frame)document.querySelector('img').src='data:image/jpeg;base64,'+s.frame
 if(s.done){setTimeout(tick,2000);return}
 }catch{}
 setTimeout(tick,180)
}tick()</script>`
const server=http.createServer((req,res)=>{
 res.setHeader('Cache-Control','no-store')
 if(req.headers.host!=='127.0.0.1:18749')return res.writeHead(403).end()
 if(req.url==='/live'&&req.headers['x-live']==='1'){
  seen=Date.now()
  return res.end(JSON.stringify({frame,label,done}))
 }
 res.writeHead(200,{'Content-Type':'text/html;charset=utf-8','X-Frame-Options':'DENY'}).end(html)
})
exports.ready=async()=>{
 server.listen(18749,'127.0.0.1')
 console.log('Waiting for VS Code http://127.0.0.1:18749/')
 while(!seen)await sleep(200)
 console.log('Viewer connected')
 server.unref()
}
exports.stage=text=>{label=text;console.log(text)}
exports.watch=b=>{
 b.on('disconnected',()=>{done=true})
 let session
 const capture=async()=>{
  if(done)return
  const pages=b.contexts().flatMap(c=>c.pages())
  const current=pages.at(-1)
  if(current&&current!==page)try{
   page=current
   await session?.detach().catch(()=>{})
   const client=session=await page.context().newCDPSession(page)
   client.on('Page.screencastFrame',event=>{
    frame=event.data
    client.send('Page.screencastFrameAck',{sessionId:event.sessionId}).catch(()=>{})
   })
   await client.send('Page.startScreencast',{format:'jpeg',quality:75,maxWidth:1360,maxHeight:920})
  }catch{}
  setTimeout(capture,150).unref()
 }
 capture()
}
exports.finish=message=>{
 label=message
 done=true
 setTimeout(()=>{server.close();server.closeAllConnections()},1500)
}
