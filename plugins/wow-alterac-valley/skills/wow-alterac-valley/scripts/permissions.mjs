// The controller snapshots these constraints with the observation. Caller labels alone never pick a permit.
export function permit(s,a){
  if(a.exit)return 'exit'
  if(a.profession)return 'profession'
  if(a.camera)return 'camera'
  if(a.skill)return 'skill'
  if(a.toggle)return 'toggle'
  if(a.inspect)return 'bag'
  if(a.purpose)return a.purpose
  if(s.阶段!=='场内')throw Error('Unclassified decision')
  if(s.生命==='死亡')return 'release'
  if(a.advance)return 'move'
  if(s.职责==='守点' && s.目标已到)return 'hold'
  if(s.职责==='交互')return 'interact'
  return 'navigate'
}
export function authorize(g,type,value){
  const p=g.purpose
  const reject=()=>{throw Error('Input does not match decision: '+p)}
  if(type==='ui'){
    const allowed={bag:['背包'],setup:['设置'],prepare:['设置','职业'],invite:['进场'],
      queue:['队列','交互'],skill:['职业'],manual:['职业'],interact:['交互'],release:['释放'],
      map:['地图'],broadcast:['播报']}
    if(!allowed[p]?.includes(value.用途))reject()
    return
  }
  if(type==='text'){
    if(typeof value!=='string'||/[\r\n]/.test(value))reject()
    const allowed={setup:['/avstate setup','/avstate options'],prepare:['/avkeys','/avkeys auto','/avkeys off'],
      reload:['/reload'],sound:['/avstate test-revived',...(g.alterac?['/avstate test']:[])],status:['/avstate send']}
    if(p==='broadcast' && g.broadcast && /^\/(?:i|instance|副本) [^/\s].*$/i.test(value))return
    if(!allowed[p]?.includes(value))reject()
    if(p==='sound' && (!g.soundArmed || (value==='/avstate test' && !g.receiverStarted)))reject()
    return
  }
  if(type==='keys'){
    const {keys,ground,middle}=value
    if(ground && !(p==='move'||p==='queue'&&g.approach||p==='navigate'&&g.gate))reject()
    if(middle && p!=='toggle')reject()
    if(!keys.length)return
    if(p==='skill')return // exact skill binding is checked by the controller
    if(p==='manual' && /^(?:[a-z0-9=-]|F(?:[1-9]|1[0-2]))$/i.test(g.manualKey??'') && g.manualKey && keys.length===1 && keys[0]===g.manualKey)return
    if(p==='bag' && keys.length===1 && /^b$/i.test(keys[0]))return
    if((['navigate','move'].includes(p)||p==='queue'&&g.approach) && keys.every(k=>/^(?:[wasdqe]|up|down|left|right|space)$/i.test(k)))return
    if(p==='map' && keys.length===1 && /^m$/i.test(keys[0]))return
    if(['setup','prepare','sound','reload','broadcast','status'].includes(p) && keys.length===1 &&
       /^enter$/i.test(keys[0])){
      if(g.chatStep==='待打开' && (p!=='sound'||g.soundArmed))return
      if(g.chatStep==='已核对待提交')return authorize(g,'text',g.command)
    }
    reject()
  }
}
export function cause(s){
  if(s.暂停)return 'pause'
  if(s.实体Esc)return 'esc'
  if(s.达标)return 'limit'
  if(s.人工交还)return 'manual'
  if(s.控制异常||s.结果未知)return 'technical'
  if(s.无法观察 || (s.异常提示 && s.阶段!=='结算'))return 'unsafe'
}
export const technical=reason=>['review','technical'].includes(reason)
export function canRecheck(record,e){
  const reason=record.stopReason
  if(!record.halt||e?.stopId!==record.stopId||!record.stopId)return false
  if(reason==='manual' && e.工具已交还!==true)return false
  if(reason==='limit' && e.新目标已授权!==true)return false
  return e.用户明确恢复===true && typeof e.恢复消息ID==='string' && !!e.恢复消息ID.trim() &&
    e.恢复消息ID!==record.lastResume
}
