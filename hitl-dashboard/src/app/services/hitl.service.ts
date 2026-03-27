/**
 * HitlService — mock-backed implementation of the HITL API contract.
 *
 * All methods mirror the real API endpoints exactly.
 * To go live: replace the mock Observable returns with HttpClient calls
 * to the same endpoint paths. No component code changes needed.
 *
 * API contract:
 *   GET  /hitl/queue          → HitlQueueItem[]
 *   GET  /hitl/queue/stats    → HitlQueueStats
 *   POST /hitl/action         → HitlActionResponse
 */
import { Injectable, signal } from '@angular/core';
import { Observable, of, delay, throwError } from 'rxjs';
import { map } from 'rxjs/operators';

import {
  HitlQueueItem,
  HitlQueueStats,
  HitlActionRequest,
  HitlActionResponse,
  HitlStatus,
} from '../models/hitl.models';
import { MOCK_QUEUE_ITEMS, MOCK_QUEUE_STATS } from '../core/mock-data/queue.fixtures';

@Injectable({ providedIn: 'root' })
export class HitlService {
  /** In-memory queue — mutated by approve/reject/edit actions */
  private _queue = signal<HitlQueueItem[]>(
    structuredClone(MOCK_QUEUE_ITEMS) // deep clone so fixtures stay pristine
  );

  /** Expose queue as readonly signal for components */
  readonly queue = this._queue.asReadonly();

  /** Simulated network latency (ms) */
  private readonly MOCK_DELAY = 400;

  // ─── GET /hitl/queue ────────────────────────────────────────────────────────

  getQueue(): Observable<HitlQueueItem[]> {
    return of(this._queue()).pipe(delay(this.MOCK_DELAY));
  }

  // ─── GET /hitl/queue/stats ──────────────────────────────────────────────────

  getQueueStats(): Observable<HitlQueueStats> {
    const items = this._queue();
    // Derive live stats from current in-memory queue
    const stats: HitlQueueStats = {
      ...MOCK_QUEUE_STATS,
      totalQueued: items.length,
      pendingCount: items.filter(i => i.status === 'pending').length,
    };
    return of(stats).pipe(delay(this.MOCK_DELAY));
  }

  // ─── POST /hitl/action ──────────────────────────────────────────────────────

  submitAction(request: HitlActionRequest): Observable<HitlActionResponse> {
    const now = new Date().toISOString();
    const current = this._queue();
    const idx = current.findIndex(i => i.id === request.itemId);

    if (idx === -1) {
      return throwError(() => new Error(`Item ${request.itemId} not found`));
    }

    // Map action string to HitlStatus
    const statusMap: Record<HitlActionRequest['action'], HitlStatus> = {
      approve: 'approved',
      reject: 'rejected',
      edit: 'edited',
    };

    // Mutate the in-memory queue item
    const updated: HitlQueueItem = {
      ...current[idx],
      status: statusMap[request.action],
      updatedAt: now,
      reviewerNotes: request.reviewerNotes ?? current[idx].reviewerNotes,
      reviewedBy: request.reviewedBy,
      ...(request.action === 'edit' && request.editedPayload
        ? { proposedEdit: request.editedPayload }
        : {}),
    };

    const newQueue = [...current];
    newQueue[idx] = updated;
    this._queue.set(newQueue);

    const response: HitlActionResponse = {
      itemId: request.itemId,
      status: statusMap[request.action],
      updatedAt: now,
      message: `Item ${request.itemId} successfully ${request.action}d.`,
    };

    return of(response).pipe(delay(this.MOCK_DELAY));
  }

  // ─── Helpers ────────────────────────────────────────────────────────────────

  /** Get a single item by ID */
  getItemById(id: string): HitlQueueItem | undefined {
    return this._queue().find(i => i.id === id);
  }

  /** Filter queue by status */
  getByStatus(status: HitlStatus): Observable<HitlQueueItem[]> {
    return of(this._queue().filter(i => i.status === status)).pipe(
      delay(this.MOCK_DELAY)
    );
  }
}
