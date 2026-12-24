const http = require('node:http')
const fs = require('node:fs')
const local = process.argv.includes('--local')
const api = local ? null : require('./accounts.cjs')
const server = http.createServer(async (req,res) => {
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
  if (api && req.url.startsWith('/api/')) {
    res.setHeader('Content-Type','application/json')
    try { await api(req,res) }
    catch (error) {
      console.error(error.code || error.name)
      res.writeHead(500).end('{}')
    }
    return
  }
  const path = req.url.split('?')[0]
  const resource=new Map([['/manifest.webmanifest','application/manifest+json'],['/sw.js','text/javascript'],['/icon-192.png','image/png'],['/icon-512.png','image/png']])
  resource.set('/unbounded-latin.woff2','font/woff2')
  resource.set('/unbounded-cyrillic.woff2','font/woff2')
  resource.set('/unbounded-OFL.txt','text/plain; charset=utf-8')
  resource.set('/sync.js','text/javascript; charset=utf-8')
  if(resource.has(path)){
    if(path.endsWith('.woff2'))res.setHeader('Cache-Control','public, max-age=604800')
    res.setHeader('Content-Type',resource.get(path))
    return res.end(fs.readFileSync(__dirname+'/ritm/dist'+path))
  }
  if (!['/','/app.js'].includes(path)) return res.writeHead(404).end()
  const js = path === '/app.js'
  res.setHeader('Content-Type',(js?'text/javascript':'text/html')+'; charset=utf-8')
  res.end((js && api ? 'globalThis.serverAccounts=true;\n':'') +
    fs.readFileSync(__dirname+'/ritm/dist/'+(js?'app.js':'index.html'),'utf8'))
})
module.exports=server
if(require.main===module){
  const host=local?'127.0.0.1':process.env.HOST||'127.0.0.1'
  const port=Number(process.env.PORT||18741)
  server.listen(port,host,()=>console.log('http://'+host+':'+port+'/',local?'локальный архив':'веб-приложение'))
}
