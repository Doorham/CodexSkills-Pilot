import assert from 'node:assert/strict'
import {plan,namedReport} from './next.mjs'
import {execute,control as create} from './control.mjs'
function control(sky,id,opts){
  const c=create(sky,id,{战场:'暗矛群岛',需要准备:true,...opts})
  const receive=()=>{
    const {ticket,documents}=c.guides()
    assert.ok(documents.every(d=>d.text.length>0))
    c.confirmGuides(ticket)
  }
  receive()
  return {...c,plan(f){
    const a=c.plan(f)
    if(a.blocked && c.guides().ticket){receive();return c.plan(f)}
    return a
  }}
}
const base={运行:true,输入:'空闲',新画面:true,阶段:'场内',生命:'存活',职业准备:'可行动'}
const travel={职责:'推进',对象:'旗座',现场依据:'通路可达',起跑可直达:true}
const hold={...travel,防守仍有效:true,职责:'守点',目标已到:true,复查条件:'敌人接近旗座',观察毫秒:100,当前毫秒:100}
const outside={阶段:'场外',允许续排:true,背包已核:true,准备完成:true,队列:'有效邀请',声音:{复活音:true},限制解除:true,战场:'暗矛群岛'}
const p=x=>plan({...base,...x})
const blocked=x=>assert.equal(p(x).blocked,true,JSON.stringify(x))
for (const 战场 of ['暗矛群岛','阿拉希盆地','奥特兰克山谷','战歌峡谷']){
 blocked({战场,目标已到:true})
 blocked({战场,卡位:true})
 blocked({...hold,战场,只有重复画面:true})
 assert.equal(p({战场,无法观察:true,新画面:false}).handoff,true)
 assert.equal(p({...travel,战场,无可执行目标:true,自动行走:true,直行安全:true}).toggle,'stop')
 blocked({...travel,战场,目标已到:true})
 assert.equal(p({...travel,战场}).advance,true)
 assert.equal(p({...travel,战场,观察毫秒:100,当前毫秒:8864}).inputInMs,1236)
 assert.equal(p({...hold,战场}).reviewInMs,10000)
 const lateReview=p({...hold,战场,当前毫秒:8864})
 assert.equal(lateReview.inputInMs,1236)
 assert.equal(lateReview.reviewInMs,10000)
 for(const x of [{防守仍有效:false},{防守仍有效:undefined},{目标已到:undefined},{当前毫秒:10100},{当前毫秒:99},{当前毫秒:NaN},{复查条件:''},{现场依据:''},{对象:''},{战况变化:true},{新画面:false,实时状态:true},{无法观察:true},{无可执行目标:true}]) blocked({...hold,战场,...x})
}
for(const x of [{暂停:true},{实体Esc:true},{输入:'用户'},{达标:true},{人工交还:true},{控制异常:true},{异常提示:true},{生命:'灵魂'},{受控:true},{读条中:true},{暗矛联盟出口:'已顶门'}]) blocked({...travel,...x})
assert.equal(p({...hold,无可执行目标:true}).handoff,true)
assert.equal(p({...hold,自动行走:true}).toggle,'stop')
assert.equal(p({...hold,生命:'死亡'}).reason,'释放并确认落点')
assert.equal(p({...hold,触发离场:true}).exit,undefined)
assert.match(p({阶段:'结算',异常提示:true,screenshotId:1,结算回读:{标题:'联盟获胜',按钮:'离开比赛',screenshotId:1,x:1,y:1}}).reason,/正常离场/)
assert.match(p({...travel,位移失败:true}).reason,/改选/)
assert.equal(p({...travel,位移失败:true}).advance,true)
assert.equal(p({...travel,位移失败:true,起跑可直达:false}).advance,false)
const underAttack={...travel,威胁:true,职业准备:'界面萨满',盾:false,狼:false,冷却结束:true,移动中:false}
for(const 战场 of ['暗矛群岛','阿拉希盆地','战歌峡谷','奥特兰克山谷']){
 const field={...underAttack,战场}
 for(const 职责 of ['战斗','交战'])blocked({...field,职责})
 for(const 职业 of ['SHAMAN','萨满祭司','萨满']){
   for(const 职业准备 of ['可行动','手动补项','自动识别','']){
     assert.equal(p({...field,职业,职业准备}).skill,'盾')
   }
 }
 for(const flags of [{},{镜头需重定位:true},{位移失败:true},{起跑可直达:true},{职业准备:'可行动',职业:'萨满'}]){
   const shield=p({...field,...flags})
   assert.equal(shield.skill,'盾')
   assert.equal(shield.advance,undefined)
   assert.equal(shield.camera,undefined)
   assert.equal(shield.toggle,undefined)
 }
 assert.equal(p({...field,盾:true,狼:false,补盾后毫秒:2000}).skill,'狼')
 assert.equal(p({...field,盾:true,狼:true}).advance,true)
}
const cameraState={...travel,战场:'奥特兰克山谷',镜头需重定位:true,自动行走:false,移动中:false}
assert.equal(p(cameraState).camera,true)
assert.equal(p({...cameraState,自动行走:true}).toggle,'stop')
for(const x of [{移动中:true},{移动中:undefined},{自动行走:undefined},{暂停:true},{实体Esc:true},{输入:'用户'},{人工交还:true},{读条中:true},{受控:true},{生命:'灵魂'},{无可执行目标:true}]){
 assert.notEqual(p({...cameraState,...x}).camera,true)
}
assert.equal(p({...travel,职业准备:'界面萨满',盾:false}).skill,'盾')
blocked({...travel,职业准备:'界面萨满',盾:undefined,狼:true})
assert.equal(p({...travel,职业准备:'界面萨满',盾:false,狼:true}).skill,'盾')
assert.equal(p({职业准备:'界面萨满',盾:false,门未开:true}).skill,'盾','class prep also applies while the gate is closed')

