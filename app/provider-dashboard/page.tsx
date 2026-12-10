'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  Banknote,
  CalendarDays,
  Download,
  FlaskConical,
  Percent,
  Printer,
  ShieldCheck,
  Stethoscope,
  Wallet,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useClinic } from '@/src/context/ClinicContext';
import {
  CURRENT_SHAMSI_DATE,
  DEPARTMENT_LABELS,
  LAB_STAGE_LABELS,
  SHIFT_LABELS,
  downloadCsvWithBom,
  formatToman,
  isManagerRole,
  toEnglishDigits,
  toPersianDigits,
} from '@/src/lib/format';
import type { ShiftType } from '@/src/types/clinic';

export default function ProviderDashboardPage() {
  const {
    currentUser,
    activeBranch,
    branches,
    physicians,
    patients,
    services,
    visits,
    payments,
    completedDentalServices,
    commissionRules,
  } = useClinic();

  const canSwitchProvider =
    isManagerRole(currentUser?.role) ||
    currentUser?.role === 'accountant' ||
    currentUser?.role === 'account_viewer';

  const defaultProviderName = useMemo(() => {
    if (!currentUser) return physicians[0]?.name ?? 'دکتر نگار شریفی';
    const exact = physicians.find((p) => p.name === currentUser.displayName);
    if (exact) return exact.name;
    if (currentUser.role === 'physician' || currentUser.role === 'specialist_physician') {
      return physicians.find((p) => p.department === 'emergency')?.name ?? physicians[0]?.name ?? '';
    }
    return physicians.find((p) => p.department === 'dental')?.name ?? physicians[0]?.name ?? '';
  }, [currentUser, physicians]);

  const [selectedProviderName, setSelectedProviderName] = useState<string>(defaultProviderName);
  const [branchFilter, setBranchFilter] = useState<string>('all');
  const [shiftFilter, setShiftFilter] = useState<'all' | ShiftType>('all');
  const [dayPreset, setDayPreset] = useState<'all' | 'today' | 'custom'>('all');
  const [fromDate, setFromDate] = useState<string>('1405/09/01');
  const [toDate, setToDate] = useState<string>(CURRENT_SHAMSI_DATE);

  const activeProviderName = canSwitchProvider ? selectedProviderName : defaultProviderName;

  const providerProfile = useMemo(
    () => physicians.find((p) => p.name === activeProviderName) ?? physicians[0],
    [physicians, activeProviderName]
  );

  const isDentistView = providerProfile?.department === 'dental';

  const activeRule = useMemo(
    () => commissionRules.find((r) => r.personnelName === activeProviderName && r.active),
    [commissionRules, activeProviderName]
  );

  const matchesDateFilter = (shamsiDate: string): boolean => {
    const d = toEnglishDigits(shamsiDate);
    if (dayPreset === 'today') return d === toEnglishDigits(CURRENT_SHAMSI_DATE);
    if (dayPreset === 'custom') {
      const f = toEnglishDigits(fromDate.trim());
      const t = toEnglishDigits(toDate.trim());
      if (f && d < f) return false;
      if (t && d > t) return false;
    }
    return true;
  };

  // Filtered finalized visits for this provider
  const providerVisits = useMemo(() => {
    return visits.filter((v) => {
      if (v.status !== 'final') return false;
      if (v.physicianName !== activeProviderName) return false;
      if (branchFilter !== 'all' && v.branchId !== branchFilter) return false;
      if (shiftFilter !== 'all' && v.shift !== shiftFilter) return false;
      return matchesDateFilter(v.shamsiDate);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visits, activeProviderName, branchFilter, shiftFilter, dayPreset, fromDate, toDate]);

  // Filtered completed dental rows for dentist view
  const providerDentalRows = useMemo(() => {
    if (!isDentistView) return [];
    return completedDentalServices.filter((row) => {
      if (row.dentistName !== activeProviderName) return false;
      if (shiftFilter !== 'all' && row.shift && row.shift !== shiftFilter) return false;
      if (branchFilter !== 'all') {
        const pt = patients.find((p) => p.id === row.patientId);
        if (pt && pt.branchId !== branchFilter) return false;
      }
      return matchesDateFilter(row.date);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isDentistView,
    completedDentalServices,
    activeProviderName,
    shiftFilter,
    branchFilter,
    patients,
    dayPreset,
    fromDate,
    toDate,
  ]);

  // Dentist financial & deduction KPIs
  const dentalStats = useMemo(() => {
    const grossFromVisits = providerVisits.reduce(
      (sum, v) => sum + v.lines.reduce((s, l) => s + l.unitPrice * l.qty, 0),
      0
    );
    const grossFromKardex = providerDentalRows.reduce((sum, r) => sum + r.tariffAmount, 0);
    const grossWork = Math.max(grossFromVisits, grossFromKardex);

    const cashShare = providerVisits.reduce(
      (sum, v) =>
        sum +
        payments
          .filter((p) => p.visitId === v.id)
          .reduce((s, p) => (p.method === 'refund' ? s - p.amount : s + p.amount), 0),
      0
    );
    const insuranceShare = providerVisits.reduce(
      (sum, v) =>
        sum +
        v.lines.reduce((s, l) => s + l.orgShare, 0) +
        (v.supplementaryShare ?? 0),
      0
    );

    const consumablesFromVisits = providerVisits.reduce(
      (sum, v) => sum + (v.consumablesTotal ?? 0),
      0
    );
    const consumablesFromKardex = providerDentalRows.reduce(
      (sum, r) => sum + r.consumablesCost,
      0
    );
    const consumablesDeduction = Math.max(consumablesFromVisits, consumablesFromKardex);

    const labDeduction = providerDentalRows.reduce(
      (sum, r) => sum + (r.hasLaboratory ? r.labCost ?? 0 : 0),
      0
    );
    const discountDeduction = providerVisits.reduce(
      (sum, v) => sum + (v.dentistDiscountAmount ?? 0),
      0
    );
    const totalDeductions = consumablesDeduction + labDeduction + discountDeduction;

    const ratePct = activeRule?.type === 'percent' ? activeRule.value : 45;
    const baseAfterConsumablesAndLab = Math.max(
      0,
      grossWork - consumablesDeduction - labDeduction
    );
    const grossCommission = Math.round((baseAfterConsumablesAndLab * ratePct) / 100);
    const netCommission = Math.max(0, grossCommission - discountDeduction);

    return {
      grossWork,
      cashShare,
      insuranceShare,
      consumablesDeduction,
      labDeduction,
      discountDeduction,
      totalDeductions,
      ratePct,
      grossCommission,
      netCommission,
    };
  }, [providerVisits, providerDentalRows, activeRule, payments]);

  // Emergency / Specialist Physician commissionable service counts × approved manager rate
  const emergencyServiceBreakdown = useMemo(() => {
    const map = new Map<
      string,
      {
        serviceId: string;
        title: string;
        category: string;
        count: number;
        grossAmount: number;
        unitCommission: number;
        totalCommission: number;
      }
    >();

    const fixedPerVisit = activeRule?.type === 'fixed' ? activeRule.value : 185_000;
    const pctRate = activeRule?.type === 'percent' ? activeRule.value : 35;

    providerVisits.forEach((v) => {
      v.lines.forEach((line) => {
        const srv = services.find((s) => s.id === line.serviceId);
        // Only commissionable services (GP visits, nursing/IV serums, specialist consults)
        const isEquipOnly = srv?.emergencyCategory === 'equipment_drug';
        const lineGross = line.unitPrice * line.qty;
        const unitComm = isEquipOnly
          ? 0
          : srv?.emergencyCategory === 'gp_visit'
            ? fixedPerVisit
            : srv?.emergencyCategory === 'nursing'
              ? 65_000
              : Math.round((line.unitPrice * pctRate) / 100);

        const prev = map.get(line.serviceId);
        if (prev) {
          prev.count += line.qty;
          prev.grossAmount += lineGross;
          prev.totalCommission += unitComm * line.qty;
        } else {
          map.set(line.serviceId, {
            serviceId: line.serviceId,
            title: srv?.title ?? line.serviceId,
            category:
              srv?.emergencyCategory === 'gp_visit'
                ? 'ویزیت پزشک'
                : srv?.emergencyCategory === 'nursing'
                  ? 'خدمات پرستاری / سرم'
                  : isEquipOnly
                    ? 'تجهیزات / دارو (بدون پورسانت)'
                    : 'خدمات تخصصی',
            count: line.qty,
            grossAmount: lineGross,
            unitCommission: unitComm,
            totalCommission: unitComm * line.qty,
          });
        }
      });
    });

    return Array.from(map.values()).sort((a, b) => b.totalCommission - a.totalCommission);
  }, [providerVisits, services, activeRule]);

  const emergencyStats = useMemo(() => {
    const grossWork = providerVisits.reduce(
      (sum, v) => sum + v.lines.reduce((s, l) => s + l.unitPrice * l.qty, 0),
      0
    );
    const cashShare = providerVisits.reduce(
      (sum, v) =>
        sum +
        payments
          .filter((p) => p.visitId === v.id)
          .reduce((s, p) => (p.method === 'refund' ? s - p.amount : s + p.amount), 0),
      0
    );
    const insuranceShare = providerVisits.reduce(
      (sum, v) =>
        sum +
        v.lines.reduce((s, l) => s + l.orgShare, 0) +
        (v.supplementaryShare ?? 0),
      0
    );
    const commissionableCount = emergencyServiceBreakdown
      .filter((r) => r.unitCommission > 0)
      .reduce((s, r) => s + r.count, 0);
    const netCommission = emergencyServiceBreakdown.reduce(
      (s, r) => s + r.totalCommission,
      0
    );
    return {
      grossWork,
      cashShare,
      insuranceShare,
      commissionableCount,
      netCommission,
    };
  }, [providerVisits, emergencyServiceBreakdown, payments]);

  const handleExportCsv = () => {
    const headers = [
      'تاریخ',
      'شیفت',
      'سریال قبض',
      'بیمار',
      'بیمه',
      'کارکرد کل (تومان)',
      'سهم نقدی (تومان)',
      'سهم بیمه (تومان)',
      'سهم تخفیف پزشک (تومان)',
    ];
    const rows = providerVisits.map((v) => {
      const pt = patients.find((p) => p.id === v.patientId);
      const gross = v.lines.reduce((s, l) => s + l.unitPrice * l.qty, 0);
      const cash = payments
        .filter((p) => p.visitId === v.id)
        .reduce((s, p) => (p.method === 'refund' ? s - p.amount : s + p.amount), 0);
      const ins = v.lines.reduce((s, l) => s + l.orgShare, 0) + (v.supplementaryShare ?? 0);
      return [
        v.shamsiDate,
        SHIFT_LABELS[v.shift],
        v.receiptSerial,
        pt ? `${pt.firstName} ${pt.lastName}` : '—',
        v.insurerName,
        gross,
        cash,
        ins,
        v.dentistDiscountAmount ?? 0,
      ];
    });
    downloadCsvWithBom(`provider-performance-${activeProviderName}.csv`, headers, rows);
  };

  return (
    <AppShell
      title={`داشبورد اختصاصی کارکرد — ${activeProviderName}`}
      subtitle={`${providerProfile?.specialty ?? 'پزشک درمانگاه'} · ${DEPARTMENT_LABELS[providerProfile?.department ?? 'dental']} · ${activeBranch.name}`}
      action={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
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
      {/* Filters Bar */}
      <section className="bg-white border border-slate-200/90 rounded-2xl p-4 space-y-3 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
          {canSwitchProvider && (
            <div className="lg:col-span-2">
              <label className="block text-slate-500 mb-1">مشاهده کارکرد پزشک / دندانپزشک</label>
              <select
                value={activeProviderName}
                onChange={(e) => setSelectedProviderName(e.target.value)}
                className="w-full px-3 py-2 border border-indigo-200 rounded-lg bg-indigo-50/40 font-bold text-indigo-950"
              >
                {physicians.map((ph) => (
                  <option key={ph.id} value={ph.name}>
                    {ph.name} ({DEPARTMENT_LABELS[ph.department]})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-slate-500 mb-1">بازه زمانی / روز</label>
            <select
              value={dayPreset}
              onChange={(e) => setDayPreset(e.target.value as 'all' | 'today' | 'custom')}
              className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
            >
              <option value="all">کل دوره (پاییز ۱۴۰۵)</option>
              <option value="today">فقط امروز ({toPersianDigits(CURRENT_SHAMSI_DATE)})</option>
              <option value="custom">بازه تاریخ دلخواه شمسی</option>
            </select>
          </div>

          <div>
            <label className="block text-slate-500 mb-1">شیفت کاری</label>
            <select
              value={shiftFilter}
              onChange={(e) => setShiftFilter(e.target.value as 'all' | ShiftType)}
              className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
            >
              <option value="all">همه شیفت‌ها</option>
              {(['morning', 'evening', 'night'] as ShiftType[]).map((sh) => (
                <option key={sh} value={sh}>
                  {SHIFT_LABELS[sh]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-slate-500 mb-1">شعبه</label>
            <select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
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

          {dayPreset === 'custom' && (
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                placeholder="از 1405/09/01"
                className="w-full px-2 py-2 border border-slate-200 rounded-lg tabular-nums"
              />
              <input
                type="text"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                placeholder="تا 1405/09/30"
                className="w-full px-2 py-2 border border-slate-200 rounded-lg tabular-nums"
              />
            </div>
          )}
        </div>
      </section>

      {/* Role-Specific KPI Strip */}
      {isDentistView ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          <div className="bg-white border border-slate-200/90 rounded-2xl p-4">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <Stethoscope className="w-4 h-4 text-indigo-600" />
              <span>کارکرد کل دندانپزشکی</span>
            </div>
            <div className="mt-1.5 text-lg font-bold text-slate-900 tabular-nums">
              {formatToman(dentalStats.grossWork)} <span className="text-xs font-normal">تومان</span>
            </div>
          </div>
          <div className="bg-white border border-slate-200/90 rounded-2xl p-4">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <Banknote className="w-4 h-4 text-emerald-600" />
              <span>سهم دریافتی نقدی / وام</span>
            </div>
            <div className="mt-1.5 text-lg font-bold text-emerald-700 tabular-nums">
              {formatToman(dentalStats.cashShare)} <span className="text-xs font-normal">تومان</span>
            </div>
          </div>
          <div className="bg-white border border-slate-200/90 rounded-2xl p-4">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <ShieldCheck className="w-4 h-4 text-sky-600" />
              <span>سهم بیمه‌های پایه و تکمیلی</span>
            </div>
            <div className="mt-1.5 text-lg font-bold text-sky-700 tabular-nums">
              {formatToman(dentalStats.insuranceShare)} <span className="text-xs font-normal">تومان</span>
            </div>
          </div>
          <div className="bg-rose-50/70 border border-rose-200 rounded-2xl p-4">
            <div className="flex items-center gap-1.5 text-xs text-rose-800">
              <Percent className="w-4 h-4 text-rose-600" />
              <span>کسورات (مواد + لابراتوار + تخفیف)</span>
            </div>
            <div className="mt-1.5 text-lg font-bold text-rose-700 tabular-nums">
              -{formatToman(dentalStats.totalDeductions)} <span className="text-xs font-normal">تومان</span>
            </div>
          </div>
          <div className="bg-indigo-600 text-white rounded-2xl p-4 shadow-xs">
            <div className="flex items-center gap-1.5 text-xs text-indigo-100">
              <Wallet className="w-4 h-4" />
              <span>پورسانت خالص ({toPersianDigits(dentalStats.ratePct)}٪)</span>
            </div>
            <div className="mt-1.5 text-lg font-bold tabular-nums">
              {formatToman(dentalStats.netCommission)} <span className="text-xs font-normal">تومان</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          <div className="bg-white border border-slate-200/90 rounded-2xl p-4">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <Activity className="w-4 h-4 text-teal-700" />
              <span>تعداد خدمات پورسانت‌دار</span>
            </div>
            <div className="mt-1.5 text-lg font-bold text-slate-900 tabular-nums">
              {toPersianDigits(emergencyStats.commissionableCount)} خدمت
            </div>
          </div>
          <div className="bg-white border border-slate-200/90 rounded-2xl p-4">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <Stethoscope className="w-4 h-4 text-indigo-600" />
              <span>جمع کارکرد کل</span>
            </div>
            <div className="mt-1.5 text-lg font-bold text-indigo-700 tabular-nums">
              {formatToman(emergencyStats.grossWork)} <span className="text-xs font-normal">تومان</span>
            </div>
          </div>
          <div className="bg-white border border-slate-200/90 rounded-2xl p-4">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <Banknote className="w-4 h-4 text-emerald-600" />
              <span>سهم نقدی / کارت‌خوان</span>
            </div>
            <div className="mt-1.5 text-lg font-bold text-emerald-700 tabular-nums">
              {formatToman(emergencyStats.cashShare)} <span className="text-xs font-normal">تومان</span>
            </div>
          </div>
          <div className="bg-white border border-slate-200/90 rounded-2xl p-4">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <ShieldCheck className="w-4 h-4 text-sky-600" />
              <span>سهم بیمه‌ها</span>
            </div>
            <div className="mt-1.5 text-lg font-bold text-sky-700 tabular-nums">
              {formatToman(emergencyStats.insuranceShare)} <span className="text-xs font-normal">تومان</span>
            </div>
          </div>
          <div className="bg-teal-700 text-white rounded-2xl p-4 shadow-xs">
            <div className="flex items-center gap-1.5 text-xs text-teal-100">
              <Wallet className="w-4 h-4" />
              <span>پورسانت خالص قابل دریافت</span>
            </div>
            <div className="mt-1.5 text-lg font-bold tabular-nums">
              {formatToman(emergencyStats.netCommission)} <span className="text-xs font-normal">تومان</span>
            </div>
          </div>
        </div>
      )}

      {/* Middle Detailed Breakdown */}
      {isDentistView ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Deductions Summary Card */}
          <section className="lg:col-span-4 bg-white border border-slate-200/90 rounded-2xl p-5 space-y-3 text-xs">
            <h2 className="text-sm font-bold text-slate-900 pb-2 border-b border-slate-100">
              ریز محاسبه کسورات و پورسانت دندانپزشک
            </h2>
            <div className="space-y-2.5 tabular-nums">
              <div className="flex justify-between">
                <span className="text-slate-600">کارکرد ناخالص درمان‌ها</span>
                <span className="font-bold text-slate-900">{formatToman(dentalStats.grossWork)} تومان</span>
              </div>
              <div className="flex justify-between text-amber-800">
                <span>کسر هزینه مواد مصرفی (انبار دندانپزشکی)</span>
                <span className="font-bold">-{formatToman(dentalStats.consumablesDeduction)} تومان</span>
              </div>
              <div className="flex justify-between text-amber-800">
                <span>کسر هزینه لابراتوار</span>
                <span className="font-bold">-{formatToman(dentalStats.labDeduction)} تومان</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-100">
                <span className="text-slate-700 font-medium">
                  سهم ناخالص دندانپزشک ({toPersianDigits(dentalStats.ratePct)}٪)
                </span>
                <span className="font-bold text-indigo-700">
                  {formatToman(dentalStats.grossCommission)} تومان
                </span>
              </div>
              <div className="flex justify-between text-rose-700">
                <span>کسر سهم دندانپزشک از تخفیف‌ها</span>
                <span className="font-bold">-{formatToman(dentalStats.discountDeduction)} تومان</span>
              </div>
              <div className="flex justify-between pt-2.5 border-t border-slate-200 text-sm">
                <span className="font-bold text-slate-900">خالص قابل پرداخت</span>
                <span className="font-bold text-emerald-700">
                  {formatToman(dentalStats.netCommission)} تومان
                </span>
              </div>
            </div>
            <div className="pt-2 flex gap-2">
              <Link
                href="/dental"
                prefetch
                className="flex-1 text-center py-2 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-bold"
              >
                ورود به کاردکس دندانپزشکی
              </Link>
              <Link
                href="/dental/lab"
                prefetch
                className="flex-1 text-center py-2 rounded-lg bg-amber-50 text-amber-900 hover:bg-amber-100 font-bold"
              >
                پیگیری لابراتوار
              </Link>
            </div>
          </section>

          {/* Completed Dental Kardex Procedures Table */}
          <section className="lg:col-span-8 bg-white border border-slate-200/90 rounded-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between text-xs">
              <span className="font-bold text-slate-900">
                لیست درمان‌های انجام‌شده در کاردکس ({toPersianDigits(providerDentalRows.length)} مورد)
              </span>
              <span className="text-slate-500">مبالغ به تومان</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-start border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 text-[11px]">
                    <th className="py-2.5 px-3 text-start font-medium">تاریخ / شیفت</th>
                    <th className="py-2.5 px-3 text-start font-medium">بیمار</th>
                    <th className="py-2.5 px-2 text-center font-medium">دندان</th>
                    <th className="py-2.5 px-3 text-start font-medium">شرح درمان</th>
                    <th className="py-2.5 px-3 text-end font-medium">تعرفه</th>
                    <th className="py-2.5 px-3 text-end font-medium">مواد / لابراتوار</th>
                    <th className="py-2.5 px-3 text-center font-medium">وضعیت بیمه / لاب</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {providerDentalRows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500">
                        درمانی در بازه انتخاب‌شده ثبت نشده است.
                      </td>
                    </tr>
                  ) : (
                    providerDentalRows.map((row) => {
                      const pt = patients.find((p) => p.id === row.patientId);
                      return (
                        <tr
                          key={row.id}
                          className={row.sentToInsurance ? 'bg-sky-50/70' : 'hover:bg-slate-50/60'}
                        >
                          <td className="py-2.5 px-3 tabular-nums whitespace-nowrap">
                            <div className="font-medium text-slate-800">{toPersianDigits(row.date)}</div>
                            <div className="text-[10px] text-slate-500">
                              {row.shift ? SHIFT_LABELS[row.shift] : '—'}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 font-medium text-slate-900">
                            {pt ? `${pt.firstName} ${pt.lastName}` : '—'}
                          </td>
                          <td className="py-2.5 px-2 text-center font-bold text-indigo-700 tabular-nums">
                            {row.toothCode}
                          </td>
                          <td className="py-2.5 px-3 font-bold text-slate-800">
                            {row.serviceDescription}
                          </td>
                          <td className="py-2.5 px-3 text-end font-bold tabular-nums">
                            {formatToman(row.tariffAmount)}
                          </td>
                          <td className="py-2.5 px-3 text-end tabular-nums text-amber-800">
                            <div>مواد: {formatToman(row.consumablesCost)}</div>
                            {row.hasLaboratory && (
                              <div className="text-[10px]">
                                لاب: {formatToman(row.labCost ?? 0)}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-center whitespace-nowrap space-y-1">
                            {row.sentToInsurance && (
                              <div className="inline-block px-2 py-0.5 rounded bg-sky-600 text-white text-[10px] font-bold">
                                ارسال به بیمه
                              </div>
                            )}
                            {row.hasLaboratory && (
                              <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">
                                <FlaskConical className="w-3 h-3" />
                                <span>{LAB_STAGE_LABELS[row.labStage ?? 'molded']}</span>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : (
        /* Emergency / Specialist Physician Commissionable Services Breakdown */
        <section className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden">
          <div className="px-4 py-3.5 border-b border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-teal-700" />
              <span className="font-bold text-slate-900">
                تفکیک تعداد خدمات پورسانت‌دار (ویزیت، سرم، تزریقات و...) × نرخ مصوب مدیریت
              </span>
            </div>
            <Link
              href="/emergency"
              prefetch
              className="text-teal-700 hover:underline font-bold"
            >
              ورود به میز پذیرش اورژانس
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 text-[11px]">
                  <th className="py-2.5 px-4 text-start font-medium">عنوان خدمت</th>
                  <th className="py-2.5 px-4 text-start font-medium">دسته‌بندی</th>
                  <th className="py-2.5 px-4 text-center font-medium">تعداد انجام‌شده</th>
                  <th className="py-2.5 px-4 text-end font-medium">جمع کارکرد (تومان)</th>
                  <th className="py-2.5 px-4 text-end font-medium">نرخ پورسانت هر خدمت</th>
                  <th className="py-2.5 px-4 text-end font-medium">جمع پورسانت (تومان)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {emergencyServiceBreakdown.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      خدمتی در بازه و شیفت انتخاب‌شده ثبت نشده است.
                    </td>
                  </tr>
                ) : (
                  emergencyServiceBreakdown.map((item) => (
                    <tr key={item.serviceId} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4 font-bold text-slate-900">{item.title}</td>
                      <td className="py-3 px-4 text-slate-600">{item.category}</td>
                      <td className="py-3 px-4 text-center font-bold tabular-nums text-indigo-700">
                        {toPersianDigits(item.count)}
                      </td>
                      <td className="py-3 px-4 text-end tabular-nums">
                        {formatToman(item.grossAmount)}
                      </td>
                      <td className="py-3 px-4 text-end tabular-nums text-teal-800">
                        {item.unitCommission > 0
                          ? `${formatToman(item.unitCommission)} تومان`
                          : 'بدون پورسانت'}
                      </td>
                      <td className="py-3 px-4 text-end font-bold text-emerald-700 tabular-nums">
                        {formatToman(item.totalCommission)} تومان
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Provider Visits Table */}
      <section className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between text-xs">
          <span className="font-bold text-slate-900">
            قبض‌های نهایی‌شده ({toPersianDigits(providerVisits.length)} قبض)
          </span>
          <span className="text-slate-500">کلیک روی سریال جهت مشاهده قبض حرارتی</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 text-[11px]">
                <th className="py-2.5 px-3 text-start font-medium">سریال قبض</th>
                <th className="py-2.5 px-3 text-start font-medium">تاریخ و شیفت</th>
                <th className="py-2.5 px-3 text-start font-medium">بیمار</th>
                <th className="py-2.5 px-3 text-start font-medium">بیمه</th>
                <th className="py-2.5 px-3 text-end font-medium">جمع کل (تومان)</th>
                <th className="py-2.5 px-3 text-end font-medium">نقدی / وام</th>
                <th className="py-2.5 px-3 text-end font-medium">سهم بیمه</th>
                <th className="py-2.5 px-3 text-end font-medium">سهم تخفیف پزشک</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {providerVisits.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    قبضی با فیلترهای انتخاب‌شده یافت نشد.
                  </td>
                </tr>
              ) : (
                providerVisits.map((v) => {
                  const pt = patients.find((p) => p.id === v.patientId);
                  const gross = v.lines.reduce((s, l) => s + l.unitPrice * l.qty, 0);
                  const cash = payments
                    .filter((p) => p.visitId === v.id)
                    .reduce(
                      (s, p) => (p.method === 'refund' ? s - p.amount : s + p.amount),
                      0
                    );
                  const ins =
                    v.lines.reduce((s, l) => s + l.orgShare, 0) + (v.supplementaryShare ?? 0);
                  return (
                    <tr key={v.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3">
                        <Link
                          href={`/invoices/${v.id}`}
                          prefetch
                          className="font-bold text-indigo-700 hover:underline tabular-nums"
                        >
                          #{toPersianDigits(v.receiptSerial)}
                        </Link>
                      </td>
                      <td className="py-2.5 px-3 tabular-nums whitespace-nowrap">
                        <div>{toPersianDigits(v.shamsiDate)} · {toPersianDigits(v.shamsiTime)}</div>
                        <div className="text-[10px] text-slate-500">{SHIFT_LABELS[v.shift]}</div>
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-900">
                        {pt ? `${pt.firstName} ${pt.lastName}` : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-teal-800">{v.insurerName}</td>
                      <td className="py-2.5 px-3 text-end font-bold tabular-nums">
                        {formatToman(gross)}
                      </td>
                      <td className="py-2.5 px-3 text-end text-emerald-700 font-bold tabular-nums">
                        {formatToman(cash)}
                      </td>
                      <td className="py-2.5 px-3 text-end text-sky-700 tabular-nums">
                        {formatToman(ins)}
                      </td>
                      <td className="py-2.5 px-3 text-end text-rose-700 tabular-nums">
                        {(v.dentistDiscountAmount ?? 0) > 0
                          ? `-${formatToman(v.dentistDiscountAmount ?? 0)}`
                          : '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </AppShell>
  );
}
