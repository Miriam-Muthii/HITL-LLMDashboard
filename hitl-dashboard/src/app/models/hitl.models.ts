/**
 * HITL API Contract Models
 * These interfaces define the agreed contract shape between frontend and backend.
 * Swap the mock service for a real HTTP service without changing these types.
 */

/** Granite Guardian confidence score — 0.0 (low confidence) to 1.0 (high confidence) */
export interface GuardianScore {
  overall: number;          // composite score
  toxicity: number;         // toxicity sub-score
  hallucination: number;    // hallucination sub-score
  pii: number;              // PII detection sub-score
  label: 'safe' | 'caution' | 'unsafe'; // derived label
}

/** Status of a HITL queue item */
export type HitlStatus = 'pending' | 'approved' | 'rejected' | 'edited';

/** Priority level for routing/SLA */
export type HitlPriority = 'low' | 'medium' | 'high' | 'critical';

/** The original agent output payload — generic JSON object */
export type AgentPayload = Record<string, unknown>;

/**
 * A single item in the HITL review queue.
 * Matches the GET /hitl/queue response item shape.
 */
export interface HitlQueueItem {
  id: string;                        // unique item ID
  agentId: string;                   // which agent produced this
  agentName: string;                 // human-readable agent name
  taskType: string;                  // e.g. "summarisation", "classification"
  status: HitlStatus;
  priority: HitlPriority;
  createdAt: string;                 // ISO 8601
  updatedAt: string;                 // ISO 8601
  originalOutput: AgentPayload;      // raw agent output
  proposedEdit?: AgentPayload;       // reviewer's proposed edit (if any)
  guardianScore: GuardianScore;
  reviewerNotes?: string;
  reviewedBy?: string;               // reviewer identity
}

/**
 * Request body for POST /hitl/action
 * Matches the agreed HITL action API contract.
 */
export interface HitlActionRequest {
  itemId: string;
  action: 'approve' | 'reject' | 'edit';
  reviewerNotes?: string;
  editedPayload?: AgentPayload;      // required when action === 'edit'
  reviewedBy: string;
}

/** Response from POST /hitl/action */
export interface HitlActionResponse {
  itemId: string;
  status: HitlStatus;
  updatedAt: string;
  message: string;
}

/** Summary stats for the dashboard header */
export interface HitlQueueStats {
  totalQueued: number;
  pendingCount: number;
  approvedToday: number;
  rejectedToday: number;
  avgGuardianScore: number;
  avgReviewTimeMinutes: number;
}

/** Grafana-compatible metric data point */
export interface MetricDataPoint {
  timestamp: string;
  value: number;
  label?: string;
}
