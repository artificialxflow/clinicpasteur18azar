'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Download,
  Edit3,
  Plus,
  Printer,
  X,
} from 'lucide-react';
import { useClinic } from '@/src/context/ClinicContext';
import {
  CLAIM_STATUS_LABELS,
  CURRENT_SHAMSI_DATE,
  SHAMSI_MONTHS,
  downloadCsvWithBom,
  formatToman,
  isManagerRole,
  shamsiDaysBetween,
  toEnglishDigits,
  toPersianDigits,
} from '@/src/lib/format';
import type { InsuranceClaimRecord, InsuranceClaimStatus } from '@/src/types/clinic';

const STATUS_BADGE: Record<InsuranceClaimStatus, string> = {
  ready: 'bg-slate-100 text-slate-700',
  submitted: 'bg-indigo-50 text-indigo-700',
  under_review: 'bg-amber-50 text-amber-800',
  approved: 'bg-sky-50 text-sky-700',
  partial_paid: 'bg-teal-50 text-teal-800',
  settled: 'bg-emerald-50 text-emerald-700',
  rejected: 'bg-rose-50 text-rose-700',
};

export function AccountingInsuranceClaimsTab() {
  const {
    currentUser,
    activeBranchId,
    insuranceCompanies,
    insuranceClaims,
    upsertInsuranceClaim,
  } = useClinic();

  const canWrite =
    isManagerRole(currentUser?.role) ||
    currentUser?.role === 'accountant' ||
    currentUser?.role === 'insurance_officer';

  const [filterInsurer, setFilterInsurer] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');

  // Add / Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [insurerName, setInsurerName] = useState(insuranceCompanies[0]?.name ?? 'بیمه آسیا (تکمیلی)');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [billMonth, setBillMonth] = useState('09');
  const [billYear, setBillYear] = useState('1405');
  const [submittedDate, setSubmittedDate] = useState(CURRENT_SHAMSI_DATE);
  const [submittedAmount, setSubmittedAmount] = useState('');
  const [approvedAmount, setApprovedAmount] = useState('');
  const [rejectedAmount, setRejectedAmount] = useState('');
  const [receivedDate, setReceivedDate] = useState('');
  const [receivedAmount, setReceivedAmount] = useState('');
  const [status, setStatus] = useState<InsuranceClaimStatus>('submitted');
  const [notes, setNotes] = useState('');

  const branchClaims = useMemo(
    () => insuranceClaims.filter((c) => c.branchId === activeBranchId),
    [insuranceClaims, activeBranchId]
  );

  const visibleClaims = useMemo(() => {
    return branchClaims
      .filter((c) => (filterInsurer === 'all' ? true : c.insurerName === filterInsurer))
      .filter((c) => (filterStatus === 'all' ? true : c.status === filterStatus));
  }, [branchClaims, filterInsurer, filterStatus]);

  // Overdue Insurance Receivables grouped by Insurer & delay days
  const overdueByInsurer = useMemo(() => {
    const map = new Map<
      string,
      { insurerName: string; pendingCount: number; remainingTotal: number; maxDelayDays: number }
    >();
    for (const c of branchClaims) {
      const remaining = Math.max(0, c.submittedAmount - c.receivedAmount - c.rejectedAmount);
      if (remaining <= 0 || c.status === 'settled' || c.status === 'rejected') continue;
      const delay = Math.max(0, shamsiDaysBetween(c.submittedDate, CURRENT_SHAMSI_DATE));
      const existing = map.get(c.insurerName);
      if (existing) {
        existing.pendingCount += 1;
        existing.remainingTotal += remaining;
        existing.maxDelayDays = Math.max(existing.maxDelayDays, delay);
      } else {
        map.set(c.insurerName, {
          insurerName: c.insurerName,
          pendingCount: 1,
          remainingTotal: remaining,
          maxDelayDays: delay,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.maxDelayDays - a.maxDelayDays);
  }, [branchClaims]);

  const totals = useMemo(() => {
    const submitted = visibleClaims.reduce((s, c) => s + c.submittedAmount, 0);
    const approved = visibleClaims.reduce((s, c) => s + c.approvedAmount, 0);
    const rejected = visibleClaims.reduce((s, c) => s + c.rejectedAmount, 0);
    const received = visibleClaims.reduce((s, c) => s + c.receivedAmount, 0);
    const remaining = Math.max(0, submitted - received - rejected);
    return { submitted, approved, rejected, received, remaining };
  }, [visibleClaims]);

  const openNewModal = () => {
    setEditingId(undefined);
    setInsurerName(insuranceCompanies[0]?.name ?? 'بیمه آسیا (تکمیلی)');
    setInvoiceNumber(`BILL-1405-09-0${branchClaims.length + 1}`);
    setBillMonth('09');
    setBillYear('1405');
    setSubmittedDate(CURRENT_SHAMSI_DATE);
    setSubmittedAmount('');
    setApprovedAmount('0');
    setRejectedAmount('0');
    setReceivedDate('');
    setReceivedAmount('0');
    setStatus('submitted');
    setNotes('');
    setModalOpen(true);
  };

  const openEditModal = (c: InsuranceClaimRecord) => {
    setEditingId(c.id);
    setInsurerName(c.insurerName);
    setInvoiceNumber(c.invoiceNumber);
    setBillMonth(c.billMonth);
    setBillYear(c.billYear);
    setSubmittedDate(c.submittedDate);
    setSubmittedAmount(String(c.submittedAmount));
    setApprovedAmount(String(c.approvedAmount));
    setRejectedAmount(String(c.rejectedAmount));
    setReceivedDate(c.receivedDate || '');
    setReceivedAmount(String(c.receivedAmount));
    setStatus(c.status);
    setNotes(c.notes || '');
    setModalOpen(true);
  };

  const handleSaveClaim = (e: React.FormEvent) => {
    e.preventDefault();
    const parseNum = (s: string) => Number(toEnglishDigits(s).replace(/[^\d]/g, '')) || 0;
    const res = upsertInsuranceClaim({
      id: editingId,
      insurerName,
      invoiceNumber: invoiceNumber.trim(),
      billMonth,
      billYear: toEnglishDigits(billYear).trim() || '1405',
      submittedDate: toEnglishDigits(submittedDate).trim() || CURRENT_SHAMSI_DATE,
      submittedAmount: parseNum(submittedAmount),
      approvedAmount: parseNum(approvedAmount),
      rejectedAmount: parseNum(rejectedAmount),
      receivedDate: toEnglishDigits(receivedDate).trim(),
      receivedAmount: parseNum(receivedAmount),
      status,
      notes: notes.trim(),
    });
    if (res.ok) setModalOpen(false);
  };

  const handleExportExcel = () => {
    const headers = [
      'شرکت بیمه',
      'شماره فاکتور',
      'ماه و سال صورت‌حساب',
      'تاریخ ارسال',
      'مبلغ ارسالی (تومان)',
      'مبلغ تأییدشده (تومان)',
      'کسورات / ردشده (تومان)',
      'مبلغ دریافتی (تومان)',
      'مانده مطالبه (تومان)',
      'تأخیر (روز)',
      'وضعیت',
    ];
    const rows = visibleClaims.map((c) => {
      const mLabel = SHAMSI_MONTHS.find((m) => m.value === c.billMonth)?.label || c.billMonth;
      const remaining = Math.max(0, c.submittedAmount - c.receivedAmount - c.rejectedAmount);
      const delay =
        remaining > 0 ? Math.max(0, shamsiDaysBetween(c.submittedDate, CURRENT_SHAMSI_DATE)) : 0;
      return [
        c.insurerName,
        c.invoiceNumber,
        `${mLabel} ${c.billYear}`,
        c.submittedDate,
        c.submittedAmount,
        c.approvedAmount,
        c.rejectedAmount,
        c.receivedAmount,
        remaining,
        delay,
        CLAIM_STATUS_LABELS[c.status],
      ];
    });
    downloadCsvWithBom(`insurance-claims-${CURRENT_SHAMSI_DATE.replace(/\//g, '-')}.csv`, headers, rows);
  };

  return (
    <div className="space-y-5">
      {/* Top KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="bg-white border border-slate-200 rounded-xl p-3.5">
          <div className="text-[11px] text-slate-500">جمع ارسالی به بیمه‌ها</div>
          <div className="mt-1 text-base font-bold text-slate-900 tabular-nums">
            {formatToman(totals.submitted)} <span className="text-[11px] font-normal">تومان</span>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3.5">
          <div className="text-[11px] text-slate-500">جمع تأییدشده</div>
          <div className="mt-1 text-base font-bold text-sky-700 tabular-nums">
            {formatToman(totals.approved)} <span className="text-[11px] font-normal">تومان</span>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3.5">
          <div className="text-[11px] text-slate-500">کسورات / ردشده</div>
          <div className="mt-1 text-base font-bold text-rose-700 tabular-nums">
            {formatToman(totals.rejected)} <span className="text-[11px] font-normal">تومان</span>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3.5">
          <div className="text-[11px] text-slate-500">مجموع دریافت‌شده</div>
          <div className="mt-1 text-base font-bold text-emerald-700 tabular-nums">
            {formatToman(totals.received)} <span className="text-[11px] font-normal">تومان</span>
          </div>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5">
          <div className="text-[11px] text-amber-800 font-semibold">مانده مطالبات معوق</div>
          <div className="mt-1 text-base font-bold text-amber-900 tabular-nums">
            {formatToman(totals.remaining)} <span className="text-[11px] font-normal">تومان</span>
          </div>
        </div>
      </div>

      {/* Dedicated Overdue Insurance Receivables by Company & Delay Duration */}
      <div className="bg-white border border-rose-200/80 rounded-xl p-4 space-y-3">
        <div className="flex items-center gap-2 text-rose-800">
          <AlertCircle className="w-4 h-4 text-rose-600" />
          <h3 className="text-sm font-bold">
            گزارش مطالبات معوق بیمه به تفکیک شرکت و مدت تأخیر
          </h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {overdueByInsurer.map((item) => (
            <div
              key={item.insurerName}
              className="p-3.5 rounded-xl bg-rose-50/50 border border-rose-200/70 flex items-center justify-between gap-3"
            >
              <div>
                <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-rose-600" />
                  {item.insurerName}
                </div>
                <div className="text-[11px] text-slate-600 mt-1 tabular-nums">
                  {toPersianDigits(item.pendingCount)} پرونده باز · بیشترین تأخیر:{' '}
                  <strong className="text-rose-700">{toPersianDigits(item.maxDelayDays)} روز</strong>
                </div>
              </div>
              <div className="text-left">
                <div className="text-sm font-bold text-rose-700 tabular-nums">
                  {formatToman(item.remainingTotal)}
                </div>
                <div className="text-[10px] text-slate-500">تومان معوق</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Toolbar & Claims Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterInsurer}
              onChange={(e) => setFilterInsurer(e.target.value)}
              className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="all">همه شرکت‌های بیمه</option>
              {insuranceCompanies.map((ins) => (
                <option key={ins.id} value={ins.name}>
                  {ins.name}
                </option>
              ))}
            </select>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="all">همه وضعیت‌های ۷گانه</option>
              {(Object.keys(CLAIM_STATUS_LABELS) as InsuranceClaimStatus[]).map((st) => (
                <option key={st} value={st}>
                  {CLAIM_STATUS_LABELS[st]}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 text-xs font-bold"
            >
              <Download className="w-3.5 h-3.5" />
              خروجی اکسل (Excel)
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-bold"
            >
              <Printer className="w-3.5 h-3.5" />
              چاپ / PDF
            </button>
            {canWrite && (
              <button
                type="button"
                onClick={openNewModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 text-xs font-bold"
              >
                <Plus className="w-3.5 h-3.5" />
                ثبت صورت‌حساب بیمه جدید
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-right">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-3 px-3 font-semibold">شرکت بیمه</th>
                <th className="py-3 px-3 font-semibold">شماره فاکتور</th>
                <th className="py-3 px-3 font-semibold">ماه و سال صورت‌حساب</th>
                <th className="py-3 px-3 font-semibold">تاریخ ارسال</th>
                <th className="py-3 px-3 font-semibold">مبلغ ارسالی</th>
                <th className="py-3 px-3 font-semibold">تأییدشده / کسورات</th>
                <th className="py-3 px-3 font-semibold">دریافتی (تاریخ)</th>
                <th className="py-3 px-3 font-semibold">مانده مطالبه</th>
                <th className="py-3 px-3 font-semibold">وضعیت</th>
                {canWrite && <th className="py-3 px-3 font-semibold text-center no-print">ویرایش</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleClaims.map((c) => {
                const mLabel = SHAMSI_MONTHS.find((m) => m.value === c.billMonth)?.label || c.billMonth;
                const remaining = Math.max(0, c.submittedAmount - c.receivedAmount - c.rejectedAmount);
                const delay =
                  remaining > 0 ? Math.max(0, shamsiDaysBetween(c.submittedDate, CURRENT_SHAMSI_DATE)) : 0;
                return (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-3 font-bold text-slate-900">{c.insurerName}</td>
                    <td className="py-3 px-3 font-mono text-slate-600">{c.invoiceNumber}</td>
                    <td className="py-3 px-3 whitespace-nowrap font-semibold text-indigo-800">
                      {mLabel} {toPersianDigits(c.billYear)}
                    </td>
                    <td className="py-3 px-3 tabular-nums whitespace-nowrap text-slate-600">
                      <div>{toPersianDigits(c.submittedDate)}</div>
                      {delay > 0 && (
                        <div className="text-[10px] text-rose-600 font-semibold">
                          تأخیر: {toPersianDigits(delay)} روز
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 tabular-nums font-bold text-slate-900">
                      {formatToman(c.submittedAmount)}
                    </td>
                    <td className="py-3 px-3 tabular-nums">
                      <div className="text-sky-700 font-semibold">{formatToman(c.approvedAmount)}</div>
                      {c.rejectedAmount > 0 && (
                        <div className="text-[10px] text-rose-600">
                          کسور: {formatToman(c.rejectedAmount)}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 tabular-nums">
                      <div className="text-emerald-700 font-bold">{formatToman(c.receivedAmount)}</div>
                      {c.receivedDate && (
                        <div className="text-[10px] text-slate-500">{toPersianDigits(c.receivedDate)}</div>
                      )}
                    </td>
                    <td className="py-3 px-3 tabular-nums font-bold text-amber-800">
                      {formatToman(remaining)}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${STATUS_BADGE[c.status]}`}
                      >
                        {CLAIM_STATUS_LABELS[c.status]}
                      </span>
                    </td>
                    {canWrite && (
                      <td className="py-3 px-3 text-center no-print">
                        <button
                          type="button"
                          onClick={() => openEditModal(c)}
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-indigo-50 hover:text-indigo-700"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Claim Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-2xl p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">
                {editingId ? 'ویرایش وضعیت و مبالغ صورت‌حساب بیمه' : 'ثبت صورت‌حساب ارسالی به بیمه'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveClaim} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">شرکت بیمه</label>
                  <select
                    value={insurerName}
                    onChange={(e) => setInsurerName(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {insuranceCompanies.map((ins) => (
                      <option key={ins.id} value={ins.name}>
                        {ins.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">شماره فاکتور</label>
                  <input
                    type="text"
                    value={invoiceNumber}
                    onChange={(e) => setInvoiceNumber(e.target.value)}
                    dir="ltr"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">وضعیت ۷گانه</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as InsuranceClaimStatus)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {(Object.keys(CLAIM_STATUS_LABELS) as InsuranceClaimStatus[]).map((st) => (
                      <option key={st} value={st}>
                        {CLAIM_STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ماه صورت‌حساب</label>
                  <select
                    value={billMonth}
                    onChange={(e) => setBillMonth(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {SHAMSI_MONTHS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">سال صورت‌حساب</label>
                  <input
                    type="text"
                    value={billYear}
                    onChange={(e) => setBillYear(e.target.value)}
                    dir="ltr"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">تاریخ ارسال</label>
                  <input
                    type="text"
                    value={submittedDate}
                    onChange={(e) => setSubmittedDate(e.target.value)}
                    dir="ltr"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    مبلغ ارسالی (تومان)
                  </label>
                  <input
                    type="text"
                    value={submittedAmount}
                    onChange={(e) => setSubmittedAmount(e.target.value)}
                    dir="ltr"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    مبلغ تأییدشده (تومان)
                  </label>
                  <input
                    type="text"
                    value={approvedAmount}
                    onChange={(e) => setApprovedAmount(e.target.value)}
                    dir="ltr"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    مبلغ ردشده / کسور (تومان)
                  </label>
                  <input
                    type="text"
                    value={rejectedAmount}
                    onChange={(e) => setRejectedAmount(e.target.value)}
                    dir="ltr"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    مبلغ دریافت‌شده (تومان)
                  </label>
                  <input
                    type="text"
                    value={receivedAmount}
                    onChange={(e) => setReceivedAmount(e.target.value)}
                    dir="ltr"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">تاریخ دریافت وجه</label>
                  <input
                    type="text"
                    value={receivedDate}
                    onChange={(e) => setReceivedDate(e.target.value)}
                    placeholder="1405/09/14"
                    dir="ltr"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">توضیحات</label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700"
                >
                  ذخیره صورت‌حساب بیمه
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