for (const ms of [1999,2000]) assert.equal(p({...travel,职业准备:'界面萨满',盾:true,狼:false,冷却结束:true,补盾后毫秒:ms}).skill,ms===2000?'狼':undefined)
for(const 队列 of ['有效邀请','空','已排']){
 for(const 限制解除 of [false,undefined])blocked({...outside,队列,限制解除})
 blocked({...outside,队列,背包已核:false})
}
blocked({...outside,快捷设置:'待补核'})
assert.match(p(outside).reason,/接受/)
assert.match(p({...outside,队列:'空'}).reason,/入队/)
assert.doesNotMatch(p({...outside,声音:{}}).reason,/接受/)
const verifiedVisual={采集不可用:true,回显替代授权:true,复活回显:true}
for(const 战场 of ['暗矛群岛','阿拉希盆地','战歌峡谷','奥特兰克山谷','奥山']){
 const 声音={...verifiedVisual,接收状态:'test'}
 assert.match(p({...outside,战场,声音}).reason,/接受/)
 for(const name of Object.keys(verifiedVisual)){
   assert.doesNotMatch(p({...outside,战场,声音:{...声音,[name]:false}}).reason,/接受/)
 }
 blocked({...outside,战场,声音,暂停:true})
 blocked({...outside,战场,声音,限制解除:false})
}
for(const 接收状态 of [undefined,'queued','unknown']){
 assert.doesNotMatch(p({...outside,战场:'奥山',声音:{...verifiedVisual,接收状态}}).reason,/接受/)
}
const withoutVisualAuthorization=p({...outside,战场:'奥山',声音:{采集不可用:true,复活回显:true,接收状态:'test',已测:true}})
assert.equal(withoutVisualAuthorization.blocked,true)
assert.doesNotMatch(withoutVisualAuthorization.reason,/reload/)
await execute({act(){assert.fail('blocked input')}},{blocked:true,advance:true,skill:'盾'}, {})

