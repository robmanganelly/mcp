# Cities API

A REST API for managing a list of world cities. The server runs on port `8080`.

Cities have the following shape:

```json
{
  "code": "US.CA.001",
  "name": "Los Angeles",
  "favorite": true
}
```

- `code` — unique string identifier (e.g. `AE.01.102`)
- `name` — city name string
- `favorite` — boolean, only present when explicitly set via the PUT endpoint

---

## Endpoints

### List cities

```
GET /cities
```

Returns a paginated list of cities. All query parameters are optional.

**Query parameters:**

| Parameter  | Type    | Default | Description |
|------------|---------|---------|-------------|
| `page`     | integer | `0`     | Zero-based page number |
| `limit`    | integer | `50`    | Number of results per page |
| `name`     | string  | —       | Case-insensitive substring filter on city name. `wa` matches `Washington` and `Kawasaki` |
| `favorite` | boolean | —       | Filter by favorite status. `true` returns only favorited cities. `false` returns cities where favorite is false or not set. Omit to return all cities regardless of favorite status |

**Response:** `200 OK` — array of city objects (empty array `[]` if page is out of bounds)

```json
[
  { "code": "AE.01.102", "name": "Al Ain Municipality" },
  { "code": "AE.01.103", "name": "Al Dhafra" }
]
```

---

### Get city by code

```
GET /cities/:code
```

Retrieves a single city by its unique code.

**Path parameters:**

| Parameter | Description |
|-----------|-------------|
| `code`    | City code (e.g. `AE.01.102`) |

**Response:**
- `200 OK` — city object
- `404 Not Found` — city does not exist

```json
{ "code": "AE.01.102", "name": "Al Ain Municipality" }
```

---

### Mark city as favorite / unfavorite

```
PUT /cities/:code
```

Sets the `favorite` field on a city. This is the only way to mutate city data.

**Path parameters:**

| Parameter | Description |
|-----------|-------------|
| `code`    | City code (e.g. `AE.01.102`) |

**Request body:**

```json
{ "favorite": true }
```

| Field      | Type    | Required | Description |
|------------|---------|----------|-------------|
| `favorite` | boolean | yes      | `true` to mark as favorite, `false` to unmark |

**Response:**
- `200 OK` — updated city object
- `400 Bad Request` — invalid request body
- `404 Not Found` — city does not exist

```json
{ "code": "AE.01.102", "name": "Al Ain Municipality", "favorite": true }
```

---

### Delete a city

```
DELETE /cities/:code
```

Permanently removes a city from the list (in-memory only; restarting the server restores the original dataset).

**Path parameters:**

| Parameter | Description |
|-----------|-------------|
| `code`    | City code (e.g. `AE.01.102`) |

**Response:**
- `204 No Content` — city deleted
- `404 Not Found` — city does not exist

---

## Running with Docker

```bash
docker build -t cities-api .
docker run -p 8080:8080 cities-api
```

The server is then available at `http://localhost:8080`.

## Notes

- All mutations (DELETE, PUT) are in-memory. Restarting the container resets the data to the original `admin2.json` dataset.
- City codes contain dots (e.g. `AE.01.102`) — URL-encode if necessary, though most HTTP clients handle this automatically.
- Pagination is zero-based: `page=0` is the first page, `page=1` is the second, etc.
