'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  Edit3,
  FileSpreadsheet,
  Package,
  Plus,
  Printer,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { InsuranceRulesAlert } from '@/components/InsuranceRulesAlert';
import { SegmentedTabs } from '@/components/SegmentedTabs';
import { useClinic } from '@/src/context/ClinicContext';
import { INSURERS } from '@/src/data/seed';
import {
  CURRENT_SHAMSI_DATE,
  CURRENT_SHAMSI_TIME,
  EMERGENCY_CATEGORY_LABELS,
  PAYMENT_METHOD_LABELS,
  SHIFT_LABELS,
  formatRials,
  isCoverageExpired,
  toEnglishDigits,
  toPersianDigits,
} from '@/src/lib/format';
import { recalculateAllLines, resolveTariffAmount } from '@/src/lib/billing';
import type {
  DischargeType,
  EmergencyCategory,
  NationalIdInquiryResult,
  PaymentMethod,
  ShiftType,
} from '@/src/types/clinic';

interface DraftEmergencyLine {
  id: string;
  serviceId: string;
  qty: number;
  manualPriceOverride?: number;
}

const SAMPLE_EXCEL_ROWS: Array<{
  code: string;
  title: string;
  category: EmergencyCategory;
  freePrice: number;
  insuredPrice: number;
}> = [
  {
    code: '161',
    title: 'نبولایزر و اکسیژن‌تراپی (۳۰ دقیقه)',
    category: 'nursing',
    freePrice: 145_000,
    insuredPrice: 110_000,
  },
  {
    code: '162',
    title: 'سرم دکستروز سالین ۵۰۰ سی‌سی + ست',
    category: 'equipment_drug',
    freePrice: 98_000,
    insuredPrice: 82_000,
  },
  {
    code: '163',
    title: 'آمپول آپوتل (استامینوفن تزریقی ۱ گرم)',
    category: 'equipment_drug',
    freePrice: 115_000,
    insuredPrice: 94_000,
  },
  {
    code: '164',
    title: 'شستشوی گوش و خارج کردن جسم خارجی',
    category: 'gp_visit',
    freePrice: 280_000,
    insuredPrice: 215_000,
  },
];

const EMERGENCY_PAY_METHODS: PaymentMethod[] = [
  'pos',
  'cash',
  'pasteur_plus',
  'card_transfer',
  'check',
  'credit',
  'insurance',
  'refund',
];