import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {connect} from './control.mjs'
const report={队友:true,本人发言:false,本场新消息:true,明确指认:true,目标全名:'明月',正文:'明月在挂机'}
const world={...base,...travel,职业:'德鲁伊',角色名:'明月',战场:'暗矛群岛'}
assert.equal(p({...world,点名后待交战:true,队友消息:report}).advance,true)
for(const 战场 of ['暗矛群岛','阿拉希盆地','战歌峡谷','奥特兰克山谷']){
 const judge=m=>plan({...world,战场,触发离场:true,队友消息:m})
 for(const 正文 of ['疑似脚本队','咱们这边就是挂机的太多','这些进来的都是脚本','萨满挂机','明月','明月是脚本吗','明月挂机？','明月不是机器人','小明月挂机','明月光挂机','明月，别人挂机','明月-他服挂机','他说“明月挂机”','明月可能挂机','[明月]：你们都是脚本','明月 别挂机','明月，举报他们挂机']){
  const a=judge({...report,正文})
  assert.equal(a.exit,undefined,正文)
  assert.equal(a.advance,true,正文)
  assert.equal(namedReport({...world,队友消息:{...report,正文}}),false,正文)
 }
 for(const msg of [undefined,{}, {...report,队友:false},{...report,本人发言:true},{...report,目标全名:'小明月'},{...report,本场新消息:false},{...report,明确指认:false}])assert.equal(judge(msg).exit,undefined)
 for(const 正文 of ['明月在挂机','明月就是机器人','[明月] 开脚本','举报明月使用脚本！']){
   const action=judge({...report,正文})
   assert.equal(action.exit,undefined)
   assert.equal(namedReport({...world,队友消息:{...report,正文}}),true)
   assert.equal(action.advance,true)
   assert.equal(action.seekCombat,undefined)
   const combat=plan({...world,战场,职责:'交战',对象:'敌方玩家',现场依据:'敌方正在争旗',队友消息:{...report,正文}})
   assert.equal(combat.exit,undefined)
   assert.equal(combat.blocked,true)
 }
 for(const x of [{暂停:true},{输入:'用户'},{人工交还:true},{异常提示:true},{控制异常:true},{只有重复画面:true}])assert.equal(plan({...world,战场,...x,队友消息:report}).exit,undefined)
}
blocked({...world,暗矛联盟出口:'已开'})
blocked({...world,观察毫秒:1,当前毫秒:10001})
blocked({...world,只有重复画面:true})
assert.equal(p({...world,触发离场:'否'}).advance,true)
assert.equal(p({...world,暗矛联盟出口:'已开',阵营:'联盟',门未开:false}).blocked,undefined)
await assert.rejects(connect(1,'run'))
await assert.rejects(connect(1,'preview',{}),/Explicit LOCALAPPDATA/)
const dir=mkdtempSync(join(tmpdir(),'av-guard-'))
const old=process.env.LOCALAPPDATA
process.env.LOCALAPPDATA=dir
try{
 await assert.rejects(connect(1,'preview',{env:{LOCALAPPDATA:dir}}),error=>error.code==='ENOENT' && error.path.startsWith(dir))
 const events=[]
 let seq=0
 const sky={activate_window(){},press_key({key}){events.push(key)},type_text(){assert.fail()},click({mouse_button}){events.push(mouse_button)},get_window_state(){return {screenshotId:'s'+(++seq)}}}
 const ok=()=>true
 const c=control(sky,1,{thread:'old'})
 const observe=async(x={})=>c.plan({...world,起跑可直达:false,...await c.observe(),...x})
 const other=(script,pass=true)=>{
   const p=spawnSync(process.execPath,['--input-type=module','-e',
     "import {control} from '"+new URL('./control.mjs',import.meta.url).href+"';import assert from 'node:assert/strict';"+script],{encoding:'utf8',timeout:5000})
   assert.equal(p.error,undefined)
   if(pass)assert.equal(p.status,0,p.stderr)
   else {assert.equal(p.status,1);assert.match(p.stderr,/owns input|thread ID required/)}
 }
 await c.activate()
 other("control({},1,{thread:'new'})",false)
 await assert.rejects(c.key('f',undefined,ok))
 await assert.rejects(c.key('f',p(world),ok))
 await assert.rejects(c.key('f',c.plan({...world,screenshotId:'old'}),ok))
 await assert.rejects(c.text('/leavebattlefield',await observe(),ok))
 await assert.rejects(c.ui({用途:'离场',x:0,y:1,screenshotId:'s'+(seq+1)},await observe(),ok))
 await assert.rejects(c.key('x',await observe({...outside,核对背包:true,背包已核:false}),ok))
 const readied=await observe()
 await c.interrupt()
 await assert.rejects(c.key('x',readied,ok))
 const prev=await observe()
 await c.observe()
 await assert.rejects(c.key('f',prev,ok))
 const valid=await observe()
 await c.act({action:valid,keys:['w','d']},()=>events.length===0)
 await assert.rejects(c.key('x',valid,ok))
 await assert.rejects(c.act({action:await observe(),ground:{screenshotId:'bad',x:1,y:1}},ok))
 const point=()=>({用途:'离场',screenshotId:'s'+seq,x:1,y:1})
 const move=await observe(travel)
 await execute(c,move,{ground:point(),canContinue:ok})
 const wrong=await observe({队友消息:{...report,screenshotId:'old'}})
 await assert.rejects(c.exit(point(),wrong,ok))
 const reported=await observe({队友消息:{...report,screenshotId:'s'+(seq+1)}})
 assert.equal(reported.seekCombat,undefined)
 assert.equal(reported.blocked,undefined)
 await assert.rejects(c.exit(point(),reported,ok))
 const exit=await observe({阶段:'结算',结算回读:{标题:'联盟获胜',按钮:'离开比赛',screenshotId:'s'+(seq+1),x:1,y:1}})
 await c.exit(point(),exit,ok)
 await assert.rejects(c.exit(point(),exit,ok))
 assert.deepEqual(events,['w','right','left'])
 assert.equal((await observe({输入:'用户'})).blocked,true)
 assert.equal((await observe()).blocked,undefined)
 const hand=await observe({无可执行目标:true})
 assert.equal(hand.handoff,true)
 await assert.rejects(c.observe(),/suspended/)
 await c.close(true)
 other("control({},1,{thread:'new'})",false)
 other(String.raw`
   let i=0
   const c=control({activate_window(){},get_window_state(){return {screenshotId:'new'+(++i)}},press_key(){throw Error('Unexpected input')}},1,{thread:'new',previous:'old',战场:'暗矛群岛'})
   c.confirmGuides(c.guides().ticket)
   await assert.rejects(c.activate(),/suspended/)
   c.authorizeObservation({stopId:c.record().stopId,用户明确恢复:true,恢复消息ID:'user1'})
   await c.activate()
   assert.equal(c.record().halt,true)
   assert.equal(c.plan({运行:true,输入:'空闲',战场:'暗矛群岛',阶段:'结算',...await c.observe()}).blocked,true)
   assert.throws(()=>c.resume({旧调用已结束:true,结果已核实:true,故障已解除:true,输入空闲:true,原授权有效:true,授权恢复:true,现场可执行:true,screenshotId:'stale'}))
   const v=await c.observe()
   c.resume({...v,旧调用已结束:true,结果已核实:true,故障已解除:true,输入空闲:true,原授权有效:true,授权恢复:true,现场可执行:true})
   assert.equal(c.plan({...v,运行:true,输入:'空闲',战场:'暗矛群岛',阶段:'结算',结算回读:{标题:'联盟获胜',按钮:'离开比赛',screenshotId:v.screenshotId,x:1,y:1}}).exit,'result')
   c.plan({暂停:true})
   await c.close(true)
 `)
 await assert.rejects(c.activate())
 const d=control(sky,1,{thread:'third',previous:'new'})
 assert.equal(d.record().halt,true)
 await assert.rejects(d.observe(),/suspended/)
 d.authorizeObservation({stopId:d.record().stopId,用户明确恢复:true,恢复消息ID:'user2'})
 await d.activate()
 const view=await d.observe()
 d.resume({...view,旧调用已结束:true,结果已核实:true,故障已解除:true,输入空闲:true,原授权有效:true,授权恢复:true,现场可执行:true})
 const a=d.plan({...view,...world,...hold})
 assert.ok(a.reviewInMs>0 && a.reviewInMs<=10000)
 const due=d.record().deadline
 await d.close(true)
 const e=control(sky,1,{thread:'fourth',previous:'third'})
 assert.equal(e.record().deadline,due)
 await e.activate()
 await assert.rejects(e.key('x',a,ok))
 await e.close(true)
 const real=Date.now
 try{
   Date.now=()=>due+1
   const overdue=control(sky,1,{thread:'fifth',previous:'fourth'})
   assert.equal(overdue.record().halt,true)
   await overdue.close()
 }finally{Date.now=real}
 const slotClicks=[],slotKeys=[],slotTexts=[],slotDrags=[],slotScrolls=[]
 let slotCaptures=0
 const slotSky={
   activate_window(){},
   get_window_state(){slotCaptures++;return {screenshots:[{id:'screenshot-0',width:1920,height:1080}]}},
   click(args){slotClicks.push(args)},
   press_key(args){slotKeys.push(args.key)},
   type_text(args){slotTexts.push(args.text)},
   drag(args){slotDrags.push(args)},
   scroll(args){slotScrolls.push(args)}
 }
 const slots=control(slotSky,1,{thread:'slots',runtime:{env:{LOCALAPPDATA:dir}}})
 assert.equal(slots.record().pid,null)
 await slots.activate()
 const first=await slots.observe()
 slots.resume({...first,旧调用已结束:true,结果已核实:true,故障已解除:true,输入空闲:true,原授权有效:true,授权恢复:true,现场可执行:true})
 outside.声音={轮次:slots.beginSignals({背景声音:true,采集已启动:true}),复活音:true,复活回显:true,发令后新证据:true}
 outside.快捷设置='已确认'
 const firstAction=slots.plan({...base,...outside,...await slots.observe()})
 const second=await slots.observe()
 const secondAction=slots.plan({...base,...outside,...second,设置回读:{screenshotId:second.screenshotId,四项已核实:true}})
 assert.notEqual(first.screenshotId,second.screenshotId)
 await assert.rejects(slots.ui({用途:'进场',x:1,y:2,screenshotId:first.screenshotId},secondAction,ok))
 await assert.rejects(slots.ui({用途:'进场',x:1,y:2,screenshotId:first.screenshotId},firstAction,ok))
 const third=await slots.observe()
 const thirdAction=slots.plan({...base,...outside,...third})
 await slots.ui({用途:'进场',x:1,y:2,screenshotId:third.screenshotId},thirdAction,ok)
 assert.equal(slotClicks.length,1)
 assert.equal(slotClicks[0].screenshotId,'screenshot-0')
 await assert.rejects(slots.ui({用途:'进场',x:1,y:2,screenshotId:third.screenshotId},thirdAction,ok))
 const fourth=await slots.observe()
 const fourthAction=slots.plan({...base,...outside,队列:'空',...fourth})
 await slots.ui({用途:'交互',mouse_button:'right',x:1,y:2,screenshotId:fourth.screenshotId},fourthAction,ok)
 assert.equal(slotClicks[1].mouse_button,'right')
 assert.equal(slotClicks[1].screenshotId,'screenshot-0')
 const fifth=await slots.observe()
 const beforeReadback=slotCaptures
 const fifthAction=slots.plan({...base,...outside,...fifth})
 const afterClick=await slots.ui({用途:'进场',x:1,y:2,screenshotId:fifth.screenshotId},fifthAction,ok,{observe:true})
 assert.equal(slotCaptures,beforeReadback+1)
 assert.notEqual(afterClick.screenshotId,fifth.screenshotId)
 const command=slots.plan({...base,...outside,...afterClick,声音:{}})
 const afterText=await slots.text('/avstate test-revived',command,ok,{observe:true})
 assert.equal(slotCaptures,beforeReadback+2)
 assert.deepEqual(slotTexts,['/avstate test-revived'])
 const keyAction=slots.plan({...base,...outside,...afterText,背包已核:false,核对背包:true})
 const afterKey=await slots.key('B',keyAction,ok,{observe:true})
 assert.equal(slotCaptures,beforeReadback+3)
 assert.deepEqual(slotKeys,['B'])
 const resultAction=slots.plan({...base,...afterKey,战场:'暗矛群岛',阶段:'结算',结算回读:{标题:'部落获胜',按钮:'离开比赛',screenshotId:afterKey.screenshotId,x:1,y:2}})
 const afterExit=await slots.exit({用途:'离场',x:1,y:2,screenshotId:afterKey.screenshotId},resultAction,ok,{observe:true})
 assert.equal(slotCaptures,beforeReadback+4)
 assert.ok(afterExit.screenshotId)
 const nextAction=slots.plan({...base,...outside,...afterExit})
 const sentBefore=slotClicks.length
 assert.equal(await slots.ui({用途:'进场',x:1,y:2,screenshotId:afterExit.screenshotId},nextAction,()=>slotClicks.length===sentBefore,{observe:true}),undefined)
 assert.equal(slotClicks.length,sentBefore+1)
 assert.equal(slotCaptures,beforeReadback+4,'readback respects interruption')
 const cameraPoint=view=>({用途:'镜头旋转',screenshotId:view.screenshotId,x:1,y:2,toX:1,toY:5})
 const cameraPlan=view=>slots.plan({...world,...cameraState,...view})
 const cameraFrame=await slots.observe()
 const wrongCameraAction=cameraPlan(cameraFrame)
 await assert.rejects(slots.camera(cameraPoint(afterExit),wrongCameraAction,ok))
 assert.equal(slotDrags.length,0)
 const wrongKindFrame=await slots.observe()
 const wrongKind=cameraPlan(wrongKindFrame)
 await assert.rejects(slots.key('f',wrongKind,ok),/Wrong action type/)
 const outsideCamera=await slots.observe()
 const outsideCameraAction=cameraPlan(outsideCamera)
 await assert.rejects(slots.camera({...cameraPoint(outsideCamera),toY:1080},outsideCameraAction,ok),/outside current screenshot/)
 assert.equal(slotDrags.length,0)
 const freshCamera=await slots.observe()
 const cameraAction=cameraPlan(freshCamera)
 const beforeCamera=slotCaptures
 const afterCamera=await slots.camera(cameraPoint(freshCamera),cameraAction,ok)
 assert.equal(slotCaptures,beforeCamera+1)
 assert.deepEqual(slotDrags,[{from_x:1,from_y:2,to_x:1,to_y:5,screenshotId:'screenshot-0',window:1}])
 await assert.rejects(slots.camera(cameraPoint(freshCamera),cameraAction,ok))
 const zoomAction=cameraPlan(afterCamera)
 const afterZoom=await slots.camera({用途:'镜头缩放',x:1,y:2,scrollY:120,screenshotId:afterCamera.screenshotId},zoomAction,ok)
 assert.equal(slotCaptures,beforeCamera+2)
 assert.deepEqual(slotScrolls,[{x:1,y:2,scrollX:0,scrollY:120,screenshotId:'screenshot-0',window:1}])
 const cancelledCamera=cameraPlan(afterZoom)
 assert.equal(await slots.camera(cameraPoint(afterZoom),cancelledCamera,()=>false),undefined)
 assert.equal(slotDrags.length,1)
 assert.equal(slotCaptures,beforeCamera+2)
 const shieldView=await slots.observe()
 const bindings={盾:'F',狼:'F1'}
 const readback=(view,盾,狼,extra={})=>({screenshotId:view.screenshotId,盾,狼,冷却结束:true,...extra})
 const shieldAction=slots.plan({...world,...underAttack,...shieldView,职业:'萨满',职业键位:bindings,职业回读:readback(shieldView,false,false)})
 assert.equal(shieldAction.advance,undefined)
 assert.equal(shieldAction.skill,'盾')
 const afterShield=await slots.key('F',shieldAction,ok,{observe:true})
 assert.ok(afterShield.screenshotId)
 assert.deepEqual(slotKeys,['B','F'])
 await slots.close()
 const realPerformance=globalThis.performance,realNow=Date.now
 let mono=1000,captures=0,clicks=0,reviews=0,captureElapsed=0
 const wall=realNow()
 const clockSky={
   activate_window(){},
   get_window_state(){captures++;mono+=captureElapsed;return {screenshots:[{id:'screenshot-0'}]}},
   click(){clicks++;mono+=1300},
   press_key(){assert.fail('Expired decision sent input')}
 }
 globalThis.performance={now:()=>mono}
 Date.now=()=>wall+mono
 try{
   const guard=control(clockSky,1,{thread:'review-clock',onReview:()=>reviews++})
   try{
     await guard.activate()
     const first=await guard.observe()
     mono+=8764
     const action=guard.plan({...world,...hold,...first,查看地图:true,看图授权:true})
     assert.equal(action.inputInMs,1236)
     assert.equal(action.reviewInMs,10000)
     const due=guard.record().deadline
     assert.equal(due,Date.now()+10000)
     const result=await guard.ui({用途:'地图',x:1,y:1,screenshotId:first.screenshotId},action,ok,{observe:true})
     assert.ok(result?.screenshotId)
     assert.equal(clicks,1)
     assert.equal(captures,2)
     assert.equal(guard.record().deadline,due,'readback alone cannot renew duty')
     assert.equal(guard.record().halt,false)
     await assert.rejects(guard.key('f',action,ok))
     const reviewed=guard.plan({...world,...hold,...result})
     assert.equal(reviewed.reviewInMs,10000)
     assert.equal(guard.record().deadline,Date.now()+10000)
     assert.ok(guard.record().deadline>due)
     const fresh=await guard.observe()
     mono+=5000
     const late=guard.plan({...world,...hold,...fresh})
     assert.equal(late.inputInMs,5000)
     const nextDue=guard.record().deadline
     mono+=5001
     await assert.rejects(guard.key('f',late,ok))
     assert.equal(guard.record().halt,false,'input expiry alone is not a review failure')
     const pending=await guard.observe()
     assert.equal(guard.record().deadline,nextDue)
     mono+=5000
     const overdue=guard.plan({...world,...hold,...pending})
     assert.equal(overdue.handoff,true)
     assert.equal(guard.record().halt,true)
     assert.equal(reviews,1)
     const recoveryView=await guard.observe()
     guard.resume({...recoveryView,旧调用已结束:true,结果已核实:true,故障已解除:true,输入空闲:true,原授权有效:true,授权恢复:true,现场可执行:true})
     assert.equal(guard.plan({...world,...hold,...recoveryView}).blocked,undefined)
     assert.equal(guard.record().halt,false)
     const waitingView=await guard.observe()
     mono+=100
     const waiting=guard.plan({...world,...hold,...waitingView,职业:'萨满',职业准备:'界面萨满',职业回读:readback(waitingView,'闪电之盾',false,{冷却结束:false})})
     assert.equal(waiting.blocked,true)
     assert.equal(waiting.reviewInMs,10000,'verified duty still counts while a skill cannot be cast')
     assert.equal(guard.record().deadline,Date.now()+10000)
     await assert.rejects(guard.key('f',waiting,ok))
     captureElapsed=10000
     await assert.rejects(guard.observe(),/fresh screenshot/)
     assert.equal(guard.record().halt,true,'a capture reaching the review deadline cannot save it')
     assert.equal(reviews,2)
   }finally{await guard.close()}
   const spells=[]
   const caster=control({
     activate_window(){},
     get_window_state(){return {screenshots:[{id:'screenshot-0'}]}},
     press_key({key}){spells.push(key)},
     click({mouse_button}){spells.push(mouse_button)}
   },1,{thread:'life-clock'})
   try{
     await caster.activate()
     let view=await caster.observe()
     if(caster.record().halt)caster.resume({...view,旧调用已结束:true,结果已核实:true,故障已解除:true,输入空闲:true,原授权有效:true,授权恢复:true,现场可执行:true})
     const shaman={...world,职业:'萨满',职业准备:'界面萨满',职业键位:bindings,起跑可直达:false,补盾后毫秒:60000}
     const judge=(view,盾,狼,extra={})=>caster.plan({...shaman,...view,职业回读:readback(view,盾,狼),...extra})
     const fresh=async (盾,狼,extra)=>judge(await caster.observe(),盾,狼,extra)
     const stale=readback(view,'闪电之盾',true)
     const release=caster.plan({...shaman,...view,生命:'死亡'})
     assert.match(release.reason,/释放/)
     await assert.rejects(caster.key('F1',release,ok),/Wrong action type/)
     view=await caster.observe()
     const death=caster.plan({...shaman,...view,生命:'死亡'})
     await caster.ui({用途:'释放',x:1,y:2,screenshotId:view.screenshotId},death,ok)
     assert.deepEqual(spells.splice(0),['left'])
     assert.equal((await fresh(false,false,{生命:'灵魂'})).blocked,true)
     const revived=await fresh(false,false,{本次实际复活:true,职业准备:'可行动',职业回读:stale,盾:true,狼:true,起跑可直达:true})
     assert.equal(revived.blocked,true,'previous life buff flags cannot authorize movement')
     for(const shield of [true,'水之护盾','大地之盾',undefined]){
       assert.equal((await fresh(shield,false)).blocked,true)
     }
     for(const mode of ['可行动','手动补项','萨满','','界面萨满']){
       const shield=await fresh(false,false,{职业准备:mode})
       assert.equal(shield.skill,'盾')
       await assert.rejects(caster.key('F1',shield,ok),/does not match/)
     }
     await assert.rejects(caster.key('F',await fresh(false,false,{职业键位:undefined}),ok),/distinct/)
     await assert.rejects(caster.key('F',await fresh(false,false,{职业键位:{盾:'F',狼:'f'}}),ok),/distinct/)
     await assert.rejects(caster.act({action:await fresh(false,false),keys:['F','F1']},ok),/Only one/)
     view=await caster.observe()
     await assert.rejects(caster.ui({用途:'职业',技能:'水之护盾',x:1,y:2,screenshotId:view.screenshotId},judge(view,false,false),ok),/matching/)
     assert.deepEqual(spells,[])
     const freshShield=await fresh(false,false)
     assert.equal(freshShield.skill,'盾','previous life cannot block a new shield')
     view=await execute(caster,freshShield,{bindings,canContinue:ok})
     assert.match(judge(view,false,false).reason,/核实补盾结果/)
     mono+=1999
     assert.match((await fresh('闪电之盾',false)).reason,/等足两秒/)
     mono++
     const wolf=await fresh('闪电之盾',false)
     assert.equal(wolf.skill,'狼','cooldown uses the current actual input')
     view=await execute(caster,wolf,{bindings,canContinue:ok})
     assert.equal(judge(view,'闪电之盾',true,{起跑可直达:true}).advance,true)
     const ready=()=>fresh('闪电之盾',true)
     for(const key of ['Tab','Shift+Tab','F1','1']){
       await assert.rejects(caster.key(key,await ready(),ok),/selection|navigation/)
     }
     view=await caster.observe()
     const target={用途:'交互',mouse_button:'right',x:1,y:2,screenshotId:view.screenshotId,对象类型:'敌方'}
     await assert.rejects(caster.ui(target,judge(view,'闪电之盾',true),ok),/non-hostile/)
     const expiredShield=await fresh(false,true)
     assert.equal(expiredShield.skill,'盾','a confirmed shield can be replenished on expiry')
     view=await caster.key('F',expiredShield,ok,{observe:true})
     assert.match(judge(view,false,true).reason,/核实补盾结果/)
     view=await caster.observe()
     const retry=judge(view,false,true,{职业回读:readback(view,false,true,{补盾失败已核实:true})})
     assert.equal(retry.skill,'盾')
     assert.deepEqual(spells,['F','F1','F'])
     const afterRevived=await fresh(false,false,{本次实际复活:true,职业准备:'可行动'})
     assert.equal(afterRevived.skill,'盾')
     view=await caster.key('F',afterRevived,ok,{observe:true})
     assert.match(judge(view,false,false,{本次实际复活:true}).reason,/核实补盾结果/,'same revival marker cannot renew a shield attempt')
     view=await caster.observe()
     assert.equal(caster.plan({...world,...view,职业:undefined,职业准备:'可行动',盾:true,狼:true}).blocked,true,'known Shaman cannot bypass new shield and wolf verification')
     view=await caster.observe()
     assert.equal(caster.plan({...world,...view,角色名:'另一个角色',职业:undefined}).blocked,true,'verify class after a character change')
     view=await caster.observe()
     const button=judge(view,false,false,{职业键位:undefined})
     view=await caster.ui({用途:'职业',技能:'闪电之盾',x:1,y:2,screenshotId:view.screenshotId},button,ok,{observe:true})
     assert.match(judge(view,'闪电之盾',false).reason,/等足两秒/)
     assert.deepEqual(spells,['F','F1','F','F','left'])
     for(const 战场 of ['暗矛群岛','阿拉希盆地','战歌峡谷','奥特兰克山谷']){
       const round={战场,职业:'萨满祭司',职业准备:'可行动',起跑可直达:true,威胁:true,队友消息:report}
       const shield=await fresh(false,false,{...round,本次实际复活:true})
       assert.equal(shield.skill,'盾')
       view=await execute(caster,shield,{bindings,canContinue:ok})
       assert.equal(judge(view,'水之护盾',false,round).blocked,true)
       mono+=2000
       const wolf=await fresh('闪电之盾',false,round)
       assert.equal(wolf.skill,'狼')
       view=await execute(caster,wolf,{bindings,canContinue:ok})
       const move=judge(view,'闪电之盾',true,round)
       assert.equal(move.advance,true)
       view=await execute(caster,move,{ground:{x:3,y:4,screenshotId:view.screenshotId},canContinue:ok})
       assert.deepEqual(spells.slice(-3),['F','F1','right'])
     }
   }finally{await caster.close()}
   const sent=[]
   const adapter={
     get_window_state:()=>({screenshots:[{id:'screenshot-0'}]}),
     press_key:({key})=>sent.push(key),
     click:()=>sent.push('click')
   }
   const open=(thread,previous)=>control(adapter,1,{thread,previous,foregroundVerified:true})
   let current=open('before-shield')
   const checkCast=async (盾,狼=false,extra={},facts={})=>{
     const view=await current.observe()
     return current.plan({...world,...view,职业:'萨满',职业键位:bindings,
       职业回读:readback(view,盾,狼,extra),...facts})
   }
   try{
     assert.equal((await checkCast(false,false,{冷却结束:false})).blocked,true)
     const shield=await checkCast(false)
     await current.key('F',shield,ok)
     mono+=500
     await current.close(true)
     mono+=250
     current=open('after-shield','before-shield')
     assert.match((await checkCast(false)).reason,/核实补盾结果/)
     assert.match((await checkCast('闪电之盾')).reason,/等足两秒/)
     await current.close(true)
     mono+=1249
     current=open('before-wolf','after-shield')
     assert.match((await checkCast('闪电之盾')).reason,/等足两秒/,'second handoff at 1999ms')
     mono++
     const wolf=await checkCast('闪电之盾')
     assert.equal(wolf.skill,'狼')
     await current.key('F1',wolf,ok)
     assert.match((await checkCast('闪电之盾')).reason,/核实变狼结果/)
     await current.close(true)
     current=open('after-wolf','before-wolf')
     assert.match((await checkCast('闪电之盾')).reason,/核实变狼结果/)
     const retry=await checkCast('闪电之盾',false,{变狼失败已核实:true})
     assert.equal(retry.skill,'狼')
     await current.key('F1',retry,ok)
     assert.equal((await checkCast('闪电之盾',true)).advance,true)
     const expired=await checkCast(false,true)
     await current.key('F',expired,ok)
     await current.close(true)
     current=open('next-life','after-wolf')
     assert.equal((await checkCast(false,false,{},{本次实际复活:true})).skill,'盾')
     assert.deepEqual(sent,['F','F1','F1','F'])
     const staged=await checkCast(false)
     await current.key('F',staged,ok)
     await current.interrupt()
     const manual=await checkCast(false,false,{},{输入:'用户',无可执行目标:true})
     assert.equal(manual.blocked,true)
     assert.equal(current.record().halt,false,'manual input temporarily yields control')
     assert.match((await checkCast(false)).reason,/核实补盾结果/,'ordinary manual use does not clear a cast')
     for(const facts of [
       {生命:'灵魂',无可执行目标:true},
       {输入:'用户',生命:'灵魂'},
       {输入:'用户',本次实际复活:true},
       {战况变化:true,生命:'死亡'}
     ]){
       const transition=await checkCast(false,false,{},facts)
       if(facts.生命==='死亡')assert.match(transition.reason,/释放/)
       else assert.equal(transition.blocked,true)
       assert.equal(current.record().halt,false)
       const nextLife=await checkCast(false)
       assert.equal(nextLife.skill,'盾','a verified change of life clears the pending shield')
       await current.key('F',nextLife,ok)
     }
     assert.equal((await checkCast(false,false,{},{输入:'用户',暂停:true})).blocked,true)
     assert.equal(current.record().halt,true,'explicit pause still takes priority')
   }finally{await current.close()}

   let finishInput
   const lateInput=new Promise(resolve=>{finishInput=resolve})
   current=control({...adapter,press_key:()=>lateInput},1,{thread:'late',foregroundVerified:true,timeout:20})
   current.authorizeObservation({stopId:current.record().stopId,用户明确恢复:true,恢复消息ID:'user3'})
   const resumeView=await current.observe()
   current.resume({...resumeView,旧调用已结束:true,结果已核实:true,故障已解除:true,输入空闲:true,原授权有效:true,授权恢复:true,现场可执行:true})
   const delayedShield=await checkCast(false)
   await assert.rejects(current.key('F',delayedShield,ok),/No reply/)
   assert.equal(current.record().halt,true)
   assert.equal(current.record().callPending,true)
   await assert.rejects(current.close(true),/Wait for current operation/)
   assert.throws(()=>open('premature','late'),/owns input/)
   finishInput()
   await new Promise(resolve=>setImmediate(resolve))
   assert.equal(current.record().callPending,false)
   assert.equal(current.record().halt,true,'a delayed reply cannot restart input')
   await current.close(true)
   current=open('recovered','late')
   try{
     const recovery=await current.observe()
     current.resume({...recovery,旧调用已结束:true,结果已核实:true,故障已解除:true,输入空闲:true,原授权有效:true,授权恢复:true,现场可执行:true})
     assert.match((await checkCast(false)).reason,/核实补盾结果/)
     assert.match((await checkCast('闪电之盾')).reason,/等足两秒/)
     mono+=2000
     assert.equal((await checkCast('闪电之盾')).skill,'狼')
   }finally{await current.close()}
 }finally{
   globalThis.performance=realPerformance
   Date.now=realNow
 }
 console.log('PASS: 4 maps, shield before wolf, cast handoff and retry, late input, manual revival, named chat evidence, interruption, replay, deadlines, interprocess takeover and persistent halt')
}finally{
 if(old==null)delete process.env.LOCALAPPDATA
 else process.env.LOCALAPPDATA=old
 rmSync(dir,{recursive:true,force:true})
}
