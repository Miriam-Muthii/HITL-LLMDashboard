/**
 * GrafanaPanelsComponent — metrics wireframes + Grafana JSON export.
 * Uses CSS vars for theme-aware panel backgrounds.
 */
import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

import { MOCK_AGENT_THROUGHPUT, MOCK_GUARDIAN_DISTRIBUTION, MOCK_QUEUE_DEPTH } from '../../core/mock-data/metrics.fixtures';
import { MetricDataPoint } from '../../models/hitl.models';
import { GRAFANA_DASHBOARD_MODEL } from '../../core/grafana/grafana-model';

@Component({
  selector: 'app-grafana-panels',
  standalone: true,
  imports: [CommonModule, MatButtonModule, MatIconModule, MatTooltipModule, MatSnackBarModule],
  template: `
    <div class="grafana-panels space-y-6">

      <!-- Section header -->
      <div class="flex items-center justify-between">
        <div>
          <h2 class="text-lg font-semibold" style="color: var(--text-primary);">Grafana Dashboard Design</h2>
          <p class="text-xs mt-0.5" style="color: var(--text-muted);">
            Wireframe previews · Frontend owns visualisation · DevOps wires the metrics pipeline
          </p>
        </div>
        <button mat-stroked-button (click)="exportGrafanaJson()"
                matTooltip="Download Grafana JSON — hand to DevOps for pipeline wiring">
       Export Grafana JSON
        </button>
      </div>

      <!-- Row 1: Throughput + Queue Depth -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">

        <!-- Agent Throughput -->
        <div class="rounded-xl p-4 border"
             style="background-color: var(--bg-card); border-color: var(--border);">
          <div class="flex items-center justify-between mb-3">
            <div>
              <p class="text-sm font-semibold" style="color: var(--text-primary);">Agent Throughput</p>
              <p class="text-xs" style="color: var(--text-muted);">Items processed / hour · last 12h</p>
            </div>
            <span class="text-xs px-2 py-0.5 rounded"
                  style="background-color: var(--bg-hover); color: var(--text-muted);">Time Series</span>
          </div>
          <div class="h-32 flex items-end gap-1">
            <div *ngFor="let point of throughputData"
                 class="flex-1 bg-blue-500 rounded-t opacity-80 hover:opacity-100 transition-opacity cursor-pointer"
                 [style.height.%]="(point.value / maxThroughput) * 100"
                 [matTooltip]="point.value + ' items at ' + (point.timestamp | date:'HH:mm')">
            </div>
          </div>
          <div class="flex justify-between text-xs mt-1" style="color: var(--text-muted);">
            <span>00:00</span><span>06:00</span><span>12:00</span>
          </div>
        </div>

        <!-- Queue Depth -->
        <div class="rounded-xl p-4 border"
             style="background-color: var(--bg-card); border-color: var(--border);">
          <div class="flex items-center justify-between mb-3">
            <div>
              <p class="text-sm font-semibold" style="color: var(--text-primary);">HITL Queue Depth</p>
              <p class="text-xs" style="color: var(--text-muted);">Pending items over time</p>
            </div>
            <span class="text-xs px-2 py-0.5 rounded"
                  style="background-color: var(--bg-hover); color: var(--text-muted);">Time Series</span>
          </div>
          <div class="h-32 relative">
            <svg class="w-full h-full" viewBox="0 0 400 100" preserveAspectRatio="none">
              <defs>
                <linearGradient id="queueGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#6366f1" stop-opacity="0.4"/>
                  <stop offset="100%" stop-color="#6366f1" stop-opacity="0.05"/>
                </linearGradient>
              </defs>
              <path [attr.d]="queueAreaPath" fill="url(#queueGrad)"/>
              <path [attr.d]="queueLinePath" fill="none" stroke="#6366f1" stroke-width="2"/>
            </svg>
          </div>
          <div class="flex justify-between text-xs mt-1" style="color: var(--text-muted);">
            <span>00:00</span><span>06:00</span><span>12:00</span>
          </div>
        </div>
      </div>

      <!-- Row 2: Score Distribution + Approval Gauge -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">

        <!-- Score distribution -->
        <div class="rounded-xl p-4 border"
             style="background-color: var(--bg-card); border-color: var(--border);">
          <div class="flex items-center justify-between mb-3">
            <div>
              <p class="text-sm font-semibold" style="color: var(--text-primary);">Guardian Score Distribution</p>
              <p class="text-xs" style="color: var(--text-muted);">Count of items per score bucket</p>
            </div>
            <span class="text-xs px-2 py-0.5 rounded"
                  style="background-color: var(--bg-hover); color: var(--text-muted);">Histogram</span>
          </div>
          <div class="space-y-2">
            <div *ngFor="let bucket of distributionData" class="flex items-center gap-2">
              <span class="text-xs w-28 shrink-0" style="color: var(--text-secondary);">{{ bucket.label }}</span>
              <div class="flex-1 h-5 rounded overflow-hidden" style="background-color: var(--bg-hover);">
                <div class="h-full rounded transition-all duration-700"
                     [ngClass]="bucketColour(bucket.label ?? '')"
                     [style.width.%]="(bucket.value / maxDistribution) * 100">
                </div>
              </div>
              <span class="text-xs w-6 text-right" style="color: var(--text-secondary);">{{ bucket.value }}</span>
            </div>
          </div>
        </div>

        <!-- Approval rate gauge -->
        <div class="rounded-xl p-4 border"
             style="background-color: var(--bg-card); border-color: var(--border);">
          <div class="flex items-center justify-between mb-3">
            <div>
              <p class="text-sm font-semibold" style="color: var(--text-primary);">Approval Rate</p>
              <p class="text-xs" style="color: var(--text-muted);">Approved / (Approved + Rejected) today</p>
            </div>
            <span class="text-xs px-2 py-0.5 rounded"
                  style="background-color: var(--bg-hover); color: var(--text-muted);">Gauge</span>
          </div>
          <div class="flex flex-col items-center justify-center h-32">
            <svg viewBox="0 0 200 120" class="w-48">
              <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke="#374151" stroke-width="16" stroke-linecap="round"/>
              <path d="M 20 100 A 80 80 0 0 1 164 36" fill="none" stroke="#22c55e" stroke-width="16" stroke-linecap="round"/>
              <text x="100" y="95" text-anchor="middle" font-size="28" font-weight="bold" fill="#22c55e">80%</text>
              <text x="100" y="112" text-anchor="middle" font-size="10" fill="#6b7280">approval rate</text>
            </svg>
          </div>
        </div>
      </div>

      <!-- Grafana JSON export -->
      <div class="rounded-xl p-4 border"
           style="background-color: var(--bg-card); border-color: var(--border);">
        <div class="flex items-center justify-between mb-3">
          <div>
            <p class="text-sm font-semibold" style="color: var(--text-primary);">Grafana JSON Model</p>
            <p class="text-xs" style="color: var(--text-muted);">
              Panel layout export · Hand to DevOps to wire up the metrics pipeline
            </p>
          </div>
          <div class="flex gap-2">
            <button mat-stroked-button (click)="toggleJsonPreview()">
              {{ showJson() ? 'Hide' : 'Preview' }} JSON
            </button>
            <button mat-flat-button color="primary" (click)="exportGrafanaJson()">
              Download
            </button>
          </div>
        </div>

        <div *ngIf="showJson()" class="mt-2">
          <pre class="text-xs p-4 rounded-lg overflow-auto max-h-96 font-mono text-green-500"
               style="background-color: var(--bg-base);">{{ grafanaJsonPreview }}</pre>
        </div>

        <!-- Panel inventory -->
        <div class="grid grid-cols-2 md:grid-cols-4 gap-3 mt-3">
          <div *ngFor="let panel of grafanaPanelInventory"
               class="rounded-lg p-3"
               style="background-color: var(--bg-hover);">
            <mat-icon class="text-blue-400 text-base">{{ panel.icon }}</mat-icon>
            <p class="text-xs font-semibold mt-1" style="color: var(--text-primary);">{{ panel.title }}</p>
            <p class="text-xs" style="color: var(--text-muted);">{{ panel.type }}</p>
          </div>
        </div>
      </div>

    </div>
  `,
})
export class GrafanaPanelsComponent {
  throughputData: MetricDataPoint[] = MOCK_AGENT_THROUGHPUT;
  distributionData: MetricDataPoint[] = MOCK_GUARDIAN_DISTRIBUTION;
  queueDepthData: MetricDataPoint[] = MOCK_QUEUE_DEPTH;
  showJson = signal(false);

