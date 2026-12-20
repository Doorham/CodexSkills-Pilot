import {readFileSync} from 'node:fs'
import {createHash,randomUUID} from 'node:crypto'
import {digests} from './guide-digests.mjs'

const maps=new Map([['奥山','alterac-valley'],['奥特兰克山谷','alterac-valley'],['暗矛群岛','darkspear-islands'],['战歌峡谷','warsong-gulch'],['阿拉希盆地','arathi-basin']])
export function guides(initial){
  const delivered=new Set(), batch=new Map()
  let ticket, map
  function load(name){
    if(delivered.has(name)||batch.has(name))return
    const text=readFileSync(new URL('../'+name,import.meta.url),'utf8').replace(/^\uFEFF/,'').replace(/\r\n/g,'\n')
    if(!text.trim()||createHash('sha256').update(text).digest('hex')!==digests[name])
      throw Error('Missing or mismatched guide: '+name)
    batch.set(name,Object.freeze({name,text}))
    ticket=randomUUID()
  }
  function requireFor(s={}){
    if(s.战场 && !maps.has(s.战场))throw Error('Unsupported map')
    const next=maps.get(s.战场)
    if(next && map!==next){
      if(map){
        for(const name of ['references/'+map+'.md','references/alterac-alliance-route.md']){
          delivered.delete(name)
          if(batch.delete(name))ticket=randomUUID()
        }
      }
      map=next
    }
    if(map)load('references/'+map+'.md')
    if(map==='alterac-valley' && s.阵营!=='部落')load('references/alterac-alliance-route.md')
    if(s.阶段==='场外'||s.需要准备||s.职业准备==='自动识别'||s.职业准备==='手动补项')load('references/preparation.md')
    return batch.size===0
  }
  for(const name of ['SKILL.md','references/controller.md','references/双对话协作.md'])load(name)
  requireFor(initial)
  return {requireFor,ready:()=>!batch.size,
    read:()=>({ticket,documents:[...batch.values()]}),
    confirm(value){
      if(!ticket || ticket!==value || !batch.size)throw Error('Need current guide receipt')
      for(const name of batch.keys())delivered.add(name)
      batch.clear()
      ticket=undefined
    }}
}
