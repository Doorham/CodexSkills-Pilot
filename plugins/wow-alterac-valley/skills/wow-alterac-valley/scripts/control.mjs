import {claim,plan} from './next.mjs'
import {ownership} from './ownership.mjs'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash,randomUUID} from 'node:crypto'

// Prepare still supplies the pinned binaries. Only preview and offline tests are unguarded.
async function session(pid,mode,runtime=globalThis.process) {
  const m=JSON.parse(readFileSync(new URL('./components.json',import.meta.url),'utf8'))
  const dir=join(runtime.env.LOCALAPPDATA,'Codex','wow-alterac-valley','releases',m.tag)
  for(const file of ['scripts/RevivalKeys/Session.mjs','scripts/RevivalKeys/RevivalKeys.exe']){
    if(createHash('sha256').update(readFileSync(join(dir,file))).digest('hex')!==m.files[file])throw Error('Run Prepare to repair components')
  }
  return (await import(pathToFileURL(join(dir,'scripts/RevivalKeys/Session.mjs')).href)).connect(pid,mode)
}
export async function connect(pid,mode='preview'){
  if(!['preview','test'].includes(mode))throw Error('Live input requires controller.profession')
  return session(pid,mode)
}

export function control(sky, window, {thread,previous,recovery,runtime=globalThis.process,foregroundVerified=false,onReview=console.warn,timeout=4500}={}) {
  if(window==null || !Number.isFinite(timeout)||timeout<=0)throw Error('Window and positive timeout required')
  if(typeof onReview!=='function')throw Error('Need review callback')
  const owner=ownership(thread,previous,recovery===true,runtime)
  let reviewTimer
  let state=foregroundVerified===true?'ready':'background',frame,decision,deadline=0,running=false,child,stopTimer,stopping,epoch=0
  const valid=()=>owner.active() && performance.now()<deadline
  function invalidate(){epoch++;frame=decision=undefined;deadline=0;stopChild()}
  function stopChild(){
    clearInterval(stopTimer)
    if(child){const prior=child;child=undefined;stopping=prior.stop().finally(()=>{stopping=undefined})}
    return stopping
  }
  function halt(){clearTimeout(reviewTimer);invalidate();owner.update({halt:true,deadline:0});return stopping}
  function cancelReview(){
    clearTimeout(reviewTimer)
    if(owner.status().deadline)owner.update({deadline:0})
  }
  function expireReview(){
    halt()
    onReview('守点复查到期，已锁住自动输入。按恢复流程核实现况和输入权。')
  }
  function review(at){
    clearTimeout(reviewTimer)
    if(!at)return
    reviewTimer=setTimeout(()=>{
      if(!owner.active() || owner.status().deadline!==at)return
      expireReview()
    },Math.max(0,at-Date.now()))
    reviewTimer.unref()
  }
  function checkDue(){
    const due=owner.status().deadline
    if(due && due<=Date.now() && owner.active())expireReview()
  }
  checkDue()
  if(owner.active())review(owner.status().deadline)
  async function once(method,args={}) {
    if(!owner.owns()||state==='busy'||state==='unknown')throw Error('Stop and reobserve: '+state)
    if(state==='background' && method!=='activate_window')throw Error('Activate first')
    state='busy'
    let timer
    try {
      const expiry=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('No reply: '+method)),timeout)})
      const result=await Promise.race([sky[method]({...args,window}),expiry])
      state='ready'
      return result
    } catch(e) {
      if(/user input was detected in this window; call get_window_state before continuing/i.test(String(e?.message??e))){
        state=method==='activate_window'?'background':'ready'
        cancelReview()
        invalidate()
        throw e
      }
      state='unknown'
      halt()
      throw e
    } finally { clearTimeout(timer) }
  }
  async function capture(){
    checkDue()
    invalidate()
    if(stopping)await stopping
    const mark=epoch,at=performance.now()
    const view=await once('get_window_state',{include_screenshot:true,include_text:false})
    checkDue()
    // Window2 reports a screenshot slot identifier, which can be reused by
    // subsequent captures. Keep that identifier exclusively for native clicks.
    const screenshot=view?.screenshots?.[0]
    const nativeId=screenshot?.id ?? view?.screenshotId
    if(!['number','string'].includes(typeof nativeId) || !nativeId)
      throw Error('Need a screenshot identifier returned by Computer Use')
    const id=screenshot ? randomUUID() : nativeId
    if(mark!==epoch || !['number','string'].includes(typeof id) || !id || id===owner.status().last || performance.now()-at>=10000){
      throw Error('Need fresh screenshot with unique screenshotId')
    }
    owner.update({last:id})
    frame={id,nativeId,at}
    return {...view,screenshotId:id}
  }
  function judge(s={}) {
    checkDue()
    const observed=frame
    invalidate()
    if(s.暂停||s.实体Esc||s.人工交还||s.达标||s.控制异常||s.结果未知||s.无法观察||
      (s.异常提示 && s.阶段!=='结算') || (s.无可执行目标 && s.阶段==='场内' && s.生命==='存活' && s.自动行走!==true))halt()
    if(owner.active() && s.输入==='用户')cancelReview()
    const deny=reason=>Object.freeze({blocked:true,reason})
    if(!owner.active())return Object.freeze({blocked:true,handoff:true,reason:'保持停手，核实恢复授权与现场'})
    if(!observed || s.screenshotId!==observed.id || state!=='ready'||running)return deny('先取本次现场')
    if(s.阶段==='场内' && (typeof s.角色名!=='string'||!s.角色名.trim()||!['奥山','奥特兰克山谷','暗矛群岛','阿拉希盆地','战歌峡谷'].includes(s.战场)))return deny('核实本场角色和战场')
    const m=s.队友消息
    const action=plan({...s,队友消息:m?.screenshotId===observed.id?m:null,新画面:true,
      观察毫秒:observed.at,当前毫秒:performance.now()})
    if(action.blocked && (s.生命==='灵魂'||s.受控===true||s.读条中===true||s.门未开===true))cancelReview()
    if(action.handoff){halt();return action}
    if(action.blocked && s.无可执行目标 && s.输入!=='用户'){halt();return {...action,handoff:true}}
    if(!action.blocked || action.reviewInMs>0){
      checkDue()
      if(!owner.active())return Object.freeze({blocked:true,handoff:true,reason:'保持停手，核实恢复授权与现场'})
      // Input still expires relative to capture. A verified duty review starts
      // its own period; merely capturing another screenshot cannot renew it.
      const due=action.reviewInMs>0 ? Date.now()+action.reviewInMs : 0
      if(due!==owner.status().deadline)owner.update({deadline:due})
      review(due)
      if(!action.blocked){
        deadline=observed.at+10000
        decision={action,id:observed.id,nativeId:observed.nativeId,stopAfter:s.无可执行目标===true && action.toggle==='stop'}
      }
    }
    return action
  }
  function take(action,check,kind,point){
    checkDue()
    if(!decision||decision.action!==action||running||!valid()||state!=='ready'||stopping)throw Error('Fresh decision and input check required')
    const group=decision
    decision=undefined
    if(point && (point.screenshotId!==group.id || !Number.isFinite(point.x)||!Number.isFinite(point.y)))throw Error('Current point required')
    if((action.exit?'exit':action.profession?'profession':'normal')!==kind)throw Error('Wrong action type')
    const next=claim(action,check)
    const mark=epoch
    const canReadback=()=>{
      checkDue()
      return epoch===mark && owner.active() && check()===true && epoch===mark && owner.active()
    }
    return {can:()=>epoch===mark && valid() && next() && epoch===mark && valid(),canReadback,stopAfter:group.stopAfter,nativeId:group.nativeId}
  }
  async function act({ground,middle,keys=[],observe=false,onKey,action},check) {
    const {can,canReadback,stopAfter,nativeId}=take(action,check,'normal',ground||middle)
    if(action.inspect && (ground||middle||keys.length!==1||!/^b$/i.test(keys[0])))throw Error('Only bag inspection allowed')
    if((action.advance && !ground) || ground && middle || !!middle!==!!action.toggle || (action.toggle==='stop' && keys.length))throw Error('Wrong movement')
    running=true
    let sent=false
    try{
      if(ground || middle) {
        if(!can())return
        const {x,y}=ground || middle
        await once('click',{x,y,screenshotId:nativeId,mouse_button:middle?'middle':'right'})
        sent=true
      }
      for(const key of keys) {
        if(!can())break
        await once('press_key',{key})
        sent=true
        onKey?.(key,performance.now())
      }
      // The readback sends no input and must still verify a dispatched action
      // when only its old screenshot's input permit has expired.
      if(observe && (sent ? canReadback() : can()))return await capture()
    } finally {running=false;if(stopAfter)halt()}
  }
  async function text(value,action,check){
    const {can}=take(action,check,'normal')
    if(action.inspect||action.advance||action.toggle||action.skill||typeof value!=='string'||/[\r\n]/.test(value)||(/^\s*\//.test(value)&&!/^\/(?:avstate(?: (?:setup|options|test|test-revived|send))?|avkeys(?: (?:auto|off))?|reload|i .+|instance .+|副本 .+)$/i.test(value)))throw Error('Unsupported command')
    if(can())return once('type_text',{text:value})
  }
  async function ui(point,action,check){
    if(action?.inspect && point?.用途!=='背包')throw Error('Only bag inspection allowed')
    if(!['背包','地图','设置','队列','进场','职业','释放','交互','战场菜单','播报'].includes(point?.用途))throw Error('Expected named UI control')
    if(!point || action?.advance || action?.toggle || action?.exit || action?.profession)throw Error('Expected ordinary UI action')
    const button=point.mouse_button??'left'
    if(button!=='left' && !(button==='right' && point.用途==='交互'))throw Error('Right click requires an interaction control')
    const {can,nativeId}=take(action,check,'normal',point)
    if(can())return once('click',{x:point.x,y:point.y,screenshotId:nativeId,mouse_button:button})
  }
  async function exit(point,action,check){
    if(point?.用途!=='离场' || action?.exit!=='result')throw Error('Verified match result required for exit')
    const {can,nativeId}=take(action,check,'exit',point)
    if(can())return once('click',{x:point.x,y:point.y,screenshotId:nativeId,mouse_button:'left'})
  }
  async function profession(pid,action,check){
    const {can}=take(action,check,'profession')
    if(!Number.isInteger(pid)||pid<=0)throw Error('Expected game PID')
    if(!can())return
    running=true
    try{
      child=await session(pid,'run',runtime)
      const verify=()=>{try{if(!can())stopChild()}catch{stopChild()}}
      stopTimer=setInterval(verify,50)
      verify()
      if(!child){await stopping;return}
      const ready=await child.waitReady()
      if(can())return ready
      await stopChild()
    }catch(e){await stopChild();throw e}finally{running=false}
  }
  async function close(transfer=false){
    if(running||state==='busy')throw Error('Wait for current operation to finish')
    if(transfer)clearTimeout(reviewTimer)
    else cancelReview()
    invalidate()
    await stopping
    owner.release(transfer)
  }
  async function interrupt(){cancelReview();invalidate();await stopping}
  function resume({授权恢复,现场可执行,screenshotId}={}){
    if(!frame || frame.id!==screenshotId || performance.now()-frame.at>=10000 || 授权恢复!==true || 现场可执行!==true || !owner.status().halt)throw Error('Verify recovery first')
    owner.update({halt:false})
  }
  return {act,ui,interrupt,observe:capture,plan:judge,exit,profession,close,resume,halt,
    activate:()=>{invalidate();return once('activate_window')},
    key:(key,action,check)=>act({keys:[key],action},check),text,status:()=>state,record:owner.status}
}

export async function execute(c, action, {ground,middle,bindings,canContinue,onKey}) {
  const {advance,skill,toggle,blocked}=action
  if (blocked || (!advance && !skill && !toggle)) return
  if (toggle && !middle) throw Error('Missing middle-click point')
  if (advance && !ground) throw Error('Missing ground')
  if (skill && !bindings?.[skill]) throw Error('Missing binding: '+skill)
  return c.act({action,middle:toggle ? middle : undefined,ground:advance ? ground : undefined, keys:skill ? [bindings[skill]] : [],
    observe:true,onKey},canContinue)
}
