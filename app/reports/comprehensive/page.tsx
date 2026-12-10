'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Building2,
  Calendar,
  Filter,
  Package,
  Printer,
  RotateCcw,
  Wallet,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useClinic } from '@/src/context/ClinicContext';
import {
  CURRENT_SHAMSI_DATE,
  DEPARTMENT_LABELS,
  DISCHARGE_LABELS,
  SHIFT_LABELS,
  formatRials,
  parseShamsiComparable,
  toPersianDigits,
} from '@/src/lib/format';
import type { Department, ShiftType } from '@/src/types/clinic';

export default function ComprehensiveReportsPage() {
  const {
    branches,
    activeBranchId,
    visits,
    patients,
    services,
    physicians,
    users,
    commissionRules,
  } = useClinic();

  const [branchFilter, setBranchFilter] = useState<string>('all');
  const [shiftFilter, setShiftFilter] = useState<'all' | ShiftType>('all');
  const [deptFilter, setDeptFilter] = useState<'all' | Department>('all');
  const [personnelFilter, setPersonnelFilter] = useState<string>('all');
  const [serviceFilter, setServiceFilter] = useState<string>('all');
  const [settlementFilter, setSettlementFilter] = useState<'all' | 'insured' | 'free'>('all');
  const [onlyWithConsumables, setOnlyWithConsumables] = useState<boolean>(false);
  const [dateFrom, setDateFrom] = useState<string>('1405/09/01');
  const [dateTo, setDateTo] = useState<string>(CURRENT_SHAMSI_DATE);

  const resetFilters = () => {
    setBranchFilter('all');
    setShiftFilter('all');
    setDeptFilter('all');
    setPersonnelFilter('all');
    setServiceFilter('all');
    setSettlementFilter('all');
    setOnlyWithConsumables(false);
    setDateFrom('1405/09/01');
    setDateTo(CURRENT_SHAMSI_DATE);
  };

  const personnelOptions = useMemo(() => {
    const names = new Set<string>();
    physicians.forEach((p) => names.add(p.name));
    visits.forEach((v) => names.add(v.physicianName));
    return Array.from(names);
  }, [physicians, visits]);

  const filteredVisits = useMemo(() => {
    const fromNum = parseShamsiComparable(dateFrom);
    const toNum = parseShamsiComparable(dateTo);

    return visits.filter((v) => {
      if (v.status === 'void') return false;
      if (branchFilter !== 'all' && v.branchId !== branchFilter) return false;
      if (shiftFilter !== 'all' && v.shift !== shiftFilter) return false;
      if (deptFilter !== 'all' && v.department !== deptFilter) return false;
      if (personnelFilter !== 'all' && v.physicianName !== personnelFilter) return false;
      if (
        serviceFilter !== 'all' &&
        !v.lines.some((l) => l.serviceId === serviceFilter)
      ) {
        return false;
      }

      const isInsured =
        v.dischargeType === 'insured' ||
        (v.insurerName !== 'آزاد' && v.insurerName !== 'بیمه ندارد');
      if (settlementFilter === 'insured' && !isInsured) return false;
      if (settlementFilter === 'free' && isInsured) return false;

      if (onlyWithConsumables && !(v.consumablesTotal && v.consumablesTotal > 0)) {
        return false;
      }

      const vDateNum = parseShamsiComparable(v.shamsiDate);
      if (fromNum !== null && vDateNum !== null && vDateNum < fromNum) return false;
      if (toNum !== null && vDateNum !== null && vDateNum > toNum) return false;

      return true;
    });
  }, [
    visits,
    branchFilter,
    shiftFilter,
    deptFilter,
    personnelFilter,
    serviceFilter,
    settlementFilter,
    onlyWithConsumables,
    dateFrom,
    dateTo,
  ]);

  const kpis = useMemo(() => {
    let gross = 0;
    let orgShare = 0;
    let patientShare = 0;
    let consumables = 0;
    let estimatedCommissions = 0;

    for (const v of filteredVisits) {
      const vGross = v.lines.reduce((s, l) => s + l.unitPrice * l.qty, 0);
      const vOrg = v.lines.reduce((s, l) => s + l.orgShare, 0);
      const vPat = v.lines.reduce((s, l) => s + l.patientShare, 0);
      const vCons = v.consumablesTotal ?? 0;

      gross += vGross;
      orgShare += vOrg;
      patientShare += vPat;
      consumables += vCons;

      const rule = commissionRules.find(
        (r) =>
          r.active &&
          r.personnelName === v.physicianName &&
          (r.branchId === 'all' || r.branchId === v.branchId)
      );
      if (rule) {
        estimatedCommissions +=
          rule.type === 'percent'
            ? Math.round(Math.max(0, vGross - vCons) * (rule.value / 100))
            : rule.value;
      }
    }

    return {
      count: filteredVisits.length,
      gross,
      orgShare,
      patientShare,
      consumables,
      estimatedCommissions,
    };
  }, [filteredVisits, commissionRules]);

  const branchBreakdown = useMemo(() => {
    return branches.map((br) => {
      const brVisits = filteredVisits.filter((v) => v.branchId === br.id);
      const gross = brVisits.reduce(
        (s, v) => s + v.lines.reduce((acc, l) => acc + l.unitPrice * l.qty, 0),
        0
      );
      const insuredCount = brVisits.filter(
        (v) => v.insurerName !== 'آزاد' && v.insurerName !== 'بیمه ندارد'
      ).length;
      const consumables = brVisits.reduce((s, v) => s + (v.consumablesTotal ?? 0), 0);
      return {
        branch: br,
        count: brVisits.length,
        gross,
        insuredCount,
        freeCount: brVisits.length - insuredCount,
        consumables,
      };
    });
  }, [branches, filteredVisits]);

  return (
    <AppShell
      title="گزارش‌گیری جامع و چندبعدی شعب"
      subtitle="فیلتر ترکیبی بر اساس کارکرد شعبه، شیفت، بازه تاریخ، پرسنل، بخش، نوع خدمت، مواد مصرفی و نوع تسویه (بیمه‌ای یا آزاد)"
      actions={
        <div className="flex items-center gap-2 no-print">
          <button
            type="button"
            onClick={() => {
              setBranchFilter(activeBranchId);
              setDateFrom(CURRENT_SHAMSI_DATE);
              setDateTo(CURRENT_SHAMSI_DATE);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Calendar className="w-3.5 h-3.5 text-indigo-600" />
            <span>گزارش امروز شعبه جاری</span>
          </button>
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
        {/* Multi-Dimensional Filter Panel */}
        <section className="no-print bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-indigo-600" />
              <h2 className="text-sm font-bold text-slate-900">فیلترهای ترکیبی گزارش</h2>
            </div>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-indigo-700 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>بازنشانی فیلترها</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block text-slate-600 mb-1">شعبه کلینیک</label>
              <select
                value={branchFilter}
                onChange={(e) => setBranchFilter(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="all">همه شعب (تجمیعی)</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-600 mb-1">شیفت کاری</label>
              <select
                value={shiftFilter}
                onChange={(e) => setShiftFilter(e.target.value as 'all' | ShiftType)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="all">همه شیفت‌ها</option>
                {(['morning', 'evening', 'night'] as ShiftType[]).map((s) => (
                  <option key={s} value={s}>
                    {SHIFT_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-600 mb-1">از تاریخ (شمسی)</label>
              <input
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                placeholder="1405/09/01"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums"
              />
            </div>

            <div>
              <label className="block text-slate-600 mb-1">تا تاریخ (شمسی)</label>
              <input
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                placeholder={CURRENT_SHAMSI_DATE}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums"
              />
            </div>

            <div>
              <label className="block text-slate-600 mb-1">پزشک / دندانپزشک / پرسنل</label>
              <select
                value={personnelFilter}
                onChange={(e) => setPersonnelFilter(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="all">همه پزشکان و پرسنل</option>
                {personnelOptions.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-600 mb-1">بخش کلینیک</label>
              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value as 'all' | Department)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="all">همه بخش‌ها</option>
                {(['dental', 'emergency', 'laser', 'specialists'] as Department[]).map((d) => (
                  <option key={d} value={d}>
                    {DEPARTMENT_LABELS[d]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-600 mb-1">نوع خدمت</label>
              <select
                value={serviceFilter}
                onChange={(e) => setServiceFilter(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="all">همه خدمات</option>
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title} ({DEPARTMENT_LABELS[s.department]})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-600 mb-1">نوع تسویه (بیمه‌ای یا آزاد)</label>
              <select
                value={settlementFilter}
                onChange={(e) =>
                  setSettlementFilter(e.target.value as 'all' | 'insured' | 'free')
                }
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="all">همه موارد (بیمه‌ای و آزاد)</option>
                <option value="insured">فقط بیمه‌ای</option>
                <option value="free">فقط آزاد</option>
              </select>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={onlyWithConsumables}
              onChange={(e) => setOnlyWithConsumables(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>فقط نمایش قبض‌های دارای هزینه مواد مصرفی و تجهیزات</span>
          </label>
        </section>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
            <div className="text-[11px] text-slate-500">تعداد قبض‌های فیلترشده</div>
            <div className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
              {toPersianDigits(kpis.count)} قبض
            </div>
          </div>
          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
            <div className="text-[11px] text-slate-500">جمع کارکرد ناخالص</div>
            <div className="mt-1 text-lg font-bold text-indigo-700 tabular-nums">
              {formatRials(kpis.gross)} تومان
            </div>
          </div>
          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
            <div className="text-[11px] text-slate-500">سهم سازمان‌های بیمه‌گر</div>
            <div className="mt-1 text-lg font-bold text-teal-700 tabular-nums">
              {formatRials(kpis.orgShare)} تومان
            </div>
          </div>
          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
            <div className="text-[11px] text-slate-500 flex items-center gap-1">
              <Package className="w-3.5 h-3.5 text-amber-600" />
              <span>هزینه مواد مصرفی</span>
            </div>
            <div className="mt-1 text-lg font-bold text-amber-700 tabular-nums">
              {formatRials(kpis.consumables)} تومان
            </div>
          </div>
          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs col-span-2 lg:col-span-1">
            <div className="text-[11px] text-slate-500 flex items-center gap-1">
              <Wallet className="w-3.5 h-3.5 text-emerald-600" />
              <span>پورسانت تخمینی</span>
            </div>
            <div className="mt-1 text-lg font-bold text-emerald-700 tabular-nums">
              {formatRials(kpis.estimatedCommissions)} تومان
            </div>
          </div>
        </div>

        {/* Branch Breakdown Comparison */}
        <section className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-indigo-600" />
            <h2 className="text-sm font-bold text-slate-900">مقایسه کارکرد به تفکیک شعبه</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {branchBreakdown.map((item) => (
              <div
                key={item.branch.id}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="font-bold text-slate-900">{item.branch.name}</div>
                  <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
                    {toPersianDigits(item.count)} قبض · بیمه‌ای: {toPersianDigits(item.insuredCount)} · آزاد:{' '}
                    {toPersianDigits(item.freeCount)}
                  </div>
                </div>
                <div className="text-end">
                  <div className="font-bold text-indigo-700 tabular-nums">
                    {formatRials(item.gross)} تومان
                  </div>
                  <div className="text-[11px] text-amber-700 tabular-nums mt-0.5">
                    مصرفی: {formatRials(item.consumables)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Detailed Report Table */}
        <section className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
          <h2 className="text-sm font-bold text-slate-900">ریز تراکنش‌ها و عملکرد</h2>
          {filteredVisits.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              هیچ رکوردی مطابق فیلترهای انتخاب‌شده یافت نشد.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 text-[11px]">
                    <th className="py-2.5 text-start font-medium">سریال / تاریخ</th>
                    <th className="py-2.5 text-start font-medium">شعبه و شیفت</th>
                    <th className="py-2.5 text-start font-medium">بیمار</th>
                    <th className="py-2.5 text-start font-medium">بخش / پزشک</th>
                    <th className="py-2.5 text-start font-medium">نوع تسویه</th>
                    <th className="py-2.5 text-start font-medium">کارکرد کل</th>
                    <th className="py-2.5 text-start font-medium">مواد مصرفی</th>
                    <th className="py-2.5 text-start font-medium">ثبت‌کننده</th>
                    <th className="py-2.5 text-end font-medium no-print">قبض</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredVisits.map((v) => {
                    const br = branches.find((b) => b.id === v.branchId);
                    const pat = patients.find((p) => p.id === v.patientId);
                    const creator = users.find((u) => u.id === v.createdByUserId);
                    const gross = v.lines.reduce((s, l) => s + l.unitPrice * l.qty, 0);
                    return (
                      <tr key={v.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5">
                          <div className="font-bold text-indigo-700 tabular-nums">
                            {toPersianDigits(v.receiptSerial)}
                          </div>
                          <div className="text-[10px] text-slate-500 tabular-nums">
                            {toPersianDigits(v.shamsiDate)} · {toPersianDigits(v.shamsiTime)}
                          </div>
                        </td>
                        <td className="py-2.5">
                          <div className="text-slate-800">{br?.name ?? '—'}</div>
                          <div className="text-[10px] text-slate-500">
                            {SHIFT_LABELS[v.shift]}
                          </div>
                        </td>
                        <td className="py-2.5 text-slate-800">
                          {pat ? `${pat.firstName} ${pat.lastName}` : '—'}
                        </td>
                        <td className="py-2.5">
                          <div className="font-medium text-slate-900">
                            {DEPARTMENT_LABELS[v.department]}
                          </div>
                          <div className="text-[10px] text-slate-500">{v.physicianName}</div>
                        </td>
                        <td className="py-2.5">
                          <div className="text-teal-700 font-medium">{v.insurerName}</div>
                          <div className="text-[10px] text-slate-500">
                            {DISCHARGE_LABELS[v.dischargeType]}
                          </div>
                        </td>
                        <td className="py-2.5 font-bold tabular-nums">
                          {formatRials(gross)} تومان
                        </td>
                        <td className="py-2.5 text-amber-700 tabular-nums">
                          {formatRials(v.consumablesTotal ?? 0)}
                        </td>
                        <td className="py-2.5 text-slate-600">
                          {creator?.displayName ?? 'پذیرش'}
                        </td>
                        <td className="py-2.5 text-end no-print">
                          <Link
                            href={`/invoices/${v.id}`}
                            prefetch
                            className="text-indigo-600 hover:underline font-medium"
                          >
                            مشاهده
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
