# 控制器接口、调用与移动细节

- Windows 自动输入要求同一 Node 会话可调用当前 Computer Use 接口。适配器需提供 activate_window、get_window_state、press_key、click、type_text。支持 drag 与 scroll 时可用于受控镜头恢复。新版接口返回 screenshots 数组时，控制器从实际取景中绑定原生截图 ID，并为该次取景签发唯一的 screenshotId；输入时由控制器传回原生截图 ID。先核对窗口、前台和输入权。无法接通控制器时保持只读并说明原因，禁止直接用桌面工具、旧脚本或独立职业程序代发。纯查询、模拟和独立监听不占用输入权。
- 受限 Node 会话没有 process 时，从本机已核实的 LOCALAPPDATA 构造 `runtime:{env:{LOCALAPPDATA:实际路径}}` 传给 control；单独 connect 的第三个参数直接传这个 runtime 对象。控制器仍使用同一输入所有权文件，旧控制器进程无法核实时拒绝异常恢复。
- 普通观察与单组控制调用的 functions.exec 外层用 `// @exec: {"yield_time_ms":3500}`，避免 1000 毫秒提前返回把约 1–2 秒的正常动作拆成另一次 wait。只有调用实际仍在执行时才等待原调用，禁止并发补发。MRTR、控制失联或结果未知时立即报告并停止本轮连接。超时会锁住后续输入。若 `c.record().callPending` 为真，旧调用仍在进行，暂不能关闭或移交控制器。迟到的回执只保留待核施法。旧调用结束后按原流程交接，核实实际结果和恢复条件后只补缺项。用户接手和暂停优先。

**输入入口**　从当前安装的 [control.mjs](../scripts/control.mjs) 导入 control 和 execute，启动后复用一个控制器。独立 [plan](../scripts/next.mjs) 和 next 用于模拟或展示，其返回值不能发键。需要报告明确点名时可独立使用同一模块的 namedReport 核对当场原话，结果不会改变现场决策。以下为调用顺序，现场字段由执行端从当前窗口核实。

```js
const c = control(sky, windowId, {thread: threadId, previous: previousThreadId, 战场, 阵营, 需要准备, onReview: 普通进度报告})
const batch = c.guides()
console.log(batch.documents) // 仅送入本接管对话上下文，逐文读取全文
```

阅读全文后在同一会话下一次调用，禁止在输出前或同一脚本里自动回签。

```js
c.confirmGuides(batch.ticket)
// 先核对 c.record().halt 和运行日志。明确暂停期间不激活也不观察。
// 已获准且有输入权时首次激活，前台保持期间不重复激活。
await c.activate()
const view = await c.observe()
// 若已锁定，先按「键鼠、暂停和移动」核实解除条件，满足条件后用本次画面 resume。
// 萨满的现场还需包含下方职业回读和当前已核实的职业键位。
let action = c.plan({...现场, screenshotId:view.screenshotId})
if (action.blocked) {
  console.log(action.reason, c.guides().documents) // 按原因只读核实、恢复技术锁或执行真正的交还
} else if (action.exit) {
  await c.exit({...已核实的离场按钮, 用途:'离场', screenshotId:view.screenshotId}, action, canContinue)
} else if (现场.生命 === '死亡') {
  const nextView = await c.ui({...已核实的释放按钮, 用途:'释放', screenshotId:view.screenshotId},action,canContinue,{observe:true})
} else if (action.profession) {
  await c.profession(gamePid, action, canContinue)
} else if (action.camera) {
  const nextView = await c.camera(已核实的镜头操作,action,canContinue)
} else if (action.advance || action.skill || action.toggle) {
  const nextView = await execute(c,action,{ground,middle,bindings,canContinue,onKey})
  // nextView 是组末新画面，直接判读并供下一次 c.plan 使用，不再补拍。
} // 其余按理由核实对应操作。等待和复查不发键。
```

