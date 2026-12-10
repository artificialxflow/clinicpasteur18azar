'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  CreditCard,
  Plus,
  Printer,
  Search,
  Sparkles,
  Stethoscope,
  Trash2,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { InsuranceRulesAlert } from '@/components/InsuranceRulesAlert';
import { useClinic } from '@/src/context/ClinicContext';
import { recalculateAllLines } from '@/src/lib/billing';
import {
  CURRENT_SHAMSI_DATE,
  CURRENT_SHAMSI_TIME,
  DEPARTMENT_LABELS,
  DISCHARGE_LABELS,
  PAYMENT_METHOD_LABELS,
  SHIFT_LABELS,
  formatRials,
  getNextFileNumber,
  isCoverageExpired,
  toEnglishDigits,
  toPersianDigits,
} from '@/src/lib/format';
import type { Department, DischargeType, PaymentMethod, ShiftType } from '@/src/types/clinic';

interface DraftLine {
  id: string;
  serviceId: string;
  qty: number;
  manualPriceOverride?: number;
}

interface DraftPayment {
  id: string;
  method: PaymentMethod;
  amount: number;
  refCode?: string;
}

interface QuickDepartmentDeskProps {
  department: Extract<Department, 'laser' | 'specialists'>;
  title: string;
  subtitle: string;
}

