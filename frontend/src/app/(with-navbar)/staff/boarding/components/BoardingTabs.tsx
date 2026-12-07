import React from 'react';
import { FaMap, FaList } from 'react-icons/fa';

export type BoardingTabType = 'VISUAL_MAP' | 'LIST_TABLE';

interface BoardingTabsProps {
  activeTab: BoardingTabType;
  setActiveTab: (tab: BoardingTabType) => void;
}

export default function BoardingTabs({ activeTab, setActiveTab }: BoardingTabsProps) {
  return (
    <div className="flex overflow-x-auto gap-2 mb-6 p-1 bg-gray-100 dark:bg-[#112328] rounded-2xl w-fit border border-gray-200 dark:border-gray-800 shadow-inner">
      <button
        onClick={() => setActiveTab('VISUAL_MAP')}
        className={`px-6 py-2.5 rounded-xl font-medium text-sm transition-all whitespace-nowrap flex items-center gap-2 ${
          activeTab === 'VISUAL_MAP'
            ? 'bg-teal-500 text-white shadow-md'
            : 'text-gray-600 dark:text-gray-400 hover:bg-white dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white'
        }`}
      >
        <FaMap /> Sơ đồ Phòng
      </button>
      <button
        onClick={() => setActiveTab('LIST_TABLE')}
        className={`px-6 py-2.5 rounded-xl font-medium text-sm transition-all whitespace-nowrap flex items-center gap-2 ${
          activeTab === 'LIST_TABLE'
            ? 'bg-teal-500 text-white shadow-md'
            : 'text-gray-600 dark:text-gray-400 hover:bg-white dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white'
        }`}
      >
        <FaList /> Danh sách Đặt phòng
      </button>
    </div>
  );
}
