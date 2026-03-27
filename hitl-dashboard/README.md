# HITL Agentic AI Dashboard

A Human-in-the-Loop (HITL) review dashboard for agentic AI outputs. Built with Angular v20, Angular Material, and Tailwind CSS. All data is mock-backed against a static JSON fixture layer that mirrors the agreed API contract — ready to swap for real backend calls without touching component code.

---

## What it does

Agentic AI systems produce outputs that may require human review before being passed downstream — especially when a safety/quality model (Granite Guardian) flags low confidence. This dashboard gives reviewers a single place to:

- See all queued agent outputs awaiting review
- Inspect the structured diff between the original output and any proposed edit
- View the Granite Guardian confidence score and sub-scores (hallucination, toxicity, PII)
- Approve, reject, or edit outputs — all calls shaped to the agreed HITL API contract
- Monitor pipeline health via Grafana panel wireframes and an exportable Grafana JSON model

---

## Getting started

```bash
npm install
npm start
```

Then open [http://localhost:4200](http://localhost:4200).

---

## Project structure

```
hitl-dashboard/
├── src/
│   ├── app/
│   │   ├── models/                   # TypeScript interfaces — the API contract
│   │   ├── services/                 # HITL service (mock-backed, swap-ready)
│   │   ├── core/
│   │   │   ├── mock-data/            # Static JSON fixtures
│   │   │   ├── utils/                # JSON diff utility
│   │   │   └── grafana/              # Grafana JSON model export
│   │   └── components/
│   │       ├── dashboard/            # Root view — queue list + stats
│   │       ├── queue-item/           # Individual review card
│   │       ├── diff-viewer/          # JSON diff renderer
│   │       ├── guardian-score/       # Granite Guardian score panel
│   │       ├── action-bar/           # Approve / reject / edit actions
│   │       └── grafana-panels/       # Metrics wireframes + JSON export
│   ├── styles.scss                   # Global styles — Tailwind + Material theme
│   └── index.html
├── tailwind.config.js
├── angular.json
└── package.json
```

---

## Components

### `DashboardComponent`
**Path:** `src/app/components/dashboard/`

The root view. Loads queue items and stats from `HitlService` on init and re-derives them after every reviewer action. Renders the stats header row (total queued, pending, approved today, rejected today, avg Guardian score, avg review time) and hosts two tabs — the Review Queue and the Metrics/Grafana tab. Includes filter controls for status and priority, and a sort control (newest, priority, Guardian score). Uses Angular signals throughout for reactive state without zone.js.

---

### `QueueItemComponent`
**Path:** `src/app/components/queue-item/`

Renders a single HITL review card. Each card shows the agent name, agent ID, task type, priority badge, status badge, and timestamps. It composes three child components — `DiffViewerComponent`, `GuardianScoreComponent`, and `ActionBarComponent` — into a two-column layout. When an action is submitted it calls `HitlService.submitAction()` and shows a Material snackbar confirmation. Completed items (approved/rejected/edited) show a coloured banner instead of the action bar.

---

### `DiffViewerComponent`
**Path:** `src/app/components/diff-viewer/`

Displays a side-by-side structured diff between the agent's `originalOutput` and any `proposedEdit`. Uses the `computeJsonDiff` utility to produce a flat list of diff lines, each tagged as `added`, `removed`, `modified`, or `unchanged`. Colour coding follows standard diff conventions — green for added, red for removed, amber for modified, grey for unchanged. Shows a change summary row (e.g. "+1 added, ~2 modified") at the bottom. If no proposed edit exists, renders the raw original JSON instead.

---

### `GuardianScoreComponent`
**Path:** `src/app/components/guardian-score/`

Displays the Granite Guardian confidence score for a queue item. Shows the composite overall score as a large number with a colour-coded progress bar (green ≥ 70, amber ≥ 40, red below 40), a `SAFE / CAUTION / UNSAFE` label chip with a tooltip explanation, and three sub-score bars for hallucination risk, toxicity, and PII detection. Sub-score bars invert the colour logic — a high sub-score means high risk, so they go red at the top end.

---

### `ActionBarComponent`
**Path:** `src/app/components/action-bar/`

Provides the three reviewer actions for a pending queue item. Approve and Reject emit immediately. Edit mode opens an inline JSON textarea pre-populated with the current payload — the reviewer can modify it freely, and the component validates the JSON before emitting. Uses Angular signals for `loading` and `editMode` state. The parent (`QueueItemComponent`) calls `resetLoading()` after the service call resolves, whether success or error.

---

### `GrafanaPanelsComponent`
**Path:** `src/app/components/grafana-panels/`

Serves two purposes. First, it renders live wireframe previews of the Grafana panel layout using mock metric data — a bar chart for agent throughput, an SVG area chart for queue depth, a horizontal histogram for Guardian score distribution, and an SVG gauge for approval rate. Second, it provides a "Download Grafana JSON" button that exports the full `GRAFANA_DASHBOARD_MODEL` as a `.json` file ready for DevOps to import into Grafana and wire up the real metrics pipeline.

---

## Core layer

### `HitlService`
**Path:** `src/app/services/hitl.service.ts`

The single source of truth for queue state. Holds the queue in an Angular signal (`_queue`) so components react to changes automatically. All methods mirror real API endpoints:

| Method | Mirrors |
|---|---|
| `getQueue()` | `GET /hitl/queue` |
| `getQueueStats()` | `GET /hitl/queue/stats` |
| `submitAction(request)` | `POST /hitl/action` |

To go live, replace the `of(...).pipe(delay(...))` returns with `HttpClient` calls to the same paths. No component code changes needed.

---

### `hitl.models.ts`
**Path:** `src/app/models/hitl.models.ts`

The API contract in TypeScript. Every interface here represents an agreed shape between frontend and backend:

- `HitlQueueItem` — a single item in the review queue
- `HitlActionRequest` — the POST body for approve/reject/edit
- `HitlActionResponse` — the response from a submitted action
- `HitlQueueStats` — summary counts for the header cards
- `GuardianScore` — the Granite Guardian score object with sub-scores and label
- `MetricDataPoint` — a time-series data point for Grafana panels

---

### Mock data fixtures
**Path:** `src/app/core/mock-data/`

| File | Contents |
|---|---|
| `queue.fixtures.ts` | 5 queue items covering all priority levels, task types, and Guardian labels |
| `metrics.fixtures.ts` | Time-series data for agent throughput, queue depth, and score distribution |

All fixtures are shaped exactly to the model interfaces. The service deep-clones them on init so mutations during a session don't corrupt the originals.

---

### `json-diff.util.ts`
**Path:** `src/app/core/utils/json-diff.util.ts`

A recursive diff engine for plain JSON objects. `computeJsonDiff(original, proposed)` returns a flat array of `DiffLine` objects, each with a dot-notation path, old value, new value, and change type. Recurses one level into nested objects. `formatDiffValue` handles arrays, objects, and primitives for display.

---

### Grafana JSON model
**Path:** `src/app/core/grafana/grafana-model.ts`

The exportable Grafana dashboard definition. Contains 8 panels across 3 rows:

| Panel | Type | Metric |
|---|---|---|
| Agent Throughput | Time Series | `hitl_agent_outputs_total` |
| Queue Depth | Time Series | `hitl_queue_depth` |
| Guardian Score Distribution | Histogram | `hitl_guardian_score_bucket` |
| Avg Score by Agent | Bar Chart | `hitl_guardian_score_avg` |
| Approval Rate | Gauge | `hitl_actions_total` |
| Avg Review Time | Stat | `hitl_review_duration_seconds_avg` |
| Guardian Label Counts | Stat | `hitl_guardian_label_total` |
| Rejection Reasons | Pie Chart | `hitl_rejection_reason_total` |

The `_metricContract` block at the bottom lists every Prometheus metric name (counters, gauges, histograms) that Data Engineering must expose from the pipeline for the panels to work.

---

## Ownership boundaries

| Layer | Owner |
|---|---|
| Dashboard UI, component logic, visualisation | Frontend |
| Grafana panel layout and JSON model | Frontend |
| Metrics pipeline feeding Grafana | Data Engineering / DevOps |
| Real HITL API backend | API team |
| Granite Guardian scoring model | ML / AI team |

---

## Swapping mock for real backend

1. In `HitlService`, inject `HttpClient` and replace each `of(...).pipe(delay(...))` with the corresponding `http.get(...)` or `http.post(...)` call.
2. The endpoint paths are already documented in the service as comments (`GET /hitl/queue`, `POST /hitl/action`, etc.).
3. No changes needed in any component — they all consume the service's Observable/signal interface.

---

## Tech stack

| | |
|---|---|
| Framework | Angular v20 (standalone components, signals, zoneless) |
| UI components | Angular Material v20 |
| Styling | Tailwind CSS v3 |
| State | Angular Signals |
| Mock backend | Static TypeScript fixtures + RxJS `of()` with simulated delay |
| Metrics export | Grafana JSON model (Prometheus datasource) |
