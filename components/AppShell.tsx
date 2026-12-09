'use client';

import React from 'react';

interface AppShellProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

export function AppShell({ title, subtitle, action, actions, children }: AppShellProps) {
  const headerAction = action ?? actions;
  return (
    <div className="animate-page-enter space-y-5">
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-1 border-b border-slate-200/80">
        <div className="min-w-0 pb-2">
          <h1 className="text-lg lg:text-xl font-bold text-slate-900 leading-snug truncate">
            {title}
          </h1>
          {subtitle && (
            <p className="text-xs sm:text-[13px] text-slate-500 mt-1 leading-6">
              {subtitle}
            </p>
          )}
        </div>
        {headerAction && (
          <div className="flex flex-wrap items-center gap-2 shrink-0 pb-2">
            {headerAction}
          </div>
        )}
      </div>

      {children}
    </div>
  );
}
