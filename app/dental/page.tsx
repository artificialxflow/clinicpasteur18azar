'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  FileCheck2,
  FlaskConical,
  HeartPulse,
  Plus,
  Printer,
  Save,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { InsuranceRulesAlert } from '@/components/InsuranceRulesAlert';
import { OdontogramChart } from '@/components/OdontogramChart';
import { SegmentedTabs } from '@/components/SegmentedTabs';
import { useClinic } from '@/src/context/ClinicContext';
import { INSURERS, SUPPLEMENTARY_INSURERS } from '@/src/data/seed';
import {
  CURRENT_SHAMSI_DATE,
  CURRENT_SHAMSI_TIME,
  DISCHARGE_LABELS,
  HIGH_RISK_CONDITIONS,
  LAB_STAGE_LABELS,
  MEDICAL_CONDITION_LABELS,
  PAYMENT_METHOD_LABELS,
  REFERRAL_SOURCES,
  SHIFT_LABELS,
  TOOTH_CONDITION_LABELS,
  TOOTH_SURFACE_LABELS,
  calculateAgeFromShamsi,
  formatRials,
  getNextFileNumber,
  isCoverageExpired,
  isManagerRole,
  toEnglishDigits,
  toPersianDigits,
} from '@/src/lib/format';
import {
  calculateSupplementaryShare,
  recalculateAllLines,
  resolveTariffAmount,
} from '@/src/lib/billing';
import type {
  DentalPaymentModel,
  DischargeType,
  MedicalConditionKey,
  PatientRelation,
  PaymentMethod,
  ReferralSource,
  ShiftType,
  ToothCondition,
  ToothQuadrant,
  ToothSurface,
} from '@/src/types/clinic';

type DentalTab = 'profile' | 'odontogram' | 'completed' | 'finance' | 'followup';

const ALL_MEDICAL_KEYS = Object.keys(MEDICAL_CONDITION_LABELS) as MedicalConditionKey[];
const ALL_SURFACES: ToothSurface[] = ['M', 'D', 'B', 'L', 'O'];
const ALL_CONDITIONS: ToothCondition[] = [
  'caries',
  'restored',
  'rct',
  'crown',
  'extract',
  'implant',
  'missing',
  'healthy',
];
const DENTAL_PAY_METHODS: PaymentMethod[] = [
  'pasteur_plus',
  'pos',
  'cash',
  'card_transfer',
  'check',
  'insurance',
  'credit',
  'refund',
];

