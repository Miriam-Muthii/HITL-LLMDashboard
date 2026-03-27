/**
 * JSON diff utility — computes a structured diff between two JSON objects.
 * Used by the DiffViewerComponent to highlight changes between
 * originalOutput and proposedEdit.
 */

export type DiffChangeType = 'added' | 'removed' | 'modified' | 'unchanged';

export interface DiffLine {
  key: string;
  oldValue: unknown;
  newValue: unknown;
  changeType: DiffChangeType;
  path: string; // dot-notation path for nested keys
}

/**
 * Recursively computes a flat list of diff lines between two objects.
 * Handles nested objects one level deep for readability.
 */
export function computeJsonDiff(
  original: Record<string, unknown>,
  proposed: Record<string, unknown>,
  parentPath = ''
): DiffLine[] {
  const lines: DiffLine[] = [];
  const allKeys = new Set([...Object.keys(original), ...Object.keys(proposed)]);

  for (const key of allKeys) {
    const path = parentPath ? `${parentPath}.${key}` : key;
    const oldVal = original[key];
    const newVal = proposed[key];

    if (!(key in original)) {
      lines.push({ key, oldValue: undefined, newValue: newVal, changeType: 'added', path });
    } else if (!(key in proposed)) {
      lines.push({ key, oldValue: oldVal, newValue: undefined, changeType: 'removed', path });
    } else if (JSON.stringify(oldVal) !== JSON.stringify(newVal)) {
      // Recurse one level for nested objects
      if (isPlainObject(oldVal) && isPlainObject(newVal)) {
        lines.push(
          ...computeJsonDiff(
            oldVal as Record<string, unknown>,
            newVal as Record<string, unknown>,
            path
          )
        );
      } else {
        lines.push({ key, oldValue: oldVal, newValue: newVal, changeType: 'modified', path });
      }
    } else {
      lines.push({ key, oldValue: oldVal, newValue: newVal, changeType: 'unchanged', path });
    }
  }

  return lines;
}

function isPlainObject(val: unknown): boolean {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

/** Format a value for display in the diff view */
export function formatDiffValue(val: unknown): string {
  if (val === undefined) return '—';
  if (Array.isArray(val)) return val.map(v => String(v)).join(', ');
  if (typeof val === 'object') return JSON.stringify(val, null, 2);
  return String(val);
}
