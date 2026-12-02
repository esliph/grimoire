# HTTP endpoints

Each server role answers on its own port
([Configuration](configuration.md#roles)). No endpoint requires
authentication yet.

## `admin` — default port 3000

### `GET /health`

Responds `200` with:

```json
{ "role": "admin", "status": "ok" }
```

## `query` — default port 3001

### `GET /health`

Responds `200` with:

```json
{ "role": "query", "status": "ok" }
```

What a health endpoint should expose, and to whom, is undecided:
[`OD-0005`](../decisions/open.md).

## Not yet available

The read operations (`search`, `read`, `list`) and the admin panel are
specified in [`FR-0027`–`FR-0029`](../requirements/functional.md#read-operations)
and [`FR-0040`](../requirements/functional.md#panel-and-verification), and are
not built yet.
