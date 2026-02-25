import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { CitiesApiClient } from "./api.ts";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function toText(data: unknown): string {
  return JSON.stringify(data, null, 2);
}

type ToolResult = { content: [{ type: "text"; text: string }]; isError?: true };

function ok(data: unknown): ToolResult {
  return { content: [{ type: "text", text: toText(data) }] };
}

function err(error: unknown): ToolResult {
  const message = error instanceof Error ? error.message : String(error);
  return { content: [{ type: "text", text: message }], isError: true };
}

// ---------------------------------------------------------------------------
// Tool registration
// ---------------------------------------------------------------------------

export function registerTools(server: McpServer, api: CitiesApiClient): void {
  // --- list_cities ----------------------------------------------------------
  server.registerTool(
    "list_cities",
    {
      description: [
        "List world cities with optional pagination and filtering.",
        "Returns a JSON array of city objects `{ code, name, favorite? }`.",
        "Pagination is zero-based: page=0 is the first page.",
      ].join(" "),
      inputSchema: {
        page: z
          .number()
          .int()
          .min(0)
          .optional()
          .describe("Zero-based page number (default 0)"),
        limit: z
          .number()
          .int()
          .min(1)
          .max(500)
          .optional()
          .describe("Results per page (default 50, max 500)"),
        name: z
          .string()
          .optional()
          .describe(
            "Case-insensitive substring filter on city name. 'wa' matches 'Washington' and 'Kawasaki'.",
          ),
        favorite: z
          .boolean()
          .optional()
          .describe(
            "Filter by favorite status. true = only favorites, false = non-favorites, omit = all.",
          ),
      },
      annotations: { readOnlyHint: true },
    },
    async (args) => {
      try {
        return ok(await api.listCities(args));
      } catch (e) {
        return err(e);
      }
    },
  );

  // --- get_city -------------------------------------------------------------
  server.registerTool(
    "get_city",
    {
      description:
        "Retrieve a single city by its unique code (e.g. 'AE.01.102'). Returns an error if the city does not exist.",
      inputSchema: {
        code: z.string().describe("The city code, e.g. 'US.CA.001'"),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ code }) => {
      try {
        return ok(await api.getCity(code));
      } catch (e) {
        return err(e);
      }
    },
  );

  // --- set_city_favorite ----------------------------------------------------
  server.registerTool(
    "set_city_favorite",
    {
      description: "Mark or unmark a city as a favorite. Returns the updated city object.",
      inputSchema: {
        code: z.string().describe("The city code"),
        favorite: z
          .boolean()
          .describe("true to mark as favorite, false to remove the mark"),
      },
      annotations: { idempotentHint: true },
    },
    async ({ code, favorite }) => {
      try {
        return ok(await api.setFavorite(code, favorite));
      } catch (e) {
        return err(e);
      }
    },
  );

  // --- delete_city ----------------------------------------------------------
  server.registerTool(
    "delete_city",
    {
      description: [
        "Permanently remove a city from the list.",
        "This is in-memory only — restarting the API server restores the original dataset.",
      ].join(" "),
      inputSchema: {
        code: z.string().describe("The city code to delete"),
      },
      annotations: { destructiveHint: true },
    },
    async ({ code }) => {
      try {
        await api.deleteCity(code);
        return ok({ deleted: true, code });
      } catch (e) {
        return err(e);
      }
    },
  );
}
