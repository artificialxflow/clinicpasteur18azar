'use client';

import React, { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Info, ShieldCheck, Users } from 'lucide-react';
import { useClinic } from '@/src/context/ClinicContext';
import {
  ACCOUNTING_ACCOUNT_LABELS,
  ACCOUNTING_METHOD_LABELS,
  formatToman,
  toPersianDigits,
} from '@/src/lib/format';

export function AccountingPartnerPersonalTab() {
  const { activeBranchId, accountingTransactions, partners } = useClinic();
  const [selectedPartnerId, setSelectedPartnerId] = useState<string>('all');

  const personalTxs = useMemo(() => {
    return accountingTransactions.filter(
      (t) =>
        t.branchId === activeBranchId &&
        ((t.kind === 'income' && t.incomeSource === 'partner_deposit') ||
          (t.kind === 'expense' && t.expenseCategory === 'شخصی شرکا'))
    );
  }, [accountingTransactions, activeBranchId]);

  const partnerSummaries = useMemo(() => {
    return partners.map((p) => {
      const pTxs = personalTxs.filter((t) => t.partnerId === p.id);
      const deposits = pTxs.filter((t) => t.kind === 'income').reduce((s, t) => s + t.amount, 0);
      const withdrawals = pTxs
        .filter((t) => t.kind === 'expense')
        .reduce((s, t) => s + t.amount, 0);
      return {
        partner: p,
        deposits,
        withdrawals,
        netBalance: deposits - withdrawals, // Positive = clinic owes partner; Negative = partner owes clinic
        count: pTxs.length,
      };
    });
  }, [partners, personalTxs]);

  const visibleTxs = useMemo(
    () =>
      selectedPartnerId === 'all'
        ? personalTxs
        : personalTxs.filter((t) => t.partnerId === selectedPartnerId),
    [personalTxs, selectedPartnerId]
  );

  return (
    <div className="space-y-5">
      {/* Separation Notice */}
      <div className="bg-teal-50/80 border border-teal-200 rounded-xl p-4 flex items-start gap-3 text-xs text-teal-900">
        <ShieldCheck className="w-5 h-5 text-teal-600 shrink-0 mt-0.5" />
        <div className="leading-6">
          <div className="font-bold text-sm text-teal-950">
            حساب جاری واریز و برداشت شخصی شرکا (کاملاً مجزا از درآمد و مخارج کلینیک)
          </div>
          <p className="mt-0.5 text-teal-800">
            تمامی ورودی‌های با منبع «واریز شخصی شرکا» و مخارج با دسته‌بندی «شخصی شرکا» به‌صورت خودکار در این تب تجمیع می‌شوند و به هیچ عنوان روی سود و زیان عملیاتی کلینیک اثر نمی‌گذارند.
          </p>
        </div>
      </div>

      {/* Per-Partner Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {partnerSummaries.map((s) => (
          <div
            key={s.partner.id}
            onClick={() =>
              setSelectedPartnerId((prev) => (prev === s.partner.id ? 'all' : s.partner.id))
            }
            className={`cursor-pointer bg-white border rounded-xl p-4 transition-all ${
              selectedPartnerId === s.partner.id
                ? 'border-indigo-500 ring-2 ring-indigo-100'
                : 'border-slate-200 hover:border-indigo-300'
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-indigo-600" />
                <span className="text-sm font-bold text-slate-900">{s.partner.name}</span>
              </div>
              <span className="text-[11px] text-slate-500 tabular-nums">
                {toPersianDigits(s.count)} گردش
              </span>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 flex items-center gap-1">
                  <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600" />
                  مجموع واریز شخصی:
                </span>
                <span className="font-bold text-emerald-700 tabular-nums">
                  {formatToman(s.deposits)} تومان
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 flex items-center gap-1">
                  <ArrowUpRight className="w-3.5 h-3.5 text-rose-600" />
                  مجموع برداشت شخصی:
                </span>
                <span className="font-bold text-rose-700 tabular-nums">
                  {formatToman(s.withdrawals)} تومان
                </span>
              </div>
              <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                <span className="font-semibold text-slate-700">تراز جاری شریک:</span>
                <span
                  className={`font-bold tabular-nums ${
                    s.netBalance >= 0 ? 'text-indigo-700' : 'text-amber-700'
                  }`}
                >
                  {s.netBalance >= 0 ? 'بستانکار ' : 'بدهکار '}
                  {formatToman(Math.abs(s.netBalance))} تومان
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Filtered Personal Ledger Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900">
            ریز گردش واریز و برداشت شخصی شرکا ({toPersianDigits(visibleTxs.length)} ردیف)
          </h3>
          {selectedPartnerId !== 'all' && (
            <button
              type="button"
              onClick={() => setSelectedPartnerId('all')}
              className="text-xs font-bold text-indigo-600 hover:text-indigo-800"
            >
              نمایش همه شرکا
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-right">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-3 px-4 font-semibold">تاریخ</th>
                <th className="py-3 px-4 font-semibold">نام شریک</th>
                <th className="py-3 px-4 font-semibold">نوع گردش</th>
                <th className="py-3 px-4 font-semibold">مبلغ (تومان)</th>
                <th className="py-3 px-4 font-semibold">حساب / روش</th>
                <th className="py-3 px-4 font-semibold">شماره پیگیری</th>
                <th className="py-3 px-4 font-semibold">توضیحات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleTxs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    <Info className="w-5 h-5 mx-auto mb-1 text-slate-300" />
                    گردش شخصی برای نمایش وجود ندارد.
                  </td>
                </tr>
              ) : (
                visibleTxs.map((tx) => {
                  const pName = partners.find((p) => p.id === tx.partnerId)?.name ?? 'نامشخص';
                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 tabular-nums whitespace-nowrap text-slate-700">
                        {toPersianDigits(tx.shamsiDate)} · {toPersianDigits(tx.shamsiTime)}
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-900">{pName}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {tx.kind === 'income' ? (
                          <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold">
                            واریز شخصی
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 font-bold">
                            برداشت شخصی
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 tabular-nums font-bold">
                        <span className={tx.kind === 'income' ? 'text-emerald-700' : 'text-rose-700'}>
                          {formatToman(tx.amount)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {ACCOUNTING_ACCOUNT_LABELS[tx.account]} ({ACCOUNTING_METHOD_LABELS[tx.paymentMethod]})
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-500">{tx.receiptCode}</td>
                      <td className="py-3 px-4 text-slate-700">{tx.description}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
