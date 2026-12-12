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

SLASH_ALTERACSTATE1 = "/avstate"
SlashCmdList.ALTERACSTATE = function(message)
    local command = message:match("^%s*(%S*)")
    if command == "test" then
        Report("test")
    elseif command == "test-revived" and addon.testRevived then
        addon.testRevived()
    elseif command == "send" then
        if not Refresh() then
            Report(state)
        end
    else
        print("[奥山状态] " .. labels[ReadState()] .. "  /avstate send 重发，/avstate test 测试接收器")
    end
end
