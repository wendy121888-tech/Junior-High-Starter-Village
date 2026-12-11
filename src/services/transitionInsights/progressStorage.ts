import type { MicroTask, ProgressLogEntry } from '../../types/village.ts';

const dimensions = new Set(['time', 'comprehension', 'homework', 'resilience', 'social']);

function row(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}

export function isStoredTask(value: unknown): value is MicroTask {
  const item = row(value);
  return !!item && typeof item.id === 'string' && typeof item.title === 'string' &&
    typeof item.description === 'string' && typeof item.category === 'string' &&
    typeof item.dimension === 'string' && dimensions.has(item.dimension) &&
    Number.isFinite(item.points) && Number.isFinite(item.xp) && typeof item.completed === 'boolean';
}

export function isStoredProgressLog(value: unknown): value is ProgressLogEntry {
  const item = row(value);
  return !!item && typeof item.id === 'string' && typeof item.timestamp === 'string' &&
    typeof item.text === 'string' && typeof item.dimension === 'string' && dimensions.has(item.dimension) &&
    Number.isFinite(item.points) && (item.source === 'task' || item.source === 'custom' || item.source === 'ai');
}

export function restoreProgressRows<T>(saved: string | null, baseline: T[], validate: (row: unknown) => row is T): T[] {
  if (saved === null) return baseline;
  try {
    const decoded: unknown = JSON.parse(saved);
    return Array.isArray(decoded) ? decoded.filter(validate) : baseline;
  } catch {
    return baseline;
  }
}
