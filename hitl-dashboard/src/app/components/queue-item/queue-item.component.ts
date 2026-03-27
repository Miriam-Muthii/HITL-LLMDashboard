/**
 * QueueItemComponent — single HITL review card.
 * Uses CSS custom properties so it responds to dark/light theme toggle.
 */
import {
  Component, Input, Output, EventEmitter, ViewChild
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatDividerModule } from '@angular/material/divider';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

import { HitlQueueItem } from '../../models/hitl.models';
import { HitlService } from '../../services/hitl.service';
import { GuardianScoreComponent } from '../guardian-score/guardian-score.component';
import { DiffViewerComponent } from '../diff-viewer/diff-viewer.component';
import { ActionBarComponent, ActionEvent } from '../action-bar/action-bar.component';

@Component({
  selector: 'app-queue-item',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule, MatIconModule, MatDividerModule, MatSnackBarModule,
    GuardianScoreComponent, DiffViewerComponent, ActionBarComponent,
  ],
  template: `
    <div class="rounded-xl overflow-hidden border"
         style="background-color: var(--bg-card); border-color: var(--border); box-shadow: var(--shadow);">

      <!-- Header -->
      <div class="px-4 pt-4 pb-2 flex items-start justify-between gap-4">
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="px-2 py-0.5 rounded text-xs font-bold uppercase" [ngClass]="priorityClass">
              {{ item.priority }}
            </span>
            <span class="px-2 py-0.5 rounded text-xs font-semibold uppercase" [ngClass]="statusClass">
              {{ item.status }}
            </span>
            <span class="text-xs px-2 py-0.5 rounded"
                  style="background-color: var(--bg-hover); color: var(--text-secondary);">
              {{ item.taskType }}
            </span>
          </div>
          <h3 class="font-semibold mt-1 text-sm truncate" style="color: var(--text-primary);">{{ item.agentName }}</h3>
          <p class="text-xs" style="color: var(--text-muted);">{{ item.agentId }} · {{ item.id }}</p>
        </div>
        <div class="text-right text-xs shrink-0" style="color: var(--text-muted);">
          <div>Created {{ item.createdAt | date:'HH:mm, dd MMM' }}</div>
          <div *ngIf="item.reviewedBy" class="mt-0.5" style="color: var(--text-secondary);">
            Reviewed by {{ item.reviewedBy }}
          </div>
        </div>
      </div>

      <hr style="border-color: var(--border);" />

      <div class="px-4 py-4 space-y-4">

        <!-- Diff + score layout -->
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">

          <!-- Diff viewer -->
          <div class="lg:col-span-2">
            <p class="text-xs uppercase tracking-wide mb-2 font-semibold" style="color: var(--text-muted);">
              Output Diff
            </p>
            <div class="rounded-lg p-3 overflow-auto max-h-72"
                 style="background-color: var(--bg-surface);">
              <app-diff-viewer
                [original]="item.originalOutput"
                [proposed]="item.proposedEdit"
              ></app-diff-viewer>
            </div>
          </div>

          <!-- Guardian score -->
          <div>
            <p class="text-xs uppercase tracking-wide mb-2 font-semibold" style="color: var(--text-muted);">
              Guardian Analysis
            </p>
            <app-guardian-score [score]="item.guardianScore"></app-guardian-score>

            <div *ngIf="item.reviewerNotes" class="mt-3 rounded p-2"
                 style="background-color: var(--bg-hover);">
              <p class="text-xs font-semibold mb-1" style="color: var(--text-secondary);">Notes</p>
              <p class="text-xs" style="color: var(--text-primary);">{{ item.reviewerNotes }}</p>
            </div>
          </div>
        </div>

        <!-- Action bar -->
        <div *ngIf="item.status === 'pending'">
          <hr style="border-color: var(--border);" class="mb-4" />
          <app-action-bar
            #actionBar
            [itemId]="item.id"
            [currentPayload]="item.originalOutput"
            (actionSubmitted)="onAction($event)"
          ></app-action-bar>
        </div>

        <!-- Completed banner -->
        <div *ngIf="item.status !== 'pending'"
             class="flex items-center gap-2 rounded-lg px-3 py-2 text-sm"
             [ngClass]="completedBannerClass">
          <mat-icon class="text-base">{{ completedIcon }}</mat-icon>
          <span>This item was <strong>{{ item.status }}</strong> by {{ item.reviewedBy ?? 'reviewer' }}</span>
        </div>

      </div>
    </div>
  `,
})
export class QueueItemComponent {
  @Input() item!: HitlQueueItem;
  @Output() itemActioned = new EventEmitter<string>();
  @ViewChild('actionBar') actionBar?: ActionBarComponent;

  constructor(private hitlService: HitlService, private snackBar: MatSnackBar) {}

  onAction(event: ActionEvent): void {
    this.hitlService.submitAction({
      itemId: this.item.id,
      action: event.action,
      reviewerNotes: event.reviewerNotes,
      editedPayload: event.editedPayload,
      reviewedBy: 'current.reviewer@org.com',
    }).subscribe({
      next: (response) => {
        this.snackBar.open(response.message, 'Dismiss', { duration: 3000 });
        this.actionBar?.resetLoading();
        this.itemActioned.emit(this.item.id);
      },
      error: (err) => {
        this.snackBar.open(`Error: ${err.message}`, 'Dismiss', { duration: 5000 });
        this.actionBar?.resetLoading();
      },
    });
  }

  get priorityClass(): string {
    const map: Record<string, string> = {
      critical: 'bg-red-900 text-red-300',
      high:     'bg-orange-900 text-orange-300',
      medium:   'bg-yellow-900 text-yellow-300',
      low:      'bg-gray-700 text-gray-400',
    };
    return map[this.item.priority] ?? '';
  }

  get statusClass(): string {
    const map: Record<string, string> = {
      pending:  'bg-blue-900 text-blue-300',
      approved: 'bg-green-900 text-green-300',
      rejected: 'bg-red-900 text-red-300',
      edited:   'bg-amber-900 text-amber-300',
    };
    return map[this.item.status] ?? '';
  }

  get completedBannerClass(): string {
    const map: Record<string, string> = {
      approved: 'bg-green-900 text-green-300',
      rejected: 'bg-red-900 text-red-300',
      edited:   'bg-amber-900 text-amber-300',
    };
    return map[this.item.status] ?? '';
  }

  get completedIcon(): string {
    const map: Record<string, string> = {
      approved: 'check_circle',
      rejected: 'cancel',
      edited:   'edit',
    };
    return map[this.item.status] ?? 'info';
  }
}
