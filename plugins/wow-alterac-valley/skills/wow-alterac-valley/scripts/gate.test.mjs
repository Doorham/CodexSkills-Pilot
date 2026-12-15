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
 for(const x of [{防守仍有效:false},{防守仍有效:undefined},{目标已到:undefined},{当前毫秒:10100},{当前毫秒:99},{当前毫秒:NaN},{复查条件:''},{现场依据:''},{对象:''},{战况变化:true},{新画面:false,实时状态:true},{无法观察:true},{无可执行目标:true}]) blocked({...hold,战场,...x})
}
for(const x of [{暂停:true},{实体Esc:true},{输入:'用户'},{达标:true},{人工交还:true},{控制异常:true},{异常提示:true},{生命:'灵魂'},{受控:true},{读条中:true},{暗矛联盟出口:'已顶门'}]) blocked({...travel,...x})
assert.equal(p({...hold,无可执行目标:true}).handoff,true)
assert.equal(p({...hold,自动行走:true}).toggle,'stop')
assert.equal(p({...hold,生命:'死亡'}).reason,'释放并确认落点')
assert.match(p({...hold,触发离场:true}).reason,/离场/)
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

const events=[]
const c=control({activate_window(){},press_key({key}){events.push(key)},type_text(){assert.fail()},click(){events.push('ground')},get_window_state(){return {}}},1)
await c.activate()
const ok=()=>true
await assert.rejects(c.key('f',undefined,ok))
await assert.rejects(c.key('f',p({目标已到:true}),ok))
assert.throws(()=>c.text('x',undefined,ok))
const first=p(travel)
p({暂停:true})
await assert.rejects(c.key('f',first,ok))
const second=p(travel)
await c.act({action:second,keys:['f','x']},()=>events.length===0)
await assert.rejects(c.key('x',second,ok))
const timed=p({...hold,当前毫秒:10099})
await new Promise(resolve=>setTimeout(resolve,8))
await c.key('x',timed,ok)
await execute(c,p(travel),{ground:{x:1,y:1,screenshotId:'test'},canContinue:ok})
assert.deepEqual(events,['f','ground'])
console.log('PASS: four maps, duties, deadlines, recovery, restrictions, single-use inputs and interruption')
