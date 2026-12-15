import { useEffect, useMemo, useState } from 'react';
import {
  AutoTaskHealthStatus,
  BusinessFormatId,
  ClosingDateMapping,
  ClosingPeriodData,
  ClosingTask,
  ExecutionHistoryEntry,
  FipModule,
  Operator,
  TaskAttachment,
  TaskStatus,
} from './types/closing';
import {
  BUSINESS_FORMATS,
  createInitialFormatTasks,
  createInitialPeriods,
  normalizeClosingRole,
  OPERATORS,
} from './data/closingTasks';
import { Sidebar, WorkspaceTabId } from './components/Sidebar';
import { TabDefinition, TopBar } from './components/TopBar';
import { ClosingTrackerView } from './components/ClosingTrackerView';
import { TaskConfigView } from './components/TaskConfigView';
import { TaskDetailDrawer } from './components/TaskDetailDrawer';
import {
  formatPeriodLabel,
  getCurrentMonthId,
  getDefaultDateMappingForPeriod,
  getTemplateFormatForPeriod,
} from './utils/dateMapping';
import { computeDefaultTaskCodeMap, formatTaskMode } from './utils/taskCodes';

const STORAGE_KEY = 'fip_monthly_closing_periods_v9';
const TEMPLATE_STORAGE_KEY = 'fip_monthly_closing_templates_v2';
const LEGACY_STORAGE_KEY_V8 = 'fip_monthly_closing_periods_v8';
const LEGACY_STORAGE_KEY_V7 = 'fip_monthly_closing_periods_v7';
const LEGACY_STORAGE_KEY_V6 = 'fip_monthly_closing_periods_v6';
const LEGACY_STORAGE_KEY_V5 = 'fip_monthly_closing_periods_v5';
const LEGACY_TEMPLATE_STORAGE_KEY_V1 = 'fip_monthly_closing_templates_v1';

const ALL_TAB_DEFS: Record<WorkspaceTabId, TabDefinition> = {
  tracker: { id: 'tracker', label: '月结事项执行' },
  config: { id: 'config', label: '月结事项配置' },
};

function formatNowTimestamp(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(
    now.getDate()
  )} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}

function normalizeTaskSequences(tasks: ClosingTask[]): ClosingTask[] {
  const idSet = new Set(tasks.map((t) => t.id));
  const byParent = new Map<string | null, ClosingTask[]>();

  tasks.forEach((task) => {
    const validParent =
      task.parentId && idSet.has(task.parentId) && task.parentId !== task.id
        ? task.parentId
        : null;
    const list = byParent.get(validParent) ?? [];
    list.push(task);
    byParent.set(validParent, list);
  });

  const normalized: ClosingTask[] = [];
  const visited = new Set<string>();

  const visit = (parentId: string | null) => {
    const children = (byParent.get(parentId) ?? []).sort((a, b) => a.seq - b.seq);
    children.forEach((item, idx) => {
      if (visited.has(item.id)) return;
      visited.add(item.id);
      normalized.push({ ...item, parentId, seq: idx + 1 });
      visit(item.id);
    });
  };

  visit(null);

  tasks.forEach((orphan) => {
    if (!visited.has(orphan.id)) {
      normalized.push({
        ...orphan,
        parentId: null,
        seq: normalized.length + 1,
      });
    }
  });

  return normalized;
}

function syncParentStatuses(tasks: ClosingTask[]): ClosingTask[] {
  const childrenByParent = new Map<string, ClosingTask[]>();
  tasks.forEach((t) => {
    if (t.parentId) {
      const list = childrenByParent.get(t.parentId) ?? [];
      list.push(t);
      childrenByParent.set(t.parentId, list);
    }
  });

  if (childrenByParent.size === 0) return tasks;

  const byId = new Map<string, ClosingTask>(tasks.map((t) => [t.id, t]));

  const getDepth = (id: string): number => {
    let depth = 0;
    let cur = byId.get(id);
    const seen = new Set<string>([id]);
    while (cur?.parentId && byId.has(cur.parentId) && !seen.has(cur.parentId)) {
      seen.add(cur.parentId);
      cur = byId.get(cur.parentId);
      depth += 1;
    }
    return depth;
  };

  const parentIdsBottomUp = Array.from(childrenByParent.keys()).sort(
    (a, b) => getDepth(b) - getDepth(a)
  );

  for (const pid of parentIdsBottomUp) {
    const parent = byId.get(pid);
    if (!parent) continue;
    const children = (childrenByParent.get(pid) ?? []).map(
      (c) => byId.get(c.id) ?? c
    );
    if (children.length === 0) continue;

    const allCompleted = children.every(
      (c) => c.status === TaskStatus.COMPLETED
    );
    const anyActiveOrCompleted = children.some(
      (c) => c.status !== TaskStatus.PENDING
    );

    const isParentAuto = formatTaskMode(parent.operationMode) !== '手工';
    let nextAutoStatus: AutoTaskHealthStatus | null = null;
    if (isParentAuto) {
      if (children.some((c) => c.autoStatus === '异常')) {
        nextAutoStatus = '异常';
      } else if (allCompleted) {
        nextAutoStatus = '正常';
      }
    }

    const startedChildren = children
      .filter((c) => c.startedAt || c.executedAt)
      .sort((a, b) =>
        (a.startedAt ?? a.executedAt ?? '').localeCompare(
          b.startedAt ?? b.executedAt ?? ''
        )
      );
    const earliestStartChild = startedChildren[0];

    if (allCompleted) {
      const completedChildren = children
        .filter((c) => c.executedAt)
        .sort((a, b) =>
          (b.executedAt ?? '').localeCompare(a.executedAt ?? '')
        );
      const latestChild =
        completedChildren[0] ?? children[children.length - 1];
      byId.set(pid, {
        ...parent,
        status: TaskStatus.COMPLETED,
        autoStatus: isParentAuto ? '正常' : null,
        startedBy:
          parent.startedBy ??
          earliestStartChild?.startedBy ??
          earliestStartChild?.executedBy ??
          latestChild?.executedBy ??
          null,
        startedAt:
          parent.startedAt ??
          earliestStartChild?.startedAt ??
          earliestStartChild?.executedAt ??
          latestChild?.executedAt ??
          null,
        executedBy: parent.executedBy ?? latestChild?.executedBy ?? null,
        executedByRole:
          parent.executedByRole ?? latestChild?.executedByRole ?? null,
        executedAt: parent.executedAt ?? latestChild?.executedAt ?? null,
      });
    } else if (anyActiveOrCompleted) {
      byId.set(pid, {
        ...parent,
        status: TaskStatus.IN_PROGRESS,
        autoStatus: nextAutoStatus,
        startedBy:
          parent.startedBy ??
          earliestStartChild?.startedBy ??
          earliestStartChild?.executedBy ??
          null,
        startedAt:
          parent.startedAt ??
          earliestStartChild?.startedAt ??
          earliestStartChild?.executedAt ??
          null,
        executedBy: null,
        executedByRole: null,
        executedAt: null,
      });
    } else {
      byId.set(pid, {
        ...parent,
        status: TaskStatus.PENDING,
        autoStatus: null,
        startedBy: null,
        startedAt: null,
        executedBy: null,
        executedByRole: null,
        executedAt: null,
      });
    }
  }

  return tasks.map((t) => byId.get(t.id) ?? t);
}

