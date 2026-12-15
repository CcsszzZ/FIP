import React, { useState, useRef, useEffect } from 'react';
import {
  Menu,
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  RotateCw,
  LayoutGrid,
  X,
  Check,
} from 'lucide-react';
import { Operator } from '../types/closing';
import { WorkspaceTabId } from './Sidebar';
import { UserAvatar } from './UserAvatar';

export interface TabDefinition {
  id: WorkspaceTabId;
  label: string;
}

interface TopBarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  openTabs: TabDefinition[];
  activeTab: WorkspaceTabId;
  onSelectTab: (tab: WorkspaceTabId) => void;
  onCloseTab: (tab: WorkspaceTabId) => void;
  onRefresh: () => void;
  compactMode: boolean;
  onToggleCompactMode: () => void;
  operators: Operator[];
  currentOperator: Operator;
  onSelectOperator: (op: Operator) => void;
  environmentName: string;
  onSelectEnvironment: (env: string) => void;
}

const ENVIRONMENTS = ['BR-Tech-生产运维', 'BR-Tech-财务关账环境'];

export const TopBar: React.FC<TopBarProps> = ({
  collapsed,
  onToggleCollapse,
  openTabs,
  activeTab,
  onSelectTab,
  onCloseTab,
  onRefresh,
  compactMode,
  onToggleCompactMode,
  operators,
  currentOperator,
  onSelectOperator,
  environmentName,
  onSelectEnvironment,
}) => {
  const [openDropdown, setOpenDropdown] = useState<'env' | 'user' | null>(null);
  const dropdownContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        dropdownContainerRef.current &&
        !dropdownContainerRef.current.contains(e.target as Node)
      ) {
        setOpenDropdown(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const activeTabLabel =
    openTabs.find((t) => t.id === activeTab)?.label ?? '月结事项执行';

  return (
    <header className="bg-white shrink-0">
      {/* Row 1: Top Header Bar matching Image 1 */}
      <div className="h-12 px-4 border-b border-slate-200 flex items-center justify-between gap-4">
        {/* Left: Collapse trigger & Breadcrumb */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onToggleCollapse}
            className="p-1.5 rounded text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
            title={collapsed ? '展开侧边栏' : '收起侧边栏'}
            aria-label={collapsed ? '展开侧边栏' : '收起侧边栏'}
          >
            <Menu className="w-4 h-4" />
          </button>
          <span className="text-[13px] font-medium text-slate-700 whitespace-nowrap truncate">
            {activeTabLabel}
          </span>
        </div>

        {/* Right: Period Selector, Environment Selector, Operator Profile */}
        <div
          ref={dropdownContainerRef}
          className="flex items-center gap-3 shrink-0"
        >
          {/* Environment Dropdown matching Image 1 */}
          <div className="relative hidden sm:block">
            <button
              type="button"
              onClick={() => setOpenDropdown((p) => (p === 'env' ? null : 'env'))}
              className="h-8 px-3 border border-slate-200 rounded bg-white hover:bg-slate-50 text-[12px] text-slate-700 flex items-center gap-3 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>{environmentName}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>
            {openDropdown === 'env' && (
              <div className="absolute right-0 mt-1 w-48 bg-white border border-slate-200 rounded shadow-lg py-1 z-40">
                {ENVIRONMENTS.map((env) => (
                  <button
                    key={env}
                    type="button"
                    onClick={() => {
                      onSelectEnvironment(env);
                      setOpenDropdown(null);
                    }}
                    className="w-full px-3 py-2 text-left text-[12px] hover:bg-slate-50 flex items-center justify-between cursor-pointer"
                  >
                    <span className="text-slate-700">{env}</span>
                    {env === environmentName && (
                      <Check className="w-3.5 h-3.5 text-[#0095C8]" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Operator Profile Switcher */}
          <div className="relative">
            <button
              type="button"
              onClick={() =>
                setOpenDropdown((p) => (p === 'user' ? null : 'user'))
              }
              className="flex items-center gap-2 pl-1.5 pr-2 py-1 rounded hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="切换当前操作人"
            >
              <UserAvatar name={currentOperator.name} size="sm" />
              <span className="text-[13px] font-medium text-slate-700">
                {currentOperator.name}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {openDropdown === 'user' && (
              <div className="absolute right-0 mt-1 w-64 bg-white border border-slate-200 rounded shadow-lg py-1.5 z-40">
                <div className="px-3 py-1.5 border-b border-slate-100 text-[11px] text-slate-500">
                  切换当前任务执行人账号
                </div>
                {operators.map((op) => (
                  <button
                    key={op.id}
                    type="button"
                    onClick={() => {
                      onSelectOperator(op);
                      setOpenDropdown(null);
                    }}
                    className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <UserAvatar name={op.name} size="sm" />
                      <div className="min-w-0">
                        <div className="text-[12px] font-medium text-slate-800 truncate">
                          {op.name}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {op.role}
                        </div>
                      </div>
                    </div>
                    {op.id === currentOperator.id && (
                      <Check className="w-3.5 h-3.5 text-[#0095C8] shrink-0" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Row 2: Tab Bar matching Image 1 */}
      <div className="h-9 border-b border-slate-200 flex items-center justify-between bg-white">
        <div className="flex items-center h-full overflow-x-auto">
          <button
            type="button"
            onClick={() => {}}
            className="h-full w-8 flex items-center justify-center border-r border-slate-200 text-slate-400 cursor-default shrink-0"
            aria-label="左侧导航"
          >
            <ChevronsLeft className="w-3.5 h-3.5" />
          </button>

          <div className="flex items-center gap-1 px-1.5 h-full">
            {openTabs.map((tab) => {
              const isActive = tab.id === activeTab;
              const canClose = openTabs.length > 1;

              return (
                <div
                  key={tab.id}
                  onClick={() => onSelectTab(tab.id)}
                  role="tab"
                  aria-selected={isActive}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectTab(tab.id);
                    }
                  }}
                  className={`h-7 px-3 rounded-[3px] flex items-center gap-2 text-[12px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-[#0095C8] text-white font-medium'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900'
                  }`}
                >
                  <span>{tab.label}</span>
                  {canClose && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onCloseTab(tab.id);
                      }}
                      className={`p-0.5 rounded-sm transition-colors cursor-pointer ${
                        isActive
                          ? 'hover:bg-white/20 text-white/90'
                          : 'hover:bg-slate-300/60 text-slate-400 hover:text-slate-700'
                      }`}
                      aria-label={`关闭 ${tab.label}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex items-center h-full shrink-0">
          <button
            type="button"
            onClick={() => {}}
            className="h-full w-8 flex items-center justify-center border-l border-slate-200 text-slate-400 cursor-default"
            aria-label="右侧导航"
          >
            <ChevronsRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onRefresh}
            className="h-full w-8 flex items-center justify-center border-l border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
            title="刷新当前页面数据"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleCompactMode}
            className={`h-full w-8 flex items-center justify-center border-l border-slate-200 transition-colors cursor-pointer ${
              compactMode
                ? 'bg-[#0095C8]/10 text-[#0095C8]'
                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
            }`}
            title={compactMode ? '切换为标准行高' : '切换为紧凑表格视图'}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
};
