import React from 'react';
import { BusinessFormatId } from '../types/closing';
import { BUSINESS_FORMATS } from '../data/closingTasks';

interface FormatTabsBarProps {
  activeFormat: BusinessFormatId;
  onSelectFormat: (format: BusinessFormatId) => void;
  unpublishedFormats?: Record<BusinessFormatId, boolean>;
}

export const FormatTabsBar: React.FC<FormatTabsBarProps> = ({
  activeFormat,
  onSelectFormat,
  unpublishedFormats,
}) => {
  return (
    <div
      className="flex items-center gap-6 border-b border-slate-200 px-5 bg-white overflow-x-auto rounded-t-[4px]"
      role="tablist"
      aria-label="结账类型切换"
    >
      {BUSINESS_FORMATS.map((fmt) => {
        const isActive = fmt.id === activeFormat;
        const isDirty = Boolean(unpublishedFormats?.[fmt.id]);

        return (
          <button
            key={fmt.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelectFormat(fmt.id)}
            className={`relative py-3 text-[13px] transition-colors whitespace-nowrap shrink-0 border-b-2 -mb-px flex items-center gap-1.5 cursor-pointer ${
              isActive
                ? 'border-[#0095C8] text-[#0095C8] font-semibold'
                : 'border-transparent text-slate-600 hover:text-slate-900 font-medium'
            }`}
          >
            <span>{fmt.label}</span>
            {isDirty && (
              <span
                className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-600"
                title="存在未发布变更"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                <span>待发布</span>
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
