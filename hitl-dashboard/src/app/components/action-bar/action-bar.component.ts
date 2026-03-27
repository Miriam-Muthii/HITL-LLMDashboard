/**
 * ActionBarComponent — approve / reject / edit actions.
 * Uses CSS vars for theme-aware form field and editor backgrounds.
 */
import { Component, Input, Output, EventEmitter, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { AgentPayload } from '../../models/hitl.models';

export interface ActionEvent {
  action: 'approve' | 'reject' | 'edit';
  reviewerNotes?: string;
  editedPayload?: AgentPayload;
}

@Component({
  selector: 'app-action-bar',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    MatButtonModule, MatIconModule, MatTooltipModule,
    MatFormFieldModule, MatInputModule, MatProgressSpinnerModule,
  ],
  template: `
    <div class="action-bar space-y-3">

      <!-- Reviewer notes -->
      <mat-form-field appearance="fill" class="w-full">
        <mat-label>Reviewer Notes</mat-label>
        <textarea matInput rows="2" [(ngModel)]="reviewerNotes"
                  placeholder="Optional notes for audit trail..."
                  [disabled]="loading()">
        </textarea>
      </mat-form-field>

      <!-- Inline JSON editor (edit mode) -->
      <div *ngIf="editMode()" class="space-y-2">
        <label class="text-xs font-semibold uppercase tracking-wide text-amber-500">
          Edit Payload (JSON)
        </label>
        <textarea
          class="w-full h-48 font-mono text-xs p-3 rounded border focus:outline-none resize-y"
          style="background-color: var(--bg-base); color: var(--text-primary); border-color: #d97706;"
          [(ngModel)]="editJson"
          [disabled]="loading()"
          spellcheck="false"
        ></textarea>
        <p *ngIf="jsonError" class="text-red-500 text-xs">{{ jsonError }}</p>
      </div>

      <!-- Action buttons -->
      <div class="flex gap-2 flex-wrap">
        <button mat-flat-button color="primary" class="flex-1"
                [disabled]="loading() || editMode()"
                (click)="onApprove()"
                matTooltip="Approve this output and pass it downstream">
         Approve
        </button>

        <button mat-stroked-button color="warn" class="flex-1"
                [disabled]="loading() || editMode()"
                (click)="onReject()"
                matTooltip="Reject — will not be passed downstream">
          Reject
        </button>

        <button mat-stroked-button class="flex-1"
                [disabled]="loading()"
                (click)="toggleEdit()"
                matTooltip="Edit the payload before approving">
          {{ editMode() ? 'Cancel Edit' : 'Edit' }}
        </button>

        <button *ngIf="editMode()" mat-flat-button class="flex-1 bg-amber-600 text-white"
                [disabled]="loading()"
                (click)="onSubmitEdit()"
                matTooltip="Submit the edited payload">
          <mat-spinner *ngIf="loading()" diameter="16" class="inline mr-1"></mat-spinner>
          Submit Edit
        </button>
      </div>

      <!-- Loading indicator -->
      <div *ngIf="loading()" class="flex items-center gap-2 text-xs" style="color: var(--text-muted);">
        <mat-spinner diameter="14"></mat-spinner>
        Submitting action...
      </div>
    </div>
  `,
})
export class ActionBarComponent {
  @Input() itemId!: string;
  @Input() currentPayload!: AgentPayload;
  @Output() actionSubmitted = new EventEmitter<ActionEvent>();

  reviewerNotes = '';
  editJson = '';
  jsonError = '';

  loading = signal(false);
  editMode = signal(false);

  toggleEdit(): void {
    if (this.editMode()) {
      this.editMode.set(false);
      this.jsonError = '';
    } else {
      this.editJson = JSON.stringify(this.currentPayload, null, 2);
      this.editMode.set(true);
    }
  }

  onApprove(): void {
    this.loading.set(true);
    this.actionSubmitted.emit({ action: 'approve', reviewerNotes: this.reviewerNotes });
  }

  onReject(): void {
    this.loading.set(true);
    this.actionSubmitted.emit({ action: 'reject', reviewerNotes: this.reviewerNotes });
  }

  onSubmitEdit(): void {
    this.jsonError = '';
    let parsed: AgentPayload;
    try {
      parsed = JSON.parse(this.editJson);
    } catch {
      this.jsonError = 'Invalid JSON — please fix before submitting.';
      return;
    }
    this.loading.set(true);
    this.actionSubmitted.emit({ action: 'edit', reviewerNotes: this.reviewerNotes, editedPayload: parsed });
  }

  resetLoading(): void {
    this.loading.set(false);
    this.editMode.set(false);
    this.reviewerNotes = '';
    this.editJson = '';
  }
}
