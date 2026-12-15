import { ClosingTask } from '../types/closing';

export function computeDefaultTaskCodeMap(
  tasks: ClosingTask[]
): Map<string, string> {
  const codeMap = new Map<string, string>();
  const moduleCounters: Record<string, number> = {};

  const parents = tasks
    .filter((t) => !t.parentId)
    .sort((a, b) => a.seq - b.seq);

  const childrenByParent = new Map<string, ClosingTask[]>();
  tasks
    .filter((t) => Boolean(t.parentId))
    .forEach((child) => {
      const pid = child.parentId as string;
      const list = childrenByParent.get(pid) ?? [];
      list.push(child);
      childrenByParent.set(pid, list);
    });

  const assignChildren = (parentId: string, parentCode: string) => {
    const children = (childrenByParent.get(parentId) ?? []).sort(
      (a, b) => a.seq - b.seq
    );
    children.forEach((child, idx) => {
      if (codeMap.has(child.id)) return;
      const childCode = `${parentCode}.${idx + 1}`;
      codeMap.set(child.id, childCode);
      assignChildren(child.id, childCode);
    });
  };

  for (const parent of parents) {
    const nextCount = (moduleCounters[parent.module] ?? 0) + 1;
    moduleCounters[parent.module] = nextCount;
    const parentCode = `${parent.module}${String(nextCount).padStart(2, '0')}`;
    codeMap.set(parent.id, parentCode);
    assignChildren(parent.id, parentCode);
  }

  for (const t of tasks) {
    if (!codeMap.has(t.id)) {
      const nextCount = (moduleCounters[t.module] ?? 0) + 1;
      moduleCounters[t.module] = nextCount;
      codeMap.set(t.id, `${t.module}${String(nextCount).padStart(2, '0')}`);
    }
  }

  return codeMap;
}

export function buildTaskCodeMap(tasks: ClosingTask[]): Map<string, string> {
  const needsFallback = tasks.some((t) => t.taskCode === undefined);
  const fallbackMap = needsFallback
    ? computeDefaultTaskCodeMap(tasks)
    : new Map<string, string>();

  const codeMap = new Map<string, string>();
  tasks.forEach((t) => {
    if (t.taskCode !== undefined) {
      codeMap.set(t.id, t.taskCode.trim());
    } else {
      codeMap.set(t.id, fallbackMap.get(t.id) ?? '');
    }
  });
  return codeMap;
}

export type TaskModeCategory = '手工' | '半自动' | '自动';

export function formatTaskMode(operationMode: string): TaskModeCategory {
  const mode = operationMode ?? '';
  if (mode.includes('半自动')) return '半自动';
  if (mode.includes('自动/手动') || mode.includes('手动/自动')) return '半自动';
  if (
    mode.includes('自动') &&
    (mode.includes('手动') || mode.includes('手工') || mode.includes('跟进'))
  ) {
    return '半自动';
  }
  return mode.includes('自动') ? '自动' : '手工';
}
