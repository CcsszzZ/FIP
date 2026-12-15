import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Edit3,
  Check,
  X,
  Trash2,
  CheckSquare,
  Square,
  SlidersHorizontal,
} from 'lucide-react';
import {
  BusinessFormatId,
  ClosingEntityFormat,
  ClosingTask,
  FipModule,
  TaskStatus,
} from '../types/closing';
import {
  CLOSING_ROLES,
  ENTITY_FORMAT_OPTIONS,
  MODULE_LABELS,
} from '../data/closingTasks';
import { FormatTabsBar } from './FormatTabsBar';
import {
  getPhaseFromWorkdayLabel,
  WORKDAY_OPTIONS,
} from '../utils/dateMapping';
import { buildTaskCodeMap, formatTaskMode } from '../utils/taskCodes';

interface TaskConfigViewProps {
  tasks: ClosingTask[];
  activeFormat: BusinessFormatId;
  onSelectFormat: (format: BusinessFormatId) => void;
  compactMode: boolean;
  onUpdateTaskConfig: (taskId: string, patch: Partial<ClosingTask>) => void;
  onAddTask: (newTask: ClosingTask) => void;
  onDeleteTask: (taskId: string) => void;
  onBatchAssignOwner: (taskIds: string[], wmOwner: string) => void;
}