export default function EmergencyDepartmentPage() {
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
    warehouseItems,
    getPatientCoverage,
    getPatientLoan,
    inquireInsuranceByNationalId,
    importEmergencyServicesBulk,
    createVisit,
    pushToast,
  } = useClinic();

  const emPatients = useMemo(() => {
    const branchList = patients.filter(
      (p) => p.department === 'emergency' && p.branchId === activeBranchId
    );
    return branchList.length > 0
      ? branchList
      : patients.filter((p) => p.department === 'emergency');
  }, [patients, activeBranchId]);

  const emPhysicians = useMemo(
    () => physicians.filter((ph) => ph.department === 'emergency'),
    [physicians]
  );

  const emServices = useMemo(
    () => services.filter((s) => s.department === 'emergency'),
    [services]
  );

  // Segregated Emergency Warehouse ONLY (strictly separate from Dental Warehouse)
  const emergencyWarehouse = useMemo(
    () =>
      warehouseItems.filter(
        (w) => w.warehouse === 'emergency' && w.branchId === activeBranchId
      ),
    [warehouseItems, activeBranchId]
  );

  // Online National ID Insurance Inquiry State
  const [nationalIdInput, setNationalIdInput] = useState('0054829104');
  const [inquiryResult, setInquiryResult] = useState<NationalIdInquiryResult | null>(() =>
    inquireInsuranceByNationalId('0054829104')
  );

  // Encounter State
  const [selectedPatientId, setSelectedPatientId] = useState(emPatients[0]?.id ?? 'p-leila');
  const [physicianName, setPhysicianName] = useState(
    emPhysicians[0]?.name ?? 'دکتر مهدی تقی‌زاده'
  );
  const [shift, setShift] = useState<ShiftType>('evening');
  const [selectedInsurer, setSelectedInsurer] = useState<string>('تأمین اجتماعی');
  const [visitTypeId, setVisitTypeId] = useState('vt-normal');
  const [activeCategory, setActiveCategory] = useState<EmergencyCategory>('gp_visit');
  const [serviceSearch, setServiceSearch] = useState('');

  const [draftLines, setDraftLines] = useState<DraftEmergencyLine[]>([
    { id: 'em-l-1', serviceId: 'srv-em-2', qty: 1 },
    { id: 'em-l-2', serviceId: 'srv-em-eq1', qty: 1 },
  ]);

  // Payments
  const [draftPayments, setDraftPayments] = useState<
    Array<{
      id: string;
      method: PaymentMethod;
      amount: number;
      refCode?: string;
      reason?: string;
    }>
  >([]);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('pos');
  const [payAmountInput, setPayAmountInput] = useState('');
  const [payRef, setPayRef] = useState('');
  const [payReason, setPayReason] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Excel / CSV Import Modal
  const [excelModalOpen, setExcelModalOpen] = useState(false);
  const [excelPreviewRows, setExcelPreviewRows] = useState<typeof SAMPLE_EXCEL_ROWS>([]);
  const [excelFileName, setExcelFileName] = useState('');

  const selectedPatient = useMemo(
    () => emPatients.find((p) => p.id === selectedPatientId) ?? emPatients[0] ?? null,
    [emPatients, selectedPatientId]
  );

  const coverage = selectedPatient ? getPatientCoverage(selectedPatient.id) : undefined;
  const loan = selectedPatient ? getPatientLoan(selectedPatient.id) : undefined;
  const loanRemaining = loan ? Math.max(0, loan.allocatedAmount - loan.usedAmount) : 0;
  const coverageExpired = coverage
    ? isCoverageExpired(coverage.validUntil, CURRENT_SHAMSI_DATE)
    : false;

  const filteredCategoryServices = useMemo(() => {
    const q = toEnglishDigits(serviceSearch.trim().toLowerCase());
    return emServices.filter((s) => {
      if ((s.emergencyCategory ?? 'nursing') !== activeCategory) return false;
      if (!q) return true;
      return (
        toEnglishDigits(s.code).toLowerCase().includes(q) ||
        s.title.toLowerCase().includes(q)
      );
    });
  }, [emServices, activeCategory, serviceSearch]);

  const calculatedLines = useMemo(
    () =>
      recalculateAllLines(
        draftLines,
        selectedInsurer,
        coverage,
        visitTypeId,
        tariffs,
        visitTypes,
        visitTypeDiscounts
      ),
    [draftLines, selectedInsurer, coverage, visitTypeId, tariffs, visitTypes, visitTypeDiscounts]
  );

  const totalOrgShare = calculatedLines.reduce((s, l) => s + l.orgShare, 0);
  const totalDiscount = calculatedLines.reduce((s, l) => s + l.discountAmount, 0);
  const totalPatientPayable = calculatedLines.reduce((s, l) => s + l.patientShare, 0);
  const totalEntered = draftPayments.reduce(
    (s, p) => (p.method === 'refund' ? s - p.amount : s + p.amount),
    0
  );
  const remainingDue = Math.max(0, totalPatientPayable - totalEntered);

  const handleInquiry = (e?: React.FormEvent, overrideId?: string) => {
    e?.preventDefault();
    const target = toEnglishDigits((overrideId ?? nationalIdInput).trim());
    if (target.length < 8) {
      pushToast({ type: 'warning', title: 'لطفاً کد ملی معتبر وارد کنید.' });
      return;
    }
    const res = inquireInsuranceByNationalId(target);
    setInquiryResult(res);

    const matchedPatient = emPatients.find(
      (p) => toEnglishDigits(p.nationalId) === target
    );
    if (matchedPatient) {
      setSelectedPatientId(matchedPatient.id);
    }
    setSelectedInsurer(res.active ? res.insurerName : 'آزاد');
    pushToast({
      type: res.active ? 'success' : 'warning',
      title: res.active
        ? `استعلام بیمه ${res.insurerName} فعال است`
        : 'بیمه منقضی یا غیرفعال است — محاسبه آزاد اعمال شد',
    });
  };

  const handleAddService = (serviceId: string) => {
    setFormError(null);
    setDraftLines((prev) => {
      const existing = prev.find((l) => l.serviceId === serviceId);
      if (existing) {
        return prev.map((l) =>
          l.serviceId === serviceId ? { ...l, qty: l.qty + 1 } : l
        );
      }
      return [...prev, { id: `em-l-${Date.now()}`, serviceId, qty: 1 }];
    });
  };

  const handleOverridePrice = (lineId: string, rawVal: string) => {
    const cleaned = toEnglishDigits(rawVal).replace(/[^\d]/g, '');
    const numeric = cleaned === '' ? undefined : parseInt(cleaned, 10);
    setDraftLines((prev) =>
      prev.map((l) =>
        l.id === lineId ? { ...l, manualPriceOverride: numeric } : l
      )
    );
  };

  const handleParseCsvFile = (file: File) => {
    setExcelFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const parsed: typeof SAMPLE_EXCEL_ROWS = [];
      for (let i = 0; i < lines.length; i++) {
        const cols = lines[i].split(/[,\t;]/).map((c) => c.trim());
        if (cols.length < 2) continue;
        // Skip header row
        if (i === 0 && (cols[0].includes('کد') || cols[0].toLowerCase() === 'code')) {
          continue;
        }
        const catRaw = (cols[2] || '').toLowerCase();
        const category: EmergencyCategory =
          catRaw.includes('ویزیت') || catRaw === 'gp_visit'
            ? 'gp_visit'
            : catRaw.includes('تجهیز') || catRaw.includes('دارو') || catRaw === 'equipment_drug'
              ? 'equipment_drug'
              : 'nursing';
        parsed.push({
          code: cols[0] || String(170 + i),
          title: cols[1],
          category,
          freePrice: parseInt(toEnglishDigits(cols[3] || '1200000').replace(/[^\d]/g, ''), 10) || 1200000,
          insuredPrice: parseInt(toEnglishDigits(cols[4] || '950000').replace(/[^\d]/g, ''), 10) || 950000,
        });
      }
      setExcelPreviewRows(parsed.length > 0 ? parsed : SAMPLE_EXCEL_ROWS);
    };
    reader.readAsText(file);
  };

  const handleConfirmExcelImport = () => {
    if (excelPreviewRows.length === 0) return;
    importEmergencyServicesBulk(excelPreviewRows);
    setExcelModalOpen(false);
    setExcelPreviewRows([]);
    setExcelFileName('');
  };

  const handleAddPayment = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const amt = parseInt(toEnglishDigits(payAmountInput).replace(/[^\d]/g, ''), 10) || 0;
    if (amt <= 0) {
      setFormError('مبلغ پرداخت معتبر وارد کنید.');
      return;
    }
    setDraftPayments((prev) => [
      ...prev,
      {
        id: `ep-${Date.now()}`,
        method: payMethod,
        amount: amt,
        refCode: payRef,
        reason: payReason,
      },
    ]);
    setPayAmountInput('');
    setPayRef('');
    setPayReason('');
  };

  const handleSubmitEmergencyVisit = (dischargeType: DischargeType) => {
    if (!selectedPatient) return;
    setFormError(null);
    const res = createVisit({
      branchId: activeBranchId,
      shift,
      patientId: selectedPatient.id,
      department: 'emergency',
      physicianName,
      visitTypeId,
      insurerName: selectedInsurer,
      dischargeType,
      shamsiDate: CURRENT_SHAMSI_DATE,
      shamsiTime: CURRENT_SHAMSI_TIME,
      lines: calculatedLines,
      payments:
        draftPayments.length > 0
          ? draftPayments
          : totalPatientPayable > 0
            ? [{ method: 'pos', amount: totalPatientPayable }]
            : [],
    });

    if (!res.ok || !res.visit) {
      setFormError(res.error ?? 'خطا در ثبت پذیرش اورژانس.');
      return;
    }
    setDraftLines([]);
    setDraftPayments([]);
    router.push(`/invoices/${res.visit.id}`);
  };

  return (
    <AppShell
      title={`بخش اورژانس — ${activeBranch.name}`}
      subtitle="استعلام آنلاین بیمه با کد ملی، دسته‌بندی سه‌گانه خدمات، ایمپورت اکسل، ویرایش دستی قیمت و کسر خودکار از انبار مجزای اورژانس"
      action={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setExcelPreviewRows(SAMPLE_EXCEL_ROWS);
              setExcelFileName('emergency_services_1405.csv');
              setExcelModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>ایمپورت خدمات از اکسل</span>
          </button>
        </div>
      }
    >
      {/* Online National ID Insurance Inquiry Banner */}
      <section className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                استعلام آنلاین شرکت‌های بیمه با کد ملی بیمار
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                بررسی آنی اعتبار بیمه پایه، فرانشیز، سقف تعهد و بیمه تکمیلی (شبیه‌سازی سرویس استعلام آنلاین)
              </p>
            </div>
          </div>

          <form onSubmit={handleInquiry} className="flex items-center gap-2 w-full lg:w-auto">
            <input
              type="text"
              value={nationalIdInput}
              onChange={(e) => setNationalIdInput(e.target.value)}
              placeholder="کد ملی ۱۰ رقمی..."
              className="flex-1 lg:w-52 px-3 py-2 text-xs border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:border-teal-600"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5" />
              <span>استعلام آنلاین</span>
            </button>
          </form>
        </div>

        {/* Quick Sample National IDs for instant testing */}
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
          <span>کدهای ملی آماده تست:</span>
          {[
            { id: '0054829104', label: 'لیلا واحد (تأمین اجتماعی فعال)' },
            { id: '0032198745', label: 'رضا صلاحی (سلامت همگانی)' },
            { id: '0061290441', label: 'ابوالفضل جعفری (بیمه منقضی)' },
          ].map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => {
                setNationalIdInput(sample.id);
                handleInquiry(undefined, sample.id);
              }}
              className="px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 hover:border-teal-400 hover:text-teal-800 cursor-pointer tabular-nums"
            >
              {toPersianDigits(sample.id)} · {sample.label}
            </button>
          ))}
        </div>

        {/* Inquiry Result Strip */}
        {inquiryResult && (
          <div
            className={`p-3.5 rounded-xl border grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs ${
              inquiryResult.active
                ? 'bg-teal-50/50 border-teal-200'
                : 'bg-rose-50/60 border-rose-200'
            }`}
          >
            <div>
              <div className="text-[11px] text-slate-500">نام و وضعیت</div>
              <div className="font-bold text-slate-900 mt-0.5">{inquiryResult.fullName}</div>
              <div
                className={`text-[11px] font-bold mt-0.5 ${
                  inquiryResult.active ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                {inquiryResult.active ? 'پوشش فعال و معتبر' : 'منقضی (تعرفه آزاد)'}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">شرکت بیمه و نوع</div>
              <div className="font-bold text-slate-900 mt-0.5">{inquiryResult.insurerName}</div>
              <div className="text-[11px] text-slate-500">{inquiryResult.insuranceType}</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">شماره بیمه</div>
              <div className="font-bold text-slate-900 tabular-nums mt-0.5">
                {toPersianDigits(inquiryResult.policyNumber)}
              </div>
              <div className="text-[11px] text-slate-500 tabular-nums">
                اعتبار تا: {toPersianDigits(inquiryResult.validUntil)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">فرانشیز بیمار</div>
              <div className="font-bold text-indigo-700 tabular-nums mt-0.5">
                {toPersianDigits(inquiryResult.franchisePercent)}٪
              </div>
              <div className="text-[11px] text-slate-500 tabular-nums">
                سهم سازمان: {toPersianDigits(100 - inquiryResult.franchisePercent)}٪
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">مانده سقف بیمه</div>
              <div className="font-bold text-teal-800 tabular-nums mt-0.5">
                {formatRials(inquiryResult.remainingCeiling)} تومان
              </div>
              <div className="text-[11px] text-slate-500">
                تکمیلی: {inquiryResult.supplementaryInsurer ?? 'ندارد'}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">وام پاستور پلاس</div>
              <div className="font-bold text-emerald-700 tabular-nums mt-0.5">
                {formatRials(inquiryResult.pasteurLoanRemaining ?? 0)} تومان
              </div>
              <div className="text-[11px] text-slate-500">قابل کسر مستقیم</div>
            </div>
          </div>
        )}
      </section>

      {/* Main Split Workspace: Left Catalog (3 Categories + Stock) / Right Encounter & Checkout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Service Selector Panel (5 cols) */}
        <div className="lg:col-span-5 bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                دسته‌بندی خدمات اورژانس
              </h3>
              <span className="inline-flex items-center gap-1 text-[11px] text-teal-700 font-medium">
                <Package className="w-3.5 h-3.5" />
                <span>متصل به انبار مجزای اورژانس</span>
              </span>
            </div>

            <SegmentedTabs<EmergencyCategory>
              id="emergency-cat"
              value={activeCategory}
              onChange={setActiveCategory}
              options={[
                { value: 'gp_visit', label: EMERGENCY_CATEGORY_LABELS.gp_visit },
                { value: 'nursing', label: EMERGENCY_CATEGORY_LABELS.nursing },
                { value: 'equipment_drug', label: EMERGENCY_CATEGORY_LABELS.equipment_drug },
              ]}
            />

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={serviceSearch}
                onChange={(e) => setServiceSearch(e.target.value)}
                placeholder="جستجو بر اساس کد یا نام خدمت/تجهیزات..."
                className="w-full ps-9 pe-3 py-2 text-xs border border-slate-200 rounded-lg bg-slate-50/70 focus:bg-white focus:outline-none focus:border-indigo-600"
              />
            </div>
          </div>

          <div className="space-y-2 max-h-[460px] overflow-y-auto pasteur-scroll-subtle pe-1">
            {filteredCategoryServices.map((srv) => {
              const price = resolveTariffAmount(srv.id, selectedInsurer, tariffs);
              const linkedStock =
                srv.emergencyCategory === 'equipment_drug'
                  ? emergencyWarehouse.find(
                      (w) => w.id === srv.linkedWarehouseItemId || w.linkedServiceId === srv.id
                    )
                  : undefined;
              const isLow = linkedStock ? linkedStock.stock <= linkedStock.minStock : false;

              return (
                <div
                  key={srv.id}
                  className="p-3 rounded-xl border border-slate-200/80 hover:border-indigo-300 hover:bg-indigo-50/20 transition-all flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-400 tabular-nums">
                        #{toPersianDigits(srv.code)}
                      </span>
                      <span className="text-xs font-bold text-slate-900 truncate">
                        {srv.title}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="font-medium text-indigo-700 tabular-nums">
                        {formatRials(price)} تومان
                      </span>
                      {linkedStock && (
                        <>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span
                            className={`font-bold tabular-nums ${
                              isLow ? 'text-rose-600' : 'text-teal-700'
                            }`}
                          >
                            موجودی انبار اورژانس: {toPersianDigits(linkedStock.stock)}{' '}
                            {linkedStock.unit}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAddService(srv.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>افزودن</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Active Emergency Encounter & Manual Price Override Checkout (7 cols) */}
        <div className="lg:col-span-7 bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-teal-700" />
              <h3 className="text-sm font-bold text-slate-900">
                پذیرش، ویرایش دستی قیمت و تسویه اورژانس
              </h3>
            </div>
            {loanRemaining > 0 && (
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 tabular-nums">
                <CreditCard className="w-3.5 h-3.5" />
                <span>وام پاستور پلاس: {formatRials(loanRemaining)} تومان</span>
              </span>
            )}
          </div>

          {formError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* Patient, Physician, Shift, Insurer Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-slate-500 mb-1">بیمار اورژانس</label>
              <select
                value={selectedPatient?.id ?? ''}
                onChange={(e) => setSelectedPatientId(e.target.value)}
                className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
              >
                {emPatients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {toPersianDigits(p.fileNumber)} — {p.firstName} {p.lastName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-500 mb-1">پزشک کشیک اورژانس</label>
              <select
                value={physicianName}
                onChange={(e) => setPhysicianName(e.target.value)}
                className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
              >
                {emPhysicians.map((d) => (
                  <option key={d.id} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-500 mb-1">بیمه پذیرش</label>
              <select
                value={selectedInsurer}
                onChange={(e) => setSelectedInsurer(e.target.value)}
                className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
              >
                {INSURERS.map((ins) => (
                  <option key={ins} value={ins}>
                    {ins}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-500 mb-1">شیفت کاری</label>
              <select
                value={shift}
                onChange={(e) => setShift(e.target.value as ShiftType)}
                className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
              >
                {(['morning', 'evening', 'night'] as ShiftType[]).map((s) => (
                  <option key={s} value={s}>
                    {SHIFT_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <InsuranceRulesAlert
            insurerNames={[
              selectedInsurer,
              inquiryResult?.supplementaryInsurer,
              selectedPatient?.supplementaryInsurances?.[0]?.insurerName,
            ]}
          />

          {coverageExpired && (
            <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 flex items-center gap-2 text-[11px]">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                بیمه ثبت‌شده در پرونده این بیمار منقضی شده است؛ سیستم به‌صورت خودکار نرخ آزاد محاسبه می‌کند.
              </span>
            </div>
          )}

          {/* Selected Services Table with LIVE Manual Price Override */}
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-xs text-start border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 px-3 text-start font-medium">خدمت / دارو</th>
                  <th className="py-2.5 px-2 text-center font-medium">تعداد</th>
                  <th className="py-2.5 px-3 text-start font-medium">
                    <span className="inline-flex items-center gap-1 text-indigo-700">
                      <Edit3 className="w-3 h-3" />
                      <span>فی واحد (ویرایش دستی)</span>
                    </span>
                  </th>
                  <th className="py-2.5 px-3 text-end font-medium">سهم سازمان</th>
                  <th className="py-2.5 px-3 text-end font-medium">سهم بیمار</th>
                  <th className="py-2.5 px-2 text-center font-medium">حذف</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {calculatedLines.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      از ستون سمت راست خدمات یا تجهیزات اورژانس را اضافه کنید.
                    </td>
                  </tr>
                ) : (
                  calculatedLines.map((line) => {
                    const draft = draftLines.find((d) => d.id === line.id);
                    const srv = services.find((s) => s.id === line.serviceId);
                    const isEquip = srv?.emergencyCategory === 'equipment_drug';
                    return (
                      <tr key={line.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-slate-900">{srv?.title}</div>
                          {isEquip && (
                            <div className="text-[10px] text-teal-700 mt-0.5">
                              کسر خودکار از انبار اورژانس هنگام ثبت نهایی
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-2 text-center">
                          <input
                            type="number"
                            min={1}
                            value={line.qty}
                            onChange={(e) => {
                              const nextQty = Math.max(1, Number(e.target.value) || 1);
                              setDraftLines((prev) =>
                                prev.map((d) =>
                                  d.id === line.id ? { ...d, qty: nextQty } : d
                                )
                              );
                            }}
                            className="w-14 px-2 py-1 text-center border border-slate-200 rounded-md tabular-nums"
                          />
                        </td>
                        <td className="py-2.5 px-3">
                          <input
                            type="text"
                            value={
                              draft?.manualPriceOverride !== undefined
                                ? draft.manualPriceOverride
                                : line.unitPrice
                            }
                            onChange={(e) => handleOverridePrice(line.id, e.target.value)}
                            className={`w-28 px-2.5 py-1 border rounded-md tabular-nums focus:outline-none focus:border-indigo-600 ${
                              draft?.manualPriceOverride !== undefined
                                ? 'border-amber-400 bg-amber-50/60 font-bold text-amber-950'
                                : 'border-slate-200 bg-white'
                            }`}
                            aria-label="ویرایش دستی قیمت واحد"
                          />
                        </td>
                        <td className="py-2.5 px-3 text-end tabular-nums text-teal-700">
                          {formatRials(line.orgShare)}
                        </td>
                        <td className="py-2.5 px-3 text-end tabular-nums font-bold text-slate-900">
                          {formatRials(line.patientShare)}
                        </td>
                        <td className="py-2.5 px-2 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              setDraftLines((prev) => prev.filter((d) => d.id !== line.id))
                            }
                            className="text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Discount Group & Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 items-center">
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">گروه تخفیف</label>
              <select
                value={visitTypeId}
                onChange={(e) => setVisitTypeId(e.target.value)}
                className="w-full px-2 py-1.5 border border-slate-200 rounded-lg bg-white text-xs"
              >
                {visitTypes.map((vt) => (
                  <option key={vt.id} value={vt.id}>
                    {vt.title} ({toPersianDigits(vt.discountPercent)}٪)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">سهم سازمان</div>
              <div className="font-bold text-teal-700 tabular-nums mt-0.5">
                {formatRials(totalOrgShare)} تومان
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">تخفیف</div>
              <div className="font-bold text-indigo-600 tabular-nums mt-0.5">
                {formatRials(totalDiscount)} تومان
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">قابل پرداخت بیمار</div>
              <div className="font-bold text-slate-900 text-sm tabular-nums mt-0.5">
                {formatRials(totalPatientPayable)} تومان
              </div>
            </div>
          </div>

          {/* Quick Payment Adder */}
          <form
            onSubmit={handleAddPayment}
            className="p-3.5 rounded-xl bg-indigo-50/30 border border-indigo-100 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800">تسویه ترکیبی صندوق اورژانس</span>
              {remainingDue > 0 && (
                <button
                  type="button"
                  onClick={() => setPayAmountInput(String(remainingDue))}
                  className="text-[11px] font-bold text-indigo-700 hover:underline cursor-pointer tabular-nums"
                >
                  مبلغ باقی‌مانده: {formatRials(remainingDue)} تومان
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                className="px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                {EMERGENCY_PAY_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {PAYMENT_METHOD_LABELS[m]}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={payAmountInput}
                onChange={(e) => setPayAmountInput(e.target.value)}
                placeholder="مبلغ (تومان)"
                className="px-3 py-2 border border-slate-200 rounded-lg bg-white tabular-nums"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-medium cursor-pointer"
              >
                ثبت ردیف پرداخت
              </button>
            </div>
            {payMethod === 'refund' && (
              <input
                type="text"
                value={payReason}
                onChange={(e) => setPayReason(e.target.value)}
                placeholder="علت عودت وجه..."
                className="w-full px-3 py-1.5 border border-slate-200 rounded-lg bg-white"
              />
            )}
          </form>

          {draftPayments.length > 0 && (
            <div className="space-y-1.5">
              {draftPayments.map((p) => (
                <div
                  key={p.id}
                  className="px-3 py-2 rounded-lg border border-slate-200 flex items-center justify-between"
                >
                  <span className="font-bold text-slate-800">
                    {PAYMENT_METHOD_LABELS[p.method]}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-emerald-700 tabular-nums">
                      {formatRials(p.amount)} تومان
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setDraftPayments((prev) => prev.filter((x) => x.id !== p.id))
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

          {/* Final Actions */}
          <div className="pt-3 border-t border-slate-100 flex flex-wrap justify-end gap-2.5">
            <button
              type="button"
              onClick={() => handleSubmitEmergencyVisit('free')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>صدور قبض، کسر انبار و ترخیص آزاد</span>
            </button>
            <button
              type="button"
              onClick={() => handleSubmitEmergencyVisit('insured')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>صدور قبض و ترخیص بیمه‌ای</span>
            </button>
          </div>
        </div>
      </div>

      {/* Excel / CSV Bulk Import Modal */}
      {excelModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden text-xs">
            <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/80 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-teal-700" />
                <h3 className="text-sm font-bold text-slate-900">
                  ایمپورت فهرست خدمات و تجهیزات اورژانس از فایل اکسل (CSV)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setExcelModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="p-4 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="font-bold text-slate-800">
                    فایل CSV خروجی اکسل خود را انتخاب کنید
                  </div>
                  <div className="text-[11px] text-slate-500">
                    ستون‌ها: کد، عنوان خدمت/دارو، دسته (ویزیت / پرستاری / تجهیزات)، تعرفه آزاد، تعرفه بیمه
                  </div>
                </div>
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-slate-300 hover:border-indigo-500 text-slate-800 font-medium cursor-pointer whitespace-nowrap shrink-0">
                  <Upload className="w-3.5 h-3.5 text-indigo-600" />
                  <span>انتخاب فایل اکسل/CSV</span>
                  <input
                    type="file"
                    accept=".csv,.txt,.tsv"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleParseCsvFile(f);
                    }}
                  />
                </label>
              </div>

              {excelFileName && (
                <div className="text-[11px] text-teal-700 font-medium">
                  فایل آماده بارگذاری: <strong dir="ltr">{excelFileName}</strong> (
                  {toPersianDigits(excelPreviewRows.length)} ردیف)
                </div>
              )}

              <div className="overflow-x-auto border border-slate-200 rounded-xl max-h-60 overflow-y-auto">
                <table className="w-full text-xs text-start border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                      <th className="py-2 px-3 text-start">کد</th>
                      <th className="py-2 px-3 text-start">عنوان خدمت / دارو</th>
                      <th className="py-2 px-3 text-start">دسته‌بندی</th>
                      <th className="py-2 px-3 text-end">تعرفه آزاد</th>
                      <th className="py-2 px-3 text-end">تعرفه بیمه</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {excelPreviewRows.map((row, idx) => (
                      <tr key={idx}>
                        <td className="py-2 px-3 tabular-nums">{toPersianDigits(row.code)}</td>
                        <td className="py-2 px-3 font-bold text-slate-900">{row.title}</td>
                        <td className="py-2 px-3 text-teal-700">
                          {EMERGENCY_CATEGORY_LABELS[row.category]}
                        </td>
                        <td className="py-2 px-3 text-end tabular-nums">
                          {formatRials(row.freePrice)}
                        </td>
                        <td className="py-2 px-3 text-end tabular-nums">
                          {formatRials(row.insuredPrice)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setExcelModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="button"
                  onClick={handleConfirmExcelImport}
                  className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white font-bold cursor-pointer"
                >
                  افزودن {toPersianDigits(excelPreviewRows.length)} ردیف به کاتالوگ اورژانس
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
