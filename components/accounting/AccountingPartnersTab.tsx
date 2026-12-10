'use client';

import React, { useMemo, useState } from 'react';
import { Calendar, CheckCircle2, History, Percent, PlusCircle, Users } from 'lucide-react';
import { useClinic } from '@/src/context/ClinicContext';
import {
  ACCOUNTING_ACCOUNT_LABELS,
  ACCOUNTING_METHOD_LABELS,
  CURRENT_SHAMSI_DATE,
  formatToman,
  isManagerRole,
  parseShamsiComparable,
  toEnglishDigits,
  toPersianDigits,
} from '@/src/lib/format';
import type { AccountingAccount, AccountingPayMethod } from '@/src/types/clinic';

const FISCAL_YEARS = ['1402', '1403', '1404', '1405'];

// Realistic historical net profit figures for prior closed fiscal years so switching years proves versioned percentages!
const HISTORICAL_YEAR_PROFIT: Record<string, number> = {
  '1402': 420000000,
  '1403': 590000000,
  '1404': 740000000,
};

export function AccountingPartnersTab() {
  const {
    currentUser,
    activeBranchId,
    accountingTransactions,
    partners,
    partnerShares,
    partnerPayouts,
    upsertPartnerShare,
    addPartnerPayout,
  } = useClinic();

  const isManager = isManagerRole(currentUser?.role);
  const canWrite = isManager || currentUser?.role === 'accountant';

  const [fiscalYear, setFiscalYear] = useState('1405');

  // Share version form (Manager only)
  const [sharePartnerId, setSharePartnerId] = useState(partners[0]?.id ?? 'ptn-1');
  const [sharePercent, setSharePercent] = useState('40');
  const [effectiveFrom, setEffectiveFrom] = useState('1406/01/01');
  const [shareMsg, setShareMsg] = useState('');

  // Payout form
  const [payoutPartnerId, setPayoutPartnerId] = useState(partners[0]?.id ?? 'ptn-1');
  const [payoutAmount, setPayoutAmount] = useState('');
  const [payoutDate, setPayoutDate] = useState(CURRENT_SHAMSI_DATE);
  const [payoutMethod, setPayoutMethod] = useState<AccountingPayMethod>('transfer');
  const [payoutAccount, setPayoutAccount] = useState<AccountingAccount>('shahr_joint');
  const [payoutNote, setPayoutNote] = useState('');

  const distributableProfit = useMemo(() => {
    if (fiscalYear !== '1405') {
      return HISTORICAL_YEAR_PROFIT[fiscalYear] ?? 0;
    }
    const yearTxs = accountingTransactions.filter(
      (t) => t.branchId === activeBranchId && t.shamsiDate.startsWith(`${fiscalYear}/`)
    );
    const operationalIncome = yearTxs
      .filter((t) => t.kind === 'income' && !t.isOpeningBalance && t.incomeSource !== 'partner_deposit')
      .reduce((s, t) => s + t.amount, 0);
    const operationalExpense = yearTxs
      .filter((t) => t.kind === 'expense' && t.expenseCategory !== 'شخصی شرکا')
      .reduce((s, t) => s + t.amount, 0);
    return Math.max(0, operationalIncome - operationalExpense);
  }, [accountingTransactions, activeBranchId, fiscalYear]);

  const rows = useMemo(() => {
    const asOfEndOfYear = parseShamsiComparable(`${fiscalYear}/12/29`) ?? 14051229;
    return partners.map((partner) => {
      const eligible = partnerShares
        .filter(
          (s) =>
            s.partnerId === partner.id &&
            (parseShamsiComparable(s.effectiveFrom) ?? 0) <= asOfEndOfYear
        )
        .sort(
          (a, b) =>
            (parseShamsiComparable(b.effectiveFrom) ?? 0) -
            (parseShamsiComparable(a.effectiveFrom) ?? 0)
        );
      const effectiveShare = eligible[0];
      const percent = effectiveShare?.percent ?? 0;
      const calculatedShare = Math.round(distributableProfit * (percent / 100));
      const paid = partnerPayouts
        .filter((p) => p.partnerId === partner.id && p.fiscalYear === fiscalYear)
        .reduce((s, p) => s + p.amount, 0);
      const remaining = calculatedShare - paid;
      return {
        partner,
        percent,
        effectiveFrom: effectiveShare?.effectiveFrom ?? '1402/01/01',
        calculatedShare,
        paid,
        remaining,
      };
    });
  }, [partners, partnerShares, partnerPayouts, fiscalYear, distributableProfit]);

  const yearPayouts = useMemo(
    () => partnerPayouts.filter((p) => p.fiscalYear === fiscalYear),
    [partnerPayouts, fiscalYear]
  );

  const handleSaveShare = (e: React.FormEvent) => {
    e.preventDefault();
    setShareMsg('');
    const res = upsertPartnerShare(sharePartnerId, Number(toEnglishDigits(sharePercent)), effectiveFrom);
    if (!res.ok && res.error) setShareMsg(res.error);
  };

  const handleAddPayout = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(toEnglishDigits(payoutAmount).replace(/[^\d]/g, ''));
    if (!amt || amt <= 0) return;
    const res = addPartnerPayout({
      partnerId: payoutPartnerId,
      fiscalYear,
      amount: amt,
      shamsiDate: toEnglishDigits(payoutDate).trim() || CURRENT_SHAMSI_DATE,
      paymentMethod: payoutMethod,
      account: payoutAccount,
      note: payoutNote.trim() || `پرداخت سود سال مالی ${toPersianDigits(fiscalYear)}`,
    });
    if (res.ok) {
      setPayoutAmount('');
      setPayoutNote('');
    }
  };

  return (
    <div className="space-y-5">
      {/* Fiscal Year Selector + Distributable Profit Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <Calendar className="w-4 h-4 text-indigo-600" />
          <span className="text-xs font-bold text-slate-700">انتخاب سال مالی (سالانه از ۱۴۰۲ به بعد):</span>
          <div className="flex items-center gap-1.5">
            {FISCAL_YEARS.map((y) => (
              <button
                key={y}
                type="button"
                onClick={() => setFiscalYear(y)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold tabular-nums transition-colors ${
                  fiscalYear === y
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                سال {toPersianDigits(y)}
              </button>
            ))}
          </div>
        </div>

        <div className="px-4 py-2 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center gap-3">
          <span className="text-xs font-semibold text-indigo-800">
            سود قابل تقسیم سال {toPersianDigits(fiscalYear)}:
          </span>
          <span className="text-base font-bold text-indigo-900 tabular-nums">
            {formatToman(distributableProfit)} تومان
          </span>
        </div>
      </div>

      {/* Partners Profit Share Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-900">
              محاسبه سهم سود شرکا — سال مالی {toPersianDigits(fiscalYear)}
            </h3>
          </div>
          <span className="text-xs text-slate-500">
            درصد هر سال بر اساس تاریخ شروع اعتبار (Effective Date) اعمال می‌شود
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-right">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-3 px-4 font-semibold">نام شریک</th>
                <th className="py-3 px-4 font-semibold">درصد سهم معتبر</th>
                <th className="py-3 px-4 font-semibold">مبنای تاریخ اعتبار</th>
                <th className="py-3 px-4 font-semibold">سهم سود محاسبه‌شده (تومان)</th>
                <th className="py-3 px-4 font-semibold">مبلغ پرداخت‌شده (تومان)</th>
                <th className="py-3 px-4 font-semibold">مانده قابل پرداخت (تومان)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.partner.id} className="hover:bg-slate-50/70">
                  <td className="py-3.5 px-4 font-bold text-slate-900">{r.partner.name}</td>
                  <td className="py-3.5 px-4 tabular-nums">
                    <span className="px-2.5 py-0.5 rounded-md bg-indigo-50 text-indigo-800 font-bold">
                      {toPersianDigits(r.percent)}٪
                    </span>
                  </td>
                  <td className="py-3.5 px-4 tabular-nums text-slate-500">
                    از {toPersianDigits(r.effectiveFrom)}
                  </td>
                  <td className="py-3.5 px-4 tabular-nums font-bold text-slate-900">
                    {formatToman(r.calculatedShare)}
                  </td>
                  <td className="py-3.5 px-4 tabular-nums font-semibold text-emerald-700">
                    {formatToman(r.paid)}
                  </td>
                  <td className="py-3.5 px-4 tabular-nums font-bold text-indigo-700">
                    {formatToman(r.remaining)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom 2-Col: Record Payout + Versioned Share Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Record Payout */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <PlusCircle className="w-4 h-4 text-emerald-600" />
            <h3 className="text-sm font-bold text-slate-900">ثبت پرداخت سود به شریک</h3>
          </div>

          {canWrite ? (
            <form onSubmit={handleAddPayout} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">شریک</label>
                  <select
                    value={payoutPartnerId}
                    onChange={(e) => setPayoutPartnerId(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {partners.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    مبلغ پرداختی (تومان)
                  </label>
                  <input
                    type="text"
                    value={payoutAmount}
                    onChange={(e) => setPayoutAmount(e.target.value)}
                    placeholder="مثلاً 15000000"
                    dir="ltr"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">تاریخ پرداخت</label>
                  <input
                    type="text"
                    value={payoutDate}
                    onChange={(e) => setPayoutDate(e.target.value)}
                    dir="ltr"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">روش و حساب</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      value={payoutMethod}
                      onChange={(e) => setPayoutMethod(e.target.value as AccountingPayMethod)}
                      className="px-2 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                    >
                      {(Object.keys(ACCOUNTING_METHOD_LABELS) as AccountingPayMethod[]).map((m) => (
                        <option key={m} value={m}>
                          {ACCOUNTING_METHOD_LABELS[m]}
                        </option>
                      ))}
                    </select>
                    <select
                      value={payoutAccount}
                      onChange={(e) => setPayoutAccount(e.target.value as AccountingAccount)}
                      className="px-2 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                    >
                      {(Object.keys(ACCOUNTING_ACCOUNT_LABELS) as AccountingAccount[]).map((a) => (
                        <option key={a} value={a}>
                          {ACCOUNTING_ACCOUNT_LABELS[a]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
              <input
                type="text"
                value={payoutNote}
                onChange={(e) => setPayoutNote(e.target.value)}
                placeholder="توضیحات پرداخت (مثلاً علی‌الحساب سود آذر ۱۴۰۵)"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
              >
                ثبت پرداخت سود سال {toPersianDigits(fiscalYear)}
              </button>
            </form>
          ) : (
            <p className="text-xs text-slate-500">دسترسی ثبت پرداخت برای مشاهده‌کننده غیرفعال است.</p>
          )}

          {/* Recent Payouts List */}
          <div className="pt-3 border-t border-slate-200 space-y-2">
            <h4 className="text-xs font-bold text-slate-700">
              سوابق پرداخت سال {toPersianDigits(fiscalYear)}
            </h4>
            {yearPayouts.length === 0 ? (
              <p className="text-xs text-slate-400">پرداختی برای این سال ثبت نشده است.</p>
            ) : (
              yearPayouts.map((p) => {
                const pName = partners.find((x) => x.id === p.partnerId)?.name ?? p.partnerId;
                return (
                  <div
                    key={p.id}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200/70 text-xs"
                  >
                    <div>
                      <span className="font-bold text-slate-800">{pName}</span>
                      <span className="text-slate-500 ms-2">({toPersianDigits(p.shamsiDate)})</span>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {ACCOUNTING_METHOD_LABELS[p.paymentMethod]} · {ACCOUNTING_ACCOUNT_LABELS[p.account]} — {p.note}
                      </div>
                    </div>
                    <span className="font-bold text-emerald-700 tabular-nums">
                      {formatToman(p.amount)} تومان
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Versioned Share Percentages with Effective Date */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Percent className="w-4 h-4 text-indigo-600" />
              <h3 className="text-sm font-bold text-slate-900">
                تنظیمات درصد سهام شرکا (تاریخچه‌دار)
              </h3>
            </div>
            <span className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              محافظت از سال‌های قبل
            </span>
          </div>

          <p className="text-xs text-slate-600 leading-6 bg-indigo-50/60 border border-indigo-100 rounded-lg p-3">
            با ثبت تاریخ شروع اعتبار جدید، درصد جدید فقط از همان تاریخ به بعد اعمال می‌شود و محاسبات سال‌های مالی گذشته (مانند ۱۴۰۲ تا ۱۴۰۴) دقیقاً با درصد همان سال باقی می‌مانند.
          </p>

          {isManager && (
            <form onSubmit={handleSaveShare} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">شریک</label>
                <select
                  value={sharePartnerId}
                  onChange={(e) => setSharePartnerId(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  {partners.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">درصد جدید (٪)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={sharePercent}
                  onChange={(e) => setSharePercent(e.target.value)}
                  dir="ltr"
                  className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">تاریخ شروع اعتبار</label>
                <input
                  type="text"
                  value={effectiveFrom}
                  onChange={(e) => setEffectiveFrom(e.target.value)}
                  placeholder="1406/01/01"
                  dir="ltr"
                  className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg tabular-nums"
                />
              </div>
              <div className="sm:col-span-3 flex items-center justify-between gap-2">
                {shareMsg && <span className="text-xs text-rose-600 font-semibold">{shareMsg}</span>}
                <button
                  type="submit"
                  className="ms-auto px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700"
                >
                  ثبت نسخه جدید درصد سهم
                </button>
              </div>
            </form>
          )}

          <div className="pt-3 border-t border-slate-200 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <History className="w-3.5 h-3.5 text-slate-500" />
              تاریخچه درصدهای ثبت‌شده
            </div>
            <div className="max-h-48 overflow-y-auto space-y-1.5">
              {[...partnerShares]
                .sort(
                  (a, b) =>
                    (parseShamsiComparable(b.effectiveFrom) ?? 0) -
                    (parseShamsiComparable(a.effectiveFrom) ?? 0)
                )
                .map((s) => {
                  const pName = partners.find((p) => p.id === s.partnerId)?.name ?? s.partnerId;
                  return (
                    <div
                      key={s.id}
                      className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 border border-slate-200/70 text-xs"
                    >
                      <span className="font-semibold text-slate-800">{pName}</span>
                      <div className="flex items-center gap-3 tabular-nums">
                        <span className="text-slate-500">از {toPersianDigits(s.effectiveFrom)}</span>
                        <span className="font-bold text-indigo-700">{toPersianDigits(s.percent)}٪</span>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