function migrateFormatTasks(
  tasks: ClosingTask[],
  isCommunityStore: boolean
): ClosingTask[] {
  const defaultCodes = computeDefaultTaskCodeMap(tasks);
  const migrated = tasks.map((task) => {
    let updatedTask = task;
    if (isCommunityStore) {
      if (task.id === 'T-15' && task.title.startsWith('执行程序：')) {
        updatedTask = {
          ...updatedTask,
          title: updatedTask.title.replace(/^执行程序：/, ''),
        };
      }
      if (
        (task.id === 'T-16' ||
          task.id === 'sc-16-1' ||
          task.id === 'sc-16-2' ||
          task.id === 'T-17' ||
          task.id === 'sc-17-1' ||
          task.id === 'sc-17-2') &&
        task.operationMode === '系统自动出具报表；负责团队跟进差异项闭环'
      ) {
        updatedTask = {
          ...updatedTask,
          operationMode: '手工',
          autoStatus: null,
        };
      }
      if (
        (task.id === 'T-20' ||
          task.id === 'sc-20-1' ||
          task.id === 'sc-20-2') &&
        task.operationMode === '手动'
      ) {
        updatedTask = {
          ...updatedTask,
          operationMode: '自动',
          autoStatus:
            updatedTask.status === TaskStatus.COMPLETED
              ? updatedTask.autoStatus ?? '正常'
              : null,
        };
      }
    }
    if (
      formatTaskMode(updatedTask.operationMode) !== '手工' &&
      updatedTask.status === TaskStatus.PENDING &&
      updatedTask.autoStatus === '正常'
    ) {
      updatedTask = {
        ...updatedTask,
        autoStatus: null,
      };
    }
    return {
      ...updatedTask,
      taskCode:
        updatedTask.taskCode !== undefined
          ? updatedTask.taskCode
          : defaultCodes.get(updatedTask.id) ?? '',
      businessFormat:
        !updatedTask.businessFormat ||
        (updatedTask.businessFormat as string) === '全部'
          ? 'ALL'
          : updatedTask.businessFormat,
      wmOwner: normalizeClosingRole(updatedTask.wmOwner),
    };
  });
  return syncParentStatuses(migrated);
}

const SINGLE_AUTO_CHILD_LABEL_MIGRATIONS: Record<string, string> = {
  'sc-6-1': '确认VA期间已打开并检查系统自动打开DCM期间',
  'sc-7-1': '库存账进销存一致性及期末库存差异检查',
  'sc-8-1': '库存账负库存、成本差异及明细账与SAP凭证一致性检查',
  'sc-11-1': '核查关联交易月末对账报表并确认三次对账无失败数据',
  'sc-18-1': '运行“明细账明细查询报表”排查未生成凭证记录并确认无差异',
  'sc-19-1': '运行“凭证明细查询报表”核查未过账凭证并确认无差异',
  'sc-20-1': '确认7项期间关闭系统强控项检查完成并关闭SBL期间',
};

