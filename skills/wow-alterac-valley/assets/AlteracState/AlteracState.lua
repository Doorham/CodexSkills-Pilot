local addonName, addon = ...
local alteracInstanceID = 30
local alteracNames = {
    ["奥特兰克山谷"] = true,
    ["奧特蘭克山谷"] = true,
    ["Alterac Valley"] = true,
}

local labels = {
    idle = "未在奥山排队或参战",
    queued = "已加入奥山队列",
    invited = "已收到奥山邀请",
    loading = "已接入奥山，等待场景载入",
    in_battleground = "已进入奥山，阶段待确认",
    waiting = "奥山准备中",
    in_progress = "奥山进行中",
    alliance_won = "联盟获胜",
    horde_won = "部落获胜",
    draw = "奥山平局",
    result_unknown = "奥山已结算，胜方待确认",
    unknown = "奥山状态暂不可读",
    test = "接收器测试信号",
}

local state
local observedAlterac = false
local completed = false
local eventWinner
local updateScheduled = false
local queuedSounds = {}
local playingSound = false

local function Public(value)
    if issecretvalue and issecretvalue(value) then
        return nil
    end
    return value
end

local function InAlterac()
    local name, instanceType, _, _, _, _, _, instanceID = GetInstanceInfo()
    return Public(instanceType) == "pvp" and (
        Public(instanceID) == alteracInstanceID or alteracNames[Public(name)] == true
    )
end

local function ReadQueue()
    if type(GetMaxBattlefieldID) ~= "function" or type(GetBattlefieldStatus) ~= "function" then
        return "unknown"
    end

    local maxSlots = Public(GetMaxBattlefieldID())
    if type(maxSlots) ~= "number" then
        return "unknown"
    end

    local queued, loading, hasUnidentifiedQueue = false, false, false
    for index = 1, maxSlots do
        local status, mapName = GetBattlefieldStatus(index)
        status, mapName = Public(status), Public(mapName)
        if alteracNames[mapName] then
            if status == "confirm" then
                return "invited"
            end
            queued = queued or status == "queued"
            loading = loading or status == "active"
            hasUnidentifiedQueue = hasUnidentifiedQueue or status == "locked"
        elseif (not mapName or mapName == "") and status ~= "none" and status ~= nil then
            hasUnidentifiedQueue = true
        end
    end

    if queued then
        return "queued"
    elseif loading then
        return "loading"
    elseif hasUnidentifiedQueue then
        return "unknown"
    end
    return "idle"
end

local function ReadResult()
    local winner = Public(C_PvP.GetActiveMatchWinner())
    if type(winner) ~= "number" or winner < 0 then
        winner = eventWinner
    end
    if type(winner) ~= "number" or winner < 0 then
        return "result_unknown"
    end
    if winner ~= 0 and winner ~= 1 then
        return "draw"
    end

    -- Forever's results screen uses the player's scoreboard slot and faction.
    local slot = Public(GetBattlefieldArenaFaction())
    local faction = Public(UnitFactionGroup("player"))
    if (slot ~= 0 and slot ~= 1) or (faction ~= "Alliance" and faction ~= "Horde") then
        return "result_unknown"
    end
    if (winner == slot) == (faction == "Alliance") then
        return "alliance_won"
    end
    return "horde_won"
end

local function ReadState()
    if not InAlterac() then
        eventWinner = nil
        completed = false
        local queueState = ReadQueue()
        if observedAlterac and queueState == "loading" then
            -- A stale 'active' queue can briefly survive the trip back to the city.
            return "idle"
        end
        observedAlterac = false
        return queueState
    end

    observedAlterac = true
    if completed or Public(C_PvP.IsMatchComplete()) then
        return ReadResult()
    end

    local phase = Public(C_PvP.GetActiveMatchState())
    if phase == Enum.PvPMatchState.Waiting or phase == Enum.PvPMatchState.StartUp then
        return "waiting"
    elseif phase == Enum.PvPMatchState.Engaged or phase == Enum.PvPMatchState.PostRound then
        return "in_progress"
    end
    return "in_battleground"
