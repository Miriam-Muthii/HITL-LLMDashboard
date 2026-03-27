/**
 * DiffViewerComponent — JSON diff renderer.
 * Uses CSS vars for theme-aware backgrounds.
 */
import { Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatTooltipModule } from '@angular/material/tooltip';

import { AgentPayload } from '../../models/hitl.models';
import { DiffLine, computeJsonDiff, formatDiffValue } from '../../core/utils/json-diff.util';

@Component({
  selector: 'app-diff-viewer',
  standalone: true,
  imports: [CommonModule, MatTooltipModule],
  template: `
    <div class="diff-viewer text-xs font-mono">

      <!-- Column headers -->
      <div class="grid grid-cols-2 gap-2 mb-2 font-semibold uppercase tracking-wide"
           style="color: var(--text-muted);">
        <span class="pl-1">Original Output</span>
        <span class="pl-1">Proposed Edit</span>
      </div>

      <!-- No proposed edit -->
      <div *ngIf="!hasProposedEdit">
        <p class="italic mb-2" style="color: var(--text-muted);">No proposed edit — original output only.</p>
        <pre class="p-3 rounded overflow-auto max-h-64 text-green-500"
             style="background-color: var(--bg-base);">{{ originalJson }}</pre>
      </div>

      <!-- Diff lines -->
      <div *ngIf="hasProposedEdit" class="space-y-0.5">
        <div *ngFor="let line of diffLines"
             class="grid grid-cols-2 gap-2 rounded"
             [class.bg-red-950]="line.changeType === 'removed'"
             [class.bg-green-950]="line.changeType === 'added'"
             [class.bg-amber-950]="line.changeType === 'modified'"
        >
          <!-- Original side -->
          <div class="px-2 py-1 border-r"
               style="border-color: var(--border);"
               [class.text-red-400]="line.changeType === 'removed' || line.changeType === 'modified'"
               [class.text-green-600]="line.changeType === 'added'"
               [style.color]="line.changeType === 'unchanged' ? 'var(--text-muted)' : null">
            <span style="color: var(--text-muted);" class="mr-1 select-none">
              {{ line.changeType === 'removed' ? '−' : line.changeType === 'modified' ? '~' : ' ' }}
            </span>
            <span style="color: var(--text-secondary);" class="mr-1">{{ line.path }}:</span>
            {{ formatValue(line.oldValue) }}
          </div>

          <!-- Proposed side -->
          <div class="px-2 py-1"
               [class.text-green-400]="line.changeType === 'added' || line.changeType === 'modified'"
               [class.text-red-800]="line.changeType === 'removed'"
               [style.color]="line.changeType === 'unchanged' ? 'var(--text-muted)' : null">
            <span style="color: var(--text-muted);" class="mr-1 select-none">
              {{ line.changeType === 'added' ? '+' : line.changeType === 'modified' ? '~' : ' ' }}
            </span>
            <span style="color: var(--text-secondary);" class="mr-1">{{ line.path }}:</span>
            {{ formatValue(line.newValue) }}
          </div>
        </div>
      </div>

      <!-- Change summary -->
      <div *ngIf="hasProposedEdit" class="mt-3 flex gap-2 flex-wrap">
        <span *ngIf="addedCount"    class="px-2 py-0.5 rounded-full bg-green-900 text-green-300">+{{ addedCount }} added</span>
        <span *ngIf="removedCount"  class="px-2 py-0.5 rounded-full bg-red-900 text-red-300">−{{ removedCount }} removed</span>
        <span *ngIf="modifiedCount" class="px-2 py-0.5 rounded-full bg-amber-900 text-amber-300">~{{ modifiedCount }} modified</span>
        <span *ngIf="unchangedCount" class="px-2 py-0.5 rounded-full"
              style="background-color: var(--bg-hover); color: var(--text-secondary);">
          {{ unchangedCount }} unchanged
        </span>
      </div>
    </div>
  `,
})
export class DiffViewerComponent implements OnChanges {
  @Input() original!: AgentPayload;
  @Input() proposed?: AgentPayload;

  diffLines: DiffLine[] = [];
  originalJson = '';

  get hasProposedEdit(): boolean {
    return !!this.proposed && Object.keys(this.proposed).length > 0;
  }

  get addedCount():    number { return this.diffLines.filter(l => l.changeType === 'added').length; }
  get removedCount():  number { return this.diffLines.filter(l => l.changeType === 'removed').length; }
  get modifiedCount(): number { return this.diffLines.filter(l => l.changeType === 'modified').length; }
  get unchangedCount():number { return this.diffLines.filter(l => l.changeType === 'unchanged').length; }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['original'] || changes['proposed']) {
      this.originalJson = JSON.stringify(this.original, null, 2);
      if (this.hasProposedEdit) {
        this.diffLines = computeJsonDiff(
          this.original as Record<string, unknown>,
          this.proposed as Record<string, unknown>
        );
      }
    }
  }

  formatValue(val: unknown): string {
    return formatDiffValue(val);
  }
}
