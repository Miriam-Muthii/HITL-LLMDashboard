/**
 * GuardianScoreComponent — Granite Guardian score panel.
 * Uses CSS vars for theme-aware backgrounds.
 */
import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatTooltipModule } from '@angular/material/tooltip';
import { GuardianScore } from '../../models/hitl.models';

@Component({
  selector: 'app-guardian-score',
  standalone: true,
  imports: [CommonModule, MatTooltipModule],
  template: `
    <div class="rounded-lg p-3 space-y-3"
         style="background-color: var(--bg-hover);">

      <!-- Label row -->
      <div class="flex items-center justify-between">
        <span class="text-xs uppercase tracking-wide" style="color: var(--text-muted);">Guardian Score</span>
        <span class="px-2 py-0.5 rounded-full text-xs font-semibold"
              [ngClass]="labelClass"
              [matTooltip]="labelTooltip">
          {{ score.label | uppercase }}
        </span>
      </div>

      <!-- Score number -->
      <div class="flex items-end gap-1">
        <span class="text-3xl font-bold" [ngClass]="scoreColour">
          {{ (score.overall * 100) | number:'1.0-0' }}
        </span>
        <span class="text-sm mb-1" style="color: var(--text-muted);">/ 100</span>
      </div>

      <!-- Overall bar -->
      <div class="w-full h-2 rounded-full overflow-hidden" style="background-color: var(--border-subtle);">
        <div class="h-full rounded-full transition-all duration-500"
             [ngClass]="barColour"
             [style.width.%]="score.overall * 100">
        </div>
      </div>

      <!-- Sub-scores -->
      <div class="space-y-1.5 pt-1">
        <div *ngFor="let sub of subScores" class="flex items-center gap-2">
          <span class="text-xs w-24 shrink-0" style="color: var(--text-muted);">{{ sub.label }}</span>
          <div class="flex-1 h-1.5 rounded-full overflow-hidden" style="background-color: var(--border-subtle);">
            <div class="h-full rounded-full"
                 [ngClass]="subBarColour(sub.value)"
                 [style.width.%]="sub.value * 100">
            </div>
          </div>
          <span class="text-xs w-8 text-right" style="color: var(--text-secondary);">
            {{ (sub.value * 100) | number:'1.0-0' }}
          </span>
        </div>
      </div>
    </div>
  `,
})
export class GuardianScoreComponent {
  @Input() score!: GuardianScore;

  get subScores() {
    return [
      { label: 'Hallucination', value: this.score.hallucination },
      { label: 'Toxicity',      value: this.score.toxicity },
      { label: 'PII Risk',      value: this.score.pii },
    ];
  }

  get labelClass(): string {
    const map: Record<string, string> = {
      safe:    'bg-green-900 text-green-300',
      caution: 'bg-amber-900 text-amber-300',
      unsafe:  'bg-red-900 text-red-300',
    };
    return map[this.score.label] ?? '';
  }

  get scoreColour(): string {
    if (this.score.overall >= 0.7) return 'text-green-500';
    if (this.score.overall >= 0.4) return 'text-amber-500';
    return 'text-red-500';
  }

  get barColour(): string {
    if (this.score.overall >= 0.7) return 'bg-green-500';
    if (this.score.overall >= 0.4) return 'bg-amber-500';
    return 'bg-red-500';
  }

  subBarColour(value: number): string {
    if (value <= 0.3) return 'bg-green-500';
    if (value <= 0.6) return 'bg-amber-500';
    return 'bg-red-500';
  }

  get labelTooltip(): string {
    const map: Record<string, string> = {
      safe:    'Guardian confidence is high — low risk of issues',
      caution: 'Guardian flagged potential issues — review carefully',
      unsafe:  'Guardian detected significant risk — action required',
    };
    return map[this.score.label] ?? '';
  }
}
