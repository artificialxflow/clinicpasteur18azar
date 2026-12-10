'use client';

import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Lock,
  ShieldAlert,
  Unlock,
  XCircle,
} from 'lucide-react';
import { useClinic } from '@/src/context/ClinicContext';
import {
  ROLE_LABELS,
  SHAMSI_MONTHS,
  formatToman,
  isManagerRole,
  toPersianDigits,
} from '@/src/lib/format';

const MANAGED_MONTHS = ['1405/06', '1405/07', '1405/08', '1405/09'];

export function AccountingClosingTab() {
  const {
    currentUser,
    activeBranchId,
    accountingTransactions,
    closedPeriods,
    accountingAuditLogs,
    isPeriodClosed,
    toggleClosePeriod,
    resolveDeleteRequest,
  } = useClinic();

  const isManager = isManagerRole(currentUser?.role);
  const [periodNote, setPeriodNote] = useState('');

  const pendingDeleteRequests = useMemo(
    () =>
      accountingTransactions.filter(
        (t) => t.branchId === activeBranchId && Boolean(t.deleteRequestedBy)
      ),
    [accountingTransactions, activeBranchId]
  );

  const formatYearMonth = (ym: string) => {
    const [y, m] = ym.split('/');
    const mName = SHAMSI_MONTHS.find((x) => x.value === m)?.label ?? m;
    return `${mName} ${toPersianDigits(y)}`;
  };

  return (
    <div className="space-y-5">
      {/* Pending Accountant Delete Requests Queue */}
      <div className="bg-white border border-amber-200 rounded-xl overflow-hidden">
        <div className="p-4 bg-amber-50/70 border-b border-amber-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-amber-600" />
            <div>
              <h3 className="text-sm font-bold text-amber-950">
                صف درخواست‌های حذف حسابدار ({toPersianDigits(pendingDeleteRequests.length)} مورد در انتظار)
              </h3>
              <p className="text-xs text-amber-800 mt-0.5">
                حسابدار امکان حذف مستقیم ندارد؛ هر درخواست حذف فقط با تأیید مدیر کل اجرا یا رد می‌شود.
              </p>
            </div>
          </div>
        </div>

        <div className="p-4 space-y-3">
          {pendingDeleteRequests.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-4">
              هیچ درخواست حذف معلقی وجود ندارد.
            </p>
          ) : (
            pendingDeleteRequests.map((tx) => (
              <div
                key={tx.id}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-1 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-slate-800">{tx.receiptCode}</span>
                    <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-bold">
                      {formatToman(tx.amount)} تومان
                    </span>
                    <span className="text-slate-500 tabular-nums">
                      ({toPersianDigits(tx.shamsiDate)})
                    </span>
                  </div>
                  <div className="text-slate-700">{tx.description}</div>
                  <div className="text-[11px] text-amber-800">
                    درخواست توسط <strong>{tx.deleteRequestedBy}</strong> در{' '}
                    {toPersianDigits(tx.deleteRequestedAt)} — علت:{' '}
                    <strong>{tx.deleteRequestReason}</strong>
                  </div>
                </div>

                {isManager ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => resolveDeleteRequest(tx.id, true)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold hover:bg-rose-700"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      تأیید و حذف نهایی
                    </button>
                    <button
                      type="button"
                      onClick={() => resolveDeleteRequest(tx.id, false)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-bold hover:bg-slate-100"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      رد درخواست
                    </button>
                  </div>
                ) : (
                  <span className="text-xs font-semibold text-amber-700">
                    در انتظار بررسی مدیر کل
                  </span>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Monthly Period Locking (Manager Only) */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Lock className="w-4 h-4 text-indigo-600" />
              بستن دوره مالی ماهانه (قفل ثبت و ویرایش اسناد)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              پس از بستن هر ماه توسط مدیر کل، هیچ سندی در آن ماه قابل ثبت، ویرایش یا حذف نخواهد بود.
            </p>
          </div>
          {isManager && (
            <input
              type="text"
              value={periodNote}
              onChange={(e) => setPeriodNote(e.target.value)}
              placeholder="یادداشت بستن دوره (اختیاری)..."
              className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg w-64"
            />
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {MANAGED_MONTHS.map((ym) => {
            const closed = isPeriodClosed(ym, activeBranchId);
            const record = closedPeriods.find(
              (cp) => cp.branchId === activeBranchId && cp.yearMonth === ym
            );
            return (
              <div
                key={ym}
                className={`p-4 rounded-xl border flex flex-col justify-between gap-3 ${
                  closed ? 'bg-slate-50 border-slate-300' : 'bg-white border-slate-200'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-900">{formatYearMonth(ym)}</span>
                    {closed ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-100 text-rose-800 text-[11px] font-bold">
                        <Lock className="w-3 h-3" /> بسته
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                        <Unlock className="w-3 h-3" /> باز
                      </span>
                    )}
                  </div>
                  {record ? (
                    <p className="text-[11px] text-slate-500 mt-2 leading-5">
                      بسته توسط {record.closedBy} ({toPersianDigits(record.closedAt)})
                    </p>
                  ) : (
                    <p className="text-[11px] text-slate-500 mt-2">
                      ثبت و ویرایش اسناد در این ماه فعال است.
                    </p>
                  )}
                </div>
                {isManager && (
                  <button
                    type="button"
                    onClick={() => toggleClosePeriod(ym, periodNote)}
                    className={`w-full py-2 rounded-lg text-xs font-bold transition-colors ${
                      closed
                        ? 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                        : 'bg-indigo-600 text-white hover:bg-indigo-700'
                    }`}
                  >
                    {closed ? 'بازگشایی دوره مالی' : 'بستن و قفل دوره'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Audit Log */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center gap-2">
          <ClipboardList className="w-4 h-4 text-indigo-600" />
          <h3 className="text-sm font-bold text-slate-900">
            لاگ ممیزی و تغییرات حسابداری (Audit Log)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-right">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-3 px-4 font-semibold">تاریخ و ساعت</th>
                <th className="py-3 px-4 font-semibold">کاربر (نقش)</th>
                <th className="py-3 px-4 font-semibold">عملیات</th>
                <th className="py-3 px-4 font-semibold">موضوع / شناسه</th>
                <th className="py-3 px-4 font-semibold">جزئیات تغییر</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {accountingAuditLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-4 tabular-nums whitespace-nowrap text-slate-600">
                    {toPersianDigits(log.shamsiDate)} · {toPersianDigits(log.shamsiTime)}
                  </td>
                  <td className="py-2.5 px-4 whitespace-nowrap">
                    <span className="font-bold text-slate-800">{log.actorName}</span>{' '}
                    <span className="text-[11px] text-slate-500">
                      ({ROLE_LABELS[log.actorRole]})
                    </span>
                  </td>
                  <td className="py-2.5 px-4 whitespace-nowrap font-semibold text-indigo-700">
                    {log.action}
                  </td>
                  <td className="py-2.5 px-4 whitespace-nowrap text-slate-700">
                    {log.targetType} · <span className="font-mono">{log.targetLabel}</span>
                  </td>
                  <td className="py-2.5 px-4 text-slate-600">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
