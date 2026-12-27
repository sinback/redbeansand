-- Hyprland integration for redbeansand.
---@module 'hl'
-- Loaded from hyprland.lua (see the redbeansand section there).

local WORKSPACE = "name:redbeansand"
local CLASS = "^io\\.Astal\\.redbeansand$"

-- Repo root, derived from this file's path (<root>/hypr/redbeansand.lua).
local ROOT = debug.getinfo(1, "S").source:match("^@(.*)/hypr/[^/]+$")
local LAUNCHER = ROOT .. "/bin/redbeansand"

-- SUPER+` : same as clicking the waybar bean. Starts the app if needed, then
-- switches to its workspace.
hl.bind("SUPER + grave", hl.dsp.exec_cmd(LAUNCHER .. " open"))

-- The redbeansand window *is* the workspace: no gaps, borders or rounding,
-- so it fills everything below waybar edge to edge.
hl.workspace_rule({
    workspace = WORKSPACE,
    gaps_in = 0,
    gaps_out = 0,
    border_size = 0,
    no_border = true,
    no_rounding = true,
    no_shadow = true,
})

-- Wherever it's opened from, the app's window lives on its own workspace.
-- "silent" so starting the app in the background doesn't steal focus.
hl.window_rule({
    name = "redbeansand-home",
    match = { class = CLASS },
    workspace = WORKSPACE .. " silent",
})
