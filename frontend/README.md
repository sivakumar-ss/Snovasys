# SeatLock Web

React 19 + TypeScript + Vite frontend for SeatLock.

## Development

```bash
npm install
cp .env.example .env.local
npm run dev
```

The app runs at `http://localhost:5173` and expects the API at the URL in
`VITE_API_BASE_URL` (default `http://localhost:8080/api/v1`).

## Quality gates

```bash
npm run typecheck
npm run lint
npm run build
```

`npm run build` runs `tsc -b` before the Vite production build. The current
bundle emits Vite's chunk-size warning for the main chunk; it is a warning, not
a failure.

## Project documentation

- [`../README.md`](../README.md) — setup, API overview, testing, deployment
- [`../API_DOCUMENTATION.md`](../API_DOCUMENTATION.md) — endpoint reference
- [`../INVENTORY_DESIGN.md`](../INVENTORY_DESIGN.md) — concurrency and hold design
