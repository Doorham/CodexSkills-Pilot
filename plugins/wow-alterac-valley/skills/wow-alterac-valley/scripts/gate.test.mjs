import assert from 'node:assert/strict'
import {plan} from './next.mjs'
import {execute,control} from './control.mjs'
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
assert.match(p({阶段:'结算',异常提示:true}).reason,/正常离场/)
assert.match(p({...travel,位移失败:true}).reason,/改选/)
assert.equal(p({...travel,职业准备:'界面萨满',盾:false}).skill,'盾')
for (const ms of [1999,2000]) assert.equal(p({...travel,职业准备:'界面萨满',盾:true,狼:false,冷却结束:true,补盾后毫秒:ms}).skill,ms===2000?'狼':undefined)
for(const 队列 of ['有效邀请','空','已排']){
 for(const 限制解除 of [false,undefined])blocked({...outside,队列,限制解除})
 blocked({...outside,队列,背包已核:false})
}
blocked({...outside,快捷设置:'待补核'})
assert.match(p(outside).reason,/接受/)
assert.match(p({...outside,队列:'空'}).reason,/入队/)
assert.doesNotMatch(p({...outside,声音:{}}).reason,/接受/)
await execute({act(){assert.fail('blocked input')}},{blocked:true,advance:true,skill:'盾'}, {})

