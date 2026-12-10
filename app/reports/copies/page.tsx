'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Printer, Search } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { SegmentedTabs } from '@/components/SegmentedTabs';
import { useClinic } from '@/src/context/ClinicContext';
import {
  DEPARTMENT_LABELS,
  DISCHARGE_LABELS,
  formatRials,
  toEnglishDigits,
  toPersianDigits,
} from '@/src/lib/format';
import type { Department } from '@/src/types/clinic';

export default function CopiesReportPage() {
  const { branches, activeBranchId, visits, patients, voidReasons } = useClinic();

  const [branchFilter, setBranchFilter] = useState<string>(activeBranchId);
  const [deptFilter, setDeptFilter] = useState<'all' | Department>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'final' | 'void'>('all');
  const [search, setSearch] = useState('');

  const filteredVisits = useMemo(() => {
    const q = toEnglishDigits(search.trim().toLowerCase());
    return visits.filter((v) => {
      if (branchFilter !== 'all' && v.branchId !== branchFilter) return false;
      if (deptFilter !== 'all' && v.department !== deptFilter) return false;
      if (statusFilter !== 'all' && v.status !== statusFilter) return false;
      if (!q) return true;
      const p = patients.find((pt) => pt.id === v.patientId);
      const hay = toEnglishDigits(
        `${v.receiptSerial} ${v.physicianName} ${v.insurerName} ${p?.firstName ?? ''} ${p?.lastName ?? ''} ${p?.fileNumber ?? ''}`.toLowerCase()
      );
      return hay.includes(q);
    });
  }, [visits, patients, branchFilter, deptFilter, statusFilter, search]);

  return (
    <AppShell
      title="لیست نسخ و وضعیت ابطال"
      subtitle="فهرست کامل قبض‌های صادرشده و ابطال‌شده با دسترسی سریع به چاپ حرارتی و مدیریت"
      actions={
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
      }
    >
      <div className="space-y-5">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
          <SegmentedTabs
            value={deptFilter}
            onChange={(val) => setDeptFilter(val as 'all' | Department)}
            items={[
              { value: 'all', label: 'همه بخش‌ها' },
              { value: 'dental', label: 'دندانپزشکی' },
              { value: 'emergency', label: 'اورژانس' },
              { value: 'laser', label: 'لیزر' },
              { value: 'specialists', label: 'متخصصین' },
            ]}
          />

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'final' | 'void')}
              className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
            >
              <option value="all">همه وضعیت‌ها</option>
              <option value="final">نهایی‌شده</option>
              <option value="void">ابطال‌شده</option>
            </select>
            <div className="relative w-56">
              <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="سریال، بیمار یا پزشک..."
                className="w-full ps-9 pe-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <section className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 text-[11px]">
                  <th className="py-2.5 text-start font-medium">سریال و تاریخ</th>
                  <th className="py-2.5 text-start font-medium">بیمار</th>
                  <th className="py-2.5 text-start font-medium">بخش و پزشک</th>
                  <th className="py-2.5 text-start font-medium">بیمه / ترخیص</th>
                  <th className="py-2.5 text-start font-medium">سهم بیمار</th>
                  <th className="py-2.5 text-start font-medium">وضعیت</th>
                  <th className="py-2.5 text-end font-medium">قبض</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredVisits.map((v) => {
                  const p = patients.find((pt) => pt.id === v.patientId);
                  const patShare = v.lines.reduce((s, l) => s + l.patientShare, 0);
                  const vr = voidReasons.find((r) => r.id === v.voidReasonId);
                  return (
                    <tr key={v.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5">
                        <div className="font-bold text-indigo-700 tabular-nums">
                          {toPersianDigits(v.receiptSerial)}
                        </div>
                        <div className="text-[10px] text-slate-500 tabular-nums">
                          {v.shamsiLabel}
                        </div>
                      </td>
                      <td className="py-2.5">
                        <div className="font-bold text-slate-900">
                          {p ? `${p.firstName} ${p.lastName}` : '—'}
                        </div>
                        <div className="text-[10px] text-slate-500 tabular-nums">
                          پرونده {toPersianDigits(p?.fileNumber ?? '—')}
                        </div>
                      </td>
                      <td className="py-2.5">
                        <div className="text-slate-800">{DEPARTMENT_LABELS[v.department]}</div>
                        <div className="text-[10px] text-slate-500">{v.physicianName}</div>
                      </td>
                      <td className="py-2.5">
                        <div className="text-teal-700 font-medium">{v.insurerName}</div>
                        <div className="text-[10px] text-slate-500">
                          {DISCHARGE_LABELS[v.dischargeType]}
                        </div>
                      </td>
                      <td className="py-2.5 font-bold tabular-nums">
                        {formatRials(patShare)} تومان
                      </td>
                      <td className="py-2.5">
                        {v.status === 'void' ? (
                          <div>
                            <span className="font-bold text-rose-600">ابطال‌شده</span>
                            {vr && (
                              <div className="text-[10px] text-rose-500">{vr.title}</div>
                            )}
                          </div>
                        ) : (
                          <span className="font-bold text-emerald-700">نهایی</span>
                        )}
                      </td>
                      <td className="py-2.5 text-end">
                        <Link
                          href={`/invoices/${v.id}`}
                          prefetch
                          className="inline-flex items-center gap-1 text-indigo-600 hover:underline font-medium"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>جزئیات / چاپ</span>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
