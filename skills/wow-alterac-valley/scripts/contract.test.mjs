import assert from 'node:assert/strict'
import {test} from 'node:test'
import {mkdtempSync,rmSync,copyFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {pathToFileURL} from 'node:url'
import {control} from './control.mjs'

const ok=()=>true
const field={运行:true,输入:'空闲',战场:'暗矛群岛',阶段:'场内',角色名:'测试',职业:'战士',生命:'存活',
  职业准备:'可行动',职责:'推进',对象:'旗座',现场依据:'道路畅通',起跑可直达:true}
const lobby={运行:true,输入:'空闲',战场:'奥山',阶段:'场外',允许续排:true,准备完成:true,限制解除:true,背包已核:true,队列:'有效邀请'}
const hold={...field,职责:'守点',目标已到:true,防守仍有效:true,复查条件:'来敌'}
const capture={背景声音:true,采集已启动:true,监听已启动:true}
const proof=轮次=>({轮次,发令后新证据:true,复活回显:true,复活音:true,接收状态:'test'})
function fixture(t){
  const root=mkdtempSync(join(tmpdir(),'av-contract-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const events=[]
  let seq=0
  const adapter={activate_window(){events.push('activate')},get_window_state(){return {screenshotId:'img'+(++seq)}},
    click:p=>events.push(p.mouse_button),press_key:p=>events.push(p.key),type_text:p=>events.push(p.text)}
  const open=(opts={})=>control(adapter,1,{runtime:{env:{LOCALAPPDATA:root}},thread:'one',foregroundVerified:true,...opts})
  return {root,open,events}
}
function read(c){
  const {ticket,documents}=c.guides()
  assert.ok(ticket && documents.every(d=>d.text.trim().length>0))
  c.confirmGuides(ticket)
  return documents.map(d=>d.name)
}
async function step(c,state){
  const v=await c.observe()
  return [c.plan({...state,...v}),{...v,x:1,y:2}]
}

test('new session, map switch, preparation and handoff require their own documents',async t=>{
  const {open,events}=fixture(t)
  const c=open()
  await assert.rejects(c.activate(),/guide/)
  await assert.rejects(c.observe(),/guide/)
  const old=c.guides().ticket
  assert.throws(()=>c.confirmGuides('other'))
  assert.deepEqual(read(c),['SKILL.md','references/controller.md','references/双对话协作.md'])
  assert.throws(()=>c.confirmGuides(old))
  for(const [战场,name,count] of [['暗矛群岛','darkspear-islands',1],['奥山','alterac-valley',2],
    ['阿拉希盆地','arathi-basin',1],['战歌峡谷','warsong-gulch',1],['暗矛群岛','darkspear-islands',1]]){
    const v=await c.observe()
    const facts={...field,...v,战场}
    const denied=c.plan(facts)
    assert.ok(denied.blocked)
    await assert.rejects(c.key('w',denied,ok))
    const docs=read(c)
    assert.equal(docs.length,count)
    assert.ok(docs.includes('references/'+name+'.md'))
    assert.equal(c.plan(facts).advance,true)
    assert.equal(c.guides().documents.length,0)
  }
  assert.throws(()=>c.beginSignals(capture),/preparation/)
  assert.deepEqual(read(c),['references/preparation.md'])
  await c.close(true)
  const d=open({thread:'two',previous:'one',战场:'奥山',需要准备:true})
  assert.throws(()=>d.confirmGuides(old))
  await assert.rejects(d.observe())
  assert.equal(read(d).length,6)
  assert.deepEqual(events,[])
  await d.close()
})

test('missing, empty or changed guide fails closed before ownership',async t=>{
  const {root}=fixture(t)
  const scripts=join(root,'scripts')
  mkdirSync(scripts)
  mkdirSync(join(root,'references'))
  for(const file of ['guides','guide-digests','control','permissions','ownership','next'])
    copyFileSync(new URL('./'+file+'.mjs',import.meta.url),join(scripts,file+'.mjs'))
  const {control:create}=await import(pathToFileURL(join(scripts,'control.mjs')))
  const open=()=>create({},1,{runtime:{env:{LOCALAPPDATA:root}},thread:'x',战场:'暗矛群岛'})
  for(const name of ['SKILL.md','references/controller.md','references/双对话协作.md','references/darkspear-islands.md']){
    assert.throws(open,/ENOENT/)
    writeFileSync(join(root,name),'')
    assert.throws(open,/mismatched/)
    writeFileSync(join(root,name),'old revision')
    assert.throws(open,/mismatched/)
    copyFileSync(new URL('../'+name,import.meta.url),join(root,name))
  }
  await open().close()
})

test('hold, movement, map, repeat and settlement cannot substitute for one another',async t=>{
  const {open,events}=fixture(t)
  const c=open({战场:field.战场})
  read(c)
  let [a,p]=await step(c,hold)
  assert.ok(a.reviewInMs)
  await assert.rejects(c.act({action:a,ground:p},ok))
  const due=c.record().deadline
  assert.ok((await step(c,{...hold,只有重复画面:true}))[0].blocked)
  assert.equal(c.record().deadline,due)
  await assert.rejects(c.key('w',(await step(c,hold))[0],ok))
  await assert.rejects(c.key('m',(await step(c,hold))[0],ok))
  ;[a,p]=await step(c,field)
  await assert.rejects(c.ui({...p,用途:'进场'},a,ok))
  const result={...field,阶段:'结算'}
  assert.ok((await step(c,result))[0].blocked)
  async function end(extra={}){
    const v=await c.observe()
    const point={...v,x:2,y:3,用途:'离场'}
    return [point,c.plan({...v,...result,结算回读:{...point,按钮:'离开比赛',标题:'部落获胜',...extra}})]
  }
  for(const x of [{screenshotId:'yesterday'},{标题:'请求失败'},{按钮:'退出'},{x:NaN}])
    assert.ok((await end(x))[1].blocked)
  ;[p,a]=await end()
  await assert.rejects(c.exit({...p,x:4},a,ok))
  assert.deepEqual(events,[])
  ;[p,a]=await end()
  await c.exit(p,a,ok)
  assert.deepEqual(events,['left'])
  const spirit={...field,战场:'奥山',生命:'灵魂',墓地等待复活:true,查看地图:true}
  const v=await c.observe()
  assert.ok(c.plan({...v,...spirit}).blocked)
  read(c)
  assert.ok(c.plan({...v,...spirit}).blocked)
  const map={...spirit,看图授权:true}
  assert.ok((await step(c,{...map,墓地等待复活:false}))[0].blocked)
  await assert.rejects(c.key('w',(await step(c,map))[0],ok))
  await c.key('m',(await step(c,map))[0],ok)
  const chat={...spirit,查看地图:false,本轮播报:true}
  assert.ok((await step(c,chat))[0].blocked)
  const speak=async()=> (await step(c,{...chat,发言授权:true}))[0]
  await assert.rejects(c.text('/reload',await speak(),ok))
  await c.text('/i 测试',await speak(),ok)
  assert.deepEqual(events,['left','m','/i 测试'])
  await c.close()
})

test('audio before invite, capture before command, separate receiver, stale round, reload once',async t=>{
  const {open,events}=fixture(t)
  const c=open({战场:'奥山',需要准备:true})
  read(c)
  const plan=async (声音={},x={})=>(await step(c,{...lobby,声音,...x}))[0]
  const [a,p]=await step(c,{...lobby,声音:proof('old')})
  assert.equal(a.purpose,'sound')
  await assert.rejects(c.ui({...p,用途:'进场'},a,ok))
  await assert.rejects(c.text('/avstate test-revived',await plan(),ok))
  assert.throws(()=>c.beginSignals({背景声音:true}))
  const old=c.beginSignals({...capture,监听已启动:false})
  assert.equal((await plan(proof(old))).purpose,'sound')
  await assert.rejects(c.text('/avstate test',await plan(),ok))
  const id=c.beginSignals(capture)
  for(const x of [proof(old),{...proof(id),复活回显:false},{...proof(id),发令后新证据:false},{...proof(id),接收状态:'queued'}])
    assert.equal((await plan(x)).purpose,'sound')
  await assert.rejects(c.text('/reload',await plan(),ok))
  await assert.rejects(c.key('Enter',await plan({}, {命令框状态:'已核对待提交',已核对命令:'/leavebattlefield'}),ok))
  assert.deepEqual(events,[])
  await c.text('/avstate test-revived',await plan(),ok)
  await c.text('/avstate test',await plan(),ok)
  assert.equal((await plan(proof(id))).purpose,'invite')
  const failure={轮次:id,发令后新证据:true,已测:true}
  assert.equal((await plan(failure)).purpose,'reload')
  await c.key('Enter',await plan(failure,{命令框状态:'已核对待提交',已核对命令:'/reload'}),ok)
  assert.equal((await plan(proof(id))).purpose,'setup')
  const v=await c.observe()
  assert.equal(c.plan({...v,...lobby,快捷设置:'已确认',设置回读:{...v,四项已核实:true},声音:proof(id)}).purpose,'sound')
  const fresh=c.beginSignals(capture)
  assert.ok((await plan({...failure,轮次:fresh})).blocked)
  assert.equal((await plan(proof(fresh),{队列:'空'})).purpose,'queue')
  c.resetSignals()
  assert.equal((await plan(proof(fresh))).purpose,'sound')
  assert.throws(()=>c.beginSignals({背景声音:true,采集不可用:true}))
  const alt={采集不可用:true,回显替代授权:true}
  const fallback=c.beginSignals({...alt,背景声音:true,监听已启动:true})
  assert.equal((await plan({...proof(fallback),复活音:false,...alt})).purpose,'invite')
  await c.close()
})

for(const [key,reason] of Object.entries({暂停:'pause',实体Esc:'esc',人工交还:'manual',达标:'limit',无法观察:'unsafe',结果未知:'technical',输入:'temporary'})){
  test('handoff preserves '+reason,async t=>{
    const {open}=fixture(t)
    const c=open({战场:'奥山',需要准备:true})
    read(c)
    const id=c.beginSignals(capture)
    if(reason==='temporary')await c.interrupt()
    else c.plan({[key]:true})
    assert.equal(c.record().stopReason,reason)
    await c.close(true)
    const d=open({thread:'two',previous:'one',战场:'奥山',需要准备:true})
    read(d)
    assert.equal(d.record().stopReason,reason)
    const state={...lobby,声音:proof(id)}
    if(reason==='temporary'){
      assert.equal((await step(d,state))[0].purpose,'invite')
      assert.equal(d.record().stopReason,null)
    }else{
      const grant={stopId:d.record().stopId,用户明确恢复:true,恢复消息ID:'resume'}
      const tech=reason==='technical'
      if(!tech){
        await assert.rejects(d.activate(),/suspended/)
        await assert.rejects(d.observe(),/suspended/)
        assert.throws(()=>d.authorizeObservation({...grant,stopId:'wrong'}))
        if(['manual','limit'].includes(reason))assert.throws(()=>d.authorizeObservation(grant))
        d.authorizeObservation({...grant,工具已交还:true,新目标已授权:true})
      }
      const v=await d.observe()
      const recovery={...v,授权恢复:true,现场可执行:true}
      if(tech)assert.throws(()=>d.resume(recovery))
      d.resume({...recovery,旧调用已结束:true,结果已核实:true,故障已解除:true,输入空闲:true,原授权有效:true})
      if(!tech){
        assert.equal(d.plan({...state,...v}).purpose,'setup')
        const next=await d.observe()
        assert.equal(d.plan({...state,...next,快捷设置:'已确认',设置回读:{...next,四项已核实:true}}).purpose,'sound')
        await d.halt()
        assert.throws(()=>d.authorizeObservation({...grant,stopId:d.record().stopId}))
      }else assert.equal(d.plan({...state,...v}).purpose,'invite')
    }
    await d.close()
  })
}
