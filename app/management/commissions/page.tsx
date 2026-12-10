'use client';

import React, { useMemo, useState } from 'react';
import { CreditCard, Download, Filter, Plus, Printer, Trash2 } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useClinic } from '@/src/context/ClinicContext';
import {
  CURRENT_SHAMSI_DATE,
  DEPARTMENT_LABELS,
  ROLE_LABELS,
  SHIFT_LABELS,
  downloadCsvWithBom,
  formatToman,
  toEnglishDigits,
  toPersianDigits,
} from '@/src/lib/format';
import type { Department, ShiftType, StaffRole } from '@/src/types/clinic';

export default function CommissionsManagementPage() {
  const {
    branches,
    activeBranchId,
    physicians,
    commissionRules,
    visits,
    completedDentalServices,
    upsertCommissionRule,
    deleteCommissionRule,
  } = useClinic();

  // New Rule Form State
  const [personnelName, setPersonnelName] = useState(physicians[0]?.name ?? '');
  const [role, setRole] = useState<StaffRole>('dentist');
  const [department, setDepartment] = useState<Department>('dental');
  const [branchId, setBranchId] = useState<string>('all');
  const [type, setType] = useState<'percent' | 'fixed'>('percent');
  const [value, setValue] = useState('45');
  const [errorMsg, setErrorMsg] = useState('');

  // Combined Filters: Branch, Role, Personnel, Date Range, Shift
  const [filterBranch, setFilterBranch] = useState<string>(activeBranchId);
  const [filterRole, setFilterRole] = useState<'all' | StaffRole>('all');
  const [filterPersonnel, setFilterPersonnel] = useState<string>('all');
  const [filterShift, setFilterShift] = useState<'all' | ShiftType>('all');
  const [fromDate, setFromDate] = useState<string>('1405/09/01');
  const [toDate, setToDate] = useState<string>(CURRENT_SHAMSI_DATE);

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    const numericVal = Number(toEnglishDigits(value).replace(/[^\d]/g, ''));
    const res = upsertCommissionRule({
      personnelName,
      role,
      department,
      branchId,
      type,
      value: numericVal,
      active: true,
    });
    if (!res.ok) {
      setErrorMsg(res.error ?? 'خطا در ثبت قانون پورسانت.');
      return;
    }
    setErrorMsg('');
  };

  // Calculate live estimated commission from finalized visits with combined filters + dentist discount deduction
  const commissionSummary = useMemo(() => {
    const fDate = toEnglishDigits(fromDate.trim());
    const tDate = toEnglishDigits(toDate.trim());

    const scopedVisits = visits.filter((v) => {
      if (v.status !== 'final') return false;
      if (filterBranch !== 'all' && v.branchId !== filterBranch) return false;
      if (filterShift !== 'all' && v.shift !== filterShift) return false;
      const d = toEnglishDigits(v.shamsiDate);
      if (fDate && d < fDate) return false;
      if (tDate && d > tDate) return false;
      return true;
    });

    const filteredRules = commissionRules.filter((rule) => {
      if (filterRole !== 'all' && rule.role !== filterRole) return false;
      if (filterPersonnel !== 'all' && rule.personnelName !== filterPersonnel) return false;
      return true;
    });

    return filteredRules.map((rule) => {
      const matchedVisits = scopedVisits.filter(
        (v) =>
          v.physicianName === rule.personnelName &&
          (rule.branchId === 'all' || v.branchId === rule.branchId)
      );
      const grossWork = matchedVisits.reduce(
        (sum, v) => sum + v.lines.reduce((s, l) => s + l.unitPrice * l.qty, 0),
        0
      );
      const consumables = matchedVisits.reduce((sum, v) => sum + (v.consumablesTotal ?? 0), 0);
      const labDeduction =
        rule.department === 'dental'
          ? completedDentalServices
              .filter((c) => {
                if (c.dentistName !== rule.personnelName || !c.hasLaboratory) return false;
                if (filterShift !== 'all' && c.shift && c.shift !== filterShift) return false;
                const cd = toEnglishDigits(c.date);
                if (fDate && cd < fDate) return false;
                if (tDate && cd > tDate) return false;
                return true;
              })
              .reduce((s, c) => s + (c.labCost ?? 0), 0)
          : 0;

      const dentistDiscountShare = matchedVisits.reduce(
        (sum, v) => sum + (v.dentistDiscountAmount ?? 0),
        0
      );

      const netBase = Math.max(0, grossWork - consumables - labDeduction);
      const rawEarned =
        rule.type === 'percent'
          ? Math.round(netBase * (rule.value / 100))
          : matchedVisits.length * rule.value;
      const earned = Math.max(0, rawEarned - dentistDiscountShare);

      return {
        rule,
        visitsCount: matchedVisits.length,
        grossWork,
        consumables,
        labDeduction,
        dentistDiscountShare,
        earned,
      };
    });
  }, [
    commissionRules,
    visits,
    completedDentalServices,
    filterBranch,
    filterRole,
    filterPersonnel,
    filterShift,
    fromDate,
    toDate,
  ]);

  const totalGrossAll = useMemo(
    () => commissionSummary.reduce((sum, r) => sum + r.grossWork, 0),
    [commissionSummary]
  );
  const totalDiscountDeductedAll = useMemo(
    () => commissionSummary.reduce((sum, r) => sum + r.dentistDiscountShare, 0),
    [commissionSummary]
  );
  const totalEarnedAll = useMemo(
    () => commissionSummary.reduce((sum, r) => sum + r.earned, 0),
    [commissionSummary]
  );

  const handleExportExcel = () => {
    const headers = [
      'نام پزشک / پرسنل',
      'نقش',
      'بخش',
      'شعبه',
      'نرخ پورسانت',
      'تعداد قبض',
      'کارکرد کل (تومان)',
      'کسر مواد مصرفی (تومان)',
      'کسر لابراتوار (تومان)',
      'کسر سهم تخفیف دندانپزشک (تومان)',
      'پورسانت خالص قابل پرداخت (تومان)',
    ];
    const rows = commissionSummary.map((r) => [
      r.rule.personnelName,
      ROLE_LABELS[r.rule.role],
      DEPARTMENT_LABELS[r.rule.department],
      r.rule.branchId === 'all'
        ? 'همه شعب'
        : branches.find((b) => b.id === r.rule.branchId)?.name ?? '—',
      r.rule.type === 'percent' ? `${r.rule.value}%` : `${r.rule.value} تومان/ویزیت`,
      r.visitsCount,
      r.grossWork,
      r.consumables,
      r.labDeduction,
      r.dentistDiscountShare,
      r.earned,
    ]);
    downloadCsvWithBom(`commissions-${CURRENT_SHAMSI_DATE.replace(/\//g, '-')}.csv`, headers, rows);
  };

  return (
    <AppShell
      title="پورسانت پزشکان و پرسنل"
      subtitle="فیلترهای ترکیبی (شعبه، نقش، پرسنل، بازه تاریخ و شیفت)، کسر خودکار سهم تخفیف دندانپزشک، مواد مصرفی و لابراتوار با خروجی اکسل و چاپ"
      action={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-bold cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>خروجی Excel</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>چاپ گزارش</span>
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Combined Filters Bar */}
        <section className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs space-y-3 text-xs">
          <div className="flex items-center gap-2 font-bold text-slate-800">
            <Filter className="w-4 h-4 text-indigo-600" />
            <span>فیلتر ترکیبی گزارش پورسانت</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">شعبه</label>
              <select
                value={filterBranch}
                onChange={(e) => setFilterBranch(e.target.value)}
                className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="all">همه شعب</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">نقش تخصصی</label>
              <select
                value={filterRole}
                onChange={(e) => setFilterRole(e.target.value as 'all' | StaffRole)}
                className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="all">همه نقش‌ها</option>
                {(
                  [
                    'dentist',
                    'specialist_dentist',
                    'physician',
                    'specialist_physician',
                    'nurse',
                    'reception',
                  ] as StaffRole[]
                ).map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">پزشک / پرسنل</label>
              <select
                value={filterPersonnel}
                onChange={(e) => setFilterPersonnel(e.target.value)}
                className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="all">همه پرسنل</option>
                {commissionRules.map((c) => (
                  <option key={c.id} value={c.personnelName}>
                    {c.personnelName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">شیفت کاری</label>
              <select
                value={filterShift}
                onChange={(e) => setFilterShift(e.target.value as 'all' | ShiftType)}
                className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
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
              <label className="block text-[11px] text-slate-500 mb-1">از تاریخ (شمسی)</label>
              <input
                type="text"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                placeholder="1405/09/01"
                className="w-full px-2.5 py-2 border border-slate-200 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">تا تاریخ (شمسی)</label>
              <input
                type="text"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                placeholder="1405/09/30"
                className="w-full px-2.5 py-2 border border-slate-200 rounded-lg tabular-nums"
              />
            </div>
          </div>
        </section>

        {/* KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
            <div className="text-xs text-slate-500">قراردادهای پورسانت فیلترشده</div>
            <div className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
              {toPersianDigits(commissionSummary.length)} نفر
            </div>
          </div>
          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
            <div className="text-xs text-slate-500">جمع کارکرد مشمول محاسبه</div>
            <div className="mt-1 text-xl font-bold text-indigo-700 tabular-nums">
              {formatToman(totalGrossAll)} <span className="text-xs font-normal">تومان</span>
            </div>
          </div>
          <div className="bg-white border border-rose-200/80 rounded-2xl p-4 shadow-xs">
            <div className="text-xs text-rose-700">کسر سهم تخفیف دندانپزشکان</div>
            <div className="mt-1 text-xl font-bold text-rose-600 tabular-nums">
              -{formatToman(totalDiscountDeductedAll)}{' '}
              <span className="text-xs font-normal">تومان</span>
            </div>
          </div>
          <div className="bg-white border border-emerald-200/80 rounded-2xl p-4 shadow-xs">
            <div className="text-xs text-emerald-700">جمع پورسانت خالص قابل پرداخت</div>
            <div className="mt-1 text-xl font-bold text-emerald-700 tabular-nums">
              {formatToman(totalEarnedAll)} <span className="text-xs font-normal">تومان</span>
            </div>
          </div>
        </div>

        {/* Add Rule Form */}
        <form
          onSubmit={handleAddRule}
          className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4 print:hidden"
        >
          <div className="flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-indigo-600" />
            <h2 className="text-sm font-bold text-slate-900">ثبت قانون جدید پورسانت</h2>
          </div>

          {errorMsg && (
            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
            <div className="lg:col-span-2">
              <label className="block text-slate-600 mb-1">نام پزشک / پرسنل</label>
              <input
                list="physicians-list"
                value={personnelName}
                onChange={(e) => setPersonnelName(e.target.value)}
                required
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
              <datalist id="physicians-list">
                {physicians.map((ph) => (
                  <option key={ph.id} value={ph.name} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-slate-600 mb-1">نقش تخصصی</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as StaffRole)}
                className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
              >
                {(
                  [
                    'dentist',
                    'specialist_dentist',
                    'physician',
                    'specialist_physician',
                    'nurse',
                    'reception',
                  ] as StaffRole[]
                ).map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-600 mb-1">بخش</label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value as Department)}
                className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
              >
                {(['dental', 'emergency', 'laser', 'specialists'] as Department[]).map((d) => (
                  <option key={d} value={d}>
                    {DEPARTMENT_LABELS[d]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-600 mb-1">شعبه</label>
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="all">همه شعب</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-600 mb-1">نوع و مقدار (تومان / ٪)</label>
              <div className="flex gap-1.5">
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as 'percent' | 'fixed')}
                  className="w-20 px-1.5 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="percent">درصد</option>
                  <option value="fixed">ثابت</option>
                </select>
                <input
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  className="flex-1 min-w-0 px-2 py-2 border border-slate-200 rounded-lg tabular-nums"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>ثبت قانون پورسانت</span>
            </button>
          </div>
        </form>

        {/* Live Calculated Commission Table */}
        <section className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
          <h2 className="text-sm font-bold text-slate-900">
            جدول محاسبه زنده پورسانت (با کسر مواد مصرفی، لابراتوار و سهم تخفیف دندانپزشک)
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 text-[11px]">
                  <th className="py-2.5 text-start font-medium">نام پزشک / پرسنل</th>
                  <th className="py-2.5 text-start font-medium">نقش و بخش</th>
                  <th className="py-2.5 text-start font-medium">شعبه</th>
                  <th className="py-2.5 text-start font-medium">نرخ پورسانت</th>
                  <th className="py-2.5 text-center font-medium">قبض</th>
                  <th className="py-2.5 text-end font-medium">کارکرد کل (تومان)</th>
                  <th className="py-2.5 text-end font-medium">مواد + لابراتوار</th>
                  <th className="py-2.5 text-end font-medium">کسر سهم تخفیف دندانپزشک</th>
                  <th className="py-2.5 text-end font-medium">پورسانت خالص</th>
                  <th className="py-2.5 text-end font-medium print:hidden">حذف</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {commissionSummary.map(
                  ({
                    rule,
                    visitsCount,
                    grossWork,
                    consumables,
                    labDeduction,
                    dentistDiscountShare,
                    earned,
                  }) => {
                    const brName =
                      rule.branchId === 'all'
                        ? 'همه شعب'
                        : branches.find((b) => b.id === rule.branchId)?.name ?? '—';
                    return (
                      <tr key={rule.id} className="hover:bg-slate-50/70">
                        <td className="py-3 font-bold text-slate-900">{rule.personnelName}</td>
                        <td className="py-3 text-slate-600">
                          {ROLE_LABELS[rule.role]} · {DEPARTMENT_LABELS[rule.department]}
                        </td>
                        <td className="py-3 text-slate-600">{brName}</td>
                        <td className="py-3 font-bold text-indigo-700 tabular-nums">
                          {rule.type === 'percent'
                            ? `${toPersianDigits(rule.value)}٪`
                            : `${formatToman(rule.value)} تومان / ویزیت`}
                        </td>
                        <td className="py-3 text-center tabular-nums">
                          {toPersianDigits(visitsCount)}
                        </td>
                        <td className="py-3 text-end tabular-nums">{formatToman(grossWork)}</td>
                        <td className="py-3 text-end text-amber-700 tabular-nums">
                          {formatToman(consumables + labDeduction)}
                        </td>
                        <td className="py-3 text-end text-rose-700 font-bold tabular-nums">
                          {dentistDiscountShare > 0
                            ? `-${formatToman(dentistDiscountShare)}`
                            : '۰'}
                        </td>
                        <td className="py-3 text-end font-bold text-emerald-700 tabular-nums">
                          {formatToman(earned)} تومان
                        </td>
                        <td className="py-3 text-end print:hidden">
                          <button
                            type="button"
                            onClick={() => deleteCommissionRule(rule.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            aria-label="حذف قانون"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  }
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
