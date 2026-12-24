const {DatabaseSync,backup}=require('node:sqlite')
const fs=require('node:fs')
const path=require('node:path')
const day=()=>new Date().toISOString().slice(0,10)
async function snapshot(db,dir,date=day()){
  fs.mkdirSync(dir,{recursive:true,mode:0o700})
  const file=path.join(dir,'rythm-'+date+'.sqlite')
  if(fs.existsSync(file))return
  const tmp=file+'.'+process.pid+'.tmp'
  try{
    await backup(db,tmp)
    fs.chmodSync(tmp,0o600)
    const copy=new DatabaseSync(tmp)
    try{
      copy.exec('PRAGMA secure_delete=ON; DELETE FROM sessions;')
      if(copy.prepare('PRAGMA integrity_check').get().integrity_check!=='ok')throw Error('Invalid snapshot')
    }finally{copy.close()}
    fs.renameSync(tmp,file)
    console.log('Backup OK',file)
    const files=fs.readdirSync(dir).filter(f=>/^rythm-\d{4}-\d\d-\d\d\.sqlite$/.test(f)).sort()
    for(const old of files.slice(0,-14))fs.unlinkSync(path.join(dir,old))
  }finally{fs.rmSync(tmp,{force:true})}
}
exports.schedule=(db,dir)=>{
  async function tick(){
    try{await snapshot(db,dir)}catch(e){console.error('Backup error',e.message)}
    finally{setTimeout(tick,15*60*1000).unref()}
  }
  tick()
}
exports.snapshot=snapshot
