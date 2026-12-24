const {DatabaseSync} = require('node:sqlite')
const {randomBytes, timingSafeEqual, createHash} = require('node:crypto')
const scrypt = require('node:util').promisify(require('node:crypto').scrypt)
const path = require('node:path')
const dir = process.env.DATA_DIR || path.join(require('node:os').homedir(),'.rythm')
require('node:fs').mkdirSync(dir,{recursive:true,mode:0o700})
const db = new DatabaseSync(path.join(dir,'rythm.sqlite'))
db.exec(`
  PRAGMA busy_timeout=5000;
  CREATE TABLE IF NOT EXISTS users(
    id TEXT PRIMARY KEY, salt TEXT NOT NULL, verifier BLOB NOT NULL,
    payload TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1
  );
  CREATE TABLE IF NOT EXISTS sessions(
    digest TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES users(id), expires INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS expiry ON sessions(expires);
`)
const digest = token => createHash('sha256').update(token).digest('hex')
if(process.env.BACKUP_DIR)require('./backup.cjs').schedule(db,process.env.BACKUP_DIR)
const cookieName=process.env.COOKIE_SECURE==='1'?'__Host-rythm':'rythm-local'
function cookie(res,value,age){
  res.setHeader('Set-Cookie',cookieName+'='+value+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+age+(cookieName.startsWith('__Host-')?'; Secure':''))
}
const valid = p => p && /^[a-f0-9]{24}$/.test(p.iv) &&
  typeof p.cipher==='string' && /^[A-Za-z0-9+/]+={0,2}$/.test(p.cipher)
let active=0, attempts=0
setInterval(()=>{attempts=0},60000).unref()

module.exports = async (req,res) => {
  const send=(status,value={})=>res.writeHead(status).end(JSON.stringify(value))
  if(req.method!=='POST'||req.headers['content-type']!=='application/json')return send(415)
  const chunks=[]
  let size=0
  for await(const chunk of req){
    size+=chunk.length
    if(size>4*1024*1024)return send(413)
    chunks.push(chunk)
  }
  let body
  try{ body=JSON.parse(Buffer.concat(chunks)) }catch{return send(400)}
  if(!body || typeof body!=='object')return send(400)
  const {id,password,payload,revision}=body
  if(req.url==='/api/register'||req.url==='/api/login'){
    const create=req.url==='/api/register'
    if(typeof id!=='string'||!id.trim()||id.length>60||typeof password!=='string'||password.length<8||password.length>512)return send(400)
    if(create&&(!valid(payload)||!(/^[a-f0-9]{32}$/).test(payload.salt)))return send(400)
    if(active>=3||++attempts>60)return send(429)
    const user=db.prepare('SELECT * FROM users WHERE id=?').get(id)
    const salt=user?.salt||randomBytes(16).toString('hex')
    let verifier
    active++
    try{verifier=await scrypt(password,salt,32,{N:131072,maxmem:192*1024*1024})}
    finally{active--}
    if(create){
      const result=db.prepare('INSERT OR IGNORE INTO users(id,salt,verifier,payload) VALUES(?,?,?,?)').run(id,salt,verifier,JSON.stringify(payload))
      if(!result.changes)return send(409)
    }else if(!user||!timingSafeEqual(user.verifier,verifier))return send(401)
    const token=randomBytes(32).toString('hex')
    db.prepare('DELETE FROM sessions WHERE expires<=?').run(Date.now())
    const remember=body.remember===true
    const expires=Date.now()+(remember?30:1)*86400000
    db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(token),id,expires)
    cookie(res,remember?token:'',remember?2592000:0)
    return send(200,{token:remember?undefined:token,expires,revision:user?.revision||1,payload:create?undefined:JSON.parse(user.payload)})
  }
  const saved=(req.headers.cookie||'').split(/; */).find(c=>c.startsWith(cookieName+'='))?.slice(cookieName.length+1)
  const hash=digest(req.headers.authorization||saved||'')
  const session=db.prepare('SELECT owner,expires FROM sessions WHERE digest=? AND expires>?').get(hash,Date.now())
  if(!session)return send(401)
  if(!req.headers.authorization && body.id!==session.owner)return send(401)
  if(req.url==='/api/resume'){
    if(Number.isSafeInteger(revision)&&db.prepare('SELECT 1 FROM users WHERE id=? AND revision=?').get(session.owner,revision))
      return send(200,{revision,unchanged:true})
    const user=db.prepare('SELECT payload,revision FROM users WHERE id=?').get(session.owner)
    return send(200,{payload:JSON.parse(user.payload),revision:user.revision,expires:session.expires})
  }
  if(req.url==='/api/logout'){
    db.prepare('DELETE FROM sessions WHERE digest=?').run(hash)
    if(!req.headers.authorization)cookie(res,'',0)
    return send(200)
  }
  if(req.url!=='/api/save')return send(404)
  if(!valid(payload)||!(/^[a-f0-9]{32}$/).test(payload.salt)||!Number.isSafeInteger(revision))return send(400)
  const result=db.prepare('UPDATE users SET payload=?, revision=revision+1 WHERE id=? AND revision=?').run(JSON.stringify(payload),session.owner,revision)
  return result.changes?send(200,{revision:revision+1}):send(409)
}
