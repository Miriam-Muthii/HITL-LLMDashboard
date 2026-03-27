/**
 * DashboardComponent — root view of the HITL dashboard.
 * Includes dark/light mode toggle via ThemeService.
 */
import { Component, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatTabsModule } from '@angular/material/tabs';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';

import { HitlService } from '../../services/hitl.service';
import { ThemeService } from '../../services/theme.service';
import {
  HitlQueueItem,
  HitlQueueStats,
  HitlStatus,
  HitlPriority,
} from '../../models/hitl.models';
import { QueueItemComponent } from '../queue-item/queue-item.component';
import { GrafanaPanelsComponent } from '../grafana-panels/grafana-panels.component';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatTabsModule,
    MatSelectModule,
    MatFormFieldModule,
    MatIconModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    MatTooltipModule,
    QueueItemComponent,
    GrafanaPanelsComponent,
  ],
  template: `
    <div
      class="dashboard min-h-screen"
      style="background-color: var(--bg-base); color: var(--text-primary);"
    >
      <!-- ── Top nav bar ─────────────────────────────────────────────────── -->
      <header
        style="background-color: var(--bg-surface); border-bottom: 1px solid var(--border);"
        class="px-6 py-3 flex items-center justify-between"
      >
        <div class="flex items-center gap-3">
          <mat-icon class="text-blue-400 text-2xl">smart_toy</mat-icon>
          <div>
            <h1
              class="text-lg font-bold leading-tight"
              style="color: var(--text-primary);"
            >
              HITL Dashboard
            </h1>
            <p class="text-xs" style="color: var(--text-muted);">
              Human-in-the-Loop · Agentic AI Review
            </p>
          </div>
        </div>

        <div class="flex items-center gap-3">
          <!-- Live indicator -->
          <span class="flex items-center gap-1.5 text-xs text-green-500">
            <span
              class="w-2 h-2 rounded-full bg-green-500 animate-pulse"
            ></span>
            Mock data active
          </span>

          <!-- Refresh -->
          <button mat-stroked-button (click)="refresh()" [disabled]="loading()">
          <span style="font-size: 1.25rem;">🔄️</span>
            Refresh
          </button>

          <!-- Dark / Light mode toggle -->
          <button
            mat-icon-button
            (click)="themeService.toggle()"
            [matTooltip]="
              themeService.isDark()
                ? 'Switch to light mode'
                : 'Switch to dark mode'
            "
          >
            <span style="font-size: 1.25rem; position: relative; bottom: 2px;">
              {{ themeService.isDark() ? '☀️' : '🌙' }}
            </span>
          </button>
        </div>
      </header>

      <main class="px-6 py-6 space-y-6 max-w-screen-2xl mx-auto">
        <!-- ── Stats cards ──────────────────────────────────────────────── -->
        <div
          *ngIf="stats()"
          class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4"
        >
          <div
            *ngFor="let card of statCards()"
            class="rounded-xl p-4 border"
            style="background-color: var(--bg-card); border-color: var(--border); box-shadow: var(--shadow);"
          >
            <p
              class="text-xs uppercase tracking-wide"
              style="color: var(--text-muted);"
            >
              {{ card.label }}
            </p>
            <p class="text-2xl font-bold mt-1" [ngClass]="card.colour">
              {{ card.value }}
            </p>
            <p class="text-xs mt-0.5" style="color: var(--text-muted);">
              {{ card.sub }}
            </p>
          </div>
        </div>

        <!-- ── Main tabs ────────────────────────────────────────────────── -->
        <mat-tab-group
          animationDuration="200ms"
          class="hitl-tabs"
          backgroundColor="primary"
        >
          <!-- Tab 1: Review Queue -->
          <mat-tab>
            <ng-template mat-tab-label>
              Review Queue
              <span
                *ngIf="pendingCount() > 0"
                class="ml-2 px-1.5 py-0.5 rounded-full text-xs bg-blue-600 text-white"
                >{{ pendingCount() }}</span
              >
            </ng-template>

            <div class="pt-4 space-y-4">
              <!-- Filter / sort controls -->
              <div class="flex gap-3 flex-wrap items-center">
                <mat-form-field appearance="fill" class="w-36">
                  <mat-label>Status</mat-label>
                  <mat-select
                    [(ngModel)]="filterStatus"
                    (ngModelChange)="applyFilters()"
                  >
                    <mat-option value="">All</mat-option>
                    <mat-option value="pending">Pending</mat-option>
                    <mat-option value="approved">Approved</mat-option>
                    <mat-option value="rejected">Rejected</mat-option>
                    <mat-option value="edited">Edited</mat-option>
                  </mat-select>
                </mat-form-field>

                <mat-form-field appearance="fill" class="w-36">
                  <mat-label>Priority</mat-label>
                  <mat-select
                    [(ngModel)]="filterPriority"
                    (ngModelChange)="applyFilters()"
                  >
                    <mat-option value="">All</mat-option>
                    <mat-option value="critical">Critical</mat-option>
                    <mat-option value="high">High</mat-option>
                    <mat-option value="medium">Medium</mat-option>
                    <mat-option value="low">Low</mat-option>
                  </mat-select>
                </mat-form-field>

                <mat-form-field appearance="fill" class="w-44">
                  <mat-label>Sort by</mat-label>
                  <mat-select
                    [(ngModel)]="sortBy"
                    (ngModelChange)="applyFilters()"
                  >
                    <mat-option value="createdAt">Created (newest)</mat-option>
                    <mat-option value="priority">Priority</mat-option>
                    <mat-option value="guardianScore"
                      >Guardian Score</mat-option
                    >
                  </mat-select>
                </mat-form-field>

                <span class="text-xs ml-auto" style="color: var(--text-muted);">
                  {{ filteredItems().length }} item(s)
                </span>
              </div>

              <!-- Loading spinner -->
              <div *ngIf="loading()" class="flex justify-center py-12">
                <mat-spinner diameter="40"></mat-spinner>
              </div>

              <!-- Empty state -->
              <div
                *ngIf="!loading() && filteredItems().length === 0"
                class="text-center py-16"
                style="color: var(--text-muted);"
              >
                <mat-icon class="text-5xl">inbox</mat-icon>
                <p class="mt-2">No items match the current filters.</p>
              </div>

              <!-- Queue items list -->
              <div *ngIf="!loading()" class="space-y-4">
                <app-queue-item
                  *ngFor="let item of filteredItems(); trackBy: trackById"
                  [item]="item"
                  (itemActioned)="onItemActioned($event)"
                ></app-queue-item>
              </div>
            </div>
          </mat-tab>

          <!-- Tab 2: Grafana Metrics -->
          <mat-tab>
            <ng-template mat-tab-label> Metrics &amp; Grafana </ng-template>
            <div class="pt-4">
              <app-grafana-panels></app-grafana-panels>
            </div>
          </mat-tab>
        </mat-tab-group>
      </main>
    </div>
  `,
})
export class DashboardComponent implements OnInit {
  loading = signal(true);
  stats = signal<HitlQueueStats | null>(null);

