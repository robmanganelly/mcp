import { CitySchema, CityListSchema } from "./types.ts";
import type { City, ListCitiesParams } from "./types.ts";

// ---------------------------------------------------------------------------
// Error hierarchy
// ---------------------------------------------------------------------------

export class CitiesApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly body?: unknown,
  ) {
    super(message);
    this.name = "CitiesApiError";
  }
}

export class NotFoundError extends CitiesApiError {
  constructor(message = "City not found") {
    super(message, 404);
    this.name = "NotFoundError";
  }
}

export class BadRequestError extends CitiesApiError {
  constructor(message = "Bad request") {
    super(message, 400);
    this.name = "BadRequestError";
  }
}

// ---------------------------------------------------------------------------
// Client
// ---------------------------------------------------------------------------

export class CitiesApiClient {
  readonly baseUrl: string;

  constructor(
    baseUrl: string = process.env["CITIES_API_URL"] ?? "http://localhost:8080",
  ) {
    this.baseUrl = baseUrl.replace(/\/$/, "");
  }

  // -------------------------------------------------------------------------
  // Core request helper
  // -------------------------------------------------------------------------

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const url = `${this.baseUrl}${path}`;

    let response: Response;
    try {
      response = await fetch(url, {
        ...init,
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          ...init.headers,
        },
      });
    } catch (cause) {
      const msg = cause instanceof Error ? cause.message : String(cause);
      throw new CitiesApiError(`Network error: ${msg}`, 0, cause);
    }

    // 204 No Content — return undefined without trying to parse JSON
    if (response.status === 204) {
      return undefined as T;
    }

    const body: unknown = await response.json().catch(() => null);

    if (!response.ok) {
      const message =
        (body as Record<string, unknown> | null)?.["error"] ??
        `HTTP ${response.status}`;

      if (response.status === 404) throw new NotFoundError(String(message));
      if (response.status === 400) throw new BadRequestError(String(message));

      throw new CitiesApiError(String(message), response.status, body);
    }

    return body as T;
  }

  // -------------------------------------------------------------------------
  // Endpoints
  // -------------------------------------------------------------------------

  async listCities(params: ListCitiesParams = {}): Promise<City[]> {
    const q = new URLSearchParams();
    if (params.page !== undefined) q.set("page", String(params.page));
    if (params.limit !== undefined) q.set("limit", String(params.limit));
    if (params.name !== undefined) q.set("name", params.name);
    if (params.favorite !== undefined) q.set("favorite", String(params.favorite));

    const qs = q.toString();
    const data = await this.request<unknown>(`/cities${qs ? `?${qs}` : ""}`);
    return CityListSchema.parse(data);
  }

  async getCity(code: string): Promise<City> {
    const data = await this.request<unknown>(
      `/cities/${encodeURIComponent(code)}`,
    );
    return CitySchema.parse(data);
  }

  async setFavorite(code: string, favorite: boolean): Promise<City> {
    const data = await this.request<unknown>(
      `/cities/${encodeURIComponent(code)}`,
      { method: "PUT", body: JSON.stringify({ favorite }) },
    );
    return CitySchema.parse(data);
  }

  async deleteCity(code: string): Promise<void> {
    await this.request<void>(`/cities/${encodeURIComponent(code)}`, {
      method: "DELETE",
    });
  }
}
