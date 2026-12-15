import React, { useState } from 'react';
import {
  Home,
  CheckSquare,
  Scale,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import { FipModule } from '../types/closing';

export type WorkspaceTabId = 'tracker' | 'config';

interface SidebarProps {
  collapsed: boolean;
  activeTab: WorkspaceTabId;
  selectedModuleFilter: FipModule | 'ALL';
  onSelectTab: (tab: WorkspaceTabId) => void;
  onSelectModuleFilter: (mod: FipModule | 'ALL') => void;
}

const FIP_MODULE_LABELS: string[] = [
  '主数据管理',
  '单据中心',
  '库存成本',
  '应收收入',
  '应付结算',
  '返利计费',
  '关联交易',
  '明细账管理',
  '现金房管理',
  '系统管理',
];

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  activeTab,
  onSelectTab,
  onSelectModuleFilter,
}) => {
  const [trackerExpanded, setTrackerExpanded] = useState(true);

  return (
    <aside
      className={`${
        collapsed ? 'w-[60px]' : 'w-[216px]'
      } bg-[#041B30] text-[#CBD5E1] flex flex-col shrink-0 select-none transition-all duration-150 border-r border-[#0B2945]`}
    >
      {/* Top Brand Header */}
      <div className="h-12 bg-[#24415A] flex items-center px-4 gap-2.5 shrink-0 border-b border-[#1D354B]">
        {!collapsed ? (
          <span className="text-[15px] font-bold text-white tracking-wide whitespace-nowrap truncate">
            FIP管理系统
          </span>
        ) : (
          <span className="text-[13px] font-bold text-white tracking-wide whitespace-nowrap mx-auto">
            FIP
          </span>
        )}
      </div>

      {/* Scrollable Navigation */}
      <nav className="flex-1 overflow-y-auto py-1" aria-label="主导航菜单">
        {/* 首页 (平台占位菜单，点击不返回界面) */}
        <button
          type="button"
          onClick={() => {}}
          className="w-full flex items-center gap-3 px-4 h-11 text-[13px] text-[#CBD5E1] hover:bg-[#0B2945]/60 transition-colors cursor-default"
          title="首页"
        >
          <Home className="w-4 h-4 shrink-0" />
          {!collapsed && <span className="whitespace-nowrap truncate">首页</span>}
        </button>

        {/* 月结事项追踪 (唯一可点开的功能模块，包含 执行追踪清单 & 月结事项配置) */}
        <div>
          <button
            type="button"
            onClick={() => {
              if (collapsed) {
                onSelectModuleFilter('ALL');
                onSelectTab('tracker');
              } else {
                setTrackerExpanded((prev) => !prev);
              }
            }}
            className={`w-full flex items-center justify-between px-4 h-11 text-[13px] transition-colors cursor-pointer ${
              activeTab === 'tracker' || activeTab === 'config'
                ? 'text-white font-medium bg-[#0B2945]'
                : 'text-[#CBD5E1] hover:bg-[#0B2945] hover:text-white'
            }`}
            title="月结事项管理"
          >
            <span className="flex items-center gap-3 min-w-0">
              <CheckSquare className="w-4 h-4 shrink-0" />
              {!collapsed && (
                <span className="whitespace-nowrap truncate">月结事项管理</span>
              )}
            </span>
            {!collapsed &&
              (trackerExpanded ? (
                <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-75" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-60" />
              ))}
          </button>

          {!collapsed && trackerExpanded && (
            <div className="bg-[#021221] py-0.5">
              <button
                type="button"
                onClick={() => {
                  onSelectModuleFilter('ALL');
                  onSelectTab('tracker');
                }}
                className={`w-full text-left pl-11 pr-4 h-9 text-[12px] transition-colors cursor-pointer whitespace-nowrap truncate flex items-center ${
                  activeTab === 'tracker'
                    ? 'bg-[#0095C8] text-white font-medium'
                    : 'text-[#94A3B8] hover:text-white hover:bg-[#08223A]'
                }`}
              >
                月结事项执行
              </button>
              <button
                type="button"
                onClick={() => onSelectTab('config')}
                className={`w-full text-left pl-11 pr-4 h-9 text-[12px] transition-colors cursor-pointer whitespace-nowrap truncate flex items-center ${
                  activeTab === 'config'
                    ? 'bg-[#0095C8] text-white font-medium'
                    : 'text-[#94A3B8] hover:text-white hover:bg-[#08223A]'
                }`}
              >
                月结事项配置
              </button>
            </div>
          )}
        </div>

        <div className="my-1.5 border-t border-[#0F2F4C]" />

        {/* 其余平台一级菜单（无二级菜单，点击不返回任何界面） */}
        {FIP_MODULE_LABELS.map((label) => (
          <button
            key={label}
            type="button"
            onClick={() => {}}
            className="w-full flex items-center justify-between px-4 h-11 text-[13px] text-[#B8C7D9] hover:bg-[#0B2945]/60 transition-colors cursor-default"
            title={label}
          >
            <span className="flex items-center gap-3 min-w-0">
              <Scale className="w-4 h-4 shrink-0 opacity-85" />
              {!collapsed && (
                <span className="whitespace-nowrap truncate">{label}</span>
              )}
            </span>
            {!collapsed && (
              <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-50" />
            )}
          </button>
        ))}
      </nav>
    </aside>
  );
};
