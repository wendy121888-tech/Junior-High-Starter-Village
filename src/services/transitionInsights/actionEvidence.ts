import type { ProgressLogEntry, RadarDimensionKey } from '../../types/village.ts';
import { isCalendarDate } from './contextAdapter.ts';

export const CHECKLIST_STATUS_KEY = 'jh_starter_village_checklist_v1';
export const CHECKLIST_EVIDENCE_KEY = 'jh_transition_checklist_evidence_v1';

export interface ChecklistEvidence {
  readonly itemId: string;
  readonly occurredOn: string;
}

export function localCalendarDate(now = new Date()): string {
  return [
    String(now.getFullYear()).padStart(4, '0'),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
}

export function isCompletedActionDate(value: unknown, now = new Date()): value is string {
  return isCalendarDate(value) && value <= localCalendarDate(now);
}

export function readChecklistEvidence(raw: string | null, checkedRaw: string | null, now = new Date()): ChecklistEvidence[] {
  try {
    const evidence: unknown = JSON.parse(raw ?? 'null');
    const checked: unknown = JSON.parse(checkedRaw ?? 'null');
    if (!Array.isArray(evidence) || !Array.isArray(checked)) return [];
    const unique = new Map<string, ChecklistEvidence>();
    for (const row of evidence) {
      if (typeof row?.itemId === 'string' && row.itemId.trim() &&
          checked.includes(row.itemId) && isCompletedActionDate(row.occurredOn, now)) {
        unique.set(row.itemId, { itemId: row.itemId, occurredOn: row.occurredOn });
      }
    }
    return [...unique.values()];
  } catch {
    return [];
  }
}

export function updateChecklistEvidence(
  previous: readonly ChecklistEvidence[], itemId: string, checked: boolean, now = new Date(),
): ChecklistEvidence[] {
  const rest = previous.filter(row => row.itemId !== itemId);
  return checked && itemId.trim() ? [...rest, { itemId, occurredOn: localCalendarDate(now) }] : rest;
}

const dimensions: readonly RadarDimensionKey[] = ['time', 'comprehension', 'homework', 'resilience', 'social'];

export function selectWeeklyActionRecords(
  logs: readonly ProgressLogEntry[], checklist: readonly ChecklistEvidence[], now = new Date(),
) {
  const datedLogs = logs.flatMap(log => {
    if (log?.evidenceOrigin !== 'student_self_report' || log.source !== 'custom' ||
        !dimensions.includes(log.dimension) || !isCompletedActionDate(log.occurredOn, now)) return [];
    return [{ dimension: log.dimension, source: 'custom' as const, occurredOn: log.occurredOn }];
  });
  const datedStarterItems = checklist.filter(row => isCompletedActionDate(row.occurredOn, now))
    .map(({ occurredOn }) => ({ occurredOn }));
  return datedLogs.length || datedStarterItems.length
    ? { provenance: 'verified_real' as const, logs: datedLogs, datedStarterItems }
    : undefined;
}
