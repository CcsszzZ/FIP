import React, { useMemo, useRef, useState } from 'react';
import {
  X,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ArrowUpRight,
  Upload,
  Paperclip,
  Trash2,
  Download,
  Loader2,
  Play,
  RotateCw,
  History,
} from 'lucide-react';
import {
  AutoTaskHealthStatus,
  ClosingDateMapping,
  ClosingPeriodData,
  ClosingTask,
  ExecutionHistoryEntry,
  Operator,
  TaskAttachment,
  TaskStatus,
} from '../types/closing';
import { BUSINESS_FORMATS } from '../data/closingTasks';
import {
  formatWeekdayShort,
  getTemplateFormatForPeriod,
  resolveTaskNormalDate,
} from '../utils/dateMapping';
import { buildTaskCodeMap, formatTaskMode } from '../utils/taskCodes';

interface TaskDetailDrawerProps {
  task: ClosingTask | null;
  allTasks: ClosingTask[];
  periodId: string;
  periodLabel: string;
  allPeriods: ClosingPeriodData[];
  dateMapping: ClosingDateMapping;
  currentOperator: Operator;
  isArchived: boolean;
  isRunningAuto?: boolean;
  onClose: () => void;
  onSelectTask: (taskId: string) => void;
  onStartTask: (taskId: string) => void;
  onCompleteTask: (taskId: string) => void;
  onUpdateAutoStatus: (taskId: string, autoStatus: AutoTaskHealthStatus) => void;
  onUploadAttachments: (taskId: string, attachments: TaskAttachment[]) => void;
  onDeleteAttachment: (taskId: string, attachmentId: string) => void;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatNow(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(
    now.getDate()
  )} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}

