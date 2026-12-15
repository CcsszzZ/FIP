import React from 'react';
import { BusinessFormatId } from '../types/closing';
import { BUSINESS_FORMATS } from '../data/closingTasks';

interface FormatTabsBarProps {
  activeFormat: BusinessFormatId;
  onSelectFormat: (format: BusinessFormatId) => void;
}

export const FormatTabsBar: React.FC<FormatTabsBarProps> = ({
  activeFormat,
  onSelectFormat,
}) => {
  return (
    <div
      className="flex items-center gap-6 border-b border-slate-200 px-5 bg-white overflow-x-auto rounded-t-[4px]"
      role="tablist"
      aria-label="结账类型切换"
    >
      {BUSINESS_FORMATS.map((fmt) => {
        const isActive = fmt.id === activeFormat;

        return (
          <button
            key={fmt.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelectFormat(fmt.id)}
            className={`relative py-3 text-[13px] transition-colors whitespace-nowrap shrink-0 border-b-2 -mb-px flex items-center cursor-pointer ${
              isActive
                ? 'border-[#0095C8] text-[#0095C8] font-semibold'
                : 'border-transparent text-slate-600 hover:text-slate-900 font-medium'
            }`}
          >
            <span>{fmt.label}</span>
          </button>
        );
      })}
    </div>
  );
};
