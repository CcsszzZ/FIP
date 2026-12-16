import {
  BusinessFormatId,
  ClosingDateMapping,
  ClosingDayPhase,
  ClosingTask,
} from '../types/closing';

export const WORKDAY_OPTIONS = [
  'D-1 (工作日)',
  'D-1 (自然日)',
  'D1',
  'D2',
] as const;

const WEEKDAY_NAMES = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isWeekend(date: Date): boolean {
  const day = date.getDay();
  return day === 0 || day === 6;
}

function stepToPrevWorkday(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  while (isWeekend(d)) {
    d.setDate(d.getDate() - 1);
  }
  return d;
}

function stepToNextWorkday(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  while (isWeekend(d)) {
    d.setDate(d.getDate() + 1);
  }
  return d;
}

export function getCurrentMonthId(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function addMonths(periodId: string, offset: number): string {
  const match = /^(\d{4})-(\d{2})$/.exec(periodId);
  const baseYear = match ? Number(match[1]) : new Date().getFullYear();
  const baseMonth = match ? Number(match[2]) - 1 : new Date().getMonth();
  const dt = new Date(baseYear, baseMonth + offset, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

export function formatPeriodLabel(periodId: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(periodId);
  if (!match) return periodId;
  return `${Number(match[1])}年${Number(match[2])}月`;
}

export function getTemplateFormatForPeriod(
  periodId: string
): BusinessFormatId {
  const match = /^(\d{4})-(\d{2})$/.exec(periodId);
  if (!match) return 'COMMUNITY_STORE';
  const month = Number(match[2]);
  if (month === 12) return 'HYPER';
  if (month === 3 || month === 6 || month === 9) return 'SAMS';
  return 'COMMUNITY_STORE';
}

export function getPhaseFromWorkdayLabel(label: string): ClosingDayPhase {
  if (label.startsWith('D-1')) return 'D-1';
  if (label === 'D1') return 'D1';
  return 'D2';
}

export function getDefaultDateMappingForPeriod(
  periodId: string
): ClosingDateMapping {
  const match = /^(\d{4})-(\d{2})$/.exec(periodId);
  if (!match) {
    return {
      'D-1 (工作日)': '2026-12-31',
      'D-1 (自然日)': '2026-12-31',
      D1: '2027-01-01',
      D2: '2027-01-04',
    };
  }

  const year = Number(match[1]);
  const month = Number(match[2]); // 1..12

  // Last calendar day of the period month
  const monthEnd = new Date(year, month, 0);
  const dMinus1Natural = toIsoDate(monthEnd);
  const dMinus1Workday = toIsoDate(stepToPrevWorkday(monthEnd));

  // First day of next month -> D1 workday, then next workday -> D2
  const nextMonthStart = new Date(year, month, 1);
  const d1Date = stepToNextWorkday(nextMonthStart);
  const d2Candidate = new Date(
    d1Date.getFullYear(),
    d1Date.getMonth(),
    d1Date.getDate() + 1
  );
  const d2Date = stepToNextWorkday(d2Candidate);

  return {
    'D-1 (工作日)': dMinus1Workday,
    'D-1 (自然日)': dMinus1Natural,
    D1: toIsoDate(d1Date),
    D2: toIsoDate(d2Date),
  };
}

export function resolveTaskNormalDate(
  task: Pick<ClosingTask, 'workdayLabel' | 'phase'>,
  dateMapping: ClosingDateMapping
): string {
  const key = task.workdayLabel as keyof ClosingDateMapping;
  if (key && dateMapping[key]) {
    return dateMapping[key];
  }
  if (task.phase === 'D-1') return dateMapping['D-1 (工作日)'];
  if (task.phase === 'D1') return dateMapping.D1;
  return dateMapping.D2;
}

export function formatWeekdayShort(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return '';
  const dt = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return WEEKDAY_NAMES[dt.getDay()] ?? '';
}

export function formatMonthDay(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  return `${match[2]}/${match[3]}`;
}
