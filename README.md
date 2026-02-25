# Cities MCP Stack

Two services, one compose file:

| Service | Description | Port |
|---|---|---|
| `api-cities` | REST API (Go) — world cities dataset | `8080` |
| `mcp-api-cities` | MCP server (Bun/TypeScript) — exposes the API as tools | `10001` |

---

## Running with Docker Compose

```bash
docker compose up --build
```

The MCP server waits for the API to pass its health check before starting.

To run in the background:

```bash
docker compose up --build -d
docker compose logs -f mcp-api-cities   # tail logs
```

To stop and remove containers:

```bash
docker compose down
```

---

## MCP endpoint

```
http://localhost:10001/mcp
```

Health check:

```bash
curl http://localhost:10001/health
# {"status":"ok"}
```

---

## Available tools

| Tool | Description |
|---|---|
| `list_cities` | List cities with pagination (`page`, `limit`) and filters (`name`, `favorite`) |
| `get_city` | Get a single city by code (e.g. `US.CA.001`) |
| `set_city_favorite` | Mark or unmark a city as favourite |
| `delete_city` | Remove a city (in-memory, resets on restart) |

---

## Connecting to Claude Desktop

Add the following to your Claude Desktop configuration file.

**macOS:** `~/Library/Application Support/Claude/claude_desktop_config.json`
**Windows:** `%APPDATA%\Claude\claude_desktop_config.json`

```json
{
  "mcpServers": {
    "cities": {
      "url": "http://localhost:10001/mcp"
    }
  }
}
```

Restart Claude Desktop. The cities tools will appear in the tools panel.

---

## Connecting via the Anthropic API (Claude API)

Use the MCP client from the TypeScript SDK to call Claude with the server attached:

```typescript
import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();

const response = await client.beta.messages.create({
  model: "claude-opus-4-6",
  max_tokens: 1024,
  tools: [
    {
      type: "mcp",
      server_label: "cities",
      server_url: "http://localhost:10001/mcp",
      // Optionally restrict which tools are exposed:
      // allowed_tools: ["list_cities", "get_city"],
    },
  ],
  messages: [
    {
      role: "user",
      content: "Find me a few cities in Japan and mark Tokyo as a favourite.",
    },
  ],
  betas: ["mcp-client-2025-04-04"],
});

console.log(response.content);
```

Install the SDK if needed:

```bash
npm install @anthropic-ai/sdk
# or
bun add @anthropic-ai/sdk
```

---

## Connecting via the MCP TypeScript SDK

For programmatic access without Claude:

```typescript
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const transport = new StreamableHTTPClientTransport(
  new URL("http://localhost:10001/mcp"),
);

const client = new Client({ name: "my-client", version: "1.0.0" });
await client.connect(transport);

// List available tools
const { tools } = await client.listTools();
console.log(tools.map((t) => t.name));

// Call a tool
const result = await client.callTool({
  name: "list_cities",
  arguments: { name: "tokyo", limit: 5 },
});
console.log(result.content);

await client.close();
```

---

## Environment variables

| Variable | Default | Description |
|---|---|---|
| `CITIES_API_URL` | `http://localhost:8080` | Base URL of the cities REST API |
| `PORT` | `10001` | Port the MCP HTTP server listens on |