end

local function PlayNextSound()
    if playingSound or #queuedSounds == 0 then
        return
    end

    local signal = table.remove(queuedSounds, 1)
    playingSound = true
    local didPlay = PlaySoundFile("Interface\\AddOns\\" .. addonName .. "\\Sounds\\" .. signal .. ".ogg", "Master")
    if not didPlay then
        print("[奥山状态] 提示音未播放，接收器可能收不到本次状态。")
    end
    C_Timer.After(0.85, function()
        playingSound = false
        PlayNextSound()
    end)
end

local function Report(signal)
    print("[奥山状态] " .. labels[signal])
    table.insert(queuedSounds, signal)
    PlayNextSound()
end

local function Refresh()
    local updated = ReadState()
    if updated ~= state then
        state = updated
        Report(state)
        return true
    end
    return false
end

local frame = CreateFrame("Frame")
frame:RegisterEvent("PLAYER_ENTERING_WORLD")
frame:RegisterEvent("UPDATE_BATTLEFIELD_STATUS")
frame:RegisterEvent("PVP_MATCH_ACTIVE")
frame:RegisterEvent("PVP_MATCH_STATE_CHANGED")
frame:RegisterEvent("PVP_MATCH_COMPLETE")
frame:SetScript("OnEvent", function(_, event, winner)
    if event == "PVP_MATCH_COMPLETE" and InAlterac() then
        completed = true
        eventWinner = Public(winner)
    end
    if not updateScheduled then
        updateScheduled = true
        C_Timer.After(0, function()
            updateScheduled = false
            Refresh()
        end)
    end
end)

local settings = {
    {"autoInteract", "点击移动", 1},
    {"cameraSmoothTrackingStyle", "点击移动视角", 2},
    {"cameraSmoothStyle", "镜头跟随", 2},
    {"Sound_EnableSoundWhenGameIsInBG", "背景声音", 1},
}
local getSetting = C_CVar and C_CVar.GetCVar or GetCVar
local setSetting = C_CVar and C_CVar.SetCVar or SetCVar

local function readSetting(key)
    local ok, value = pcall(getSetting, key)
    if ok and not (issecretvalue and issecretvalue(value)) then
        return tonumber(value)
    end
end

local panel, boxes = nil, {}
local function refreshBoxes()
    for i, box in ipairs(boxes) do
        local item = settings[i]
        local value = readSetting(item[1])
        box:SetChecked(value == item[3])
        if value == nil then box:Disable() else box:Enable() end
    end
end

local function togglePanel()
    if panel then
        if panel:IsShown() then panel:Hide() else refreshBoxes() panel:Show() end
        return
    end
    panel = CreateFrame("Frame", "AlteracStateOptions", UIParent)
    panel:SetSize(304, 196)
    panel:SetPoint("CENTER")
    panel:SetFrameStrata("DIALOG")
    panel:EnableMouse(true)
    local bg = panel:CreateTexture(nil, "BACKGROUND")
    bg:SetAllPoints()
    bg:SetColorTexture(0.035, 0.045, 0.065, 0.96)
    local title = panel:CreateFontString(nil, "OVERLAY", "GameFontNormalLarge")
    title:SetPoint("TOPLEFT", 16, -14)
    title:SetText(addonName)
    local close = CreateFrame("Button", nil, panel, "UIPanelCloseButton")
    close:SetPoint("TOPRIGHT")
    close:SetScript("OnClick", function() panel:Hide() end)
    for i, item in ipairs(settings) do
        local box = CreateFrame("CheckButton", "AlteracStateOption"..i, panel, "UICheckButtonTemplate")
        boxes[i] = box
        box:SetSize(28, 28)
        box:SetPoint("TOPLEFT", 12, -40 - (i-1)*36)
        local label = box:CreateFontString(nil, "OVERLAY", "GameFontHighlight")
        label:SetPoint("LEFT", box, "RIGHT", 4, 0)
        label:SetText(item[2] .. (item[3] == 2 and " · 总是调整视角" or ""))
        box:SetHitRectInsets(0, -236, 0, 0)
        box:SetScript("OnClick", function(self)
            local target = self:GetChecked() and item[3] or 0
            if readSetting(item[1]) ~= nil then
                pcall(setSetting, item[1], tostring(target))
            end
            refreshBoxes()
            if readSetting(item[1]) ~= target then
                print("[AlteracState] 未生效：" .. item[2])
            end
        end)
    end
    refreshBoxes()