function trimAutoParentChildrenToOne(tasks: ClosingTask[]): ClosingTask[] {
  const autoParentIds = new Set(
    tasks
      .filter((t) => formatTaskMode(t.operationMode) !== '手工')
      .map((t) => t.id)
  );
  const childrenByParent = new Map<string, ClosingTask[]>();
  tasks.forEach((t) => {
    if (t.parentId && autoParentIds.has(t.parentId)) {
      const list = childrenByParent.get(t.parentId) ?? [];
      list.push(t);
      childrenByParent.set(t.parentId, list);
    }
  });

  const removedIds = new Set<string>();
  childrenByParent.forEach((children) => {
    if (children.length <= 1) return;
    const sorted = [...children].sort((a, b) => a.seq - b.seq);
    sorted.slice(1).forEach((extra) => removedIds.add(extra.id));
  });

  let changed = removedIds.size > 0;
  while (changed) {
    changed = false;
    tasks.forEach((t) => {
      if (t.parentId && removedIds.has(t.parentId) && !removedIds.has(t.id)) {
        removedIds.add(t.id);
        changed = true;
      }
    });
  }

  const remaining = tasks
    .filter((t) => !removedIds.has(t.id))
    .map((t) => {
      const nextLabel = SINGLE_AUTO_CHILD_LABEL_MIGRATIONS[t.id];
      return {
        ...t,
        ...(nextLabel ? { title: nextLabel, description: nextLabel } : {}),
        dependencyIds: t.dependencyIds.filter((id) => !removedIds.has(id)),
      };
    });

  return syncParentStatuses(normalizeTaskSequences(remaining));
}

function cloneTasksAsFreshExecution(tasks: ClosingTask[]): ClosingTask[] {
  const fresh = tasks.map((task) => ({
    ...task,
    dependencyIds: [...task.dependencyIds],
    status: TaskStatus.PENDING,
    autoStatus: null,
    startedBy: null,
    startedAt: null,
    executedBy: null,
    executedByRole: null,
    executedAt: null,
    remark: '',
    subChecks: (task.subChecks ?? []).map((sc) => ({ ...sc, checked: false })),
    history: [],
    attachments: [],
  }));
  return syncParentStatuses(normalizeTaskSequences(fresh));
}

function trimActiveTasksToTwoExamples(tasks: ClosingTask[]): ClosingTask[] {
  const exampleParentIds = new Set(['T-01', 'T-02']);
  const trimmed = tasks.map((task) => {
    const keepCompleted =
      exampleParentIds.has(task.id) ||
      (task.parentId ? exampleParentIds.has(task.parentId) : false);

    if (keepCompleted) {
      return task.status === TaskStatus.COMPLETED
        ? {
            ...task,
            startedBy: task.startedBy ?? task.executedBy ?? 'Ada Dai',
            startedAt: task.startedAt ?? task.executedAt ?? '2026-12-04 09:32:10',
          }
        : {
            ...task,
            status: TaskStatus.COMPLETED,
            startedBy: task.startedBy ?? 'Ada Dai',
            startedAt: task.startedAt ?? '2026-12-04 09:32:10',
            executedBy: task.executedBy ?? 'Ada Dai',
            executedByRole: task.executedByRole ?? 'GBS-System Maintenance',
            executedAt: task.executedAt ?? '2026-12-04 09:44:52',
          };
    }

    return {
      ...task,
      status: TaskStatus.PENDING,
      autoStatus: null,
      startedBy: null,
      startedAt: null,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      history: [],
    };
  });
  return syncParentStatuses(trimmed);
}

function getBaselineMonthId(): string {
  const current = getCurrentMonthId();
  return current > '2026-12' ? current : '2026-12';
}

function ensureNovemberHistory(list: ClosingPeriodData[]): ClosingPeriodData[] {
  const hasNov = list.some((p) => p.periodId === '2026-11');
  const withNov = hasNov
    ? list
    : [
        ...list,
        ...(createInitialPeriods().filter((p) => p.periodId === '2026-11')),
      ];
  return [...withNov].sort((a, b) => b.periodId.localeCompare(a.periodId));
}

