// Never store a user's planner or intercept API requests.
self.addEventListener('fetch',event=>{
 if(event.request.mode!=='navigate'||event.request.method!=='GET')return
 event.respondWith(fetch(event.request).catch(()=>new Response(
  '<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Ритм</title><body style="background:#e2f5eb;color:#106450;font:18px system-ui;padding:10%"><h1>Ритм</h1><p>Нет соединения с сервером. Проверьте интернет и попробуйте снова.</p><a href="/">Повторить</a>',
  {headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store'}})))
})
