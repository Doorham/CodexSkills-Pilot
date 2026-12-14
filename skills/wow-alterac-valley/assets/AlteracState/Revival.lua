local addonName, addon = ...
local awaitingRevival = false

local function Readable(value)
    if issecretvalue and issecretvalue(value) then
        return nil
    end
    return value
end

local function InBattleground()
    local _, instanceType = GetInstanceInfo()
    return Readable(instanceType) == "pvp"
end

local function AnnounceRevival()
    print("[战场] 已复活")
    local path = [[Interface\AddOns\]] .. addonName .. [[\Sounds\revived.ogg]]
    if not PlaySoundFile(path, "Master") then
        print("[战场] 已复活提示音未播放")
    end
end

addon.testRevived = AnnounceRevival

local frame = CreateFrame("Frame")
frame:RegisterEvent("PLAYER_ENTERING_WORLD")
frame:RegisterEvent("PLAYER_DEAD")
frame:RegisterEvent("PLAYER_ALIVE")
frame:RegisterEvent("PLAYER_UNGHOST")
frame:SetScript("OnEvent", function(_, event)
    if event == "PLAYER_ENTERING_WORLD" or event == "PLAYER_DEAD" then
        awaitingRevival = InBattleground() and Readable(UnitIsDeadOrGhost("player")) == true
        return
    end

    if awaitingRevival and InBattleground() and Readable(UnitIsDeadOrGhost("player")) == false then
        awaitingRevival = false
        AnnounceRevival()
    end
end)
