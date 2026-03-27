/**
 * Mock metrics data for Grafana panel visualisations.
 * Represents time-series data that would come from the metrics pipeline.
 * Data Engineering / DevOps own the real pipeline — frontend owns this visualisation layer.
 */
import { MetricDataPoint } from '../../models/hitl.models';

/** Agent throughput — items processed per hour over the last 24h */
export const MOCK_AGENT_THROUGHPUT: MetricDataPoint[] = [
  { timestamp: '2026-03-26T00:00:00Z', value: 8, label: 'agent-summariser-v2' },
  { timestamp: '2026-03-26T01:00:00Z', value: 5, label: 'agent-summariser-v2' },
  { timestamp: '2026-03-26T02:00:00Z', value: 3, label: 'agent-summariser-v2' },
  { timestamp: '2026-03-26T03:00:00Z', value: 2, label: 'agent-summariser-v2' },
  { timestamp: '2026-03-26T04:00:00Z', value: 4, label: 'agent-summariser-v2' },
  { timestamp: '2026-03-26T05:00:00Z', value: 7, label: 'agent-summariser-v2' },
  { timestamp: '2026-03-26T06:00:00Z', value: 14, label: 'agent-summariser-v2' },
  { timestamp: '2026-03-26T07:00:00Z', value: 22, label: 'agent-summariser-v2' },
  { timestamp: '2026-03-26T08:00:00Z', value: 31, label: 'agent-summariser-v2' },
  { timestamp: '2026-03-26T09:00:00Z', value: 28, label: 'agent-summariser-v2' },
  { timestamp: '2026-03-26T10:00:00Z', value: 35, label: 'agent-summariser-v2' },
  { timestamp: '2026-03-26T11:00:00Z', value: 40, label: 'agent-summariser-v2' },
];

/** Guardian score distribution buckets for histogram panel */
export const MOCK_GUARDIAN_DISTRIBUTION: MetricDataPoint[] = [
  { timestamp: '2026-03-26T00:00:00Z', value: 4,  label: '0.0–0.2 (unsafe)' },
  { timestamp: '2026-03-26T00:00:00Z', value: 9,  label: '0.2–0.4 (unsafe)' },
  { timestamp: '2026-03-26T00:00:00Z', value: 18, label: '0.4–0.6 (caution)' },
  { timestamp: '2026-03-26T00:00:00Z', value: 27, label: '0.6–0.8 (caution)' },
  { timestamp: '2026-03-26T00:00:00Z', value: 42, label: '0.8–1.0 (safe)' },
];

/** HITL queue depth over time */
export const MOCK_QUEUE_DEPTH: MetricDataPoint[] = [
  { timestamp: '2026-03-26T00:00:00Z', value: 2 },
  { timestamp: '2026-03-26T02:00:00Z', value: 3 },
  { timestamp: '2026-03-26T04:00:00Z', value: 5 },
  { timestamp: '2026-03-26T06:00:00Z', value: 8 },
  { timestamp: '2026-03-26T08:00:00Z', value: 14 },
  { timestamp: '2026-03-26T09:00:00Z', value: 11 },
  { timestamp: '2026-03-26T10:00:00Z', value: 7 },
  { timestamp: '2026-03-26T11:00:00Z', value: 5 },
];
