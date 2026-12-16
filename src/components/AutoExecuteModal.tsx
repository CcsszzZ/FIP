import React, { useEffect, useState } from 'react';
import { X, Play, AlertTriangle, RotateCw } from 'lucide-react';
import { AutoTaskHealthStatus, ClosingTask } from '../types/closing';

export interface AutoExecuteParams {
  periodId: string;
  scope: string;
  customParam: string;
  simulatedResult: AutoTaskHealthStatus;
}

interface AutoExecuteModalProps {
  task: ClosingTask | null;
  taskCode: string;
  periodId: string;
  periodLabel: string;
  onClose: () => void;
  onConfirmExecute: (taskId: string, params: AutoExecuteParams) => void;
}

function getDefaultCustomParam(task: ClosingTask): string {
  const script = task.executorScript ?? '';
  if (script.includes('SBL')) return '账套=CN01; 检查未过账=Y; 容差=0.00';
  if (script.includes('DCM')) return '模块=DCM; 校验目标期间=OPEN';
  if (script.includes('明细账') || script.includes('凭证')) {
    return '凭证范围=全量; 状态过滤=未过账/异常';
  }
  if (script.includes('库存')) return '仓库范围=ALL; 成本差异阈值=0.00';
  if (script.includes('关联交易')) return '对账维度=法人间; 差异容差=0.00';
  return '校验范围=全量; 容差阈值=0.00';
}

export const AutoExecuteModal: React.FC<AutoExecuteModalProps> = ({
  task,
  taskCode,
  periodId,
  periodLabel,
  onClose,
  onConfirmExecute,
}) => {
  const [paramPeriod, setParamPeriod] = useState(periodId);
  const [paramScope, setParamScope] = useState('ALL（全业态公司账套）');
  const [customParam, setCustomParam] = useState('');
  const [simulatedResult, setSimulatedResult] =
    useState<AutoTaskHealthStatus>('正常');

  useEffect(() => {
    if (!task) return;
    setParamPeriod(periodId);
    setParamScope('ALL（全业态公司账套）');
    setCustomParam(getDefaultCustomParam(task));
    setSimulatedResult('正常');
  }, [task, periodId]);

  if (!task) return null;

  const isRetry = task.autoStatus === '异常';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!paramPeriod.trim() || !paramScope.trim()) return;
    onConfirmExecute(task.id, {
      periodId: paramPeriod.trim(),
      scope: paramScope.trim(),
      customParam: customParam.trim(),
      simulatedResult,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-white rounded-[4px] border border-slate-200 shadow-2xl overflow-hidden flex flex-col"
        role="dialog"
        aria-modal="true"
        aria-label="执行脚本参数输入"
      >
        {/* Header */}
        <div className="px-5 py-3.5 bg-[#F8FAFC] border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-[14px] font-semibold text-slate-900">
              {isRetry ? '重新执行后台脚本 · 输入参数' : '执行后台脚本 · 输入参数'}
            </h3>
            <p className="text-[11px] text-slate-500 truncate mt-0.5">
              {taskCode ? `${taskCode} · ` : ''}
              {task.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer"
            aria-label="关闭执行参数弹窗"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 text-[12px]">
          {isRetry && (
            <div className="flex items-start gap-2 px-3 py-2.5 rounded-[3px] border border-amber-200 bg-amber-50 text-amber-800 text-[12px]">
              <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
              <span>
                上次脚本返回结果为「异常」，请确认已在线下人工排查并解决问题后，重新确认参数并点击「确认执行」。
              </span>
            </div>
          )}

          <div className="px-3 py-2 rounded-[3px] bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
            <span className="text-slate-500">事项执行器</span>
            <span className="font-medium text-slate-800">
              {task.executorScript || '系统自动检查脚本'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-700 font-medium mb-1">
                会计期间 <span className="text-[#DC2626]">*</span>
              </label>
              <input
                required
                type="text"
                value={paramPeriod}
                onChange={(e) => setParamPeriod(e.target.value)}
                placeholder="例如：2026-12"
                className="w-full h-9 px-3 font-mono border border-slate-300 rounded-[3px] focus:outline-none focus:border-[#0095C8]"
              />
              <p className="mt-1 text-[11px] text-slate-400">
                当前期间：{periodLabel}
              </p>
            </div>

            <div>
              <label className="block text-slate-700 font-medium mb-1">
                公司 / 账套范围 <span className="text-[#DC2626]">*</span>
              </label>
              <input
                required
                type="text"
                value={paramScope}
                onChange={(e) => setParamScope(e.target.value)}
                placeholder="例如：ALL 或指定公司代码"
                className="w-full h-9 px-3 border border-slate-300 rounded-[3px] focus:outline-none focus:border-[#0095C8]"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-700 font-medium mb-1">
              脚本运行参数
            </label>
            <input
              type="text"
              value={customParam}
              onChange={(e) => setCustomParam(e.target.value)}
              placeholder="输入脚本校验参数、过滤条件或容差阈值..."
              className="w-full h-9 px-3 font-mono border border-slate-300 rounded-[3px] focus:outline-none focus:border-[#0095C8]"
            />
          </div>

          <div className="pt-1 border-t border-slate-100">
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-slate-600 font-medium">
                脚本返回结果模拟（测试演示）
              </label>
              <span className="text-[11px] text-slate-400">
                可选“异常”体验线下排查重跑流程
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSimulatedResult('正常')}
                className={`h-8 px-3 rounded-[3px] border text-[12px] font-medium cursor-pointer transition-colors ${
                  simulatedResult === '正常'
                    ? 'border-[#16A34A] bg-[#ECFDF5] text-[#15803D]'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                返回：正常
              </button>
              <button
                type="button"
                onClick={() => setSimulatedResult('异常')}
                className={`h-8 px-3 rounded-[3px] border text-[12px] font-medium cursor-pointer transition-colors ${
                  simulatedResult === '异常'
                    ? 'border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                返回：异常（需排查重试）
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-[#F8FAFC] border-t border-slate-200 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-3.5 rounded-[3px] border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-[12px] font-medium cursor-pointer"
          >
            取消
          </button>
          <button
            type="submit"
            className="h-8 px-4 rounded-[3px] bg-[#0095C8] hover:bg-[#007CA8] text-white text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            {isRetry ? (
              <RotateCw className="w-3.5 h-3.5" />
            ) : (
              <Play className="w-3.5 h-3.5" />
            )}
            <span>确认执行</span>
          </button>
        </div>
      </form>
    </div>
  );
};