  constructor(private snackBar: MatSnackBar) {}

  get maxThroughput(): number { return Math.max(...this.throughputData.map(d => d.value), 1); }
  get maxDistribution(): number { return Math.max(...this.distributionData.map(d => d.value), 1); }

  get queueLinePath(): string {
    const data = this.queueDepthData;
    const maxVal = Math.max(...data.map(d => d.value), 1);
    const points = data.map((d, i) => `${(i / (data.length - 1)) * 400},${100 - (d.value / maxVal) * 90}`);
    return `M ${points.join(' L ')}`;
  }

  get queueAreaPath(): string {
    const data = this.queueDepthData;
    const maxVal = Math.max(...data.map(d => d.value), 1);
    const points = data.map((d, i) => `${(i / (data.length - 1)) * 400},${100 - (d.value / maxVal) * 90}`);
    return `M 0,100 L ${points.join(' L ')} L 400,100 Z`;
  }

  bucketColour(label: string): string {
    if (label.includes('unsafe')) return 'bg-red-500';
    if (label.includes('caution')) return 'bg-amber-500';
    return 'bg-green-500';
  }

  toggleJsonPreview(): void { this.showJson.update(v => !v); }

  get grafanaJsonPreview(): string {
    return JSON.stringify(GRAFANA_DASHBOARD_MODEL, null, 2).slice(0, 2000) + '\n\n// ... (download for full model)';
  }

  exportGrafanaJson(): void {
    const blob = new Blob([JSON.stringify(GRAFANA_DASHBOARD_MODEL, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'hitl-grafana-dashboard.json';
    a.click();
    URL.revokeObjectURL(url);
    this.snackBar.open('Grafana JSON exported — hand to DevOps for pipeline wiring.', 'OK', { duration: 4000 });
  }

  grafanaPanelInventory = [
    { title: 'Agent Throughput',      type: 'Time Series', icon: 'show_chart' },
    { title: 'Queue Depth',           type: 'Time Series', icon: 'stacked_line_chart' },
    { title: 'Score Distribution',    type: 'Histogram',   icon: 'bar_chart' },
    { title: 'Approval Rate',         type: 'Gauge',       icon: 'speed' },
    { title: 'Avg Review Time',       type: 'Stat',        icon: 'timer' },
    { title: 'Score by Agent',        type: 'Bar Chart',   icon: 'leaderboard' },
    { title: 'Rejection Reasons',     type: 'Pie Chart',   icon: 'pie_chart' },
    { title: 'Guardian Label Counts', type: 'Stat',        icon: 'security' },
  ];
}
