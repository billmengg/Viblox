import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { StudioRelay } from "./relay.js";

const PATH_DESCRIPTION =
  "Dot-separated instance path starting with a service name, e.g. 'ServerScriptService.Combat.SpellCaster' or 'Workspace.SpawnPoint'.";

function textResult(value: unknown) {
  return {
    content: [
      {
        type: "text" as const,
        text: typeof value === "string" ? value : JSON.stringify(value, null, 2),
      },
    ],
  };
}

function errorResult(err: unknown) {
  return {
    isError: true,
    content: [
      {
        type: "text" as const,
        text: err instanceof Error ? err.message : String(err),
      },
    ],
  };
}

export function registerStudioTools(server: McpServer, relay: StudioRelay) {
  server.registerTool(
    "get_script_source",
    {
      title: "Get Script Source",
      description: "Read the current Source of a Script/LocalScript/ModuleScript in the open Studio place.",
      inputSchema: { path: z.string().describe(PATH_DESCRIPTION) },
    },
    async ({ path }) => {
      try {
        const result = await relay.send("get_script_source", { path });
        return textResult(result);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.registerTool(
    "set_script_source",
    {
      title: "Set Script Source",
      description: "Overwrite the Source of a Script/LocalScript/ModuleScript in the open Studio place.",
      inputSchema: {
        path: z.string().describe(PATH_DESCRIPTION),
        source: z.string().describe("Full Luau source to write."),
      },
    },
    async ({ path, source }) => {
      try {
        const result = await relay.send("set_script_source", { path, source });
        return textResult(result);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.registerTool(
    "list_children",
    {
      title: "List Children",
      description: "List the direct children (name + ClassName) of an instance in the open Studio place.",
      inputSchema: { path: z.string().describe(PATH_DESCRIPTION) },
    },
    async ({ path }) => {
      try {
        const result = await relay.send("list_children", { path });
        return textResult(result);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.registerTool(
    "create_instance",
    {
      title: "Create Instance",
      description: "Create a new Instance of the given ClassName under a parent path.",
      inputSchema: {
        className: z.string().describe("Roblox ClassName, e.g. 'Script', 'Folder', 'Part'."),
        parentPath: z.string().describe(PATH_DESCRIPTION),
        name: z.string().optional().describe("Name to give the new instance. Defaults to the ClassName."),
      },
    },
    async ({ className, parentPath, name }) => {
      try {
        const result = await relay.send("create_instance", { className, parentPath, name });
        return textResult(result);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.registerTool(
    "delete_instance",
    {
      title: "Delete Instance",
      description: "Destroy an instance at the given path.",
      inputSchema: { path: z.string().describe(PATH_DESCRIPTION) },
    },
    async ({ path }) => {
      try {
        const result = await relay.send("delete_instance", { path });
        return textResult(result);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.registerTool(
    "get_properties",
    {
      title: "Get Instance Properties",
      description:
        "Read one or more properties of an instance (e.g. Position, Size, Color, Anchored, Material). " +
        "Supports common Roblox value types (Vector3, CFrame, Color3, UDim2, UDim, BrickColor, Enum, Instance references) " +
        "returned as { type: '<TypeName>', ...fields }; plain numbers/strings/booleans are returned as-is.",
      inputSchema: {
        path: z.string().describe(PATH_DESCRIPTION),
        properties: z.array(z.string()).describe("Property names to read, e.g. ['Position', 'Size', 'Color']."),
      },
    },
    async ({ path, properties }) => {
      try {
        const result = await relay.send("get_properties", { path, properties });
        return textResult(result);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.registerTool(
    "set_properties",
    {
      title: "Set Instance Properties",
      description:
        "Set one or more properties on an instance (e.g. Position, Size, Color, Anchored, Material). " +
        "Plain numbers/strings/booleans pass through directly. Typed values use " +
        "{ type: 'Vector3', x, y, z }, { type: 'Vector2', x, y }, " +
        "{ type: 'CFrame', components: [<12 numbers from CFrame:GetComponents()>] }, " +
        "{ type: 'Color3', r, g, b } (0-1 range), " +
        "{ type: 'UDim2', xScale, xOffset, yScale, yOffset }, { type: 'UDim', scale, offset }, " +
        "{ type: 'BrickColor', name }, { type: 'Enum', enumType, name } (e.g. enumType: 'Material', name: 'Wood'), " +
        "{ type: 'Instance', path } (another instance path, for reference properties).",
      inputSchema: {
        path: z.string().describe(PATH_DESCRIPTION),
        properties: z
          .record(z.string(), z.any())
          .describe("Map of property name to value (see description for typed value shapes)."),
      },
    },
    async ({ path, properties }) => {
      try {
        const result = await relay.send("set_properties", { path, properties });
        return textResult(result);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.registerTool(
    "get_selection",
    {
      title: "Get Studio Selection",
      description: "Get the paths of instances currently selected in the Studio Explorer.",
      inputSchema: {},
    },
    async () => {
      try {
        const result = await relay.send("get_selection", {});
        return textResult(result);
      } catch (err) {
        return errorResult(err);
      }
    }
  );
}
