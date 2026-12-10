'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Building2,
  CalendarRange,
  ClockAlert,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { useClinic } from '@/src/context/ClinicContext';
import {
  CURRENT_SHAMSI_DATE,
  formatToman,
  getShamsiYearMonth,
  parseShamsiComparable,
  toPersianDigits,
} from '@/src/lib/format';
import type { PartnerShareHistory } from '@/src/types/clinic';

type TimeFilter = 'today' | 'month' | 'custom';

function getEffectivePartnerPercent(
  shares: PartnerShareHistory[],
  partnerId: string,
  asOfDate: string
): number {
  const ref = parseShamsiComparable(asOfDate) ?? 14050914;
  const eligible = shares
    .filter((s) => s.partnerId === partnerId && (parseShamsiComparable(s.effectiveFrom) ?? 0) <= ref)
    .sort(
      (a, b) =>
        (parseShamsiComparable(b.effectiveFrom) ?? 0) -
        (parseShamsiComparable(a.effectiveFrom) ?? 0)
    );
  return eligible[0]?.percent ?? 0;
}

export function AccountingDashboardTab() {
  const {
    activeBranchId,
    accountingTransactions,
    partners,
    partnerShares,
    insuranceClaims,
  } = useClinic();

  const [timeFilter, setTimeFilter] = useState<TimeFilter>('month');
  const [fromDate, setFromDate] = useState('1405/09/01');
  const [toDate, setToDate] = useState(CURRENT_SHAMSI_DATE);

  const branchTxs = useMemo(
    () => accountingTransactions.filter((t) => t.branchId === activeBranchId),
    [accountingTransactions, activeBranchId]
  );

  const filteredTxs = useMemo(() => {
    const currentYm = getShamsiYearMonth(CURRENT_SHAMSI_DATE);
    return branchTxs.filter((t) => {
      if (timeFilter === 'today') return t.shamsiDate === CURRENT_SHAMSI_DATE;
      if (timeFilter === 'month') return getShamsiYearMonth(t.shamsiDate) === currentYm;
      const d = parseShamsiComparable(t.shamsiDate);
      const f = parseShamsiComparable(fromDate);
      const to = parseShamsiComparable(toDate);
      if (d === null) return true;
      if (f !== null && d < f) return false;
      if (to !== null && d > to) return false;
      return true;
    });
  }, [branchTxs, timeFilter, fromDate, toDate]);

  // Strictly separate operational income/expense from personal partner deposits/withdrawals & opening balances
  const metrics = useMemo(() => {
    let operationalIncome = 0;
    let operationalExpense = 0;
    let openingBalance = 0;
    let unpaidExpenses = 0;
    let partnerDepositsTotal = 0;
    let partnerWithdrawalsTotal = 0;

    for (const tx of filteredTxs) {
      if (tx.kind === 'income') {
        if (tx.isOpeningBalance) {
          openingBalance += tx.amount;
        } else if (tx.incomeSource === 'partner_deposit') {
          partnerDepositsTotal += tx.amount;
        } else {
          operationalIncome += tx.amount;
        }
      } else {
        if (tx.expenseCategory === 'شخصی شرکا') {
          partnerWithdrawalsTotal += tx.amount;
        } else {
          operationalExpense += tx.amount;
        }
        if (tx.paymentStatus === 'unpaid') {
          unpaidExpenses += tx.amount;
        } else if (tx.paymentStatus === 'partial') {
          unpaidExpenses += Math.max(0, tx.amount - (tx.paidAmount || 0));
        }
      }
    }

    // Previous month (1405/08) comparison
    const prevTxs = branchTxs.filter((t) => getShamsiYearMonth(t.shamsiDate) === '1405/08');
    const prevIncome = prevTxs
      .filter((t) => t.kind === 'income' && !t.isOpeningBalance && t.incomeSource !== 'partner_deposit')
      .reduce((s, t) => s + t.amount, 0);
    const prevExpense = prevTxs
      .filter((t) => t.kind === 'expense' && t.expenseCategory !== 'شخصی شرکا')
      .reduce((s, t) => s + t.amount, 0);
    const prevNet = prevIncome - prevExpense;

    const netProfit = operationalIncome - operationalExpense;
    const incomeGrowthPct =
      prevIncome > 0 ? Math.round(((operationalIncome - prevIncome) / prevIncome) * 100) : 0;
    const netGrowthPct =
      prevNet !== 0 ? Math.round(((netProfit - prevNet) / Math.abs(prevNet)) * 100) : 0;

    return {
      operationalIncome,
      operationalExpense,
      openingBalance,
      netProfit,
      unpaidExpenses,
      partnerDepositsTotal,
      partnerWithdrawalsTotal,
      prevIncome,
      prevExpense,
      prevNet,
      incomeGrowthPct,
      netGrowthPct,
    };
  }, [filteredTxs, branchTxs]);

  // Insurance receivables & received summary
  const insuranceSummary = useMemo(() => {
    const branchClaims = insuranceClaims.filter((c) => c.branchId === activeBranchId);
    const submitted = branchClaims.reduce((s, c) => s + c.submittedAmount, 0);
    const received = branchClaims.reduce((s, c) => s + c.receivedAmount, 0);
    const rejected = branchClaims.reduce((s, c) => s + c.rejectedAmount, 0);
    const remaining = Math.max(0, submitted - received - rejected);
    return { submitted, received, remaining };
  }, [insuranceClaims, activeBranchId]);

  // Partner breakdown (profit share + personal deposits/withdrawals)
  const partnerCards = useMemo(() => {
    const distributable = Math.max(0, metrics.netProfit);
    return partners.map((p) => {
      const percent = getEffectivePartnerPercent(partnerShares, p.id, CURRENT_SHAMSI_DATE);
      const profitShare = Math.round(distributable * (percent / 100));
      const personalDeposits = branchTxs
        .filter(
          (t) =>
            t.kind === 'income' && t.incomeSource === 'partner_deposit' && t.partnerId === p.id
        )
        .reduce((s, t) => s + t.amount, 0);
      const personalWithdrawals = branchTxs
        .filter(
          (t) =>
            t.kind === 'expense' && t.expenseCategory === 'شخصی شرکا' && t.partnerId === p.id
        )
        .reduce((s, t) => s + t.amount, 0);
      return {
        ...p,
        percent,
        profitShare,
        personalDeposits,
        personalWithdrawals,
        personalNet: personalDeposits - personalWithdrawals,
      };
    });
  }, [partners, partnerShares, metrics.netProfit, branchTxs]);

  // Monthly trend chart (مهر / آبان / آذر ۱۴۰۵)
  const monthlySeries = useMemo(() => {
    const months = [
      { ym: '1405/07', label: 'مهر ۱۴۰۵' },
      { ym: '1405/08', label: 'آبان ۱۴۰۵' },
      { ym: '1405/09', label: 'آذر ۱۴۰۵' },
    ];
    return months.map((m) => {
      const inM = branchTxs.filter((t) => getShamsiYearMonth(t.shamsiDate) === m.ym);
      const inc = inM
        .filter((t) => t.kind === 'income' && !t.isOpeningBalance && t.incomeSource !== 'partner_deposit')
        .reduce((s, t) => s + t.amount, 0);
      const exp = inM
        .filter((t) => t.kind === 'expense' && t.expenseCategory !== 'شخصی شرکا')
        .reduce((s, t) => s + t.amount, 0);
      return { ...m, inc, exp, net: inc - exp };
    });
  }, [branchTxs]);

  const maxChartValue = Math.max(
    1,
    ...monthlySeries.flatMap((m) => [m.inc, m.exp])
  );

  return (
    <div className="space-y-5">
      {/* Time Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-slate-700 font-semibold text-sm">
          <CalendarRange className="w-4 h-4 text-indigo-600" />
          <span>بازه گزارش‌گیری مالی:</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'today', label: `امروز (${toPersianDigits(CURRENT_SHAMSI_DATE)})` },
              { id: 'month', label: 'ماه جاری (آذر ۱۴۰۵)' },
              { id: 'custom', label: 'بازه دلخواه شمسی' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTimeFilter(opt.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                timeFilter === opt.id
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
          {timeFilter === 'custom' && (
            <div className="flex items-center gap-2 ms-2">
              <input
                type="text"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                placeholder="1405/09/01"
                dir="ltr"
                className="w-28 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg text-center tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <span className="text-xs text-slate-500">تا</span>
              <input
                type="text"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                placeholder="1405/09/14"
                dir="ltr"
                className="w-28 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg text-center tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          )}
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3.5">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>جمع ورودی‌های عملیاتی</span>
            <ArrowDownLeft className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-lg font-bold text-emerald-700 tabular-nums">
            {formatToman(metrics.operationalIncome)}{' '}
            <span className="text-xs font-normal text-slate-500">تومان</span>
          </div>
          <div className="mt-1.5 flex items-center gap-1 text-[11px] text-slate-500">
            {metrics.incomeGrowthPct >= 0 ? (
              <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <TrendingDown className="w-3.5 h-3.5 text-rose-600" />
            )}
            <span className="tabular-nums">
              نسبت به آبان: {toPersianDigits(metrics.incomeGrowthPct >= 0 ? `+${metrics.incomeGrowthPct}` : metrics.incomeGrowthPct)}٪
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>جمع مخارج عملیاتی</span>
            <ArrowUpRight className="w-4 h-4 text-rose-600" />
          </div>
          <div className="mt-2 text-lg font-bold text-rose-700 tabular-nums">
            {formatToman(metrics.operationalExpense)}{' '}
            <span className="text-xs font-normal text-slate-500">تومان</span>
          </div>
          <div className="mt-1.5 text-[11px] text-slate-500 tabular-nums">
            مخارج ماه قبل: {formatToman(metrics.prevExpense)} تومان
          </div>
        </div>

        <div className="bg-indigo-50/70 border border-indigo-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-indigo-800 font-semibold">
            <span>سود / مانده خالص عملیاتی</span>
            <Wallet className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="mt-2 text-lg font-bold text-indigo-900 tabular-nums">
            {formatToman(metrics.netProfit)}{' '}
            <span className="text-xs font-normal text-indigo-700">تومان</span>
          </div>
          <div className="mt-1.5 text-[11px] text-indigo-700 tabular-nums">
            سود آبان: {formatToman(metrics.prevNet)} تومان ({toPersianDigits(metrics.netGrowthPct)}٪)
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>مطالبات مانده بیمه‌ها</span>
            <Building2 className="w-4 h-4 text-sky-600" />
          </div>
          <div className="mt-2 text-lg font-bold text-sky-700 tabular-nums">
            {formatToman(insuranceSummary.remaining)}{' '}
            <span className="text-xs font-normal text-slate-500">تومان</span>
          </div>
          <div className="mt-1.5 text-[11px] text-slate-500 tabular-nums">
            دریافت‌شده از بیمه‌ها: {formatToman(insuranceSummary.received)} تومان
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>هزینه‌های پرداخت‌نشده</span>
            <ClockAlert className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 text-lg font-bold text-amber-700 tabular-nums">
            {formatToman(metrics.unpaidExpenses)}{' '}
            <span className="text-xs font-normal text-slate-500">تومان</span>
          </div>
          <div className="mt-1.5 text-[11px] text-slate-500 tabular-nums">
            موجودی اول دوره: {formatToman(metrics.openingBalance)} تومان
          </div>
        </div>
      </div>

      {/* Chart + Partner Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Monthly Income vs Expense Trend Chart */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                نمودار روند ورودی و مخارج ماهانه (مقایسه با ماه‌های قبل)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                بدون احتساب واریز و برداشت شخصی شرکا و موجودی اول دوره
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="flex items-center gap-1.5 text-slate-700">
                <span className="w-3 h-3 rounded-sm bg-emerald-500 inline-block" />
                ورودی
              </span>
              <span className="flex items-center gap-1.5 text-slate-700">
                <span className="w-3 h-3 rounded-sm bg-rose-500 inline-block" />
                مخارج
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 items-end h-56 pt-6 pb-2 border-b border-slate-200">
            {monthlySeries.map((m) => {
              const incH = Math.max(8, Math.round((m.inc / maxChartValue) * 100));
              const expH = Math.max(8, Math.round((m.exp / maxChartValue) * 100));
              return (
                <div key={m.ym} className="flex flex-col items-center h-full justify-end gap-2">
                  <div className="w-full flex items-end justify-center gap-2.5 h-44">
                    <div className="flex flex-col items-center justify-end h-full w-12 group">
                      <span className="text-[10px] font-semibold text-emerald-700 mb-1 tabular-nums">
                        {formatToman(Math.round(m.inc / 1000000))}م
                      </span>
                      <div
                        className="w-full bg-emerald-500/90 hover:bg-emerald-600 rounded-t-md transition-all"
                        style={{ height: `${incH}%` }}
                        title={`ورودی ${m.label}: ${formatToman(m.inc)} تومان`}
                      />
                    </div>
                    <div className="flex flex-col items-center justify-end h-full w-12 group">
                      <span className="text-[10px] font-semibold text-rose-700 mb-1 tabular-nums">
                        {formatToman(Math.round(m.exp / 1000000))}م
                      </span>
                      <div
                        className="w-full bg-rose-500/85 hover:bg-rose-600 rounded-t-md transition-all"
                        style={{ height: `${expH}%` }}
                        title={`مخارج ${m.label}: ${formatToman(m.exp)} تومان`}
                      />
                    </div>
                  </div>
                  <div className="text-center">
                    <div className="text-xs font-bold text-slate-800">{m.label}</div>
                    <div className="text-[11px] text-indigo-700 font-medium tabular-nums">
                      خالص: {formatToman(m.net)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Partners Profit Share + Separate Personal Deposits/Withdrawals */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-indigo-600" />
              <h3 className="text-sm font-bold text-slate-900">
                سهم سود و حساب شخصی شرکا
              </h3>
            </div>
            <span className="text-[11px] text-slate-500">تفکیک‌شده از سود کلینیک</span>
          </div>

          <div className="space-y-3">
            {partnerCards.map((p) => (
              <div
                key={p.id}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-900">{p.name}</span>
                  <span className="px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800 text-xs font-bold tabular-nums">
                    سهم {toPersianDigits(p.percent)}٪
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs pt-1 border-t border-slate-200/70">
                  <div>
                    <div className="text-[11px] text-slate-500">سهم سود دوره</div>
                    <div className="font-bold text-indigo-700 tabular-nums mt-0.5">
                      {formatToman(p.profitShare)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">واریز شخصی</div>
                    <div className="font-semibold text-emerald-700 tabular-nums mt-0.5">
                      {formatToman(p.personalDeposits)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">برداشت شخصی</div>
                    <div className="font-semibold text-rose-700 tabular-nums mt-0.5">
                      {formatToman(p.personalWithdrawals)}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