export default function DentalModulePage() {
  const router = useRouter();
  const {
    currentUser,
    activeBranch,
    activeBranchId,
    patients,
    physicians,
    services,
    tariffs,
    visitTypes,
    visitTypeDiscounts,
    warehouseItems,
    toothStates,
    treatmentPlans,
    completedDentalServices,
    followUps,
    loanDeductions,
    getPatientCoverage,
    getPatientBalance,
    getPatientLoan,
    addPatient,
    updatePatient,
    updatePatientMedicalHistory,
    updatePatientCoverage,
    setToothSurfaceCondition,
    addTreatmentPlanItem,
    removeTreatmentPlanItem,
    promotePlanToCompleted,
    addCompletedDentalService,
    toggleDentalServiceFlag,
    markDentalServiceSentToInsurance,
    addFollowUp,
    updateFollowUpResult,
    createVisit,
    setPatientDischarge,
    pushToast,
  } = useClinic();

  // Branch-scoped dental patients
  const dentalPatients = useMemo(() => {
    const branchList = patients.filter(
      (p) => p.department === 'dental' && p.branchId === activeBranchId
    );
    return branchList.length > 0
      ? branchList
      : patients.filter((p) => p.department === 'dental');
  }, [patients, activeBranchId]);

  const dentalPhysicians = useMemo(
    () => physicians.filter((ph) => ph.department === 'dental'),
    [physicians]
  );

  const dentalServices = useMemo(
    () => services.filter((s) => s.department === 'dental'),
    [services]
  );

  const dentalWarehouseItems = useMemo(
    () =>
      warehouseItems.filter(
        (w) => w.warehouse === 'dental' && w.branchId === activeBranchId
      ),
    [warehouseItems, activeBranchId]
  );

  const [patientQuery, setPatientQuery] = useState('');
  const [selectedPatientId, setSelectedPatientId] = useState<string>(
    dentalPatients[0]?.id ?? 'p-dn-1'
  );
  const [activeTab, setActiveTab] = useState<DentalTab>('profile');

  // Quick New Dental Patient Modal
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [newFirst, setNewFirst] = useState('');
  const [newLast, setNewLast] = useState('');
  const [newNationalId, setNewNationalId] = useState('');
  const [newMobile, setNewMobile] = useState('');
  const [newFileNumber, setNewFileNumber] = useState('');
  const [newInsurer, setNewInsurer] = useState<string>('تأمین اجتماعی');

  // Odontogram & Treatment Plan Local Controls
  const [selectedQuadrant, setSelectedQuadrant] = useState<ToothQuadrant>('UR');
  const [selectedPosition, setSelectedPosition] = useState<1 | 2 | 3 | 4 | 5 | 6 | 7 | 8>(6);
  const [selectedSurface, setSelectedSurface] = useState<ToothSurface | 'ROOT'>('O');
  const [planSurfaces, setPlanSurfaces] = useState<ToothSurface[]>(['O']);
  const [planCondition, setPlanCondition] = useState<ToothCondition>('caries');
  const [planServiceId, setPlanServiceId] = useState<string>(dentalServices[1]?.id ?? 'srv-dn-2');
  const [planDentist, setPlanDentist] = useState<string>(dentalPhysicians[0]?.name ?? 'دکتر نگار شریفی');
  const [planDate, setPlanDate] = useState<string>(CURRENT_SHAMSI_DATE);
  const [planNotes, setPlanNotes] = useState<string>('');

  // Add Completed Dental Service Drawer/Form State
  const [addCompletedOpen, setAddCompletedOpen] = useState(false);
  const [cdTooth, setCdTooth] = useState('UR-6');
  const [cdServiceId, setCdServiceId] = useState(dentalServices[1]?.id ?? 'srv-dn-2');
  const [cdDentist, setCdDentist] = useState(dentalPhysicians[0]?.name ?? 'دکتر نگار شریفی');
  const [cdAssistant, setCdAssistant] = useState('سارا عباسی');
  const [cdShift, setCdShift] = useState<ShiftType>('evening');
  const [cdSessions, setCdSessions] = useState('1');
  const [cdWarehouseItemId, setCdWarehouseItemId] = useState('');
  const [cdRadiography, setCdRadiography] = useState(false);
  const [cdHasLab, setCdHasLab] = useState(false);
  const [cdLabNote, setCdLabNote] = useState('');
  const [cdBookletPage, setCdBookletPage] = useState('۱۴');
  const [cdNotes, setCdNotes] = useState('');

  // Finance & Pasteur Plus Checkout State
  const [checkoutServiceIds, setCheckoutServiceIds] = useState<
    Array<{ id: string; serviceId: string; qty: number }>
  >([{ id: 'dl-init-1', serviceId: 'srv-dn-2', qty: 1 }]);
  const [checkoutVisitTypeId, setCheckoutVisitTypeId] = useState('vt-normal');
  const [checkoutInsurer, setCheckoutInsurer] = useState('آزاد');
  const [selectedSupSlotIdx, setSelectedSupSlotIdx] = useState<-1 | 0 | 1>(0);
  const [dentistDiscountPct, setDentistDiscountPct] = useState<number>(50);
  const [checkoutPayments, setCheckoutPayments] = useState<
    Array<{
      id: string;
      method: PaymentMethod;
      amount: number;
      refCode?: string;
      checkNumber?: string;
      checkDueOn?: string;
      reason?: string;
    }>
  >([]);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('pasteur_plus');
  const [payAmountInput, setPayAmountInput] = useState('');
  const [payRef, setPayRef] = useState('');
  const [payCheckNum, setPayCheckNum] = useState('');
  const [payCheckDue, setPayCheckDue] = useState('');
  const [payReason, setPayReason] = useState('');
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  // Follow-up Form State
  const [fuReason, setFuReason] = useState('');
  const [fuDate, setFuDate] = useState(CURRENT_SHAMSI_DATE);
  const [fuResult, setFuResult] = useState('در انتظار تماس');
  const [fuNotes, setFuNotes] = useState('');

  // Resolve active patient safely when switching branch
  const selectedPatient = useMemo(() => {
    const found = dentalPatients.find((p) => p.id === selectedPatientId);
    return found ?? dentalPatients[0] ?? null;
  }, [dentalPatients, selectedPatientId]);

  const filteredPatients = useMemo(() => {
    const q = toEnglishDigits(patientQuery.trim().toLowerCase());
    if (!q) return dentalPatients;
    return dentalPatients.filter((p) => {
      const hay = [
        toEnglishDigits(p.fileNumber),
        p.firstName,
        p.lastName,
        toEnglishDigits(p.nationalId),
        toEnglishDigits(p.mobile),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [dentalPatients, patientQuery]);

  const coverage = selectedPatient ? getPatientCoverage(selectedPatient.id) : undefined;
  const openDebt = selectedPatient ? getPatientBalance(selectedPatient.id) : 0;
  const pasteurLoan = selectedPatient ? getPatientLoan(selectedPatient.id) : undefined;
  const loanRemaining = pasteurLoan
    ? Math.max(0, pasteurLoan.allocatedAmount - pasteurLoan.usedAmount)
    : 0;
  const coverageExpired = coverage
    ? isCoverageExpired(coverage.validUntil, CURRENT_SHAMSI_DATE)
    : false;

  const activeMedicalAlerts = useMemo(() => {
    if (!selectedPatient) return [];
    return ALL_MEDICAL_KEYS.filter((k) => selectedPatient.medicalHistory.conditions[k]);
  }, [selectedPatient]);

  const patientToothMap = useMemo(
    () => (selectedPatient ? toothStates[selectedPatient.id] ?? {} : {}),
    [toothStates, selectedPatient]
  );

  const patientPlans = useMemo(
    () =>
      selectedPatient
        ? treatmentPlans.filter((t) => t.patientId === selectedPatient.id)
        : [],
    [treatmentPlans, selectedPatient]
  );

  const plannedEstimatedTotal = useMemo(
    () =>
      patientPlans
        .filter((p) => p.status === 'planned')
        .reduce((sum, p) => sum + p.estimatedCost, 0),
    [patientPlans]
  );

  const patientCompletedRows = useMemo(
    () =>
      selectedPatient
        ? completedDentalServices.filter((c) => c.patientId === selectedPatient.id)
        : [],
    [completedDentalServices, selectedPatient]
  );

  const patientFollowUps = useMemo(
    () =>
      selectedPatient ? followUps.filter((f) => f.patientId === selectedPatient.id) : [],
    [followUps, selectedPatient]
  );

  const patientLoanHistory = useMemo(
    () =>
      selectedPatient
        ? loanDeductions.filter((l) => l.patientId === selectedPatient.id)
        : [],
    [loanDeductions, selectedPatient]
  );

  // Checkout Calculations
  const calculatedLines = recalculateAllLines(
    checkoutServiceIds,
    checkoutInsurer,
    coverage,
    checkoutVisitTypeId,
    tariffs,
    visitTypes,
    visitTypeDiscounts
  );

  const activeSupSlot =
    selectedPatient && (selectedSupSlotIdx === 0 || selectedSupSlotIdx === 1)
      ? selectedPatient.supplementaryInsurances[selectedSupSlotIdx]
      : undefined;
  const rawPatientBeforeSup = calculatedLines.reduce((sum, l) => sum + l.patientShare, 0);
  const supCalc = calculateSupplementaryShare(rawPatientBeforeSup, activeSupSlot);
  const supShareNum = supCalc.coveredBySupplementary;
  const totalOrgShare =
    calculatedLines.reduce((sum, l) => sum + l.orgShare, 0) + supShareNum;
  const totalDiscount = calculatedLines.reduce((sum, l) => sum + l.discountAmount, 0);
  const clampedDentistDiscountPct = Math.max(0, Math.min(100, dentistDiscountPct));
  const clinicDiscountPct = 100 - clampedDentistDiscountPct;
  const dentistDiscountAmount = Math.round((totalDiscount * clampedDentistDiscountPct) / 100);
  const clinicDiscountAmount = Math.max(0, totalDiscount - dentistDiscountAmount);
  const totalPatientPayable = Math.max(0, rawPatientBeforeSup - supShareNum);
  const totalEnteredPayments = checkoutPayments.reduce(
    (sum, p) => (p.method === 'refund' ? sum - p.amount : sum + p.amount),
    0
  );
  const remainingToSettle = Math.max(0, totalPatientPayable - totalEnteredPayments);

  const canMarkInsurance =
    currentUser?.role === 'insurance_officer' || isManagerRole(currentUser?.role);
  const selectedCdWarehouseItem = dentalWarehouseItems.find((w) => w.id === cdWarehouseItemId);
  const paRadiographFee = resolveTariffAmount('srv-dn-pa', 'آزاد', tariffs) || 180_000;

  const selectedToothCode = `${selectedQuadrant}-${selectedPosition}`;

  const handleSelectTooth = (
    quadrant: ToothQuadrant,
    position: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8,
    surface: ToothSurface | 'ROOT'
  ) => {
    setSelectedQuadrant(quadrant);
    setSelectedPosition(position);
    setSelectedSurface(surface);
    if (surface !== 'ROOT') {
      setPlanSurfaces([surface]);
    }
  };

  const handleApplySurfaceCondition = (cond: ToothCondition) => {
    if (!selectedPatient) return;
    setPlanCondition(cond);
    setToothSurfaceCondition(
      selectedPatient.id,
      selectedQuadrant,
      selectedPosition,
      selectedSurface,
      cond
    );
  };

  const handleAddTreatmentPlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatient) return;
    const srv = dentalServices.find((s) => s.id === planServiceId);
    if (!srv) return;
    const estCost = resolveTariffAmount(
      srv.id,
      coverage && !coverageExpired ? coverage.insurerName : 'آزاد',
      tariffs
    );
    addTreatmentPlanItem({
      patientId: selectedPatient.id,
      toothCode: selectedToothCode,
      quadrant: selectedQuadrant,
      position: selectedPosition,
      surfaces: planSurfaces.length > 0 ? planSurfaces : ['O'],
      serviceId: srv.id,
      serviceTitle: srv.title,
      condition: planCondition,
      estimatedCost: estCost,
      dentistName: planDentist,
      date: planDate,
      notes: planNotes,
    });
    setPlanNotes('');
  };

  const handleAddCompletedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatient) return;
    const srv = dentalServices.find((s) => s.id === cdServiceId);
    if (!srv) return;
    const tariffAmt = resolveTariffAmount(
      srv.id,
      coverage && !coverageExpired ? coverage.insurerName : 'آزاد',
      tariffs
    );
    addCompletedDentalService(
      {
        patientId: selectedPatient.id,
        date: CURRENT_SHAMSI_DATE,
        shift: cdShift,
        systemLogged: true,
        dentistName: cdDentist,
        assistantName: cdAssistant,
        toothCode: cdTooth,
        serviceId: srv.id,
        serviceDescription: srv.title,
        sessionsCount: Math.max(1, parseInt(toEnglishDigits(cdSessions), 10) || 1),
        tariffAmount: tariffAmt,
        dentistFee: Math.round(tariffAmt * 0.45),
        consumablesCost: 0,
        radiography: cdRadiography,
        hasLaboratory: cdHasLab,
        laboratoryNote: cdLabNote,
        insurerName: coverage?.insurerName || 'آزاد',
        insuranceNumber: coverage?.policyNumber || '—',
        insuranceExpiry: coverage?.validUntil || '—',
        bookletPage: cdBookletPage || '—',
        prescriptionDate: CURRENT_SHAMSI_DATE,
        insuranceRegistered: Boolean(coverage && coverage.insurerName !== 'آزاد'),
        receivedAmount: 0,
        debtAmount: tariffAmt,
        notes: cdNotes,
      },
      cdWarehouseItemId || undefined
    );
    setAddCompletedOpen(false);
    setCdNotes('');
    setCdLabNote('');
    setCdWarehouseItemId('');
  };

  const handleAddPaymentRow = (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutError(null);
    const amt = parseInt(toEnglishDigits(payAmountInput).replace(/[^\d]/g, ''), 10) || 0;
    if (amt <= 0) {
      setCheckoutError('مبلغ پرداختی باید بزرگتر از صفر باشد.');
      return;
    }
    if (payMethod === 'pasteur_plus') {
      const alreadyAllocated = checkoutPayments
        .filter((p) => p.method === 'pasteur_plus')
        .reduce((s, p) => s + p.amount, 0);
      if (amt + alreadyAllocated > loanRemaining) {
        setCheckoutError(
          `مبلغ انتخاب‌شده از مانده وام پاستور پلاس (${formatRials(loanRemaining)} تومان) بیشتر است.`
        );
        return;
      }
    }
    setCheckoutPayments((prev) => [
      ...prev,
      {
        id: `dp-${Date.now()}`,
        method: payMethod,
        amount: amt,
        refCode: payMethod === 'pasteur_plus' ? pasteurLoan?.contractCode : payRef,
        checkNumber: payCheckNum,
        checkDueOn: payCheckDue,
        reason: payReason,
      },
    ]);
    setPayAmountInput('');
    setPayRef('');
    setPayCheckNum('');
    setPayCheckDue('');
    setPayReason('');
  };

  const handleFinalizeDentalVisit = (dischargeType: DischargeType) => {
    if (!selectedPatient) return;
    setCheckoutError(null);
    if (activeSupSlot && activeSupSlot.insurerName !== 'ندارد' && supCalc.isCeilingExhausted) {
      setCheckoutError(
        `سقف تعهد بیمه تکمیلی «${activeSupSlot.insurerName}» برای این بیمار به پایان رسیده است. لطفاً بیمه تکمیلی دوم یا حالت «بدون بیمه تکمیلی» را انتخاب کنید.`
      );
      return;
    }
    const res = createVisit({
      branchId: activeBranchId,
      shift: cdShift,
      patientId: selectedPatient.id,
      department: 'dental',
      physicianName: planDentist,
      visitTypeId: checkoutVisitTypeId,
      insurerName: checkoutInsurer,
      supplementaryInsurer:
        activeSupSlot && activeSupSlot.insurerName !== 'ندارد'
          ? activeSupSlot.insurerName
          : undefined,
      supplementaryShare: supShareNum,
      supplementarySlotIndex:
        (selectedSupSlotIdx === 0 || selectedSupSlotIdx === 1) &&
        activeSupSlot &&
        activeSupSlot.insurerName !== 'ندارد'
          ? selectedSupSlotIdx
          : undefined,
      dentistDiscountPercent: totalDiscount > 0 ? clampedDentistDiscountPct : 0,
      clinicDiscountPercent: totalDiscount > 0 ? clinicDiscountPct : 0,
      dentistDiscountAmount,
      clinicDiscountAmount,
      dischargeType,
      shamsiDate: CURRENT_SHAMSI_DATE,
      shamsiTime: CURRENT_SHAMSI_TIME,
      lines: calculatedLines,
      payments:
        checkoutPayments.length > 0
          ? checkoutPayments
          : totalPatientPayable > 0
            ? [{ method: 'cash', amount: totalPatientPayable }]
            : [],
    });

    if (!res.ok || !res.visit) {
      setCheckoutError(res.error ?? 'خطا در صدور قبض دندانپزشکی.');
      return;
    }
    setCheckoutPayments([]);
    router.push(`/invoices/${res.visit.id}`);
  };

  const handleCreateDentalPatient = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addPatient({
      branchId: activeBranchId,
      department: 'dental',
      fileNumber:
        newFileNumber.trim() || getNextFileNumber(patients, 'dental', activeBranchId),
      firstName: newFirst,
      lastName: newLast,
      nationalId: newNationalId,
      mobile: newMobile,
      guardianName: `${newFirst} ${newLast}`,
      openedOn: CURRENT_SHAMSI_DATE,
      kardexCreatedOn: CURRENT_SHAMSI_DATE,
      birthDate: '1372/01/01',
      installmentAllowed: true,
      insurerName: newInsurer,
      insuranceType: newInsurer === 'آزاد' ? 'آزاد' : 'عادی',
      policyNumber: '',
      franchisePercent: newInsurer === 'آزاد' ? 100 : 70,
      ceilingAmount: newInsurer === 'آزاد' ? 0 : 25000000,
      validFrom: CURRENT_SHAMSI_DATE,
      validUntil: '1405/12/29',
    });
    if (res.ok && res.patient) {
      setSelectedPatientId(res.patient.id);
      setNewModalOpen(false);
      setNewFirst('');
      setNewLast('');
      setNewNationalId('');
      setNewMobile('');
      setNewFileNumber('');
    }
  };

  if (!selectedPatient) {
    return (
      <AppShell title="بخش دندانپزشکی">
        <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-600">
          پرونده دندانپزشکی یافت نشد.
        </div>
      </AppShell>
    );
  }

  const age = calculateAgeFromShamsi(selectedPatient.birthDate);

  return (
    <AppShell
      title={`بخش دندانپزشکی و کاردکس دیجیتال — ${activeBranch.name}`}
      subtitle="جایگزین یکپارچه نرم‌افزار لبخند شامل پرونده کامل، سوابق پزشکی، چارت دندان ۵سطحی، درمان‌های انجام‌شده، وام پاستور پلاس و فالوآپ"
      action={
        <div className="flex items-center gap-2">
          <Link
            href="/dental/lab"
            prefetch
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold whitespace-nowrap"
          >
            <FlaskConical className="w-4 h-4" />
            <span>پیگیری لابراتوار ۳مرحله‌ای</span>
          </Link>
          <button
            type="button"
            onClick={() => {
              setNewFileNumber(getNextFileNumber(patients, 'dental', activeBranchId));
              setNewModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium cursor-pointer whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4" />
            <span>پرونده دندانپزشکی جدید</span>
          </button>
        </div>
      }
    >
      {currentUser?.role === 'insurance_officer' && (
        <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-200 flex flex-wrap items-center justify-between gap-3 text-xs text-sky-950">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-sky-700 shrink-0" />
            <span>
              <strong>میز کار مسئول بیمه:</strong> در تب «۳. درمان‌های انجام‌شده (کاردکس)» می‌توانید ردیف‌های تاییدشده را به‌عنوان <strong>«ارسال به بیمه»</strong> علامت‌گذاری کنید (رنگ آبی آسمانی).
            </span>
          </div>
          {activeTab !== 'completed' && (
            <button
              type="button"
              onClick={() => setActiveTab('completed')}
              className="px-3 py-1.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white font-bold cursor-pointer"
            >
              رفتن به جدول کاردکس بیمه
            </button>
          )}
        </div>
      )}

      {/* Top Patient Picker Bar (Search by Labkhand File #, National ID, or Mobile) */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={patientQuery}
            onChange={(e) => setPatientQuery(e.target.value)}
            placeholder="جستجو با شماره پرونده لبخند، کد ملی، موبایل یا نام بیمار..."
            className="w-full ps-9 pe-3 py-2 text-xs border border-slate-200 rounded-lg bg-slate-50/70 focus:bg-white focus:outline-none focus:border-indigo-600"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0">
          {filteredPatients.map((p) => {
            const isSel = p.id === selectedPatient.id;
            const hasHighRisk = HIGH_RISK_CONDITIONS.some(
              (k) => p.medicalHistory.conditions[k]
            );
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPatientId(p.id)}
                className={`px-3 py-1.5 rounded-lg border text-xs transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer ${
                  isSel
                    ? 'bg-indigo-600 border-indigo-600 text-white font-medium shadow-xs'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-indigo-300'
                }`}
              >
                <span className="tabular-nums opacity-80">
                  #{toPersianDigits(p.fileNumber)}
                </span>
                <span>
                  {p.firstName} {p.lastName}
                </span>
                {hasHighRisk && (
                  <AlertTriangle
                    className={`w-3.5 h-3.5 ${isSel ? 'text-amber-200' : 'text-rose-600'}`}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Persistent Patient Status Summary Bar (Confirmed in Phase 1!) */}
      <section className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs">
        <div className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <HeartPulse className="w-5 h-5" />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  {selectedPatient.firstName} {selectedPatient.lastName}
                </h2>
                <span className="text-xs text-slate-500 tabular-nums">
                  پرونده لبخند: <strong className="text-slate-800">{toPersianDigits(selectedPatient.fileNumber)}</strong>
                </span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span className="text-xs text-slate-500 tabular-nums">
                  کد ملی: {toPersianDigits(selectedPatient.nationalId || '—')}
                </span>
                {age !== null && (
                  <>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {toPersianDigits(age)} سال
                    </span>
                  </>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span>شعبه: {activeBranch.name}</span>
                <span aria-hidden="true">·</span>
                <span>
                  بیمه پایه:{' '}
                  <strong className={coverageExpired ? 'text-rose-600' : 'text-teal-700'}>
                    {coverage?.insurerName ?? 'آزاد'}
                    {coverageExpired ? ' (منقضی)' : ''}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  وضعیت ترخیص:{' '}
                  <strong className="text-indigo-700">
                    {DISCHARGE_LABELS[selectedPatient.dischargeType]}
                  </strong>
                </span>
              </div>
            </div>
          </div>

          {/* Persistent Clinical & Financial KPIs */}
          <div className="grid grid-cols-3 gap-3 text-xs shrink-0">
            <div className="px-3 py-2 rounded-xl bg-emerald-50/70 border border-emerald-200/80">
              <div className="text-[11px] text-emerald-700">وام پاستور پلاس</div>
              <div className="font-bold text-emerald-900 tabular-nums mt-0.5">
                {formatRials(loanRemaining)} <span className="text-[10px] font-normal">تومان</span>
              </div>
            </div>
            <div className="px-3 py-2 rounded-xl bg-amber-50/70 border border-amber-200/80">
              <div className="text-[11px] text-amber-800">بدهی / نسیه باز</div>
              <div className="font-bold text-amber-900 tabular-nums mt-0.5">
                {formatRials(openDebt)} <span className="text-[10px] font-normal">تومان</span>
              </div>
            </div>
            <div className="px-3 py-2 rounded-xl bg-indigo-50/70 border border-indigo-200/80">
              <div className="text-[11px] text-indigo-700">تخمین طرح درمان</div>
              <div className="font-bold text-indigo-900 tabular-nums mt-0.5">
                {formatRials(plannedEstimatedTotal)}{' '}
                <span className="text-[10px] font-normal">تومان</span>
              </div>
            </div>
          </div>
        </div>

        {/* High-Contrast Rose Medical Alert Banner whenever patient has medical history flags */}
        {activeMedicalAlerts.length > 0 && (
          <div className="px-4 py-2.5 bg-rose-50 border-t border-rose-200 flex flex-wrap items-center gap-2 text-xs text-rose-800">
            <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="font-bold">هشدار سوابق پزشکی بیمار:</span>
            <span className="font-medium">
              {activeMedicalAlerts.map((k) => MEDICAL_CONDITION_LABELS[k]).join(' · ')}
            </span>
            {selectedPatient.medicalHistory.medications && (
              <span className="text-rose-700 ms-auto">
                داروها: {selectedPatient.medicalHistory.medications}
              </span>
            )}
          </div>
        )}
      </section>

      {/* 5 Structured Sub-Tabs */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <SegmentedTabs<DentalTab>
          id="dental-kardex-tabs"
          value={activeTab}
          onChange={setActiveTab}
          options={[
            { value: 'profile', label: '۱. پذیرش، سوابق پزشکی و بیمه' },
            { value: 'odontogram', label: '۲. چارت دندان و طرح درمان' },
            { value: 'completed', label: '۳. درمان‌های انجام‌شده (کاردکس)' },
            { value: 'finance', label: '۴. مالی، پاستور پلاس و ترخیص' },
            { value: 'followup', label: '۵. فالوآپ (پیگیری)' },
          ]}
        />
      </div>

      {/* TAB 1: Admission, Medical History (12 Checkboxes), Supplementary Insurances & Settlement Dates */}
      {activeTab === 'profile' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Basic & Identification Card (08.jpg / 09.jpg) */}
            <div className="lg:col-span-7 bg-white border border-slate-200/90 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-900">
                  مشخصات پایه و جلد کاردکس دندانپزشکی
                </h3>
                <span className="text-xs text-teal-700 font-medium">
                  شعبه: {activeBranch.name}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block text-slate-500 mb-1">شماره پرونده (لبخند)</label>
                  <input
                    type="text"
                    value={selectedPatient.fileNumber}
                    onChange={(e) =>
                      updatePatient(selectedPatient.id, { fileNumber: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:border-indigo-600"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 mb-1">تاریخ ایجاد کاردکس</label>
                  <input
                    type="text"
                    value={selectedPatient.kardexCreatedOn}
                    onChange={(e) =>
                      updatePatient(selectedPatient.id, { kardexCreatedOn: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:border-indigo-600"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 mb-1">طریقه آشنایی</label>
                  <select
                    value={selectedPatient.referralSource ?? 'آشنایان'}
                    onChange={(e) =>
                      updatePatient(selectedPatient.id, {
                        referralSource: e.target.value as ReferralSource,
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    {REFERRAL_SOURCES.map((src) => (
                      <option key={src} value={src}>
                        {src}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-500 mb-1">نام</label>
                  <input
                    type="text"
                    value={selectedPatient.firstName}
                    onChange={(e) =>
                      updatePatient(selectedPatient.id, { firstName: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-600"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 mb-1">نام خانوادگی</label>
                  <input
                    type="text"
                    value={selectedPatient.lastName}
                    onChange={(e) =>
                      updatePatient(selectedPatient.id, { lastName: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-600"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 mb-1">کد ملی</label>
                  <input
                    type="text"
                    value={selectedPatient.nationalId}
                    onChange={(e) =>
                      updatePatient(selectedPatient.id, {
                        nationalId: toEnglishDigits(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:border-indigo-600"
                  />
                </div>

                <div>
                  <label className="block text-slate-500 mb-1">تاریخ تولد (سن)</label>
                  <input
                    type="text"
                    value={selectedPatient.birthDate}
                    onChange={(e) =>
                      updatePatient(selectedPatient.id, { birthDate: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:border-indigo-600"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 mb-1">شغل</label>
                  <input
                    type="text"
                    value={selectedPatient.occupation ?? ''}
                    onChange={(e) =>
                      updatePatient(selectedPatient.id, { occupation: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-600"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 mb-1">شماره موبایل</label>
                  <input
                    type="text"
                    value={selectedPatient.mobile}
                    onChange={(e) =>
                      updatePatient(selectedPatient.id, { mobile: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:border-indigo-600"
                  />
                </div>

                <div>
                  <label className="block text-slate-500 mb-1">شماره منزل</label>
                  <input
                    type="text"
                    value={selectedPatient.homePhone ?? ''}
                    onChange={(e) =>
                      updatePatient(selectedPatient.id, { homePhone: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:border-indigo-600"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-slate-500 mb-1">آدرس منزل</label>
                  <input
                    type="text"
                    value={selectedPatient.address ?? ''}
                    onChange={(e) =>
                      updatePatient(selectedPatient.id, { address: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-600"
                  />
                </div>
              </div>

              {/* Family Dependent & New Kardex Reason */}
              <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="space-y-2 p-3 rounded-xl bg-slate-50 border border-slate-200/70">
                  <label className="inline-flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedPatient.isFamilyMember}
                      onChange={(e) =>
                        updatePatient(selectedPatient.id, {
                          isFamilyMember: e.target.checked,
                        })
                      }
                      className="accent-indigo-600 w-4 h-4"
                    />
                    <span>عضو خانواده (وابسته پرونده سرپرست)</span>
                  </label>
                  {selectedPatient.isFamilyMember && (
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <input
                        type="text"
                        value={selectedPatient.guardianName}
                        onChange={(e) =>
                          updatePatient(selectedPatient.id, {
                            guardianName: e.target.value,
                          })
                        }
                        placeholder="نام سرپرست"
                        className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
                      />
                      <select
                        value={selectedPatient.relation ?? ''}
                        onChange={(e) =>
                          updatePatient(selectedPatient.id, {
                            relation: (e.target.value || undefined) as PatientRelation | undefined,
                          })
                        }
                        className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
                      >
                        <option value="">نسبت...</option>
                        {(['همسر', 'فرزند', 'خواهر', 'برادر', 'پدر', 'مادر'] as PatientRelation[]).map(
                          (rel) => (
                            <option key={rel} value={rel}>
                              {rel}
                            </option>
                          )
                        )}
                      </select>
                    </div>
                  )}
                </div>

                <div className="space-y-2 p-3 rounded-xl bg-slate-50 border border-slate-200/70">
                  <label className="inline-flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedPatient.isNewKardex}
                      onChange={(e) =>
                        updatePatient(selectedPatient.id, {
                          isNewKardex: e.target.checked,
                          newKardexReason: e.target.checked
                            ? selectedPatient.newKardexReason ?? 'insurance_change'
                            : undefined,
                        })
                      }
                      className="accent-indigo-600 w-4 h-4"
                    />
                    <span>کاردکس جدید صادر شده است</span>
                  </label>
                  {selectedPatient.isNewKardex && (
                    <div className="flex items-center gap-4 pt-1">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name="newKardexReason"
                          checked={selectedPatient.newKardexReason === 'insurance_change'}
                          onChange={() =>
                            updatePatient(selectedPatient.id, {
                              newKardexReason: 'insurance_change',
                            })
                          }
                          className="accent-indigo-600"
                        />
                        <span>به علت تغییر بیمه</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name="newKardexReason"
                          checked={selectedPatient.newKardexReason === 'medical'}
                          onChange={() =>
                            updatePatient(selectedPatient.id, {
                              newKardexReason: 'medical',
                            })
                          }
                          className="accent-indigo-600"
                        />
                        <span>به علت پزشکی</span>
                      </label>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Medical History Card (12 Exact Checkboxes + Medications + Digital Confirmation) */}
            <div className="lg:col-span-5 bg-white border border-slate-200/90 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-900">
                  سوابق پزشکی مراجع (Medical History)
                </h3>
                <span className="text-xs text-rose-600 font-medium">
                  {activeMedicalAlerts.length > 0
                    ? `${toPersianDigits(activeMedicalAlerts.length)} مورد فعال`
                    : 'بدون مورد پرخطر'}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                {ALL_MEDICAL_KEYS.map((key) => {
                  const checked = selectedPatient.medicalHistory.conditions[key];
                  return (
                    <label
                      key={key}
                      className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border cursor-pointer transition-colors ${
                        checked
                          ? 'bg-rose-50 border-rose-300 text-rose-900 font-bold'
                          : 'bg-slate-50/60 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          updatePatientMedicalHistory(selectedPatient.id, {
                            conditions: {
                              ...selectedPatient.medicalHistory.conditions,
                              [key]: e.target.checked,
                            },
                          })
                        }
                        className="accent-rose-600 w-3.5 h-3.5 shrink-0"
                      />
                      <span className="truncate">{MEDICAL_CONDITION_LABELS[key]}</span>
                    </label>
                  );
                })}
              </div>

              <div className="text-xs">
                <label className="block text-slate-600 font-medium mb-1">
                  داروهای مصرفی و حساسیت‌های دارویی
                </label>
                <textarea
                  rows={2}
                  value={selectedPatient.medicalHistory.medications}
                  onChange={(e) =>
                    updatePatientMedicalHistory(selectedPatient.id, {
                      medications: e.target.value,
                    })
                  }
                  placeholder="نام داروها، دوز مصرفی و حساسیت‌های بیمار را یادداشت کنید..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-600"
                />
              </div>

              {/* Patient Digital Confirmation & Signature with National ID */}
              <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/80 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">
                    تاییدیه و امضای دیجیتال بیمار با کد ملی
                  </span>
                  {selectedPatient.medicalHistory.patientConfirmed ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>تاییدشده</span>
                    </span>
                  ) : (
                    <span className="text-amber-700 font-medium">در انتظار تایید</span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 leading-5">
                  بدین‌وسیله صحت اطلاعات سوابق پزشکی و داروهای مصرفی فوق را تأیید و مسئولیت عدم اعلام موارد پزشکی را می‌پذیرم.
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={
                      selectedPatient.medicalHistory.confirmedNationalId ||
                      selectedPatient.nationalId
                    }
                    onChange={(e) =>
                      updatePatientMedicalHistory(selectedPatient.id, {
                        confirmedNationalId: toEnglishDigits(e.target.value),
                      })
                    }
                    placeholder="کد ملی بیمار"
                    className="flex-1 px-3 py-1.5 border border-slate-200 rounded-lg bg-white tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      updatePatientMedicalHistory(selectedPatient.id, {
                        patientConfirmed: true,
                        confirmedNationalId:
                          selectedPatient.medicalHistory.confirmedNationalId ||
                          selectedPatient.nationalId,
                        confirmedAt: CURRENT_SHAMSI_DATE,
                      });
                      pushToast({
                        type: 'success',
                        title: 'امضای دیجیتال و تاییدیه سوابق پزشکی بیمار ثبت شد.',
                      });
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white font-medium cursor-pointer whitespace-nowrap"
                  >
                    ثبت تاییدیه دیجیتال
                  </button>
                </div>
                {selectedPatient.medicalHistory.confirmedAt && (
                  <div className="text-[11px] text-emerald-700 tabular-nums">
                    تاریخ ثبت امضای دیجیتال: {toPersianDigits(selectedPatient.medicalHistory.confirmedAt)} · کد ملی:{' '}
                    {toPersianDigits(selectedPatient.medicalHistory.confirmedNationalId)}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Financial, Up to 2 Supplementary Insurances & Settlement Schedule (09.jpg) */}
          <div className="bg-white border border-slate-200/90 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">
                اطلاعات بیمه‌های تکمیلی (تا ۲ بیمه)، مدل پرداخت و تاریخ‌های تسویه پرونده
              </h3>
              <button
                type="button"
                onClick={() =>
                  pushToast({ type: 'success', title: 'تغییرات پرونده و بیمه ذخیره شد.' })
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>ذخیره تغییرات کاردکس</span>
              </button>
            </div>

            <InsuranceRulesAlert
              insurerNames={[
                coverage?.insurerName,
                selectedPatient.supplementaryInsurances[0]?.insurerName,
                selectedPatient.supplementaryInsurances[1]?.insurerName,
              ]}
            />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
              {/* Up to 2 Supplementary Insurances */}
              <div className="lg:col-span-6 space-y-3">
                <div className="font-bold text-slate-700">
                  بیمه‌های تکمیلی پرونده (۱ و ۲) با فرانشیز و سقف اختصاصی فرد
                </div>
                {[0, 1].map((slotIdx) => {
                  const slot = selectedPatient.supplementaryInsurances[slotIdx];
                  const consumed = slot.consumedAmount ?? 0;
                  const remaining =
                    slot.ceilingAmount > 0 ? Math.max(0, slot.ceilingAmount - consumed) : 0;
                  const exhausted =
                    slot.insurerName !== 'ندارد' &&
                    slot.ceilingAmount > 0 &&
                    consumed >= slot.ceilingAmount;
                  return (
                    <div
                      key={slotIdx}
                      className={`p-3 rounded-xl border space-y-2.5 ${
                        exhausted
                          ? 'bg-rose-50/70 border-rose-300'
                          : 'bg-slate-50 border-slate-200/70'
                      }`}
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                        <div>
                          <label className="block text-[11px] text-slate-500 mb-1">
                            بیمه تکمیلی {toPersianDigits(slotIdx + 1)}
                          </label>
                          <select
                            value={slot.insurerName}
                            onChange={(e) => {
                              const next: typeof selectedPatient.supplementaryInsurances = [
                                { ...selectedPatient.supplementaryInsurances[0] },
                                { ...selectedPatient.supplementaryInsurances[1] },
                              ];
                              next[slotIdx].insurerName = e.target.value;
                              updatePatient(selectedPatient.id, {
                                supplementaryInsurances: next,
                              });
                            }}
                            className="w-full px-2 py-1.5 border border-slate-200 rounded-lg bg-white"
                          >
                            {SUPPLEMENTARY_INSURERS.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-500 mb-1">
                            فرانشیز بیمار (٪)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={slot.franchisePercent ?? 20}
                            onChange={(e) => {
                              const pct = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                              const next: typeof selectedPatient.supplementaryInsurances = [
                                { ...selectedPatient.supplementaryInsurances[0] },
                                { ...selectedPatient.supplementaryInsurances[1] },
                              ];
                              next[slotIdx].franchisePercent = pct;
                              updatePatient(selectedPatient.id, {
                                supplementaryInsurances: next,
                              });
                            }}
                            className="w-full px-2 py-1.5 border border-slate-200 rounded-lg bg-white tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-500 mb-1">
                            سقف تعهد (تومان)
                          </label>
                          <input
                            type="text"
                            value={slot.ceilingAmount || ''}
                            onChange={(e) => {
                              const val =
                                parseInt(toEnglishDigits(e.target.value).replace(/[^\d]/g, ''), 10) ||
                                0;
                              const next: typeof selectedPatient.supplementaryInsurances = [
                                { ...selectedPatient.supplementaryInsurances[0] },
                                { ...selectedPatient.supplementaryInsurances[1] },
                              ];
                              next[slotIdx].ceilingAmount = val;
                              updatePatient(selectedPatient.id, {
                                supplementaryInsurances: next,
                              });
                            }}
                            placeholder="0"
                            className="w-full px-2 py-1.5 border border-slate-200 rounded-lg bg-white tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-500 mb-1">
                            تاریخ اعتبار
                          </label>
                          <input
                            type="text"
                            value={slot.validUntil}
                            onChange={(e) => {
                              const next: typeof selectedPatient.supplementaryInsurances = [
                                { ...selectedPatient.supplementaryInsurances[0] },
                                { ...selectedPatient.supplementaryInsurances[1] },
                              ];
                              next[slotIdx].validUntil = e.target.value;
                              updatePatient(selectedPatient.id, {
                                supplementaryInsurances: next,
                              });
                            }}
                            placeholder="1405/12/29"
                            className="w-full px-2 py-1.5 border border-slate-200 rounded-lg bg-white tabular-nums"
                          />
                        </div>
                      </div>
                      {slot.insurerName !== 'ندارد' && slot.ceilingAmount > 0 && (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] pt-1 border-t border-slate-200/70 tabular-nums">
                          <span className="text-slate-600">
                            مصرف‌شده: <strong>{formatRials(consumed)} تومان</strong> · مانده سقف:{' '}
                            <strong className={exhausted ? 'text-rose-700' : 'text-teal-700'}>
                              {formatRials(remaining)} تومان
                            </strong>
                          </span>
                          {exhausted && (
                            <span className="px-2 py-0.5 rounded-md bg-rose-600 text-white font-bold">
                              سقف تکمیل شده — غیرقابل تسویه
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Payment Model Selection */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 space-y-2.5">
                  <div className="font-bold text-slate-700">مدل پرداخت مراجع</div>
                  <div className="flex flex-wrap items-center gap-3">
                    {(
                      [
                        { id: 'cash', label: 'نقدی / کارتخوان' },
                        { id: 'pasteur_plus', label: 'وام پاستور پلاس' },
                        { id: 'corporate', label: 'قراردادهای سازمانی' },
                      ] as Array<{ id: DentalPaymentModel; label: string }>
                    ).map((m) => (
                      <label
                        key={m.id}
                        className="inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <input
                          type="radio"
                          name="dentalPaymentModel"
                          checked={selectedPatient.paymentModel === m.id}
                          onChange={() =>
                            updatePatient(selectedPatient.id, { paymentModel: m.id })
                          }
                          className="accent-indigo-600"
                        />
                        <span className="font-medium text-slate-800">{m.label}</span>
                      </label>
                    ))}
                  </div>
                  {selectedPatient.paymentModel === 'corporate' && (
                    <input
                      type="text"
                      value={selectedPatient.corporateOrgName ?? ''}
                      onChange={(e) =>
                        updatePatient(selectedPatient.id, {
                          corporateOrgName: e.target.value,
                        })
                      }
                      placeholder="نام سازمان طرف قرارداد را وارد کنید..."
                      className="w-full px-3 py-1.5 border border-slate-200 rounded-lg bg-white"
                    />
                  )}
                </div>
              </div>

              {/* Settlement Dates Table (1, 2, 3) for Patient & Insurance + Kardex Notes */}
              <div className="lg:col-span-6 space-y-3">
                <div className="font-bold text-slate-700">
                  جدول تاریخ‌های تسویه مراجع و بیمه (مراحل ۱، ۲ و ۳)
                </div>
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-xs text-start border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <th className="py-2 px-3 text-start font-medium">طرف تسویه</th>
                        <th className="py-2 px-3 text-center font-medium">تسویه ۱</th>
                        <th className="py-2 px-3 text-center font-medium">تسویه ۲</th>
                        <th className="py-2 px-3 text-center font-medium">تسویه ۳</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      <tr>
                        <td className="py-2 px-3 font-bold text-slate-800 whitespace-nowrap">
                          تاریخ تسویه مراجع
                        </td>
                        {[0, 1, 2].map((idx) => (
                          <td key={idx} className="p-2">
                            <input
                              type="text"
                              value={selectedPatient.settlementSchedule.patientDates[idx]}
                              onChange={(e) => {
                                const dates = [
                                  ...selectedPatient.settlementSchedule.patientDates,
                                ] as [string, string, string];
                                dates[idx] = e.target.value;
                                updatePatient(selectedPatient.id, {
                                  settlementSchedule: {
                                    ...selectedPatient.settlementSchedule,
                                    patientDates: dates,
                                  },
                                });
                              }}
                              placeholder="1405/09/.."
                              className="w-full px-2 py-1 border border-slate-200 rounded-md text-center tabular-nums"
                            />
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td className="py-2 px-3 font-bold text-slate-800 whitespace-nowrap">
                          تاریخ تسویه بیمه
                        </td>
                        {[0, 1, 2].map((idx) => (
                          <td key={idx} className="p-2">
                            <input
                              type="text"
                              value={selectedPatient.settlementSchedule.insuranceDates[idx]}
                              onChange={(e) => {
                                const dates = [
                                  ...selectedPatient.settlementSchedule.insuranceDates,
                                ] as [string, string, string];
                                dates[idx] = e.target.value;
                                updatePatient(selectedPatient.id, {
                                  settlementSchedule: {
                                    ...selectedPatient.settlementSchedule,
                                    insuranceDates: dates,
                                  },
                                });
                              }}
                              placeholder="1405/10/.."
                              className="w-full px-2 py-1 border border-slate-200 rounded-md text-center tabular-nums"
                            />
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div>
                  <label className="block text-slate-600 font-medium mb-1">
                    توضیحات مالی و پرونده کاردکس
                  </label>
                  <textarea
                    rows={3}
                    value={selectedPatient.kardexNotes ?? ''}
                    onChange={(e) =>
                      updatePatient(selectedPatient.id, { kardexNotes: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-600"
                    placeholder="یادداشت‌های مهم پذیرش یا دندانپزشک روی جلد پرونده..."
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Interactive Odontogram & Treatment Plan */}
      {activeTab === 'odontogram' && (
        <div className="space-y-5">
          <OdontogramChart
            toothMap={patientToothMap}
            selectedToothCode={selectedToothCode}
            selectedSurface={selectedSurface}
            onSelectTooth={handleSelectTooth}
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Selected Tooth & Treatment Plan Builder */}
            <form
              onSubmit={handleAddTreatmentPlan}
              className="lg:col-span-5 bg-white border border-slate-200/90 rounded-2xl p-5 space-y-4 text-xs"
            >
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    ثبت وضعیت و طرح درمان دندان {selectedToothCode}
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    سطح انتخاب‌شده:{' '}
                    <strong className="text-indigo-700">
                      {selectedSurface === 'ROOT'
                        ? 'ریشه دندان'
                        : TOOTH_SURFACE_LABELS[selectedSurface]}
                    </strong>
                  </p>
                </div>
              </div>

              {/* Quick Condition Marker Buttons */}
              <div className="space-y-1.5">
                <label className="block text-slate-600 font-medium">
                  نشانه‌گذاری وضعیت روی سطح/ریشه انتخاب‌شده:
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {ALL_CONDITIONS.map((cond) => (
                    <button
                      key={cond}
                      type="button"
                      onClick={() => handleApplySurfaceCondition(cond)}
                      className={`px-2 py-1.5 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                        planCondition === cond
                          ? 'bg-indigo-600 border-indigo-600 text-white'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {TOOTH_CONDITION_LABELS[cond]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Multi-Surface Selector for Treatment Plan */}
              <div className="space-y-1.5">
                <label className="block text-slate-600 font-medium">سطوح درگیر درمان:</label>
                <div className="flex flex-wrap gap-1.5">
                  {ALL_SURFACES.map((s) => {
                    const active = planSurfaces.includes(s);
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() =>
                          setPlanSurfaces((prev) =>
                            prev.includes(s)
                              ? prev.filter((x) => x !== s)
                              : [...prev, s]
                          )
                        }
                        className={`px-2.5 py-1 rounded-md border text-[11px] cursor-pointer ${
                          active
                            ? 'bg-teal-700 border-teal-700 text-white font-medium'
                            : 'bg-slate-50 border-slate-200 text-slate-700'
                        }`}
                      >
                        {TOOTH_SURFACE_LABELS[s]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-slate-600 font-medium mb-1">
                    خدمت پیشنهادی طرح درمان
                  </label>
                  <select
                    value={planServiceId}
                    onChange={(e) => setPlanServiceId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    {dentalServices.map((srv) => {
                      const price = resolveTariffAmount(
                        srv.id,
                        coverage && !coverageExpired ? coverage.insurerName : 'آزاد',
                        tariffs
                      );
                      return (
                        <option key={srv.id} value={srv.id}>
                          {srv.title} — {formatRials(price)} تومان
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-600 font-medium mb-1">
                    دندانپزشک معالج
                  </label>
                  <select
                    value={planDentist}
                    onChange={(e) => setPlanDentist(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    {dentalPhysicians.map((d) => (
                      <option key={d.id} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-600 font-medium mb-1">تاریخ طرح درمان</label>
                  <input
                    type="text"
                    value={planDate}
                    onChange={(e) => setPlanDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-slate-600 font-medium mb-1">توضیحات</label>
                  <input
                    type="text"
                    value={planNotes}
                    onChange={(e) => setPlanNotes(e.target.value)}
                    placeholder="مثلاً: رنگ کامپوزیت A2، ارسال به لابراتوار..."
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>افزودن به طرح درمان بیمار</span>
              </button>
            </form>

            {/* Treatment Plan List with Live Estimated Cost */}
            <div className="lg:col-span-7 bg-white border border-slate-200/90 rounded-2xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    فهرست طرح درمان (Treatment Plan)
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    محاسبه خودکار هزینه تخمینی و انتقال مستقیم به جدول درمان‌های انجام‌شده
                  </p>
                </div>
                <div className="px-3.5 py-2 rounded-xl bg-indigo-50 border border-indigo-200 text-xs">
                  <span className="text-indigo-700">هزینه تخمینی کل: </span>
                  <strong className="text-indigo-950 tabular-nums text-sm">
                    {formatRials(plannedEstimatedTotal)} تومان
                  </strong>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-start border-collapse">
                  <thead>
                    <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500">
                      <th className="py-2.5 px-3 text-start font-medium">دندان / سطح</th>
                      <th className="py-2.5 px-3 text-start font-medium">شرح درمان و توضیحات</th>
                      <th className="py-2.5 px-3 text-start font-medium">دندانپزشک / تاریخ</th>
                      <th className="py-2.5 px-3 text-end font-medium">هزینه تخمینی (تومان)</th>
                      <th className="py-2.5 px-3 text-end font-medium">عملیات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {patientPlans.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-slate-500">
                          هنوز طرح درمانی برای این بیمار ثبت نشده است. روی یک دندان کلیک کنید.
                        </td>
                      </tr>
                    ) : (
                      patientPlans.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="font-bold text-indigo-700 tabular-nums">
                              {item.toothCode}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              سطوح: {item.surfaces.join('، ')}
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-bold text-slate-900">{item.serviceTitle}</div>
                            {item.notes && (
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                {item.notes}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="text-slate-800">{item.dentistName}</div>
                            <div className="text-[11px] text-slate-500 tabular-nums">
                              {toPersianDigits(item.date)}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-end tabular-nums font-bold text-slate-900 whitespace-nowrap">
                            {formatRials(item.estimatedCost)}
                          </td>
                          <td className="py-3 px-3 text-end whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {item.status === 'planned' ? (
                                <button
                                  type="button"
                                  onClick={() => promotePlanToCompleted(item.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-medium cursor-pointer"
                                >
                                  <ClipboardCheck className="w-3.5 h-3.5" />
                                  <span>انجام شد</span>
                                </button>
                              ) : (
                                <span className="text-[11px] font-bold text-emerald-700">
                                  ثبت در کاردکس
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => removeTreatmentPlanItem(item.id)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                                aria-label="حذف از طرح درمان"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Completed Treatments Digital Kardex Table (Full Columns from 07.jpg & 08.jpg) */}
      {activeTab === 'completed' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  جدول جامع کاردکس درمان‌های انجام‌شده
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  انتخاب مستقیم دندان روی شماتیک، محاسبه خودکار مواد مصرفی و گرافی پری‌اپیکال، وضعیت ۳مرحله‌ای لابراتوار و علامت‌گذاری ارسال به بیمه (ردیف‌های آبی آسمانی)
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href="/dental/lab"
                  prefetch
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold whitespace-nowrap"
                >
                  <FlaskConical className="w-3.5 h-3.5" />
                  <span>صفحه لابراتوار</span>
                </Link>
                <button
                  type="button"
                  onClick={() => setAddCompletedOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>ثبت درمان انجام‌شده جدید</span>
                </button>
              </div>
            </div>

            {addCompletedOpen && (
              <form
                onSubmit={handleAddCompletedSubmit}
                className="p-4 sm:p-5 bg-indigo-50/35 border-b border-indigo-100 space-y-4 text-xs"
              >
                {/* Interactive Odontogram inside Completed Service Form */}
                <div className="bg-white border border-indigo-200/80 rounded-2xl p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-slate-800">
                      انتخاب مستقیم شماره دندان از روی شماتیک (چارت دندان)
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-bold tabular-nums">
                      دندان انتخاب‌شده: {cdTooth}
                    </span>
                  </div>
                  <OdontogramChart
                    toothMap={patientToothMap}
                    selectedToothCode={cdTooth}
                    selectedSurface={selectedSurface}
                    onSelectTooth={(q, p, s) => {
                      setCdTooth(`${q}-${p}`);
                      setSelectedQuadrant(q);
                      setSelectedPosition(p);
                      setSelectedSurface(s);
                    }}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-slate-600 mb-1">شرح خدمت</label>
                    <select
                      value={cdServiceId}
                      onChange={(e) => setCdServiceId(e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-200 rounded-lg bg-white"
                    >
                      {dentalServices.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">دندانپزشک</label>
                    <select
                      value={cdDentist}
                      onChange={(e) => setCdDentist(e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-200 rounded-lg bg-white"
                    >
                      {dentalPhysicians.map((d) => (
                        <option key={d.id} value={d.name}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">دستیار</label>
                    <input
                      type="text"
                      value={cdAssistant}
                      onChange={(e) => setCdAssistant(e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-200 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">شیفت کاری</label>
                    <select
                      value={cdShift}
                      onChange={(e) => setCdShift(e.target.value as ShiftType)}
                      className="w-full px-3 py-1.5 border border-slate-200 rounded-lg bg-white"
                    >
                      {(['morning', 'evening', 'night'] as ShiftType[]).map((sh) => (
                        <option key={sh} value={sh}>
                          {SHIFT_LABELS[sh]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">تعداد جلسه</label>
                    <input
                      type="number"
                      min={1}
                      value={cdSessions}
                      onChange={(e) => setCdSessions(e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-200 rounded-lg bg-white tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">
                      ماده مصرفی (کسر و قیمت خودکار از انبار دندانپزشکی)
                    </label>
                    <select
                      value={cdWarehouseItemId}
                      onChange={(e) => setCdWarehouseItemId(e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-200 rounded-lg bg-white"
                    >
                      <option value="">بدون کسر مستقیم کالا</option>
                      {dentalWarehouseItems.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name} — قیمت خرید {formatRials(w.purchasePrice)} تومان (موجودی: {toPersianDigits(w.stock)})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">شماره صفحه دفترچه</label>
                    <input
                      type="text"
                      value={cdBookletPage}
                      onChange={(e) => setCdBookletPage(e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-200 rounded-lg bg-white"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-4 pt-5">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium text-teal-900">
                      <input
                        type="checkbox"
                        checked={cdRadiography}
                        onChange={(e) => setCdRadiography(e.target.checked)}
                        className="accent-teal-700 w-4 h-4"
                      />
                      <span>گرافی داشت (+گرافی پری‌اپیکال)</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer font-bold text-amber-800">
                      <input
                        type="checkbox"
                        checked={cdHasLab}
                        onChange={(e) => setCdHasLab(e.target.checked)}
                        className="accent-amber-600 w-4 h-4"
                      />
                      <span>لابراتوار داشت؟</span>
                    </label>
                  </div>
                </div>

                {/* Live Auto-Calculation Notice */}
                <div className="p-3 rounded-xl bg-white border border-teal-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-teal-900">
                  <span>
                    مبلغ مواد مصرفی و هزینه گرافی به‌صورت خودکار محاسبه و روی فاکتور اعمال می‌شود (ثبت دریافتی صرفاً از صندوق تب ۴ انجام می‌گیرد).
                  </span>
                  <div className="flex items-center gap-3 font-bold tabular-nums">
                    {selectedCdWarehouseItem && (
                      <span>
                        مواد مصرفی: +{formatRials(selectedCdWarehouseItem.purchasePrice)} تومان
                      </span>
                    )}
                    {cdRadiography && (
                      <span>گرافی پری‌اپیکال: +{formatRials(paRadiographFee)} تومان</span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-600 mb-1">
                      توضیحات / جزئیات لابراتوار
                    </label>
                    <input
                      type="text"
                      value={cdHasLab ? cdLabNote : cdNotes}
                      onChange={(e) =>
                        cdHasLab ? setCdLabNote(e.target.value) : setCdNotes(e.target.value)
                      }
                      placeholder={
                        cdHasLab ? 'نام لابراتوار، رنگ و توضیحات قالب‌گیری...' : 'توضیحات درمان...'
                      }
                      className="w-full px-3 py-1.5 border border-slate-200 rounded-lg bg-white"
                    />
                  </div>
                  <div className="flex items-end justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setAddCompletedOpen(false)}
                      className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-600 cursor-pointer"
                    >
                      انصراف
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white font-bold cursor-pointer"
                    >
                      ثبت در کاردکس دیجیتال
                    </button>
                  </div>
                </div>
              </form>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-[11px] text-start border-collapse min-w-[1560px]">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="py-2.5 px-2.5 text-start font-medium">تاریخ</th>
                    <th className="py-2.5 px-2 text-center font-medium">ثبت سیستمی</th>
                    <th className="py-2.5 px-2.5 text-start font-medium">دندانپزشک</th>
                    <th className="py-2.5 px-2.5 text-start font-medium">دستیار</th>
                    <th className="py-2.5 px-2 text-center font-medium">دندان</th>
                    <th className="py-2.5 px-2.5 text-start font-medium">شرح خدمت</th>
                    <th className="py-2.5 px-2 text-center font-medium">جلسه</th>
                    <th className="py-2.5 px-2.5 text-end font-medium">تعرفه (تومان)</th>
                    <th className="py-2.5 px-2.5 text-end font-medium">دستمزد</th>
                    <th className="py-2.5 px-2.5 text-end font-medium">مواد مصرفی</th>
                    <th className="py-2.5 px-2 text-center font-medium">گرافی</th>
                    <th className="py-2.5 px-2.5 text-center font-medium">وضعیت لابراتوار</th>
                    <th className="py-2.5 px-2.5 text-start font-medium">بیمه / شماره</th>
                    <th className="py-2.5 px-2 text-center font-medium">صفحه دفترچه</th>
                    <th className="py-2.5 px-2 text-center font-medium">ارسال به بیمه</th>
                    <th className="py-2.5 px-2.5 text-end font-medium">دریافتی</th>
                    <th className="py-2.5 px-2.5 text-end font-medium">بدهی</th>
                    <th className="py-2.5 px-2.5 text-start font-medium">توضیحات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {patientCompletedRows.length === 0 ? (
                    <tr>
                      <td colSpan={18} className="py-8 text-center text-slate-500">
                        هنوز درمان انجام‌شده‌ای در کاردکس این بیمار ثبت نشده است.
                      </td>
                    </tr>
                  ) : (
                    patientCompletedRows.map((row) => (
                      <tr
                        key={row.id}
                        className={`transition-colors ${
                          row.sentToInsurance
                            ? 'bg-sky-50/95 hover:bg-sky-100/70'
                            : 'hover:bg-indigo-50/25'
                        }`}
                      >
                        <td className="py-2.5 px-2.5 tabular-nums whitespace-nowrap">
                          <div>{toPersianDigits(row.date)}</div>
                          {row.sentToInsurance && (
                            <span className="inline-flex items-center gap-1 mt-0.5 px-1.5 py-0.5 rounded bg-sky-600 text-white text-[10px] font-bold">
                              ارسال به بیمه
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-2 text-center">
                          <input
                            type="checkbox"
                            checked={row.systemLogged}
                            onChange={() => toggleDentalServiceFlag(row.id, 'systemLogged')}
                            className="accent-indigo-600 cursor-pointer"
                            aria-label="ثبت سیستمی"
                          />
                        </td>
                        <td className="py-2.5 px-2.5 font-medium text-slate-900 whitespace-nowrap">
                          {row.dentistName}
                        </td>
                        <td className="py-2.5 px-2.5 text-slate-600 whitespace-nowrap">
                          {row.assistantName}
                        </td>
                        <td className="py-2.5 px-2 text-center font-bold text-indigo-700 tabular-nums">
                          {row.toothCode}
                        </td>
                        <td className="py-2.5 px-2.5 font-bold text-slate-900">
                          {row.serviceDescription}
                          {row.radiography && (
                            <span className="ms-1.5 text-[10px] font-medium text-teal-700">
                              (+گرافی PA)
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-2 text-center tabular-nums">
                          {toPersianDigits(row.sessionsCount)}
                        </td>
                        <td className="py-2.5 px-2.5 text-end tabular-nums font-medium">
                          {formatRials(row.tariffAmount)}
                        </td>
                        <td className="py-2.5 px-2.5 text-end tabular-nums text-teal-800">
                          {formatRials(row.dentistFee)}
                        </td>
                        <td className="py-2.5 px-2.5 text-end tabular-nums text-slate-600">
                          {formatRials(row.consumablesCost)}
                        </td>
                        <td className="py-2.5 px-2 text-center">
                          <input
                            type="checkbox"
                            checked={row.radiography}
                            onChange={() => toggleDentalServiceFlag(row.id, 'radiography')}
                            className="accent-teal-700 cursor-pointer"
                            aria-label="گرافی"
                          />
                        </td>
                        <td className="py-2.5 px-2.5 text-center whitespace-nowrap">
                          {row.hasLaboratory ? (
                            <Link
                              href="/dental/lab"
                              prefetch
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-bold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100"
                            >
                              <FlaskConical className="w-3 h-3" />
                              <span>{LAB_STAGE_LABELS[row.labStage ?? 'molded']}</span>
                            </Link>
                          ) : (
                            <button
                              type="button"
                              onClick={() => toggleDentalServiceFlag(row.id, 'hasLaboratory')}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-medium bg-slate-50 text-slate-500 border border-slate-200 cursor-pointer"
                            >
                              <span>ندارد</span>
                            </button>
                          )}
                        </td>
                        <td className="py-2.5 px-2.5 whitespace-nowrap">
                          <div className="font-medium text-slate-800">{row.insurerName}</div>
                          <div className="text-[10px] text-slate-500 tabular-nums">
                            {toPersianDigits(row.insuranceNumber)}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-center tabular-nums">
                          {toPersianDigits(row.bookletPage)}
                        </td>
                        <td className="py-2.5 px-2 text-center whitespace-nowrap">
                          {canMarkInsurance ? (
                            <button
                              type="button"
                              onClick={() =>
                                markDentalServiceSentToInsurance(row.id, !row.sentToInsurance)
                              }
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                                row.sentToInsurance
                                  ? 'bg-sky-700 text-white hover:bg-sky-800'
                                  : 'bg-white border border-sky-300 text-sky-800 hover:bg-sky-50'
                              }`}
                            >
                              <Send className="w-3 h-3" />
                              <span>{row.sentToInsurance ? 'ارسال‌شده' : 'ثبت ارسال بیمه'}</span>
                            </button>
                          ) : (
                            <span
                              className={`text-[11px] font-bold ${
                                row.sentToInsurance ? 'text-sky-700' : 'text-slate-400'
                              }`}
                            >
                              {row.sentToInsurance ? 'ارسال‌شده به بیمه' : 'در انتظار بررسی بیمه'}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-2.5 text-end tabular-nums font-bold text-emerald-700">
                          {formatRials(row.receivedAmount)}
                        </td>
                        <td className="py-2.5 px-2.5 text-end tabular-nums font-bold text-rose-600">
                          {formatRials(row.debtAmount)}
                        </td>
                        <td className="py-2.5 px-2.5 text-slate-600 max-w-[180px] truncate">
                          {row.hasLaboratory && row.laboratoryNote
                            ? `${row.laboratoryNote} — ${row.notes}`
                            : row.notes || '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Finance, Pasteur Plus Loan Inquiry & Auto-Deduction + Discharge */}
      {activeTab === 'finance' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Pasteur Plus Loan Integration Panel */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white border border-emerald-200 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-emerald-100">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                    <CreditCard className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      استعلام اعتبار وام پاستور پلاس
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      اتصال آنلاین به سقف وام اختصاص‌یافته بیمار
                    </p>
                  </div>
                </div>
                {pasteurLoan && (
                  <span className="text-xs font-bold text-emerald-700 tabular-nums">
                    {pasteurLoan.contractCode}
                  </span>
                )}
              </div>

              {pasteurLoan ? (
                <div className="space-y-3 text-xs">
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70">
                      <div className="text-[11px] text-slate-500">وام اختصاص‌یافته</div>
                      <div className="font-bold text-slate-900 tabular-nums mt-1">
                        {formatRials(pasteurLoan.allocatedAmount)}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70">
                      <div className="text-[11px] text-slate-500">مصرف‌شده</div>
                      <div className="font-bold text-amber-700 tabular-nums mt-1">
                        {formatRials(pasteurLoan.usedAmount)}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                      <div className="text-[11px] text-emerald-700">مانده قابل کسر</div>
                      <div className="font-bold text-emerald-900 tabular-nums mt-1">
                        {formatRials(loanRemaining)}
                      </div>
                    </div>
                  </div>

                  {/* Utilization Bar */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-slate-500 tabular-nums">
                      <span>اعتبار تا: {toPersianDigits(pasteurLoan.validUntil)}</span>
                      <span>
                        {toPersianDigits(
                          Math.round(
                            (pasteurLoan.usedAmount / Math.max(1, pasteurLoan.allocatedAmount)) *
                              100
                          )
                        )}
                        ٪ مصرف‌شده
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 rounded-full transition-all"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.round(
                              (pasteurLoan.usedAmount /
                                Math.max(1, pasteurLoan.allocatedAmount)) *
                                100
                            )
                          )}%`,
                        }}
                      />
                    </div>
                  </div>

                  {/* Past Loan Deductions */}
                  {patientLoanHistory.length > 0 && (
                    <div className="pt-2 border-t border-slate-100 space-y-2">
                      <div className="font-bold text-slate-700">تاریخچه کسر از وام:</div>
                      <div className="space-y-1.5 max-h-40 overflow-y-auto">
                        {patientLoanHistory.map((d) => (
                          <div
                            key={d.id}
                            className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/60 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="font-medium text-slate-800 truncate">
                                {d.description}
                              </div>
                              <div className="text-[10px] text-slate-500 tabular-nums">
                                {toPersianDigits(d.shamsiDate)} · {toPersianDigits(d.shamsiTime)}
                              </div>
                            </div>
                            <span className="font-bold text-rose-600 tabular-nums whitespace-nowrap">
                              -{formatRials(d.amount)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-slate-50 text-xs text-slate-600">
                  برای این بیمار قرارداد فعال وام پاستور پلاس ثبت نشده است.
                </div>
              )}
            </div>

            {/* Final Discharge Status Card */}
            <div className="bg-white border border-slate-200/90 rounded-2xl p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">وضعیت ترخیص پرونده</h3>
                <span className="font-bold text-indigo-700">
                  {DISCHARGE_LABELS[selectedPatient.dischargeType]}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 leading-5">
                پس از اتمام خدمات و تسویه حساب، وضعیت نهایی بیمار را به «ترخیص آزاد» یا «ترخیص بیمه‌ای» تغییر دهید.
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setPatientDischarge(selectedPatient.id, 'free')}
                  className={`py-2.5 px-3 rounded-xl border font-bold cursor-pointer transition-colors ${
                    selectedPatient.dischargeType === 'free'
                      ? 'bg-indigo-600 border-indigo-600 text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  ثبت ترخیص آزاد
                </button>
                <button
                  type="button"
                  onClick={() => setPatientDischarge(selectedPatient.id, 'insured')}
                  className={`py-2.5 px-3 rounded-xl border font-bold cursor-pointer transition-colors ${
                    selectedPatient.dischargeType === 'insured'
                      ? 'bg-teal-700 border-teal-700 text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  ثبت ترخیص بیمه‌ای
                </button>
              </div>
            </div>
          </div>

          {/* Accounting & Multi-Method Settlement (Sib & Labkhand Inspired) */}
          <div className="lg:col-span-7 bg-white border border-slate-200/90 rounded-2xl p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Wallet className="w-4 h-4 text-indigo-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  صندوق، تسویه ترکیبی و کسر خودکار وام پاستور پلاس
                </h3>
              </div>
            </div>

            {checkoutError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{checkoutError}</span>
              </div>
            )}

            <InsuranceRulesAlert
              insurerNames={[checkoutInsurer, activeSupSlot?.insurerName]}
            />

            {/* Insurer, Discount Group & Supplementary Slot Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-slate-500 mb-1">تعرفه بیمه پایه</label>
                <select
                  value={checkoutInsurer}
                  onChange={(e) => setCheckoutInsurer(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  {INSURERS.map((ins) => (
                    <option key={ins} value={ins}>
                      {ins}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-slate-500 mb-1">گروه تخفیف / نوع مراجعه</label>
                <select
                  value={checkoutVisitTypeId}
                  onChange={(e) => setCheckoutVisitTypeId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  {visitTypes.map((vt) => (
                    <option key={vt.id} value={vt.id}>
                      {vt.title} ({toPersianDigits(vt.discountPercent)}٪)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-slate-500 mb-1">بیمه تکمیلی فعال در تسویه</label>
                <select
                  value={selectedSupSlotIdx}
                  onChange={(e) => setSelectedSupSlotIdx(Number(e.target.value) as -1 | 0 | 1)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  <option value={-1}>بدون اعمال بیمه تکمیلی</option>
                  {[0, 1].map((idx) => {
                    const s = selectedPatient.supplementaryInsurances[idx];
                    return (
                      <option key={idx} value={idx}>
                        تکمیلی {toPersianDigits(idx + 1)}: {s.insurerName} (فرانشیز {toPersianDigits(s.franchisePercent ?? 20)}٪)
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            {activeSupSlot && activeSupSlot.insurerName !== 'ندارد' && (
              <div
                className={`p-3 rounded-xl border text-[11px] flex flex-wrap items-center justify-between gap-2 tabular-nums ${
                  supCalc.isCeilingExhausted
                    ? 'bg-rose-50 border-rose-300 text-rose-800 font-bold'
                    : 'bg-teal-50/70 border-teal-200 text-teal-900'
                }`}
              >
                {supCalc.isCeilingExhausted ? (
                  <span className="flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>
                      سقف تعهد {activeSupSlot.insurerName} ({formatRials(activeSupSlot.ceilingAmount)} تومان) تکمیل شده است و امکان تسویه جدید با این بیمه وجود ندارد.
                    </span>
                  </span>
                ) : (
                  <>
                    <span>
                      بیمه تکمیلی <strong>{activeSupSlot.insurerName}</strong> · فرانشیز بیمار:{' '}
                      <strong>{toPersianDigits(activeSupSlot.franchisePercent ?? 20)}٪</strong> · مانده سقف:{' '}
                      <strong>{formatRials(supCalc.remainingCeiling)} تومان</strong>
                    </span>
                    <span className="font-bold text-teal-800">
                      سهم محاسبه‌شده تکمیلی: {formatRials(supShareNum)} تومان
                    </span>
                  </>
                )}
              </div>
            )}

            {/* Quick Add Dental Service to Invoice */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-700">اقلام صورت‌حساب:</span>
                <select
                  defaultValue=""
                  onChange={(e) => {
                    if (!e.target.value) return;
                    setCheckoutServiceIds((prev) => [
                      ...prev,
                      { id: `dl-${Date.now()}`, serviceId: e.target.value, qty: 1 },
                    ]);
                    e.target.value = '';
                  }}
                  className="px-3 py-1.5 border border-indigo-200 rounded-lg bg-indigo-50/60 text-indigo-800 font-medium"
                >
                  <option value="">+ افزودن خدمت دندانپزشکی...</option>
                  {dentalServices.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-xs text-start border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                      <th className="py-2 px-3 text-start">خدمت</th>
                      <th className="py-2 px-2 text-center">تعداد</th>
                      <th className="py-2 px-3 text-end">سهم سازمان</th>
                      <th className="py-2 px-3 text-end">تخفیف</th>
                      <th className="py-2 px-3 text-end">سهم بیمار</th>
                      <th className="py-2 px-2 text-center">حذف</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {calculatedLines.map((line) => {
                      const srv = services.find((s) => s.id === line.serviceId);
                      return (
                        <tr key={line.id}>
                          <td className="py-2 px-3 font-medium text-slate-900">
                            {srv?.title ?? line.serviceId}
                          </td>
                          <td className="py-2 px-2 text-center tabular-nums">
                            {toPersianDigits(line.qty)}
                          </td>
                          <td className="py-2 px-3 text-end tabular-nums text-teal-700">
                            {formatRials(line.orgShare)}
                          </td>
                          <td className="py-2 px-3 text-end tabular-nums text-indigo-600">
                            {formatRials(line.discountAmount)}
                          </td>
                          <td className="py-2 px-3 text-end tabular-nums font-bold text-slate-900">
                            {formatRials(line.patientShare)}
                          </td>
                          <td className="py-2 px-2 text-center">
                            <button
                              type="button"
                              onClick={() =>
                                setCheckoutServiceIds((prev) =>
                                  prev.filter((item) => item.id !== line.id)
                                )
                              }
                              className="text-slate-400 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Dentist vs Clinic Discount Split (whenever discount > 0) */}
            {totalDiscount > 0 && (
              <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-amber-950">
                    تفکیک سهم تخفیف دندانپزشکی (کسر خودکار از پورسانت دندانپزشک)
                  </span>
                  <span className="text-[11px] font-bold text-amber-800 tabular-nums">
                    کل تخفیف: {formatRials(totalDiscount)} تومان
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-amber-900 mb-1">
                      درصد سهم دندانپزشک از تخفیف (٪)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={clampedDentistDiscountPct}
                      onChange={(e) => setDentistDiscountPct(Number(e.target.value) || 0)}
                      className="w-full px-3 py-1.5 border border-amber-300 rounded-lg bg-white tabular-nums font-bold"
                    />
                    <div className="text-[11px] text-rose-700 mt-1 tabular-nums">
                      مبلغ کسر از پورسانت دندانپزشک: {formatRials(dentistDiscountAmount)} تومان
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] text-amber-900 mb-1">
                      درصد سهم کلینیک از تخفیف (محاسبه خودکار)
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={`${toPersianDigits(clinicDiscountPct)}٪`}
                      className="w-full px-3 py-1.5 border border-amber-200 rounded-lg bg-amber-50/50 tabular-nums font-bold text-slate-700"
                    />
                    <div className="text-[11px] text-slate-600 mt-1 tabular-nums">
                      مبلغ سهم کلینیک: {formatRials(clinicDiscountAmount)} تومان
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Totals Summary */}
            <div className="grid grid-cols-3 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div>
                <div className="text-[11px] text-slate-500">سهم کل بیمه</div>
                <div className="font-bold text-teal-700 tabular-nums mt-0.5">
                  {formatRials(totalOrgShare)} تومان
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">تخفیف اعمال‌شده</div>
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

            {/* Multi-Method Payment Form (Defaults to Pasteur Plus Loan!) */}
            <form
              onSubmit={handleAddPaymentRow}
              className="p-3.5 rounded-xl border border-indigo-100 bg-indigo-50/30 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800">افزودن ردیف پرداخت</span>
                {remainingToSettle > 0 && (
                  <button
                    type="button"
                    onClick={() => setPayAmountInput(String(remainingToSettle))}
                    className="text-[11px] font-bold text-indigo-700 hover:underline cursor-pointer tabular-nums"
                  >
                    پر کردن مانده ({formatRials(remainingToSettle)} تومان)
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                  className="px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  {DENTAL_PAY_METHODS.map((m) => (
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
                  افزودن پرداخت
                </button>
              </div>

              {payMethod === 'check' && (
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={payCheckNum}
                    onChange={(e) => setPayCheckNum(e.target.value)}
                    placeholder="شماره چک"
                    className="px-3 py-1.5 border border-slate-200 rounded-lg bg-white tabular-nums"
                  />
                  <input
                    type="text"
                    value={payCheckDue}
                    onChange={(e) => setPayCheckDue(e.target.value)}
                    placeholder="تاریخ سررسید (1405/10/15)"
                    className="px-3 py-1.5 border border-slate-200 rounded-lg bg-white tabular-nums"
                  />
                </div>
              )}

              {(payMethod === 'pos' || payMethod === 'card_transfer') && (
                <input
                  type="text"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="شماره پیگیری / ارجاع"
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg bg-white tabular-nums"
                />
              )}

              {payMethod === 'refund' && (
                <input
                  type="text"
                  value={payReason}
                  onChange={(e) => setPayReason(e.target.value)}
                  placeholder="علت عودت وجه (الزامی)"
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg bg-white"
                />
              )}
            </form>

            {checkoutPayments.length > 0 && (
              <div className="space-y-1.5">
                {checkoutPayments.map((p) => (
                  <div
                    key={p.id}
                    className="px-3 py-2 rounded-lg bg-white border border-slate-200 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-800">
                        {PAYMENT_METHOD_LABELS[p.method]}
                      </span>
                      {p.refCode && (
                        <span className="text-[11px] text-slate-500 tabular-nums">
                          ({p.refCode})
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-emerald-700 tabular-nums">
                        {formatRials(p.amount)} تومان
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setCheckoutPayments((prev) => prev.filter((x) => x.id !== p.id))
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

            {/* Final Issue & Discharge Actions */}
            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => handleFinalizeDentalVisit('free')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>ثبت نهایی، کسر وام و ترخیص آزاد</span>
              </button>
              <button
                type="button"
                onClick={() => handleFinalizeDentalVisit('insured')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold cursor-pointer"
              >
                <FileCheck2 className="w-4 h-4" />
                <span>ثبت نهایی و ترخیص بیمه‌ای</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: Follow-up Table (09.jpg) */}
      {activeTab === 'followup' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!fuReason.trim()) return;
              addFollowUp({
                patientId: selectedPatient.id,
                reason: fuReason.trim(),
                date: fuDate,
                result: fuResult.trim() || 'در انتظار تماس',
                notes: fuNotes.trim(),
              });
              setFuReason('');
              setFuNotes('');
            }}
            className="lg:col-span-4 bg-white border border-slate-200/90 rounded-2xl p-5 space-y-3.5 text-xs"
          >
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
              <CalendarClock className="w-4 h-4 text-indigo-600" />
              <h3 className="text-sm font-bold text-slate-900">ثبت پیگیری جدید (فالوآپ)</h3>
            </div>
            <div>
              <label className="block text-slate-600 mb-1">علت پیگیری</label>
              <input
                type="text"
                required
                value={fuReason}
                onChange={(e) => setFuReason(e.target.value)}
                placeholder="مثلاً: تحویل روکش، کنترل درد بعد از عصب‌کشی..."
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">تاریخ پیگیری</label>
              <input
                type="text"
                value={fuDate}
                onChange={(e) => setFuDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">نتیجه اولیه</label>
              <input
                type="text"
                value={fuResult}
                onChange={(e) => setFuResult(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">توضیحات</label>
              <textarea
                rows={2}
                value={fuNotes}
                onChange={(e) => setFuNotes(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer"
            >
              ثبت در جدول فالوآپ
            </button>
          </form>

          <div className="lg:col-span-8 bg-white border border-slate-200/90 rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">جدول پیگیری‌های بیمار (Follow-up)</h3>
              <span className="text-xs text-slate-500 tabular-nums">
                {toPersianDigits(patientFollowUps.length)} مورد
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-start border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                    <th className="py-2.5 px-4 text-start font-medium">علت پیگیری</th>
                    <th className="py-2.5 px-4 text-center font-medium">تاریخ</th>
                    <th className="py-2.5 px-4 text-start font-medium">نتیجه (قابل ویرایش)</th>
                    <th className="py-2.5 px-4 text-start font-medium">توضیحات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {patientFollowUps.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-slate-500">
                        پیگیری‌ای برای این پرونده ثبت نشده است.
                      </td>
                    </tr>
                  ) : (
                    patientFollowUps.map((f) => (
                      <tr key={f.id} className="hover:bg-slate-50/60">
                        <td className="py-3 px-4 font-bold text-slate-900">{f.reason}</td>
                        <td className="py-3 px-4 text-center tabular-nums whitespace-nowrap">
                          {toPersianDigits(f.date)}
                        </td>
                        <td className="py-3 px-4">
                          <input
                            type="text"
                            value={f.result}
                            onChange={(e) => updateFollowUpResult(f.id, e.target.value)}
                            className="w-full px-2.5 py-1 border border-slate-200 rounded-md bg-white focus:outline-none focus:border-indigo-600"
                          />
                        </td>
                        <td className="py-3 px-4 text-slate-600">{f.notes || '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Quick Create Dental Patient Modal */}
      {newModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateDentalPatient}
            className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-md p-5 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">
                تشکیل سریع پرونده دندانپزشکی ({activeBranch.name})
              </h3>
              <button
                type="button"
                onClick={() => setNewModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-600 mb-1">شماره پرونده لبخند</label>
                <input
                  type="text"
                  required
                  value={newFileNumber}
                  onChange={(e) => setNewFileNumber(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">بیمه پایه</label>
                <select
                  value={newInsurer}
                  onChange={(e) => setNewInsurer(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  {INSURERS.map((ins) => (
                    <option key={ins} value={ins}>
                      {ins}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-slate-600 mb-1">نام</label>
                <input
                  type="text"
                  required
                  value={newFirst}
                  onChange={(e) => setNewFirst(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">نام خانوادگی</label>
                <input
                  type="text"
                  required
                  value={newLast}
                  onChange={(e) => setNewLast(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">کد ملی</label>
                <input
                  type="text"
                  required
                  value={newNationalId}
                  onChange={(e) => setNewNationalId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">موبایل</label>
                <input
                  type="text"
                  value={newMobile}
                  onChange={(e) => setNewMobile(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setNewModalOpen(false)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 text-slate-600 cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer"
              >
                ثبت و باز کردن کاردکس
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