export const TaskConfigView: React.FC<TaskConfigViewProps> = ({
  tasks: allTasks,
  activeFormat,
  onSelectFormat,
  compactMode,
  onUpdateTaskConfig,
  onAddTask,
  onDeleteTask,
  onBatchAssignOwner,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [moduleFilter, setModuleFilter] = useState<FipModule | 'ALL'>('ALL');
  const [businessFormatFilter, setBusinessFormatFilter] = useState<
    ClosingEntityFormat | ''
  >('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Modal Form state
  const [editingTask, setEditingTask] = useState<ClosingTask | null>(null);
  const [isNewMode, setIsNewMode] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [roleSearchQuery, setRoleSearchQuery] = useState('');
  const [parentSearchQuery, setParentSearchQuery] = useState('');
  const [depSearchQuery, setDepSearchQuery] = useState('');

  const taskMap = useMemo(() => {
    const map = new Map<string, ClosingTask>();
    allTasks.forEach((t) => map.set(t.id, t));
    return map;
  }, [allTasks]);

  const taskCodeMap = useMemo(() => buildTaskCodeMap(allTasks), [allTasks]);

  const parentCandidates = useMemo(() => {
    return allTasks
      .filter((t) => !t.parentId)
      .sort((a, b) => a.seq - b.seq);
  }, [allTasks]);

  const normalizeEntityFormat = (
    fmt?: ClosingEntityFormat
  ): ClosingEntityFormat =>
    !fmt || (fmt as string) === '全部' ? 'ALL' : fmt;

  // Flat, equal-level list of all configurable tasks (including every sub-item)
  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allTasks.filter((t, idx) => {
      if (moduleFilter !== 'ALL' && t.module !== moduleFilter) return false;
      if (
        businessFormatFilter !== '' &&
        normalizeEntityFormat(t.businessFormat) !== businessFormatFilter
      ) {
        return false;
      }
      if (q) {
        const seqStr = String(idx + 1).padStart(2, '0');
        const parentTitle = t.parentId ? taskMap.get(t.parentId)?.title ?? '' : '';
        const hay = [
          seqStr,
          taskCodeMap.get(t.id) ?? '',
          normalizeEntityFormat(t.businessFormat),
          formatTaskMode(t.operationMode),
          t.title,
          t.module,
          t.workdayLabel,
          t.wmOwner,
          parentTitle,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    allTasks,
    moduleFilter,
    businessFormatFilter,
    searchQuery,
    taskMap,
    taskCodeMap,
  ]);

  const allFilteredSelected =
    filteredTasks.length > 0 &&
    filteredTasks.every((t) => selectedIds.includes(t.id));

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredTasks.map((t) => t.id));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleOpenNewModal = () => {
    const uniqueSuffix = Date.now().toString(36).slice(-4);
    const nextSeq = parentCandidates.reduce((max, t) => Math.max(max, t.seq), 0) + 1;
    setIsNewMode(true);
    setConfirmDeleteId(null);
    setRoleSearchQuery('');
    setParentSearchQuery('');
    setDepSearchQuery('');
    setEditingTask({
      id: `T-${String(nextSeq).padStart(2, '0')}-${uniqueSuffix}`,
      taskCode: '',
      businessFormat: 'ALL',
      parentId: null,
      seq: nextSeq,
      workdayLabel: 'D2',
      phase: 'D2',
      cutoffTime: '18:00',
      system: 'FIP',
      module: FipModule.SBL,
      moduleName: MODULE_LABELS[FipModule.SBL],
      title: '',
      description: '',
      checkpoint: '/',
      dependencyIds: [],
      dependencyLabel: '/',
      estimatedDuration: '30m',
      checkTools: '/',
      requiresLeadCheck: 'Y',
      operationMode: '手工',
      hardControl: 'N/A',
      wmTeam: 'GBS-System Maintenance',
      wmOwner: CLOSING_ROLES[0],
      status: TaskStatus.PENDING,
      executedBy: null,
      executedByRole: null,
      executedAt: null,
      startedBy: null,
      startedAt: null,
      remark: '',
      subChecks: [],
      history: [],
    });
  };

  const handleOpenEditModal = (task: ClosingTask) => {
    setIsNewMode(false);
    setConfirmDeleteId(null);
    setRoleSearchQuery('');
    setParentSearchQuery('');
    setDepSearchQuery('');
    setEditingTask({
      ...task,
      taskCode: task.taskCode ?? '',
      businessFormat: normalizeEntityFormat(task.businessFormat),
      dependencyIds: [...task.dependencyIds],
    });
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTask) return;
    if (!editingTask.title.trim()) return;

    const depNames = editingTask.dependencyIds
      .map((id) => taskMap.get(id)?.title)
      .filter(Boolean);

    const normalizedTask: ClosingTask = {
      ...editingTask,
      taskCode: (editingTask.taskCode ?? '').trim(),
      phase: getPhaseFromWorkdayLabel(editingTask.workdayLabel),
      moduleName: MODULE_LABELS[editingTask.module],
      dependencyLabel:
        editingTask.dependencyIds.length > 0
          ? depNames.join(' & ') || editingTask.dependencyLabel
          : '/',
    };

    if (isNewMode) {
      onAddTask(normalizedTask);
    } else {
      onUpdateTaskConfig(normalizedTask.id, normalizedTask);
    }
    setEditingTask(null);
  };

  const editingChildCount = useMemo(() => {
    if (!editingTask || isNewMode) return 0;
    return allTasks.filter((t) => t.parentId === editingTask.id).length;
  }, [editingTask, isNewMode, allTasks]);

  const editingDescendantIds = useMemo(() => {
    const result = new Set<string>();
    if (!editingTask || isNewMode) return result;
    const queue = [editingTask.id];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      for (const t of allTasks) {
        if (t.parentId === cur && !result.has(t.id)) {
          result.add(t.id);
          queue.push(t.id);
        }
      }
    }
    return result;
  }, [editingTask, isNewMode, allTasks]);

  const filteredParentCandidates = useMemo(() => {
    if (!editingTask) return [];
    const q = parentSearchQuery.trim().toLowerCase();
    const list = allTasks
      .map((t, idx) => ({
        task: t,
        displaySeq: String(idx + 1).padStart(2, '0'),
      }))
      .filter(
        ({ task }) =>
          task.id !== editingTask.id && !editingDescendantIds.has(task.id)
      );

    if (!q) return list;
    return list.filter(({ task, displaySeq }) =>
      `${displaySeq} ${task.taskCode ?? ''} ${task.module} ${task.title}`
        .toLowerCase()
        .includes(q)
    );
  }, [editingTask, allTasks, parentSearchQuery, editingDescendantIds]);

  const showNoneParentOption = useMemo(() => {
    const q = parentSearchQuery.trim().toLowerCase();
    if (!q) return true;
    return '无 独立顶级事项'.includes(q);
  }, [parentSearchQuery]);

  const filteredRoleCandidates = useMemo(() => {
    const baseRoles: string[] = [...CLOSING_ROLES];
    if (
      editingTask?.wmOwner &&
      !baseRoles.includes(editingTask.wmOwner)
    ) {
      baseRoles.push(editingTask.wmOwner);
    }
    const q = roleSearchQuery.trim().toLowerCase();
    if (!q) return baseRoles;
    return baseRoles.filter((role) => role.toLowerCase().includes(q));
  }, [editingTask?.wmOwner, roleSearchQuery]);

  const dependencyCandidates = useMemo(() => {
    if (!editingTask) return [];
    const q = depSearchQuery.trim().toLowerCase();
    const list = allTasks
      .map((t, idx) => ({
        task: t,
        displaySeq: String(idx + 1).padStart(2, '0'),
      }))
      .filter(({ task }) => task.id !== editingTask.id);

    if (!q) return list;
    return list.filter(({ task, displaySeq }) =>
      `${displaySeq} ${task.taskCode ?? ''} ${task.module} ${task.title}`
        .toLowerCase()
        .includes(q)
    );
  }, [editingTask, allTasks, depSearchQuery]);

  const rowPadding = compactMode ? 'py-2' : 'py-2.5';

  return (
    <div className="space-y-4">
      {/* Header Card with Multi-Format Tabs */}
      <section className="bg-white border border-slate-200 rounded-[4px] overflow-hidden">
        <FormatTabsBar
          activeFormat={activeFormat}
          onSelectFormat={(fmt) => {
            onSelectFormat(fmt);
            setSelectedIds([]);
          }}
        />
        <div className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h1 className="text-[18px] font-semibold text-slate-900">
            月结事项配置管理
          </h1>
          <button
            type="button"
            onClick={handleOpenNewModal}
            className="h-8 px-3.5 bg-[#0095C8] hover:bg-[#007CA8] text-white rounded-[3px] text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>新增月结事项</span>
          </button>
        </div>
      </section>

      {/* Configuration Table Card (Equal flat rows; stops at Person) */}
      <section className="bg-white border border-slate-200 rounded-[4px]">
        <div className="px-4 py-3 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" />
              <select
                aria-label="按模块筛选配置项"
                value={moduleFilter}
                onChange={(e) =>
                  setModuleFilter(e.target.value as FipModule | 'ALL')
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
                aria-label="按业态筛选配置项"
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
            </div>
            <span className="text-[12px] text-slate-500 tabular-nums hidden md:inline">
              {filteredTasks.length === allTasks.length
                ? `共 ${allTasks.length} 项配置任务`
                : `筛选出 ${filteredTasks.length} / ${allTasks.length} 项配置任务`}
            </span>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索编码、事项、模块、负责角色..."
              className="w-full h-8 pl-8 pr-3 text-[12px] bg-white border border-slate-200 rounded-[3px] focus:outline-none focus:border-[#0095C8]"
            />
          </div>
        </div>

        {selectedIds.length > 0 && (
          <div className="px-4 py-2 bg-[#F0F9FF] border-b border-sky-200 flex flex-wrap items-center justify-between gap-2 text-[12px]">
            <span className="text-slate-700 font-medium tabular-nums">
              已勾选 {selectedIds.length} 项配置（支持批量调整负责角色）
            </span>
            <div className="flex items-center gap-2">
              <select
                aria-label="批量指派负责角色"
                value=""
                onChange={(e) => {
                  if (!e.target.value) return;
                  onBatchAssignOwner(selectedIds, e.target.value);
                  setSelectedIds([]);
                }}
                className="h-7 px-2 bg-white border border-slate-300 rounded-[2px] text-[12px] text-slate-700 focus:outline-none focus:border-[#0095C8]"
              >
                <option value="">批量指派负责角色...</option>
                {CLOSING_ROLES.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="h-7 px-2.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-600 rounded-[2px] text-[11px] cursor-pointer"
              >
                取消选择
              </button>
            </div>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[1140px]">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-slate-200 text-[12px] font-semibold text-slate-600 text-center whitespace-nowrap">
                <th className="py-2.5 px-3 w-10 text-center whitespace-nowrap">
                  <button
                    type="button"
                    onClick={toggleSelectAll}
                    className="text-slate-400 hover:text-slate-700 cursor-pointer align-middle"
                    aria-label="全选"
                  >
                    {allFilteredSelected ? (
                      <CheckSquare className="w-4 h-4 text-[#0095C8]" />
                    ) : (
                      <Square className="w-4 h-4" />
                    )}
                  </button>
                </th>
                <th className="py-2.5 px-3 w-14 text-center whitespace-nowrap">序号</th>
                <th className="py-2.5 px-3 w-24 text-center whitespace-nowrap">任务编码</th>
                <th className="py-2.5 px-3 w-36 text-center whitespace-nowrap">工作日</th>
                <th className="py-2.5 px-3 w-24 text-center whitespace-nowrap">截止时间</th>
                <th className="py-2.5 px-3 w-24 text-center whitespace-nowrap">模块</th>
                <th className="py-2.5 px-3 w-36 text-center whitespace-nowrap">业态</th>
                <th className="py-2.5 px-3 min-w-[260px] text-center whitespace-nowrap">月结事项</th>
                <th className="py-2.5 px-3 w-24 text-center whitespace-nowrap">任务方式</th>
                <th className="py-2.5 px-3 w-48 text-center whitespace-nowrap">负责角色</th>
                <th className="py-2.5 px-3 w-24 text-center whitespace-nowrap">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[12px]">
              {filteredTasks.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-12 text-center text-slate-500 text-[13px]">
                    <div>没有匹配当前筛选条件的配置事项</div>
                    <button
                      type="button"
                      onClick={() => {
                        setModuleFilter('ALL');
                        setBusinessFormatFilter('');
                        setSearchQuery('');
                      }}
                      className="mt-2 text-[#0095C8] hover:underline text-[12px] cursor-pointer"
                    >
                      清除所有筛选条件
                    </button>
                  </td>
                </tr>
              ) : (
                filteredTasks.map((task, idx) => {
                  const displaySeq = String(idx + 1).padStart(2, '0');
                  const taskCode = taskCodeMap.get(task.id) || '—';
                  const isSelected = selectedIds.includes(task.id);
                  const taskMode = formatTaskMode(task.operationMode);

                  return (
                    <tr
                      key={task.id}
                      className={`transition-colors ${
                        isSelected ? 'bg-[#F0F9FF]' : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className={`${rowPadding} px-3 text-center`}>
                        <button
                          type="button"
                          onClick={() => toggleSelectOne(task.id)}
                          className="text-slate-400 hover:text-slate-700 cursor-pointer align-middle"
                          aria-label={`选择事项 ${displaySeq}`}
                        >
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4 text-[#0095C8]" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </button>
                      </td>
                      <td
                        className={`${rowPadding} px-3 text-center font-mono font-semibold text-slate-500 tabular-nums`}
                      >
                        {displaySeq}
                      </td>
                      <td
                        className={`${rowPadding} px-3 text-center font-mono font-semibold text-[#0095C8] tabular-nums whitespace-nowrap`}
                      >
                        {taskCode}
                      </td>
                      <td className={`${rowPadding} px-3 text-center whitespace-nowrap`}>
                        <span className="text-slate-700">{task.workdayLabel}</span>
                      </td>
                      <td
                        className={`${rowPadding} px-3 text-center font-mono tabular-nums text-slate-700 whitespace-nowrap`}
                      >
                        {task.cutoffTime}
                      </td>
                      <td className={`${rowPadding} px-3 text-center whitespace-nowrap`}>
                        <span className="font-mono font-semibold text-slate-800">
                          {task.module}
                        </span>
                      </td>
                      <td className={`${rowPadding} px-3 text-center whitespace-nowrap`}>
                        <span className="text-slate-700">
                          {normalizeEntityFormat(task.businessFormat)}
                        </span>
                      </td>
                      <td className={`${rowPadding} px-3`}>
                        <div className="font-medium text-slate-900">
                          {task.title}
                        </div>
                      </td>
                      <td className={`${rowPadding} px-3 text-center whitespace-nowrap`}>
                        <span
                          className={`font-medium ${
                            taskMode === '自动'
                              ? 'text-[#0284C7]'
                              : taskMode === '半自动'
                              ? 'text-[#0F766E]'
                              : 'text-slate-700'
                          }`}
                        >
                          {taskMode}
                        </span>
                      </td>
                      <td className={`${rowPadding} px-3 text-center whitespace-nowrap`}>
                        <span className="text-slate-800">
                          {task.wmOwner || '—'}
                        </span>
                      </td>
                      <td
                        className={`${rowPadding} px-3 text-right whitespace-nowrap`}
                      >
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(task)}
                          className="h-7 px-2.5 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 rounded-[2px] text-[11px] inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3 text-[#0095C8]" />
                          <span>配置</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Full Task Configuration Modal Form */}
      {editingTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={handleSaveModal}
            className="bg-white border border-slate-200 rounded-[4px] shadow-2xl w-full max-w-[760px] max-h-[90vh] flex flex-col"
          >
            <div className="px-6 py-4 border-b border-slate-200 bg-[#F8FAFC] flex items-center justify-between">
              <div>
                <h2 className="text-[16px] font-semibold text-slate-900">
                  {isNewMode
                    ? '新增月结事项配置'
                    : `编辑事项配置 · ${editingTask.title}`}
                </h2>
                <p className="text-[12px] text-slate-500 mt-0.5">
                  配置任务编码、负责角色、工作日与时间节点、父项归属及前置依赖关系
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingTask(null)}
                className="p-1.5 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5 text-[12px]">
              {/* Row 1: Independent Code & Title */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-4">
                  <label className="block text-slate-600 font-medium mb-1">
                    任务编码
                  </label>
                  <input
                    type="text"
                    value={editingTask.taskCode ?? ''}
                    onChange={(e) =>
                      setEditingTask({
                        ...editingTask,
                        taskCode: e.target.value,
                      })
                    }
                    placeholder="自主配置编码，如 SBL01"
                    className="w-full h-9 px-3 font-mono border border-slate-300 rounded-[3px] focus:outline-none focus:border-[#0095C8]"
                  />
                </div>
                <div className="sm:col-span-8">
                  <label className="block text-slate-600 font-medium mb-1">
                    月结事项名称 *
                  </label>
                  <input
                    required
                    type="text"
                    value={editingTask.title}
                    onChange={(e) =>
                      setEditingTask({ ...editingTask, title: e.target.value })
                    }
                    placeholder="例如：SBL期间打开"
                    className="w-full h-9 px-3 border border-slate-300 rounded-[3px] focus:outline-none focus:border-[#0095C8]"
                  />
                </div>
              </div>

              {/* Row 1b: Module, Entity Format, Workday & Cutoff */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-3">
                  <label className="block text-slate-600 font-medium mb-1">
                    模块
                  </label>
                  <select
                    value={editingTask.module}
                    onChange={(e) =>
                      setEditingTask({
                        ...editingTask,
                        module: e.target.value as FipModule,
                      })
                    }
                    className="w-full h-9 px-2.5 font-mono border border-slate-300 rounded-[3px] bg-white focus:outline-none focus:border-[#0095C8]"
                  >
                    {Object.values(FipModule).map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-slate-600 font-medium mb-1">
                    业态
                  </label>
                  <select
                    value={normalizeEntityFormat(editingTask.businessFormat)}
                    onChange={(e) =>
                      setEditingTask({
                        ...editingTask,
                        businessFormat: e.target.value as ClosingEntityFormat,
                      })
                    }
                    className="w-full h-9 px-2.5 border border-slate-300 rounded-[3px] bg-white focus:outline-none focus:border-[#0095C8]"
                  >
                    {ENTITY_FORMAT_OPTIONS.map((fmt) => (
                      <option key={fmt} value={fmt}>
                        {fmt}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-slate-600 font-medium mb-1">
                    工作日
                  </label>
                  <select
                    value={editingTask.workdayLabel}
                    onChange={(e) => {
                      const val = e.target.value;
                      setEditingTask({
                        ...editingTask,
                        workdayLabel: val,
                        phase: getPhaseFromWorkdayLabel(val),
                      });
                    }}
                    className="w-full h-9 px-2 border border-slate-300 rounded-[3px] bg-white focus:outline-none focus:border-[#0095C8]"
                  >
                    {WORKDAY_OPTIONS.map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-slate-600 font-medium mb-1">
                    截止时间
                  </label>
                  <input
                    type="text"
                    value={editingTask.cutoffTime}
                    onChange={(e) =>
                      setEditingTask({
                        ...editingTask,
                        cutoffTime: e.target.value,
                      })
                    }
                    placeholder="10:00"
                    className="w-full h-9 px-2.5 font-mono tabular-nums border border-slate-300 rounded-[3px] focus:outline-none focus:border-[#0095C8]"
                  />
                </div>
              </div>

              {/* Row 2: Duration & Task Mode */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-medium mb-1">
                    预计处理时间
                  </label>
                  <input
                    type="text"
                    value={editingTask.estimatedDuration}
                    onChange={(e) =>
                      setEditingTask({
                        ...editingTask,
                        estimatedDuration: e.target.value,
                      })
                    }
                    className="w-full h-9 px-3 font-mono border border-slate-300 rounded-[3px] focus:outline-none focus:border-[#0095C8]"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-medium mb-1">
                    任务方式
                  </label>
                  <select
                    value={formatTaskMode(editingTask.operationMode)}
                    onChange={(e) =>
                      setEditingTask({
                        ...editingTask,
                        operationMode: e.target.value,
                      })
                    }
                    className="w-full h-9 px-2.5 border border-slate-300 rounded-[3px] bg-white focus:outline-none focus:border-[#0095C8]"
                  >
                    <option value="自动">自动</option>
                    <option value="半自动">半自动</option>
                    <option value="手工">手工</option>
                  </select>
                </div>
              </div>

              {/* Grouped Relational Configurations: Parent, Prerequisites, Role */}
              <div className="space-y-4">
                {/* Parent Configuration (Supports 无 or searching existing tasks) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-slate-700 font-semibold">
                      父级事项配置 (
                      {editingTask.parentId && taskMap.get(editingTask.parentId)
                        ? `已选：${taskMap.get(editingTask.parentId)!.title}`
                        : '无'}
                      )
                    </label>
                    <input
                      type="text"
                      value={parentSearchQuery}
                      onChange={(e) => setParentSearchQuery(e.target.value)}
                      placeholder="搜索已有任务项..."
                      className="h-7 w-52 px-2.5 text-[11px] bg-white border border-slate-300 rounded-[3px] focus:outline-none focus:border-[#0095C8]"
                    />
                  </div>

                  {editingChildCount > 0 && (
                    <div className="px-3 py-1.5 bg-[#F8FAFC] border border-slate-200 rounded-[3px] text-[11px] text-slate-500">
                      当前事项下已有 {editingChildCount} 项子任务关联，可选择“无”保持独立顶级事项或检索挂载至其他任务项下。
                    </div>
                  )}

                  {editingTask.parentId && taskMap.get(editingTask.parentId) && (
                    <div className="flex flex-wrap gap-1.5 p-2 bg-[#F8FAFC] border border-slate-200 rounded-[3px]">
                      {(() => {
                        const parent = taskMap.get(editingTask.parentId!)!;
                        return (
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-white border border-slate-200 rounded-[2px] text-[11px] text-slate-700">
                            <span className="font-mono font-semibold text-slate-600">
                              {parent.module}
                            </span>
                            <span className="max-w-[320px] truncate">
                              {parent.title}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setEditingTask({
                                  ...editingTask,
                                  parentId: null,
                                })
                              }
                              className="text-slate-400 hover:text-[#DC2626] cursor-pointer"
                              aria-label={`移除父级事项 ${parent.title}`}
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        );
                      })()}
                    </div>
                  )}

                  <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-[3px] divide-y divide-slate-100">
                    {showNoneParentOption && (
                      <button
                        type="button"
                        onClick={() =>
                          setEditingTask({
                            ...editingTask,
                            parentId: null,
                          })
                        }
                        className={`w-full px-3 py-1.5 text-left hover:bg-slate-50 flex items-center gap-2 cursor-pointer ${
                          editingTask.parentId === null ? 'bg-[#F0F9FF]/70' : ''
                        }`}
                      >
                        {editingTask.parentId === null ? (
                          <CheckSquare className="w-3.5 h-3.5 text-[#0095C8] shrink-0" />
                        ) : (
                          <Square className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                        )}
                        <span className="font-medium text-slate-800">无</span>
                        <span className="text-[11px] text-slate-400">
                          （无父级事项，作为独立顶级事项）
                        </span>
                      </button>
                    )}

                    {filteredParentCandidates.map(
                      ({ task: candidate, displaySeq }) => {
                        const checked = editingTask.parentId === candidate.id;
                        return (
                          <button
                            key={candidate.id}
                            type="button"
                            onClick={() =>
                              setEditingTask({
                                ...editingTask,
                                parentId: checked ? null : candidate.id,
                              })
                            }
                            className={`w-full px-3 py-1.5 text-left hover:bg-slate-50 flex items-center gap-2 cursor-pointer ${
                              checked ? 'bg-[#F0F9FF]/70' : ''
                            }`}
                          >
                            {checked ? (
                              <CheckSquare className="w-3.5 h-3.5 text-[#0095C8] shrink-0" />
                            ) : (
                              <Square className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                            )}
                            <span className="font-mono text-slate-400 tabular-nums shrink-0">
                              #{displaySeq}
                            </span>
                            <span className="font-mono font-semibold text-slate-700 shrink-0">
                              {candidate.module}
                            </span>
                            <span className="text-slate-800 truncate">
                              {candidate.title}
                            </span>
                          </button>
                        );
                      }
                    )}

                    {!showNoneParentOption &&
                      filteredParentCandidates.length === 0 && (
                        <div className="px-3 py-4 text-center text-[11px] text-slate-400">
                          未找到匹配的已有任务项
                        </div>
                      )}
                  </div>
                </div>

                {/* Prerequisite Dependencies Configuration */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-slate-700 font-semibold">
                      前置依赖项配置 ({editingTask.dependencyIds.length} 项已选)
                    </label>
                    <input
                      type="text"
                      value={depSearchQuery}
                      onChange={(e) => setDepSearchQuery(e.target.value)}
                      placeholder="搜索前置事项..."
                      className="h-7 w-52 px-2.5 text-[11px] bg-white border border-slate-300 rounded-[3px] focus:outline-none focus:border-[#0095C8]"
                    />
                  </div>

                  {editingTask.dependencyIds.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 p-2 bg-[#F8FAFC] border border-slate-200 rounded-[3px]">
                      {editingTask.dependencyIds.map((depId) => {
                        const dep = taskMap.get(depId);
                        if (!dep) return null;
                        return (
                          <span
                            key={depId}
                            className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-white border border-slate-200 rounded-[2px] text-[11px] text-slate-700"
                          >
                            <span className="font-mono font-semibold text-slate-600">
                              {dep.module}
                            </span>
                            <span className="max-w-[200px] truncate">
                              {dep.title}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setEditingTask({
                                  ...editingTask,
                                  dependencyIds: editingTask.dependencyIds.filter(
                                    (id) => id !== depId
                                  ),
                                })
                              }
                              className="text-slate-400 hover:text-[#DC2626] cursor-pointer"
                              aria-label={`移除前置依赖 ${dep.title}`}
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  )}

                  <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-[3px] divide-y divide-slate-100">
                    {dependencyCandidates.map(({ task: candidate, displaySeq }) => {
                      const checked = editingTask.dependencyIds.includes(
                        candidate.id
                      );
                      return (
                        <button
                          key={candidate.id}
                          type="button"
                          onClick={() => {
                            const nextIds = checked
                              ? editingTask.dependencyIds.filter(
                                  (id) => id !== candidate.id
                                )
                              : [...editingTask.dependencyIds, candidate.id];
                            setEditingTask({
                              ...editingTask,
                              dependencyIds: nextIds,
                            });
                          }}
                          className={`w-full px-3 py-1.5 text-left hover:bg-slate-50 flex items-center gap-2 cursor-pointer ${
                            checked ? 'bg-[#F0F9FF]/70' : ''
                          }`}
                        >
                          {checked ? (
                            <CheckSquare className="w-3.5 h-3.5 text-[#0095C8] shrink-0" />
                          ) : (
                            <Square className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                          )}
                          <span className="font-mono text-slate-400 tabular-nums shrink-0">
                            #{displaySeq}
                          </span>
                          <span className="font-mono font-semibold text-slate-700 shrink-0">
                            {candidate.module}
                          </span>
                          <span className="text-slate-800 truncate">
                            {candidate.title}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Responsible Role Configuration */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-slate-700 font-semibold">
                      负责角色配置 (
                      {editingTask.wmOwner
                        ? `已选：${editingTask.wmOwner}`
                        : '未选择'}
                      )
                    </label>
                    <input
                      type="text"
                      value={roleSearchQuery}
                      onChange={(e) => setRoleSearchQuery(e.target.value)}
                      placeholder="搜索负责角色..."
                      className="h-7 w-52 px-2.5 text-[11px] bg-white border border-slate-300 rounded-[3px] focus:outline-none focus:border-[#0095C8]"
                    />
                  </div>

                  {editingTask.wmOwner && (
                    <div className="flex flex-wrap gap-1.5 p-2 bg-[#F8FAFC] border border-slate-200 rounded-[3px]">
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-white border border-slate-200 rounded-[2px] text-[11px] text-slate-700">
                        <span className="font-medium text-slate-700">
                          {editingTask.wmOwner}
                        </span>
                      </span>
                    </div>
                  )}

                  <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-[3px] divide-y divide-slate-100">
                    {filteredRoleCandidates.map((role) => {
                      const checked = editingTask.wmOwner === role;
                      return (
                        <button
                          key={role}
                          type="button"
                          onClick={() =>
                            setEditingTask({ ...editingTask, wmOwner: role })
                          }
                          className={`w-full px-3 py-1.5 text-left hover:bg-slate-50 flex items-center gap-2 cursor-pointer ${
                            checked ? 'bg-[#F0F9FF]/70' : ''
                          }`}
                        >
                          {checked ? (
                            <CheckSquare className="w-3.5 h-3.5 text-[#0095C8] shrink-0" />
                          ) : (
                            <Square className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                          )}
                          <span className="text-slate-800">{role}</span>
                        </button>
                      );
                    })}

                    {filteredRoleCandidates.length === 0 && (
                      <div className="px-3 py-4 text-center text-[11px] text-slate-400">
                        未找到匹配的负责角色
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Description (Placed Last) */}
              <div>
                <label className="block text-slate-600 font-medium mb-1">
                  事项详细内容
                </label>
                <textarea
                  rows={2}
                  value={editingTask.description}
                  onChange={(e) =>
                    setEditingTask({
                      ...editingTask,
                      description: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-[3px] focus:outline-none focus:border-[#0095C8]"
                />
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3.5 border-t border-slate-200 bg-[#F8FAFC] flex items-center justify-between gap-3">
              <div>
                {!isNewMode &&
                  (confirmDeleteId === editingTask.id ? (
                    <div className="flex items-center gap-2">
                      <span className="text-[12px] text-[#DC2626] font-medium">
                        {editingChildCount > 0
                          ? `将同步删除 ${editingChildCount} 项关联细项，确认？`
                          : '确认删除该配置项？'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteTask(editingTask.id);
                          setEditingTask(null);
                        }}
                        className="h-8 px-2.5 bg-[#DC2626] text-white rounded-[3px] text-[12px] cursor-pointer"
                      >
                        确认删除
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="h-8 px-2.5 border border-slate-300 bg-white text-slate-600 rounded-[3px] text-[12px] cursor-pointer"
                      >
                        取消
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(editingTask.id)}
                      className="h-8 px-3 border border-slate-300 bg-white hover:bg-red-50 hover:border-red-200 text-[#DC2626] rounded-[3px] text-[12px] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>删除事项</span>
                    </button>
                  ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingTask(null)}
                  className="h-8 px-3.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 rounded-[3px] text-[12px] cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="h-8 px-4 bg-[#0095C8] hover:bg-[#007CA8] text-white rounded-[3px] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>保存配置</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
