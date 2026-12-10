'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  CreditCard,
  FileText,
  Search,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { SegmentedTabs } from '@/components/SegmentedTabs';
import { useClinic } from '@/src/context/ClinicContext';
import {
  CURRENT_SHAMSI_DATE,
  DEPARTMENT_LABELS,
  DISCHARGE_LABELS,
  HIGH_RISK_CONDITIONS,
  PAYMENT_METHOD_LABELS,
  formatRials,
  isCoverageExpired,
  toEnglishDigits,
  toPersianDigits,
} from '@/src/lib/format';
import type { Department, Patient, PaymentMethod } from '@/src/types/clinic';

export default function PatientsPage() {
  const {
    activeBranch,
    activeBranchId,
    patients,
    getPatientCoverage,
    getPatientBalance,
    getPatientLoan,
    settlePatientCredit,
  } = useClinic();

  const [deptFilter, setDeptFilter] = useState<'all' | Department>('all');
  const [search, setSearch] = useState('');
  const [settleTarget, setSettleTarget] = useState<Patient | null>(null);
  const [settleAmount, setSettleAmount] = useState('');
  const [settleMethod, setSettleMethod] = useState<
    Exclude<PaymentMethod, 'credit' | 'refund' | 'insurance'>
  >('pos');
  const [settleRef, setSettleRef] = useState('');
  const [settleError, setSettleError] = useState('');

  const branchPatients = useMemo(
    () => patients.filter((p) => p.branchId === activeBranchId),
    [patients, activeBranchId]
  );

  const filteredPatients = useMemo(() => {
    const q = toEnglishDigits(search.trim().toLowerCase());
    return branchPatients.filter((p) => {
      if (deptFilter !== 'all' && p.department !== deptFilter) return false;
      if (!q) return true;
      const hay = toEnglishDigits(
        `${p.fileNumber} ${p.firstName} ${p.lastName} ${p.nationalId} ${p.mobile}`.toLowerCase()
      );
      return hay.includes(q);
    });
  }, [branchPatients, deptFilter, search]);

  const openSettleModal = (p: Patient) => {
    const bal = getPatientBalance(p.id);
    setSettleTarget(p);
    setSettleAmount(String(bal));
    setSettleMethod('pos');
    setSettleRef('');
    setSettleError('');
  };

  const handleSettleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!settleTarget) return;
    const amt = Number(toEnglishDigits(settleAmount).replace(/[^\d]/g, '')) || 0;
    const res = settlePatientCredit(settleTarget.id, amt, settleMethod, settleRef);
    if (!res.ok) {
      setSettleError(res.error ?? 'خطا در تسویه بدهی.');
      return;
    }
    setSettleTarget(null);
  };

  const getDeptHref = (dept: Department) => {
    if (dept === 'dental') return '/dental';
    if (dept === 'emergency') return '/emergency';
    if (dept === 'laser') return '/laser';
    return '/specialists';
  };

  return (
    <AppShell
      title="فهرست پرونده‌های بیماران"
      subtitle={`پرونده‌های ثبت‌شده در ${activeBranch.name} · جستجو با شماره پرونده لبخند، کد ملی یا موبایل`}
      actions={
        <Link
          href="/patients/new"
          prefetch
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700 transition-colors"
        >
          <UserPlus className="w-4 h-4" />
          <span>تشکیل پرونده جدید</span>
        </Link>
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
              { value: 'laser', label: 'لیزر و زیبایی' },
              { value: 'specialists', label: 'متخصصین' },
            ]}
          />

          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="نام، شماره پرونده لبخند، کد ملی یا موبایل..."
              className="w-full ps-9 pe-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <section className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs">
          {filteredPatients.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              پرونده‌ای با این مشخصات در {activeBranch.name} یافت نشد.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 text-[11px]">
                    <th className="py-2.5 text-start font-medium">شماره پرونده / بخش</th>
                    <th className="py-2.5 text-start font-medium">بیمار و تماس</th>
                    <th className="py-2.5 text-start font-medium">بیمه و اعتبار</th>
                    <th className="py-2.5 text-start font-medium">وام پاستور پلاس</th>
                    <th className="py-2.5 text-start font-medium">مانده نسیه</th>
                    <th className="py-2.5 text-end font-medium">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredPatients.map((p) => {
                    const cov = getPatientCoverage(p.id);
                    const expired = cov
                      ? isCoverageExpired(cov.validUntil, CURRENT_SHAMSI_DATE)
                      : false;
                    const debt = getPatientBalance(p.id);
                    const loan = getPatientLoan(p.id);
                    const loanRem = loan
                      ? Math.max(0, loan.allocatedAmount - loan.usedAmount)
                      : 0;
                    const hasMedicalAlert = HIGH_RISK_CONDITIONS.some(
                      (k) => p.medicalHistory.conditions[k]
                    );

                    return (
                      <tr key={p.id} className="hover:bg-slate-50/70">
                        <td className="py-3">
                          <div className="font-bold text-indigo-700 tabular-nums">
                            {toPersianDigits(p.fileNumber)}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {DEPARTMENT_LABELS[p.department]} · {DISCHARGE_LABELS[p.dischargeType]}
                          </div>
                        </td>
                        <td className="py-3">
                          <div className="font-bold text-slate-900 flex items-center gap-1.5">
                            <span>
                              {p.firstName} {p.lastName}
                            </span>
                            {hasMedicalAlert && (
                              <span
                                title="دارای هشدار سابقه پزشکی"
                                className="text-rose-600 inline-flex items-center"
                              >
                                <AlertTriangle className="w-3.5 h-3.5" />
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                            {p.nationalId ? `کد ملی ${toPersianDigits(p.nationalId)}` : '—'} ·{' '}
                            {p.mobile ? toPersianDigits(p.mobile) : '—'}
                          </div>
                        </td>
                        <td className="py-3">
                          <div className="font-medium text-teal-700">
                            {cov?.insurerName ?? 'آزاد'}
                          </div>
                          {cov?.validUntil && (
                            <div
                              className={`text-[11px] tabular-nums mt-0.5 ${
                                expired ? 'text-rose-600 font-bold' : 'text-slate-500'
                              }`}
                            >
                              {expired ? 'منقضی: ' : 'اعتبار: '}
                              {toPersianDigits(cov.validUntil)}
                            </div>
                          )}
                        </td>
                        <td className="py-3">
                          {loanRem > 0 ? (
                            <span className="inline-flex items-center gap-1 font-bold text-emerald-700 tabular-nums">
                              <CreditCard className="w-3.5 h-3.5" />
                              {formatRials(loanRem)}
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-3">
                          {debt > 0 ? (
                            <span className="font-bold text-amber-700 tabular-nums">
                              {formatRials(debt)} تومان
                            </span>
                          ) : (
                            <span className="text-emerald-700 font-medium">تسویه</span>
                          )}
                        </td>
                        <td className="py-3 text-end">
                          <div className="inline-flex items-center gap-2">
                            {debt > 0 && (
                              <button
                                type="button"
                                onClick={() => openSettleModal(p)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 font-medium hover:bg-amber-100 cursor-pointer"
                              >
                                <Wallet className="w-3.5 h-3.5" />
                                <span>تسویه بدهی</span>
                              </button>
                            )}
                            <Link
                              href={getDeptHref(p.department)}
                              prefetch
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 font-medium hover:bg-indigo-100"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>
                                {p.department === 'dental' ? 'کاردکس دندان' : 'ورود به بخش'}
                              </span>
                            </Link>
                          </div>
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

      {/* Settle Credit Modal */}
      {settleTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSettleSubmit}
            className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                تسویه بدهی {settleTarget.firstName} {settleTarget.lastName}
              </h3>
              <button
                type="button"
                onClick={() => setSettleTarget(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {settleError && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                {settleError}
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-600 mb-1">مبلغ تسویه (تومان)</label>
                <input
                  required
                  value={settleAmount}
                  onChange={(e) => setSettleAmount(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">روش تسویه</label>
                <select
                  value={settleMethod}
                  onChange={(e) =>
                    setSettleMethod(
                      e.target.value as Exclude<
                        PaymentMethod,
                        'credit' | 'refund' | 'insurance'
                      >
                    )
                  }
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="pos">{PAYMENT_METHOD_LABELS.pos}</option>
                  <option value="pasteur_plus">{PAYMENT_METHOD_LABELS.pasteur_plus}</option>
                  <option value="cash">{PAYMENT_METHOD_LABELS.cash}</option>
                  <option value="card_transfer">{PAYMENT_METHOD_LABELS.card_transfer}</option>
                  <option value="check">{PAYMENT_METHOD_LABELS.check}</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-600 mb-1">شماره پیگیری / مرجع</label>
                <input
                  value={settleRef}
                  onChange={(e) => setSettleRef(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSettleTarget(null)}
                className="px-4 py-2 text-xs rounded-lg border border-slate-200 text-slate-600 cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-bold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer"
              >
                ثبت تسویه
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
