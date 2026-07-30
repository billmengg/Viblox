import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StudioRelay } from "./relay.js";
import { registerStudioTools } from "./tools.js";

// NOTE: stdout is reserved for MCP's JSON-RPC framing when using the stdio
// transport, so all logging here must go to stderr (console.error), never
// console.log.

const PORT = Number(process.env.ROBLOX_BRIDGE_PORT ?? 34873);

async function main() {
  const relay = new StudioRelay();

  const httpApp = relay.createHttpApp();
  httpApp.listen(PORT, () => {
    console.error(`[roblox-bridge] HTTP relay listening on http://localhost:${PORT} (plugin polls this)`);
  });

  const server = new McpServer({
    name: "roblox-studio-bridge",
    version: "0.1.0",
  });

  registerStudioTools(server, relay);

  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("[roblox-bridge] MCP server connected over stdio");
}

main().catch((err) => {
  console.error("[roblox-bridge] fatal error:", err);
  process.exit(1);
});
