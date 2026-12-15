import React from 'react';
import {
  X,
  ExternalLink,
  FileBarChart2,
  Zap,
  CheckCircle2,
  Play,
} from 'lucide-react';
import { ClosingTask, TaskStatus } from '../types/closing';
import { SystemToolLink } from '../utils/systemToolLinks';

interface SystemToolLinkModalProps {
  context: {
    task: ClosingTask;
    link: SystemToolLink;
  } | null;
  periodLabel: string;
  isArchived: boolean;
  onClose: () => void;
  onExecuteFromLink: (taskId: string) => void;
}

export const SystemToolLinkModal: React.FC<SystemToolLinkModalProps> = ({
  context,
  periodLabel,
  isArchived,
  onClose,
  onExecuteFromLink,
}) => {
  if (!context) return null;

  const { task, link } = context;
  const isReport = link.kind === 'report';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
      <div
        className="bg-white border border-slate-200 rounded-[4px] shadow-2xl w-full max-w-[680px] flex flex-col overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-label={`系统联动: ${link.label}`}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 bg-[#F8FAFC] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            {isReport ? (
              <FileBarChart2 className="w-4 h-4 text-[#0095C8] shrink-0" />
            ) : (
              <Zap className="w-4 h-4 text-[#0095C8] shrink-0" />
            )}
            <div className="min-w-0">
              <div className="text-[14px] font-semibold text-slate-900 truncate">
                {link.label}
              </div>
              <div className="text-[11px] text-slate-500 flex items-center gap-2">
                <span>{link.systemName}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-[#0095C8] truncate">
                  {link.targetPath}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 cursor-pointer shrink-0"
            aria-label="关闭联动窗口"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 text-[12px]">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-[3px]">
            <div>
              <span className="text-slate-500">关联月结事项：</span>
              <span className="font-mono font-semibold text-slate-700 mr-1.5">
                #{String(task.seq).padStart(2, '0')}
              </span>
              <span className="font-medium text-slate-900">{task.title}</span>
            </div>
            <span className="font-mono text-[11px] text-slate-500 tabular-nums">
              会计期间: {periodLabel}
            </span>
          </div>

          <p className="text-slate-600 leading-relaxed">{link.description}</p>

          {isReport && link.sampleColumns && link.sampleRows ? (
            <div className="border border-slate-200 rounded-[3px] overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-slate-200 text-[11px] font-semibold text-slate-600 text-center whitespace-nowrap">
                    {link.sampleColumns.map((col) => (
                      <th
                        key={col}
                        className="py-2 px-3 whitespace-nowrap text-center"
                      >
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-[12px]">
                  {link.sampleRows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className="py-2 px-3 font-mono tabular-nums text-slate-700 whitespace-nowrap"
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="border border-slate-200 rounded-[3px] p-4 bg-[#F8FAFC] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">联动执行目标模块</span>
                <span className="font-mono font-semibold text-slate-800">
                  {task.system} / {task.module} ({task.moduleName})
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">操作方式</span>
                <span className="text-slate-800">{task.operationMode}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">当前任务状态</span>
                <span className="font-medium text-slate-800">
                  {task.status === TaskStatus.COMPLETED
                    ? '已完成'
                    : task.status === TaskStatus.IN_PROGRESS
                    ? '进行中'
                    : '待执行'}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 bg-[#F8FAFC] flex items-center justify-between gap-3">
          <span className="text-[11px] text-slate-500 flex items-center gap-1">
            <ExternalLink className="w-3 h-3 text-[#0095C8]" />
            <span>已与 FIP 系统模块联动挂载</span>
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-8 px-3.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 rounded-[3px] text-[12px] cursor-pointer"
            >
              关闭
            </button>
            {!isArchived && task.status !== TaskStatus.COMPLETED && (
              <button
                type="button"
                onClick={() => {
                  onExecuteFromLink(task.id);
                  onClose();
                }}
                className="h-8 px-4 bg-[#0095C8] hover:bg-[#007CA8] text-white rounded-[3px] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                {isReport ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>核对无误并确认完成</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>立即执行并完成</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