export default function App() {
  const [periods, setPeriods] = useState<ClosingPeriodData[]>(() => {
    try {
      const baselineMonthId = getBaselineMonthId();
      const rawV9 = localStorage.getItem(STORAGE_KEY);
      if (rawV9) {
        const parsed = (JSON.parse(rawV9) as ClosingPeriodData[]).filter(
          (p) => p.periodId <= baselineMonthId
        );
        if (
          Array.isArray(parsed) &&
          parsed.length > 0 &&
          parsed[0]?.tasksByFormat?.COMMUNITY_STORE &&
          parsed[0]?.dateMapping
        ) {
          return ensureNovemberHistory(
            parsed.map((period) => ({
              ...period,
              periodLabel: period.periodLabel.replace(/\s*\([^)]*\)\s*$/, ''),
              tasksByFormat: {
                COMMUNITY_STORE: migrateFormatTasks(
                  period.tasksByFormat.COMMUNITY_STORE ?? [],
                  true
                ),
                SAMS: migrateFormatTasks(period.tasksByFormat.SAMS ?? [], false),
                HYPER: migrateFormatTasks(
                  period.tasksByFormat.HYPER ?? [],
                  false
                ),
              },
            }))
          );
        }
      }

      const rawV8 = localStorage.getItem(LEGACY_STORAGE_KEY_V8);
      if (rawV8) {
        const parsed = (JSON.parse(rawV8) as ClosingPeriodData[]).filter(
          (p) => p.periodId <= baselineMonthId
        );
        if (
          Array.isArray(parsed) &&
          parsed.length > 0 &&
          parsed[0]?.tasksByFormat?.COMMUNITY_STORE &&
          parsed[0]?.dateMapping
        ) {
          return ensureNovemberHistory(
            parsed.map((period) => ({
              ...period,
              periodLabel: period.periodLabel.replace(/\s*\([^)]*\)\s*$/, ''),
              tasksByFormat: {
                COMMUNITY_STORE: migrateFormatTasks(
                  period.tasksByFormat.COMMUNITY_STORE ?? [],
                  true
                ),
                SAMS: createInitialFormatTasks(period.periodId, 'SAMS'),
                HYPER: createInitialFormatTasks(period.periodId, 'HYPER'),
              },
            }))
          );
        }
      }

      const rawV7 = localStorage.getItem(LEGACY_STORAGE_KEY_V7);
      if (rawV7) {
        const parsed = (JSON.parse(rawV7) as ClosingPeriodData[]).filter(
          (p) => p.periodId <= baselineMonthId
        );
        if (
          Array.isArray(parsed) &&
          parsed.length > 0 &&
          parsed[0]?.tasksByFormat?.COMMUNITY_STORE &&
          parsed[0]?.dateMapping
        ) {
          return ensureNovemberHistory(
            parsed.map((period) => ({
              ...period,
              periodLabel: period.periodLabel.replace(/\s*\([^)]*\)\s*$/, ''),
              tasksByFormat: {
                COMMUNITY_STORE: migrateFormatTasks(
                  period.tasksByFormat.COMMUNITY_STORE ?? [],
                  true
                ),
                SAMS: createInitialFormatTasks(period.periodId, 'SAMS'),
                HYPER: createInitialFormatTasks(period.periodId, 'HYPER'),
              },
            }))
          );
        }
      }

      const rawV6 = localStorage.getItem(LEGACY_STORAGE_KEY_V6);
      if (rawV6) {
        const parsed = (JSON.parse(rawV6) as ClosingPeriodData[]).filter(
          (p) => p.periodId <= baselineMonthId
        );
        if (
          Array.isArray(parsed) &&
          parsed.length > 0 &&
          parsed[0]?.tasksByFormat?.COMMUNITY_STORE &&
          parsed[0]?.dateMapping
        ) {
          return ensureNovemberHistory(
            parsed.map((period) => ({
              ...period,
              periodLabel: period.periodLabel.replace(/\s*\([^)]*\)\s*$/, ''),
              tasksByFormat: {
                COMMUNITY_STORE: trimAutoParentChildrenToOne(
                  migrateFormatTasks(
                    period.tasksByFormat.COMMUNITY_STORE ?? [],
                    true
                  )
                ),
                SAMS: createInitialFormatTasks(period.periodId, 'SAMS'),
                HYPER: createInitialFormatTasks(period.periodId, 'HYPER'),
              },
            }))
          );
        }
      }

      const rawV5 = localStorage.getItem(LEGACY_STORAGE_KEY_V5);
      if (rawV5) {
        const parsed = (JSON.parse(rawV5) as ClosingPeriodData[]).filter(
          (p) => p.periodId <= baselineMonthId
        );
        if (
          Array.isArray(parsed) &&
          parsed.length > 0 &&
          parsed[0]?.tasksByFormat?.COMMUNITY_STORE &&
          parsed[0]?.dateMapping
        ) {
          return ensureNovemberHistory(
            parsed.map((period) => {
              const community = trimAutoParentChildrenToOne(
                migrateFormatTasks(
                  period.tasksByFormat.COMMUNITY_STORE ?? [],
                  true
                )
              );
              return {
                ...period,
                periodLabel: period.periodLabel.replace(/\s*\([^)]*\)\s*$/, ''),
                tasksByFormat: {
                  COMMUNITY_STORE: period.isArchived
                    ? community
                    : trimActiveTasksToTwoExamples(community),
                  SAMS: createInitialFormatTasks(period.periodId, 'SAMS'),
                  HYPER: createInitialFormatTasks(period.periodId, 'HYPER'),
                },
              };
            })
          );
        }
      }
    } catch {
      // Fallback to initial seed data
    }
    return createInitialPeriods();
  });

  const [configTemplates, setConfigTemplates] = useState<
    Record<BusinessFormatId, ClosingTask[]>
  >(() => {
    try {
      const rawTemplates = localStorage.getItem(TEMPLATE_STORAGE_KEY);
      if (rawTemplates) {
        const parsed = JSON.parse(rawTemplates) as Record<
          BusinessFormatId,
          ClosingTask[]
        >;
        if (parsed?.COMMUNITY_STORE && parsed?.SAMS && parsed?.HYPER) {
          return {
            COMMUNITY_STORE: cloneTasksAsFreshExecution(
              migrateFormatTasks(parsed.COMMUNITY_STORE, true)
            ),
            SAMS: cloneTasksAsFreshExecution(
              migrateFormatTasks(parsed.SAMS, false)
            ),
            HYPER: cloneTasksAsFreshExecution(
              migrateFormatTasks(parsed.HYPER, false)
            ),
          };
        }
      }

      const rawLegacyV1 = localStorage.getItem(LEGACY_TEMPLATE_STORAGE_KEY_V1);
      if (rawLegacyV1) {
        const parsed = JSON.parse(rawLegacyV1) as Record<
          BusinessFormatId,
          ClosingTask[]
        >;
        if (parsed?.COMMUNITY_STORE) {
          return {
            COMMUNITY_STORE: cloneTasksAsFreshExecution(
              migrateFormatTasks(parsed.COMMUNITY_STORE, true)
            ),
            SAMS: cloneTasksAsFreshExecution(
              createInitialFormatTasks('2026-12', 'SAMS')
            ),
            HYPER: cloneTasksAsFreshExecution(
              createInitialFormatTasks('2026-12', 'HYPER')
            ),
          };
        }
      }
    } catch {
      // Fallback to seeding from active period
    }
    const seedPeriod =
      periods.find((p) => p.periodId === '2026-12') ?? periods[0];
    return {
      COMMUNITY_STORE: cloneTasksAsFreshExecution(
        seedPeriod?.tasksByFormat?.COMMUNITY_STORE ??
          createInitialFormatTasks('2026-12', 'COMMUNITY_STORE')
      ),
      SAMS: cloneTasksAsFreshExecution(
        createInitialFormatTasks('2026-12', 'SAMS')
      ),
      HYPER: cloneTasksAsFreshExecution(
        createInitialFormatTasks('2026-12', 'HYPER')
      ),
    };
  });

  const [activePeriodId, setActivePeriodId] = useState<string>(() => {
    const sortedWithTasks = [...periods]
      .filter((p) => {
        const fmt = p.selectedFormat ?? getTemplateFormatForPeriod(p.periodId);
        return (p.tasksByFormat[fmt]?.length ?? 0) > 0;
      })
      .sort((a, b) => b.periodId.localeCompare(a.periodId));
    return (
      sortedWithTasks[0]?.periodId ??
      periods[0]?.periodId ??
      getBaselineMonthId()
    );
  });
  const [configFormat, setConfigFormat] =
    useState<BusinessFormatId>('COMMUNITY_STORE');
  const [currentOperator, setCurrentOperator] = useState<Operator>(OPERATORS[0]);
  const [environmentName, setEnvironmentName] = useState<string>('BR-Tech-生产运维');

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [compactMode, setCompactMode] = useState(false);

  const [openTabIds, setOpenTabIds] = useState<WorkspaceTabId[]>([
    'tracker',
    'config',
  ]);
  const [activeTab, setActiveTab] = useState<WorkspaceTabId>('tracker');
  const [selectedModuleFilter, setSelectedModuleFilter] = useState<
    FipModule | 'ALL'
  >('ALL');
  const [drawerTaskId, setDrawerTaskId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [runningAutoTaskIds, setRunningAutoTaskIds] = useState<
    Record<string, boolean>
  >({});

  useEffect(() => {
    try {
      const baselineMonthId = getBaselineMonthId();
      const persistablePeriods = periods.filter(
        (p) => p.periodId <= baselineMonthId
      );
      localStorage.setItem(STORAGE_KEY, JSON.stringify(persistablePeriods));
    } catch {
      // Ignore storage quota errors
    }
  }, [periods]);

  useEffect(() => {
    try {
      localStorage.setItem(
        TEMPLATE_STORAGE_KEY,
        JSON.stringify(configTemplates)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [configTemplates]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2800);
  };

  const activePeriod = useMemo<ClosingPeriodData>(() => {
    const existing = periods.find((p) => p.periodId === activePeriodId);
    if (existing) return existing;
    return {
      periodId: activePeriodId,
      periodLabel: formatPeriodLabel(activePeriodId),
      isArchived: false,
      dateMapping: getDefaultDateMappingForPeriod(activePeriodId),
      tasksByFormat: {
        COMMUNITY_STORE: [],
        SAMS: [],
        HYPER: [],
      },
    };
  }, [periods, activePeriodId]);

  const trackerFormat = useMemo<BusinessFormatId>(
    () =>
      activePeriod.selectedFormat ??
      getTemplateFormatForPeriod(activePeriod.periodId),
    [activePeriod.selectedFormat, activePeriod.periodId]
  );

  const activeFormatTasks = useMemo(() => {
    return activePeriod.tasksByFormat[trackerFormat] ?? [];
  }, [activePeriod, trackerFormat]);

  const drawerTask = useMemo(() => {
    if (!drawerTaskId) return null;
    return activeFormatTasks.find((t) => t.id === drawerTaskId) ?? null;
  }, [activeFormatTasks, drawerTaskId]);

  const openTabs = useMemo(
    () => openTabIds.map((id) => ALL_TAB_DEFS[id]),
    [openTabIds]
  );

  const handleSelectTab = (tab: WorkspaceTabId) => {
    if (!openTabIds.includes(tab)) {
      setOpenTabIds((prev) => [...prev, tab]);
    }
    setActiveTab(tab);
  };

  const handleCloseTab = (tab: WorkspaceTabId) => {
    if (openTabIds.length <= 1) return;
    const nextTabs = openTabIds.filter((id) => id !== tab);
    setOpenTabIds(nextTabs);
    if (activeTab === tab) {
      setActiveTab(nextTabs[0]);
    }
  };

  const handleSelectConfigFormat = (fmt: BusinessFormatId) => {
    setConfigFormat(fmt);
  };

  const updateFormatTasksInActivePeriod = (
    updater: (tasks: ClosingTask[]) => ClosingTask[]
  ) => {
    setPeriods((prev) =>
      prev.map((p) => {
        if (p.periodId !== activePeriod.periodId) return p;
        const currentList = p.tasksByFormat[trackerFormat] ?? [];
        return {
          ...p,
          tasksByFormat: {
            ...p.tasksByFormat,
            [trackerFormat]: syncParentStatuses(updater(currentList)),
          },
        };
      })
    );
  };

  const updateTaskInActivePeriod = (
    taskId: string,
    updater: (task: ClosingTask) => ClosingTask
  ) => {
    updateFormatTasksInActivePeriod((list) =>
      list.map((t) => (t.id === taskId ? updater(t) : t))
    );
  };

  const buildHistoryEntry = (
    action: ExecutionHistoryEntry['action'],
    operatorName: string,
    operatorRole: string,
    timestamp: string,
    note?: string
  ): ExecutionHistoryEntry => ({
    id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    action,
    operatorName,
    operatorRole,
    timestamp,
    note,
  });

  const handleStartTask = (taskId: string, operator: Operator) => {
    if (activePeriod.isArchived) return;
    if (runningAutoTaskIds[taskId]) return;
    if (activeFormatTasks.some((t) => t.parentId === taskId)) return;
    const targetTask = activeFormatTasks.find((t) => t.id === taskId);
    if (!targetTask) return;

    const ts = formatNowTimestamp();

    if (formatTaskMode(targetTask.operationMode) !== '手工') {
      const targetPeriodId = activePeriod.periodId;
      const targetFormat = trackerFormat;

      setRunningAutoTaskIds((prev) => ({ ...prev, [taskId]: true }));
      updateTaskInActivePeriod(taskId, (t) => ({
        ...t,
        status: TaskStatus.IN_PROGRESS,
        autoStatus: null,
        startedBy: operator.name,
        startedAt: ts,
        history: [
          ...(t.history ?? []),
          buildHistoryEntry(
            'STARTED',
            operator.name,
            operator.role,
            ts,
            t.autoStatus === '异常'
              ? '核对异常后重新触发系统脚本检查'
              : '触发系统脚本自动检查'
          ),
        ],
      }));
      showToast(`正在运行脚本检查：${targetTask.title}...`);

      window.setTimeout(() => {
        const doneTs = formatNowTimestamp();
        setPeriods((prev) =>
          prev.map((p) => {
            if (p.periodId !== targetPeriodId) return p;
            const list = p.tasksByFormat[targetFormat] ?? [];
            return {
              ...p,
              tasksByFormat: {
                ...p.tasksByFormat,
                [targetFormat]: syncParentStatuses(
                  list.map((t) =>
                    t.id === taskId
                      ? {
                          ...t,
                          autoStatus: '正常',
                          history: [
                            ...(t.history ?? []),
                            buildHistoryEntry(
                              'UPDATED_NOTE',
                              'FIP 自动检查引擎',
                              '系统脚本',
                              doneTs,
                              '脚本检查完成，反馈状态：正常'
                            ),
                          ],
                        }
                      : t
                  )
                ),
              },
            };
          })
        );
        setRunningAutoTaskIds((prev) => {
          const next = { ...prev };
          delete next[taskId];
          return next;
        });
        showToast(`脚本检查完成：${targetTask.title}（正常），可点击“完成”`);
      }, 650);
      return;
    }

    updateTaskInActivePeriod(taskId, (t) => ({
      ...t,
      status: TaskStatus.IN_PROGRESS,
      startedBy: operator.name,
      startedAt: ts,
      history: [
        ...(t.history ?? []),
        buildHistoryEntry(
          'STARTED',
          operator.name,
          operator.role,
          ts,
          '开始手工执行任务'
        ),
      ],
    }));
    showToast(`已登记 ${operator.name} 开始处理任务 (${ts})`);
  };

  const handleCompleteTask = (taskId: string, operator: Operator) => {
    if (activePeriod.isArchived) return;
    if (activeFormatTasks.some((t) => t.parentId === taskId)) return;
    const targetTask = activeFormatTasks.find((t) => t.id === taskId);
    if (!targetTask) return;

    if (formatTaskMode(targetTask.operationMode) === '自动') {
      if (runningAutoTaskIds[taskId]) {
        showToast('脚本正在运行检查中，请稍候');
        return;
      }
      if (
        targetTask.status !== TaskStatus.IN_PROGRESS ||
        targetTask.autoStatus !== '正常'
      ) {
        showToast(
          targetTask.autoStatus === '异常'
            ? '当前状态为异常，请核对后点击“开始”再次运行脚本检查'
            : '请先点击“开始”运行脚本检查并确认正常后再点击完成'
        );
        return;
      }
    }

    const ts = formatNowTimestamp();
    updateFormatTasksInActivePeriod((list) =>
      list.map((t) => {
        if (t.id === taskId || t.parentId === taskId) {
          const isAuto = formatTaskMode(t.operationMode) !== '手工';
          return {
            ...t,
            status: TaskStatus.COMPLETED,
            autoStatus: isAuto ? '正常' : null,
            startedBy: t.startedBy ?? operator.name,
            startedAt: t.startedAt ?? ts,
            executedBy: operator.name,
            executedByRole: operator.role,
            executedAt: ts,
            history: [
              ...(t.history ?? []),
              buildHistoryEntry(
                'COMPLETED',
                operator.name,
                operator.role,
                ts,
                isAuto ? '系统检查正常，确认完成闭环' : '完成任务并登记闭环'
              ),
            ],
          };
        }
        return t;
      })
    );
    showToast(`已登记 ${operator.name} 完成任务 (${ts})`);
  };

  const handleUpdateAutoStatus = (
    taskId: string,
    autoStatus: AutoTaskHealthStatus
  ) => {
    if (activePeriod.isArchived) return;
    const ts = formatNowTimestamp();
    updateTaskInActivePeriod(taskId, (t) => ({
      ...t,
      autoStatus,
      history: [
        ...(t.history ?? []),
        buildHistoryEntry(
          'UPDATED_NOTE',
          currentOperator.name,
          currentOperator.role,
          ts,
          autoStatus === '异常'
            ? '自动检查状态反馈为：异常（需核对后重新运行）'
            : '自动检查状态更新为：正常'
        ),
      ],
    }));
    showToast(
      autoStatus === '异常'
        ? '状态已反馈为异常，请人工核对后点击“开始”再次运行检查'
        : '状态已更新为正常，可点击“完成”确认闭环'
    );
  };

  const handleUploadAttachments = (
    taskId: string,
    attachments: TaskAttachment[]
  ) => {
    if (activePeriod.isArchived || attachments.length === 0) return;
    const ts = formatNowTimestamp();
    updateTaskInActivePeriod(taskId, (t) => ({
      ...t,
      attachments: [...(t.attachments ?? []), ...attachments],
      history: [
        ...(t.history ?? []),
        buildHistoryEntry(
          'UPDATED_NOTE',
          currentOperator.name,
          currentOperator.role,
          ts,
          `上传佐证附件：${attachments.map((a) => a.name).join('、')}`
        ),
      ],
    }));
    showToast(`已上传 ${attachments.length} 个附件`);
  };

  const handleDeleteAttachment = (taskId: string, attachmentId: string) => {
    if (activePeriod.isArchived) return;
    const ts = formatNowTimestamp();
    updateTaskInActivePeriod(taskId, (t) => {
      const removed = (t.attachments ?? []).find((a) => a.id === attachmentId);
      return {
        ...t,
        attachments: (t.attachments ?? []).filter((a) => a.id !== attachmentId),
        history: [
          ...(t.history ?? []),
          buildHistoryEntry(
            'UPDATED_NOTE',
            currentOperator.name,
            currentOperator.role,
            ts,
            `移除附件：${removed?.name ?? attachmentId}`
          ),
        ],
      };
    });
    showToast('已移除附件');
  };

  const updateTemplateTasksInActiveFormat = (
    updater: (tasks: ClosingTask[]) => ClosingTask[]
  ) => {
    setConfigTemplates((prev) => ({
      ...prev,
      [configFormat]: cloneTasksAsFreshExecution(
        updater(prev[configFormat] ?? [])
      ),
    }));
  };

  const handleUpdateTaskConfig = (
    taskId: string,
    patch: Partial<ClosingTask>
  ) => {
    updateTemplateTasksInActiveFormat((list) => {
      const updated = list.map((t) => {
        if (t.id !== taskId) return t;
        const nextTask: ClosingTask = { ...t, ...patch };
        if (patch.parentId !== undefined && patch.parentId !== t.parentId) {
          if (patch.parentId) {
            const siblingCount = list.filter(
              (x) => x.parentId === patch.parentId && x.id !== taskId
            ).length;
            nextTask.seq = siblingCount + 1;
          } else {
            const parentCount = list.filter(
              (x) => !x.parentId && x.id !== taskId
            ).length;
            nextTask.seq = parentCount + 1;
          }
        }
        return nextTask;
      });
      return normalizeTaskSequences(updated);
    });
    showToast('已保存至月结事项配置模版（可在执行工作台点击“同步配置模版”应用）');
  };

  const handleAddTask = (newTask: ClosingTask) => {
    updateTemplateTasksInActiveFormat((list) => {
      if (newTask.parentId) {
        const siblingCount = list.filter(
          (t) => t.parentId === newTask.parentId
        ).length;
        return normalizeTaskSequences([
          ...list,
          { ...newTask, seq: siblingCount + 1 },
        ]);
      }
      const parentCount = list.filter((t) => !t.parentId).length;
      return normalizeTaskSequences([
        ...list,
        { ...newTask, parentId: null, seq: parentCount + 1 },
      ]);
    });
    showToast(`已新增${newTask.parentId ? '子级' : ''}月结事项「${newTask.title}」至配置模版`);
  };

  const handleDeleteTask = (taskId: string) => {
    updateTemplateTasksInActiveFormat((list) => {
      const removedIds = new Set<string>([taskId]);
      list.forEach((t) => {
        if (t.parentId === taskId) {
          removedIds.add(t.id);
        }
      });

      const remaining = list
        .filter((t) => !removedIds.has(t.id))
        .map((t) => ({
          ...t,
          dependencyIds: t.dependencyIds.filter((id) => !removedIds.has(id)),
        }));

      return normalizeTaskSequences(remaining);
    });

    if (drawerTaskId === taskId) {
      setDrawerTaskId(null);
    }
    showToast('已从月结事项配置模版中删除该事项');
  };

  const handleBatchAssignOwner = (taskIds: string[], wmOwner: string) => {
    if (taskIds.length === 0) return;
    updateTemplateTasksInActiveFormat((list) =>
      list.map((t) => (taskIds.includes(t.id) ? { ...t, wmOwner } : t))
    );
    showToast(`已为配置模版中 ${taskIds.length} 项月结事项批量指派负责角色：${wmOwner}`);
  };

  const handleSyncConfigTemplate = () => {
    if (activePeriod.isArchived) return;
    const syncedTasks = cloneTasksAsFreshExecution(
      configTemplates[trackerFormat] ?? []
    );
    const formatLabel =
      BUSINESS_FORMATS.find((f) => f.id === trackerFormat)?.label ??
      trackerFormat;
    setPeriods((prev) =>
      prev.map((p) =>
        p.periodId === activePeriod.periodId
          ? {
              ...p,
              tasksByFormat: {
                ...p.tasksByFormat,
                [trackerFormat]: syncedTasks,
              },
            }
          : p
      )
    );
    setRunningAutoTaskIds({});
    setDrawerTaskId(null);
    showToast(
      `已同步「${formatLabel}」模版至 ${activePeriod.periodLabel}，工作台操作记录已刷新`
    );
  };

  const handleCreatePeriod = (
    periodId: string,
    dateMapping: ClosingDateMapping,
    templateFormat: BusinessFormatId
  ) => {
    const match = /^(\d{4})-(\d{2})$/.exec(periodId);
    if (!match) return;
    if (periods.some((p) => p.periodId === periodId)) {
      showToast(`月结期间 ${periodId} 已存在，请直接在期间下拉框中切换`);
      return;
    }

    const formatLabel =
      BUSINESS_FORMATS.find((f) => f.id === templateFormat)?.label ??
      templateFormat;
    const importedTasks = cloneTasksAsFreshExecution(
      configTemplates[templateFormat] ?? []
    );
    const periodLabel = formatPeriodLabel(periodId);
    const newPeriod: ClosingPeriodData = {
      periodId,
      periodLabel,
      isArchived: false,
      selectedFormat: templateFormat,
      dateMapping: { ...dateMapping },
      tasksByFormat: {
        COMMUNITY_STORE:
          templateFormat === 'COMMUNITY_STORE' ? importedTasks : [],
        SAMS: templateFormat === 'SAMS' ? importedTasks : [],
        HYPER: templateFormat === 'HYPER' ? importedTasks : [],
      },
    };

    setPeriods((prev) =>
      [newPeriod, ...prev].sort((a, b) => b.periodId.localeCompare(a.periodId))
    );
    setActivePeriodId(periodId);
    setRunningAutoTaskIds({});
    setDrawerTaskId(null);
    showToast(
      `已按「${formatLabel}」配置模版导入「${periodLabel}」事项清单（共 ${importedTasks.length} 项）`
    );
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-[#F2F4F7] text-[#1E293B]">
      {/* Left Navigation Sidebar */}
      <Sidebar
        collapsed={sidebarCollapsed}
        activeTab={activeTab}
        selectedModuleFilter={selectedModuleFilter}
        onSelectTab={handleSelectTab}
        onSelectModuleFilter={(mod) => setSelectedModuleFilter(mod)}
      />

      {/* Right Main Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <TopBar
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          openTabs={openTabs}
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          onCloseTab={handleCloseTab}
          onRefresh={() => showToast('已刷新当前月结期间最新执行状态')}
          compactMode={compactMode}
          onToggleCompactMode={() => setCompactMode((m) => !m)}
          operators={OPERATORS}
          currentOperator={currentOperator}
          onSelectOperator={(op) => {
            setCurrentOperator(op);
            showToast(`已切换当前执行账号为：${op.name}`);
          }}
          environmentName={environmentName}
          onSelectEnvironment={setEnvironmentName}
        />

        {/* Workspace Scrollable Viewport */}
        <main className="flex-1 overflow-y-auto p-4">
          {activeTab === 'tracker' && (
            <ClosingTrackerView
              period={activePeriod}
              periods={periods}
              onSelectPeriod={(id) => {
                setActivePeriodId(id);
                setDrawerTaskId(null);
              }}
              activeFormat={trackerFormat}
              selectedModuleFilter={selectedModuleFilter}
              compactMode={compactMode}
              onSelectModuleFilter={setSelectedModuleFilter}
              onOpenTask={(id) => setDrawerTaskId(id)}
              onQuickStart={(id) => handleStartTask(id, currentOperator)}
              onQuickComplete={(id) => handleCompleteTask(id, currentOperator)}
              onUpdateAutoStatus={handleUpdateAutoStatus}
              runningAutoTaskIds={runningAutoTaskIds}
              templateCountsByFormat={{
                COMMUNITY_STORE: (configTemplates.COMMUNITY_STORE ?? []).length,
                SAMS: (configTemplates.SAMS ?? []).length,
                HYPER: (configTemplates.HYPER ?? []).length,
              }}
              onSyncConfigTemplate={handleSyncConfigTemplate}
              onCreatePeriod={handleCreatePeriod}
            />
          )}

          {activeTab === 'config' && (
            <TaskConfigView
              tasks={configTemplates[configFormat] ?? []}
              activeFormat={configFormat}
              onSelectFormat={handleSelectConfigFormat}
              compactMode={compactMode}
              onUpdateTaskConfig={handleUpdateTaskConfig}
              onAddTask={handleAddTask}
              onDeleteTask={handleDeleteTask}
              onBatchAssignOwner={handleBatchAssignOwner}
            />
          )}
        </main>
      </div>

      {/* Task Detail Drawer */}
      <TaskDetailDrawer
        task={drawerTask}
        allTasks={activeFormatTasks}
        periodId={activePeriod.periodId}
        periodLabel={activePeriod.periodLabel}
        allPeriods={periods}
        dateMapping={activePeriod.dateMapping}
        currentOperator={currentOperator}
        isArchived={activePeriod.isArchived}
        isRunningAuto={drawerTask ? Boolean(runningAutoTaskIds[drawerTask.id]) : false}
        onClose={() => setDrawerTaskId(null)}
        onSelectTask={(id) => setDrawerTaskId(id)}
        onStartTask={(id) => handleStartTask(id, currentOperator)}
        onCompleteTask={(id) => handleCompleteTask(id, currentOperator)}
        onUpdateAutoStatus={handleUpdateAutoStatus}
        onUploadAttachments={handleUploadAttachments}
        onDeleteAttachment={handleDeleteAttachment}
      />

      {/* Non-blocking Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 bg-[#041B30] text-white px-4 py-2.5 rounded-[4px] shadow-lg border border-[#24415A] text-[12px] font-medium"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
