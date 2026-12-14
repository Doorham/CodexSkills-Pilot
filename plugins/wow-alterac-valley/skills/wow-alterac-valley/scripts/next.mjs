/** 仅决策。每次用最新现场事实求一个动作，不缓存输入权，不发送按键。 */
export function next(s = {}) {
  if (s.运行 !== true || s.暂停 || s.实体Esc || s.达标) return '停手'
  if (s.人工交还) return '遵守工具交还要求'
  if (s.输入 === '用户') return '让出并立即只读复查'
  if (s.输入 !== '空闲' || s.新画面 !== true) return '只读核实'
  if (s.阶段 === '结算') return '正常离场并核实回城'
  if (s.阶段 === '场内') {
    if (s.触发离场) return '按地图规则离场并核实'
    if (s.生命 === '死亡') return '释放并确认落点'
    if (s.生命 === '灵魂') return '观察复活与转送'
    if (s.生命 !== '存活') return '核实生命状态'
    if (s.受控) return '观察控制解除'
    if (s.职业准备 === '界面萨满') {
      if (s.盾 === false) return s.补盾后毫秒 != null ? '核实补盾结果' : '补盾并记录输入时刻'
      if (s.盾 !== true || typeof s.狼 !== 'boolean') return '核实自身增益和形态'
      if (!s.狼) {
        const ms = s.补盾后毫秒
        if (ms != null && (!Number.isFinite(ms) || ms < 2000)) return '等足两秒并复核'
        if (s.冷却结束 !== true) return '核实公共冷却'
        return '变狼并核实形态'
      }
    } else if (s.职业准备 !== '可行动') return '按职业流程处理缺项'
    if (s.卡位) return '改选可达空地并核实位移'
    if (s.暗矛联盟出口 === '门前') return '对准门洞中间顶门'
    if (s.暗矛联盟出口 === '已顶门') return '看栅门是否可通行'
    if (s.暗矛联盟出口 === '已开') return '沿中线直穿至门外空地'
    return '按实际位置推进或守点'
  }
  if (s.阶段 !== '场外') return '核实当前阶段'
  if (s.允许续排 !== true) return '保留队列并核对续排条件'
  if (s.背包已核 !== true) return '核对余额和约定奖章'
  if (s.准备完成 !== true) return '补齐必需准备'
  if (s.队列 === '有效邀请') return '接受并核实进场'
  if (s.队列 === '已排') return '保留队列观察邀请'
  if (s.队列 !== '空') return '核实队列'
  if (s.限制解除 !== true) return '核实逃亡者剩余时间'
  return '入队并核实回显'
}
