import { useMemo, useState } from 'react';
import { AlertCircle } from 'lucide-react';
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
  getSemiAutoReportResult,
  getSemiAutoReportUrl,
  OPERATORS,
} from './data/closingTasks';
import { Sidebar, WorkspaceTabId } from './components/Sidebar';
import { TabDefinition, TopBar } from './components/TopBar';
import { ClosingTrackerView } from './components/ClosingTrackerView';
import { TaskConfigView } from './components/TaskConfigView';
import { TaskDetailDrawer } from './components/TaskDetailDrawer';
import { ReportResultModal } from './components/ReportResultModal';
import {
  AutoExecuteModal,
  AutoExecuteParams,
} from './components/AutoExecuteModal';
import {
  formatPeriodLabel,
  getCurrentMonthId,
  getDefaultDateMappingForPeriod,
  getTemplateFormatForPeriod,
} from './utils/dateMapping';
import { buildTaskCodeMap, formatTaskMode } from './utils/taskCodes';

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

    const parentMode = formatTaskMode(parent.operationMode);
    let nextAutoStatus: AutoTaskHealthStatus | null = null;
    let nextReportResult: string | null = null;
    let nextReportUrl: string | null = null;
    if (parentMode === '自动') {
      if (children.some((c) => c.autoStatus === '异常')) {
        nextAutoStatus = '异常';
      } else if (
        allCompleted ||
        children.every((c) => c.autoStatus === '正常')
      ) {
        nextAutoStatus = '正常';
      }
    } else if (parentMode === '半自动') {
      nextReportResult =
        children.find((c) => Boolean(c.reportResult))?.reportResult ?? null;
      nextReportUrl =
        children.find((c) => Boolean(c.reportUrl))?.reportUrl ?? null;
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
        autoStatus: parentMode === '自动' ? '正常' : null,
        reportResult:
          parentMode === '半自动'
            ? nextReportResult ?? parent.reportResult ?? null
            : null,
        reportUrl:
          parentMode === '半自动'
            ? nextReportUrl ?? parent.reportUrl ?? null
            : null,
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
        reportResult: parentMode === '半自动' ? nextReportResult : null,
        reportUrl: parentMode === '半自动' ? nextReportUrl : null,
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
        reportResult: null,
        reportUrl: null,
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

function cloneTasksAsFreshExecution(tasks: ClosingTask[]): ClosingTask[] {
  const fresh = tasks.map((task) => ({
    ...task,
    dependencyIds: [...task.dependencyIds],
    status: TaskStatus.PENDING,
    autoStatus: null,
    reportResult: null,
    reportUrl: null,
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

function getBaselineMonthId(): string {
  const current = getCurrentMonthId();
  return current > '2026-12' ? current : '2026-12';
}

export default function App() {
  const [periods, setPeriods] = useState<ClosingPeriodData[]>(() =>
    createInitialPeriods()
  );

  const [publishedTemplates, setPublishedTemplates] = useState<
    Record<BusinessFormatId, ClosingTask[]>
  >(() => {
    const seedPeriod =
      periods.find((p) => p.periodId === '2026-12') ?? periods[0];
    const communitySeed = cloneTasksAsFreshExecution(
      seedPeriod?.tasksByFormat?.COMMUNITY_STORE ??
        createInitialFormatTasks('2026-12', 'COMMUNITY_STORE')
    );
    return {
      COMMUNITY_STORE: communitySeed,
      SAMS: cloneTasksAsFreshExecution(
        createInitialFormatTasks('2026-12', 'SAMS')
      ),
      HYPER: cloneTasksAsFreshExecution(communitySeed),
    };
  });

  const [draftTemplates, setDraftTemplates] = useState<
    Record<BusinessFormatId, ClosingTask[]>
  >(() => ({
    COMMUNITY_STORE: cloneTasksAsFreshExecution(
      publishedTemplates.COMMUNITY_STORE
    ),
    SAMS: cloneTasksAsFreshExecution(publishedTemplates.SAMS),
    HYPER: cloneTasksAsFreshExecution(publishedTemplates.HYPER),
  }));

  const [unpublishedFormats, setUnpublishedFormats] = useState<
    Record<BusinessFormatId, boolean>
  >({
    COMMUNITY_STORE: false,
    SAMS: false,
    HYPER: false,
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
  const [reportModalTaskId, setReportModalTaskId] = useState<string | null>(null);
  const [autoExecuteModalTaskId, setAutoExecuteModalTaskId] = useState<
    string | null
  >(null);
  const [toastState, setToastState] = useState<{
    message: string;
    variant: 'info' | 'error';
  } | null>(null);
  const [runningAutoTaskIds, setRunningAutoTaskIds] = useState<
    Record<string, boolean>
  >({});

  const showToast = (msg: string, variant: 'info' | 'error' = 'info') => {
    setToastState({ message: msg, variant });
    window.setTimeout(() => {
      setToastState((prev) =>
        prev?.message === msg && prev?.variant === variant ? null : prev
      );
    }, 3200);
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

  const reportModalTask = useMemo(() => {
    if (!reportModalTaskId) return null;
    return activeFormatTasks.find((t) => t.id === reportModalTaskId) ?? null;
  }, [activeFormatTasks, reportModalTaskId]);

  const autoExecuteModalTask = useMemo(() => {
    if (!autoExecuteModalTaskId) return null;
    return (
      activeFormatTasks.find((t) => t.id === autoExecuteModalTaskId) ?? null
    );
  }, [activeFormatTasks, autoExecuteModalTaskId]);

  const activeTaskCodeMap = useMemo(
    () => buildTaskCodeMap(activeFormatTasks),
    [activeFormatTasks]
  );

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

  const getIncompletePredecessors = (
    task: ClosingTask,
    tasks: ClosingTask[]
  ): ClosingTask[] => {
    const map = new Map<string, ClosingTask>();
    tasks.forEach((item) => map.set(item.id, item));

    const depIds = new Set<string>(task.dependencyIds);
    if (task.parentId) {
      const parent = map.get(task.parentId);
      if (parent) {
        parent.dependencyIds.forEach((id) => depIds.add(id));
      }
    }
    depIds.delete(task.id);

    return Array.from(depIds)
      .map((id) => map.get(id))
      .filter((dep): dep is ClosingTask => Boolean(dep))
      .filter((dep) => dep.status !== TaskStatus.COMPLETED);
  };

  const formatIncompletePredecessorError = (
    incompleteDeps: ClosingTask[],
    tasks: ClosingTask[]
  ): string => {
    const codeMap = buildTaskCodeMap(tasks);
    const labels = incompleteDeps.map((dep) => {
      const code = codeMap.get(dep.id);
      return code ? `${code} ${dep.title}` : dep.title;
    });
    return `前置任务「${labels.join('、')}」尚未完成，当前事项无法执行`;
  };

  const handleRefreshActiveTable = () => {
    const ts = formatNowTimestamp();
    const currentTasks = activePeriod.tasksByFormat[trackerFormat] ?? [];
    const parentIds = new Set(
      currentTasks.map((t) => t.parentId).filter((id): id is string => Boolean(id))
    );
    let fetchedCount = 0;

    setPeriods((prev) =>
      prev.map((p) => {
        if (p.periodId !== activePeriod.periodId) return p;
        const currentList = p.tasksByFormat[trackerFormat] ?? [];
        const updatedList = currentList.map((t) => {
          const isLeaf = !parentIds.has(t.id);
          const isSemiAuto = formatTaskMode(t.operationMode) === '半自动';
          if (
            isLeaf &&
            isSemiAuto &&
            t.status === TaskStatus.IN_PROGRESS &&
            !t.reportUrl
          ) {
            fetchedCount += 1;
            const url = getSemiAutoReportUrl(t, activePeriod.periodId);
            const resultVal = t.reportResult ?? getSemiAutoReportResult(t);
            return {
              ...t,
              reportUrl: url,
              reportResult: resultVal,
              history: [
                ...(t.history ?? []),
                buildHistoryEntry(
                  'UPDATED_NOTE',
                  'FIP 报表接口',
                  '系统报表',
                  ts,
                  `报表运行完成，刷新获取到报表URL：${url}`
                ),
              ],
            };
          }
          return t;
        });

        return {
          ...p,
          tasksByFormat: {
            ...p.tasksByFormat,
            [trackerFormat]: syncParentStatuses(updatedList),
          },
        };
      })
    );

    if (fetchedCount > 0) {
      showToast(
        `已刷新列表，获取到 ${fetchedCount} 项半自动事项的报表URL，可点击查看报表结果`
      );
    } else {
      showToast('已刷新当前列表中最新状态');
    }
  };

  const handleStartTask = (taskId: string, operator: Operator) => {
    if (activePeriod.isArchived) return;
    if (runningAutoTaskIds[taskId]) return;
    if (activeFormatTasks.some((t) => t.parentId === taskId)) return;
    const targetTask = activeFormatTasks.find((t) => t.id === taskId);
    if (!targetTask) return;

    const incompleteDeps = getIncompletePredecessors(
      targetTask,
      activeFormatTasks
    );
    if (incompleteDeps.length > 0) {
      showToast(
        formatIncompletePredecessorError(incompleteDeps, activeFormatTasks),
        'error'
      );
      return;
    }

    const ts = formatNowTimestamp();
    const taskMode = formatTaskMode(targetTask.operationMode);

    if (taskMode === '自动') {
      if (targetTask.status !== TaskStatus.PENDING) {
        showToast(
          `该自动事项已记录开始 (${targetTask.startedAt ?? ''})，请点击「执行」触发后台脚本`
        );
        return;
      }
      updateTaskInActivePeriod(taskId, (t) => ({
        ...t,
        status: TaskStatus.IN_PROGRESS,
        startedBy: t.startedBy ?? operator.name,
        startedAt: t.startedAt ?? ts,
        history: [
          ...(t.history ?? []),
          buildHistoryEntry(
            'STARTED',
            operator.name,
            operator.role,
            ts,
            '已记录任务开始，待点击“执行”触发后台脚本'
          ),
        ],
      }));
      showToast(`已记录任务开始 (${ts})，请点击「执行」触发后台脚本`);
      return;
    }

    if (taskMode === '半自动') {
      if (targetTask.status !== TaskStatus.PENDING || Boolean(targetTask.startedAt)) {
        showToast('该半自动事项的「开始」按钮仅可触发一次', 'error');
        return;
      }

      const scriptHint = targetTask.executorScript
        ? `（${targetTask.executorScript}）`
        : '';
      const ownerLabel = targetTask.wmOwner || '报表负责人';
      updateTaskInActivePeriod(taskId, (t) => ({
        ...t,
        status: TaskStatus.IN_PROGRESS,
        autoStatus: null,
        reportResult: null,
        reportUrl: null,
        startedBy: operator.name,
        startedAt: ts,
        history: [
          ...(t.history ?? []),
          buildHistoryEntry(
            'STARTED',
            operator.name,
            operator.role,
            ts,
            `已通知${ownerLabel}运行报表并开启系统接口${scriptHint}，待运行完成后通过刷新获取报表URL`
          ),
        ],
      }));
      showToast(
        `已通知「${ownerLabel}」运行报表并开启接口，待报表运行完成后请点击「刷新」获取报表URL`
      );
      return;
    }

    if (targetTask.status !== TaskStatus.PENDING) {
      showToast('该手工事项已开始处理，完成后请点击「完成」');
      return;
    }

    updateTaskInActivePeriod(taskId, (t) => ({
      ...t,
      status: TaskStatus.IN_PROGRESS,
      autoStatus: null,
      reportResult: null,
      reportUrl: null,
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

  const handleRequestExecuteAutoTask = (taskId: string) => {
    if (activePeriod.isArchived) return;
    if (runningAutoTaskIds[taskId]) return;
    if (activeFormatTasks.some((t) => t.parentId === taskId)) return;
    const targetTask = activeFormatTasks.find((t) => t.id === taskId);
    if (!targetTask) return;
    if (formatTaskMode(targetTask.operationMode) !== '自动') return;

    const incompleteDeps = getIncompletePredecessors(
      targetTask,
      activeFormatTasks
    );
    if (incompleteDeps.length > 0) {
      showToast(
        formatIncompletePredecessorError(incompleteDeps, activeFormatTasks),
        'error'
      );
      return;
    }

    if (targetTask.status !== TaskStatus.IN_PROGRESS) {
      showToast('请先点击「开始」记录任务开始，再点击「执行」输入参数运行脚本', 'error');
      return;
    }

    setAutoExecuteModalTaskId(taskId);
  };

  const handleConfirmExecuteAutoTask = (
    taskId: string,
    params: AutoExecuteParams,
    operator: Operator
  ) => {
    if (activePeriod.isArchived) return;
    if (runningAutoTaskIds[taskId]) return;
    const targetTask = activeFormatTasks.find((t) => t.id === taskId);
    if (!targetTask) return;

    setAutoExecuteModalTaskId(null);

    const ts = formatNowTimestamp();
    const targetPeriodId = activePeriod.periodId;
    const targetFormat = trackerFormat;
    const scriptHint = targetTask.executorScript
      ? `（${targetTask.executorScript}）`
      : '';
    const paramSummary = `期间=${params.periodId}，范围=${params.scope}${
      params.customParam ? `，参数=${params.customParam}` : ''
    }`;

    setRunningAutoTaskIds((prev) => ({ ...prev, [taskId]: true }));
    updateTaskInActivePeriod(taskId, (t) => ({
      ...t,
      status: TaskStatus.IN_PROGRESS,
      autoStatus: null,
      reportResult: null,
      startedBy: t.startedBy ?? operator.name,
      startedAt: t.startedAt ?? ts,
      history: [
        ...(t.history ?? []),
        buildHistoryEntry(
          'UPDATED_NOTE',
          operator.name,
          operator.role,
          ts,
          t.autoStatus === '异常'
            ? `线下排查后重新执行脚本${scriptHint}，输入参数：${paramSummary}`
            : `执行后台脚本${scriptHint}，输入参数：${paramSummary}`
        ),
      ],
    }));
    showToast(
      targetTask.executorScript
        ? `正在执行「${targetTask.executorScript}」：${targetTask.title}...`
        : `正在执行脚本检查：${targetTask.title}...`
    );

    const finalResult: AutoTaskHealthStatus = params.simulatedResult;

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
                        autoStatus: finalResult,
                        history: [
                          ...(t.history ?? []),
                          buildHistoryEntry(
                            'UPDATED_NOTE',
                            'FIP 自动检查引擎',
                            '系统脚本',
                            doneTs,
                            finalResult === '异常'
                              ? `脚本执行返回状态：异常（请人工线下排查后再次点击“执行”输入参数重试）`
                              : '脚本执行返回状态：正常（可点击“完成”确认状态）'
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
      if (finalResult === '异常') {
        showToast(
          `脚本执行返回「异常」：${targetTask.title}，请人工线下排查后再点击「执行」输入参数重试`,
          'error'
        );
      } else {
        showToast(
          `脚本执行完成：${targetTask.title} 返回「正常」，可点击「完成」记录事件状态`
        );
      }
    }, 650);
  };

  const handleCompleteTask = (taskId: string, operator: Operator) => {
    if (activePeriod.isArchived) return;
    if (activeFormatTasks.some((t) => t.parentId === taskId)) return;
    const targetTask = activeFormatTasks.find((t) => t.id === taskId);
    if (!targetTask) return;

    const incompleteDeps = getIncompletePredecessors(
      targetTask,
      activeFormatTasks
    );
    if (incompleteDeps.length > 0) {
      showToast(
        formatIncompletePredecessorError(incompleteDeps, activeFormatTasks),
        'error'
      );
      return;
    }

    const targetMode = formatTaskMode(targetTask.operationMode);
    if (targetMode === '自动') {
      if (runningAutoTaskIds[taskId]) {
        showToast('脚本正在执行中，请稍候');
        return;
      }
      if (
        targetTask.status !== TaskStatus.IN_PROGRESS ||
        targetTask.autoStatus !== '正常'
      ) {
        showToast(
          targetTask.autoStatus === '异常'
            ? '当前状态为异常，请核对后点击“执行”再次运行脚本检查'
            : '请先点击“执行”运行脚本并确认正常后再点击完成'
        );
        return;
      }
    }

    if (targetMode === '半自动') {
      if (
        targetTask.status !== TaskStatus.IN_PROGRESS ||
        !targetTask.reportUrl
      ) {
        showToast(
          '请先点击「开始」开启接口并点击「刷新」获取报表URL查看结果后再点击完成',
          'error'
        );
        return;
      }
    }

    const ts = formatNowTimestamp();
    updateFormatTasksInActivePeriod((list) =>
      list.map((t) => {
        if (t.id === taskId || t.parentId === taskId) {
          const mode = formatTaskMode(t.operationMode);
          const isAuto = mode === '自动';
          const isSemiAuto = mode === '半自动';
          const resolvedReport = isSemiAuto
            ? t.reportResult ?? getSemiAutoReportResult(t)
            : null;
          const resolvedUrl = isSemiAuto
            ? t.reportUrl ?? getSemiAutoReportUrl(t, activePeriod.periodId)
            : null;
          return {
            ...t,
            status: TaskStatus.COMPLETED,
            autoStatus: isAuto ? '正常' : null,
            reportResult: resolvedReport,
            reportUrl: resolvedUrl,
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
                isAuto
                  ? '系统检查正常，确认完成闭环'
                  : isSemiAuto && resolvedReport
                  ? `已查看报表URL并核对结果（${resolvedReport}），确认完成闭环`
                  : '完成任务并登记闭环'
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
            ? '自动检查状态反馈为：异常（需人工线下排查后再次点击“执行”）'
            : '自动检查状态更新为：正常'
        ),
      ],
    }));
    showToast(
      autoStatus === '异常'
        ? '状态已反馈为异常，请人工线下排查后点击「执行」重新运行脚本'
        : '状态已更新为正常，可点击「完成」确认闭环'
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

  const hasUnpublishedConfig = useMemo(
    () => Object.values(unpublishedFormats).some(Boolean),
    [unpublishedFormats]
  );

  const unpublishedFormatLabels = useMemo(
    () =>
      BUSINESS_FORMATS.filter((f) => unpublishedFormats[f.id]).map(
        (f) => f.label
      ),
    [unpublishedFormats]
  );

  const updateTemplateTasksInActiveFormat = (
    updater: (tasks: ClosingTask[]) => ClosingTask[]
  ) => {
    setDraftTemplates((prev) => ({
      ...prev,
      [configFormat]: cloneTasksAsFreshExecution(
        updater(prev[configFormat] ?? [])
      ),
    }));
    setUnpublishedFormats((prev) => ({
      ...prev,
      [configFormat]: true,
    }));
  };

  const handlePublishTemplate = (format: BusinessFormatId) => {
    const formatLabel =
      BUSINESS_FORMATS.find((f) => f.id === format)?.label ?? format;
    const publishedList = cloneTasksAsFreshExecution(
      draftTemplates[format] ?? []
    );
    setPublishedTemplates((prev) => ({
      ...prev,
      [format]: publishedList,
    }));
    setUnpublishedFormats((prev) => ({
      ...prev,
      [format]: false,
    }));
    showToast(`已发布「${formatLabel}」配置模版，现可在执行页面进行配置与同步`);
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
    showToast('已保存修改至配置草稿，请点击右上角「发布」后生效');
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
    showToast(
      `已新增${newTask.parentId ? '子级' : ''}事项「${newTask.title}」至配置草稿，请点击「发布」后生效`
    );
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
    showToast('已从配置草稿中删除该事项，请点击「发布」后生效');
  };

  const handleBatchAssignOwner = (taskIds: string[], wmOwner: string) => {
    if (taskIds.length === 0) return;
    updateTemplateTasksInActiveFormat((list) =>
      list.map((t) => (taskIds.includes(t.id) ? { ...t, wmOwner } : t))
    );
    showToast(
      `已为 ${taskIds.length} 项配置草稿批量指派负责角色：${wmOwner}，请点击「发布」后生效`
    );
  };

  const handleSyncConfigTemplate = () => {
    if (activePeriod.isArchived) return;
    if (hasUnpublishedConfig) {
      showToast('配置表存在未发布的变更，请先在配置表点击「发布」后再同步');
      return;
    }
    const syncedTasks = cloneTasksAsFreshExecution(
      publishedTemplates[trackerFormat] ?? []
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
      `已同步「${formatLabel}」已发布模版至 ${activePeriod.periodLabel}，工作台操作记录已刷新`
    );
  };

  const handleCreatePeriod = (
    periodId: string,
    dateMapping: ClosingDateMapping,
    templateFormat: BusinessFormatId
  ) => {
    if (hasUnpublishedConfig) {
      showToast('配置表存在未发布的变更，请先在配置表点击「发布」后再配置清单');
      return;
    }
    const match = /^(\d{4})-(\d{2})$/.exec(periodId);
    if (!match) return;
    if (periods.some((p) => p.periodId === periodId)) {
      showToast(`月结期间 ${periodId} 已存在，请直接在期间下拉框中切换`);
      return;
    }

    const allowedFormat = getTemplateFormatForPeriod(periodId);
    const resolvedFormat =
      templateFormat === allowedFormat ? templateFormat : allowedFormat;
    const formatLabel =
      BUSINESS_FORMATS.find((f) => f.id === resolvedFormat)?.label ??
      resolvedFormat;
    const importedTasks = cloneTasksAsFreshExecution(
      publishedTemplates[resolvedFormat] ?? []
    );
    const periodLabel = formatPeriodLabel(periodId);
    const newPeriod: ClosingPeriodData = {
      periodId,
      periodLabel,
      isArchived: false,
      selectedFormat: resolvedFormat,
      dateMapping: { ...dateMapping },
      tasksByFormat: {
        COMMUNITY_STORE:
          resolvedFormat === 'COMMUNITY_STORE' ? importedTasks : [],
        SAMS: resolvedFormat === 'SAMS' ? importedTasks : [],
        HYPER: resolvedFormat === 'HYPER' ? importedTasks : [],
      },
    };

    setPeriods((prev) =>
      [newPeriod, ...prev].sort((a, b) => b.periodId.localeCompare(a.periodId))
    );
    setActivePeriodId(periodId);
    setRunningAutoTaskIds({});
    setDrawerTaskId(null);
    showToast(
      `已按「${formatLabel}」已发布模版导入「${periodLabel}」事项清单（共 ${importedTasks.length} 项）`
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
          onRefresh={() =>
            activeTab === 'tracker'
              ? handleRefreshActiveTable()
              : showToast('已刷新当前配置列表')
          }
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
        <main className="flex-1 min-h-0 overflow-y-auto p-4 flex flex-col">
          {activeTab === 'tracker' && (
            <ClosingTrackerView
              period={activePeriod}
              periods={periods}
              onSelectPeriod={(id) => {
                setActivePeriodId(id);
                setDrawerTaskId(null);
                setReportModalTaskId(null);
                setAutoExecuteModalTaskId(null);
              }}
              activeFormat={trackerFormat}
              selectedModuleFilter={selectedModuleFilter}
              compactMode={compactMode}
              onSelectModuleFilter={setSelectedModuleFilter}
              onOpenTask={(id) => setDrawerTaskId(id)}
              onViewReport={(id) => setReportModalTaskId(id)}
              onQuickStart={(id) => handleStartTask(id, currentOperator)}
              onQuickExecute={(id) => handleRequestExecuteAutoTask(id)}
              onQuickComplete={(id) => handleCompleteTask(id, currentOperator)}
              onUpdateAutoStatus={handleUpdateAutoStatus}
              runningAutoTaskIds={runningAutoTaskIds}
              templateCountsByFormat={{
                COMMUNITY_STORE: (publishedTemplates.COMMUNITY_STORE ?? []).length,
                SAMS: (publishedTemplates.SAMS ?? []).length,
                HYPER: (publishedTemplates.HYPER ?? []).length,
              }}
              hasUnpublishedConfig={hasUnpublishedConfig}
              unpublishedFormatLabels={unpublishedFormatLabels}
              onRefreshTable={handleRefreshActiveTable}
              onSyncConfigTemplate={handleSyncConfigTemplate}
              onCreatePeriod={handleCreatePeriod}
            />
          )}

          {activeTab === 'config' && (
            <TaskConfigView
              tasks={draftTemplates[configFormat] ?? []}
              activeFormat={configFormat}
              onSelectFormat={handleSelectConfigFormat}
              compactMode={compactMode}
              unpublishedFormats={unpublishedFormats}
              onPublishTemplate={handlePublishTemplate}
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
        periodLabel={activePeriod.periodLabel}
        dateMapping={activePeriod.dateMapping}
        currentOperator={currentOperator}
        isArchived={activePeriod.isArchived}
        isRunningAuto={drawerTask ? Boolean(runningAutoTaskIds[drawerTask.id]) : false}
        onClose={() => setDrawerTaskId(null)}
        onSelectTask={(id) => setDrawerTaskId(id)}
        onViewReport={(id) => setReportModalTaskId(id)}
        onStartTask={(id) => handleStartTask(id, currentOperator)}
        onExecuteTask={(id) => handleRequestExecuteAutoTask(id)}
        onCompleteTask={(id) => handleCompleteTask(id, currentOperator)}
        onUpdateAutoStatus={handleUpdateAutoStatus}
        onUploadAttachments={handleUploadAttachments}
        onDeleteAttachment={handleDeleteAttachment}
      />

      {/* Semi-Auto Report Result Modal */}
      <ReportResultModal
        task={reportModalTask}
        taskCode={reportModalTask ? activeTaskCodeMap.get(reportModalTask.id) ?? '' : ''}
        periodLabel={activePeriod.periodLabel}
        isArchived={activePeriod.isArchived}
        hasChildren={
          reportModalTask
            ? activeFormatTasks.some((t) => t.parentId === reportModalTask.id)
            : false
        }
        onClose={() => setReportModalTaskId(null)}
        onCompleteFromReport={(id) => handleCompleteTask(id, currentOperator)}
      />

      {/* Auto Task Execution Parameters Modal */}
      <AutoExecuteModal
        task={autoExecuteModalTask}
        taskCode={
          autoExecuteModalTask
            ? activeTaskCodeMap.get(autoExecuteModalTask.id) ?? ''
            : ''
        }
        periodId={activePeriod.periodId}
        periodLabel={activePeriod.periodLabel}
        onClose={() => setAutoExecuteModalTaskId(null)}
        onConfirmExecute={(id, params) =>
          handleConfirmExecuteAutoTask(id, params, currentOperator)
        }
      />

      {/* Non-blocking Toast Notification */}
      {toastState && (
        <div
          role={toastState.variant === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-[4px] shadow-lg border text-[12px] font-medium inline-flex items-center gap-2 max-w-md ${
            toastState.variant === 'error'
              ? 'bg-[#991B1B] text-white border-[#7F1D1D]'
              : 'bg-[#041B30] text-white border-[#24415A]'
          }`}
        >
          {toastState.variant === 'error' && (
            <AlertCircle className="w-4 h-4 shrink-0 text-red-200" />
          )}
          <span>{toastState.message}</span>
        </div>
      )}
    </div>
  );
}
