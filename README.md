# Viblox

A local bridge that connects [Claude Code](https://claude.com/claude-code) directly
to Roblox Studio, so Claude can read/write scripts and manipulate instances in an
open place using only your existing Claude subscription — no API credits, no
hosted relay, everything stays on `localhost`.

## How it works

```
Claude Code  <--stdio (MCP)-->  mcp-server/  <--HTTP poll-->  studio-plugin/  <--Studio APIs-->  your place
```

- **`mcp-server/`** — a local Node process that speaks MCP over stdio to Claude Code,
  and exposes a tiny HTTP relay on `localhost:34873`.
- **`studio-plugin/RobloxBridge.lua`** — a Roblox Studio plugin that polls that relay
  and executes commands inside Studio (Luau has no socket server, so it has to poll).

## Tools available to Claude

`get_script_source`, `set_script_source`, `list_children`, `create_instance`,
`delete_instance`, `get_selection`, `get_properties`, `set_properties` — all
addressed by dot-separated instance paths like
`ServerScriptService.Combat.SpellCaster` or `Workspace.SpawnPoint`.

`get_properties`/`set_properties` handle Roblox-specific value types (Vector3,
CFrame, Color3, UDim2, BrickColor, Enum) via tagged objects since they have no
native JSON form.

**Not included:** arbitrary Luau execution. Roblox disables `loadstring` for
plugins, so there's no "run this code and show me the result" loop — you test in
Studio (hit Play) and report results back to Claude yourself.

## Setup

First time on a machine: see [SETUP.md](SETUP.md).

Already set up and just want the day-to-day version (what auto-starts vs. what
needs a manual step after an edit): see [QUICKSTART.md](QUICKSTART.md).
