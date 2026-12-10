'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { CreditCard, Printer, Wallet } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useClinic } from '@/src/context/ClinicContext';
import {
  PAYMENT_METHOD_LABELS,
  formatRials,
  toPersianDigits,
} from '@/src/lib/format';
import type { PaymentMethod } from '@/src/types/clinic';

const TREASURY_METHODS: PaymentMethod[] = [
  'pasteur_plus',
  'pos',
  'cash',
  'card_transfer',
  'check',
  'credit',
  'refund',
];

export default function TreasuryPage() {
  const { branches, activeBranchId, activeBranch, payments, visits, patients, users } = useClinic();

  const [branchFilter, setBranchFilter] = useState<string>(activeBranchId);
  const [methodFilter, setMethodFilter] = useState<'all' | PaymentMethod>('all');

  const scopedPayments = useMemo(() => {
    return payments.filter((p) => {
      if (branchFilter !== 'all' && p.branchId !== branchFilter) return false;
      if (methodFilter !== 'all' && p.method !== methodFilter) return false;
      return true;
    });
  }, [payments, branchFilter, methodFilter]);

  const byMethod = useMemo(() => {
    const map: Record<PaymentMethod, number> = {
      insurance: 0,
      pasteur_plus: 0,
      cash: 0,
      pos: 0,
      card_transfer: 0,
      check: 0,
      credit: 0,
      refund: 0,
    };
    for (const p of payments) {
      if (branchFilter !== 'all' && p.branchId !== branchFilter) continue;
      map[p.method] += p.amount;
    }
    return map;
  }, [payments, branchFilter]);

  const netCollected =
    byMethod.pasteur_plus +
    byMethod.cash +
    byMethod.pos +
    byMethod.card_transfer +
    byMethod.check -
    byMethod.refund;

  return (
    <AppShell
      title="گردش صندوق شیفت"
      subtitle={`گزارش دریافت‌ها، پاستور پلاس (وام)، چک‌ها، نسیه و عودت وجه · ${branchFilter === 'all' ? 'همه شعب' : activeBranch.name}`}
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
            <span>چاپ صندوق</span>
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
            <div className="text-[11px] text-slate-500 flex items-center gap-1">
              <Wallet className="w-3.5 h-3.5 text-indigo-600" />
              <span>خالص دریافتی صندوق</span>
            </div>
            <div className="mt-1 text-lg font-bold text-indigo-700 tabular-nums">
              {formatRials(netCollected)} تومان
            </div>
          </div>
          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
            <div className="text-[11px] text-slate-500 flex items-center gap-1">
              <CreditCard className="w-3.5 h-3.5 text-emerald-600" />
              <span>تسویه با وام پاستور پلاس</span>
            </div>
            <div className="mt-1 text-lg font-bold text-emerald-700 tabular-nums">
              {formatRials(byMethod.pasteur_plus)} تومان
            </div>
          </div>
          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
            <div className="text-[11px] text-slate-500">کارتخوان + نقد + کارت‌به‌کارت</div>
            <div className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
              {formatRials(byMethod.pos + byMethod.cash + byMethod.card_transfer)} تومان
            </div>
          </div>
          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
            <div className="text-[11px] text-slate-500">نسیه / بدهکاری ثبت‌شده</div>
            <div className="mt-1 text-lg font-bold text-amber-700 tabular-nums">
              {formatRials(byMethod.credit)} تومان
            </div>
          </div>
        </div>

        {/* Filter Chips */}
        <div className="no-print flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMethodFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
              methodFilter === 'all'
                ? 'bg-indigo-600 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            همه روش‌ها
          </button>
          {TREASURY_METHODS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMethodFilter(m)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                methodFilter === m
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {PAYMENT_METHOD_LABELS[m]}
            </button>
          ))}
        </div>

        <section className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 text-[11px]">
                  <th className="py-2.5 text-start font-medium">تاریخ و ساعت</th>
                  <th className="py-2.5 text-start font-medium">شعبه</th>
                  <th className="py-2.5 text-start font-medium">روش پرداخت</th>
                  <th className="py-2.5 text-start font-medium">مبلغ (تومان)</th>
                  <th className="py-2.5 text-start font-medium">بیمار / قبض</th>
                  <th className="py-2.5 text-start font-medium">کاربر ثبت‌کننده</th>
                  <th className="py-2.5 text-start font-medium">مرجع / توضیح</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scopedPayments.map((pay) => {
                  const visit = visits.find((v) => v.id === pay.visitId);
                  const pat = visit ? patients.find((pt) => pt.id === visit.patientId) : undefined;
                  const br = branches.find((b) => b.id === pay.branchId);
                  const creator = users.find((u) => u.id === pay.createdByUserId);
                  return (
                    <tr key={pay.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 tabular-nums text-slate-700">
                        {toPersianDigits(pay.shamsiDate)} · {toPersianDigits(pay.shamsiTime)}
                      </td>
                      <td className="py-2.5 text-slate-600">{br?.name ?? '—'}</td>
                      <td className="py-2.5 font-bold text-indigo-700">
                        {PAYMENT_METHOD_LABELS[pay.method]}
                      </td>
                      <td
                        className={`py-2.5 font-bold tabular-nums ${
                          pay.method === 'refund'
                            ? 'text-rose-600'
                            : pay.method === 'credit'
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                        }`}
                      >
                        {pay.method === 'refund' ? '-' : ''}
                        {formatRials(pay.amount)}
                      </td>
                      <td className="py-2.5">
                        {visit ? (
                          <Link
                            href={`/invoices/${visit.id}`}
                            prefetch
                            className="text-indigo-600 hover:underline font-medium"
                          >
                            {pat ? `${pat.firstName} ${pat.lastName}` : 'بیمار'} (قبض{' '}
                            {toPersianDigits(visit.receiptSerial)})
                          </Link>
                        ) : (
                          <span className="text-slate-500">تسویه حساب</span>
                        )}
                      </td>
                      <td className="py-2.5 text-slate-600">{creator?.displayName ?? '—'}</td>
                      <td className="py-2.5 text-slate-500">
                        {pay.refCode || pay.checkNumber || pay.reason || '—'}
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
