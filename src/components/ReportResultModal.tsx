import React from 'react';
import {
  X,
  FileSpreadsheet,
  ExternalLink,
  CheckCircle2,
  Info,
} from 'lucide-react';
import { ClosingTask, TaskStatus } from '../types/closing';

interface ReportResultModalProps {
  task: ClosingTask | null;
  taskCode: string;
  periodLabel: string;
  isArchived: boolean;
  hasChildren: boolean;
  onClose: () => void;
  onCompleteFromReport: (taskId: string) => void;
}

export const ReportResultModal: React.FC<ReportResultModalProps> = ({
  task,
  taskCode,
  periodLabel,
  isArchived,
  hasChildren,
  onClose,
  onCompleteFromReport,
}) => {
  if (!task) return null;

  const canComplete =
    !isArchived &&
    !hasChildren &&
    task.status === TaskStatus.IN_PROGRESS &&
    Boolean(task.reportUrl);

  const summaryRows = [
    {
      item:
        task.checkTools && task.checkTools !== '/'
          ? task.checkTools
          : task.title,
      scope: '全业态 (ALL)',
      period: periodLabel,
      metric: task.reportResult || '余额：0.00 元',
      generatedAt: task.executedAt || task.startedAt || '—',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-[4px] border border-slate-200 shadow-2xl overflow-hidden flex flex-col"
        role="dialog"
        aria-modal="true"
        aria-label="半自动报表运行结果查看"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 bg-[#F8FAFC] border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <FileSpreadsheet className="w-4 h-4 text-[#0095C8] shrink-0" />
            <div className="min-w-0">
              <h3 className="text-[14px] font-semibold text-slate-900 truncate">
                报表运行结果预览
              </h3>
              <p className="text-[11px] text-slate-500 truncate">
                {taskCode ? `${taskCode} · ` : ''}
                {task.title}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer"
            aria-label="关闭报表结果弹窗"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 text-[12px]">
          <div className="p-3 rounded-[3px] border border-[#BAE6FD] bg-[#F0F9FF] space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#0369A1]">
              <span className="inline-flex items-center gap-1">
                <ExternalLink className="w-3.5 h-3.5" />
                <span>报表结果访问 URL</span>
              </span>
              <span className="font-mono text-slate-500">{periodLabel}</span>
            </div>
            <div className="px-2.5 py-1.5 rounded bg-white border border-sky-200 font-mono text-[12px] text-[#0284C7] break-all select-all">
              {task.reportUrl}
            </div>
          </div>

          <div className="border border-slate-200 rounded-[3px] overflow-hidden">
            <div className="px-3.5 py-2 bg-[#F8FAFC] border-b border-slate-200 font-semibold text-slate-700">
              报表输出明细结果
            </div>
            <table className="w-full text-left border-collapse text-[12px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <th className="py-2 px-3 font-medium">报表核对项</th>
                  <th className="py-2 px-3 font-medium">核对范围</th>
                  <th className="py-2 px-3 font-medium">月结期间</th>
                  <th className="py-2 px-3 font-medium">报表运行数值/结论</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {summaryRows.map((r, i) => (
                  <tr key={i}>
                    <td className="py-2.5 px-3 font-medium text-slate-800">
                      {r.item}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">{r.scope}</td>
                    <td className="py-2.5 px-3 font-mono text-slate-600">
                      {r.period}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-semibold text-[#0369A1]">
                      {r.metric}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-start gap-2 px-3 py-2.5 rounded-[3px] bg-slate-50 border border-slate-200 text-[11px] text-slate-600">
            <Info className="w-3.5 h-3.5 text-[#0095C8] shrink-0 mt-0.5" />
            <span>
              系统仅通过报表 URL 展示运行输出结果，不做“正常/异常”自动判定；请根据上方报表数据核对判断，确认无误后再点击「完成」。
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-[#F8FAFC] border-t border-slate-200 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-3.5 rounded-[3px] border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-[12px] font-medium cursor-pointer"
          >
            关闭
          </button>
          {canComplete && (
            <button
              type="button"
              onClick={() => {
                onCompleteFromReport(task.id);
                onClose();
              }}
              className="h-8 px-4 rounded-[3px] bg-[#0095C8] hover:bg-[#007CA8] text-white text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>核对无误，确认完成</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
