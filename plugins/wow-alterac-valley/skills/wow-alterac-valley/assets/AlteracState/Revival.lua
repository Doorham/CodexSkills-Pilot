local addonName, addon = ...
local frame=CreateFrame("Frame")
local pending,elapsed,inside=false,0,false
local function public(v)
    if issecretvalue and issecretvalue(v) then return nil end
    return v
end
local function announce()
    local text="[战场] 已复活"
    print(text)
    if UIErrorsFrame then pcall(UIErrorsFrame.AddMessage,UIErrorsFrame,text,0.3,1,0.5,1) end
    local ok,played=pcall(PlaySoundFile,[[Interface\AddOns\]]..addonName..[[\Sounds\revived.ogg]],"Master")
    if not ok or not played then print("[战场] 已复活提示音未播放") end
end
addon.testRevived=announce
local function check()
    local _,kind=GetInstanceInfo()
    kind=public(kind)
    if not kind then return end
    if kind~="pvp" then pending=false; inside=false; return end
    inside=true
    local dead=public(UnitIsDeadOrGhost("player"))
    if dead==true then
        pending=true
    elseif dead==false and pending then
        pending=false
        announce()
    end
end
for _,e in ipairs({"PLAYER_ENTERING_WORLD","PLAYER_LEAVING_WORLD","PLAYER_DEAD","PLAYER_ALIVE","PLAYER_UNGHOST"}) do frame:RegisterEvent(e) end
frame:SetScript("OnEvent",function(_,event)
    if event=="PLAYER_LEAVING_WORLD" then pending=false;inside=false;return end
    if event=="PLAYER_ENTERING_WORLD" then pending=false;inside=true end
    check()
end)
frame:SetScript("OnUpdate",function(_,dt)
    if not inside then return end
    elapsed=elapsed+dt
    if elapsed>=0.15 then elapsed=0;check() end
end)
