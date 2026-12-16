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
  UploadCloud,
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
  TASK_EXECUTOR_SCRIPTS,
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
  unpublishedFormats: Record<BusinessFormatId, boolean>;
  onPublishTemplate: (format: BusinessFormatId) => void;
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
  unpublishedFormats,
  onPublishTemplate,
  onUpdateTaskConfig,
  onAddTask,
  onDeleteTask,
  onBatchAssignOwner,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [moduleFilter, setModuleFilter] = useState<FipModule | 'ALL'>('ALL');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Modal Form state
  const [editingTask, setEditingTask] = useState<ClosingTask | null>(null);
  const [isNewMode, setIsNewMode] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [roleSearchQuery, setRoleSearchQuery] = useState('');
  const [parentCodeInput, setParentCodeInput] = useState('');
  const [parentCodeError, setParentCodeError] = useState<string | null>(null);
  const [executorError, setExecutorError] = useState<string | null>(null);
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
      if (q) {
        const seqStr = String(idx + 1).padStart(2, '0');
        const parentTitle = t.parentId ? taskMap.get(t.parentId)?.title ?? '' : '';
        const hay = [
          seqStr,
          taskCodeMap.get(t.id) ?? '',
          formatTaskMode(t.operationMode),
          t.executorScript ?? '',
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
  }, [allTasks, moduleFilter, searchQuery, taskMap, taskCodeMap]);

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
    setParentCodeInput('');
    setParentCodeError(null);
    setExecutorError(null);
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
      executorScript: '',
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
    setParentCodeInput(task.parentId ? taskCodeMap.get(task.parentId) ?? '' : '');
    setParentCodeError(null);
    setExecutorError(null);
    setDepSearchQuery('');
    setEditingTask({
      ...task,
      taskCode: task.taskCode ?? '',
      executorScript:
        formatTaskMode(task.operationMode) === '自动'
          ? task.executorScript ?? ''
          : '',
      businessFormat: normalizeEntityFormat(task.businessFormat),
      dependencyIds: [...task.dependencyIds],
    });
  };

  const editingChildCount = useMemo(() => {
    if (!editingTask || isNewMode) return 0;
    return allTasks.filter((t) => t.parentId === editingTask.id).length;
  }, [editingTask, isNewMode, allTasks]);

  const topLevelCodeOptions = useMemo(() => {
    return allTasks
      .filter((t) => !t.parentId && t.id !== editingTask?.id)
      .map((t) => ({
        task: t,
        code: (taskCodeMap.get(t.id) ?? '').trim(),
      }))
      .filter((item) => item.code !== '');
  }, [allTasks, editingTask?.id, taskCodeMap]);

  const parentResolution = useMemo<{
    parentId: string | null;
    matchedTask?: ClosingTask;
    matchedCode?: string;
    error?: string;
  }>(() => {
    const trimmed = parentCodeInput.trim();
    if (!trimmed) {
      return { parentId: null };
    }
    if (editingChildCount > 0) {
      return {
        parentId: null,
        error: `当前事项已关联 ${editingChildCount} 项子项，不可再设为其他事项的子项`,
      };
    }

    const lower = trimmed.toLowerCase();
    const matched =
      allTasks.find((t) => (taskCodeMap.get(t.id) ?? '').trim() === trimmed) ??
      allTasks.find(
        (t) => (taskCodeMap.get(t.id) ?? '').trim().toLowerCase() === lower
      );

    if (!matched) {
      return {
        parentId: null,
        error: `未找到编码为「${trimmed}」的一级父项，请核对编码或留空作为父项`,
      };
    }
    if (editingTask && matched.id === editingTask.id) {
      return {
        parentId: null,
        error: '不能填写当前事项自身的编码作为父级事项',
      };
    }
    if (matched.parentId) {
      return {
        parentId: null,
        error: `「${trimmed}」为二级子项编码，父级事项配置仅支持填写一级父项编码`,
      };
    }

    return {
      parentId: matched.id,
      matchedTask: matched,
      matchedCode: taskCodeMap.get(matched.id) ?? trimmed,
    };
  }, [parentCodeInput, editingChildCount, allTasks, taskCodeMap, editingTask]);

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTask) return;
    if (!editingTask.title.trim()) return;

    const mode = formatTaskMode(editingTask.operationMode);
    if (mode === '自动' && !(editingTask.executorScript ?? '').trim()) {
      setExecutorError('任务执行方式为自动时，事项执行器为必填项');
      return;
    }

    if (parentResolution.error) {
      setParentCodeError(parentResolution.error);
      return;
    }

    const depNames = editingTask.dependencyIds
      .map((id) => taskMap.get(id)?.title)
      .filter(Boolean);

    const normalizedTask: ClosingTask = {
      ...editingTask,
      taskCode: (editingTask.taskCode ?? '').trim(),
      parentId: parentResolution.parentId,
      executorScript:
        mode === '自动' ? (editingTask.executorScript ?? '').trim() : '',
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
    <div className="flex-1 min-h-0 flex flex-col gap-4">
      {/* Header Card with Multi-Format Tabs */}
      <section className="bg-white border border-slate-200 rounded-[4px] overflow-hidden shrink-0">
        <FormatTabsBar
          activeFormat={activeFormat}
          onSelectFormat={(fmt) => {
            onSelectFormat(fmt);
            setSelectedIds([]);
          }}
          unpublishedFormats={unpublishedFormats}
        />
        <div className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[18px] font-semibold text-slate-900">
              月结事项配置管理
            </h1>
            {unpublishedFormats[activeFormat] && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[3px] border border-amber-200 bg-amber-50 text-[12px] font-medium text-amber-800">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                <span>当前模版处于编辑中，请点击右侧「发布」后方可在执行页使用</span>
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={handleOpenNewModal}
              className="h-8 px-3.5 bg-[#0095C8] hover:bg-[#007CA8] text-white rounded-[3px] text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>新增事项</span>
            </button>
            <button
              type="button"
              disabled={!unpublishedFormats[activeFormat]}
              onClick={() => onPublishTemplate(activeFormat)}
              className={`h-8 px-3.5 rounded-[3px] text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                unpublishedFormats[activeFormat]
                  ? 'bg-[#16A34A] hover:bg-[#15803D] text-white cursor-pointer'
                  : 'border border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
              }`}
              title={
                unpublishedFormats[activeFormat]
                  ? '发布当前配置模版，发布后可在执行页配置与同步'
                  : '当前配置模版已发布'
              }
            >
              <UploadCloud className="w-3.5 h-3.5" />
              <span>发布</span>
            </button>
          </div>
        </div>
      </section>

      {/* Configuration Table Card (Equal flat rows; stops at Person) */}
      <section className="bg-white border border-slate-200 rounded-[4px] flex-1 min-h-[360px] flex flex-col overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shrink-0">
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
          <div className="px-4 py-2 bg-[#F0F9FF] border-b border-sky-200 flex flex-wrap items-center justify-between gap-2 text-[12px] shrink-0">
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

        <div className="flex-1 min-h-0 overflow-auto">
          <table className="w-full text-left border-collapse min-w-[1200px]">
            <thead className="sticky top-0 z-20 bg-[#F8FAFC]">
              <tr className="bg-[#F8FAFC] text-[12px] font-semibold text-slate-600 text-center whitespace-nowrap">
                <th className="py-2.5 px-3 w-10 text-center whitespace-nowrap bg-[#F8FAFC] shadow-[inset_0_-1px_0_0_#e2e8f0]">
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
                <th className="py-2.5 px-3 w-14 text-center whitespace-nowrap bg-[#F8FAFC] shadow-[inset_0_-1px_0_0_#e2e8f0]">序号</th>
                <th className="py-2.5 px-3 w-24 text-center whitespace-nowrap bg-[#F8FAFC] shadow-[inset_0_-1px_0_0_#e2e8f0]">任务编码</th>
                <th className="py-2.5 px-3 w-36 text-center whitespace-nowrap bg-[#F8FAFC] shadow-[inset_0_-1px_0_0_#e2e8f0]">工作日</th>
                <th className="py-2.5 px-3 w-24 text-center whitespace-nowrap bg-[#F8FAFC] shadow-[inset_0_-1px_0_0_#e2e8f0]">截止时间</th>
                <th className="py-2.5 px-3 w-24 text-center whitespace-nowrap bg-[#F8FAFC] shadow-[inset_0_-1px_0_0_#e2e8f0]">模块</th>
                <th className="py-2.5 px-3 min-w-[260px] text-center whitespace-nowrap bg-[#F8FAFC] shadow-[inset_0_-1px_0_0_#e2e8f0]">月结事项</th>
                <th className="py-2.5 px-3 w-28 text-center whitespace-nowrap bg-[#F8FAFC] shadow-[inset_0_-1px_0_0_#e2e8f0]">任务执行方式</th>
                <th className="py-2.5 px-3 min-w-[200px] text-center whitespace-nowrap bg-[#F8FAFC] shadow-[inset_0_-1px_0_0_#e2e8f0]">事项执行器</th>
                <th className="py-2.5 px-3 w-48 text-center whitespace-nowrap bg-[#F8FAFC] shadow-[inset_0_-1px_0_0_#e2e8f0]">负责角色</th>
                <th className="py-2.5 px-3 w-24 text-center whitespace-nowrap bg-[#F8FAFC] shadow-[inset_0_-1px_0_0_#e2e8f0]">操作</th>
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
                        {task.executorScript ? (
                          <span className="text-slate-700 font-medium">
                            {task.executorScript}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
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
                  {isNewMode ? '新增事项配置' : '编辑事项'}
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

              {/* Row 2: Task Mode & Task Executor */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-medium mb-1">
                    任务执行方式
                  </label>
                  <select
                    value={formatTaskMode(editingTask.operationMode)}
                    onChange={(e) => {
                      const nextMode = e.target.value;
                      setExecutorError(null);
                      setEditingTask({
                        ...editingTask,
                        operationMode: nextMode,
                        executorScript:
                          nextMode === '自动'
                            ? editingTask.executorScript ?? ''
                            : '',
                      });
                    }}
                    className="w-full h-9 px-2.5 border border-slate-300 rounded-[3px] bg-white focus:outline-none focus:border-[#0095C8]"
                  >
                    <option value="自动">自动</option>
                    <option value="半自动">半自动</option>
                    <option value="手工">手工</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-600 font-medium mb-1">
                    事项执行器
                    {formatTaskMode(editingTask.operationMode) === '自动' && (
                      <span className="text-[#DC2626] ml-0.5">*</span>
                    )}
                  </label>
                  <select
                    required={
                      formatTaskMode(editingTask.operationMode) === '自动'
                    }
                    disabled={
                      formatTaskMode(editingTask.operationMode) !== '自动'
                    }
                    value={
                      formatTaskMode(editingTask.operationMode) === '自动'
                        ? editingTask.executorScript ?? ''
                        : ''
                    }
                    onChange={(e) => {
                      setExecutorError(null);
                      setEditingTask({
                        ...editingTask,
                        executorScript: e.target.value,
                      });
                    }}
                    className={`w-full h-9 px-2.5 border rounded-[3px] focus:outline-none ${
                      formatTaskMode(editingTask.operationMode) !== '自动'
                        ? 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
                        : executorError
                        ? 'border-[#DC2626] bg-white focus:border-[#DC2626]'
                        : 'border-slate-300 bg-white focus:border-[#0095C8]'
                    }`}
                  >
                    <option value="">
                      {formatTaskMode(editingTask.operationMode) === '自动'
                        ? '请选择事项执行器...'
                        : '仅“自动”任务需配置事项执行器'}
                    </option>
                    {TASK_EXECUTOR_SCRIPTS.map((script) => (
                      <option key={script} value={script}>
                        {script}
                      </option>
                    ))}
                    {editingTask.executorScript &&
                      !(TASK_EXECUTOR_SCRIPTS as readonly string[]).includes(
                        editingTask.executorScript
                      ) && (
                        <option value={editingTask.executorScript}>
                          {editingTask.executorScript}
                        </option>
                      )}
                  </select>
                  {executorError && (
                    <p className="mt-1 text-[11px] text-[#DC2626]">
                      {executorError}
                    </p>
                  )}
                </div>
              </div>

              {/* Grouped Relational Configurations: Parent, Prerequisites, Role */}
              <div className="space-y-4">
                {/* Parent Configuration (Text input: blank = parent, 1st-level code = child) */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="parent-task-code-input"
                    className="block text-slate-700 font-semibold"
                  >
                    父级事项配置
                  </label>
                  <input
                    id="parent-task-code-input"
                    type="text"
                    list="parent-task-code-options"
                    value={parentCodeInput}
                    onChange={(e) => {
                      setParentCodeInput(e.target.value);
                      setParentCodeError(null);
                    }}
                    placeholder="留空则作为父项；填写一级任务编码（如 SBL01）则作为子项"
                    className={`w-full h-9 px-3 font-mono border rounded-[3px] focus:outline-none ${
                      parentCodeError
                        ? 'border-[#DC2626] focus:border-[#DC2626]'
                        : 'border-slate-300 focus:border-[#0095C8]'
                    }`}
                  />
                  <datalist id="parent-task-code-options">
                    {topLevelCodeOptions.map(({ task, code }) => (
                      <option key={task.id} value={code}>
                        {`${code} · ${task.title}`}
                      </option>
                    ))}
                  </datalist>
                  {parentCodeError ? (
                    <p className="text-[11px] text-[#DC2626]">
                      {parentCodeError}
                    </p>
                  ) : !parentCodeInput.trim() ? (
                    <p className="text-[11px] text-slate-500">
                      当前为空白，保存后将作为独立父项（一级事项）
                    </p>
                  ) : parentResolution.matchedTask ? (
                    <p className="text-[11px] text-[#0095C8] font-medium">
                      已匹配父项：{parentResolution.matchedCode} ·{' '}
                      {parentResolution.matchedTask.title}（保存后将作为其子项）
                    </p>
                  ) : (
                    <p className="text-[11px] text-[#D97706]">
                      {parentResolution.error}
                    </p>
                  )}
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
