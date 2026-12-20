import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {control,execute} from './control.mjs'

// One match per scenario. Use the public controller with isolated ownership
// and a fake window. Compare actual adapter calls, not just plan labels.
const maps=['奥特兰克山谷','暗矛群岛','战歌峡谷','阿拉希盆地']
const disruptions=['beforeInput','duringReadback','expired','handoff','pause']
const bindings={盾:'G',狼:'F2'}
const userInput='User input was detected in this window; call get_window_state before continuing'
const allowed=()=>true
const root=mkdtempSync(join(tmpdir(),'av-journey-'))
const clock=globalThis.performance
const wallNow=Date.now
const start=wallNow()
let now=0
let count=0

async function runMatch(战场,method,stage,disruption){
  const id=String(++count)
  const runtime={env:{LOCALAPPDATA:join(root,id)}}
  const calls=[]
  let rejectInput=false,rejectReadback=false
  function send(value){
    if(rejectInput){
      rejectInput=false
      throw Error(userInput)
    }
    calls.push(value)
  }
  const adapter={
    get_window_state(){
      if(rejectReadback){
        rejectReadback=false
        throw Error(userInput)
      }
      return {screenshots:[{id:'slot',width:800,height:600}]}
    },
    press_key:({key})=>send(key),
    click:({x,mouse_button})=>send(mouse_button+'-'+x)
  }
  const open=(thread,previous)=>{
    const controller=control(adapter,1,{runtime,thread,previous,foregroundVerified:true,战场,需要准备:true})
    const bundle=controller.guides()
    assert.ok(bundle.documents.length>=5)
    controller.confirmGuides(bundle.ticket)
    return controller
  }
  let c=open('first')
  const base={运行:true,输入:'空闲',战场,角色名:'测试',职业:'萨满',职业键位:bindings}
  const route={阶段:'场内',生命:'存活',职责:'推进',对象:'主路',现场依据:'前方可通行',起跑可直达:true}
  const point=(view,x)=>({x,y:100,screenshotId:view.screenshotId})
  const plan=(view,facts)=>c.plan({...base,...facts,screenshotId:view.screenshotId})
  function prepare(view,step){
    const 盾=step===0 ? false : '闪电之盾'
    return plan(view,{...route,威胁:true,点名后待交战:true,
      职业回读:{screenshotId:view.screenshotId,盾,狼:step===2,冷却结束:true}})
  }
  async function dispatch(view,step,action){
    if(method==='button' && step<2){
      const 技能=step===0 ? '闪电之盾' : '幽魂之狼'
      return c.ui({...point(view,20+step),用途:'职业',技能},action,allowed,{observe:true})
    }
    return execute(c,action,{bindings,ground:point(view,30),canContinue:allowed})
  }
  try{
    const 轮次=c.beginSignals({背景声音:true,采集已启动:true,监听已启动:true})
    let view=await c.observe()
    const invite=plan(view,{阶段:'场外',允许续排:true,背包已核:true,准备完成:true,限制解除:true,
      队列:'有效邀请',声音:{轮次,发令后新证据:true,复活回显:true,复活音:true,接收状态:'test'}})
    assert.match(invite.reason,/接受/)
    view=await c.ui({...point(view,10),用途:'进场'},invite,allowed,{observe:true})
    for(let life=0;life<2;life++){
      if(life===1){
        const release=plan(view,{...route,生命:'死亡'})
        view=await c.ui({...point(view,40),用途:'释放'},release,allowed,{observe:true})
        assert.equal(plan(view,{...route,生命:'灵魂'}).blocked,true)
        view=await c.observe()
      }
      for(let step=0;step<3;step++){
        const fault=life===1 && step===stage ? disruption : undefined
        let action=prepare(view,step)
        if(fault==='expired' || fault==='beforeInput'){
          if(fault==='expired')now+=10000
          else rejectInput=true
          const pattern=fault==='expired' ? /Fresh decision/ : /User input was detected/
          await assert.rejects(dispatch(view,step,action),pattern)
          assert.equal(c.record().halt,false)
          view=await c.observe()
          action=prepare(view,step)
        }
        if(step<2)assert.equal(action.skill,step===0 ? '盾' : '狼')
        else assert.equal(action.advance,true)
        if(fault==='duringReadback'){
          rejectReadback=true
          await assert.rejects(dispatch(view,step,action),/User input was detected/)
          assert.equal(c.record().halt,false)
          view=await c.observe()
        }else view=await dispatch(view,step,action)
        if(fault==='handoff'){
          await c.close(true)
          c=open('second','first')
          view=await c.observe()
        }
        if(fault==='pause'){
          assert.equal(plan(view,{...route,暂停:true}).blocked,true)
          assert.equal(c.record().halt,true)
          await assert.rejects(dispatch(view,step,action))
          await assert.rejects(c.observe(),/suspended/)
          c.authorizeObservation({stopId:c.record().stopId,用户明确恢复:true,恢复消息ID:'user-'+life+'-'+step})
          view=await c.observe()
          c.resume({...view,授权恢复:true,现场可执行:true})
        }
        if(step<2){
          assert.equal(prepare(view,step).blocked,true,'do not repeat an unconfirmed cast')
          if(step===0){
            now+=1999
            assert.match(prepare(await c.observe(),1).reason,/等足两秒/)
            now++
          }
          view=await c.observe()
        }
      }
    }
    const result=plan(view,{阶段:'结算',结算回读:{标题:'联盟获胜',按钮:'离开比赛',screenshotId:view.screenshotId,x:50,y:100}})
    view=await c.exit({...point(view,50),用途:'离场'},result,allowed,{observe:true})
    assert.equal(plan(view,{阶段:'场外',达标:true}).blocked,true)
    assert.equal(c.record().halt,true)
    const prep=method==='button' ? ['left-20','left-21'] : ['G','F2']
    assert.deepEqual(calls,['left-10',...prep,'right-30','left-40',...prep,'right-30','left-50'])
  }catch(error){
    throw Error([战场,method,stage,disruption].join(' / '),{cause:error})
  }finally{await c.close()}
}

try{
  globalThis.performance={now:()=>now}
  Date.now=()=>start+now
  for(const map of maps){
    for(const method of ['button','key']){
      await runMatch(map,method)
      for(const stage of [0,1,2]){
        for(const fault of disruptions)await runMatch(map,method,stage,fault)
      }
    }
  }
  console.log('PASS:',count,'match scenarios with two lives and exact input sequences')
}finally{
  globalThis.performance=clock
  Date.now=wallNow
  rmSync(root,{recursive:true,force:true})
}
