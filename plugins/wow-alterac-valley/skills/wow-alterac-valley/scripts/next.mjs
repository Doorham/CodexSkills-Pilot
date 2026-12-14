/** 仅决策。每次用最新现场事实决定当前动作组或途中转向，不缓存输入权，不发送按键。 */
// 固定输入直接交给 act。只有需要选择分支时才调用 plan。
export function plan(s = {}) {
  const action=decide(s)
  return typeof action==='string' ? {reason:action} : action
}
export const next=s=>plan(s).reason
function decide(s) {
  if (s.运行 !== true || s.暂停 || s.实体Esc || s.达标) return '停手'
  if (s.控制异常 || s.结果未知) return '立即报告并停止连接，只读核实动作结果'
  if (s.人工交还) return '遵守工具交还要求'
  if (s.输入 === '用户') return '让出并立即只读复查'
  if (s.输入 !== '空闲' || !(s.新画面 === true || s.实时状态 === true)) return '只读核实'
  if (s.阶段 === '结算') return '正常离场并核实回城'
  if (s.阶段 === '场内') {
    if (s.触发离场) return '按地图规则离场并核实'
    if (s.生命 === '死亡') return '释放并确认落点'
    if (s.生命 === '灵魂') return '观察复活与转送'
    if (s.生命 !== '存活') return '核实生命状态'
    if (s.受控) return '观察控制解除'
    const clear=!s.目标已到 && !s.卡位 && !s.暗矛联盟出口
    const visible=s.新画面 === true
    if (s.自动行走 === true) {
      if (!clear || s.直行安全 !== true || s.需要转向)
        return visible ? {toggle:'stop',reason:'中键结束自动行走，按地形接续'} : '核实自动行走与落点'
    }
    const moving=clear && (s.移动中 === true || s.自动行走 === true)
    const start=clear && visible && s.自动行走 === false && s.移动中 === false &&
      s.直行安全 === true && !s.需要转向 && s.中键可用 === true
    const advance=clear && visible && !start && s.自动行走 !== true && (moving ? s.下一段可直达 === true : s.起跑可直达 === true)
    const route=start ? '中键开启自动行走' : advance ? (moving ? '途中接点，直接延续移动' : '起跑') : moving ? '保持移动，途中判断下一段' : ''
    const step=(reason,skill)=>({reason,advance,skill,toggle:start ? 'start' : undefined})
    if (s.职业准备 === '界面萨满') {
      const ms=s.补盾后毫秒
      if (s.盾 === false && ms == null)
        return step(advance ? route+'并补盾，途中核实增益和路线' : '补盾并记录输入时刻','盾')
      let pending
      if (s.盾 === false) pending='核实补盾结果'
      else if (s.盾 !== true || typeof s.狼 !== 'boolean') pending='核实自身增益和形态'
      else if (!s.狼) {
        if (ms != null && (!Number.isFinite(ms) || ms < 2000)) pending='等足两秒并复核'
        else if (s.冷却结束 !== true) pending='核实公共冷却'
        else return step((route ? route+'，' : '')+'变狼并核实形态','狼')
      }
      if (pending) return step(!route ? pending : pending==='等足两秒并复核' ? route : route+'，同时'+pending)
    } else if (s.职业准备 !== '可行动') return '按职业流程处理缺项'
    if (s.卡位) return '改选可达空地并核实位移'
    if (s.暗矛联盟出口 === '门前') return '对准门洞中间顶门'
    if (s.暗矛联盟出口 === '已顶门') return '看栅门是否可通行'
    if (s.暗矛联盟出口 === '已开') return '沿中线直穿至门外空地'
    if (s.目标已到 === true) return '按目标守点或结束本段'
    return route ? step(route) : '按实际位置推进或守点'
  }
  if (s.阶段 !== '场外') return '核实当前阶段'
  if (s.允许续排 !== true) return '保留队列并核对续排条件'
  if (s.背包已核 !== true) return '核对余额和约定奖章'
  if (s.队列 !== '有效邀请') {
    if (s.快捷设置 === '待执行') return '执行 /avstate setup 并核实本轮 4/4'
    if (s.快捷设置 === '待补核') return '核对插件加载和未确认的设置项'
  }
  if (s.准备完成 !== true) return '补齐必需准备'
  if (s.队列 === '有效邀请') return '接受并核实进场'
  if (s.队列 !== '已排' && s.队列 !== '空') return '核实队列'
  const audio=s.声音 || {}
  if (!s.战场) return '核实本轮战场'
  if (audio.复活音 !== true || (s.战场.startsWith('奥') && audio.接收状态 !== 'test')) {
    if (!audio.已测) return '实测本轮声音信号'
    if (audio.已重载) return '报告缺失信号，修复后重测'
    if (s.暂不能重载) return '保留现场，安全时执行 /reload 并复测'
    return '执行 /reload 后重新实测声音'
  }
  if (s.队列 === '已排') return '保留队列观察邀请'
  if (s.限制解除 !== true) return '核实逃亡者剩余时间'
  return '入队并核实回显'
}
