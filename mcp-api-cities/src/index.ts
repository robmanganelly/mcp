import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CitiesApiClient } from "./api.ts";
import { registerTools } from "./tools.ts";

const api = new CitiesApiClient();

const server = new McpServer({
  name: "mcp-api-cities",
  version: "1.0.0",
});

registerTools(server, api);

const transport = new StdioServerTransport();
await server.connect(transport);
