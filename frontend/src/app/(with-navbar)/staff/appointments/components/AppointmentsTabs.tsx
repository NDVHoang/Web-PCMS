import React from 'react';

export type AppointmentTabType = 'ALL' | 'PENDING' | 'CONFIRMED' | 'COMPLETED';

interface AppointmentsTabsProps {
  activeTab: AppointmentTabType;
  setActiveTab: (tab: AppointmentTabType) => void;
}

export default function AppointmentsTabs({ activeTab, setActiveTab }: AppointmentsTabsProps) {
  const tabs: { id: AppointmentTabType; label: string }[] = [
    { id: 'ALL', label: 'Tất cả' },
    { id: 'PENDING', label: 'Chờ duyệt (PENDING)' },
    { id: 'CONFIRMED', label: 'Chờ Check-in (CONFIRMED)' },
    { id: 'COMPLETED', label: 'Hoàn thành (COMPLETED)' },
  ];

  return (
    <div className="flex overflow-x-auto gap-2 mb-6 p-1 bg-gray-100 dark:bg-[#112328] rounded-2xl w-fit max-w-full border border-gray-200 dark:border-gray-800 shadow-inner">
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`shrink-0 px-4 sm:px-6 py-2.5 rounded-xl font-medium text-sm transition-all whitespace-nowrap ${
              isActive
                ? 'bg-teal-500 text-white shadow-md'
                : 'text-gray-600 dark:text-gray-400 hover:bg-white dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