import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {connect} from './control.mjs'
const report={队友:true,本人发言:false,本场新消息:true,明确指认:true,目标全名:'明月',正文:'明月在挂机'}
const world={...base,...travel,角色名:'明月',战场:'暗矛群岛'}
for(const 战场 of ['暗矛群岛','阿拉希盆地','战歌峡谷','奥特兰克山谷']){
 const judge=m=>plan({...world,战场,触发离场:true,队友消息:m})
 for(const 正文 of ['疑似脚本队','咱们这边就是挂机的太多','这些进来的都是脚本','萨满挂机','明月','明月是脚本吗','明月挂机？','明月不是机器人','小明月挂机','明月光挂机','明月，别人挂机','明月-他服挂机','他说“明月挂机”','明月可能挂机','[明月]：你们都是脚本','明月 别挂机','明月，举报他们挂机']){
  const a=judge({...report,正文})
  assert.equal(a.exit,undefined,正文)
  assert.equal(a.advance,true,正文)
 }
 for(const msg of [undefined,{}, {...report,队友:false},{...report,本人发言:true},{...report,目标全名:'小明月'},{...report,本场新消息:false},{...report,明确指认:false}])assert.equal(judge(msg).exit,undefined)
 for(const 正文 of ['明月在挂机','明月就是机器人','[明月] 开脚本','举报明月使用脚本！']){
   const action=judge({...report,正文})
   assert.equal(action.exit,undefined)
   assert.equal(action.seekCombat,true)
   const combat=plan({...world,战场,职责:'交战',对象:'敌方玩家',现场依据:'敌方正在争旗',队友消息:{...report,正文}})
   assert.equal(combat.exit,undefined)
   assert.equal(combat.advance,true)
 }
 for(const x of [{暂停:true},{输入:'用户'},{人工交还:true},{异常提示:true},{控制异常:true},{只有重复画面:true}])assert.equal(plan({...world,战场,...x,队友消息:report}).exit,undefined)
}
blocked({...world,暗矛联盟出口:'已开'})
blocked({...world,观察毫秒:1,当前毫秒:10001})
blocked({...world,只有重复画面:true})
assert.equal(p({...world,触发离场:'否'}).advance,true)
assert.equal(p({...world,暗矛联盟出口:'已开',阵营:'联盟',门未开:false}).blocked,undefined)
await assert.rejects(connect(1,'run'))
const dir=mkdtempSync(join(tmpdir(),'av-guard-'))
const old=process.env.LOCALAPPDATA
process.env.LOCALAPPDATA=dir
try{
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
 await c.act({action:valid,keys:['f','x']},()=>events.length===0)
 await assert.rejects(c.key('x',valid,ok))
 await assert.rejects(c.act({action:await observe(),ground:{screenshotId:'bad',x:1,y:1}},ok))
 const point=()=>({用途:'离场',screenshotId:'s'+seq,x:1,y:1})
 const move=await observe(travel)
 await execute(c,move,{ground:point(),canContinue:ok})
 const wrong=await observe({队友消息:{...report,screenshotId:'old'}})
 await assert.rejects(c.exit(point(),wrong,ok))
 const reported=await observe({队友消息:{...report,screenshotId:'s'+(seq+1)}})
 assert.equal(reported.seekCombat,true)
 await assert.rejects(c.exit(point(),reported,ok))
 const exit=await observe({阶段:'结算'})
 await c.exit(point(),exit,ok)
 await assert.rejects(c.exit(point(),exit,ok))
 assert.deepEqual(events,['f','right','left'])
 assert.equal((await observe({输入:'用户'})).blocked,true)
 assert.equal((await observe()).blocked,undefined)
 const hand=await observe({无可执行目标:true})
 assert.equal(hand.handoff,true)
 assert.equal((await observe()).blocked,true)
 await c.close(true)
 other("control({},1,{thread:'new'})",false)
 other(String.raw`
   let i=0
   const c=control({activate_window(){},get_window_state(){return {screenshotId:'new'+(++i)}},press_key(){throw Error('Unexpected input')}},1,{thread:'new',previous:'old'})
   await c.activate()
   assert.equal(c.record().halt,true)
   assert.equal(c.plan({运行:true,输入:'空闲',阶段:'结算',...await c.observe()}).blocked,true)
   assert.throws(()=>c.resume({授权恢复:true,现场可执行:true,screenshotId:'stale'}))
   const v=await c.observe()
   c.resume({...v,授权恢复:true,现场可执行:true})
   assert.equal(c.plan({...v,运行:true,输入:'空闲',阶段:'结算'}).exit,'result')
   c.plan({暂停:true})
   await c.close(true)
 `)
 await assert.rejects(c.activate())
 const d=control(sky,1,{thread:'third',previous:'new'})
 assert.equal(d.record().halt,true)
 await d.activate()
 const view=await d.observe()
 d.resume({...view,授权恢复:true,现场可执行:true})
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
 const slotClicks=[]
 const slotSky={
   activate_window(){},
   get_window_state(){return {screenshots:[{id:'screenshot-0'}]}},
   click(args){slotClicks.push(args)}
 }
 const slots=control(slotSky,1,{thread:'slots',runtime:{env:{LOCALAPPDATA:dir}}})
 assert.equal(slots.record().pid,null)
 await slots.activate()
 const first=await slots.observe()
 slots.resume({...first,授权恢复:true,现场可执行:true})
 const firstAction=slots.plan({...base,...outside,...first})
 const second=await slots.observe()
 const secondAction=slots.plan({...base,...outside,...second})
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
     const action=guard.plan({...world,...hold,...first})
     assert.equal(action.inputInMs,1236)
     assert.equal(action.reviewInMs,10000)
     const due=guard.record().deadline
     assert.equal(due,Date.now()+10000)
     const result=await guard.act({action,ground:{x:1,y:1,screenshotId:first.screenshotId},observe:true},ok)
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
     guard.resume({...recoveryView,授权恢复:true,现场可执行:true})
     assert.equal(guard.plan({...world,...hold,...recoveryView}).blocked,undefined)
     assert.equal(guard.record().halt,false)
     const waitingView=await guard.observe()
     mono+=100
     const waiting=guard.plan({...world,...hold,...waitingView,职业准备:'界面萨满',盾:true,狼:false,冷却结束:false})
     assert.equal(waiting.blocked,true)
     assert.equal(waiting.reviewInMs,10000,'verified duty still counts while a skill cannot be cast')
     assert.equal(guard.record().deadline,Date.now()+10000)
     await assert.rejects(guard.key('f',waiting,ok))
     captureElapsed=10000
     await assert.rejects(guard.observe(),/fresh screenshot/)
     assert.equal(guard.record().halt,true,'a capture reaching the review deadline cannot save it')
     assert.equal(reviews,2)
   }finally{await guard.close()}
 }finally{
   globalThis.performance=realPerformance
   Date.now=realNow
 }
 console.log('PASS: 4 maps, named chat evidence, interruption, replay, deadlines, interprocess takeover and persistent halt')
}finally{
 if(old==null)delete process.env.LOCALAPPDATA
 else process.env.LOCALAPPDATA=old
 rmSync(dir,{recursive:true,force:true})
}
