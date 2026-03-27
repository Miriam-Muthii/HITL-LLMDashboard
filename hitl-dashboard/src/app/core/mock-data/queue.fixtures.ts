/**
 * Static JSON fixtures — mock backend data.
 * Shaped exactly to the HITL API contract (HitlQueueItem[]).
 * Replace this with real HTTP calls when the API team is ready.
 */
import { HitlQueueItem, HitlQueueStats } from '../../models/hitl.models';

export const MOCK_QUEUE_ITEMS: HitlQueueItem[] = [
  {
    id: 'hitl-001',
    agentId: 'agent-summariser-v2',
    agentName: 'Document Summariser',
    taskType: 'summarisation',
    status: 'pending',
    priority: 'high',
    createdAt: '2026-03-26T08:12:00Z',
    updatedAt: '2026-03-26T08:12:00Z',
    guardianScore: {
      overall: 0.42,
      toxicity: 0.05,
      hallucination: 0.61,
      pii: 0.12,
      label: 'caution',
    },
    originalOutput: {
      summary: 'The quarterly report shows a 12% revenue increase driven by EMEA expansion.',
      keyPoints: [
        'Revenue up 12% YoY',
        'EMEA region primary growth driver',
        'Operating costs reduced by 4%',
      ],
      sentiment: 'positive',
      confidence: 0.78,
    },
    proposedEdit: {
      summary: 'The quarterly report shows a 12% revenue increase, primarily driven by EMEA expansion and cost optimisation.',
      keyPoints: [
        'Revenue up 12% YoY',
        'EMEA region primary growth driver',
        'Operating costs reduced by 4%',
        'Net margin improved to 18.3%',
      ],
      sentiment: 'positive',
      confidence: 0.78,
    },
    reviewerNotes: 'Added missing net margin data point from source document.',
  },
  {
    id: 'hitl-002',
    agentId: 'agent-classifier-v1',
    agentName: 'Support Ticket Classifier',
    taskType: 'classification',
    status: 'pending',
    priority: 'critical',
    createdAt: '2026-03-26T09:05:00Z',
    updatedAt: '2026-03-26T09:05:00Z',
    guardianScore: {
      overall: 0.21,
      toxicity: 0.03,
      hallucination: 0.28,
      pii: 0.45,
      label: 'unsafe',
    },
    originalOutput: {
      ticketId: 'TKT-8821',
      category: 'billing',
      subcategory: 'refund_request',
      urgency: 'high',
      customerEmail: 'john.doe@example.com',
      suggestedResponse: 'We have processed your refund of $240 to card ending 4242.',
    },
    reviewerNotes: 'PII detected — customer email and card details in output. Needs redaction before routing.',
  },
  {
    id: 'hitl-003',
    agentId: 'agent-extractor-v3',
    agentName: 'Contract Data Extractor',
    taskType: 'extraction',
    status: 'pending',
    priority: 'medium',
    createdAt: '2026-03-26T09:30:00Z',
    updatedAt: '2026-03-26T09:30:00Z',
    guardianScore: {
      overall: 0.87,
      toxicity: 0.01,
      hallucination: 0.09,
      pii: 0.02,
      label: 'safe',
    },
    originalOutput: {
      contractId: 'CTR-2024-0091',
      parties: ['Acme Corp', 'Globex Ltd'],
      effectiveDate: '2024-01-15',
      expiryDate: '2026-01-14',
      totalValue: 450000,
      currency: 'USD',
      keyObligations: [
        'Monthly SLA report delivery',
        'Quarterly business review',
        '99.5% uptime guarantee',
      ],
    },
  },
  {
    id: 'hitl-004',
    agentId: 'agent-summariser-v2',
    agentName: 'Document Summariser',
    taskType: 'summarisation',
    status: 'pending',
    priority: 'low',
    createdAt: '2026-03-26T10:00:00Z',
    updatedAt: '2026-03-26T10:00:00Z',
    guardianScore: {
      overall: 0.65,
      toxicity: 0.02,
      hallucination: 0.38,
      pii: 0.04,
      label: 'caution',
    },
    originalOutput: {
      summary: 'The policy document outlines updated data retention rules effective Q2 2026.',
      keyPoints: [
        'Data retention reduced from 7 to 5 years',
        'GDPR alignment confirmed',
        'Audit logs exempt from reduction',
      ],
      sentiment: 'neutral',
      confidence: 0.71,
    },
  },
  {
    id: 'hitl-005',
    agentId: 'agent-responder-v1',
    agentName: 'Customer Response Agent',
    taskType: 'response_generation',
    status: 'pending',
    priority: 'high',
    createdAt: '2026-03-26T10:45:00Z',
    updatedAt: '2026-03-26T10:45:00Z',
    guardianScore: {
      overall: 0.55,
      toxicity: 0.18,
      hallucination: 0.22,
      pii: 0.08,
      label: 'caution',
    },
    originalOutput: {
      responseText: 'Thank you for contacting us. Your issue has been escalated to our senior team and will be resolved within 48 hours.',
      tone: 'formal',
      channel: 'email',
      templateUsed: 'escalation_v2',
    },
  },
];

/** Mock stats for the dashboard header cards */
export const MOCK_QUEUE_STATS: HitlQueueStats = {
  totalQueued: 5,
  pendingCount: 5,
  approvedToday: 12,
  rejectedToday: 3,
  avgGuardianScore: 0.54,
  avgReviewTimeMinutes: 4.2,
};
