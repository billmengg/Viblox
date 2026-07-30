# Roblox Studio ↔ Claude Code bridge — setup

This connects Claude Code directly to Roblox Studio so it can read/write scripts and
manipulate instances in your open place, using only your existing Claude subscription
(no API credits, no RoCode, no hosting).

Three pieces:
1. **`mcp-server/`** — a local Node process. Claude Code talks to it over stdio (MCP);
   it exposes a tiny local HTTP relay on `localhost:34873`. Already built.
2. **`studio-plugin/RobloxBridge.lua`** — a Roblox Studio plugin that polls that relay
   and executes commands inside Studio. Already written, not installed yet.
3. Claude Code's MCP config — already registered (`roblox-studio` → `mcp-server/dist/index.js`).

## 1. Install the Studio plugin

Studio auto-loads any `.lua` file dropped in your local Plugins folder.

1. Open File Explorer and go to:
   `%LOCALAPPDATA%\Roblox\Plugins`
   (paste that into the address bar — create the folder if it doesn't exist)
2. Copy `studio-plugin/RobloxBridge.lua` from this project into that folder.
3. Open (or restart) Roblox Studio.

## 2. Grant HTTP permission

The plugin needs to call `localhost:34873`. The first time it tries, one of two things
will happen — try in this order:

- **A permission popup appears** asking to allow this plugin to make HTTP requests.
  Click Allow (or "Always Allow" so you don't get asked every session).
- **Nothing happens / requests silently fail.** Go to Studio menu → **Game Settings** →
  **Security** → enable **"Allow HTTP Requests"**, then reopen the place.

Open the Studio **Output** window (View → Output) — once connected you should see:
```
[RobloxBridge] starting, polling http://localhost:34873
[RobloxBridge] connected to MCP server at http://localhost:34873
```
If you see `lost connection` or nothing at all, the MCP server (step 3) probably isn't
running yet, or the HTTP permission above wasn't granted.

## 3. Start the MCP server

The server has to actually be running for any of this to work — it's not a background
service, it starts when Claude Code launches it.

```bash
cd mcp-server
npm run build   # only needed after you change the TypeScript source
```

Claude Code is already configured to launch it automatically (`roblox-studio` MCP
server, registered via `claude mcp add`). **Restart Claude Code** (or start a new
session) so it picks up the newly registered server — MCP servers are only connected
at session start.

To sanity-check the server works on its own, independent of Claude Code:
```bash
node dist/index.js
# in another terminal:
curl http://localhost:34873/health
# -> {"ok":true,"pluginConnected":true}   (true once Studio's plugin is polling it)
```

There's also `mcp-server/test-e2e.mjs`, a script that spins up a real MCP client, calls
`get_selection`, and simulates the plugin's poll/result side over HTTP — useful to
confirm the server itself is healthy without needing Studio open at all:
```bash
cd mcp-server && node test-e2e.mjs
```

## 4. Verify end-to-end

With Studio open (plugin installed + connected) and a fresh Claude Code session
(server registered):

1. Ask Claude Code to run the `get_selection` tool, or just say "what's selected in
   Roblox Studio right now?"
2. Select an object in Studio's Explorer, ask again — it should reflect the change.
3. Try `list_children` on `Workspace`, or ask Claude to read/write a script's source.

If a tool call times out ("waiting for the Roblox Studio plugin"), check, in order:
- Is Studio open with a place loaded?
- Does the Output window show `[RobloxBridge] connected`?
- Is `mcp-server` actually running (check `claude mcp list` shows it connected)?

## What's available right now

Eight tools: `get_script_source`, `set_script_source`, `list_children`,
`create_instance`, `delete_instance`, `get_selection`, `get_properties`,
`set_properties`. All addressed by dot-separated paths like
`ServerScriptService.Combat.SpellCaster` or `Workspace.SpawnPoint`.

`get_properties`/`set_properties` read and write arbitrary instance properties
(Position, Size, Color, Anchored, Material, etc.), including Roblox-specific types
like Vector3, CFrame, Color3, UDim2, BrickColor, and Enum — these are passed as
tagged objects (e.g. `{ type: "Vector3", x, y, z }`) since they have no native JSON
form.

**Not included:** arbitrary "run this Luau code right now" execution. Roblox disables
`loadstring` for both live games and Studio plugins for security, so it's unclear
whether a real "execute code immediately" capability exists via a stable plugin API —
some other Roblox MCP projects claim it, but I didn't want to build a tool around a
premise I couldn't verify. Everything above works without it; we can dig into the
Command Bar API specifically later if you want true immediate execution.

## Known rough edges

- The plugin polls every 0.3s — fine for a dev tool, don't expect sub-100ms latency.
- If you edit `RobloxBridge.lua`, Studio needs to be restarted to pick up the change
  (local plugin files aren't hot-reloaded).
- This is single-player/local by design — it only works because the plugin and the
  MCP server are on the same machine (`localhost`). It's a dev tool for building your
  game, not something that runs for players in the published experience.
- If port `34873` is already in use, set `ROBLOX_BRIDGE_PORT` in the environment
  before starting the server, and update `BASE_URL` at the top of `RobloxBridge.lua`
  to match.
