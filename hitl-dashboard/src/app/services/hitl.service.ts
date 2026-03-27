/**
 * HitlService
 *
 * Supports two modes controlled by `USE_REAL_BACKEND`:
 *   false (default) → mock data, no backend needed
 *   true            → calls the FastAPI backend at BACKEND_URL
 *
 * To switch to the real backend:
 *   Set USE_REAL_BACKEND = true below, then run:
 *     Backend:  uvicorn api.main:app --reload  (in hitl-backend/)
 *     Frontend: npm start                      (in hitl-dashboard/)
 *
 * API contract:
 *   GET  /hitl/queue          → HitlQueueItem[]
 *   GET  /hitl/queue/stats    → HitlQueueStats
 *   POST /hitl/action         → HitlActionResponse
 */
import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of, delay, throwError, tap } from 'rxjs';

import {
  HitlQueueItem,
  HitlQueueStats,
  HitlActionRequest,
  HitlActionResponse,
  HitlStatus,
} from '../models/hitl.models';
import { MOCK_QUEUE_ITEMS, MOCK_QUEUE_STATS } from '../core/mock-data/queue.fixtures';

// ── Toggle this to connect to the real FastAPI backend ────────────────────────
const USE_REAL_BACKEND = true;
const BACKEND_URL = 'http://localhost:8000';

@Injectable({ providedIn: 'root' })
export class HitlService {
  private _queue = signal<HitlQueueItem[]>(
    structuredClone(MOCK_QUEUE_ITEMS)
  );
  readonly queue = this._queue.asReadonly();
  private readonly MOCK_DELAY = 400;

  constructor(private http: HttpClient) {}

  // ── GET /hitl/queue ─────────────────────────────────────────────────────────

  getQueue(): Observable<HitlQueueItem[]> {
    if (USE_REAL_BACKEND) {
      return this.http.get<HitlQueueItem[]>(`${BACKEND_URL}/hitl/queue`).pipe(
        tap(items => this._queue.set(items))
      );
    }
    return of(this._queue()).pipe(delay(this.MOCK_DELAY));
  }

  // ── GET /hitl/queue/stats ───────────────────────────────────────────────────

  getQueueStats(): Observable<HitlQueueStats> {
    if (USE_REAL_BACKEND) {
      return this.http.get<HitlQueueStats>(`${BACKEND_URL}/hitl/queue/stats`);
    }
    const items = this._queue();
    return of({
      ...MOCK_QUEUE_STATS,
      totalQueued: items.length,
      pendingCount: items.filter(i => i.status === 'pending').length,
    }).pipe(delay(this.MOCK_DELAY));
  }

  // ── POST /hitl/action ───────────────────────────────────────────────────────

  submitAction(request: HitlActionRequest): Observable<HitlActionResponse> {
    if (USE_REAL_BACKEND) {
      return this.http.post<HitlActionResponse>(`${BACKEND_URL}/hitl/action`, request).pipe(
        tap(() => {
          // Refresh the local queue signal after a real action
          this.http.get<HitlQueueItem[]>(`${BACKEND_URL}/hitl/queue`)
            .subscribe(items => this._queue.set(items));
        })
      );
    }

    // Mock path — mutate in-memory queue
    const now = new Date().toISOString();
    const current = this._queue();
    const idx = current.findIndex(i => i.id === request.itemId);
    if (idx === -1) {
      return throwError(() => new Error(`Item ${request.itemId} not found`));
    }
    const statusMap: Record<HitlActionRequest['action'], HitlStatus> = {
      approve: 'approved', reject: 'rejected', edit: 'edited',
    };
    const updated: HitlQueueItem = {
      ...current[idx],
      status: statusMap[request.action],
      updatedAt: now,
      reviewerNotes: request.reviewerNotes ?? current[idx].reviewerNotes,
      reviewedBy: request.reviewedBy,
      ...(request.action === 'edit' && request.editedPayload
        ? { proposedEdit: request.editedPayload } : {}),
    };
    const newQueue = [...current];
    newQueue[idx] = updated;
    this._queue.set(newQueue);
    return of({
      itemId: request.itemId,
      status: statusMap[request.action],
      updatedAt: now,
      message: `Item ${request.itemId} successfully ${request.action}d.`,
    }).pipe(delay(this.MOCK_DELAY));
  }

  getItemById(id: string): HitlQueueItem | undefined {
    return this._queue().find(i => i.id === id);
  }

  getByStatus(status: HitlStatus): Observable<HitlQueueItem[]> {
    return of(this._queue().filter(i => i.status === status)).pipe(delay(this.MOCK_DELAY));
  }
}
