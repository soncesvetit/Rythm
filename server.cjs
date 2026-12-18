const http=require('node:http'),fs=require('node:fs')
const server=http.createServer((req,res)=>{
 const js=req.url==='/app.js'
 if(!js&&req.url!=='/'){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type',(js?'text/javascript':'text/html')+'; charset=utf-8')
 res.setHeader('Cache-Control','no-store')
 res.end(fs.readFileSync(__dirname+'/ritm/dist/'+(js?'app.js':'index.html')))
})
module.exports=server
if(require.main===module)server.listen(18741,'127.0.0.1',()=>{
 const url='http://127.0.0.1:18741/'
 console.log(url,'Для остановки нажмите Ctrl+C')
 if(process.platform==='win32'&&!process.argv.includes('--test'))require('node:child_process').execFile('explorer.exe',[url])
})
