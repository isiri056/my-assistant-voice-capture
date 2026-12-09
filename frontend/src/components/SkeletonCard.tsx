import React from 'react';

export const SkeletonCard: React.FC = () => {
  return (
    <div className="surface-card p-5 animate-pulse">
      <div className="flex items-center justify-between mb-3">
        <div className="h-4 w-1/3 rounded bg-[var(--bg-oat)]" />
        <div className="h-5 w-16 rounded-full bg-[var(--bg-oat)]" />
      </div>
      <div className="space-y-2 mb-4">
        <div className="h-3 w-full rounded bg-[var(--bg-oat)]" />
        <div className="h-3 w-4/5 rounded bg-[var(--bg-oat)]" />
      </div>
      <div className="flex items-center justify-between pt-3 border-t border-[var(--border-color)]">
        <div className="h-3 w-24 rounded bg-[var(--bg-oat)]" />
        <div className="h-3 w-16 rounded bg-[var(--bg-oat)]" />
      </div>
    </div>
  );
};
