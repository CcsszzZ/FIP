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
  ChevronRight,
  Calendar,
  Loader2,
  RotateCw,
  Check,
  Plus,
  X,
} from 'lucide-react';
import {
  AutoTaskHealthStatus,
  BusinessFormatId,
  ClosingDateMapping,
  ClosingEntityFormat,
  ClosingPeriodData,
  ClosingTask,
  FipModule,
  TaskStatus,
} from '../types/closing';
import { UserAvatar } from './UserAvatar';
import { BUSINESS_FORMATS, ENTITY_FORMAT_OPTIONS } from '../data/closingTasks';
import {
  addMonths,
  formatPeriodLabel,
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
  onQuickStart: (taskId: string) => void;
  onQuickComplete: (taskId: string) => void;
  onUpdateAutoStatus: (taskId: string, autoStatus: AutoTaskHealthStatus) => void;
  runningAutoTaskIds: Record<string, boolean>;
  templateCountsByFormat: Record<BusinessFormatId, number>;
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
  onQuickStart,
  onQuickComplete,
  onUpdateAutoStatus,
  runningAutoTaskIds,
  templateCountsByFormat,
  onSyncConfigTemplate,
  onCreatePeriod,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState<string>('ALL');
  const [businessFormatFilter, setBusinessFormatFilter] = useState<
    ClosingEntityFormat | ''
  >('');
  const [statusFilter, setStatusFilter] = useState<TaskStatus | 'BLOCKED' | 'ALL'>('ALL');
  const [expandedTaskIds, setExpandedTaskIds] = useState<Record<string, boolean>>({
    'T-07': true,
  });
  const [periodDropdownOpen, setPeriodDropdownOpen] = useState(false);
  const periodDropdownRef = useRef<HTMLDivElement>(null);
  const [showCreatePeriodModal, setShowCreatePeriodModal] = useState(false);
  const [newPeriodId, setNewPeriodId] = useState('');
  const [newTemplateFormat, setNewTemplateFormat] =
    useState<BusinessFormatId>('SAMS');
  const [newDateMapping, setNewDateMapping] = useState<ClosingDateMapping>(() =>
    getDefaultDateMappingForPeriod('2027-01')
  );

  const rawMonthId = getCurrentMonthId();
  const currentMonthId = rawMonthId > '2026-12' ? rawMonthId : '2026-12';
  const minFutureMonthId = addMonths(currentMonthId, 1);
  const isHistoricalPeriod =
    period.isArchived || period.periodId < currentMonthId;
  const isFuturePeriod = !period.isArchived && period.periodId > currentMonthId;
  const isChecklistEmpty = (period.tasksByFormat[activeFormat] ?? []).length === 0;

  const dropdownPeriodOptions = useMemo(() => {
    const ids = new Set<string>([
      addMonths(currentMonthId, 2),
      addMonths(currentMonthId, 1),
      currentMonthId,
      addMonths(currentMonthId, -1),
    ]);
    periods.forEach((p) => {
      ids.add(p.periodId);
    });
    if (period.periodId) {
      ids.add(period.periodId);
    }
    return Array.from(ids)
      .sort((a, b) => b.localeCompare(a))
      .map((id) => ({
        periodId: id,
        periodLabel: formatPeriodLabel(id),
      }));
  }, [currentMonthId, periods, period.periodId]);

  const getSuggestedNextPeriodId = () => {
    const existing = new Set(periods.map((p) => p.periodId));
    let candidate = minFutureMonthId;
    for (let i = 0; i < 36; i += 1) {
      if (!existing.has(candidate)) {
        return candidate;
      }
      candidate = addMonths(candidate, 1);
    }
    return minFutureMonthId;
  };

  const handleCreateChecklistClick = () => {
    if (!isFuturePeriod) return;
    const targetId = isChecklistEmpty
      ? period.periodId
      : getSuggestedNextPeriodId();
    setNewPeriodId(targetId);
    setNewTemplateFormat(getTemplateFormatForPeriod(targetId));
    setNewDateMapping(getDefaultDateMappingForPeriod(targetId));
    setShowCreatePeriodModal(true);
  };

  const periodAlreadyExists = periods.some((p) => p.periodId === newPeriodId);

  const handleSubmitCreatePeriod = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPeriodId || periodAlreadyExists || newPeriodId <= currentMonthId) {
      return;
    }
    onCreatePeriod(newPeriodId, newDateMapping, newTemplateFormat);
    setShowCreatePeriodModal(false);
  };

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

  const isTaskBlocked = (task: ClosingTask): boolean => {
    if (task.status !== TaskStatus.PENDING) return false;
    return task.dependencyIds.some(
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

      if (businessFormatFilter !== '') {
        const normalizeFmt = (fmt?: ClosingEntityFormat) =>
          !fmt || (fmt as string) === '全部' ? 'ALL' : fmt;
        const selfMatch = normalizeFmt(t.businessFormat) === businessFormatFilter;
        const childMatch = children.some(
          (c) => normalizeFmt(c.businessFormat) === businessFormatFilter
        );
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
    businessFormatFilter,
    statusFilter,
    searchQuery,
    taskMap,
    taskCodeMap,
    period.dateMapping,
  ]);

  const getDependencyList = (task: ClosingTask): ClosingTask[] =>
    task.dependencyIds
      .map((id) => taskMap.get(id))
      .filter((d): d is ClosingTask => Boolean(d));

  const renderPredecessorStatusCell = (task: ClosingTask) => {
    const deps = getDependencyList(task);
    if (deps.length === 0) {
      return <span className="text-slate-400 font-mono text-[12px]">/</span>;
    }

    const uncompleted = deps.filter((d) => d.status !== TaskStatus.COMPLETED);
    if (uncompleted.length === 0) {
      return (
        <span className="text-[12px] text-[#16A34A] font-medium whitespace-nowrap">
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
        className="text-left text-[12px] text-[#D97706] hover:underline cursor-pointer whitespace-nowrap"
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
      return <span className="text-slate-400 font-mono text-[12px]">/</span>;
    }

    return (
      <div className="flex flex-col items-start gap-0.5">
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
              className="font-mono text-[12px] font-medium text-[#0095C8] hover:underline cursor-pointer whitespace-nowrap"
            >
              {code}
            </button>
          );
        })}
      </div>
    );
  };

  const renderPredecessorNameCell = (task: ClosingTask) => {
    const deps = getDependencyList(task);
    if (deps.length === 0) {
      return <span className="text-slate-400 font-mono text-[12px]">/</span>;
    }

    return (
      <div className="flex flex-col items-start gap-0.5">
        {deps.map((dep) => (
          <span
            key={dep.id}
            className="text-[12px] text-slate-700 truncate max-w-[200px]"
            title={dep.title}
          >
            {dep.title}
          </span>
        ))}
      </div>
    );
  };

  const renderStatusCell = (task: ClosingTask) => {
    if (task.status === TaskStatus.COMPLETED) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[3px] border border-[#A7F3D0] bg-[#ECFDF5] text-[12px] font-semibold text-[#15803D] whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#16A34A]" />
          <span>已完成</span>
        </span>
      );
    }
    if (task.status === TaskStatus.IN_PROGRESS) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[3px] border border-[#7DD3FC] bg-[#E0F2FE] text-[12px] font-semibold text-[#0369A1] whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 shrink-0 text-[#0284C7]" />
          <span>进行中</span>
        </span>
      );
    }
    if (isTaskBlocked(task)) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[3px] border border-[#FDE68A] bg-[#FFFBEB] text-[12px] font-semibold text-[#B45309] whitespace-nowrap">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 text-[#D97706]" />
          <span>前置阻塞</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[3px] border border-slate-300 bg-slate-100 text-[12px] font-semibold text-slate-700 whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 shrink-0 text-slate-500" />
        <span>待执行</span>
      </span>
    );
  };

  const renderAutoStatusCell = (task: ClosingTask) => {
    if (formatTaskMode(task.operationMode) === '手工') {
      return null;
    }

    if (runningAutoTaskIds[task.id]) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-[3px] border border-[#7DD3FC] bg-[#E0F2FE] text-[12px] font-semibold text-[#0369A1] whitespace-nowrap">
          <Loader2 className="w-3 h-3 animate-spin shrink-0" />
          <span>检查中</span>
        </span>
      );
    }

    const hasChildren = (childrenByParent.get(task.id)?.length ?? 0) > 0;
    const isChildTask = Boolean(task.parentId);
    const isReadOnlyBadge =
      period.isArchived ||
      task.status === TaskStatus.COMPLETED ||
      hasChildren ||
      isChildTask;

    if (task.autoStatus === '异常') {
      if (isReadOnlyBadge) {
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-[3px] border border-[#FECACA] bg-[#FEF2F2] text-[12px] font-semibold text-[#DC2626] whitespace-nowrap">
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
          className="h-7 px-2 text-[12px] rounded-[3px] border font-semibold focus:outline-none cursor-pointer transition-colors border-[#FECACA] bg-[#FEF2F2] text-[#DC2626] focus:border-[#DC2626]"
        >
          <option value="正常">正常</option>
          <option value="异常">异常</option>
        </select>
      );
    }

    if (hasChildren) {
      if (task.status === TaskStatus.COMPLETED) {
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-[3px] border border-[#A7F3D0] bg-[#ECFDF5] text-[12px] font-semibold text-[#15803D] whitespace-nowrap">
            正常
          </span>
        );
      }
      return (
        <span
          className="inline-flex items-center px-2.5 py-0.5 rounded-[3px] border border-slate-200 bg-slate-50 text-[12px] font-medium text-slate-400 whitespace-nowrap"
          title="子项全部完成后显示正常"
        >
          待执行
        </span>
      );
    }

    if (task.autoStatus === '正常') {
      if (isReadOnlyBadge) {
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-[3px] border border-[#A7F3D0] bg-[#ECFDF5] text-[12px] font-semibold text-[#15803D] whitespace-nowrap">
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
          className="h-7 px-2 text-[12px] rounded-[3px] border font-semibold focus:outline-none cursor-pointer transition-colors border-[#A7F3D0] bg-[#ECFDF5] text-[#15803D] focus:border-[#16A34A]"
        >
          <option value="正常">正常</option>
          <option value="异常">异常</option>
        </select>
      );
    }

    return (
      <span
        className="inline-flex items-center px-2.5 py-0.5 rounded-[3px] border border-slate-200 bg-slate-50 text-[12px] font-medium text-slate-400 whitespace-nowrap"
        title="点击“开始”运行脚本检查"
      >
        待执行
      </span>
    );
  };

  const renderActionButtons = (task: ClosingTask) => {
    const hasChildren = (childrenByParent.get(task.id)?.length ?? 0) > 0;
    const isCompleted = task.status === TaskStatus.COMPLETED;
    const showExecutionButtons = !hasChildren && !isCompleted;
    const isAuto = formatTaskMode(task.operationMode) === '自动';
    const isRunning = Boolean(runningAutoTaskIds[task.id]);
    const isAbnormal = isAuto && task.autoStatus === '异常';

    const canStart = showExecutionButtons && !period.isArchived && !isRunning;

    const canComplete =
      showExecutionButtons &&
      !period.isArchived &&
      !isRunning &&
      (!isAuto ||
        (task.status === TaskStatus.IN_PROGRESS && task.autoStatus === '正常'));

    const sizeCls = 'h-7 px-2 text-[11px]';
    const completeSizeCls = 'h-7 px-2.5 text-[11px]';

    return (
      <div className="inline-flex items-center justify-end gap-1.5">
        {showExecutionButtons && (
          <>
            <button
              type="button"
              disabled={!canStart}
              onClick={() => onQuickStart(task.id)}
              className={`${sizeCls} border rounded-[2px] font-medium inline-flex items-center gap-1 transition-colors ${
                isRunning
                  ? 'border-[#7DD3FC] bg-[#E0F2FE] text-[#0369A1] cursor-not-allowed'
                  : canStart
                  ? isAbnormal
                    ? 'border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 cursor-pointer'
                    : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer'
                  : 'border-slate-200 bg-slate-50 text-slate-300 cursor-not-allowed'
              }`}
              title={
                isRunning
                  ? '脚本检查运行中'
                  : period.isArchived
                  ? '已归档期间不可操作'
                  : isAbnormal
                  ? '核对异常后点击开始再次运行脚本检查'
                  : task.status === TaskStatus.IN_PROGRESS
                  ? isAuto
                    ? '可再次点击开始重新运行脚本检查'
                    : '可再次点击开始重新触发执行'
                  : isAuto
                  ? '点击开始运行系统脚本检查'
                  : '以当前账号开始处理'
              }
            >
              {isRunning ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : isAbnormal && canStart ? (
                <RotateCw className="w-3 h-3 text-amber-600" />
              ) : (
                <Play
                  className={`w-3 h-3 ${
                    canStart ? 'text-[#0095C8]' : 'text-slate-300'
                  }`}
                />
              )}
              <span>{isRunning ? '检查中' : '开始'}</span>
            </button>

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
                  ? '当前状态异常，请先核对后点击“开始”再次运行检查'
                  : isAuto && task.status === TaskStatus.PENDING
                  ? '请先点击“开始”运行脚本检查'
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
        <div className="font-mono tabular-nums text-[12px] font-semibold text-slate-800">
          {isoDate}
        </div>
      </div>
    );
  };

  const rowPadding = compactMode ? 'py-2' : 'py-3';

  return (
    <div className="space-y-4">
      {/* Top Overview Panel */}
      <section className="bg-white border border-slate-200 rounded-[4px]">
        <div className="p-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100">
            <h1 className="text-[18px] font-semibold text-slate-900">
              月结事项执行工作台
            </h1>
            <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
              <div className="relative" ref={periodDropdownRef}>
                <button
                  type="button"
                  onClick={() => setPeriodDropdownOpen((o) => !o)}
                  className="h-8 px-3 border border-slate-200 rounded bg-white hover:bg-slate-50 text-[12px] text-slate-700 flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span className="text-slate-400">月结期间:</span>
                  <span className="font-medium text-slate-800 tabular-nums">
                    {period.periodLabel}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>
                {periodDropdownOpen && (
                  <div className="absolute left-0 sm:left-auto sm:right-0 mt-1 w-44 max-h-64 overflow-y-auto bg-white border border-slate-200 rounded shadow-lg py-1 z-40">
                    {dropdownPeriodOptions.map((opt) => (
                      <button
                        key={opt.periodId}
                        type="button"
                        onClick={() => {
                          onSelectPeriod(opt.periodId);
                          setPeriodDropdownOpen(false);
                        }}
                        className="w-full px-3 py-2 text-left text-[12px] hover:bg-slate-50 flex items-center justify-between cursor-pointer"
                      >
                        <span className="text-slate-800 font-medium tabular-nums">
                          {opt.periodLabel}
                        </span>
                        {opt.periodId === period.periodId && (
                          <Check className="w-3.5 h-3.5 text-[#0095C8]" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {!isHistoricalPeriod && !isChecklistEmpty && (
                <button
                  type="button"
                  onClick={onSyncConfigTemplate}
                  className="h-8 px-3 border border-slate-300 bg-white hover:bg-slate-50 text-slate-600 rounded-[3px] text-[12px] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  title="同步配置模版的事项内容并刷新工作台操作记录"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>同步配置模版</span>
                </button>
              )}

              {isFuturePeriod && (
                <button
                  type="button"
                  onClick={handleCreateChecklistClick}
                  className="h-8 px-3.5 bg-[#0095C8] hover:bg-[#007CA8] text-white rounded-[3px] text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>新增月结事项清单</span>
                </button>
              )}
            </div>
          </div>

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
              <div className="flex items-center gap-4 text-[12px] tabular-nums">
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
                  <span className="text-slate-600">可立即执行</span>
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
      <section className="bg-white border border-slate-200 rounded-[4px]">
        <div className="px-4 py-3 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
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
                aria-label="按业态筛选"
                value={businessFormatFilter}
                onChange={(e) =>
                  setBusinessFormatFilter(
                    e.target.value as ClosingEntityFormat | ''
                  )
                }
                className="h-8 px-2.5 text-[12px] bg-white border border-slate-200 rounded-[3px] text-slate-700 focus:outline-none focus:border-[#0095C8]"
              >
                <option value="">全部业态</option>
                {ENTITY_FORMAT_OPTIONS.map((fmt) => (
                  <option key={fmt} value={fmt}>
                    {fmt}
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

          {/* Search */}
          <div className="flex items-center gap-2.5">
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
          </div>
        </div>

        {/* High-Density Enterprise Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[1780px]">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-slate-200 text-[12px] font-semibold text-slate-600 text-center whitespace-nowrap">
                <th className="py-2.5 px-3 min-w-[56px] text-center whitespace-nowrap">序号</th>
                <th className="py-2.5 px-3 w-24 text-center whitespace-nowrap">任务编码</th>
                <th className="py-2.5 px-3 w-28 text-center whitespace-nowrap">月结日期</th>
                <th className="py-2.5 px-3 w-20 text-center whitespace-nowrap">截止时间</th>
                <th className="py-2.5 px-3 min-w-[60px] text-center whitespace-nowrap">模块</th>
                <th className="py-2.5 px-3 w-32 text-center whitespace-nowrap">业态</th>
                <th className="py-2.5 px-3 min-w-[230px] text-center whitespace-nowrap">月结事项</th>
                <th className="py-2.5 px-3 w-20 text-center whitespace-nowrap">任务方式</th>
                <th className="py-2.5 px-3 w-24 text-center whitespace-nowrap">状态</th>
                <th className="py-2.5 px-3 w-28 text-center whitespace-nowrap">前置任务状态</th>
                <th className="py-2.5 px-3 w-28 text-center whitespace-nowrap">前置任务项</th>
                <th className="py-2.5 px-3 min-w-[180px] text-center whitespace-nowrap">前置任务项名称</th>
                <th className="py-2.5 px-3 w-28 text-center whitespace-nowrap">执行状态</th>
                <th className="py-2.5 px-3 w-32 text-center whitespace-nowrap">执行人</th>
                <th className="py-2.5 px-3 w-40 text-center whitespace-nowrap">开始时间</th>
                <th className="py-2.5 px-3 w-40 text-center whitespace-nowrap">执行时间</th>
                <th className="py-2.5 px-3 w-48 text-center whitespace-nowrap">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {isChecklistEmpty ? (
                <tr>
                  <td colSpan={17} className="h-56 text-center align-middle">
                    <div className="text-[13px] text-slate-500">
                      当前「{period.periodLabel}」暂无月结事项执行清单，请点击右上角「新增月结事项清单」从配置页面导入
                    </div>
                  </td>
                </tr>
              ) : filteredParentTasks.length === 0 ? (
                <tr>
                  <td
                    colSpan={17}
                    className="py-12 text-center text-slate-500 text-[13px]"
                  >
                    <FileSpreadsheet className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <div>没有匹配当前筛选条件的月结事项</div>
                    <button
                      type="button"
                      onClick={() => {
                        setDateFilter('ALL');
                        onSelectModuleFilter('ALL');
                        setBusinessFormatFilter('');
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
                          className={`${rowPadding} px-3 text-center font-mono text-[12px] font-semibold text-slate-500 tabular-nums`}
                        >
                          {String(task.seq).padStart(2, '0')}
                        </td>
                        <td
                          className={`${rowPadding} px-3 font-mono text-[12px] font-semibold text-[#0095C8] tabular-nums whitespace-nowrap`}
                        >
                          {taskCode}
                        </td>
                        <td className={`${rowPadding} px-3`}>
                          {renderDateCell(task)}
                        </td>
                        <td
                          className={`${rowPadding} px-3 font-mono text-[12px] text-slate-700 tabular-nums whitespace-nowrap`}
                        >
                          {task.cutoffTime}
                        </td>
                        <td className={`${rowPadding} px-3 whitespace-nowrap`}>
                          <span className="font-mono text-[12px] font-semibold text-slate-800">
                            {task.module}
                          </span>
                        </td>
                        <td className={`${rowPadding} px-3 text-center whitespace-nowrap`}>
                          <span className="text-[12px] text-slate-700">
                            {task.businessFormat &&
                            (task.businessFormat as string) !== '全部'
                              ? task.businessFormat
                              : 'ALL'}
                          </span>
                        </td>
                        <td className={`${rowPadding} px-3`}>
                          <div className="flex items-start gap-1.5">
                            {hasChildren ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleExpandTask(task.id);
                                }}
                                className="mt-0.5 p-0.5 rounded hover:bg-slate-200/70 text-slate-500 hover:text-slate-800 transition-colors cursor-pointer shrink-0"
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
                                  <ChevronDown className="w-4 h-4 text-[#0095C8]" />
                                ) : (
                                  <ChevronRight className="w-4 h-4" />
                                )}
                              </button>
                            ) : (
                              <span className="w-5 shrink-0" />
                            )}
                            <div className="min-w-0">
                              <div className="font-medium text-slate-900 group-hover:text-[#0095C8] transition-colors">
                                {task.title}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td
                          className={`${rowPadding} px-3 text-[12px] font-medium whitespace-nowrap ${
                            taskMode === '自动'
                              ? 'text-[#0284C7]'
                              : taskMode === '半自动'
                              ? 'text-[#0F766E]'
                              : 'text-slate-700'
                          }`}
                        >
                          {taskMode}
                        </td>
                        <td className={`${rowPadding} px-3 whitespace-nowrap`}>
                          {renderAutoStatusCell(task)}
                        </td>
                        <td className={`${rowPadding} px-3`}>
                          {renderPredecessorStatusCell(task)}
                        </td>
                        <td className={`${rowPadding} px-3`}>
                          {renderPredecessorCodeCell(task)}
                        </td>
                        <td className={`${rowPadding} px-3`}>
                          {renderPredecessorNameCell(task)}
                        </td>
                        <td className={`${rowPadding} px-3`}>
                          {renderStatusCell(task)}
                        </td>
                        <td className={`${rowPadding} px-3 whitespace-nowrap`}>
                          {task.executedBy ? (
                            <div className="flex items-center gap-2">
                              <UserAvatar name={task.executedBy} size="sm" />
                              <span className="text-[12px] font-medium text-slate-800 truncate">
                                {task.executedBy}
                              </span>
                            </div>
                          ) : task.startedBy ? (
                            <div className="flex items-center gap-2">
                              <UserAvatar name={task.startedBy} size="sm" />
                              <span className="text-[12px] font-medium text-[#0095C8] truncate">
                                {task.startedBy}
                              </span>
                            </div>
                          ) : (
                            <span className="text-[12px] text-slate-600">
                              {task.wmOwner || '—'}
                            </span>
                          )}
                        </td>
                        <td
                          className={`${rowPadding} px-3 font-mono text-[12px] tabular-nums whitespace-nowrap`}
                        >
                          {task.startedAt ? (
                            <span className="text-slate-700">
                              {task.startedAt}
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td
                          className={`${rowPadding} px-3 font-mono text-[12px] tabular-nums whitespace-nowrap`}
                        >
                          {task.executedAt ? (
                            <span className="text-slate-800">
                              {task.executedAt}
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td
                          className={`${rowPadding} px-3 text-right whitespace-nowrap`}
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
                                className={`${rowPadding} px-3 text-center font-mono text-[12px] font-semibold text-slate-500 tabular-nums`}
                              >
                                {seqLabel}
                              </td>
                              <td
                                className={`${rowPadding} px-3 font-mono text-[12px] font-semibold text-[#0095C8] tabular-nums whitespace-nowrap`}
                              >
                                {childCode}
                              </td>
                              <td className={`${rowPadding} px-3`}>
                                {renderDateCell(child)}
                              </td>
                              <td
                                className={`${rowPadding} px-3 font-mono text-[12px] text-slate-700 tabular-nums whitespace-nowrap`}
                              >
                                {child.cutoffTime}
                              </td>
                              <td
                                className={`${rowPadding} px-3 whitespace-nowrap`}
                              >
                                <span className="font-mono text-[12px] font-semibold text-slate-800">
                                  {child.module}
                                </span>
                              </td>
                              <td
                                className={`${rowPadding} px-3 text-center whitespace-nowrap`}
                              >
                                <span className="text-[12px] text-slate-700">
                                  {child.businessFormat &&
                                  (child.businessFormat as string) !== '全部'
                                    ? child.businessFormat
                                    : 'ALL'}
                                </span>
                              </td>
                              <td
                                className={`${rowPadding} px-3 ${
                                  depth > 1 ? 'pl-14' : 'pl-9'
                                }`}
                              >
                                <div className="font-medium text-slate-900 group-hover:text-[#0095C8] transition-colors">
                                  {child.title}
                                </div>
                              </td>
                              <td
                                className={`${rowPadding} px-3 text-[12px] font-medium whitespace-nowrap ${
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
                                className={`${rowPadding} px-3 whitespace-nowrap`}
                              >
                                {renderAutoStatusCell(child)}
                              </td>
                              <td className={`${rowPadding} px-3`}>
                                {renderPredecessorStatusCell(child)}
                              </td>
                              <td className={`${rowPadding} px-3`}>
                                {renderPredecessorCodeCell(child)}
                              </td>
                              <td className={`${rowPadding} px-3`}>
                                {renderPredecessorNameCell(child)}
                              </td>
                              <td className={`${rowPadding} px-3`}>
                                {renderStatusCell(child)}
                              </td>
                              <td
                                className={`${rowPadding} px-3 whitespace-nowrap`}
                              >
                                {child.executedBy ? (
                                  <div className="flex items-center gap-2">
                                    <UserAvatar name={child.executedBy} size="sm" />
                                    <span className="text-[12px] font-medium text-slate-800 truncate">
                                      {child.executedBy}
                                    </span>
                                  </div>
                                ) : child.startedBy ? (
                                  <div className="flex items-center gap-2">
                                    <UserAvatar name={child.startedBy} size="sm" />
                                    <span className="text-[12px] font-medium text-[#0095C8] truncate">
                                      {child.startedBy}
                                    </span>
                                  </div>
                                ) : (
                                  <span className="text-[12px] text-slate-600">
                                    {child.wmOwner || '—'}
                                  </span>
                                )}
                              </td>
                              <td
                                className={`${rowPadding} px-3 font-mono text-[12px] tabular-nums whitespace-nowrap`}
                              >
                                {child.startedAt ? (
                                  <span className="text-slate-700">
                                    {child.startedAt}
                                  </span>
                                ) : (
                                  <span className="text-slate-400">—</span>
                                )}
                              </td>
                              <td
                                className={`${rowPadding} px-3 font-mono text-[12px] tabular-nums whitespace-nowrap`}
                              >
                                {child.executedAt ? (
                                  <span className="text-slate-800">
                                    {child.executedAt}
                                  </span>
                                ) : (
                                  <span className="text-slate-400">—</span>
                                )}
                              </td>
                              <td
                                className={`${rowPadding} px-3 text-right whitespace-nowrap`}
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
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-6">
                  <label className="block text-slate-600 font-medium mb-1">
                    月结期间 *
                  </label>
                  <input
                    required
                    type="month"
                    min={minFutureMonthId}
                    value={newPeriodId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNewPeriodId(val);
                      if (/^\d{4}-\d{2}$/.test(val)) {
                        setNewDateMapping(getDefaultDateMappingForPeriod(val));
                        setNewTemplateFormat(getTemplateFormatForPeriod(val));
                      }
                    }}
                    className="w-full h-9 px-3 font-mono tabular-nums border border-slate-300 rounded-[3px] focus:outline-none focus:border-[#0095C8]"
                  />
                </div>
                <div className="sm:col-span-6">
                  <div className="h-9 px-3 bg-[#F8FAFC] border border-slate-200 rounded-[3px] flex items-center justify-between">
                    <span className="text-slate-500">显示期间名称</span>
                    <span className="font-semibold text-slate-800 tabular-nums">
                      {newPeriodId ? formatPeriodLabel(newPeriodId) : '—'}
                    </span>
                  </div>
                </div>
              </div>

              {periodAlreadyExists && (
                <div className="px-3 py-2 bg-red-50 border border-red-200 rounded-[3px] text-[12px] text-[#DC2626] flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>
                    月结期间「{formatPeriodLabel(newPeriodId)}」已存在，请选择其他未来月份
                  </span>
                </div>
              )}

              {newPeriodId && newPeriodId <= currentMonthId && (
                <div className="px-3 py-2 bg-red-50 border border-red-200 rounded-[3px] text-[12px] text-[#DC2626] flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>仅支持为未来月结期间新增事项清单</span>
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-slate-700 font-semibold">
                    选择结账模版类型 *
                  </span>
                  <span className="text-[11px] text-slate-400">
                    可根据需要切换月结、季结或年结
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {BUSINESS_FORMATS.map((fmt) => {
                    const isSelected = newTemplateFormat === fmt.id;
                    const count = templateCountsByFormat[fmt.id] ?? 0;
                    return (
                      <button
                        key={fmt.id}
                        type="button"
                        onClick={() => setNewTemplateFormat(fmt.id)}
                        className={`px-3 py-2.5 rounded-[3px] border text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[#0095C8] bg-[#E6F7FC] text-[#0369A1]'
                            : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                        }`}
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
                          共 {count} 项事项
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
