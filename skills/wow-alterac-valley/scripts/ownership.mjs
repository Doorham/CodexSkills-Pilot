import {mkdirSync,openSync,closeSync,readFileSync,writeFileSync,renameSync,unlinkSync} from 'node:fs'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'

// Shared by both Skill layouts and all chat processes under the Windows account.
export function ownership(thread, previous, recovery=false) {
  if(typeof thread!=='string'||!thread.trim())throw Error('Current thread ID required')
  const dir=join(process.env.LOCALAPPDATA,'Codex','wow-alterac-valley')
  mkdirSync(dir,{recursive:true})
  const file=join(dir,'input-owner.json'), lock=file+'.lock', nonce=randomUUID()
  function read(){
    try{
      const v=JSON.parse(readFileSync(file,'utf8'))
      if(v.schema!==1 || typeof v.halt!=='boolean'||typeof v.thread!=='string'||typeof v.nonce!=='string')throw Error('Invalid input record')
      return v
    }catch(e){if(e.code==='ENOENT')return null;throw e}
  }
  function change(fn){
    const fd=openSync(lock,'wx')
    try{
      const value=fn(read())
      const tmp=file+'.'+nonce
      writeFileSync(tmp,JSON.stringify(value),{flag:'wx'})
      renameSync(tmp,file)
      return value
    }finally{closeSync(fd);unlinkSync(lock)}
  }
  const state=change(old=>{
    if(!old && previous)throw Error('Missing transfer record')
    if(old?.nonce){
      if(!recovery || (previous||thread)!==old.thread)throw Error('Another controller owns input')
      try{process.kill(old.pid,0);throw Error('Previous controller still alive')}
      catch(e){if(e.code!=='ESRCH')throw e}
    }else if(old?.transfer && previous!==old.thread)throw Error('Previous thread ID required')
    else if(previous && old?.thread!==previous)throw Error('Wrong predecessor')
    return {schema:1,thread,pid:process.pid,nonce,halt:old?.halt===true || !!old?.nonce,
      last:old?.last??null,deadline:old?.deadline??0}
  })
  function update(patch){
    return change(old=>{
      if(old?.nonce!==nonce)throw Error('Ownership lost')
      return Object.assign(state,patch)
    })
  }
  function owns(){return state.nonce===nonce && read()?.nonce===nonce}
  return {owns,update,active:()=>owns() && !state.halt,
    status:()=>({...state,nonce:undefined}),
    release:transfer=>update({nonce:'',transfer:!!transfer})}
}
