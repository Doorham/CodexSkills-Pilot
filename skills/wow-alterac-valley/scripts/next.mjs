/** 仅决策。每次用最新现场事实决定当前动作组或途中转向，不缓存输入权，不发送按键。 */
// 每组输入前重判。blocked 禁止输入，复查时间只触发观察。
// 一个运行会话只有一个输入端。新判断使上一组立即失效。
let current
const allow=(reason,purpose)=>({reason,purpose})
export function plan(s = {}) {
  current=undefined
  const result=decide(s)
  const value=typeof result==='string' ? block(result) : result
  // Expose the actual remaining permit on every allowed frame-bound action.
  // Capture age is still checked by decide and by the controller at dispatch.
  if(!value.blocked && value.inputInMs==null && Number.isFinite(s.观察毫秒) && Number.isFinite(s.当前毫秒))
    value.inputInMs=10000-(s.当前毫秒-s.观察毫秒)
  const action=Object.freeze(value)
  if (!action.blocked) current={action,used:false,until:performance.now()+(action.inputInMs ?? 10000)}
  return action
}
export function claim(action,canContinue) {
  const group=current
  if (!group || group.action!==action || group.used || typeof canContinue!=='function')
    throw Error('Fresh decision and input check required')
  group.used=true
  return ()=>group===current && performance.now()<group.until && canContinue()===true && group===current && performance.now()<group.until
}
export const next=s=>plan(s).reason
const block=(reason,extra={})=>({reason,blocked:true,...extra})
const text=x=>typeof x==='string' && x.trim().length>0
// Only the body of one current teammate message counts. Never infer a name from the roster.
export function namedReport(s) {
  const m=s.队友消息, name=s.角色名
  if (s.新画面!==true || !text(name) || !m || m.本场新消息!==true ||
      m.队友!==true || m.本人发言!==false || m.明确指认!==true ||
      m.目标全名!==name || !text(m.正文) || !/^[\p{L}\p{M}]+(?:-[\p{L}\p{M}]+)?$/u.test(name)) return false
  const body=m.正文.trim()
  // Fail closed on questions, quotations, roster names, other subjects and ambiguous clauses.
  const subject=new RegExp('^(?:举报一下|举报|大家举报|@)?\\s*(?:\\['+name+'\\]|'+name+')(?:[，,：: ]*)','u')
  if (!subject.test(body)) return false
  return /^(?:你|他|她|这人|这个人)?(?:就是|是个|是|又在|一直在|一直|正在|在|又)?(?:挂机|挂着机|开脚本|用脚本|使用脚本|脚本狗|脚本|机器人|工作室脚本|由机器人操作)(?:了|的|呢)?(?:[，, ]*(?:大家)?举报(?:他|她|一下)?)?[。！!]*$/u.test(body.replace(subject,''))
}
export function isShaman(s) {
  return ['界面萨满','萨满'].includes(s.职业准备) ||
    (typeof s.职业==='string' && /^(?:萨满|萨满祭司|SHAMAN)$/i.test(s.职业.trim()))
}
function duty(s) {
  if (!['推进','跟队','守点','交互'].includes(s.职责) || !text(s.对象) || !text(s.现场依据))
    return block('核实当前职责、对象及现场依据')
  if (s.目标已到 && ['推进','跟队'].includes(s.职责)) return block('本段已结束，立即重判目标与防区')
  if (s.职责==='守点' && typeof s.目标已到!=='boolean') return block('先核对是否已到防区')
  if (s.职责==='守点' && s.目标已到) {
    if (s.防守仍有效===false) return block('防守依据已失效，重选授权目标或交还')
    if (s.防守仍有效!==true) return block('先核实保护对象与来路')
    if (!text(s.复查条件) || !Number.isFinite(s.观察毫秒) || !Number.isFinite(s.当前毫秒) || s.观察毫秒<0)
      return block('核实防守依据和复查时点')
    const age=s.当前毫秒-s.观察毫秒
    if (age<0 || age>=10000 || !s.新画面 || s.战况变化) return block('立即重新观察防区',{reviewInMs:0})
    return {inputInMs:10000-age,reviewInMs:10000}
  }
  return {}
}
function interfaceTask(s,guard={}){
  if(s.自动行走 || s.移动中 || s.受控 || s.读条中 || s.战况变化)return
  if(s.查看地图===true && s.看图授权===true)return {...guard,purpose:'map',reason:'核实地图'}
  if(s.本轮播报===true && s.发言授权===true)return {...guard,purpose:'broadcast',reason:'按授权核实团队播报'}
  if(s.需要重发状态===true && ['奥山','奥特兰克山谷'].includes(s.战场))return {...guard,purpose:'status',reason:'请求本轮信号'}
}
function decide(s) {
  if (s.运行 !== true || s.暂停 || s.实体Esc || s.达标) return '停手'
  if (s.控制异常 || s.结果未知) return '立即报告并停止连接，只读核实动作结果'
  if (s.人工交还) return '遵守工具交还要求'
  if (s.输入 === '用户') return '让出并立即只读复查'
  if (s.无法观察) return block('停止自动操作并立即请用户接手',{handoff:true})
  if (s.输入 !== '空闲' || !(s.新画面 === true || s.实时状态 === true)) return '只读核实'
  if (s.观察毫秒!=null || s.当前毫秒!=null) {
    const age=s.当前毫秒-s.观察毫秒
    if (!Number.isFinite(s.观察毫秒) || !Number.isFinite(s.当前毫秒) || s.观察毫秒<0 || age<0 || age>=10000)
      return block('重新观察现场',{reviewInMs:0})
  }
  if (s.只有重复画面) return block('重新核实现场',{reviewInMs:0})
  if (s.阶段 === '结算') {
    const proof=s.结算回读
    if(!s.screenshotId || proof?.screenshotId!==s.screenshotId || !text(proof.标题) ||
       !/^(?:(?:联盟|部落|我方|敌方)(?:方)?(?:获得|取得|赢得|战斗)?(?:了)?(?:获胜|胜利|战败|失败|胜出)|胜利|战败|失败|平局|战平|胜方[:：](?:联盟|部落))[!！。]?$/.test(proof.标题.replace(/\s/g,'')) ||
       proof.按钮!=='离开比赛' || !Number.isFinite(proof.x)||!Number.isFinite(proof.y))
      return block('核实本帧结算标题与离开比赛按钮')
    return {exit:'result',reason:'正常离场并核实回城'}
  }
  if (s.阶段 === '场内') {
    if (s.异常提示) return block('立即报告并核实异常、所在位置和限制',{handoff:true})
    if (s.生命 === '死亡') return allow('释放并确认落点')
    if (s.生命 === '灵魂') {
      if(s.墓地等待复活===true && ['奥山','奥特兰克山谷'].includes(s.战场))
        return interfaceTask(s) || '观察复活与转送'
      return '观察复活与转送'
    }
    if (s.生命 !== '存活') return '核实生命状态'
    if (s.受控) return '观察控制解除'
    if (s.读条中) return block('保护读条，结束或中断时重判')
    if (['战斗','交战'].includes(s.职责)) return block('按当前授权继续推进或守点，不主动攻击')
    if (s.战况变化) return block('立即重新观察现场',{reviewInMs:0})
    const gate=s.暗矛联盟出口
    if (gate && (s.战场!=='暗矛群岛' || s.阵营!=='联盟' || !['已顶门','门前','已开'].includes(gate) ||
        (gate==='已开' ? s.门未开!==false : s.门未开!==true))) return block('核实当前地图、阵营与出口')
    if (s.门未开!=null && typeof s.门未开!=='boolean')return block('核实栅门状态')
    const waiting=(s.门未开 && gate!=='门前') || gate==='已顶门'
    const stuck=s.卡位 || s.位移失败
    const camera=s.镜头需重定位===true
    const visible=s.新画面 === true
    const clear=!s.无可执行目标 && !s.目标已到 && !stuck && !camera && !gate && !waiting
    if (s.自动行走 === true) {
      if (!clear || s.直行安全 !== true || s.需要转向)
        return visible ? {toggle:'stop',reason:'中键结束自动行走，按地形接续'} : '核实自动行走与落点'
    }
    if (s.无可执行目标) return block('停止自动操作并立即请用户接手',{handoff:true})
    const guard=waiting || gate==='门前' || gate==='已开' ? {} : duty(s)
    if (guard.blocked) return guard
    // Shaman preparation must precede navigation, including camera/stuck recovery.
    if (isShaman(s)) {
      const ms=s.补盾后毫秒
      if (s.盾===false && ms!=null) return block('核实补盾结果',guard)
      if (s.盾===false && s.冷却结束===false) return block('等公共冷却结束后补盾',guard)
      if (s.盾===false) return {...guard,skill:'盾',reason:'补闪电之盾并核实增益'}
      if (s.盾!==true || typeof s.狼!=='boolean') return block('核实闪电之盾与幽魂之狼',guard)
      if (!s.狼) {
        if (s.变狼待核===true) return block('核实变狼结果',guard)
        if (ms!=null && (!Number.isFinite(ms) || ms<2000)) return block('等足两秒并复核',guard)
        if (s.冷却结束!==true) return block('核实公共冷却',guard)
        return {...guard,skill:'狼',reason:'闪电之盾已确认，变狼并核实形态'}
      }
    } else if (s.职业准备!=='可行动') {
      return s.职业准备==='自动识别' ? {...guard,profession:true,reason:'核实职业准备'} : s.职业准备==='手动补项' ? {...guard,purpose:'manual',reason:'按职业流程处理缺项'} : block('核实本轮职业准备')
    }
    if(!waiting && !gate){
      const task=interfaceTask(s,guard)
      if(task)return task
    }
    if (camera && !waiting && !gate) {
      if(!visible || s.自动行走!==false || s.移动中!==false)
        return block('先核实角色停稳及镜头操作范围')
      return {...guard,camera:true,reason:'重新定位镜头并核实地形'}
    }
    if (stuck && !waiting && !s.目标已到)
      return {...guard,reason:'改选可达空地并核实位移',advance:s.起跑可直达===true}
    const moving=clear && (s.移动中 === true || s.自动行走 === true)
    const start=clear && visible && s.自动行走 === false && s.移动中 === false &&
      s.直行安全 === true && !s.需要转向 && s.中键可用 === true
    const advance=clear && visible && !start && s.自动行走 !== true && (moving ? s.下一段可直达 === true : s.起跑可直达 === true)
    const route=start ? '中键开启自动行走' : advance ? (moving ? '途中接点，直接延续移动' : '起跑') : moving ? '保持移动，途中判断下一段' : ''
    const step=reason=>({...guard,reason,advance,toggle:start ? 'start' : undefined})
    if (gate==='门前') return allow('对准门洞中间顶门')
    if (waiting) return block('看栅门是否可通行')
    if (s.暗矛联盟出口 === '已开') return allow('沿中线直穿至门外空地')
    if (s.目标已到 === true) return {...guard,reason:'执行已核实的'+s.职责+'任务并复核结果'}
    return moving && !advance ? block(route) : route ? step(route) : allow('依据当前职责执行并核实结果')
  }
  if (s.异常提示) return block('立即报告并核实异常、所在位置和限制')
  if (s.阶段 !== '场外') return '核实当前阶段'
  if (s.核对背包===true && s.背包已核!==true && s.允许续排===true)
    return {inspect:true,reason:'仅打开背包核对余额'}
  if (s.允许续排 !== true) return '保留队列并核对续排条件'
  if (s.背包已核 !== true) return '核对余额和约定奖章'
  if (s.限制解除 !== true) return block('核实逃亡者剩余时间')
  if (s.快捷设置 === '待执行') return allow('执行 /avstate setup 并核实本轮 4/4','setup')
  if (s.快捷设置 === '待补核') return '核对插件加载和未确认的设置项'
  if (s.准备完成 !== true) return allow('补齐必需准备','prepare')
  if (!['已排','空','有效邀请'].includes(s.队列)) return '核实队列'
  const audio=s.声音 || {}
  if (!['奥特兰克山谷','奥山','阿拉希盆地','暗矛群岛','战歌峡谷'].includes(s.战场)) return '核实本轮战场'
  const revivalVerified=audio.复活音===true ||
    (audio.采集不可用===true && audio.回显替代授权===true && audio.复活回显===true)
  const receiverVerified=!s.战场.startsWith('奥') || audio.接收状态==='test'
  if (!revivalVerified && receiverVerified && audio.采集不可用===true && audio.复活回显===true)
    return block('音频采集不可用，核实本轮回显替代授权')
  if (!revivalVerified || !receiverVerified) {
    if (audio.采集不可用===true && audio.回显替代授权!==true) return block('核实本轮回显替代授权')
    if (!audio.已测) return allow('实测本轮声音信号','sound')
    if (audio.已重载) return '报告缺失信号，修复后重测'
    if (s.暂不能重载) return '保留现场，安全时执行 /reload 并复测'
    return allow('执行 /reload 后重新实测声音','reload')
  }
  if (s.队列 === '有效邀请') return allow('接受并核实进场','invite')
  if (s.队列 === '已排') return '保留队列观察邀请'
  return allow('入队并核实回显','queue')
}
