import express from "express";
import { randomUUID } from "node:crypto";

export interface StudioCommand {
  id: string;
  type: string;
  params: Record<string, unknown>;
}

interface PendingEntry {
  resolve: (data: unknown) => void;
  reject: (err: Error) => void;
  timeout: NodeJS.Timeout;
}

const DEFAULT_TIMEOUT_MS = 15_000;

/**
 * In-memory bridge between MCP tool calls and the Roblox Studio plugin.
 * The plugin can't accept connections (Luau has no socket server), so it
 * polls this process over HTTP instead: GET /poll to pick up work, POST
 * /result to hand back what happened.
 */
export class StudioRelay {
  private queue: StudioCommand[] = [];
  private pending = new Map<string, PendingEntry>();
  private lastPollAt: number | null = null;

  isPluginConnected(withinMs = 3000): boolean {
    return this.lastPollAt !== null && Date.now() - this.lastPollAt < withinMs;
  }

  send(type: string, params: Record<string, unknown>, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<unknown> {
    const id = randomUUID();
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.pending.delete(id);
        reject(
          new Error(
            "Timed out waiting for the Roblox Studio plugin. Is Studio open with the bridge plugin running?"
          )
        );
      }, timeoutMs);
      this.pending.set(id, { resolve, reject, timeout });
      this.queue.push({ id, type, params });
    });
  }

  private takeNext(): StudioCommand | undefined {
    return this.queue.shift();
  }

  private settle(id: string, ok: boolean, data: unknown, error?: string) {
    const entry = this.pending.get(id);
    if (!entry) return false;
    clearTimeout(entry.timeout);
    this.pending.delete(id);
    if (ok) entry.resolve(data);
    else entry.reject(new Error(error ?? "Unknown error from Studio plugin"));
    return true;
  }

  createHttpApp() {
    const app = express();
    app.use(express.json({ limit: "10mb" }));

    app.get("/health", (_req, res) => {
      res.json({ ok: true, pluginConnected: this.isPluginConnected() });
    });

    // Plugin polls this to pick up the next queued command.
    app.get("/poll", (_req, res) => {
      this.lastPollAt = Date.now();
      const command = this.takeNext();
      res.json({ command: command ?? null });
    });

    // Plugin posts the outcome of a command back here.
    app.post("/result", (req, res) => {
      const { id, ok, data, error } = req.body ?? {};
      if (typeof id !== "string") {
        res.status(400).json({ error: "missing id" });
        return;
      }
      const settled = this.settle(id, Boolean(ok), data, error);
      res.json({ settled });
    });

    return app;
  }
}