  filterStatus: HitlStatus | '' = 'pending';
  filterPriority: HitlPriority | '' = '';
  sortBy: 'createdAt' | 'priority' | 'guardianScore' = 'createdAt';

  filteredItems = signal<HitlQueueItem[]>([]);

  pendingCount = computed(
    () => this.hitlService.queue().filter((i) => i.status === 'pending').length,
  );

  constructor(
    private hitlService: HitlService,
    public themeService: ThemeService,
  ) {}

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.loading.set(true);
    this.hitlService.getQueueStats().subscribe((s) => this.stats.set(s));
    this.hitlService.getQueue().subscribe(() => {
      this.applyFilters();
      this.loading.set(false);
    });
  }

  refresh(): void {
    this.loadData();
  }

  applyFilters(): void {
    let items = [...this.hitlService.queue()];
    if (this.filterStatus)
      items = items.filter((i) => i.status === this.filterStatus);
    if (this.filterPriority)
      items = items.filter((i) => i.priority === this.filterPriority);

    const priorityOrder: Record<HitlPriority, number> = {
      critical: 0,
      high: 1,
      medium: 2,
      low: 3,
    };
    items.sort((a, b) => {
      if (this.sortBy === 'priority')
        return priorityOrder[a.priority] - priorityOrder[b.priority];
      if (this.sortBy === 'guardianScore')
        return a.guardianScore.overall - b.guardianScore.overall;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    this.filteredItems.set(items);
  }

  onItemActioned(itemId: string): void {
    this.hitlService.getQueueStats().subscribe((s) => this.stats.set(s));
    this.applyFilters();
  }

  trackById(_: number, item: HitlQueueItem): string {
    return item.id;
  }

  statCards = computed(() => {
    const s = this.stats();
    if (!s) return [];
    return [
      {
        label: 'Total Queued',
        value: s.totalQueued,
        colour: 'text-blue-500',
        sub: 'all time',
      },
      {
        label: 'Pending Review',
        value: s.pendingCount,
        colour: 'text-blue-400',
        sub: 'awaiting action',
      },
      {
        label: 'Approved Today',
        value: s.approvedToday,
        colour: 'text-green-500',
        sub: 'passed downstream',
      },
      {
        label: 'Rejected Today',
        value: s.rejectedToday,
        colour: 'text-red-500',
        sub: 'blocked',
      },
      {
        label: 'Avg Guardian Score',
        value: (s.avgGuardianScore * 100).toFixed(0) + '%',
        colour: 'text-amber-500',
        sub: 'composite',
      },
      {
        label: 'Avg Review Time',
        value: s.avgReviewTimeMinutes.toFixed(1) + 'm',
        colour: 'text-purple-500',
        sub: 'per item',
      },
    ];
  });
}
