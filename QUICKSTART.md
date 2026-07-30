# Roblox Studio Bridge — Quickstart

One-time install already done (see [SETUP.md](SETUP.md) if you ever need to redo it
or troubleshoot). This is what happens automatically from here on.

## Every day

1. **Open Roblox Studio**, any place/experience. The `RobloxBridge` plugin auto-loads
   from your local Plugins folder and starts polling `localhost:34873` — no action
   needed, works the same in any place you open.
2. **Open Claude Code**, in *any* project/directory — the `roblox-studio` MCP server
   is registered at **user scope**, so it launches automatically in every session,
   not just from this Viblox folder.
3. Ask Claude to read/write scripts, list or create/delete instances, get/set
   properties, or check the current Studio selection. That's it.

## Sanity check

`curl http://localhost:34873/health` → `{"ok":true,"pluginConnected":true}` means
both sides are up. If `pluginConnected` is `false`, Studio isn't open or the plugin
lost its connection — see SETUP.md's troubleshooting section.

## The two things that DON'T auto-update

- **Edited `studio-plugin/RobloxBridge.lua`?** Copy it to
  `%LOCALAPPDATA%\Roblox\Plugins\RobloxBridge.lua` and restart Studio — local plugins
  aren't hot-reloaded.
- **Edited `mcp-server/src/*.ts`?** Run `npm run build` in `mcp-server/`, then start a
  new Claude Code session — the server process is spawned fresh per session, so an
  already-running session keeps using the old code until restarted.

## Available tools

`get_script_source`, `set_script_source`, `list_children`, `create_instance`,
`delete_instance`, `get_selection`, `get_properties`, `set_properties`.

No arbitrary code execution (Roblox disables `loadstring` for plugins) — you still
hit Play and report results/errors back to Claude yourself.