- 本机当前 Windows 用户共享一个输入所有者。首次运行用实际聊天 ID，previousThreadId 留空，正常换聊天用新旧两个 ID。无当前画面、重复取景凭证、动作已消费、旧进程仍占有、交接关系不符或当前控制器未签发动作，一律不输入。判断绑定本次取景，时限见[取景与守点复查](../SKILL.md#取景与守点复查)。新判断、取景、暂停和交接均作废旧动作。画面看不清时重新观察。调用者必须使用 observe 返回的 screenshotId，不自行生成取景凭证、拼装时间或套用旧聊天的现场。
- 只有获授权且仍在运行时才传「运行:true」。明确暂停、实体 Esc、达标、人工交还和未知结果优先。工具要求交还时按工具要求处理。用户普通操作先让出。每组只提交互不依赖的已确认输入，不用旧观察决定下一组。仅委托自动识别并发键时才启用职业程序，独立监听按需执行 Listen。
- 每次检查 canContinue 同步返回当前授权与输入权是否有效。独立键组用 c.act({action,keys,observe:true},canContinue)，execute 已自带组末取景。单键 c.key(key,action,canContinue,{observe:true})、文字 c.text(text,action,canContinue,{observe:true})、界面 c.ui(point,action,canContinue,{observe:true}) 和结算 c.exit(point,action,canContinue,{observe:true}) 也可直接返回组末画面。只看一次返回的画面，立即用于下一次判断。传 observe:false 或省略时，按实际需要再观察。按键时刻由 onKey(key,ms) 记录。萨满缺盾或需变狼时，优先用 execute、实际验证的 bindings（盾、狼）和组末画面；该动作只允许一项职业输入。ground、middle 和界面位置必须带本次 x、y、screenshotId。普通按钮用途限背包、地图、设置、队列、进场、职业、释放、交互、播报。离场只走 c.exit，场外「核对背包」为 true 时仅允许 B 或背包按钮。补盾、变狼按主文规定的顺序分别核实。
- 场内核实战场全名、角色名、职业、生命，存活时填职责（推进、跟队、守点、交互）、对象、现场依据。暗矛联盟出口核对阵营和门未开状态。读条、门未开、位移失败、异常提示及限制解除均取自现场。无可执行目标或无法观察时如实填入，交还用户。
- 交接或新控制器必须重新接收文档。战场暂未知可省略，先做只读定位，场内、场外和结算判断都传战场。场外、首次准备传「需要准备:true」。换图、补准备时若出现新增文档，读取 c.guides() 的 documents 全文，使用同批 ticket 调 c.confirmGuides 后重判，原图过期则重拍。同一控制器不重复读未变文档。缺文件或校验不符时从同一发行版补齐，禁止跳过。确认由执行端完成，不询问用户。
- c.record().stopReason 区分 temporary 临时让出、pause 暂停、esc 实体 Esc、manual 工具交还、limit 达标、unsafe 无法安全执行、unknown 旧记录原因不明、technical 技术异常、review 守点到期。临时让出用 await c.interrupt()，新图确认输入空闲后重新判断。暂停用 await c.halt()，其余事件及时向 c.plan 如实传入。结束用 await c.close()，换聊用 await c.close(true)。
- halt 为真时先按[恢复条件](../SKILL.md#键鼠暂停和移动)判断。除 technical、review 外，禁止激活或观察，直到收到真实新恢复指令并调用 `c.authorizeObservation({stopId:c.record().stopId,用户明确恢复:true,恢复消息ID:新消息ID})`。manual 还要工具已交还:true，limit 还要新目标已授权:true。仅允许核实现场。技术锁可直接只读核实，不等用户提醒。
- 条件满足后用新图调用 `c.resume({授权恢复:true,现场可执行:true,screenshotId:view.screenshotId})` 再 plan。technical、review 还须逐项证实并在 resume 同传「旧调用已结束:true,结果已核实:true,故障已解除:true,输入空闲:true,原授权有效:true」。失联时先查原调用，按实际状态重新连接。禁止用技术恢复解除明确暂停。
- 决定只准执行对应动作。结算传 `结算回读:{screenshotId,标题,按钮:'离开比赛',x,y}`，标题取实见胜负，c.exit 必须点同图同坐标。奥山灵魂已在墓地等待时另传「墓地等待复活:true」，仍禁止移动。开图传「查看地图、看图授权」，播报传「本轮播报、发言授权」，奥山重发传「需要重发状态」，场外军官重试走位传「军官交互失败」，手动补项传「已核实技能键」。字段按事实填写。命令框未开传「命令框状态:'待打开'」再按 Enter，c.text 只填对应命令，读回全文后传「命令框状态:'已核对待提交',已核对命令:实际全文」才可用 Enter 提交。各步重新 plan。

- 「背包已核」只在本次应查余额与奖章已确认后成立。首次接手、暂停恢复和回城时重置。停手线优先于邀请。
- 死亡计划只允许点击「释放」。场内交互须传用途「交互」及实际对象类型「旗帜」「友方」或「场景物件」，右击地面要避开人物。场外军官仍用右击交互。禁止用 Tab、退狼或右击敌人接战。

### 萨满职业回读

用刚读过的同一画面填写，直接把结果交给 c.plan。职业键位来自本角色实读的技能名称与单键绑定，换角色、换动作条或回显冲突时重核。每次计划都从当前图重建职业回读，不能复制旧值或仅替换截图 ID。

```js
const action = c.plan({
  ...现场, screenshotId:view.screenshotId, 职业:'萨满', 职业准备:'界面萨满',
  职业键位:bindings,
  职业回读:{screenshotId:view.screenshotId, 盾:当前盾, 狼:当前狼形, 冷却结束:当前冷却结束}
})
```

- 本人确有闪电之盾时填字符串「闪电之盾」，确认缺失时填 false，未能辨认时留空并核实。水之护盾、其他人的盾、键位提示和施法尝试均不能证明闪电之盾已生效。狼形、冷却按实况填布尔值。旧版顶层盾、狼和时间不作为现场凭据。
- 使用 execute 和同一份 bindings，例如经当前角色核对后的 `{盾:'F',狼:'F1'}`。每次仅发当前计划对应技能。若用界面按钮，c.ui 的点位另传 `用途:'职业'` 和 `技能:'闪电之盾'` 或 `技能:'幽魂之狼'`，用提示核对全名。按键和按钮都读回组末图。
- 死亡、灵魂、场外、换角色或新复活清除旧生命补盾计时。用户临时操作期间以只读画面核实生命变化。接回后重新核实增益和形态。漏见死亡时只在实际复活那次传 `本次实际复活:true`。本次补盾后核实成功再变狼，两次输入至少间隔2秒。公共冷却仍在进行时先等结束。补盾或变狼后先核对实际效果，回显延迟时只读核实。已确认施法失败才在当次职业回读内填 `补盾失败已核实:true` 或 `变狼失败已核实:true` 重试。进场或复活后，用一行记录本人盾、狼的核实结果和未完成项。

- 通过 `c.close(true)` 正常换聊时，控制器传递同一角色尚待核验的施法和补盾剩余间隔。新接管端用当前画面重读盾、狼和冷却，沿用本轮已核实的键位，禁止重放旧动作。

### 真实跟队

- 跟队职责须有当前画面中明确的同阵营玩家或小队，且其正在执行符合本轮授权的实际战场任务。按现有控制器选择其前进方向上可走的地面点，组末连续观察队友走向、双方距离、实际位移、旗点与来敌。前路直达才接远点，同时保留足够转向和停步余量。
- 客户端原生跟随功能若在当前战场已确认正常可用，可作为短段辅助移动。先核实同阵营目标、当前跟随确实生效、已有可执行的解除方式和持续观察条件。实际场内选项灰色、目标失踪或跟随失效时，按现场执行主动跟队走法。不可尝试绕开客户端限制或放任角色脱离观察。
- 跟队目标转向、受敌、自己受击、到点、脱队、用户输入、停手条件等变化立即重判，按原授权路线响应地形与队友走向。跟队期间以组末画面连续复查，推进轮次的等待时间不能延迟处理当下战况。频道发言须当次授权。

### 中键自动行走与点击移动

- 四图通用。朝向已对准，前方开阔、直行余量覆盖下一次判断和停步时，传「直行安全」。确认静止、自动行走关闭、中键绑定可用时，plan 返回一次 start。middle 取当前游戏画面非界面区的 {x,y,screenshotId}。已知操作可直接 c.act({action,middle,observe:true},canContinue)。无需先试 W。
- 途中看前路、兼做已定动作，保持自动行走时不重复点中键。提前给转向留出距离，传「需要转向」或直行不再安全时，确认仍在自动行走才执行 stop。收尾确认停止。中键是切换键，接管、受控或调用结果不明后不能凭旧指令反推开关，不能盲补。用户接手立即让出。
- 短路、门洞、桥边、贴水、视野受阻或无法及时停步时，使用点击移动精确落位。不能保证停下就不启动自动行走。仅测试启停可短走，不给正常直道固定半秒限时。

### 镜头与地形重新定位

因镜头遮挡而无法核实前方落点，先停已开启的自动行走。角色实际停稳、当前职责仍确定时，可传「镜头需重定位:true, 移动中:false, 自动行走:false」；仅取得 camera 动作后使用 c.camera 的单次旋转或缩放，始终复用组末新画面。当前截图坐标和原生工具能力均须核实。镜头能够判清路面后重新判断实际推进。奥山具体路线、地图朝向及操作参数见[联盟路线与镜头恢复](alterac-alliance-route.md)。
