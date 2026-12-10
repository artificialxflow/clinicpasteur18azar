'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  AlertTriangle,
  ArrowRight,
  Ban,
  Building2,
  Edit3,
  Printer,
  X,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { BrandLogo } from '@/components/BrandLogo';
import { useClinic } from '@/src/context/ClinicContext';
import { recalculateAllLines } from '@/src/lib/billing';
import {
  CLINIC_DISPLAY_NAME,
  CLINIC_DOMAIN,
  DEPARTMENT_LABELS,
  DISCHARGE_LABELS,
  PAYMENT_METHOD_LABELS,
  SHIFT_LABELS,
  formatRials,
  isManagerRole,
  toPersianDigits,
} from '@/src/lib/format';

export default function InvoiceDetailPage() {
  const params = useParams();
  const id = typeof params?.id === 'string' ? params.id : '';

  const {
    branches,
    visits,
    patients,
    services,
    tariffs,
    visitTypes,
    visitTypeDiscounts,
    physicians,
    voidReasons,
    currentUser,
    getPatientCoverage,
    getVisitPayments,
    updateFinalizedVisit,
    voidVisit,
  } = useClinic();

  const visit = useMemo(
    () => visits.find((v) => v.id === id) ?? visits[0],
    [visits, id]
  );

  const patient = useMemo(
    () => (visit ? patients.find((p) => p.id === visit.patientId) : undefined),
    [patients, visit]
  );

  const branch = useMemo(
    () => (visit ? branches.find((b) => b.id === visit.branchId) : undefined),
    [branches, visit]
  );

  const visitPayments = useMemo(
    () => (visit ? getVisitPayments(visit.id) : []),
    [visit, getVisitPayments]
  );

  const [voidModalOpen, setVoidModalOpen] = useState(false);
  const [selectedVoidReasonId, setSelectedVoidReasonId] = useState(
    voidReasons.find((r) => r.active)?.id ?? ''
  );
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editPhysician, setEditPhysician] = useState(visit?.physicianName ?? '');
  const [editVisitTypeId, setEditVisitTypeId] = useState(visit?.visitTypeId ?? 'vt-normal');
  const [errorMsg, setErrorMsg] = useState('');

  if (!visit) {
    return (
      <AppShell title="قبض یافت نشد">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-600">
          قبض مورد نظر یافت نشد.
        </div>
      </AppShell>
    );
  }

  const isManager = isManagerRole(currentUser?.role);
  const gross = visit.lines.reduce((s, l) => s + l.unitPrice * l.qty, 0);
  const orgShare = visit.lines.reduce((s, l) => s + l.orgShare, 0);
  const discount = visit.lines.reduce((s, l) => s + l.discountAmount, 0);
  const patientShare = visit.lines.reduce((s, l) => s + l.patientShare, 0);
  const voidReason = voidReasons.find((r) => r.id === visit.voidReasonId);

  const handleConfirmVoid = (e: React.FormEvent) => {
    e.preventDefault();
    const res = voidVisit(visit.id, selectedVoidReasonId);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'خطا در ابطال قبض.');
      return;
    }
    setVoidModalOpen(false);
    setErrorMsg('');
  };

  const handleOpenEdit = () => {
    setEditPhysician(visit.physicianName);
    setEditVisitTypeId(visit.visitTypeId);
    setErrorMsg('');
    setEditModalOpen(true);
  };

  const handleConfirmEdit = (e: React.FormEvent) => {
    e.preventDefault();
    const coverage = patient ? getPatientCoverage(patient.id) : undefined;
    const recalc = recalculateAllLines(
      visit.lines.map((l) => ({
        id: l.id,
        serviceId: l.serviceId,
        qty: l.qty,
        manualPriceOverride: l.manualPriceOverride,
        consumablesCost: l.consumablesCost,
      })),
      visit.insurerName,
      coverage,
      editVisitTypeId,
      tariffs,
      visitTypes,
      visitTypeDiscounts
    );
    const res = updateFinalizedVisit({
      visitId: visit.id,
      physicianName: editPhysician,
      visitTypeId: editVisitTypeId,
      lines: recalc,
    });
    if (!res.ok) {
      setErrorMsg(res.error ?? 'خطا در ویرایش قبض.');
      return;
    }
    setEditModalOpen(false);
  };

  return (
    <AppShell
      title={`قبض شماره ${toPersianDigits(visit.receiptSerial)}`}
      subtitle={`${branch?.name ?? ''} · ${DEPARTMENT_LABELS[visit.department]} · ${DISCHARGE_LABELS[visit.dischargeType]}`}
      actions={
        <div className="flex flex-wrap items-center gap-2 no-print">
          <Link
            href="/reports/copies"
            prefetch
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>لیست نسخ</span>
          </Link>
          {isManager && visit.status === 'final' && (
            <>
              <button
                type="button"
                onClick={handleOpenEdit}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>ویرایش (مدیریت)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setErrorMsg('');
                  setVoidModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 cursor-pointer"
              >
                <Ban className="w-3.5 h-3.5" />
                <span>ابطال قبض</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>چاپ قبض حرارتی (۷۸ میلی‌متر)</span>
          </button>
        </div>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left/Main Detailed Invoice View */}
        <div className="lg:col-span-7 space-y-4 no-print">
          {visit.status === 'void' && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2.5">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <div>
                <div className="font-bold">این قبض توسط مدیریت ابطال شده است.</div>
                {voidReason && (
                  <div className="mt-0.5">علت ابطال: {voidReason.title}</div>
                )}
              </div>
            </div>
          )}

          <section className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pb-4 border-b border-slate-100">
              <div>
                <div className="text-[11px] text-slate-500">شعبه صادرکننده</div>
                <div className="font-bold text-slate-900 mt-0.5 flex items-center gap-1">
                  <Building2 className="w-3.5 h-3.5 text-indigo-600" />
                  <span>{branch?.name ?? '—'}</span>
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">نام بیمار و پرونده</div>
                <div className="font-bold text-slate-900 mt-0.5">
                  {patient ? `${patient.firstName} ${patient.lastName}` : '—'}
                </div>
                <div className="text-[11px] text-indigo-700 tabular-nums">
                  پرونده {toPersianDigits(patient?.fileNumber ?? '—')}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">بخش / پزشک</div>
                <div className="font-bold text-slate-900 mt-0.5">{visit.physicianName}</div>
                <div className="text-[11px] text-slate-500">
                  {DEPARTMENT_LABELS[visit.department]} · {SHIFT_LABELS[visit.shift]}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">بیمه و ترخیص</div>
                <div className="font-bold text-teal-700 mt-0.5">{visit.insurerName}</div>
                <div className="text-[11px] text-slate-500">
                  {DISCHARGE_LABELS[visit.dischargeType]}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 text-[11px]">
                    <th className="py-2 text-start font-medium">شرح خدمت</th>
                    <th className="py-2 text-center font-medium">تعداد</th>
                    <th className="py-2 text-start font-medium">فی واحد</th>
                    <th className="py-2 text-start font-medium">سهم بیمه</th>
                    <th className="py-2 text-start font-medium">تخفیف</th>
                    <th className="py-2 text-end font-medium">سهم بیمار</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visit.lines.map((line) => {
                    const srv = services.find((s) => s.id === line.serviceId);
                    return (
                      <tr key={line.id}>
                        <td className="py-2.5 font-medium text-slate-900">
                          {srv?.title ?? line.serviceId}
                        </td>
                        <td className="py-2.5 text-center tabular-nums">
                          {toPersianDigits(line.qty)}
                        </td>
                        <td className="py-2.5 tabular-nums">{formatRials(line.unitPrice)}</td>
                        <td className="py-2.5 text-teal-700 tabular-nums">
                          {formatRials(line.orgShare)}
                        </td>
                        <td className="py-2.5 text-indigo-700 tabular-nums">
                          {formatRials(line.discountAmount)}
                        </td>
                        <td className="py-2.5 text-end font-bold tabular-nums">
                          {formatRials(line.patientShare)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="pt-3 border-t border-slate-200 space-y-2 text-xs">
              <div className="font-bold text-slate-800">ریز پرداخت‌های ثبت‌شده:</div>
              {visitPayments.length === 0 ? (
                <div className="text-slate-500">پرداختی برای این قبض ثبت نشده است.</div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {visitPayments.map((p) => (
                    <div
                      key={p.id}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between"
                    >
                      <div>
                        <div className="font-bold text-slate-800">
                          {PAYMENT_METHOD_LABELS[p.method]}
                        </div>
                        <div className="text-[10px] text-slate-500 tabular-nums">
                          {toPersianDigits(p.shamsiDate)} · {toPersianDigits(p.shamsiTime)}
                          {p.refCode ? ` · مرجع ${toPersianDigits(p.refCode)}` : ''}
                        </div>
                      </div>
                      <span className="font-bold text-emerald-700 tabular-nums">
                        {formatRials(p.amount)} تومان
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Right: Printable 78mm Thermal Receipt Preview */}
        <div className="lg:col-span-5 flex justify-center">
          <div className="thermal-receipt w-[310px] bg-white border border-slate-300 rounded-xl p-4 shadow-md text-[11px] text-slate-900 space-y-3">
            <div className="flex flex-col items-center text-center border-b border-dashed border-slate-300 pb-3">
              <BrandLogo compact size="sm" />
              <div className="font-bold text-xs mt-1.5">{CLINIC_DISPLAY_NAME}</div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                {branch?.name} · {branch?.phone ? toPersianDigits(branch.phone) : ''}
              </div>
              {visit.status === 'void' && (
                <div className="mt-1.5 px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-bold text-[10px]">
                  قبض ابطال‌شده
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-y-1 text-[10px] border-b border-dashed border-slate-300 pb-2.5">
              <div>
                سریال قبض: <strong className="tabular-nums">{toPersianDigits(visit.receiptSerial)}</strong>
              </div>
              <div className="text-end">
                نوبت: <strong className="tabular-nums">{toPersianDigits(visit.turnNumber)}</strong>
              </div>
              <div className="col-span-2">
                بیمار: <strong>{patient ? `${patient.firstName} ${patient.lastName}` : '—'}</strong> (پرونده{' '}
                <span className="tabular-nums">{toPersianDigits(patient?.fileNumber ?? '—')}</span>)
              </div>
              <div className="col-span-2">
                بخش و پزشک: <strong>{DEPARTMENT_LABELS[visit.department]}</strong> — {visit.physicianName}
              </div>
              <div>
                بیمه: <strong>{visit.insurerName}</strong>
              </div>
              <div className="text-end tabular-nums">{visit.shamsiLabel}</div>
            </div>

            <div className="space-y-1.5 border-b border-dashed border-slate-300 pb-2.5">
              {visit.lines.map((l) => {
                const srv = services.find((s) => s.id === l.serviceId);
                return (
                  <div key={l.id} className="flex items-start justify-between gap-2">
                    <span className="leading-4">
                      {srv?.title ?? l.serviceId} × {toPersianDigits(l.qty)}
                    </span>
                    <span className="font-bold tabular-nums shrink-0">
                      {formatRials(l.patientShare)}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="space-y-1 text-[10px] border-b border-dashed border-slate-300 pb-2.5">
              <div className="flex justify-between">
                <span>جمع کل خدمات:</span>
                <span className="tabular-nums">{formatRials(gross)} تومان</span>
              </div>
              {orgShare > 0 && (
                <div className="flex justify-between">
                  <span>سهم بیمه:</span>
                  <span className="tabular-nums">-{formatRials(orgShare)} تومان</span>
                </div>
              )}
              {discount > 0 && (
                <div className="flex justify-between">
                  <span>تخفیف:</span>
                  <span className="tabular-nums">-{formatRials(discount)} تومان</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-xs pt-1">
                <span>قابل پرداخت بیمار:</span>
                <span className="tabular-nums">{formatRials(patientShare)} تومان</span>
              </div>
            </div>

            <div className="space-y-1 text-[10px]">
              {visitPayments.map((p) => (
                <div key={p.id} className="flex justify-between">
                  <span>{PAYMENT_METHOD_LABELS[p.method]}</span>
                  <span className="tabular-nums font-medium">{formatRials(p.amount)} تومان</span>
                </div>
              ))}
            </div>

            <div className="text-center text-[10px] text-slate-500 pt-2 border-t border-dashed border-slate-300">
              وضعیت: {DISCHARGE_LABELS[visit.dischargeType]} · با آرزوی سلامتی — {CLINIC_DOMAIN}
            </div>
          </div>
        </div>
      </div>

      {/* Void Modal */}
      {voidModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 no-print">
          <form
            onSubmit={handleConfirmVoid}
            className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-rose-700">ابطال قطعی قبض</h3>
              <button
                type="button"
                onClick={() => setVoidModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {errorMsg && (
              <div className="p-2.5 rounded-lg bg-rose-50 text-rose-700 text-xs">{errorMsg}</div>
            )}
            <div className="text-xs">
              <label className="block text-slate-600 mb-1">علت ابطال (الزامی)</label>
              <select
                value={selectedVoidReasonId}
                onChange={(e) => setSelectedVoidReasonId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                {voidReasons
                  .filter((r) => r.active)
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title}
                    </option>
                  ))}
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setVoidModalOpen(false)}
                className="px-4 py-2 text-xs rounded-lg border border-slate-200 cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-bold rounded-lg bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
              >
                تأیید ابطال قبض
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Manager Edit Modal */}
      {editModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 no-print">
          <form
            onSubmit={handleConfirmEdit}
            className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">ویرایش قبض نهایی‌شده (اختیار مدیریت)</h3>
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {errorMsg && (
              <div className="p-2.5 rounded-lg bg-rose-50 text-rose-700 text-xs">{errorMsg}</div>
            )}
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-600 mb-1">پزشک / دندانپزشک</label>
                <select
                  value={editPhysician}
                  onChange={(e) => setEditPhysician(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  {physicians.map((ph) => (
                    <option key={ph.id} value={ph.name}>
                      {ph.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-slate-600 mb-1">گروه تخفیف پذیرش</label>
                <select
                  value={editVisitTypeId}
                  onChange={(e) => setEditVisitTypeId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  {visitTypes.map((vt) => (
                    <option key={vt.id} value={vt.id}>
                      {vt.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                className="px-4 py-2 text-xs rounded-lg border border-slate-200 cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-bold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer"
              >
                ذخیره تغییرات
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
