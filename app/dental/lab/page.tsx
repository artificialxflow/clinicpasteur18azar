'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  FlaskConical,
  PackageCheck,
  Search,
  Send,
  Truck,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useClinic } from '@/src/context/ClinicContext';
import {
  LAB_STAGE_LABELS,
  formatToman,
  toPersianDigits,
} from '@/src/lib/format';

type LabTabKey = 'molded' | 'in_progress' | 'delivered';

export default function DentalLaboratoryPage() {
  const {
    activeBranch,
    activeBranchId,
    patients,
    completedDentalServices,
    advanceLabStage,
  } = useClinic();

  const [tab, setTab] = useState<LabTabKey>('molded');
  const [query, setQuery] = useState('');
  const [labNameOverride, setLabNameOverride] = useState<Record<string, string>>({});

  const labItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return completedDentalServices
      .filter((c) => c.branchId === activeBranchId && c.hasLaboratory)
      .map((c) => {
        const patient = patients.find((p) => p.id === c.patientId);
        return {
          ...c,
          stage: c.labStage || 'molded',
          patientName: patient ? `${patient.firstName} ${patient.lastName}` : 'بیمار نامشخص',
          fileNumber: patient?.fileNumber || '—',
          mobile: patient?.mobile || '—',
        };
      })
      .filter((item) => {
        if (!q) return true;
        return (
          item.patientName.toLowerCase().includes(q) ||
          item.fileNumber.includes(q) ||
          item.toothCode.toLowerCase().includes(q) ||
          item.serviceDescription.toLowerCase().includes(q) ||
          (item.labName || '').toLowerCase().includes(q)
        );
      });
  }, [completedDentalServices, activeBranchId, patients, query]);

  const moldedRows = useMemo(() => labItems.filter((i) => i.stage === 'molded'), [labItems]);
  const inProgressRows = useMemo(
    () => labItems.filter((i) => i.stage === 'sent_to_lab' || i.stage === 'returned_to_clinic'),
    [labItems]
  );
  const deliveredRows = useMemo(() => labItems.filter((i) => i.stage === 'delivered'), [labItems]);

  const activeRows =
    tab === 'molded' ? moldedRows : tab === 'in_progress' ? inProgressRows : deliveredRows;

  return (
    <AppShell
      title="مدیریت لابراتوار دندانپزشکی (فرآیند ۳ مرحله‌ای)"
      subtitle={`درمانگاه شبانه‌روزی پاستور · ${activeBranch.name} · اتصال مستقیم و خودکار به تیک «لابراتوار دارد» در کاردکس دندانپزشکی`}
      actions={
        <Link
          href="/dental"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-bold"
        >
          <span>بازگشت به کاردکس دندانپزشکی</span>
          <ArrowLeft className="w-4 h-4" />
        </Link>
      }
    >
      {/* 3-Stage Summary & Tab Switcher */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => setTab('molded')}
          className={`text-right p-4 rounded-xl border transition-all ${
            tab === 'molded'
              ? 'bg-indigo-50/90 border-indigo-500 ring-2 ring-indigo-100'
              : 'bg-white border-slate-200 hover:border-indigo-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-xs font-bold text-indigo-800">
              <FlaskConical className="w-4 h-4" />
              مرحله ۱: بیماران قالب‌گیری‌شده
            </span>
            <span className="px-2.5 py-0.5 rounded-md bg-indigo-600 text-white text-xs font-bold tabular-nums">
              {toPersianDigits(moldedRows.length)}
            </span>
          </div>
          <p className="text-[11px] text-slate-600 mt-2 leading-5">
            مواردی که تیک «لابراتوار دارد» در کاردکس خورده و منتظر ارسال قالب به لابراتوار هستند.
          </p>
        </button>

        <button
          type="button"
          onClick={() => setTab('in_progress')}
          className={`text-right p-4 rounded-xl border transition-all ${
            tab === 'in_progress'
              ? 'bg-amber-50/90 border-amber-500 ring-2 ring-amber-100'
              : 'bg-white border-slate-200 hover:border-amber-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-xs font-bold text-amber-900">
              <Truck className="w-4 h-4" />
              مرحله ۲: ارسال‌شده به لابراتوار / بازگشت
            </span>
            <span className="px-2.5 py-0.5 rounded-md bg-amber-600 text-white text-xs font-bold tabular-nums">
              {toPersianDigits(inProgressRows.length)}
            </span>
          </div>
          <p className="text-[11px] text-slate-600 mt-2 leading-5">
            قالب‌های ارسال‌شده در حال ساخت یا بازگشته به کلینیک (ثبت تیک بازگشت و تیک تحویل نهایی).
          </p>
        </button>

        <button
          type="button"
          onClick={() => setTab('delivered')}
          className={`text-right p-4 rounded-xl border transition-all ${
            tab === 'delivered'
              ? 'bg-emerald-50/90 border-emerald-500 ring-2 ring-emerald-100'
              : 'bg-white border-slate-200 hover:border-emerald-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-xs font-bold text-emerald-800">
              <PackageCheck className="w-4 h-4" />
              مرحله ۳: بیماران تحویل داده‌شده
            </span>
            <span className="px-2.5 py-0.5 rounded-md bg-emerald-600 text-white text-xs font-bold tabular-nums">
              {toPersianDigits(deliveredRows.length)}
            </span>
          </div>
          <p className="text-[11px] text-slate-600 mt-2 leading-5">
            آرشیو پروتزها و روکش‌های تحویل‌داده‌شده به بیمار همراه با تاریخچه کامل ۳ مرحله.
          </p>
        </button>
      </div>

      {/* Search & Stage Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-900">
            {tab === 'molded'
              ? 'لیست بیماران قالب‌گیری‌شده (آماده ارسال به لابراتوار)'
              : tab === 'in_progress'
                ? 'لیست ارسال‌شده به لابراتوار و بازگشته به کلینیک'
                : 'لیست پروتزهای تحویل داده‌شده به بیمار'}
          </h2>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جستجو نام بیمار، شماره پرونده، دندان یا لابراتوار..."
              className="ps-9 pe-3 py-1.5 text-xs border border-slate-300 rounded-lg w-72 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-right">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-3 px-4 font-semibold">بیمار / پرونده</th>
                <th className="py-3 px-4 font-semibold">دندان و شرح کار</th>
                <th className="py-3 px-4 font-semibold">دندانپزشک</th>
                <th className="py-3 px-4 font-semibold">لابراتوار و یادداشت</th>
                <th className="py-3 px-4 font-semibold">تایم‌لاین مراحل</th>
                <th className="py-3 px-4 font-semibold text-center">اقدام مرحله بعدی</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activeRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    هیچ پرونده‌ای در این مرحله از لابراتوار قرار ندارد.
                  </td>
                </tr>
              ) : (
                activeRows.map((item) => {
                  const chosenLab =
                    labNameOverride[item.id] ?? item.labName ?? 'لابراتوار دیجیتال پارس';
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-bold text-slate-900">{item.patientName}</div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          پرونده {toPersianDigits(item.fileNumber)} · {toPersianDigits(item.mobile)}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-bold tabular-nums">
                            {item.toothCode}
                          </span>
                          <span className="font-semibold text-slate-800">
                            {item.serviceDescription}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
                          تعرفه: {formatToman(item.tariffAmount)} تومان
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-slate-700 font-medium">
                        {item.dentistName}
                      </td>
                      <td className="py-3.5 px-4 max-w-xs">
                        {item.stage === 'molded' ? (
                          <input
                            type="text"
                            value={chosenLab}
                            onChange={(e) =>
                              setLabNameOverride((prev) => ({
                                ...prev,
                                [item.id]: e.target.value,
                              }))
                            }
                            className="w-full px-2.5 py-1 text-xs border border-slate-300 rounded-md mb-1"
                            placeholder="نام لابراتوار طرف قرارداد..."
                          />
                        ) : (
                          <div className="font-bold text-slate-800">{chosenLab}</div>
                        )}
                        <div className="text-[11px] text-slate-500">
                          {item.laboratoryNote || item.notes || '—'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-[11px] space-y-1 tabular-nums">
                        <div className="text-slate-600">
                          قالب‌گیری: <strong>{toPersianDigits(item.date)}</strong>
                        </div>
                        {item.labSentDate && (
                          <div className="text-amber-700">
                            ارسال به لابراتوار: <strong>{toPersianDigits(item.labSentDate)}</strong>
                          </div>
                        )}
                        {item.labReturnedDate && (
                          <div className="text-sky-700">
                            بازگشت به کلینیک: <strong>{toPersianDigits(item.labReturnedDate)}</strong>
                          </div>
                        )}
                        {item.labDeliveredDate && (
                          <div className="text-emerald-700">
                            تحویل به بیمار: <strong>{toPersianDigits(item.labDeliveredDate)}</strong>
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-center">
                        {item.stage === 'molded' && (
                          <button
                            type="button"
                            onClick={() => advanceLabStage(item.id, 'sent_to_lab', chosenLab)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700"
                          >
                            <Send className="w-3.5 h-3.5" />
                            ثبت ارسال به لابراتوار
                          </button>
                        )}

                        {item.stage === 'sent_to_lab' && (
                          <div className="flex flex-col items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[11px] font-bold">
                              {LAB_STAGE_LABELS.sent_to_lab}
                            </span>
                            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-bold cursor-pointer hover:bg-sky-700">
                              <input
                                type="checkbox"
                                checked={false}
                                onChange={() =>
                                  advanceLabStage(item.id, 'returned_to_clinic', chosenLab)
                                }
                                className="rounded border-white"
                              />
                              <span>بازگشت محصول به کلینیک</span>
                            </label>
                          </div>
                        )}

                        {item.stage === 'returned_to_clinic' && (
                          <div className="flex flex-col items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-800 text-[11px] font-bold">
                              آماده تحویل به بیمار
                            </span>
                            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer hover:bg-emerald-700">
                              <input
                                type="checkbox"
                                checked={false}
                                onChange={() => advanceLabStage(item.id, 'delivered', chosenLab)}
                                className="rounded border-white"
                              />
                              <span>تحویل نهایی به بیمار</span>
                            </label>
                          </div>
                        )}

                        {item.stage === 'delivered' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-bold">
                            <CheckCircle2 className="w-4 h-4" />
                            تحویل‌شده
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
