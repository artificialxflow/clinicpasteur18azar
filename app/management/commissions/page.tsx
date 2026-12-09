'use client';

import React, { useMemo, useState } from 'react';
import { CreditCard, Plus, Trash2 } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useClinic } from '@/src/context/ClinicContext';
import {
  DEPARTMENT_LABELS,
  ROLE_LABELS,
  formatRials,
  toEnglishDigits,
  toPersianDigits,
} from '@/src/lib/format';
import type { Department, StaffRole } from '@/src/types/clinic';

export default function CommissionsManagementPage() {
  const {
    branches,
    activeBranchId,
    physicians,
    commissionRules,
    visits,
    upsertCommissionRule,
    deleteCommissionRule,
  } = useClinic();

  const [personnelName, setPersonnelName] = useState(physicians[0]?.name ?? '');
  const [role, setRole] = useState<StaffRole>('dentist');
  const [department, setDepartment] = useState<Department>('dental');
  const [branchId, setBranchId] = useState<string>('all');
  const [type, setType] = useState<'percent' | 'fixed'>('percent');
  const [value, setValue] = useState('45');
  const [filterBranch, setFilterBranch] = useState<string>(activeBranchId);
  const [errorMsg, setErrorMsg] = useState('');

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

  // Calculate live estimated commission from finalized visits
  const commissionSummary = useMemo(() => {
    const scopedVisits = visits.filter(
      (v) => v.status === 'final' && (filterBranch === 'all' || v.branchId === filterBranch)
    );

    return commissionRules.map((rule) => {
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
      const netBase = Math.max(0, grossWork - consumables);
      const earned =
        rule.type === 'percent'
          ? Math.round(netBase * (rule.value / 100))
          : matchedVisits.length * rule.value;

      return {
        rule,
        visitsCount: matchedVisits.length,
        grossWork,
        consumables,
        earned,
      };
    });
  }, [commissionRules, visits, filterBranch]);

  const totalEarnedAll = useMemo(
    () => commissionSummary.reduce((sum, r) => sum + r.earned, 0),
    [commissionSummary]
  );

  return (
    <AppShell
      title="پورسانت پزشکان و پرسنل"
      subtitle="تعریف نرخ درصدی یا ثابت برای دندانپزشکان، پزشکان اورژانس، متخصصین و محاسبه آنی حق‌الزحمه"
      actions={
        <select
          value={filterBranch}
          onChange={(e) => setFilterBranch(e.target.value)}
          className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
        >
          <option value="all">محاسبه در همه شعب</option>
          {branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      }
    >
      <div className="space-y-5">
        {/* KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
            <div className="text-xs text-slate-500">تعداد قراردادهای پورسانت فعال</div>
            <div className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
              {toPersianDigits(commissionRules.length)} نفر
            </div>
          </div>
          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
            <div className="text-xs text-slate-500">جمع کارکرد مشمول محاسبه</div>
            <div className="mt-1 text-xl font-bold text-indigo-700 tabular-nums">
              {formatRials(commissionSummary.reduce((s, r) => s + r.grossWork, 0))} ریال
            </div>
          </div>
          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
            <div className="text-xs text-slate-500">جمع پورسانت قابل پرداخت</div>
            <div className="mt-1 text-xl font-bold text-emerald-700 tabular-nums">
              {formatRials(totalEarnedAll)} ریال
            </div>
          </div>
        </div>

        {/* Add Rule Form */}
        <form
          onSubmit={handleAddRule}
          className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4"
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
              <label className="block text-slate-600 mb-1">نوع و مقدار</label>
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
            جدول محاسبه زنده پورسانت بر اساس قبض‌های نهایی‌شده
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 text-[11px]">
                  <th className="py-2.5 text-start font-medium">نام پزشک / پرسنل</th>
                  <th className="py-2.5 text-start font-medium">نقش و بخش</th>
                  <th className="py-2.5 text-start font-medium">شعبه</th>
                  <th className="py-2.5 text-start font-medium">نرخ پورسانت</th>
                  <th className="py-2.5 text-start font-medium">تعداد قبض</th>
                  <th className="py-2.5 text-start font-medium">جمع کارکرد (ریال)</th>
                  <th className="py-2.5 text-start font-medium">کسر مواد مصرفی</th>
                  <th className="py-2.5 text-start font-medium">پورسانت محاسبه‌شده</th>
                  <th className="py-2.5 text-end font-medium">حذف</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {commissionSummary.map(({ rule, visitsCount, grossWork, consumables, earned }) => {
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
                          : `${formatRials(rule.value)} ریال / ویزیت`}
                      </td>
                      <td className="py-3 tabular-nums">{toPersianDigits(visitsCount)}</td>
                      <td className="py-3 tabular-nums">{formatRials(grossWork)}</td>
                      <td className="py-3 text-amber-700 tabular-nums">
                        {formatRials(consumables)}
                      </td>
                      <td className="py-3 font-bold text-emerald-700 tabular-nums">
                        {formatRials(earned)} ریال
                      </td>
                      <td className="py-3 text-end">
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
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