end

local function applySettings()
    for _, item in ipairs(settings) do
        local current = readSetting(item[1])
        if current and current ~= item[3] then
            pcall(setSetting, item[1], tostring(item[3]))
        end
    end
    refreshBoxes()
    local failures = {}
    for _, item in ipairs(settings) do
        local current = readSetting(item[1])
        if current ~= item[3] then
            failures[#failures+1] = item[2] .. "（" .. (current or "无法读取") .. "）"
        end
    end
    if #failures == 0 then
        print("[AlteracState] 4/4 已确认：点击移动已开，两处视角均为总是调整，背景声音已开。")
    else
        print("[AlteracState] 未通过：" .. table.concat(failures, "、"))
    end
end

local function showSettings(self)
    GameTooltip:SetOwner(self, "ANCHOR_LEFT")
    GameTooltip:SetText(addonName)
    for _, item in ipairs(settings) do
        local value = readSetting(item[1])
        local ok = value == item[3]
        local status = ok and (value == 2 and "总是调整视角" or "已开启")
            or (value and "待调整" or "无法读取")
        GameTooltip:AddDoubleLine(item[2], status, 1, 1, 1, ok and 0.35 or 1, ok and 1 or 0.55, 0.35)
    end
    GameTooltip:AddLine("左键打开或关闭设置", 1, 0.82, 0)
    GameTooltip:Show()
end

local function createMinimapButton()
    if not Minimap or _G.AlteracStateMinimapButton then return end
    local button = CreateFrame("Button", "AlteracStateMinimapButton", Minimap)
    button:SetSize(32, 32)
    button:SetFrameStrata("MEDIUM")
    button:SetFrameLevel(Minimap:GetFrameLevel() + 8)
    local radius = Minimap:GetWidth() / 2 + 3
    button:SetPoint("CENTER", Minimap, "CENTER", -radius * 0.8, -radius * 0.6)
    local icon = button:CreateTexture(nil, "ARTWORK")
    icon:SetTexture("Interface\\Icons\\INV_BannerPVP_02")
    icon:SetSize(20, 20)
    icon:SetPoint("CENTER")
    icon:SetTexCoord(0.06, 0.94, 0.06, 0.94)
    local rim = button:CreateTexture(nil, "OVERLAY")
    rim:SetTexture("Interface\\Minimap\\MiniMap-TrackingBorder")
    rim:SetSize(54, 54)
    rim:SetPoint("TOPLEFT", button, "TOPLEFT", 0, 0)
    button:SetHighlightTexture("Interface\\Minimap\\UI-Minimap-ZoomButton-Highlight")
    button:RegisterForClicks("LeftButtonUp")
    button:SetScript("OnEnter", showSettings)
    button:SetScript("OnLeave", function() GameTooltip:Hide() end)
    button:SetScript("OnClick", function(self)
        GameTooltip:Hide()
        togglePanel()
    end)
end

local launcher = CreateFrame("Frame")
launcher:RegisterEvent("PLAYER_LOGIN")
launcher:SetScript("OnEvent", createMinimapButton)

SLASH_ALTERACSTATE1 = "/avstate"
SlashCmdList.ALTERACSTATE = function(message)
    local command = message:match("^%s*(%S*)")
    if command == "setup" then
        applySettings()
    elseif command == "options" then
        togglePanel()
    elseif command == "test" then
        Report("test")
    elseif command == "test-revived" and addon.testRevived then
        addon.testRevived()
    elseif command == "send" then
        if not Refresh() then
            Report(state)
        end
    else
        print("[奥山状态] " .. labels[ReadState()] .. "  /avstate setup 设置，/avstate send 重发，/avstate test 测试接收器")
    end
end