export const TaskDetailDrawer: React.FC<TaskDetailDrawerProps> = ({
  task,
  allTasks,
  periodId,
  periodLabel,
  allPeriods,
  dateMapping,
  currentOperator,
  isArchived,
  isRunningAuto = false,
  onClose,
  onSelectTask,
  onStartTask,
  onCompleteTask,
  onUpdateAutoStatus,
  onUploadAttachments,
  onDeleteAttachment,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const taskCodeMap = useMemo(() => buildTaskCodeMap(allTasks), [allTasks]);

  if (!task) return null;

  const taskCode = taskCodeMap.get(task.id) ?? '';
  const parentTask = task.parentId
    ? allTasks.find((t) => t.id === task.parentId) ?? null
    : null;

  const childTasks = allTasks
    .filter((t) => t.parentId === task.id)
    .sort((a, b) => a.seq - b.seq);

  const dependencyTasks = task.dependencyIds
    .map((id) => allTasks.find((t) => t.id === id))
    .filter((t): t is ClosingTask => Boolean(t));

  const uncompletedDeps = dependencyTasks.filter(
    (d) => d.status !== TaskStatus.COMPLETED
  );

  const checkedCount = childTasks.filter(
    (c) => c.status === TaskStatus.COMPLETED
  ).length;
  const attachments = task.attachments ?? [];

  const normalDate = resolveTaskNormalDate(task, dateMapping);
  const weekday = formatWeekdayShort(normalDate);

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || isArchived) return;
    const files = Array.from(fileList);
    const nowTs = formatNow();

    const readOne = (file: File): Promise<TaskAttachment> => {
      return new Promise((resolve) => {
        const base: TaskAttachment = {
          id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: file.name,
          size: file.size,
          type: file.type || 'application/octet-stream',
          uploadedBy: currentOperator.name,
          uploadedAt: nowTs,
        };
        if (file.size <= 512 * 1024) {
          const reader = new FileReader();
          reader.onload = () => {
            resolve({
              ...base,
              dataUrl:
                typeof reader.result === 'string' ? reader.result : undefined,
            });
          };
          reader.onerror = () => resolve(base);
          reader.readAsDataURL(file);
        } else {
          resolve(base);
        }
      });
    };

    const parsed = await Promise.all(files.map(readOne));
    onUploadAttachments(task.id, parsed);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const displaySeq = parentTask
    ? `#${String(parentTask.seq).padStart(2, '0')}.${task.seq}`
    : `#${String(task.seq).padStart(2, '0')}`;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[1px]">
      <div
        className="w-full max-w-[680px] bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col"
        role="dialog"
        aria-modal="true"
        aria-label={`月结事项详情: ${task.title}`}
      >
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4 bg-[#F8FAFC] shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[12px] text-slate-500 mb-1">
              <span className="font-mono font-semibold text-[#0095C8] tabular-nums">
                {displaySeq}
              </span>
              {taskCode && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono font-semibold text-[#0095C8] tabular-nums">
                    {taskCode}
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="font-mono font-medium text-slate-700">
                {task.system} / {task.module} ({task.moduleName})
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-slate-700">
                {normalDate} {weekday ? `(${weekday})` : ''}
              </span>
              <span aria-hidden="true">·</span>
              <span>{task.workdayLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">截止 {task.cutoffTime}</span>
            </div>
            <h2 className="text-[17px] font-semibold text-slate-900 leading-snug">
              {task.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer shrink-0"
            aria-label="关闭详情抽屉"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Compact Status Bar */}
          <section className="border border-slate-200 rounded bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {task.status === TaskStatus.COMPLETED && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[3px] border border-[#A7F3D0] bg-[#ECFDF5] text-[12px] font-semibold text-[#15803D]">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A]" />
                  <span>已完成</span>
                </span>
              )}
              {task.status === TaskStatus.IN_PROGRESS && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[3px] border border-[#7DD3FC] bg-[#E0F2FE] text-[12px] font-semibold text-[#0369A1]">
                  <Clock className="w-3.5 h-3.5 text-[#0284C7]" />
                  <span>进行中</span>
                </span>
              )}
              {task.status === TaskStatus.PENDING && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[3px] border border-slate-300 bg-slate-100 text-[12px] font-semibold text-slate-700">
                  <Clock className="w-3.5 h-3.5 text-slate-500" />
                  <span>{uncompletedDeps.length > 0 ? '前置阻塞' : '待执行'}</span>
                </span>
              )}

              {childTasks.length > 0 ? (
                <span className="text-[11px] text-slate-500">
                  状态随子项执行进度自动同步
                </span>
              ) : (
                <>
                  {!isArchived &&
                    task.status !== TaskStatus.COMPLETED &&
                    (isRunningAuto ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[3px] border border-[#7DD3FC] bg-[#E0F2FE] text-[12px] font-semibold text-[#0369A1]">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>脚本运行检查中...</span>
                      </span>
                    ) : formatTaskMode(task.operationMode) === '自动' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => onStartTask(task.id)}
                          className={`h-7 px-2.5 rounded-[3px] border text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer ${
                            task.autoStatus === '异常'
                              ? 'border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800'
                              : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          {task.autoStatus === '异常' ? (
                            <RotateCw className="w-3.5 h-3.5 text-amber-600" />
                          ) : (
                            <Play className="w-3.5 h-3.5 text-[#0095C8]" />
                          )}
                          <span>
                            {task.autoStatus === '异常'
                              ? '核对后点击开始再次运行'
                              : '开始'}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={
                            task.status !== TaskStatus.IN_PROGRESS ||
                            task.autoStatus !== '正常'
                          }
                          onClick={() => onCompleteTask(task.id)}
                          className={`h-7 px-2.5 rounded-[3px] text-[12px] font-medium inline-flex items-center gap-1 ${
                            task.status === TaskStatus.IN_PROGRESS &&
                            task.autoStatus === '正常'
                              ? 'bg-[#0095C8] hover:bg-[#007CA8] text-white cursor-pointer'
                              : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>完成</span>
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => onStartTask(task.id)}
                          className="h-7 px-2.5 rounded-[3px] border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5 text-[#0095C8]" />
                          <span>开始</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onCompleteTask(task.id)}
                          className="h-7 px-2.5 rounded-[3px] bg-[#0095C8] hover:bg-[#007CA8] text-white text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>完成</span>
                        </button>
                      </>
                    ))}
                </>
              )}
            </div>

            <div className="text-[12px] text-slate-500 font-mono tabular-nums">
              预计处理时间: {task.estimatedDuration}
            </div>
          </section>

          {/* Standard Specs & Ownership (No SOP) */}
          <section>
            <h3 className="text-[13px] font-semibold text-slate-800 mb-2">
              月结标准规范及负责角色详情
            </h3>
            <div className="border border-slate-200 rounded divide-y divide-slate-100 text-[12px]">
              {parentTask && (
                <div className="grid grid-cols-3 px-3.5 py-2.5 gap-3 bg-[#F8FAFC]/60">
                  <span className="text-slate-500 font-medium">所属父级事项</span>
                  <div className="col-span-2">
                    <button
                      type="button"
                      onClick={() => onSelectTask(parentTask.id)}
                      className="text-[#0095C8] hover:underline font-medium inline-flex items-center gap-1 cursor-pointer text-left"
                    >
                      <span>
                        {taskCodeMap.get(parentTask.id) ??
                          `#${String(parentTask.seq).padStart(2, '0')}`}{' '}
                        {parentTask.title}
                      </span>
                      <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  </div>
                </div>
              )}
              <div className="grid grid-cols-3 px-3.5 py-2.5 gap-3 bg-[#F8FAFC]/60">
                <span className="text-slate-500 font-medium">负责角色</span>
                <span className="col-span-2 text-slate-900 font-medium">
                  {task.wmOwner}
                </span>
              </div>
              <div className="grid grid-cols-3 px-3.5 py-2.5 gap-3">
                <span className="text-slate-500">适用业态</span>
                <span className="col-span-2 text-slate-800 font-medium">
                  {task.businessFormat &&
                  (task.businessFormat as string) !== '全部'
                    ? task.businessFormat
                    : 'ALL'}
                </span>
              </div>
              <div className="grid grid-cols-3 px-3.5 py-2.5 gap-3">
                <span className="text-slate-500">计划月结日期</span>
                <span className="col-span-2 text-slate-800 font-mono tabular-nums">
                  {normalDate} {weekday ? `(${weekday})` : ''} · {task.workdayLabel}
                </span>
              </div>
              <div className="grid grid-cols-3 px-3.5 py-2.5 gap-3">
                <span className="text-slate-500">事项详细内容</span>
                <span className="col-span-2 text-slate-800 leading-relaxed">
                  {task.description}
                </span>
              </div>
              <div className="grid grid-cols-3 px-3.5 py-2.5 gap-3">
                <span className="text-slate-500">关闭前月结检查点</span>
                <span className="col-span-2 text-slate-800 leading-relaxed">
                  {task.checkpoint}
                </span>
              </div>
              <div className="grid grid-cols-3 px-3.5 py-2.5 gap-3">
                <span className="text-slate-500">依赖项说明</span>
                <span className="col-span-2 text-slate-700 leading-relaxed">
                  {task.dependencyLabel}
                </span>
              </div>
              <div className="grid grid-cols-3 px-3.5 py-2.5 gap-3">
                <span className="text-slate-500">任务方式</span>
                <span className="col-span-2 text-slate-800 font-medium">
                  {formatTaskMode(task.operationMode)}
                </span>
              </div>
              {formatTaskMode(task.operationMode) !== '手工' && (
                <div className="grid grid-cols-3 px-3.5 py-2.5 gap-3 items-center">
                  <span className="text-slate-500">状态</span>
                  <div className="col-span-2">
                    {(() => {
                      const isParentTask = childTasks.length > 0;
                      const isChildTask = Boolean(task.parentId);
                      const isReadOnlyBadge =
                        isArchived ||
                        task.status === TaskStatus.COMPLETED ||
                        isParentTask ||
                        isChildTask;

                      if (isRunningAuto) {
                        return (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-[3px] border border-[#7DD3FC] bg-[#E0F2FE] text-[12px] font-semibold text-[#0369A1]">
                            <Loader2 className="w-3 h-3 animate-spin" />
                            <span>检查中</span>
                          </span>
                        );
                      }

                      if (task.autoStatus === '异常') {
                        if (isReadOnlyBadge) {
                          return (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-[3px] border border-[#FECACA] bg-[#FEF2F2] text-[12px] font-semibold text-[#DC2626]">
                              异常
                            </span>
                          );
                        }
                        return (
                          <select
                            aria-label="自动任务反馈状态"
                            value="异常"
                            onChange={(e) =>
                              onUpdateAutoStatus(
                                task.id,
                                e.target.value as AutoTaskHealthStatus
                              )
                            }
                            className="h-7 px-2 rounded-[3px] border text-[12px] font-semibold focus:outline-none cursor-pointer border-[#FECACA] bg-[#FEF2F2] text-[#DC2626]"
                          >
                            <option value="正常">正常</option>
                            <option value="异常">异常</option>
                          </select>
                        );
                      }

                      if (isParentTask) {
                        return task.status === TaskStatus.COMPLETED ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-[3px] border border-[#A7F3D0] bg-[#ECFDF5] text-[12px] font-semibold text-[#15803D]">
                            正常
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-[3px] border border-slate-200 bg-slate-50 text-[12px] font-medium text-slate-400">
                            待执行
                          </span>
                        );
                      }

                      if (task.autoStatus === '正常') {
                        if (isReadOnlyBadge) {
                          return (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-[3px] border border-[#A7F3D0] bg-[#ECFDF5] text-[12px] font-semibold text-[#15803D]">
                              正常
                            </span>
                          );
                        }
                        return (
                          <select
                            aria-label="自动任务反馈状态"
                            value="正常"
                            onChange={(e) =>
                              onUpdateAutoStatus(
                                task.id,
                                e.target.value as AutoTaskHealthStatus
                              )
                            }
                            className="h-7 px-2 rounded-[3px] border text-[12px] font-semibold focus:outline-none cursor-pointer border-[#A7F3D0] bg-[#ECFDF5] text-[#15803D]"
                          >
                            <option value="正常">正常</option>
                            <option value="异常">异常</option>
                          </select>
                        );
                      }

                      return (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-[3px] border border-slate-200 bg-slate-50 text-[12px] font-medium text-slate-400">
                          待执行
                        </span>
                      );
                    })()}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Dependency Warning / Links */}
          {dependencyTasks.length > 0 && (
            <section>
              <h3 className="text-[13px] font-semibold text-slate-800 mb-2">
                关联前置依赖任务 ({dependencyTasks.length})
              </h3>
              {uncompletedDeps.length > 0 && task.status !== TaskStatus.COMPLETED && (
                <div className="mb-2.5 p-3 bg-amber-50 border border-amber-200 rounded flex items-start gap-2.5 text-[12px] text-amber-800">
                  <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
                  <div>
                    当前存在 {uncompletedDeps.length} 项前置依赖任务尚未完成。按FIP月结规范建议先闭环前置任务。
                  </div>
                </div>
              )}
              <div className="border border-slate-200 rounded divide-y divide-slate-100">
                {dependencyTasks.map((dep) => {
                  const done = dep.status === TaskStatus.COMPLETED;
                  return (
                    <button
                      key={dep.id}
                      type="button"
                      onClick={() => onSelectTask(dep.id)}
                      className="w-full px-3.5 py-2.5 text-left hover:bg-slate-50 flex items-center justify-between gap-3 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-mono text-[11px] font-semibold text-[#0095C8] tabular-nums shrink-0">
                          {taskCodeMap.get(dep.id) ??
                            (dep.parentId
                              ? '子项'
                              : `#${String(dep.seq).padStart(2, '0')}`)}
                        </span>
                        <span className="text-[12px] font-medium text-slate-800 truncate">
                          {dep.title}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`text-[11px] font-medium ${
                            done ? 'text-[#16A34A]' : 'text-[#D97706]'
                          }`}
                        >
                          {done
                            ? '已完成'
                            : dep.status === TaskStatus.IN_PROGRESS
                            ? '进行中'
                            : '未完成'}
                        </span>
                        <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Child Sub-Checklist (display-only, synced with child ClosingTasks) */}
          {childTasks.length > 0 && (
            <section>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-[13px] font-semibold text-slate-800">
                  核对子项清单
                </h3>
                <span className="text-[12px] text-slate-500 tabular-nums">
                  已完成 {checkedCount} / {childTasks.length}
                </span>
              </div>
              <div className="border border-slate-200 rounded divide-y divide-slate-100">
                {childTasks.map((child) => {
                  const isDone = child.status === TaskStatus.COMPLETED;
                  const isInProgress = child.status === TaskStatus.IN_PROGRESS;
                  return (
                    <div
                      key={child.id}
                      className="px-3.5 py-2.5 hover:bg-slate-50 flex items-center justify-between gap-3 transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-[12px] leading-relaxed text-slate-800 font-medium">
                          <span className="font-mono font-semibold text-[#0095C8] mr-1.5">
                            {taskCodeMap.get(child.id) || '—'}
                          </span>
                          {child.title}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
                          {resolveTaskNormalDate(child, dateMapping)} · 截止{' '}
                          {child.cutoffTime} · 负责角色: {child.wmOwner}
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <span
                          className={`text-[11px] font-medium ${
                            isDone
                              ? 'text-[#16A34A]'
                              : isInProgress
                              ? 'text-[#0284C7]'
                              : 'text-slate-500'
                          }`}
                        >
                          {isDone ? '已完成' : isInProgress ? '进行中' : '待执行'}
                        </span>
                        <button
                          type="button"
                          onClick={() => onSelectTask(child.id)}
                          className="text-[11px] text-[#0095C8] hover:underline cursor-pointer"
                        >
                          详情
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Attachment Upload Section */}
          <section>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-[13px] font-semibold text-slate-800">
                附件上传
              </h3>
              <span className="text-[12px] text-slate-500 font-mono tabular-nums">
                已上传 {attachments.length} 个文件
              </span>
            </div>

            {!isArchived && (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  void handleFilesSelected(e.dataTransfer.files);
                }}
                className={`border border-dashed rounded-[4px] p-4 text-center transition-colors ${
                  isDragging
                    ? 'border-[#0095C8] bg-[#F0F9FF]'
                    : 'border-slate-300 bg-[#F8FAFC] hover:border-slate-400'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => void handleFilesSelected(e.target.files)}
                />
                <Upload className="w-5 h-5 text-[#0095C8] mx-auto mb-1.5" />
                <div className="text-[12px] text-slate-700 font-medium">
                  点击上传或将对账截图、差异说明及报表附件拖拽至此
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5 mb-2.5">
                  支持 Excel、PDF、图片、CSV 等常用月结佐证格式
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-8 px-3.5 bg-white border border-slate-300 hover:border-[#0095C8] hover:text-[#0095C8] text-slate-700 rounded-[3px] text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Paperclip className="w-3.5 h-3.5" />
                  <span>选择文件上传</span>
                </button>
              </div>
            )}

            {attachments.length > 0 ? (
              <div className="mt-2.5 border border-slate-200 rounded divide-y divide-slate-100">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-[12px] hover:bg-slate-50"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Paperclip className="w-3.5 h-3.5 text-[#0095C8] shrink-0" />
                      <div className="min-w-0">
                        <div className="font-medium text-slate-800 truncate">
                          {att.name}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono tabular-nums flex items-center gap-2">
                          <span>{formatFileSize(att.size)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{att.uploadedBy}</span>
                          <span aria-hidden="true">·</span>
                          <span>{att.uploadedAt}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {att.dataUrl && (
                        <a
                          href={att.dataUrl}
                          download={att.name}
                          className="p-1.5 rounded text-slate-500 hover:text-[#0095C8] hover:bg-slate-100 transition-colors"
                          title="下载附件"
                          aria-label={`下载 ${att.name}`}
                        >
                          <Download className="w-3.5 h-3.5" />
                        </a>
                      )}
                      {!isArchived && (
                        <button
                          type="button"
                          onClick={() => onDeleteAttachment(task.id, att.id)}
                          className="p-1.5 rounded text-slate-400 hover:text-[#DC2626] hover:bg-red-50 transition-colors cursor-pointer"
                          title="删除附件"
                          aria-label={`删除 ${att.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              isArchived && (
                <div className="border border-slate-200 rounded p-4 text-center text-[12px] text-slate-400">
                  暂无上传附件
                </div>
              )
            )}
          </section>

          {/* Execution History Traceability Section */}
          {(() => {
            const currentHistoryEntries: ExecutionHistoryEntry[] =
              task.history && task.history.length > 0
                ? [...task.history].reverse()
                : (() => {
                    const fallback: ExecutionHistoryEntry[] = [];
                    if (task.executedAt) {
                      fallback.push({
                        id: `${task.id}-hist-done`,
                        action: 'COMPLETED',
                        operatorName: task.executedBy ?? '系统记录',
                        operatorRole: task.executedByRole ?? task.wmOwner,
                        timestamp: task.executedAt,
                        note: task.remark || '任务已完成闭环',
                      });
                    }
                    if (task.startedAt) {
                      fallback.push({
                        id: `${task.id}-hist-start`,
                        action: 'STARTED',
                        operatorName:
                          task.startedBy ?? task.executedBy ?? '系统记录',
                        operatorRole: task.wmOwner,
                        timestamp: task.startedAt,
                        note:
                          formatTaskMode(task.operationMode) !== '手工'
                            ? '触发系统脚本自动检查'
                            : '开始执行任务',
                      });
                    }
                    return fallback;
                  })();

            const pastPeriodRecords = [...allPeriods]
              .filter((p) => p.periodId !== periodId)
              .sort((a, b) => b.periodId.localeCompare(a.periodId))
              .map((p) => {
                const primaryFmt =
                  p.selectedFormat ?? getTemplateFormatForPeriod(p.periodId);
                const formatOrder = [
                  primaryFmt,
                  ...(['COMMUNITY_STORE', 'SAMS', 'HYPER'] as const).filter(
                    (f) => f !== primaryFmt
                  ),
                ];
                for (const fmt of formatOrder) {
                  const list = p.tasksByFormat[fmt] ?? [];
                  const matched =
                    list.find((t) => t.id === task.id) ??
                    list.find(
                      (t) =>
                        (taskCode && t.taskCode === taskCode) ||
                        t.title === task.title
                    );
                  if (matched) {
                    const fmtLabel =
                      BUSINESS_FORMATS.find((f) => f.id === fmt)?.label ?? fmt;
                    return {
                      periodId: p.periodId,
                      periodLabel: p.periodLabel,
                      isArchived: p.isArchived,
                      formatLabel: fmtLabel,
                      matchedTask: matched,
                    };
                  }
                }
                return null;
              })
              .filter(
                (item): item is NonNullable<typeof item> => item !== null
              );

            const totalRecordCount =
              currentHistoryEntries.length + pastPeriodRecords.length;

            const actionBadge = (
              action: ExecutionHistoryEntry['action']
            ) => {
              switch (action) {
                case 'COMPLETED':
                  return (
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded-[2px] bg-[#ECFDF5] border border-[#A7F3D0] text-[#15803D] text-[11px] font-semibold">
                      完成闭环
                    </span>
                  );
                case 'STARTED':
                  return (
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded-[2px] bg-[#E0F2FE] border border-[#7DD3FC] text-[#0369A1] text-[11px] font-semibold">
                      开始执行
                    </span>
                  );
                case 'REOPENED':
                  return (
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded-[2px] bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold">
                      重新开启
                    </span>
                  );
                default:
                  return (
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded-[2px] bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-semibold">
                      状态变更
                    </span>
                  );
              }
            };

            return (
              <section>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-[13px] font-semibold text-slate-800 inline-flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5 text-[#0095C8]" />
                    <span>历史记录</span>
                  </h3>
                  <span className="text-[12px] text-slate-500 font-mono tabular-nums">
                    共 {totalRecordCount} 条追溯记录
                  </span>
                </div>

                {totalRecordCount === 0 ? (
                  <div className="border border-slate-200 rounded p-4 text-center text-[12px] text-slate-400">
                    暂无该事项的历史执行记录
                  </div>
                ) : (
                  <div className="space-y-3">
                    {currentHistoryEntries.length > 0 && (
                      <div className="border border-slate-200 rounded overflow-hidden">
                        <div className="px-3.5 py-2 bg-[#F8FAFC] border-b border-slate-200 text-[11px] font-semibold text-slate-600 flex items-center justify-between">
                          <span>本期操作记录（{periodLabel}）</span>
                          <span className="font-mono tabular-nums text-slate-400">
                            {currentHistoryEntries.length} 条
                          </span>
                        </div>
                        <div className="divide-y divide-slate-100">
                          {currentHistoryEntries.map((entry) => (
                            <div
                              key={entry.id}
                              className="px-3.5 py-2.5 text-[12px] space-y-1 hover:bg-slate-50"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  {actionBadge(entry.action)}
                                  <span className="font-medium text-slate-800 truncate">
                                    {entry.operatorName}
                                  </span>
                                  <span className="text-[11px] text-slate-400 truncate">
                                    ({entry.operatorRole})
                                  </span>
                                </div>
                                <span className="font-mono tabular-nums text-[11px] text-slate-500 shrink-0">
                                  {entry.timestamp}
                                </span>
                              </div>
                              {entry.note && (
                                <div className="text-[11px] text-slate-600 leading-relaxed pl-0.5">
                                  {entry.note}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {pastPeriodRecords.length > 0 && (
                      <div className="border border-slate-200 rounded overflow-hidden">
                        <div className="px-3.5 py-2 bg-[#F8FAFC] border-b border-slate-200 text-[11px] font-semibold text-slate-600 flex items-center justify-between">
                          <span>往期执行追溯</span>
                          <span className="font-mono tabular-nums text-slate-400">
                            {pastPeriodRecords.length} 个期间
                          </span>
                        </div>
                        <div className="divide-y divide-slate-100">
                          {pastPeriodRecords.map((rec) => {
                            const mt = rec.matchedTask;
                            const statusText =
                              mt.status === TaskStatus.COMPLETED
                                ? '已完成'
                                : mt.status === TaskStatus.IN_PROGRESS
                                ? '进行中'
                                : '待执行';
                            const statusCls =
                              mt.status === TaskStatus.COMPLETED
                                ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#15803D]'
                                : mt.status === TaskStatus.IN_PROGRESS
                                ? 'bg-[#E0F2FE] border-[#7DD3FC] text-[#0369A1]'
                                : 'bg-slate-100 border-slate-300 text-slate-700';

                            return (
                              <div
                                key={rec.periodId}
                                className="px-3.5 py-2.5 text-[12px] space-y-1.5 hover:bg-slate-50"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2">
                                    <span className="font-semibold text-slate-800 tabular-nums">
                                      {rec.periodLabel}
                                    </span>
                                    <span className="text-[11px] text-slate-500 px-1.5 py-0.5 rounded-[2px] bg-slate-100">
                                      {rec.formatLabel}
                                    </span>
                                    {rec.isArchived && (
                                      <span className="text-[11px] text-slate-500">
                                        · 已归档
                                      </span>
                                    )}
                                  </div>
                                  <span
                                    className={`inline-flex items-center px-2 py-0.5 rounded-[2px] border text-[11px] font-semibold ${statusCls}`}
                                  >
                                    {statusText}
                                  </span>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[11px] text-slate-500">
                                  <div>
                                    执行人：
                                    <span className="text-slate-700 font-medium">
                                      {mt.executedBy ??
                                        mt.startedBy ??
                                        (mt.wmOwner || '—')}
                                    </span>
                                  </div>
                                  <div className="font-mono tabular-nums">
                                    完成时间：
                                    <span className="text-slate-700">
                                      {mt.executedAt ?? mt.startedAt ?? '—'}
                                    </span>
                                  </div>
                                </div>
                                {mt.remark && (
                                  <div className="text-[11px] text-slate-600 bg-[#F8FAFC] border border-slate-100 rounded px-2.5 py-1.5">
                                    {mt.remark}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </section>
            );
          })()}
        </div>
      </div>
    </div>
  );
};
