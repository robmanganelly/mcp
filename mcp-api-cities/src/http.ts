import { randomUUID } from "node:crypto";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { CitiesApiClient } from "./api.ts";
import { registerTools } from "./tools.ts";

const PORT = parseInt(process.env["MCP_PORT"] ?? "10001", 10);

const api = new CitiesApiClient();

// Session map: sessionId → transport (stateful mode)
const transports = new Map<string, WebStandardStreamableHTTPServerTransport>();

function buildServer(): McpServer {
  const server = new McpServer({ name: "mcp-api-cities", version: "1.0.0" });
  registerTools(server, api);
  return server;
}

// ---------------------------------------------------------------------------
// Hono app — WebStandardStreamableHTTPServerTransport speaks web-standard
// Request/Response directly, so Bun + Hono is the natural fit (no adapter needed)
// ---------------------------------------------------------------------------

const app = new Hono();

app.use(
  "*",
  cors({
    origin: "*",
    allowMethods: ["GET", "POST", "DELETE", "OPTIONS"],
    allowHeaders: [
      "Content-Type",
      "mcp-session-id",
      "Last-Event-ID",
      "mcp-protocol-version",
    ],
    exposeHeaders: ["mcp-session-id", "mcp-protocol-version"],
  }),
);

app.get("/health", (c) => c.json({ status: "ok" }));

// All MCP traffic — the transport handles GET / POST / DELETE internally
app.all("/mcp", async (c) => {
  const sessionId = c.req.header("mcp-session-id");

  if (sessionId && transports.has(sessionId)) {
    return transports.get(sessionId)!.handleRequest(c.req.raw);
  }

  // Initialize a new stateful session
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: () => randomUUID(),
    onsessioninitialized: (id) => {
      transports.set(id, transport);
    },
    onsessionclosed: (id) => {
      transports.delete(id);
    },
  });

  await buildServer().connect(transport);
  return transport.handleRequest(c.req.raw);
});

// ---------------------------------------------------------------------------
// Start (Bun-native server — no @hono/node-server needed)
// ---------------------------------------------------------------------------

const server = Bun.serve({ port: PORT, hostname: "0.0.0.0", fetch: app.fetch });

console.log(`mcp-api-cities listening on http://0.0.0.0:${PORT}/mcp`);
console.log(`CITIES_API_URL=${process.env["CITIES_API_URL"] ?? "http://localhost:8080"}`);

async function shutdown() {
  console.log("Shutting down…");
  for (const [id, transport] of transports) {
    try {
      await transport.close();
    } catch {}
    transports.delete(id);
  }
  server.stop();
  process.exit(0);
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
