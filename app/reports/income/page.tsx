'use client';

import React, { useMemo, useState } from 'react';
import { BarChart3, Printer } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { SegmentedTabs } from '@/components/SegmentedTabs';
import { useClinic } from '@/src/context/ClinicContext';
import { formatRials, toPersianDigits } from '@/src/lib/format';
import type { Department } from '@/src/types/clinic';

export default function InsuranceIncomeReportPage() {
  const { branches, activeBranchId, visits } = useClinic();

  const [branchFilter, setBranchFilter] = useState<string>(activeBranchId);
  const [deptFilter, setDeptFilter] = useState<'all' | Department>('all');

  const rows = useMemo(() => {
    const map = new Map<
      string,
      { insurer: string; count: number; gross: number; orgShare: number; patientShare: number }
    >();

    for (const v of visits) {
      if (v.status !== 'final') continue;
      if (branchFilter !== 'all' && v.branchId !== branchFilter) continue;
      if (deptFilter !== 'all' && v.department !== deptFilter) continue;

      const gross = v.lines.reduce((s, l) => s + l.unitPrice * l.qty, 0);
      const orgShare = v.lines.reduce((s, l) => s + l.orgShare, 0);
      const patientShare = v.lines.reduce((s, l) => s + l.patientShare, 0);

      const prev = map.get(v.insurerName) ?? {
        insurer: v.insurerName,
        count: 0,
        gross: 0,
        orgShare: 0,
        patientShare: 0,
      };
      prev.count += 1;
      prev.gross += gross;
      prev.orgShare += orgShare;
      prev.patientShare += patientShare;
      map.set(v.insurerName, prev);
    }

    return Array.from(map.values()).sort((a, b) => b.gross - a.gross);
  }, [visits, branchFilter, deptFilter]);

  const totals = useMemo(
    () =>
      rows.reduce(
        (acc, r) => ({
          count: acc.count + r.count,
          gross: acc.gross + r.gross,
          orgShare: acc.orgShare + r.orgShare,
          patientShare: acc.patientShare + r.patientShare,
        }),
        { count: 0, gross: 0, orgShare: 0, patientShare: 0 }
      ),
    [rows]
  );

  return (
    <AppShell
      title="درآمد بیمه‌های طرف قرارداد"
      subtitle="تفکیک کارکرد، سهم سازمان بیمه‌گر و سهم مراجع به تفکیک هر بیمه و بخش کلینیک"
      actions={
        <div className="flex items-center gap-2 no-print">
          <select
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
          >
            <option value="all">همه شعب</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>چاپ گزارش</span>
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        <div className="no-print bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
          <SegmentedTabs
            value={deptFilter}
            onChange={(val) => setDeptFilter(val as 'all' | Department)}
            items={[
              { value: 'all', label: 'همه بخش‌ها' },
              { value: 'dental', label: 'دندانپزشکی' },
              { value: 'emergency', label: 'اورژانس' },
              { value: 'laser', label: 'لیزر و زیبایی' },
              { value: 'specialists', label: 'متخصصین' },
            ]}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
            <div className="text-xs text-slate-500">جمع کل کارکرد بیمه‌ای و آزاد</div>
            <div className="mt-1 text-xl font-bold text-indigo-700 tabular-nums">
              {formatRials(totals.gross)} تومان
            </div>
          </div>
          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
            <div className="text-xs text-slate-500">جمع مطالبات از سازمان‌های بیمه‌گر</div>
            <div className="mt-1 text-xl font-bold text-teal-700 tabular-nums">
              {formatRials(totals.orgShare)} تومان
            </div>
          </div>
          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
            <div className="text-xs text-slate-500">جمع سهم پرداختی مراجعین</div>
            <div className="mt-1 text-xl font-bold text-emerald-700 tabular-nums">
              {formatRials(totals.patientShare)} تومان
            </div>
          </div>
        </div>

        <section className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-indigo-600" />
            <h2 className="text-sm font-bold text-slate-900">جدول درآمد به تفکیک بیمه‌گر</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 text-[11px]">
                  <th className="py-2.5 text-start font-medium">نام بیمه‌گر / تعرفه</th>
                  <th className="py-2.5 text-center font-medium">تعداد قبض</th>
                  <th className="py-2.5 text-start font-medium">کارکرد کل (تومان)</th>
                  <th className="py-2.5 text-start font-medium">سهم سازمان (تومان)</th>
                  <th className="py-2.5 text-start font-medium">سهم بیمار (تومان)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.insurer} className="hover:bg-slate-50/70">
                    <td className="py-3 font-bold text-slate-900">{r.insurer}</td>
                    <td className="py-3 text-center tabular-nums">{toPersianDigits(r.count)}</td>
                    <td className="py-3 font-bold tabular-nums">{formatRials(r.gross)}</td>
                    <td className="py-3 font-bold text-teal-700 tabular-nums">
                      {formatRials(r.orgShare)}
                    </td>
                    <td className="py-3 font-bold text-indigo-700 tabular-nums">
                      {formatRials(r.patientShare)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
