import React, { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  RefreshCw,
  CheckCircle2,
  Clock,
  AlertCircle,
  Play,
  FileSpreadsheet,
  SlidersHorizontal,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  ChevronsDownUp,
  Calendar,
  Loader2,
  RotateCw,
  Check,
  Plus,
  X,
  ExternalLink,
} from 'lucide-react';
import {
  AutoTaskHealthStatus,
  BusinessFormatId,
  ClosingDateMapping,
  ClosingPeriodData,
  ClosingTask,
  FipModule,
  TaskStatus,
} from '../types/closing';
import { BUSINESS_FORMATS } from '../data/closingTasks';
import {
  formatWeekdayShort,
  getCurrentMonthId,
  getDefaultDateMappingForPeriod,
  getTemplateFormatForPeriod,
  resolveTaskNormalDate,
  WORKDAY_OPTIONS,
} from '../utils/dateMapping';
import { buildTaskCodeMap, formatTaskMode } from '../utils/taskCodes';

interface ClosingTrackerViewProps {
  period: ClosingPeriodData;
  periods: ClosingPeriodData[];
  onSelectPeriod: (periodId: string) => void;
  activeFormat: BusinessFormatId;
  selectedModuleFilter: FipModule | 'ALL';
  compactMode: boolean;
  onSelectModuleFilter: (mod: FipModule | 'ALL') => void;
  onOpenTask: (taskId: string) => void;
  onViewReport: (taskId: string) => void;
  onQuickStart: (taskId: string) => void;
  onQuickExecute: (taskId: string) => void;
  onQuickComplete: (taskId: string) => void;
  onUpdateAutoStatus: (taskId: string, autoStatus: AutoTaskHealthStatus) => void;
  runningAutoTaskIds: Record<string, boolean>;
  templateCountsByFormat: Record<BusinessFormatId, number>;
  hasUnpublishedConfig?: boolean;
  unpublishedFormatLabels?: string[];
  onRefreshTable: () => void;
  onSyncConfigTemplate: () => void;
  onCreatePeriod: (
    periodId: string,
    dateMapping: ClosingDateMapping,
    templateFormat: BusinessFormatId
  ) => void;
}

