import {claim,plan} from './next.mjs'
import {ownership} from './ownership.mjs'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'

// Prepare still supplies the pinned binaries. Only preview and offline tests are unguarded.
async function session(pid,mode) {
  const m=JSON.parse(readFileSync(new URL('./components.json',import.meta.url),'utf8'))
  const dir=join(process.env.LOCALAPPDATA,'Codex','wow-alterac-valley','releases',m.tag)
  for(const file of ['scripts/RevivalKeys/Session.mjs','scripts/RevivalKeys/RevivalKeys.exe']){
    if(createHash('sha256').update(readFileSync(join(dir,file))).digest('hex')!==m.files[file])throw Error('Run Prepare to repair components')
  }
  return (await import(pathToFileURL(join(dir,'scripts/RevivalKeys/Session.mjs')).href)).connect(pid,mode)
}
export async function connect(pid,mode='preview'){
  if(!['preview','test'].includes(mode))throw Error('Live input requires controller.profession')
  return session(pid,mode)
}

export function control(sky, window, {thread,previous,recovery,onReview=console.warn,timeout=4500}={}) {
  if(window==null || !Number.isFinite(timeout)||timeout<=0)throw Error('Window and positive timeout required')
  if(typeof onReview!=='function')throw Error('Need review callback')
  const owner=ownership(thread,previous,recovery===true)
  let reviewTimer
  let state='background',frame,decision,deadline=0,running=false,child,stopTimer,stopping,epoch=0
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
  function review(at){
    clearTimeout(reviewTimer)
    if(!at)return
    reviewTimer=setTimeout(()=>{
      if(!owner.active() || owner.status().deadline!==at)return
      halt()
      onReview('守点未在期限内完成复查，已停止自动输入，请立即交还。')
    },Math.max(0,at-Date.now()))
    reviewTimer.unref()
  }
  function checkDue(){
    const due=owner.status().deadline
    if(due && due<=Date.now() && owner.active())halt()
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
      state='unknown'
      halt()
      throw e
    } finally { clearTimeout(timer) }
  }
  async function capture(){
    invalidate()
    if(stopping)await stopping
    const mark=epoch,at=performance.now()
    const view=await once('get_window_state',{include_screenshot:true,include_text:false})
    const id=view?.screenshotId
    if(mark!==epoch || !['number','string'].includes(typeof id) || !id || id===owner.status().last || performance.now()-at>=10000){
      throw Error('Need fresh screenshot with unique screenshotId')
    }
    owner.update({last:id})
    frame={id,at}
    return view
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
    if(!action.blocked){
      deadline=observed.at+10000
      const due=action.reviewInMs==null ? 0 : Date.now()+Math.max(0,deadline-performance.now())
      if(due!==owner.status().deadline)owner.update({deadline:due})
      review(due)
      decision={action,id:observed.id,stopAfter:s.无可执行目标===true && action.toggle==='stop'}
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
    return {can:()=>epoch===mark && valid() && next() && epoch===mark && valid(),stopAfter:group.stopAfter}
  }
  async function act({ground,middle,keys=[],observe=false,onKey,action},check) {
    const {can,stopAfter}=take(action,check,'normal',ground||middle)
    if(action.inspect && (ground||middle||keys.length!==1||!/^b$/i.test(keys[0])))throw Error('Only bag inspection allowed')
    if((action.advance && !ground) || ground && middle || !!middle!==!!action.toggle || (action.toggle==='stop' && keys.length))throw Error('Wrong movement')
    running=true
    try{
      if(ground || middle) {
        if(!can())return
        const {x,y,screenshotId}=ground || middle
        await once('click',{x,y,screenshotId,mouse_button:middle?'middle':'right'})
      }
      for(const key of keys) {
        if(!can())return
        await once('press_key',{key})
        onKey?.(key,performance.now())
      }
      if(observe && can())return await capture()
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
    const {can}=take(action,check,'normal',point)
    if(can())return once('click',{x:point.x,y:point.y,screenshotId:point.screenshotId,mouse_button:'left'})
  }
  async function exit(point,action,check){
    const menu=point?.用途==='战场菜单' && action?.exit==='named'
    if(!menu && point?.用途!=='离场')throw Error('Exit control required')
    const {can}=take(action,check,'exit',point)
    if(can())return once('click',{x:point.x,y:point.y,screenshotId:point.screenshotId,mouse_button:menu?'right':'left'})
  }
  async function profession(pid,action,check){
    const {can}=take(action,check,'profession')
    if(!Number.isInteger(pid)||pid<=0)throw Error('Expected game PID')
    if(!can())return
    running=true
    try{
      child=await session(pid,'run')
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
