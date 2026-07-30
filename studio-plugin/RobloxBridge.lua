-- RobloxBridge.lua
--
-- Local Roblox Studio plugin that bridges Studio to the local MCP server
-- (mcp-server/) so Claude Code can read/write scripts and instances.
--
-- Install: copy this file into your local Roblox Plugins folder
-- (Windows: %LOCALAPPDATA%\Roblox\Plugins) and reopen Studio.
-- See ../SETUP.md for the full walkthrough.

local HttpService = game:GetService("HttpService")
local Selection = game:GetService("Selection")
local ChangeHistoryService = game:GetService("ChangeHistoryService")

local BASE_URL = "http://localhost:34873"
local POLL_INTERVAL = 0.3

local function resolvePath(path: string): Instance
	local segments = string.split(path, ".")
	assert(#segments > 0, "empty path")

	local ok, current = pcall(function()
		return game:GetService(segments[1])
	end)
	if not ok or current == nil then
		error(("Unknown service '%s' in path '%s'"):format(segments[1], path))
	end

	for i = 2, #segments do
		local child = current:FindFirstChild(segments[i])
		if not child then
			error(("'%s' has no child named '%s' (from path '%s')"):format(current:GetFullName(), segments[i], path))
		end
		current = child
	end

	return current
end

local function instancePath(instance: Instance): string
	local parts = {}
	local current = instance
	while current and current ~= game do
		table.insert(parts, 1, current.Name)
		current = current.Parent
	end
	return table.concat(parts, ".")
end

-- Roblox property values include types with no JSON equivalent (Vector3,
-- CFrame, Color3, Enum, ...), so get/set_properties encode them as tagged
-- tables ({ type = "Vector3", x = , y = , z = }) instead of passing raw values.
local function encodeValue(value: any): any
	local t = typeof(value)
	if t == "number" or t == "string" or t == "boolean" or value == nil then
		return value
	elseif t == "Vector3" then
		return { type = "Vector3", x = value.X, y = value.Y, z = value.Z }
	elseif t == "Vector2" then
		return { type = "Vector2", x = value.X, y = value.Y }
	elseif t == "CFrame" then
		return { type = "CFrame", components = { value:GetComponents() } }
	elseif t == "Color3" then
		return { type = "Color3", r = value.R, g = value.G, b = value.B }
	elseif t == "UDim2" then
		return { type = "UDim2", xScale = value.X.Scale, xOffset = value.X.Offset, yScale = value.Y.Scale, yOffset = value.Y.Offset }
	elseif t == "UDim" then
		return { type = "UDim", scale = value.Scale, offset = value.Offset }
	elseif t == "BrickColor" then
		return { type = "BrickColor", name = value.Name }
	elseif t == "EnumItem" then
		return { type = "Enum", enumType = tostring(value.EnumType), name = value.Name }
	elseif t == "Instance" then
		return { type = "Instance", path = instancePath(value) }
	else
		return { type = "Unsupported", luaType = t, stringValue = tostring(value) }
	end
end

local function decodeValue(value: any): any
	if type(value) ~= "table" then
		return value
	end
	local ty = value.type
	if ty == "Vector3" then
		return Vector3.new(value.x, value.y, value.z)
	elseif ty == "Vector2" then
		return Vector2.new(value.x, value.y)
	elseif ty == "CFrame" then
		return CFrame.new(table.unpack(value.components))
	elseif ty == "Color3" then
		return Color3.new(value.r, value.g, value.b)
	elseif ty == "UDim2" then
		return UDim2.new(value.xScale, value.xOffset, value.yScale, value.yOffset)
	elseif ty == "UDim" then
		return UDim.new(value.scale, value.offset)
	elseif ty == "BrickColor" then
		return BrickColor.new(value.name)
	elseif ty == "Enum" then
		return Enum[value.enumType][value.name]
	elseif ty == "Instance" then
		return resolvePath(value.path)
	else
		error("Unsupported property value type: " .. tostring(ty))
	end
end

local handlers = {}

function handlers.get_script_source(params)
	local inst = resolvePath(params.path)
	if not inst:IsA("LuaSourceContainer") then
		error(("'%s' is a %s, not a script"):format(params.path, inst.ClassName))
	end
	return { source = inst.Source }
end

function handlers.set_script_source(params)
	local inst = resolvePath(params.path)
	if not inst:IsA("LuaSourceContainer") then
		error(("'%s' is a %s, not a script"):format(params.path, inst.ClassName))
	end
	ChangeHistoryService:SetWaypoint("Before Claude edit: " .. params.path)
	inst.Source = params.source
	ChangeHistoryService:SetWaypoint("Claude edited: " .. params.path)
	return { ok = true }
end

function handlers.list_children(params)
	local inst = resolvePath(params.path)
	local children = {}
	for _, child in ipairs(inst:GetChildren()) do
		table.insert(children, { name = child.Name, className = child.ClassName })
	end
	return { children = children }
end

function handlers.create_instance(params)
	local parent = resolvePath(params.parentPath)
	local newInst = Instance.new(params.className)
	if params.name then
		newInst.Name = params.name
	end
	ChangeHistoryService:SetWaypoint("Before Claude create: " .. params.className)
	newInst.Parent = parent
	ChangeHistoryService:SetWaypoint("Claude created: " .. params.className)
	return { path = instancePath(newInst) }
end

function handlers.delete_instance(params)
	local inst = resolvePath(params.path)
	ChangeHistoryService:SetWaypoint("Before Claude delete: " .. params.path)
	inst:Destroy()
	ChangeHistoryService:SetWaypoint("Claude deleted: " .. params.path)
	return { ok = true }
end

function handlers.get_properties(params)
	local inst = resolvePath(params.path)
	local result = {}
	for _, propName in ipairs(params.properties) do
		local ok, value = pcall(function()
			return (inst :: any)[propName]
		end)
		if ok then
			result[propName] = encodeValue(value)
		else
			result[propName] = { error = tostring(value) }
		end
	end
	return { properties = result }
end

function handlers.set_properties(params)
	local inst = resolvePath(params.path)
	ChangeHistoryService:SetWaypoint("Before Claude set_properties: " .. params.path)
	local results = {}
	for propName, rawValue in pairs(params.properties or {}) do
		local ok, err = pcall(function()
			(inst :: any)[propName] = decodeValue(rawValue)
		end)
		results[propName] = ok and { ok = true } or { ok = false, error = tostring(err) }
	end
	ChangeHistoryService:SetWaypoint("Claude set_properties: " .. params.path)
	return { results = results }
end

function handlers.get_selection()
	local paths = {}
	for _, inst in ipairs(Selection:Get()) do
		table.insert(paths, instancePath(inst))
	end
	return { paths = paths }
end

local function handleCommand(command)
	local handler = handlers[command.type]
	if not handler then
		return false, nil, "Unknown command type: " .. tostring(command.type)
	end

	local ok, resultOrErr = pcall(handler, command.params or {})
	if ok then
		return true, resultOrErr, nil
	else
		return false, nil, tostring(resultOrErr)
	end
end

local function postResult(id, ok, data, err)
	local body = HttpService:JSONEncode({ id = id, ok = ok, data = data, error = err })
	local success, response = pcall(function()
		return HttpService:RequestAsync({
			Url = BASE_URL .. "/result",
			Method = "POST",
			Headers = { ["Content-Type"] = "application/json" },
			Body = body,
		})
	end)
	if not success then
		warn("[RobloxBridge] failed to post result: " .. tostring(response))
	end
end

local connected = false

local function pollOnce()
	local success, response = pcall(function()
		return HttpService:RequestAsync({
			Url = BASE_URL .. "/poll",
			Method = "GET",
		})
	end)

	if not success then
		if connected then
			warn("[RobloxBridge] lost connection to MCP server: " .. tostring(response))
		end
		connected = false
		return
	end

	if not connected then
		print("[RobloxBridge] connected to MCP server at " .. BASE_URL)
		connected = true
	end

	if not response.Success then
		return
	end

	local decoded = HttpService:JSONDecode(response.Body)
	local command = decoded.command
	if not command then
		return
	end

	print(("[RobloxBridge] running command: %s"):format(command.type))
	local ok, data, err = handleCommand(command)
	postResult(command.id, ok, data, err)
end

task.spawn(function()
	print("[RobloxBridge] starting, polling " .. BASE_URL)
	while true do
		local ok, err = pcall(pollOnce)
		if not ok then
			warn("[RobloxBridge] poll loop error: " .. tostring(err))
		end
		task.wait(POLL_INTERVAL)
	end
end)
