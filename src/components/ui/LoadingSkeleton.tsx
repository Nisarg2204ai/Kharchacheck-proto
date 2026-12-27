import React from 'react';

/**
 * Neutral loading skeleton matching the Overview layout without displaying
 * misleading fake financial values while cloud records load.
 */
export const DashboardSkeleton: React.FC = () => (
  <div className="space-y-6" aria-busy="true" aria-label="Loading workspace data">
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-5 kc-surface p-6 space-y-4 min-h-[210px]">
        <div className="h-4 w-36 kc-skeleton" />
        <div className="h-12 w-52 kc-skeleton" />
        <div className="h-3.5 w-64 max-w-full kc-skeleton" />
        <div className="pt-6 space-y-2">
          <div className="h-3 w-full kc-skeleton" />
          <div className="h-2.5 w-full kc-skeleton" />
        </div>
      </div>
      <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="kc-surface p-4 space-y-3">
            <div className="h-3.5 w-20 kc-skeleton" />
            <div className="h-7 w-28 max-w-full kc-skeleton" />
            <div className="h-3 w-16 kc-skeleton" />
          </div>
        ))}
      </div>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-5 kc-surface p-5 h-[260px] space-y-4">
        <div className="h-4 w-40 kc-skeleton" />
        <div className="h-[180px] w-full kc-skeleton" />
      </div>
      <div className="lg:col-span-7 kc-surface p-5 h-[260px] space-y-4">
        <div className="h-4 w-44 kc-skeleton" />
        <div className="h-[180px] w-full kc-skeleton" />
      </div>
    </div>
  </div>
);
