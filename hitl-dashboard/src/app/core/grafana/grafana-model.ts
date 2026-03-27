/**
 * Grafana Dashboard JSON Model
 *
 * This is the exportable Grafana dashboard definition.
 * Panel layouts are designed and owned by the frontend team.
 * DevOps / Data Engineering wire up the real datasource and metrics pipeline.
 *
 * To import: Grafana → Dashboards → Import → paste or upload this JSON.
 *
 * Datasource placeholder: "hitl-prometheus" — replace with real datasource UID.
 * Metrics follow Prometheus naming conventions agreed with Data Engineering.
 */

export const GRAFANA_DASHBOARD_MODEL = {
  title: 'HITL Agentic AI Dashboard',
  uid: 'hitl-agentic-ai-v1',
  version: 1,
  schemaVersion: 38,
  tags: ['hitl', 'agentic-ai', 'granite-guardian'],
  timezone: 'browser',
  refresh: '30s',
  time: { from: 'now-24h', to: 'now' },

  // ── Templating variables ──────────────────────────────────────────────────
  templating: {
    list: [
      {
        name: 'agent_id',
        label: 'Agent',
        type: 'query',
        datasource: { type: 'prometheus', uid: 'hitl-prometheus' },
        query: 'label_values(hitl_queue_items_total, agent_id)',
        multi: true,
        includeAll: true,
      },
      {
        name: 'priority',
        label: 'Priority',
        type: 'custom',
        options: ['critical', 'high', 'medium', 'low'],
        multi: true,
        includeAll: true,
      },
    ],
  },

  // ── Panels ────────────────────────────────────────────────────────────────
  panels: [

    // ── Row 1: Throughput ──────────────────────────────────────────────────
    {
      id: 1,
      title: 'Agent Throughput',
      description: 'Number of agent outputs processed per minute, by agent',
      type: 'timeseries',
      gridPos: { x: 0, y: 0, w: 12, h: 8 },
      datasource: { type: 'prometheus', uid: 'hitl-prometheus' },
      targets: [
        {
          // Metric: hitl_agent_outputs_total — counter incremented per agent output
          expr: 'rate(hitl_agent_outputs_total{agent_id=~"$agent_id"}[5m])',
          legendFormat: '{{agent_id}}',
          refId: 'A',
        },
      ],
      fieldConfig: {
        defaults: {
          color: { mode: 'palette-classic' },
          custom: { lineWidth: 2, fillOpacity: 10 },
          unit: 'reqpm',
        },
      },
      options: { tooltip: { mode: 'multi' }, legend: { displayMode: 'table' } },
    },

    // ── Queue Depth ────────────────────────────────────────────────────────
    {
      id: 2,
      title: 'HITL Queue Depth',
      description: 'Number of items currently pending human review',
      type: 'timeseries',
      gridPos: { x: 12, y: 0, w: 12, h: 8 },
      datasource: { type: 'prometheus', uid: 'hitl-prometheus' },
      targets: [
        {
          // Metric: hitl_queue_depth — gauge tracking current pending count
          expr: 'hitl_queue_depth{status="pending"}',
          legendFormat: 'Pending',
          refId: 'A',
        },
        {
          expr: 'hitl_queue_depth{status="approved"}',
          legendFormat: 'Approved',
          refId: 'B',
        },
      ],
      fieldConfig: {
        defaults: { unit: 'short', custom: { lineWidth: 2, fillOpacity: 15 } },
        overrides: [
          { matcher: { id: 'byName', options: 'Pending' },  properties: [{ id: 'color', value: { fixedColor: '#3b82f6', mode: 'fixed' } }] },
          { matcher: { id: 'byName', options: 'Approved' }, properties: [{ id: 'color', value: { fixedColor: '#22c55e', mode: 'fixed' } }] },
        ],
      },
    },

    // ── Row 2: Guardian Score Distribution ────────────────────────────────
    {
      id: 3,
      title: 'Guardian Score Distribution',
      description: 'Histogram of Granite Guardian overall scores across all reviewed items',
      type: 'histogram',
      gridPos: { x: 0, y: 8, w: 12, h: 8 },
      datasource: { type: 'prometheus', uid: 'hitl-prometheus' },
      targets: [
        {
          // Metric: hitl_guardian_score_bucket — histogram metric
          expr: 'hitl_guardian_score_bucket',
          legendFormat: '{{le}}',
          refId: 'A',
        },
      ],
      options: {
        bucketSize: 'auto',
        fillOpacity: 60,
        gradientMode: 'scheme',
      },
      fieldConfig: {
        defaults: { color: { mode: 'continuous-GrYlRd' } },
      },
    },

    // ── Guardian Score by Agent ────────────────────────────────────────────
    {
      id: 4,
      title: 'Avg Guardian Score by Agent',
      description: 'Average Granite Guardian score per agent — lower = more risk',
      type: 'barchart',
      gridPos: { x: 12, y: 8, w: 12, h: 8 },
      datasource: { type: 'prometheus', uid: 'hitl-prometheus' },
      targets: [
        {
          // Metric: hitl_guardian_score_avg — gauge per agent_id label
          expr: 'avg by (agent_id) (hitl_guardian_score_avg)',
          legendFormat: '{{agent_id}}',
          refId: 'A',
        },
      ],
      fieldConfig: {
        defaults: { unit: 'percentunit', min: 0, max: 1 },
      },
    },

    // ── Row 3: Stat panels ─────────────────────────────────────────────────
    {
      id: 5,
      title: 'Approval Rate',
      description: 'Approved / (Approved + Rejected) — rolling 24h',
      type: 'gauge',
      gridPos: { x: 0, y: 16, w: 6, h: 6 },
      datasource: { type: 'prometheus', uid: 'hitl-prometheus' },
      targets: [
        {
          expr: 'sum(hitl_actions_total{action="approve"}) / (sum(hitl_actions_total{action="approve"}) + sum(hitl_actions_total{action="reject"}))',
          refId: 'A',
        },
      ],
      fieldConfig: {
        defaults: {
          unit: 'percentunit', min: 0, max: 1,
          thresholds: {
            mode: 'absolute',
            steps: [
              { color: 'red', value: 0 },
              { color: 'yellow', value: 0.6 },
              { color: 'green', value: 0.8 },
            ],
          },
        },
      },
    },

    {
      id: 6,
      title: 'Avg Review Time',
      description: 'Average time from queue entry to human action',
      type: 'stat',
      gridPos: { x: 6, y: 16, w: 6, h: 6 },
      datasource: { type: 'prometheus', uid: 'hitl-prometheus' },
      targets: [
        {
          // Metric: hitl_review_duration_seconds_avg
          expr: 'avg(hitl_review_duration_seconds_avg) / 60',
          refId: 'A',
        },
      ],
      fieldConfig: {
        defaults: { unit: 'min', decimals: 1 },
      },
    },

    {
      id: 7,
      title: 'Guardian Label Counts',
      description: 'Count of safe / caution / unsafe labels today',
      type: 'stat',
      gridPos: { x: 12, y: 16, w: 6, h: 6 },
      datasource: { type: 'prometheus', uid: 'hitl-prometheus' },
      targets: [
        { expr: 'sum(hitl_guardian_label_total{label="safe"})',    legendFormat: 'Safe',    refId: 'A' },
        { expr: 'sum(hitl_guardian_label_total{label="caution"})', legendFormat: 'Caution', refId: 'B' },
        { expr: 'sum(hitl_guardian_label_total{label="unsafe"})',  legendFormat: 'Unsafe',  refId: 'C' },
      ],
      fieldConfig: {
        defaults: {},
        overrides: [
          { matcher: { id: 'byName', options: 'Safe' },    properties: [{ id: 'color', value: { fixedColor: '#22c55e', mode: 'fixed' } }] },
          { matcher: { id: 'byName', options: 'Caution' }, properties: [{ id: 'color', value: { fixedColor: '#f59e0b', mode: 'fixed' } }] },
          { matcher: { id: 'byName', options: 'Unsafe' },  properties: [{ id: 'color', value: { fixedColor: '#ef4444', mode: 'fixed' } }] },
        ],
      },
    },

    {
      id: 8,
      title: 'Rejection Reasons',
      description: 'Breakdown of rejection reason tags',
      type: 'piechart',
      gridPos: { x: 18, y: 16, w: 6, h: 6 },
      datasource: { type: 'prometheus', uid: 'hitl-prometheus' },
      targets: [
        {
          // Metric: hitl_rejection_reason_total — labelled by reason tag
          expr: 'sum by (reason) (hitl_rejection_reason_total)',
          legendFormat: '{{reason}}',
          refId: 'A',
        },
      ],
      options: { pieType: 'donut', displayLabels: ['name', 'percent'] },
    },
  ],

  // ── Agreed metric names for Data Engineering ──────────────────────────────
  // These are the Prometheus metric names the frontend expects.
  // Data Engineering must expose these from the metrics pipeline.
  _metricContract: {
    counters: [
      'hitl_agent_outputs_total{agent_id, task_type, priority}',
      'hitl_actions_total{action, agent_id}',
      'hitl_guardian_label_total{label}',
      'hitl_rejection_reason_total{reason}',
    ],
    gauges: [
      'hitl_queue_depth{status}',
      'hitl_guardian_score_avg{agent_id}',
      'hitl_review_duration_seconds_avg{agent_id}',
    ],
    histograms: [
      'hitl_guardian_score_bucket',
      'hitl_review_duration_seconds_bucket',
    ],
  },
};
