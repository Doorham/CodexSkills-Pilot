// One in-flight request. A lost reply never authorizes a replay.
export function control(sky, window, timeout=4500) {
  let state='background'
  async function once(method,args={}) {
    if(state==='busy'||state==='unknown') throw Error('Stop and reobserve: '+state)
    if(state==='background' && method!=='activate_window') throw Error('Activate first')
    state='busy'
    let timer
    try {
      const expiry=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('No reply: '+method)),timeout)})
      const result=await Promise.race([sky[method]({...args,window}),expiry])
      state='ready'
      return result
    } catch(e) {
      state='unknown'
      throw e
    } finally { clearTimeout(timer) }
  }
  // Only group independent, already decided inputs. Never queue future screen coordinates.
  async function act({ground,middle,keys=[],observe=false,onKey},canContinue) {
    if(ground && middle) throw Error("Choose one movement input")
    if(ground || middle) {
      if(!(ground || middle).screenshotId)throw Error('Current ground observation required')
      if(!canContinue())return
      const {x,y,screenshotId}=ground || middle
      await once('click',{x,y,screenshotId,mouse_button:middle?'middle':'right'})
    }
    for(const key of keys) {
      if(!canContinue())return
      await once('press_key',{key})
      onKey?.(key,performance.now())
    }
    if(observe && canContinue()) return once('get_window_state',{include_screenshot:true,include_text:false})
  }
  return {act,activate:()=>once('activate_window'),key:key=>once('press_key',{key}),
    text:text=>once('type_text',{text}),status:()=>state}
}

// Resolve bindings at execution. No game-specific state in the input controller.
export async function execute(c, {advance,skill,toggle}, {ground,middle,bindings,canContinue,onKey}) {
  if (!advance && !skill && !toggle) return
  if (toggle && !middle) throw Error('Missing middle-click point')
  if (advance && !ground) throw Error('Missing ground')
  if (skill && !bindings?.[skill]) throw Error('Missing binding: '+skill)
  return c.act({middle:toggle ? middle : undefined,ground:advance ? ground : undefined, keys:skill ? [bindings[skill]] : [],
    observe:true,onKey},canContinue)
}
