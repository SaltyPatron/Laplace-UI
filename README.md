# Laplace-UI

Modular frontend platform for Laplace: **one singular deliverable substrate powering a multitude of products**.

## Packages
- `@laplace/tokens` — CSS cascade layers, System/Light/Dark + 8 curated preset suites, WCAG contrast-guarded custom color picker, canonical `laplace-theme-v1` substrate serialization.
- `@laplace/sdk` — Typed OpenAPI & domain clients, SWR inflight-coalescing cache, `AbortSignal` timeouts, 8-state `useResource`, `CoverageMeta`, `TrailStore`, deterministic modality resolver.
- `@laplace/ui` — Ground-up enterprise controls (`AppChrome`, `AppSwitcher`, `CommandBar`, `BentoGrid`, `SheetCard`, `DataGrid` with floating column picker, `JsonInspector`, `NumericSlider`, `StateFrame`, `ActionConfirmDialog`, `ThemeStudio`).
- `@laplace/substrate-controls` — 4-plane substrate controls (`IdentityPlate`, `EntityChip`, `StrandList`, `MerkleAnatomy`, `MediaViewport`, `GraphCard`, `GlomeCard`, `ChessBoard`), declarative `ModalityRegistry`, and live `CharacterSheet`.
- `@laplace/workbench` — Interactive controls & Character Sheet showcase (`npm run workbench`).

## Products (`apps/*`)
- `apps/laplace` (`/`) — Core User Product: Discover, Modality Character Sheets, Ask, Compare, Workspace (Vault / Foundry / Code), Account & Theme Studio.
- `apps/admin` (`/admin`) — Dedicated Operator Portal: Overview, Ingestion, System & Pools, People & Access, Ops & Agents.
- `apps/developers` (`/developers`) — Dedicated Developer Portal: API Explorer, Operations Catalog, Credentials, Storage Proofs.
- `apps/chess` (`/chess`) — Laplace Chess: Players, Games, Play vs Laplace, Task-Centered Lab.
- `apps/arena` (`/arena`) — Arena & Events: 5 Substrate Arena Modes + Tournament/League Hosting.

## Commands
```bash
npm ci --no-audit --no-fund --prefer-offline
npm run build:deploy
npm run verify
npm run workbench
```