export function QuickDepartmentDesk({ department, title, subtitle }: QuickDepartmentDeskProps) {
  const router = useRouter();
  const {
    activeBranch,
    activeBranchId,
    patients,
    physicians,
    services,
    tariffs,
    visitTypes,
    visitTypeDiscounts,
    insuranceCompanies,
    visits,
    getPatientCoverage,
    getPatientLoan,
    getPatientBalance,
    addPatient,
    createVisit,
  } = useClinic();

  const branchPatients = useMemo(
    () => patients.filter((p) => p.branchId === activeBranchId),
    [patients, activeBranchId]
  );

  const deptPatients = useMemo(() => {
    const exact = branchPatients.filter((p) => p.department === department);
    return exact.length > 0 ? exact : branchPatients;
  }, [branchPatients, department]);

  const deptPhysicians = useMemo(
    () =>
      physicians.filter(
        (ph) => ph.department === department && ph.branchIds.includes(activeBranchId)
      ),
    [physicians, department, activeBranchId]
  );

  const fallbackPhysicians = useMemo(
    () =>
      deptPhysicians.length > 0
        ? deptPhysicians
        : physicians.filter((ph) => ph.department === department),
    [deptPhysicians, physicians, department]
  );

  const deptServices = useMemo(
    () => services.filter((s) => s.department === department),
    [services, department]
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPatientId, setSelectedPatientId] = useState<string>(
    () => deptPatients[0]?.id ?? branchPatients[0]?.id ?? ''
  );
  const [physicianName, setPhysicianName] = useState<string>(
    () => fallbackPhysicians[0]?.name ?? ''
  );
  const [shift, setShift] = useState<ShiftType>('evening');
  const [visitTypeId, setVisitTypeId] = useState<string>(visitTypes[0]?.id ?? 'vt-normal');
  const [insurerName, setInsurerName] = useState<string>('آزاد');
  const [dischargeType, setDischargeType] = useState<DischargeType>('free');
  const [draftLines, setDraftLines] = useState<DraftLine[]>([]);
  const [draftPayments, setDraftPayments] = useState<DraftPayment[]>([]);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('pos');
  const [payAmount, setPayAmount] = useState<string>('');
  const [payRef, setPayRef] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');

  // Quick add patient modal
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [newFirstName, setNewFirstName] = useState('');
  const [newLastName, setNewLastName] = useState('');
  const [newNationalId, setNewNationalId] = useState('');
  const [newMobile, setNewMobile] = useState('');

  const filteredPatients = useMemo(() => {
    const q = toEnglishDigits(searchQuery.trim().toLowerCase());
    if (!q) return deptPatients.slice(0, 8);
    return branchPatients
      .filter((p) => {
        const hay = toEnglishDigits(
          `${p.fileNumber} ${p.firstName} ${p.lastName} ${p.nationalId} ${p.mobile}`.toLowerCase()
        );
        return hay.includes(q);
      })
      .slice(0, 8);
  }, [searchQuery, deptPatients, branchPatients]);

  const selectedPatient = useMemo(
    () =>
      patients.find((p) => p.id === selectedPatientId && p.branchId === activeBranchId) ??
      deptPatients[0] ??
      null,
    [patients, selectedPatientId, activeBranchId, deptPatients]
  );

  const coverage = selectedPatient ? getPatientCoverage(selectedPatient.id) : undefined;
  const expired = coverage ? isCoverageExpired(coverage.validUntil, CURRENT_SHAMSI_DATE) : false;
  const loan = selectedPatient ? getPatientLoan(selectedPatient.id) : undefined;
  const loanRemaining = loan ? Math.max(0, loan.allocatedAmount - loan.usedAmount) : 0;
  const openDebt = selectedPatient ? getPatientBalance(selectedPatient.id) : 0;

  const activePhysician =
    fallbackPhysicians.some((p) => p.name === physicianName)
      ? physicianName
      : fallbackPhysicians[0]?.name ?? '';

  const effectiveInsurer =
    expired || insurerName === 'بیمه ندارد' ? 'آزاد' : insurerName;

  const calculatedLines = useMemo(
    () =>
      recalculateAllLines(
        draftLines,
        effectiveInsurer,
        coverage,
        visitTypeId,
        tariffs,
        visitTypes,
        visitTypeDiscounts
      ),
    [draftLines, effectiveInsurer, coverage, visitTypeId, tariffs, visitTypes, visitTypeDiscounts]
  );

  const totals = useMemo(() => {
    const gross = calculatedLines.reduce((s, l) => s + l.unitPrice * l.qty, 0);
    const orgShare = calculatedLines.reduce((s, l) => s + l.orgShare, 0);
    const discount = calculatedLines.reduce((s, l) => s + l.discountAmount, 0);
    const patientShare = calculatedLines.reduce((s, l) => s + l.patientShare, 0);
    const paid = draftPayments.reduce((s, p) => s + p.amount, 0);
    return {
      gross,
      orgShare,
      discount,
      patientShare,
      paid,
      remaining: Math.max(0, patientShare - paid),
    };
  }, [calculatedLines, draftPayments]);

  const recentDeptVisits = useMemo(
    () =>
      visits
        .filter((v) => v.branchId === activeBranchId && v.department === department)
        .slice(0, 6),
    [visits, activeBranchId, department]
  );

  const handleSelectPatient = (pid: string) => {
    setSelectedPatientId(pid);
    const cov = getPatientCoverage(pid);
    if (cov && cov.insurerName !== 'بیمه ندارد' && !isCoverageExpired(cov.validUntil)) {
      setInsurerName(cov.insurerName);
      setDischargeType('insured');
    } else {
      setInsurerName('آزاد');
      setDischargeType('free');
    }
    setErrorMsg('');
  };

  const handleAddServiceLine = (serviceId: string) => {
    setDraftLines((prev) => {
      const existing = prev.find((l) => l.serviceId === serviceId);
      if (existing) {
        return prev.map((l) => (l.serviceId === serviceId ? { ...l, qty: l.qty + 1 } : l));
      }
      return [...prev, { id: `ql-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, serviceId, qty: 1 }];
    });
    setErrorMsg('');
  };

  const handleRemoveLine = (id: string) => {
    setDraftLines((prev) => prev.filter((l) => l.id !== id));
  };

  const handleUpdateQty = (id: string, qty: number) => {
    setDraftLines((prev) =>
      prev.map((l) => (l.id === id ? { ...l, qty: Math.max(1, qty) } : l))
    );
  };

  const handleOverridePrice = (id: string, val: string) => {
    const clean = toEnglishDigits(val).replace(/[^\d]/g, '');
    setDraftLines((prev) =>
      prev.map((l) =>
        l.id === id
          ? { ...l, manualPriceOverride: clean === '' ? undefined : Number(clean) }
          : l
      )
    );
  };

  const handleAddPayment = () => {
    const clean = Number(toEnglishDigits(payAmount).replace(/[^\d]/g, '')) || totals.remaining;
    if (clean <= 0) return;
    if (payMethod === 'pasteur_plus' && clean > loanRemaining) {
      setErrorMsg(`مبلغ انتخابی از مانده وام پاستور پلاس (${formatRials(loanRemaining)} تومان) بیشتر است.`);
      return;
    }
    setDraftPayments((prev) => [
      ...prev,
      {
        id: `dp-${Date.now()}`,
        method: payMethod,
        amount: clean,
        refCode: payRef.trim() || undefined,
      },
    ]);
    setPayAmount('');
    setPayRef('');
    setErrorMsg('');
  };

  const handleQuickCreatePatient = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addPatient({
      branchId: activeBranchId,
      department,
      fileNumber: getNextFileNumber(patients, department, activeBranchId),
      firstName: newFirstName,
      lastName: newLastName,
      nationalId: newNationalId,
      mobile: newMobile,
      guardianName: `${newFirstName} ${newLastName}`.trim(),
      openedOn: CURRENT_SHAMSI_DATE,
      birthDate: '1374/05/10',
      installmentAllowed: true,
      insurerName: 'آزاد',
      insuranceType: 'آزاد',
      policyNumber: '',
      franchisePercent: 100,
      ceilingAmount: 0,
      validFrom: CURRENT_SHAMSI_DATE,
      validUntil: '',
    });
    if (!res.ok || !res.patient) {
      setErrorMsg(res.error ?? 'خطا در ایجاد پرونده.');
      return;
    }
    setSelectedPatientId(res.patient.id);
    setInsurerName('آزاد');
    setDischargeType('free');
    setQuickAddOpen(false);
    setNewFirstName('');
    setNewLastName('');
    setNewNationalId('');
    setNewMobile('');
    setErrorMsg('');
  };

  const handleSubmitVisit = () => {
    setErrorMsg('');
    if (!selectedPatient) {
      setErrorMsg('ابتدا بیمار را انتخاب یا پرونده جدید ثبت کنید.');
      return;
    }
    if (calculatedLines.length === 0) {
      setErrorMsg('حداقل یک خدمت برای صدور قبض انتخاب کنید.');
      return;
    }

    const finalPayments =
      draftPayments.length > 0
        ? draftPayments.map(({ method, amount, refCode }) => ({ method, amount, refCode }))
        : totals.patientShare > 0
          ? [{ method: 'pos' as PaymentMethod, amount: totals.patientShare }]
          : [];

    const res = createVisit({
      branchId: activeBranchId,
      shift,
      patientId: selectedPatient.id,
      department,
      physicianName: activePhysician,
      visitTypeId,
      insurerName: effectiveInsurer,
      dischargeType,
      shamsiDate: CURRENT_SHAMSI_DATE,
      shamsiTime: CURRENT_SHAMSI_TIME,
      lines: calculatedLines,
      payments: finalPayments,
    });

    if (!res.ok || !res.visit) {
      setErrorMsg(res.error ?? 'خطا در ثبت قبض.');
      return;
    }
    router.push(`/invoices/${res.visit.id}`);
  };

  const DeptIcon = department === 'laser' ? Sparkles : Stethoscope;

  return (
    <AppShell
      title={title}
      subtitle={`${subtitle} · ${activeBranch.name}`}
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setQuickAddOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-indigo-600 text-white hover:bg-indigo-700 transition-colors cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>پرونده سریع جدید</span>
          </button>
          <Link
            href="/workspace"
            prefetch
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <span>تغییر بخش</span>
          </Link>
        </div>
      }
    >
      <div className="space-y-5">
        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Right Column: Patient + Provider + Services */}
          <div className="lg:col-span-7 space-y-5">
            {/* Patient Selector Card */}
            <section className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <DeptIcon className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      انتخاب مراجع و مشخصات پذیرش
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      جستجو بر اساس نام، شماره پرونده، کد ملی یا موبایل در {activeBranch.name}
                    </p>
                  </div>
                </div>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="جستجوی بیمار..."
                  className="w-full ps-9 pe-3 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {filteredPatients.map((p) => {
                  const isSel = selectedPatient?.id === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSelectPatient(p.id)}
                      className={`text-start p-3 rounded-xl border transition-all cursor-pointer ${
                        isSel
                          ? 'bg-indigo-50/70 border-indigo-500 ring-1 ring-indigo-500/20'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 truncate">
                          {p.firstName} {p.lastName}
                        </span>
                        <span className="text-[11px] text-indigo-700 font-medium tabular-nums shrink-0">
                          پرونده {toPersianDigits(p.fileNumber)}
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] text-slate-500 flex items-center gap-2 tabular-nums">
                        <span>{p.mobile ? toPersianDigits(p.mobile) : 'بدون موبایل'}</span>
                        <span>·</span>
                        <span>{DEPARTMENT_LABELS[p.department]}</span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {selectedPatient && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">
                        {department === 'laser' ? 'پزشک / اپراتور لیزر' : 'پزشک متخصص'}
                      </label>
                      <select
                        value={activePhysician}
                        onChange={(e) => setPhysicianName(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:border-indigo-500 focus:outline-none"
                      >
                        {fallbackPhysicians.map((ph) => (
                          <option key={ph.id} value={ph.name}>
                            {ph.name} ({ph.specialty})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">بیمه / تعرفه</label>
                      <select
                        value={insurerName}
                        onChange={(e) => {
                          setInsurerName(e.target.value);
                          setDischargeType(e.target.value === 'آزاد' ? 'free' : 'insured');
                        }}
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:border-indigo-500 focus:outline-none"
                      >
                        <option value="آزاد">تعرفه آزاد</option>
                        {insuranceCompanies
                          .filter((c) => c.active)
                          .map((c) => (
                            <option key={c.id} value={c.name}>
                              {c.name}
                            </option>
                          ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">
                        گروه تخفیف و شیفت
                      </label>
                      <div className="flex gap-1.5">
                        <select
                          value={visitTypeId}
                          onChange={(e) => setVisitTypeId(e.target.value)}
                          className="flex-1 min-w-0 px-2 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:border-indigo-500 focus:outline-none"
                        >
                          {visitTypes.map((vt) => (
                            <option key={vt.id} value={vt.id}>
                              {vt.title}
                            </option>
                          ))}
                        </select>
                        <select
                          value={shift}
                          onChange={(e) => setShift(e.target.value as ShiftType)}
                          className="w-28 px-2 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:border-indigo-500 focus:outline-none"
                        >
                          {(['morning', 'evening', 'night'] as ShiftType[]).map((s) => (
                            <option key={s} value={s}>
                              {SHIFT_LABELS[s]}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                  <InsuranceRulesAlert
                    insurerNames={[
                      insurerName,
                      selectedPatient.supplementaryInsurances?.[0]?.insurerName,
                    ]}
                  />
                </>
              )}
            </section>

            {/* Quick Service Picker */}
            <section className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">
                  خدمات {DEPARTMENT_LABELS[department]}
                </h2>
                <span className="text-[11px] text-slate-500">
                  برای افزودن به قبض روی هر خدمت کلیک کنید
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {deptServices.map((srv) => {
                  const baseTariff =
                    tariffs.find((t) => t.serviceId === srv.id && t.insurerName === effectiveInsurer)
                      ?.amount ??
                    tariffs.find((t) => t.serviceId === srv.id && t.insurerName === 'آزاد')
                      ?.amount ??
                    0;

                  return (
                    <button
                      key={srv.id}
                      type="button"
                      onClick={() => handleAddServiceLine(srv.id)}
                      className="flex items-center justify-between gap-2 p-3 rounded-xl border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/40 transition-colors text-start cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">
                          {srv.title}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                          کد {toPersianDigits(srv.code)} · {formatRials(baseTariff)} تومان
                        </div>
                      </div>
                      <span className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                        <Plus className="w-4 h-4" />
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Recent Department Receipts */}
            <section className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900">
                آخرین قبض‌های صادرشده این بخش
              </h2>
              {recentDeptVisits.length === 0 ? (
                <div className="text-xs text-slate-500 py-4 text-center">
                  هنوز قبضی در این بخش برای {activeBranch.name} ثبت نشده است.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 text-[11px]">
                        <th className="py-2 text-start font-medium">سریال</th>
                        <th className="py-2 text-start font-medium">بیمار</th>
                        <th className="py-2 text-start font-medium">پزشک</th>
                        <th className="py-2 text-start font-medium">جمع قابل پرداخت</th>
                        <th className="py-2 text-end font-medium">عملیات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {recentDeptVisits.map((v) => {
                        const p = patients.find((pt) => pt.id === v.patientId);
                        const sum = v.lines.reduce((s, l) => s + l.patientShare, 0);
                        return (
                          <tr key={v.id} className="hover:bg-slate-50/70">
                            <td className="py-2.5 font-bold text-indigo-700 tabular-nums">
                              {toPersianDigits(v.receiptSerial)}
                            </td>
                            <td className="py-2.5 text-slate-800">
                              {p ? `${p.firstName} ${p.lastName}` : '—'}
                            </td>
                            <td className="py-2.5 text-slate-600">{v.physicianName}</td>
                            <td className="py-2.5 font-bold tabular-nums">
                              {formatRials(sum)} تومان
                            </td>
                            <td className="py-2.5 text-end">
                              <Link
                                href={`/invoices/${v.id}`}
                                prefetch
                                className="inline-flex items-center gap-1 text-indigo-600 hover:text-indigo-800 font-medium"
                              >
                                <Printer className="w-3.5 h-3.5" />
                                <span>مشاهده / چاپ</span>
                              </Link>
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

          {/* Left Column: Live Invoice, Pasteur Plus Loan & Checkout */}
          <div className="lg:col-span-5 space-y-4">
            {/* Patient Loan & Credit Strip */}
            {selectedPatient && (
              <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/70">
                  <div className="flex items-center gap-1.5 text-emerald-800 font-medium text-[11px]">
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>اعتبار وام پاستور پلاس</span>
                  </div>
                  <div className="mt-1 text-sm font-bold text-emerald-900 tabular-nums">
                    {formatRials(loanRemaining)} تومان
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/70">
                  <div className="flex items-center gap-1.5 text-amber-800 font-medium text-[11px]">
                    <Wallet className="w-3.5 h-3.5" />
                    <span>مانده بدهی / نسیه قبلی</span>
                  </div>
                  <div className="mt-1 text-sm font-bold text-amber-900 tabular-nums">
                    {formatRials(openDebt)} تومان
                  </div>
                </div>
              </div>
            )}

            {/* Selected Lines & Settlement */}
            <section className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">اقلام قبض و تسویه سریع</h2>
                <span className="text-[11px] text-slate-500 tabular-nums">
                  {toPersianDigits(calculatedLines.length)} ردیف
                </span>
              </div>

              {calculatedLines.length === 0 ? (
                <div className="p-6 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
                  از فهرست سمت راست خدمت مورد نظر را انتخاب کنید.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {calculatedLines.map((line, idx) => {
                    const srv = services.find((s) => s.id === line.serviceId);
                    const draft = draftLines[idx];
                    return (
                      <div
                        key={line.id}
                        className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="text-xs font-bold text-slate-900">
                            {srv?.title ?? line.serviceId}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveLine(line.id)}
                            className="text-slate-400 hover:text-rose-600 cursor-pointer"
                            aria-label="حذف خدمت"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="grid grid-cols-3 gap-2 items-center text-[11px]">
                          <div>
                            <span className="text-slate-500 block mb-0.5">تعداد</span>
                            <input
                              type="number"
                              min={1}
                              value={line.qty}
                              onChange={(e) => handleUpdateQty(line.id, Number(e.target.value))}
                              className="w-full px-2 py-1 bg-white border border-slate-200 rounded-md tabular-nums"
                            />
                          </div>
                          <div>
                            <span className="text-slate-500 block mb-0.5">تعرفه دستی (تومان)</span>
                            <input
                              type="text"
                              value={
                                draft?.manualPriceOverride !== undefined
                                  ? String(draft.manualPriceOverride)
                                  : ''
                              }
                              placeholder={String(line.unitPrice)}
                              onChange={(e) => handleOverridePrice(line.id, e.target.value)}
                              className="w-full px-2 py-1 bg-white border border-slate-200 rounded-md tabular-nums"
                            />
                          </div>
                          <div className="text-end">
                            <span className="text-slate-500 block mb-0.5">سهم بیمار</span>
                            <span className="font-bold text-indigo-700 tabular-nums">
                              {formatRials(line.patientShare)}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Financial Summary */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>جمع کل خدمات</span>
                  <span className="tabular-nums">{formatRials(totals.gross)} تومان</span>
                </div>
                {totals.orgShare > 0 && (
                  <div className="flex justify-between text-teal-700">
                    <span>سهم سازمان ({effectiveInsurer})</span>
                    <span className="tabular-nums">-{formatRials(totals.orgShare)} تومان</span>
                  </div>
                )}
                {totals.discount > 0 && (
                  <div className="flex justify-between text-indigo-700">
                    <span>تخفیف گروه پذیرش</span>
                    <span className="tabular-nums">-{formatRials(totals.discount)} تومان</span>
                  </div>
                )}
                <div className="pt-2 border-t border-slate-200 flex justify-between font-bold text-sm text-slate-900">
                  <span>مبلغ قابل پرداخت بیمار</span>
                  <span className="text-indigo-700 tabular-nums">
                    {formatRials(totals.patientShare)} تومان
                  </span>
                </div>
              </div>

              {/* Payment Breakdown */}
              <div className="space-y-2.5">
                <div className="text-xs font-bold text-slate-800">روش‌های پرداخت</div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                    className="sm:col-span-5 px-2.5 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                  >
                    <option value="pos">{PAYMENT_METHOD_LABELS.pos}</option>
                    <option value="pasteur_plus">{PAYMENT_METHOD_LABELS.pasteur_plus}</option>
                    <option value="cash">{PAYMENT_METHOD_LABELS.cash}</option>
                    <option value="card_transfer">{PAYMENT_METHOD_LABELS.card_transfer}</option>
                    <option value="credit">{PAYMENT_METHOD_LABELS.credit}</option>
                  </select>
                  <input
                    type="text"
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    placeholder={`مانده: ${formatRials(totals.remaining)}`}
                    className="sm:col-span-4 px-2.5 py-2 text-xs bg-white border border-slate-200 rounded-lg tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={handleAddPayment}
                    className="sm:col-span-3 px-3 py-2 rounded-lg text-xs font-medium bg-teal-700 text-white hover:bg-teal-800 transition-colors cursor-pointer"
                  >
                    افزودن
                  </button>
                </div>

                {draftPayments.length > 0 && (
                  <div className="space-y-1.5">
                    {draftPayments.map((dp) => (
                      <div
                        key={dp.id}
                        className="flex items-center justify-between px-3 py-2 rounded-lg bg-emerald-50/70 border border-emerald-200/70 text-xs"
                      >
                        <span className="font-medium text-emerald-900">
                          {PAYMENT_METHOD_LABELS[dp.method]}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="font-bold tabular-nums text-emerald-900">
                            {formatRials(dp.amount)} تومان
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setDraftPayments((prev) => prev.filter((x) => x.id !== dp.id))
                            }
                            className="text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Discharge Mode */}
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
                <span className="text-slate-600 font-medium">نوع ترخیص نهایی:</span>
                <div className="flex items-center gap-1.5">
                  {(['free', 'insured'] as DischargeType[]).map((dt) => (
                    <button
                      key={dt}
                      type="button"
                      onClick={() => setDischargeType(dt)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        dischargeType === dt
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {DISCHARGE_LABELS[dt]}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={handleSubmitVisit}
                disabled={calculatedLines.length === 0}
                className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>ثبت نهایی و چاپ قبض حرارتی</span>
              </button>
            </section>
          </div>
        </div>
      </div>

      {/* Quick Create Patient Modal */}
      {quickAddOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleQuickCreatePatient}
            className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                تشکیل پرونده سریع ({DEPARTMENT_LABELS[department]})
              </h3>
              <button
                type="button"
                onClick={() => setQuickAddOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-slate-600 mb-1">نام *</label>
                <input
                  required
                  value={newFirstName}
                  onChange={(e) => setNewFirstName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">نام خانوادگی *</label>
                <input
                  required
                  value={newLastName}
                  onChange={(e) => setNewLastName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">کد ملی</label>
                <input
                  value={newNationalId}
                  onChange={(e) => setNewNationalId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">شماره موبایل</label>
                <input
                  value={newMobile}
                  onChange={(e) => setNewMobile(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setQuickAddOpen(false)}
                className="px-4 py-2 text-xs rounded-lg border border-slate-200 text-slate-600 cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-bold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer"
              >
                ثبت و انتخاب بیمار
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
