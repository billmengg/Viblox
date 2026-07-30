import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const PORT = 34873;

const client = new Client({ name: "test-client", version: "0.0.1" });
const transport = new StdioClientTransport({
  command: "node",
  args: ["dist/index.js"],
});
await client.connect(transport);

const tools = await client.listTools();
console.log("Tools registered:", tools.tools.map((t) => t.name).join(", "));

// Simulate the Studio plugin: poll until we see the queued command, then
// post back a fake result, exactly like the real plugin will.
const pluginLoop = (async () => {
  for (let i = 0; i < 50; i++) {
    const res = await fetch(`http://localhost:${PORT}/poll`).then((r) => r.json());
    if (res.command) {
      console.log("Fake plugin received command:", res.command);
      await fetch(`http://localhost:${PORT}/result`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: res.command.id,
          ok: true,
          data: { paths: ["Workspace.SpawnPoint"] },
        }),
      });
      return;
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("fake plugin never saw a command");
})();

const [toolResult] = await Promise.all([
  client.callTool({ name: "get_selection", arguments: {} }),
  pluginLoop,
]);

console.log("Tool call result:", JSON.stringify(toolResult, null, 2));

await client.close();
