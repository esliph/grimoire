# HTTP endpoints

Each server role listens on its own port
([Configuration](configuration.md#roles)). No endpoint requires authentication
yet. Each server writes one JSON log line per request to standard output.

## `admin`, default port 3000

### `GET /health`

Responds `200`:

```json
{ "role": "admin", "status": "ok" }
```

## `query`, default port 3001

### `GET /health`

Responds `200`:

```json
{ "role": "query", "status": "ok" }
```

What a health endpoint should expose, and to whom, is open:
[`OD-0005`](../decisions/open.md).

## Specified, not built

| Operations | Role | Requirement |
| --- | --- | --- |
| `search`, `read`, `list` | `query` | [`FR-0027`–`FR-0029`](../requirements/functional.md#read-operations) |
| Read-only admin panel | `admin` | [`FR-0040`](../requirements/functional.md#panel-and-verification) |
