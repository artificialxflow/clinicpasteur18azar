'use client';

import React, { useId } from 'react';
import { motion } from 'motion/react';

export interface SegmentedTabOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedTabsProps<T extends string> {
  id?: string;
  options?: Array<SegmentedTabOption<T>>;
  items?: Array<SegmentedTabOption<T>>;
  value: T;
  onChange: (next: T) => void;
  bgClassName?: string;
}

const TAB_SPRING = {
  type: 'spring' as const,
  stiffness: 440,
  damping: 34,
  mass: 0.75,
};

export function SegmentedTabs<T extends string>({
  id,
  options,
  items,
  value,
  onChange,
  bgClassName = 'bg-slate-100',
}: SegmentedTabsProps<T>) {
  const autoId = useId();
  const resolvedId = id ?? autoId;
  const tabOptions = options ?? items ?? [];

  return (
    <div
      className={`inline-flex flex-wrap p-1 ${bgClassName} border border-slate-200 rounded-lg`}
      role="tablist"
    >
      {tabOptions.map((opt) => {
        const isActive = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(opt.value)}
            className={`relative px-3.5 py-1.5 text-xs rounded-md transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
              isActive
                ? 'text-white font-medium'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {isActive && (
              <motion.span
                layoutId={`segmented-tab-${resolvedId}`}
                transition={TAB_SPRING}
                className="absolute inset-0 rounded-md bg-indigo-600 shadow-xs"
                aria-hidden="true"
              />
            )}
            <span className="relative z-10">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
