'use client';

import React from 'react';
import { AlertOctagon } from 'lucide-react';
import { useClinic } from '@/src/context/ClinicContext';

interface InsuranceRulesAlertProps {
  insurerNames: Array<string | undefined>;
}

/**
 * Bold red «توجهات و ضوابط بیمه» alert box displayed across reception, dental,
 * emergency, laser, and specialists desks whenever a contracted insurer with rules is active.
 */
export function InsuranceRulesAlert({ insurerNames }: InsuranceRulesAlertProps) {
  const { insuranceCompanies } = useClinic();
  const uniqueNames = Array.from(
    new Set(
      insurerNames.filter(
        (n): n is string => Boolean(n && n !== 'آزاد' && n !== 'ندارد' && n !== 'بیمه ندارد')
      )
    )
  );

  const matched = uniqueNames
    .map((name) => insuranceCompanies.find((c) => c.name === name && c.rules.trim()))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  if (matched.length === 0) return null;

  return (
    <div className="rounded-xl bg-rose-50 border-2 border-rose-500 p-3.5 text-rose-900 space-y-2 shadow-xs">
      <div className="flex items-center gap-2 font-bold text-xs text-rose-800">
        <AlertOctagon className="w-4 h-4 text-rose-600 shrink-0" />
        <span>توجهات و ضوابط الزامی بیمه طرف قرارداد</span>
      </div>
      <div className="space-y-1.5">
        {matched.map((ins) => (
          <div key={ins.id} className="text-xs leading-6 font-semibold text-rose-900">
            <span className="inline-block px-1.5 py-0.5 rounded bg-rose-600 text-white text-[11px] font-bold me-2">
              {ins.name}
            </span>
            <span>{ins.rules}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