export const ClosingTrackerView: React.FC<ClosingTrackerViewProps> = ({
  period,
  periods,
  onSelectPeriod,
  activeFormat,
  selectedModuleFilter,
  compactMode,
  onSelectModuleFilter,
  onOpenTask,
  onViewReport,
  onQuickStart,
  onQuickExecute,
  onQuickComplete,
  onUpdateAutoStatus,
  runningAutoTaskIds,
  templateCountsByFormat,
  hasUnpublishedConfig = false,
  unpublishedFormatLabels = [],
  onRefreshTable,
  onSyncConfigTemplate,
  onCreatePeriod,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<TaskStatus | 'BLOCKED' | 'ALL'>('ALL');
  const [expandedTaskIds, setExpandedTaskIds] = useState<Record<string, boolean>>({});
  const [periodDropdownOpen, setPeriodDropdownOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState<number>(
    () => Number(period.periodId.slice(0, 4)) || 2026
  );
  const periodDropdownRef = useRef<HTMLDivElement>(null);
  const [showCreatePeriodModal, setShowCreatePeriodModal] = useState(false);
  const [newPeriodId, setNewPeriodId] = useState('');
  const [newTemplateFormat, setNewTemplateFormat] =
    useState<BusinessFormatId>('COMMUNITY_STORE');
  const [newDateMapping, setNewDateMapping] = useState<ClosingDateMapping>(() =>
    getDefaultDateMappingForPeriod('2027-01')
  );

  const rawMonthId = getCurrentMonthId();
  const currentMonthId = rawMonthId > '2026-12' ? rawMonthId : '2026-12';
  const isHistoricalPeriod =
    period.isArchived || period.periodId < currentMonthId;
  const isFuturePeriod = !period.isArchived && period.periodId > currentMonthId;
  const isChecklistEmpty = (period.tasksByFormat[activeFormat] ?? []).length === 0;

  useEffect(() => {
    const yr = Number(period.periodId.slice(0, 4));
    if (yr) setPickerYear(yr);
  }, [period.periodId]);

  const handleCreateChecklistClick = () => {
    if (!isFuturePeriod || !isChecklistEmpty || hasUnpublishedConfig) return;
    const targetId = period.periodId;
    setNewPeriodId(targetId);
    setNewTemplateFormat(getTemplateFormatForPeriod(targetId));
    setNewDateMapping(getDefaultDateMappingForPeriod(targetId));
    setShowCreatePeriodModal(true);
  };

  const periodAlreadyExists = periods.some((p) => p.periodId === newPeriodId);
  const allowedTemplateFormat = getTemplateFormatForPeriod(newPeriodId);

  const handleSubmitCreatePeriod = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPeriodId || periodAlreadyExists || newPeriodId <= currentMonthId) {
      return;
    }
    onCreatePeriod(newPeriodId, newDateMapping, allowedTemplateFormat);
    setExpandedTaskIds({});
    setShowCreatePeriodModal(false);
  };

  useEffect(() => {
    setExpandedTaskIds({});
  }, [period.periodId]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        periodDropdownRef.current &&
        !periodDropdownRef.current.contains(e.target as Node)
      ) {
        setPeriodDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const toggleExpandTask = (taskId: string) => {
    setExpandedTaskIds((prev) => ({
      ...prev,
      [taskId]: !prev[taskId],
    }));
  };

  const allTasks = period.tasksByFormat[activeFormat] ?? [];

  const availableDates = useMemo(() => {
    const dateSet = new Set<string>();
    allTasks.forEach((t) => {
      const iso = resolveTaskNormalDate(t, period.dateMapping);
      if (iso) dateSet.add(iso);
    });
    return Array.from(dateSet).sort((a, b) => a.localeCompare(b));
  }, [allTasks, period.dateMapping]);

  useEffect(() => {
    if (dateFilter !== 'ALL' && !availableDates.includes(dateFilter)) {
      setDateFilter('ALL');
    }
  }, [availableDates, dateFilter]);

  const { parentTasks, childrenByParent, taskMap, taskCodeMap } = useMemo(() => {
    const map = new Map<string, ClosingTask>();
    const parents: ClosingTask[] = [];
    const byParent = new Map<string, ClosingTask[]>();

    for (const t of allTasks) {
      map.set(t.id, t);
      if (!t.parentId) {
        parents.push(t);
      } else {
        const list = byParent.get(t.parentId) ?? [];
        list.push(t);
        byParent.set(t.parentId, list);
      }
    }
    parents.sort((a, b) => a.seq - b.seq);
    byParent.forEach((list) => list.sort((a, b) => a.seq - b.seq));

    return {
      parentTasks: parents,
      childrenByParent: byParent,
      taskMap: map,
      taskCodeMap: buildTaskCodeMap(allTasks),
    };
  }, [allTasks]);

  const getOrderedDescendants = (
    rootId: string,
    rootSeqStr: string
  ): Array<{ task: ClosingTask; seqLabel: string; depth: number }> => {
    const out: Array<{ task: ClosingTask; seqLabel: string; depth: number }> =
      [];
    const visited = new Set<string>([rootId]);
    const walk = (pid: string, prefix: string, depth: number) => {
      const list = childrenByParent.get(pid) ?? [];
      list.forEach((item, idx) => {
        if (visited.has(item.id)) return;
        visited.add(item.id);
        const seqLabel = `${prefix}.${idx + 1}`;
        out.push({ task: item, seqLabel, depth });
        walk(item.id, seqLabel, depth + 1);
      });
    };
    walk(rootId, rootSeqStr, 1);
    return out;
  };

  const getEffectiveDependencyIds = (task: ClosingTask): string[] => {
    const ids = new Set<string>(task.dependencyIds);
    if (task.parentId) {
      const parent = taskMap.get(task.parentId);
      if (parent) {
        parent.dependencyIds.forEach((id) => ids.add(id));
      }
    }
    ids.delete(task.id);
    return Array.from(ids);
  };

  const isTaskBlocked = (task: ClosingTask): boolean => {
    if (task.status !== TaskStatus.PENDING) return false;
    return getEffectiveDependencyIds(task).some(
      (depId) => taskMap.get(depId)?.status !== TaskStatus.COMPLETED
    );
  };

  const stats = useMemo(() => {
    const total = parentTasks.length;
    const completed = parentTasks.filter(
      (t) => t.status === TaskStatus.COMPLETED
    ).length;
    const inProgress = parentTasks.filter(
      (t) => t.status === TaskStatus.IN_PROGRESS
    ).length;
    const blocked = parentTasks.filter((t) => isTaskBlocked(t)).length;
    const readyPending = total - completed - inProgress - blocked;

    return {
      total,
      completed,
      inProgress,
      blocked,
      readyPending,
      pct: total > 0 ? Math.round((completed / total) * 100) : 0,
    };
  }, [parentTasks, taskMap]);

  const matchesSearch = (t: ClosingTask, q: string) => {
    const code = (taskCodeMap.get(t.id) ?? '').toLowerCase();
    return code.includes(q);
  };

  const filteredParentTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return parentTasks.filter((t) => {
      const children = childrenByParent.get(t.id) ?? [];

      if (dateFilter !== 'ALL') {
        const selfMatch =
          resolveTaskNormalDate(t, period.dateMapping) === dateFilter;
        const childMatch = children.some(
          (c) => resolveTaskNormalDate(c, period.dateMapping) === dateFilter
        );
        if (!selfMatch && !childMatch) return false;
      }

      if (selectedModuleFilter !== 'ALL') {
        const selfMatch = t.module === selectedModuleFilter;
        const childMatch = children.some((c) => c.module === selectedModuleFilter);
        if (!selfMatch && !childMatch) return false;
      }

      if (statusFilter === 'BLOCKED') {
        if (!isTaskBlocked(t)) return false;
      } else if (statusFilter !== 'ALL') {
        if (t.status !== statusFilter) return false;
      }

      if (q) {
        const selfHit = matchesSearch(t, q);
        const childHit = children.some((c) => matchesSearch(c, q));
        if (!selfHit && !childHit) return false;
      }
      return true;
    });
  }, [
    parentTasks,
    childrenByParent,
    dateFilter,
    selectedModuleFilter,
    statusFilter,
    searchQuery,
    taskMap,
    taskCodeMap,
    period.dateMapping,
  ]);

  const expandableParentIds = useMemo(
    () =>
      filteredParentTasks
        .filter((t) => (childrenByParent.get(t.id)?.length ?? 0) > 0)
        .map((t) => t.id),
    [filteredParentTasks, childrenByParent]
  );

  const allExpanded =
    expandableParentIds.length > 0 &&
    expandableParentIds.every((id) => Boolean(expandedTaskIds[id]));

  const handleToggleExpandAll = () => {
    if (expandableParentIds.length === 0) return;
    if (allExpanded) {
      setExpandedTaskIds({});
    } else {
      const next: Record<string, boolean> = {};
      expandableParentIds.forEach((id) => {
        next[id] = true;
      });
      setExpandedTaskIds(next);
    }
  };

  const getDependencyList = (task: ClosingTask): ClosingTask[] =>
    task.dependencyIds
      .map((id) => taskMap.get(id))
      .filter((d): d is ClosingTask => Boolean(d));

  const renderPredecessorStatusCell = (task: ClosingTask) => {
    const deps = getDependencyList(task);
    if (deps.length === 0) {
      return <span className="text-slate-400 font-mono text-[11px]">/</span>;
    }

    const uncompleted = deps.filter((d) => d.status !== TaskStatus.COMPLETED);
    if (uncompleted.length === 0) {
      return (
        <span className="text-[11px] text-[#16A34A] font-medium leading-tight inline-block">
          前置已就绪
        </span>
      );
    }

    const doneCount = deps.length - uncompleted.length;
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onOpenTask(uncompleted[0].id);
        }}
        className="text-center text-[11px] text-[#D97706] hover:underline cursor-pointer leading-tight"
        title={`点击查看未完成前置任务：${uncompleted
          .map((u) => `${taskCodeMap.get(u.id) ?? ''} ${u.title}`)
          .join('、')}`}
      >
        {deps.length > 1 ? `待完成 (${doneCount}/${deps.length})` : '待完成'}
      </button>
    );
  };

  const renderPredecessorCodeCell = (task: ClosingTask) => {
    const deps = getDependencyList(task);
    if (deps.length === 0) {
      return <span className="text-slate-400 font-mono text-[11px]">/</span>;
    }

    return (
      <div className="flex flex-col items-center gap-0.5">
        {deps.map((dep) => {
          const code = taskCodeMap.get(dep.id) ?? dep.id;
          return (
            <button
              key={dep.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenTask(dep.id);
              }}
              className="font-mono text-[11px] font-medium text-[#0095C8] hover:underline cursor-pointer whitespace-nowrap"
            >
              {code}
            </button>
          );
        })}
      </div>
    );
  };

  const renderExecutorCell = (task: ClosingTask) => {
    const person = task.executedBy || task.startedBy;
    if (!person) {
      return <span className="text-slate-400">—</span>;
    }
    return (
      <span
        className={`text-[11px] whitespace-normal break-words leading-tight ${
          task.executedBy
            ? 'text-slate-800 font-medium'
            : 'text-slate-600'
        }`}
      >
        {person}
      </span>
    );
  };

  const renderStatusCell = (task: ClosingTask) => {
    if (task.status === TaskStatus.COMPLETED) {
      return (
        <span className="inline-flex items-center justify-center gap-1 px-2 py-1 rounded-[3px] border border-[#15803D] bg-[#16A34A] text-[11px] font-semibold text-white shadow-xs whitespace-nowrap">
          <CheckCircle2 className="w-3 h-3 shrink-0 text-white" />
          <span>已完成</span>
        </span>
      );
    }
    if (task.status === TaskStatus.IN_PROGRESS) {
      return (
        <span className="inline-flex items-center justify-center gap-1 px-2 py-1 rounded-[3px] border border-[#0369A1] bg-[#0284C7] text-[11px] font-semibold text-white shadow-xs whitespace-nowrap">
          <Clock className="w-3 h-3 shrink-0 text-white" />
          <span>进行中</span>
        </span>
      );
    }
    if (isTaskBlocked(task)) {
      return (
        <span className="inline-flex items-center justify-center gap-1 px-2 py-1 rounded-[3px] border border-[#F59E0B] bg-[#FEF3C7] text-[11px] font-semibold text-[#B45309] whitespace-nowrap">
          <AlertCircle className="w-3 h-3 shrink-0 text-[#D97706]" />
          <span>前置阻塞</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center justify-center gap-1 px-2 py-1 rounded-[3px] border border-slate-300 bg-slate-100 text-[11px] font-semibold text-slate-700 whitespace-nowrap">
        <Clock className="w-3 h-3 shrink-0 text-slate-500" />
        <span>待执行</span>
      </span>
    );
  };

  const renderDateTimeCell = (ts: string | null, emphasize = false) => {
    if (!ts) {
      return <span className="text-slate-400">—</span>;
    }
    const [datePart, timePart] = ts.split(' ');
    if (datePart && timePart) {
      return (
        <div className="leading-tight font-mono text-[11px] tabular-nums">
          <div
            className={
              emphasize ? 'text-slate-800 font-medium' : 'text-slate-700'
            }
          >
            {datePart}
          </div>
          <div className="text-slate-500 text-[10.5px]">{timePart}</div>
        </div>
      );
    }
    return (
      <span
        className={`font-mono text-[11px] tabular-nums ${
          emphasize ? 'text-slate-800' : 'text-slate-700'
        }`}
      >
        {ts}
      </span>
    );
  };

  const renderAutoStatusCell = (task: ClosingTask) => {
    const taskMode = formatTaskMode(task.operationMode);
    if (taskMode === '手工') {
      return null;
    }

    const childList = childrenByParent.get(task.id) ?? [];
    const hasChildren = childList.length > 0;
    const isSelfOrChildRunning =
      Boolean(runningAutoTaskIds[task.id]) ||
      childList.some((c) => Boolean(runningAutoTaskIds[c.id]));

    if (isSelfOrChildRunning) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] border border-[#7DD3FC] bg-[#E0F2FE] text-[11px] font-semibold text-[#0369A1] whitespace-nowrap">
          <Loader2 className="w-3 h-3 animate-spin shrink-0" />
          <span>{taskMode === '半自动' ? '读取报表中' : '检查中'}</span>
        </span>
      );
    }

    if (taskMode === '半自动') {
      if (task.reportUrl) {
        return (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onViewReport(task.id);
            }}
            className="inline-flex items-start gap-1 px-1.5 py-0.5 rounded-[3px] border border-[#BAE6FD] bg-[#F0F9FF] hover:bg-[#E0F2FE] text-[10.5px] font-mono text-[#0284C7] hover:underline cursor-pointer w-full text-left leading-tight"
            title={`点击查看报表结果：${task.reportUrl}`}
          >
            <ExternalLink className="w-3 h-3 shrink-0 mt-0.5" />
            <span className="break-all">{task.reportUrl}</span>
          </button>
        );
      }
      if (task.status === TaskStatus.IN_PROGRESS) {
        return <span className="text-slate-400">—</span>;
      }
      return (
        <span
          className="inline-flex items-center px-2 py-0.5 rounded-[3px] border border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-400 whitespace-nowrap"
          title="点击“开始”通知报表负责人运行报表并开启接口"
        >
          待执行
        </span>
      );
    }

    const isReadOnlyBadge =
      period.isArchived ||
      task.status === TaskStatus.COMPLETED ||
      hasChildren;

    if (task.autoStatus === '异常') {
      if (isReadOnlyBadge) {
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-[3px] border border-[#FECACA] bg-[#FEF2F2] text-[11px] font-semibold text-[#DC2626] whitespace-nowrap">
            异常
          </span>
        );
      }
      return (
        <select
          aria-label={`事项 ${task.title} 自动执行状态`}
          value="异常"
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => {
            e.stopPropagation();
            onUpdateAutoStatus(task.id, e.target.value as AutoTaskHealthStatus);
          }}
          className="h-6 max-w-full px-1.5 text-[11px] rounded-[3px] border font-semibold focus:outline-none cursor-pointer transition-colors border-[#FECACA] bg-[#FEF2F2] text-[#DC2626] focus:border-[#DC2626]"
        >
          <option value="正常">正常</option>
          <option value="异常">异常</option>
        </select>
      );
    }

    if (hasChildren) {
      if (task.autoStatus === '正常' || task.status === TaskStatus.COMPLETED) {
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-[3px] border border-[#A7F3D0] bg-[#ECFDF5] text-[11px] font-semibold text-[#15803D] whitespace-nowrap">
            正常
          </span>
        );
      }
      return (
        <span
          className="inline-flex items-center px-2 py-0.5 rounded-[3px] border border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-400 whitespace-nowrap"
          title="子项检查完成后同步状态"
        >
          待执行
        </span>
      );
    }

    if (task.autoStatus === '正常') {
      if (isReadOnlyBadge) {
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-[3px] border border-[#A7F3D0] bg-[#ECFDF5] text-[11px] font-semibold text-[#15803D] whitespace-nowrap">
            正常
          </span>
        );
      }
      return (
        <select
          aria-label={`事项 ${task.title} 自动执行状态`}
          value="正常"
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => {
            e.stopPropagation();
            onUpdateAutoStatus(task.id, e.target.value as AutoTaskHealthStatus);
          }}
          className="h-6 max-w-full px-1.5 text-[11px] rounded-[3px] border font-semibold focus:outline-none cursor-pointer transition-colors border-[#A7F3D0] bg-[#ECFDF5] text-[#15803D] focus:border-[#16A34A]"
        >
          <option value="正常">正常</option>
          <option value="异常">异常</option>
        </select>
      );
    }

    return (
      <span
        className="inline-flex items-center px-2 py-0.5 rounded-[3px] border border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-400 whitespace-nowrap"
        title="点击“开始”记录开始后，点击“执行”运行后台脚本"
      >
        待执行
      </span>
    );
  };

  const renderActionButtons = (task: ClosingTask) => {
    const hasChildren = (childrenByParent.get(task.id)?.length ?? 0) > 0;
    const isCompleted = task.status === TaskStatus.COMPLETED;
    const showExecutionButtons = !hasChildren && !isCompleted;
    const taskMode = formatTaskMode(task.operationMode);
    const isAuto = taskMode === '自动';
    const isSemiAuto = taskMode === '半自动';
    const isRunning = Boolean(runningAutoTaskIds[task.id]);
    const isAbnormal = isAuto && task.autoStatus === '异常';

    const canStart =
      showExecutionButtons &&
      !period.isArchived &&
      !isRunning &&
      task.status === TaskStatus.PENDING;

    const canExecute =
      isAuto &&
      showExecutionButtons &&
      !period.isArchived &&
      !isRunning &&
      task.status === TaskStatus.IN_PROGRESS;

    const canComplete =
      showExecutionButtons &&
      !period.isArchived &&
      !isRunning &&
      (isAuto
        ? task.status === TaskStatus.IN_PROGRESS && task.autoStatus === '正常'
        : isSemiAuto
        ? task.status === TaskStatus.IN_PROGRESS && Boolean(task.reportUrl)
        : true);

    const sizeCls = 'h-6 px-1.5 text-[11px]';
    const completeSizeCls = 'h-6 px-2 text-[11px]';

    return (
      <div className="inline-flex flex-wrap items-center justify-end gap-1">
        {showExecutionButtons && (
          <>
            <button
              type="button"
              disabled={!canStart}
              onClick={() => onQuickStart(task.id)}
              className={`${sizeCls} border rounded-[2px] font-medium inline-flex items-center gap-1 transition-colors ${
                canStart
                  ? 'border-slate-300 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer'
                  : 'border-slate-200 bg-slate-50 text-slate-300 cursor-not-allowed'
              }`}
              title={
                period.isArchived
                  ? '已归档期间不可操作'
                  : task.status !== TaskStatus.PENDING
                  ? isSemiAuto
                    ? '半自动事项的“开始”按钮只可触发一次'
                    : '已记录任务开始'
                  : isAuto
                  ? '点击开始记录任务开始时间'
                  : isSemiAuto
                  ? '点击开始通知报表负责人并开启接口（仅可触发一次）'
                  : '以当前账号开始处理'
              }
            >
              <Play
                className={`w-3 h-3 ${
                  canStart ? 'text-[#0095C8]' : 'text-slate-300'
                }`}
              />
              <span>开始</span>
            </button>

            {isAuto && (
              <button
                type="button"
                disabled={!canExecute}
                onClick={() => onQuickExecute(task.id)}
                className={`${sizeCls} border rounded-[2px] font-medium inline-flex items-center gap-1 transition-colors ${
                  isRunning
                    ? 'border-[#7DD3FC] bg-[#E0F2FE] text-[#0369A1] cursor-not-allowed'
                    : canExecute
                    ? isAbnormal
                      ? 'border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 cursor-pointer'
                      : 'border-[#7DD3FC] bg-[#F0F9FF] hover:bg-[#E0F2FE] text-[#0369A1] cursor-pointer'
                    : 'border-slate-200 bg-slate-50 text-slate-300 cursor-not-allowed'
                }`}
                title={
                  isRunning
                    ? '脚本正在执行中'
                    : period.isArchived
                    ? '已归档期间不可操作'
                    : task.status !== TaskStatus.IN_PROGRESS
                    ? '请先点击“开始”记录任务开始'
                    : isAbnormal
                    ? '人工线下排查后可再次点击“执行”重新运行脚本'
                    : '点击执行后台脚本（可多次触发）'
                }
              >
                {isRunning ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : isAbnormal && canExecute ? (
                  <RotateCw className="w-3 h-3 text-amber-600" />
                ) : (
                  <Play
                    className={`w-3 h-3 ${
                      canExecute ? 'text-[#0284C7]' : 'text-slate-300'
                    }`}
                  />
                )}
                <span>{isRunning ? '执行中' : '执行'}</span>
              </button>
            )}

            <button
              type="button"
              disabled={!canComplete}
              onClick={() => onQuickComplete(task.id)}
              className={`${completeSizeCls} rounded-[2px] font-medium inline-flex items-center gap-1 transition-colors ${
                canComplete
                  ? 'bg-[#0095C8] hover:bg-[#007CA8] text-white cursor-pointer'
                  : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
              }`}
              title={
                canComplete
                  ? '立即登记当前账号完成此任务'
                  : isAuto && task.autoStatus === '异常'
                  ? '当前状态异常，请先人工排查后点击“执行”再次运行脚本'
                  : isAuto
                  ? '请先点击“开始”并点击“执行”确认正常后再完成'
                  : isSemiAuto
                  ? '请先点击“开始”并刷新获取报表URL查看结果后再完成'
                  : '已完成或已归档'
              }
            >
              <CheckCircle2 className="w-3 h-3" />
              <span>完成</span>
            </button>
          </>
        )}

        <button
          type="button"
          onClick={() => onOpenTask(task.id)}
          className={`${sizeCls} border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 rounded-[2px] transition-colors cursor-pointer`}
        >
          详情
        </button>
      </div>
    );
  };

  const renderDateCell = (task: ClosingTask) => {
    const isoDate = resolveTaskNormalDate(task, period.dateMapping);
    return (
      <div className="whitespace-nowrap">
        <div className="font-mono tabular-nums text-[11px] font-semibold text-slate-800">
          {isoDate}
        </div>
      </div>
    );
  };

  const rowPadding = compactMode ? 'py-2' : 'py-3';

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-4">
      {/* Top Overview Panel */}
      <section className="bg-white border border-slate-200 rounded-[4px] shrink-0">
        <div className="p-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100">
            <h1 className="text-[18px] font-semibold text-slate-900">
              月结事项执行工作台
            </h1>
            <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
              <div className="relative" ref={periodDropdownRef}>
                <button
                  type="button"
                  onClick={() => {
                    const nextOpen = !periodDropdownOpen;
                    if (nextOpen) {
                      const yr = Number(period.periodId.slice(0, 4));
                      if (yr) setPickerYear(yr);
                    }
                    setPeriodDropdownOpen(nextOpen);
                  }}
                  className="h-8 px-3 border border-slate-200 rounded bg-white hover:bg-slate-50 text-[12px] text-slate-700 flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Calendar className="w-3.5 h-3.5 text-[#0095C8]" />
                  <span className="text-slate-400">月结期间:</span>
                  <span className="font-medium text-slate-800 tabular-nums">
                    {period.periodLabel}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>
                {periodDropdownOpen && (
                  <div className="absolute left-0 sm:left-auto sm:right-0 mt-1 w-[272px] bg-white border border-slate-200 rounded-[4px] shadow-xl p-3 z-40">
                    {/* Calendar Year Header */}
                    <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-slate-100">
                      <button
                        type="button"
                        onClick={() => setPickerYear((y) => y - 1)}
                        className="p-1 rounded hover:bg-slate-100 text-slate-600 cursor-pointer"
                        aria-label="上一年"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <span className="text-[13px] font-semibold text-slate-800 tabular-nums">
                        {pickerYear}年
                      </span>
                      <button
                        type="button"
                        onClick={() => setPickerYear((y) => y + 1)}
                        className="p-1 rounded hover:bg-slate-100 text-slate-600 cursor-pointer"
                        aria-label="下一年"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>

                    {/* 12-Month Calendar Grid */}
                    <div className="grid grid-cols-4 gap-1.5">
                      {Array.from({ length: 12 }, (_, idx) => {
                        const monthNum = idx + 1;
                        const mStr = String(monthNum).padStart(2, '0');
                        const targetPeriodId = `${pickerYear}-${mStr}`;
                        const isSelected = targetPeriodId === period.periodId;
                        const isCurrent = targetPeriodId === currentMonthId;

                        return (
                          <button
                            key={targetPeriodId}
                            type="button"
                            onClick={() => {
                              onSelectPeriod(targetPeriodId);
                              setPeriodDropdownOpen(false);
                            }}
                            className={`h-9 rounded-[3px] text-[12px] font-medium transition-colors cursor-pointer flex items-center justify-center tabular-nums ${
                              isSelected
                                ? 'bg-[#0095C8] text-white font-semibold'
                                : isCurrent
                                ? 'border border-[#0095C8] bg-[#F0F9FF] text-[#0369A1] hover:bg-[#E0F2FE]'
                                : 'text-slate-700 hover:bg-slate-100 border border-transparent'
                            }`}
                            title={`${pickerYear}年${monthNum}月`}
                          >
                            <span>{monthNum}月</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {!isHistoricalPeriod && !isChecklistEmpty && (
                <button
                  type="button"
                  disabled={hasUnpublishedConfig}
                  onClick={() => {
                    setExpandedTaskIds({});
                    onSyncConfigTemplate();
                  }}
                  className={`h-8 px-3 border rounded-[3px] text-[12px] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                    hasUnpublishedConfig
                      ? 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
                      : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer'
                  }`}
                  title={
                    hasUnpublishedConfig
                      ? '配置表存在未发布的修改，请先发布后再同步配置模版'
                      : '同步配置模版的事项内容并刷新工作台操作记录'
                  }
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>同步配置模版</span>
                </button>
              )}

              {isFuturePeriod && isChecklistEmpty && (
                <button
                  type="button"
                  disabled={hasUnpublishedConfig}
                  onClick={handleCreateChecklistClick}
                  className={`h-8 px-3.5 rounded-[3px] text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                    hasUnpublishedConfig
                      ? 'border border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
                      : 'bg-[#0095C8] hover:bg-[#007CA8] text-white cursor-pointer'
                  }`}
                  title={
                    hasUnpublishedConfig
                      ? '配置表存在未发布的修改，请先发布后再新增月结事项清单'
                      : '从已发布的配置模版导入月结事项清单'
                  }
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>新增月结事项清单</span>
                </button>
              )}
            </div>
          </div>

          {hasUnpublishedConfig && (
            <div className="mt-3 px-3.5 py-2 rounded-[3px] border border-amber-200 bg-amber-50 flex items-center gap-2 text-[12px] text-amber-800">
              <AlertCircle className="w-4 h-4 text-[#D97706] shrink-0" />
              <span>
                「{unpublishedFormatLabels.join('、')}
                」配置表当前处于编辑中尚未发布，暂无法进行「同步配置模版」与「新增月结事项清单」，请先前往配置表点击「发布」。
              </span>
            </div>
          )}

          {/* 2-Column Metric Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4">
            {/* Metric 1: Overall Progress */}
            <div>
              <div className="flex items-baseline justify-between mb-1.5">
                <span className="text-[12px] text-slate-500">月结总体完成率</span>
                <span className="font-mono text-[13px] font-semibold text-slate-900 tabular-nums">
                  {stats.completed} / {stats.total} ({stats.pct}%)
                </span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-sm overflow-hidden">
                <div
                  className="h-full bg-[#0095C8] transition-all duration-200"
                  style={{ width: `${stats.pct}%` }}
                />
              </div>
              <div className="mt-1.5 text-[11px] text-slate-500 tabular-nums">
                {stats.total === 0
                  ? '当前期间尚未导入月结事项清单'
                  : stats.completed === stats.total
                  ? `本期 ${stats.total} 项月结准备事项已全部完成`
                  : `剩余 ${stats.total - stats.completed} 项待闭环`}
              </div>
            </div>

            {/* Metric 2: Status Breakdown */}
            <div className="sm:border-l sm:border-slate-100 sm:pl-6">
              <div className="text-[12px] text-slate-500 mb-1.5">
                当前任务状态分布
              </div>
              <div className="flex flex-wrap items-center gap-4 text-[12px] tabular-nums">
                <div>
                  <span className="text-[#16A34A] font-semibold font-mono">
                    {stats.completed}
                  </span>{' '}
                  <span className="text-slate-600">已完成</span>
                </div>
                <div>
                  <span className="text-[#0095C8] font-semibold font-mono">
                    {stats.inProgress}
                  </span>{' '}
                  <span className="text-slate-600">进行中</span>
                </div>
                <div>
                  <span className="text-slate-800 font-semibold font-mono">
                    {stats.readyPending}
                  </span>{' '}
                  <span className="text-slate-600">待执行</span>
                </div>
                <div>
                  <span className="text-[#D97706] font-semibold font-mono">
                    {stats.blocked}
                  </span>{' '}
                  <span className="text-slate-600">前置阻塞</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Filter Toolbar & Task Table */}
      <section className="bg-white border border-slate-200 rounded-[4px] flex-1 min-h-[360px] flex flex-col overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 shrink-0">
          {/* Date, Module & Status Filter */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" />
              <select
                aria-label="按日期筛选"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="h-8 px-2.5 text-[12px] bg-white border border-slate-200 rounded-[3px] text-slate-700 focus:outline-none focus:border-[#0095C8] font-mono tabular-nums"
              >
                <option value="ALL">日期</option>
                {availableDates.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>

              <select
                aria-label="按FIP模块筛选"
                value={selectedModuleFilter}
                onChange={(e) =>
                  onSelectModuleFilter(e.target.value as FipModule | 'ALL')
                }
                className="h-8 px-2.5 text-[12px] bg-white border border-slate-200 rounded-[3px] text-slate-700 focus:outline-none focus:border-[#0095C8]"
              >
                <option value="ALL">全部FIP模块</option>
                {Object.values(FipModule).map((mod) => (
                  <option key={mod} value={mod}>
                    {mod}
                  </option>
                ))}
              </select>

              <select
                aria-label="按执行状态筛选"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(
                    e.target.value as TaskStatus | 'BLOCKED' | 'ALL'
                  )
                }
                className="h-8 px-2.5 text-[12px] bg-white border border-slate-200 rounded-[3px] text-slate-700 focus:outline-none focus:border-[#0095C8]"
              >
                <option value="ALL">全部执行状态</option>
                <option value={TaskStatus.COMPLETED}>已完成</option>
                <option value={TaskStatus.IN_PROGRESS}>进行中</option>
                <option value={TaskStatus.PENDING}>待执行</option>
                <option value="BLOCKED">前置阻塞</option>
              </select>
            </div>
          </div>

          {/* Search & Refresh */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜索任务编码..."
                className="w-full h-8 pl-8 pr-3 text-[12px] bg-white border border-slate-200 rounded-[3px] focus:outline-none focus:border-[#0095C8]"
              />
            </div>
            <button
              type="button"
              onClick={onRefreshTable}
              className="h-8 px-3 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 rounded-[3px] text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="刷新当前表中最新状态"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#0095C8]" />
              <span>刷新</span>
            </button>
          </div>
        </div>

        {/* High-Density Enterprise Table */}
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden">
          <table className="w-full table-fixed text-left border-collapse">
            <colgroup>
              <col className="w-[4.5%]" />
              <col className="w-[5.5%]" />
              <col className="w-[7%]" />
              <col className="w-[5%]" />
              <col className="w-[3.5%]" />
              <col className="w-[12.5%]" />
              <col className="w-[6.5%]" />
              <col className="w-[8%]" />
              <col className="w-[6.5%]" />
              <col className="w-[5.5%]" />
              <col className="w-[6.5%]" />
              <col className="w-[6.5%]" />
              <col className="w-[6.5%]" />
              <col className="w-[6.5%]" />
              <col className="w-[9.5%]" />
            </colgroup>
            <thead className="sticky top-0 z-20 bg-[#F8FAFC]">
              <tr className="bg-[#F8FAFC] text-[10.5px] font-semibold text-slate-600 text-center whitespace-nowrap">
                <th className="py-2.5 px-1 text-center whitespace-nowrap bg-[#F8FAFC] shadow-[inset_0_-1px_0_0_#e2e8f0]">
                  <div className="inline-flex items-center justify-center gap-0.5">
                    {expandableParentIds.length > 0 && (
                      <button
                        type="button"
                        onClick={handleToggleExpandAll}
                        className="p-0.5 rounded hover:bg-slate-200/70 text-slate-500 hover:text-[#0095C8] transition-colors cursor-pointer shrink-0"
                        aria-label={allExpanded ? '全部收起' : '全部展开'}
                        title={allExpanded ? '全部收起' : '全部展开'}
                      >
                        {allExpanded ? (
                          <ChevronsDownUp className="w-3.5 h-3.5 text-[#0095C8]" />
                        ) : (
                          <ChevronsUpDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                    <span>序号</span>
                  </div>
                </th>
                <th className="py-2.5 px-1 text-center whitespace-nowrap bg-[#F8FAFC] shadow-[inset_0_-1px_0_0_#e2e8f0]">任务编码</th>
                <th className="py-2.5 px-1 text-center whitespace-nowrap bg-[#F8FAFC] shadow-[inset_0_-1px_0_0_#e2e8f0]">月结日期</th>
                <th className="py-2.5 px-0.5 text-center whitespace-nowrap bg-[#F8FAFC] shadow-[inset_0_-1px_0_0_#e2e8f0]">截止时间</th>
                <th className="py-2.5 px-0.5 text-center whitespace-nowrap bg-[#F8FAFC] shadow-[inset_0_-1px_0_0_#e2e8f0]">模块</th>
                <th className="py-2.5 px-1.5 text-center whitespace-nowrap bg-[#F8FAFC] shadow-[inset_0_-1px_0_0_#e2e8f0]">月结事项</th>
                <th className="py-2.5 px-0.5 text-center whitespace-nowrap bg-[#F8FAFC] shadow-[inset_0_-1px_0_0_#e2e8f0]">任务执行方式</th>
                <th className="py-2.5 px-1 text-center whitespace-nowrap bg-[#F8FAFC] shadow-[inset_0_-1px_0_0_#e2e8f0]">状态</th>
                <th className="py-2.5 px-0.5 text-center whitespace-nowrap bg-[#F8FAFC] shadow-[inset_0_-1px_0_0_#e2e8f0]">前置任务状态</th>
                <th className="py-2.5 px-0.5 text-center whitespace-nowrap bg-[#F8FAFC] shadow-[inset_0_-1px_0_0_#e2e8f0]">前置任务项</th>
                <th className="py-2.5 px-1 text-center whitespace-nowrap bg-[#F8FAFC] shadow-[inset_0_-1px_0_0_#e2e8f0]">执行状态</th>
                <th className="py-2.5 px-1 text-center whitespace-nowrap bg-[#F8FAFC] shadow-[inset_0_-1px_0_0_#e2e8f0]">执行人</th>
                <th className="py-2.5 px-1 text-center whitespace-nowrap bg-[#F8FAFC] shadow-[inset_0_-1px_0_0_#e2e8f0]">开始时间</th>
                <th className="py-2.5 px-1 text-center whitespace-nowrap bg-[#F8FAFC] shadow-[inset_0_-1px_0_0_#e2e8f0]">完成时间</th>
                <th className="py-2.5 px-1.5 text-center whitespace-nowrap bg-[#F8FAFC] shadow-[inset_0_-1px_0_0_#e2e8f0]">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[12px]">
              {isChecklistEmpty ? (
                <tr>
                  <td colSpan={15} className="h-56 text-center align-middle">
                    <div className="text-[13px] text-slate-500">
                      当前「{period.periodLabel}」暂无月结事项执行清单，请点击右上角「新增月结事项清单」从配置页面导入
                    </div>
                  </td>
                </tr>
              ) : filteredParentTasks.length === 0 ? (
                <tr>
                  <td
                    colSpan={15}
                    className="py-12 text-center text-slate-500 text-[13px]"
                  >
                    <FileSpreadsheet className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <div>没有匹配当前筛选条件的月结事项</div>
                    <button
                      type="button"
                      onClick={() => {
                        setDateFilter('ALL');
                        onSelectModuleFilter('ALL');
                        setStatusFilter('ALL');
                        setSearchQuery('');
                      }}
                      className="mt-2 text-[#0095C8] hover:underline text-[12px] cursor-pointer"
                    >
                      清除所有筛选条件
                    </button>
                  </td>
                </tr>
              ) : (
                filteredParentTasks.map((task) => {
                  const seqStr = String(task.seq).padStart(2, '0');
                  const childTasks = getOrderedDescendants(task.id, seqStr);
                  const hasChildren = childTasks.length > 0;
                  const isExpanded = Boolean(expandedTaskIds[task.id]);
                  const taskCode = taskCodeMap.get(task.id) || '—';
                  const taskMode = formatTaskMode(task.operationMode);

                  return (
                    <Fragment key={task.id}>
                      <tr
                        onClick={() => onOpenTask(task.id)}
                        className="hover:bg-[#F0F9FF]/60 transition-colors cursor-pointer group"
                      >
                        <td
                          className={`${rowPadding} px-1 text-center font-mono text-[11px] font-semibold text-slate-500 tabular-nums whitespace-nowrap`}
                        >
                          <div className="inline-flex items-center justify-center gap-0.5">
                            {hasChildren ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleExpandTask(task.id);
                                }}
                                className="p-0.5 rounded hover:bg-slate-200/70 text-slate-500 hover:text-slate-800 transition-colors cursor-pointer shrink-0"
                                aria-label={
                                  isExpanded
                                    ? `收起 ${task.title} 子项`
                                    : `展开 ${task.title} 子项`
                                }
                                title={
                                  isExpanded
                                    ? '收起任务子项'
                                    : `展开查看 ${childTasks.length} 项子任务`
                                }
                              >
                                {isExpanded ? (
                                  <ChevronDown className="w-3.5 h-3.5 text-[#0095C8]" />
                                ) : (
                                  <ChevronRight className="w-3.5 h-3.5" />
                                )}
                              </button>
                            ) : (
                              <span className="w-4 shrink-0" />
                            )}
                            <span>{String(task.seq).padStart(2, '0')}</span>
                          </div>
                        </td>
                        <td
                          className={`${rowPadding} px-1 text-center font-mono text-[11px] font-semibold text-[#0095C8] tabular-nums whitespace-nowrap`}
                        >
                          {taskCode}
                        </td>
                        <td className={`${rowPadding} px-1 text-center`}>
                          {renderDateCell(task)}
                        </td>
                        <td
                          className={`${rowPadding} px-1 text-center font-mono text-[11px] text-slate-700 tabular-nums whitespace-nowrap`}
                        >
                          {task.cutoffTime}
                        </td>
                        <td className={`${rowPadding} px-1 text-center whitespace-nowrap`}>
                          <span className="font-mono text-[11px] font-semibold text-slate-800">
                            {task.module}
                          </span>
                        </td>
                        <td className={`${rowPadding} px-1.5`}>
                          <div className="min-w-0">
                            <div className="font-medium text-slate-900 group-hover:text-[#0095C8] transition-colors whitespace-normal break-words leading-snug text-[12px]">
                              {task.title}
                            </div>
                          </div>
                        </td>
                        <td
                          className={`${rowPadding} px-1 text-center text-[11px] font-medium whitespace-nowrap ${
                            taskMode === '自动'
                              ? 'text-[#0284C7]'
                              : taskMode === '半自动'
                              ? 'text-[#0F766E]'
                              : 'text-slate-700'
                          }`}
                        >
                          {taskMode}
                        </td>
                        <td className={`${rowPadding} px-1 text-center`}>
                          {renderAutoStatusCell(task)}
                        </td>
                        <td className={`${rowPadding} px-1 text-center`}>
                          {renderPredecessorStatusCell(task)}
                        </td>
                        <td className={`${rowPadding} px-1 text-center`}>
                          {renderPredecessorCodeCell(task)}
                        </td>
                        <td className={`${rowPadding} px-1 text-center`}>
                          {renderStatusCell(task)}
                        </td>
                        <td className={`${rowPadding} px-1 text-center`}>
                          {renderExecutorCell(task)}
                        </td>
                        <td className={`${rowPadding} px-1 text-center`}>
                          {renderDateTimeCell(task.startedAt)}
                        </td>
                        <td className={`${rowPadding} px-1 text-center`}>
                          {renderDateTimeCell(task.executedAt, true)}
                        </td>
                        <td
                          className={`${rowPadding} px-1.5 text-right`}
                          onClick={(e) => e.stopPropagation()}
                        >
                          {renderActionButtons(task)}
                        </td>
                      </tr>

                      {/* Expanded Child Task Rows */}
                      {isExpanded &&
                        childTasks.map(({ task: child, seqLabel, depth }) => {
                          const childCode = taskCodeMap.get(child.id) || '—';
                          const childMode = formatTaskMode(child.operationMode);

                          return (
                            <tr
                              key={child.id}
                              onClick={() => onOpenTask(child.id)}
                              className="bg-[#F1F5F9] hover:bg-[#E2E8F0]/60 transition-colors cursor-pointer group"
                            >
                              <td
                                className={`${rowPadding} px-1 text-center font-mono text-[11px] font-semibold text-slate-500 tabular-nums whitespace-nowrap`}
                              >
                                {seqLabel}
                              </td>
                              <td
                                className={`${rowPadding} px-1 text-center font-mono text-[11px] font-semibold text-[#0095C8] tabular-nums whitespace-nowrap`}
                              >
                                {childCode}
                              </td>
                              <td className={`${rowPadding} px-1 text-center`}>
                                {renderDateCell(child)}
                              </td>
                              <td
                                className={`${rowPadding} px-1 text-center font-mono text-[11px] text-slate-700 tabular-nums whitespace-nowrap`}
                              >
                                {child.cutoffTime}
                              </td>
                              <td
                                className={`${rowPadding} px-1 text-center whitespace-nowrap`}
                              >
                                <span className="font-mono text-[11px] font-semibold text-slate-800">
                                  {child.module}
                                </span>
                              </td>
                              <td
                                className={`${rowPadding} px-1.5 ${
                                  depth > 1 ? 'pl-5' : 'pl-3'
                                }`}
                              >
                                <div className="font-medium text-slate-900 group-hover:text-[#0095C8] transition-colors whitespace-normal break-words leading-snug text-[12px]">
                                  {child.title}
                                </div>
                              </td>
                              <td
                                className={`${rowPadding} px-1 text-center text-[11px] font-medium whitespace-nowrap ${
                                  childMode === '自动'
                                    ? 'text-[#0284C7]'
                                    : childMode === '半自动'
                                    ? 'text-[#0F766E]'
                                    : 'text-slate-700'
                                }`}
                              >
                                {childMode}
                              </td>
                              <td
                                className={`${rowPadding} px-1 text-center`}
                              >
                                {renderAutoStatusCell(child)}
                              </td>
                              <td className={`${rowPadding} px-1 text-center`}>
                                {renderPredecessorStatusCell(child)}
                              </td>
                              <td className={`${rowPadding} px-1 text-center`}>
                                {renderPredecessorCodeCell(child)}
                              </td>
                              <td className={`${rowPadding} px-1 text-center`}>
                                {renderStatusCell(child)}
                              </td>
                              <td className={`${rowPadding} px-1 text-center`}>
                                {renderExecutorCell(child)}
                              </td>
                              <td className={`${rowPadding} px-1 text-center`}>
                                {renderDateTimeCell(child.startedAt)}
                              </td>
                              <td className={`${rowPadding} px-1 text-center`}>
                                {renderDateTimeCell(child.executedAt, true)}
                              </td>
                              <td
                                className={`${rowPadding} px-1.5 text-right`}
                                onClick={(e) => e.stopPropagation()}
                              >
                                {renderActionButtons(child)}
                              </td>
                            </tr>
                          );
                        })}
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Create New Period Checklist Modal */}
      {showCreatePeriodModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          onClick={() => setShowCreatePeriodModal(false)}
        >
          <form
            onSubmit={handleSubmitCreatePeriod}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl bg-white border border-slate-200 rounded-[4px] shadow-2xl overflow-hidden flex flex-col"
          >
            <div className="px-6 py-4 border-b border-slate-200 bg-[#F8FAFC] flex items-center justify-between">
              <div>
                <h2 className="text-[16px] font-semibold text-slate-900">
                  新增月结事项清单
                </h2>
                <p className="text-[12px] text-slate-500 mt-0.5">
                  选择结账类型模版（月结 / 季结 / 年结）并确认 D-1、D1、D2 对应日期
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreatePeriodModal(false)}
                className="p-1.5 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5 text-[12px]">
              <div>
                <label className="block text-slate-600 font-medium mb-1">
                  月结期间
                </label>
                <input
                  type="month"
                  value={newPeriodId}
                  disabled
                  readOnly
                  className="w-full h-9 px-3 font-mono tabular-nums border border-slate-200 bg-slate-100 text-slate-600 rounded-[3px] cursor-not-allowed"
                />
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-slate-700 font-semibold">
                    选择模版 *
                  </span>
                  <span className="text-[11px] text-slate-500">
                    月结(1/2/4/5/7/8/10/11月) · 季结(3/6/9月) · 年结(12月)
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {BUSINESS_FORMATS.map((fmt) => {
                    const isAllowed = fmt.id === allowedTemplateFormat;
                    const isSelected = newTemplateFormat === fmt.id && isAllowed;
                    const count = templateCountsByFormat[fmt.id] ?? 0;
                    return (
                      <button
                        key={fmt.id}
                        type="button"
                        disabled={!isAllowed}
                        onClick={() => {
                          if (!isAllowed) return;
                          setNewTemplateFormat(fmt.id);
                        }}
                        className={`px-3 py-2.5 rounded-[3px] border text-left transition-colors ${
                          isSelected
                            ? 'border-[#0095C8] bg-[#E6F7FC] text-[#0369A1] cursor-pointer'
                            : isAllowed
                            ? 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer'
                            : 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed opacity-70'
                        }`}
                        title={
                          isAllowed
                            ? `选择${fmt.label}模版`
                            : `${fmt.label}模版不适用于 ${newPeriodId}`
                        }
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[13px] font-semibold">
                            {fmt.label}
                          </span>
                          {isSelected && (
                            <Check className="w-3.5 h-3.5 text-[#0095C8]" />
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
                          {isAllowed ? `共 ${count} 项事项` : '不适用当前月份'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-slate-700 font-semibold inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#0095C8]" />
                    <span>确认 D-1 / D1 / D2 对应日期 *</span>
                  </span>
                  {newPeriodId && /^\d{4}-\d{2}$/.test(newPeriodId) && (
                    <button
                      type="button"
                      onClick={() =>
                        setNewDateMapping(
                          getDefaultDateMappingForPeriod(newPeriodId)
                        )
                      }
                      className="text-[11px] text-[#0095C8] hover:underline cursor-pointer"
                    >
                      恢复默认推算日期
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {WORKDAY_OPTIONS.map((key) => {
                    const dateVal = newDateMapping[key];
                    const wd = formatWeekdayShort(dateVal);
                    return (
                      <label
                        key={key}
                        className="flex items-center justify-between gap-2 bg-[#F8FAFC] border border-slate-200 rounded-[3px] px-3 py-2"
                      >
                        <span className="text-[12px] font-medium text-slate-700 whitespace-nowrap">
                          {key}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <input
                            required
                            type="date"
                            value={dateVal}
                            onChange={(e) => {
                              if (!e.target.value) return;
                              setNewDateMapping((prev) => ({
                                ...prev,
                                [key]: e.target.value,
                              }));
                            }}
                            className="h-7 px-2 text-[11px] font-mono tabular-nums bg-white border border-slate-200 rounded-[2px] text-slate-800 focus:outline-none focus:border-[#0095C8]"
                          />
                          <span className="text-[11px] text-slate-400 w-7 text-right">
                            {wd}
                          </span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="px-6 py-3.5 border-t border-slate-200 bg-[#F8FAFC] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreatePeriodModal(false)}
                className="h-8 px-3.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 rounded-[3px] text-[12px] cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={
                  !newPeriodId ||
                  periodAlreadyExists ||
                  newPeriodId <= currentMonthId
                }
                className="h-8 px-4 bg-[#0095C8] hover:bg-[#007CA8] disabled:bg-slate-300 disabled:cursor-not-allowed text-white rounded-[3px] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>确认新增清单</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
