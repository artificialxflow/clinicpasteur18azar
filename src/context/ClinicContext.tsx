'use client';

import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type {
  AccountingAccount,
  AccountingAuditLog,
  AccountingPayMethod,
  AccountingTransaction,
  Branch,
  ClinicNotification,
  ClosedAccountingPeriod,
  CommissionRule,
  CompletedDentalService,
  Coverage,
  Department,
  DischargeType,
  EmergencyCategory,
  FollowUpRecord,
  InsuranceClaimRecord,
  InsuranceCompany,
  LabStage,
  MedicalHistory,
  NationalIdInquiryResult,
  Partner,
  PartnerPayout,
  PartnerShareHistory,
  PasteurLoanAccount,
  PasteurLoanDeduction,
  Patient,
  PatientBalance,
  Payment,
  PaymentMethod,
  Physician,
  Service,
  ServiceGroup,
  ShiftType,
  StaffRole,
  StaffUser,
  StockMovement,
  Tariff,
  ToastMessage,
  ToothCondition,
  ToothQuadrant,
  ToothSurface,
  ToothSurfaceState,
  ToothTreatmentPlanItem,
  Visit,
  VisitLine,
  VisitType,
  VisitTypeDiscount,
  VoidReason,
  WarehouseItem,
  WarehouseType,
} from '@/src/types/clinic';
import {
  SEED_BALANCES,
  SEED_BRANCHES,
  SEED_COMMISSION_RULES,
  SEED_COMPLETED_DENTAL,
  SEED_COVERAGES,
  SEED_FOLLOW_UPS,
  SEED_INSURANCE_COMPANIES,
  SEED_LOAN_DEDUCTIONS,
  SEED_NATIONAL_ID_DIRECTORY,
  SEED_NOTIFICATIONS,
  SEED_PASTEUR_LOANS,
  SEED_PATIENTS,
  SEED_PAYMENTS,
  SEED_PHYSICIANS,
  SEED_SERVICES,
  SEED_SERVICE_GROUPS,
  SEED_STOCK_MOVEMENTS,
  SEED_TARIFFS,
  SEED_TOOTH_STATES,
  SEED_TREATMENT_PLANS,
  SEED_USERS,
  SEED_VISITS,
  SEED_VISIT_TYPES,
  SEED_VISIT_TYPE_DISCOUNTS,
  SEED_VOID_REASONS,
  SEED_WAREHOUSE_ITEMS,
  createEmptyMedicalHistory,
} from '@/src/data/seed';
import {
  SEED_ACCOUNTING_AUDIT_LOGS,
  SEED_ACCOUNTING_TRANSACTIONS,
  SEED_CLOSED_PERIODS,
  SEED_INSURANCE_CLAIMS,
  SEED_PARTNERS,
  SEED_PARTNER_PAYOUTS,
  SEED_PARTNER_SHARES,
} from '@/src/data/accountingSeed';
import {
  CURRENT_SHAMSI_DATE,
  CURRENT_SHAMSI_TIME,
  DEFAULT_EXPENSE_CATEGORIES,
  formatToman,
  getShamsiYearMonth,
  isManagerRole,
  toEnglishDigits,
  toPersianDigits,
} from '@/src/lib/format';
import { calculateSupplementaryShare, resolveTariffAmount, validateCoverageSubmission } from '@/src/lib/billing';

export interface NewPatientPayload {
  branchId?: string;
  department: Department;
  fileNumber: string;
  firstName: string;
  lastName: string;
  nationalId?: string;
  mobile?: string;
  homePhone?: string;
  address?: string;
  occupation?: string;
  isFamilyMember?: boolean;
  guardianName: string;
  relation?: Patient['relation'];
  openedOn: string;
  kardexCreatedOn?: string;
  isNewKardex?: boolean;
  newKardexReason?: 'insurance_change' | 'medical';
  referralSource?: Patient['referralSource'];
  birthDate: string;
  installmentAllowed: boolean;
  insurerName: string;
  insuranceType: string;
  policyNumber: string;
  franchisePercent: number;
  ceilingAmount: number;
  validFrom: string;
  validUntil: string;
  paymentModel?: Patient['paymentModel'];
  corporateOrgName?: string;
}

export interface CreateVisitPayload {
  branchId?: string;
  shift?: ShiftType;
  patientId: string;
  department: Department;
  physicianName: string;
  visitTypeId: string;
  insurerName: string;
  supplementaryInsurer?: string;
  supplementaryShare?: number;
  supplementarySlotIndex?: 0 | 1;
  dischargeType?: DischargeType;
  shamsiDate: string;
  shamsiTime: string;
  lines: VisitLine[];
  dentistDiscountPercent?: number;
  clinicDiscountPercent?: number;
  dentistDiscountAmount?: number;
  clinicDiscountAmount?: number;
  payments: Array<{
    method: PaymentMethod;
    amount: number;
    checkNumber?: string;
    checkDueOn?: string;
    refCode?: string;
    reason?: string;
  }>;
}

export interface UpdateFinalizedVisitPayload {
  visitId: string;
  physicianName: string;
  visitTypeId: string;
  lines: VisitLine[];
}

export interface BankStatementImportRow {
  shamsiDate: string;
  shamsiTime: string;
  credit: number; // بستانکار -> ورودی
  debit: number; // بدهکار -> مخارج
  account: AccountingAccount;
  receiptCode: string;
  description: string;
  categoryOrSource?: string;
}

export interface ClinicContextValue {
  // Branches & Active Context
  branches: Branch[];
  activeBranchId: string;
  activeBranch: Branch;
  activeDepartment: Department;
  setActiveBranchId: (branchId: string) => void;
  setActiveDepartment: (dept: Department) => void;
  upsertBranch: (item: Omit<Branch, 'id'> & { id?: string }) => { ok: boolean; error?: string };
  toggleBranchActive: (id: string) => void;

  // Auth & Users
  currentUser: StaffUser | null;
  users: StaffUser[];
  physicians: Physician[];
  loginWithCredentials: (
    username: string,
    password: string,
    branchId: string
  ) => { ok: boolean; user?: StaffUser; error?: string };
  loginAs: (userId: string, branchId?: string) => void;
  switchRole: (role: StaffRole) => void;
  logout: () => void;
  addStaffUser: (payload: {
    displayName: string;
    username?: string;
    password?: string;
    role: StaffRole;
    branchIds?: string[];
    department?: Department;
  }) => { ok: boolean; error?: string };
  updateStaffUserBranches: (userId: string, branchIds: string[]) => void;
  toggleStaffUser: (id: string) => void;

  // Core Entities
  patients: Patient[];
  coverages: Coverage[];
  insuranceCompanies: InsuranceCompany[];
  serviceGroups: ServiceGroup[];
  services: Service[];
  tariffs: Tariff[];
  visitTypes: VisitType[];
  visitTypeDiscounts: VisitTypeDiscount[];
  voidReasons: VoidReason[];
  visits: Visit[];
  payments: Payment[];
  balances: PatientBalance[];
  commissionRules: CommissionRule[];

  // Dental Kardex, Odontogram, Lab, Follow-up & Pasteur Plus Loans
  toothStates: Record<string, Record<string, ToothSurfaceState>>;
  treatmentPlans: ToothTreatmentPlanItem[];
  completedDentalServices: CompletedDentalService[];
  followUps: FollowUpRecord[];
  pasteurLoans: PasteurLoanAccount[];
  loanDeductions: PasteurLoanDeduction[];

  // Segregated Dual Warehouse
  warehouseItems: WarehouseItem[];
  stockMovements: StockMovement[];

  // 6-Tab Comprehensive Accounting Module
  accountingTransactions: AccountingTransaction[];
  expenseCategories: string[];
  partners: Partner[];
  partnerShares: PartnerShareHistory[];
  partnerPayouts: PartnerPayout[];
  insuranceClaims: InsuranceClaimRecord[];
  closedPeriods: ClosedAccountingPeriod[];
  accountingAuditLogs: AccountingAuditLog[];

  // Notifications & Toasts
  notifications: ClinicNotification[];
  toasts: ToastMessage[];
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;

  // Selectors
  getPatientCoverage: (patientId: string) => Coverage | undefined;
  getPatientBalance: (patientId: string) => number;
  getPatientLoan: (patientId: string) => PasteurLoanAccount | undefined;
  getVisitPayments: (visitId: string) => Payment[];
  inquireInsuranceByNationalId: (nationalId: string) => NationalIdInquiryResult;
  isPeriodClosed: (yearMonth: string, branchId?: string) => boolean;

  // Patient, Dental Kardex, Insurance Officer & 3-Stage Lab Mutations
  addPatient: (payload: NewPatientPayload) => { ok: boolean; patient?: Patient; error?: string };
  updatePatient: (patientId: string, patch: Partial<Patient>) => void;
  updatePatientMedicalHistory: (patientId: string, patch: Partial<MedicalHistory>) => void;
  updatePatientCoverage: (
    patientId: string,
    patch: Partial<Omit<Coverage, 'id' | 'patientId'>>
  ) => void;
  setToothSurfaceCondition: (
    patientId: string,
    quadrant: ToothQuadrant,
    position: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8,
    surface: ToothSurface | 'ROOT',
    condition: ToothCondition,
    note?: string
  ) => void;
  addTreatmentPlanItem: (
    item: Omit<ToothTreatmentPlanItem, 'id' | 'branchId' | 'status'>
  ) => void;
  removeTreatmentPlanItem: (id: string) => void;
  promotePlanToCompleted: (
    planId: string,
    options?: {
      assistantName?: string;
      hasLaboratory?: boolean;
      radiography?: boolean;
      consumablesCost?: number;
    }
  ) => void;
  addCompletedDentalService: (
    item: Omit<CompletedDentalService, 'id' | 'branchId'>,
    deductDentalItemId?: string
  ) => void;
  toggleDentalServiceFlag: (
    id: string,
    field: 'hasLaboratory' | 'radiography' | 'insuranceRegistered' | 'systemLogged'
  ) => void;
  markDentalServiceSentToInsurance: (id: string, sent: boolean) => { ok: boolean; error?: string };
  advanceLabStage: (
    completedServiceId: string,
    nextStage: LabStage,
    labName?: string
  ) => { ok: boolean; error?: string };
  addFollowUp: (item: Omit<FollowUpRecord, 'id'>) => void;
  updateFollowUpResult: (id: string, result: string) => void;
  deductPasteurLoan: (
    patientId: string,
    amount: number,
    description: string,
    visitId?: string
  ) => { ok: boolean; error?: string };

  // Visits, Discharge & Credit
  createVisit: (payload: CreateVisitPayload) => { ok: boolean; visit?: Visit; error?: string };
  updateFinalizedVisit: (
    payload: UpdateFinalizedVisitPayload
  ) => { ok: boolean; error?: string };
  voidVisit: (visitId: string, voidReasonId: string) => { ok: boolean; error?: string };
  setPatientDischarge: (patientId: string, dischargeType: DischargeType) => void;
  settlePatientCredit: (
    patientId: string,
    amount: number,
    method: Exclude<PaymentMethod, 'credit' | 'refund' | 'insurance'>,
    refCode?: string
  ) => { ok: boolean; error?: string };

  // Services, Tariffs, Insurances, Discounts, Commissions, Void Reasons
  addService: (payload: {
    department: Department;
    emergencyCategory?: EmergencyCategory;
    code: string;
    title: string;
    freePrice: number;
    insuredPrice: number;
    linkedWarehouseItemId?: string;
  }) => { ok: boolean; service?: Service; error?: string };
  importEmergencyServicesBulk: (
    rows: Array<{
      code: string;
      title: string;
      category: EmergencyCategory;
      freePrice: number;
      insuredPrice: number;
    }>
  ) => number;
  importInsurerTariffsBulk: (
    insurerName: string,
    rows: Array<{ serviceCodeOrTitle: string; amount: number; isoCode?: string }>
  ) => number;
  upsertTariff: (tariff: Omit<Tariff, 'id' | 'numericId'> & { id?: string }) => {
    ok: boolean;
    error?: string;
  };
  deleteTariff: (tariffId: string) => { ok: boolean; error?: string };
  upsertInsuranceCompany: (
    item: Omit<InsuranceCompany, 'id'> & { id?: string }
  ) => { ok: boolean; error?: string };
  toggleInsuranceCompany: (id: string) => void;
  updateVisitTypePercent: (visitTypeId: string, discountPercent: number) => {
    ok: boolean;
    error?: string;
  };
  upsertProfessionalDiscount: (
    item: Omit<VisitTypeDiscount, 'id'> & { id?: string }
  ) => { ok: boolean; error?: string };
  deleteProfessionalDiscount: (id: string) => { ok: boolean; error?: string };
  upsertCommissionRule: (
    item: Omit<CommissionRule, 'id'> & { id?: string }
  ) => { ok: boolean; error?: string };
  deleteCommissionRule: (id: string) => void;
  upsertVoidReason: (item: Omit<VoidReason, 'id'> & { id?: string }) => {
    ok: boolean;
    error?: string;
  };
  toggleVoidReason: (id: string) => void;

  // Dual Warehouse Inventory Mutations
  addWarehouseItem: (item: Omit<WarehouseItem, 'id'>) => { ok: boolean; error?: string };
  recordStockMovement: (payload: {
    branchId: string;
    warehouse: WarehouseType;
    itemId: string;
    type: 'in' | 'out';
    qty: number;
    unitCost?: number;
    reference: string;
    note?: string;
  }) => { ok: boolean; error?: string };

  // Accounting Module Mutations
  addAccountingTransaction: (
    tx: Omit<AccountingTransaction, 'id' | 'branchId' | 'createdByUserId' | 'createdByName'>
  ) => { ok: boolean; error?: string };
  updateAccountingTransaction: (
    id: string,
    patch: Partial<AccountingTransaction>
  ) => { ok: boolean; error?: string };
  requestOrExecuteDeleteTransaction: (
    id: string,
    reason: string
  ) => { ok: boolean; error?: string; mode?: 'deleted' | 'requested' };
  resolveDeleteRequest: (id: string, approve: boolean) => { ok: boolean; error?: string };
  importBankStatementRows: (rows: BankStatementImportRow[]) => {
    ok: boolean;
    importedCount: number;
    skippedDuplicates: number;
    error?: string;
  };
  addExpenseCategory: (name: string) => { ok: boolean; error?: string };
  upsertPartnerShare: (
    partnerId: string,
    percent: number,
    effectiveFrom: string
  ) => { ok: boolean; error?: string };
  addPartnerPayout: (
    payout: Omit<PartnerPayout, 'id'>
  ) => { ok: boolean; error?: string };
  upsertInsuranceClaim: (
    claim: Omit<InsuranceClaimRecord, 'id' | 'branchId'> & { id?: string }
  ) => { ok: boolean; error?: string };
  toggleClosePeriod: (yearMonth: string, note?: string) => { ok: boolean; error?: string };
}

const ClinicContext = createContext<ClinicContextValue | null>(null);

export function ClinicProvider({ children }: { children: React.ReactNode }) {
  const [branches, setBranches] = useState<Branch[]>(SEED_BRANCHES);
  const [activeBranchId, setActiveBranchIdState] = useState<string>('br-1');
  const [activeDepartment, setActiveDepartment] = useState<Department>('dental');

  const [users, setUsers] = useState<StaffUser[]>(SEED_USERS);
  const [currentUserId, setCurrentUserId] = useState<string | null>('u-manager');
  const [patients, setPatients] = useState<Patient[]>(SEED_PATIENTS);
  const [coverages, setCoverages] = useState<Coverage[]>(SEED_COVERAGES);
  const [insuranceCompanies, setInsuranceCompanies] = useState<InsuranceCompany[]>(
    SEED_INSURANCE_COMPANIES
  );
  const [services, setServices] = useState<Service[]>(SEED_SERVICES);
  const [tariffs, setTariffs] = useState<Tariff[]>(SEED_TARIFFS);
  const [visitTypes, setVisitTypes] = useState<VisitType[]>(SEED_VISIT_TYPES);
  const [visitTypeDiscounts, setVisitTypeDiscounts] = useState<VisitTypeDiscount[]>(
    SEED_VISIT_TYPE_DISCOUNTS
  );
  const [voidReasons, setVoidReasons] = useState<VoidReason[]>(SEED_VOID_REASONS);
  const [visits, setVisits] = useState<Visit[]>(SEED_VISITS);
  const [payments, setPayments] = useState<Payment[]>(SEED_PAYMENTS);
  const [balances, setBalances] = useState<PatientBalance[]>(SEED_BALANCES);
  const [commissionRules, setCommissionRules] = useState<CommissionRule[]>(
    SEED_COMMISSION_RULES
  );

  // Dental Kardex & Loans
  const [toothStates, setToothStates] = useState<
    Record<string, Record<string, ToothSurfaceState>>
  >(SEED_TOOTH_STATES);
  const [treatmentPlans, setTreatmentPlans] = useState<ToothTreatmentPlanItem[]>(
    SEED_TREATMENT_PLANS
  );
  const [completedDentalServices, setCompletedDentalServices] = useState<
    CompletedDentalService[]
  >(SEED_COMPLETED_DENTAL);
  const [followUps, setFollowUps] = useState<FollowUpRecord[]>(SEED_FOLLOW_UPS);
  const [pasteurLoans, setPasteurLoans] = useState<PasteurLoanAccount[]>(
    SEED_PASTEUR_LOANS
  );
  const [loanDeductions, setLoanDeductions] = useState<PasteurLoanDeduction[]>(
    SEED_LOAN_DEDUCTIONS
  );

  // Segregated Dual Warehouse
  const [warehouseItems, setWarehouseItems] = useState<WarehouseItem[]>(
    SEED_WAREHOUSE_ITEMS
  );
  const [stockMovements, setStockMovements] = useState<StockMovement[]>(
    SEED_STOCK_MOVEMENTS
  );

  // 6-Tab Comprehensive Accounting Module
  const [accountingTransactions, setAccountingTransactions] = useState<AccountingTransaction[]>(
    SEED_ACCOUNTING_TRANSACTIONS
  );
  const [expenseCategories, setExpenseCategories] = useState<string[]>(DEFAULT_EXPENSE_CATEGORIES);
  const [partners] = useState<Partner[]>(SEED_PARTNERS);
  const [partnerShares, setPartnerShares] = useState<PartnerShareHistory[]>(SEED_PARTNER_SHARES);
  const [partnerPayouts, setPartnerPayouts] = useState<PartnerPayout[]>(SEED_PARTNER_PAYOUTS);
  const [insuranceClaims, setInsuranceClaims] = useState<InsuranceClaimRecord[]>(
    SEED_INSURANCE_CLAIMS
  );
  const [closedPeriods, setClosedPeriods] = useState<ClosedAccountingPeriod[]>(SEED_CLOSED_PERIODS);
  const [accountingAuditLogs, setAccountingAuditLogs] = useState<AccountingAuditLog[]>(
    SEED_ACCOUNTING_AUDIT_LOGS
  );

  // Notifications & Toasts
  const [notifications, setNotifications] = useState<ClinicNotification[]>(
    SEED_NOTIFICATIONS
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const activeBranch = useMemo(
    () => branches.find((b) => b.id === activeBranchId) ?? branches[0],
    [branches, activeBranchId]
  );

  const currentUser = useMemo(
    () => users.find((u) => u.id === currentUserId) ?? null,
    [users, currentUserId]
  );

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { ...toast, id }]);
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    }
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushNotification = useCallback(
    (item: Omit<ClinicNotification, 'id' | 'timestamp' | 'read'>) => {
      const ntf: ClinicNotification = {
        ...item,
        id: `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        timestamp: `${toPersianDigits(CURRENT_SHAMSI_DATE)} · ${toPersianDigits(CURRENT_SHAMSI_TIME)}`,
        read: false,
      };
      setNotifications((prev) => [ntf, ...prev]);
    },
    []
  );

  const pushAuditLog = useCallback(
    (action: string, targetType: string, targetLabel: string, details: string) => {
      setAccountingAuditLogs((prev) => [
        {
          id: `al-${prev.length + 100}`,
          shamsiDate: CURRENT_SHAMSI_DATE,
          shamsiTime: CURRENT_SHAMSI_TIME,
          actorName: currentUser?.displayName ?? 'کاربر سیستم',
          actorRole: currentUser?.role ?? 'accountant',
          action,
          targetType,
          targetLabel,
          details,
        },
        ...prev,
      ]);
    },
    [currentUser]
  );

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const setActiveBranchId = useCallback(
    (branchId: string) => {
      const found = branches.find((b) => b.id === branchId && b.active);
      if (!found) return;
      setActiveBranchIdState(branchId);
      pushToast({
        type: 'info',
        title: `شعبه فعال تغییر کرد: ${found.name}`,
        message: 'پرونده‌ها، موجودی انبار و گزارش‌ها بر اساس این شعبه هم‌گام شدند.',
      });
    },
    [branches, pushToast]
  );

  const upsertBranch = (item: Omit<Branch, 'id'> & { id?: string }) => {
    if (!item.name.trim() || !item.code.trim()) {
      return { ok: false, error: 'نام و کد شعبه الزامی هستند.' };
    }
    if (item.id) {
      setBranches((prev) =>
        prev.map((b) => (b.id === item.id ? { ...b, ...item, id: b.id } : b))
      );
      pushToast({ type: 'success', title: 'اطلاعات شعبه به‌روزرسانی شد.' });
      return { ok: true };
    }
    const newBranch: Branch = {
      ...item,
      id: `br-${Date.now()}`,
    };
    setBranches((prev) => [...prev, newBranch]);
    pushToast({ type: 'success', title: `شعبه «${newBranch.name}» ثبت شد.` });
    return { ok: true };
  };

  const toggleBranchActive = (id: string) => {
    if (id === activeBranchId) {
      pushToast({ type: 'warning', title: 'امکان غیرفعال‌سازی شعبه فعال جاری وجود ندارد.' });
      return;
    }
    setBranches((prev) => prev.map((b) => (b.id === id ? { ...b, active: !b.active } : b)));
  };

  const loginWithCredentials = (username: string, password: string, branchId: string) => {
    const cleanUser = username.trim().toLowerCase();
    const match = users.find(
      (u) => u.username.toLowerCase() === cleanUser && u.password === password.trim() && u.active
    );
    if (!match) {
      return { ok: false, error: 'نام کاربری یا رمز عبور نامعتبر است.' };
    }
    if (!match.branchIds.includes(branchId)) {
      return {
        ok: false,
        error: 'این کاربر مجوز ورود به شعبه انتخاب‌شده را ندارد.',
      };
    }
    setCurrentUserId(match.id);
    setActiveBranchIdState(branchId);
    if (match.department) setActiveDepartment(match.department);
    const branchName = branches.find((b) => b.id === branchId)?.name ?? '';
    pushToast({
      type: 'success',
      title: `خوش آمدید، ${match.displayName}`,
      message: `ورود موفق به ${branchName}`,
    });
    return { ok: true, user: match };
  };

  const loginAs = (userId: string, branchId?: string) => {
    const match = users.find((u) => u.id === userId);
    setCurrentUserId(userId);
    if (branchId) {
      setActiveBranchIdState(branchId);
    } else if (match && !match.branchIds.includes(activeBranchId) && match.branchIds[0]) {
      setActiveBranchIdState(match.branchIds[0]);
    }
    if (match?.department) setActiveDepartment(match.department);
  };

  const switchRole = (role: StaffRole) => {
    const match =
      users.find((u) => u.role === role && u.active) ??
      (role === 'manager' ? users.find((u) => u.role === 'superadmin' && u.active) : undefined);
    if (match) setCurrentUserId(match.id);
  };

  const logout = () => {
    setCurrentUserId(null);
  };

  const getPatientCoverage = useCallback(
    (patientId: string) => coverages.find((c) => c.patientId === patientId),
    [coverages]
  );

  const getPatientBalance = useCallback(
    (patientId: string) => balances.find((b) => b.patientId === patientId)?.creditAmount ?? 0,
    [balances]
  );

  const getPatientLoan = useCallback(
    (patientId: string) => pasteurLoans.find((l) => l.patientId === patientId),
    [pasteurLoans]
  );

  const getVisitPayments = useCallback(
    (visitId: string) => payments.filter((p) => p.visitId === visitId),
    [payments]
  );

  const isPeriodClosed = useCallback(
    (yearMonth: string, branchId?: string) => {
      const targetBranch = branchId || activeBranchId;
      return closedPeriods.some(
        (cp) => cp.branchId === targetBranch && cp.yearMonth === yearMonth
      );
    },
    [closedPeriods, activeBranchId]
  );

  const inquireInsuranceByNationalId = useCallback(
    (nationalId: string): NationalIdInquiryResult => {
      const clean = toEnglishDigits(nationalId).replace(/[^\d]/g, '');
      const existingPatient = patients.find((p) => toEnglishDigits(p.nationalId) === clean);
      if (existingPatient) {
        const cov = coverages.find((c) => c.patientId === existingPatient.id);
        const loan = pasteurLoans.find((l) => l.patientId === existingPatient.id);
        const expired = cov?.validUntil ? cov.validUntil < CURRENT_SHAMSI_DATE : false;
        return {
          nationalId: clean,
          fullName: `${existingPatient.firstName} ${existingPatient.lastName}`,
          insurerName: cov?.insurerName ?? 'بیمه ندارد',
          insuranceType: cov?.insuranceType ?? 'آزاد',
          policyNumber: cov?.policyNumber ?? '—',
          active: !expired && !!cov && cov.insurerName !== 'بیمه ندارد' && cov.insurerName !== 'آزاد',
          franchisePercent: expired ? 100 : (cov?.franchisePercent ?? 100),
          ceilingAmount: cov?.ceilingAmount ?? 0,
          remainingCeiling: Math.max(0, (cov?.ceilingAmount ?? 0) - (cov?.consumedAmount ?? 0)),
          validUntil: cov?.validUntil || '—',
          supplementaryInsurer:
            existingPatient.supplementaryInsurances[0]?.insurerName !== 'ندارد'
              ? existingPatient.supplementaryInsurances[0]?.insurerName
              : undefined,
          pasteurLoanRemaining: loan ? Math.max(0, loan.allocatedAmount - loan.usedAmount) : 0,
        };
      }

      const directoryHit = SEED_NATIONAL_ID_DIRECTORY.find((d) => d.nationalId === clean);
      if (directoryHit) return directoryHit;

      const lastDigit = Number(clean.slice(-1) || '0');
      const simulatedInsurers = [
        { name: 'تأمین اجتماعی', type: 'اجباری (استعلام آنلاین)', franchise: 70, ceiling: 3000000 },
        { name: 'بیمه سلامت همگانی', type: 'ایرانیان فعال', franchise: 65, ceiling: 2200000 },
        { name: 'نیروهای مسلح', type: 'شاغلین', franchise: 60, ceiling: 4500000 },
      ];
      const chosen = simulatedInsurers[lastDigit % simulatedInsurers.length];
      return {
        nationalId: clean,
        fullName: 'مراجع استعلام‌شده آنلاین',
        insurerName: chosen.name,
        insuranceType: chosen.type,
        policyNumber: `152${clean.slice(0, 7)}`,
        active: true,
        franchisePercent: chosen.franchise,
        ceilingAmount: chosen.ceiling,
        remainingCeiling: Math.round(chosen.ceiling * 0.85),
        validUntil: '1405/12/29',
        supplementaryInsurer: lastDigit % 2 === 0 ? 'بیمه آسیا (تکمیلی)' : undefined,
        pasteurLoanRemaining: lastDigit % 2 === 0 ? 4000000 : 0,
      };
    },
    [patients, coverages, pasteurLoans]
  );

  const addPatient = (payload: NewPatientPayload) => {
    const branchId = payload.branchId || activeBranchId;
    const trimmedFile = payload.fileNumber.trim();
    if (!trimmedFile || !payload.firstName.trim() || !payload.lastName.trim()) {
      return { ok: false, error: 'شماره پرونده، نام و نام خانوادگی الزامی هستند.' };
    }

    const duplicate = patients.some(
      (p) =>
        p.branchId === branchId &&
        p.department === payload.department &&
        p.fileNumber === trimmedFile
    );
    if (duplicate) {
      return {
        ok: false,
        error: `شماره پرونده ${toPersianDigits(trimmedFile)} قبلاً در این شعبه و بخش ثبت شده است.`,
      };
    }

    const patientId = `p-${Date.now()}`;
    const newPatient: Patient = {
      id: patientId,
      branchId,
      department: payload.department,
      fileNumber: trimmedFile,
      firstName: payload.firstName.trim(),
      lastName: payload.lastName.trim(),
      nationalId: toEnglishDigits(payload.nationalId?.trim() || ''),
      mobile: toEnglishDigits(payload.mobile?.trim() || ''),
      homePhone: toEnglishDigits(payload.homePhone?.trim() || ''),
      address: payload.address?.trim() || '',
      occupation: payload.occupation?.trim() || '',
      isFamilyMember: Boolean(payload.isFamilyMember),
      guardianName:
        payload.guardianName.trim() || `${payload.firstName.trim()} ${payload.lastName.trim()}`,
      relation: payload.relation,
      openedOn: payload.openedOn.trim() || CURRENT_SHAMSI_DATE,
      kardexCreatedOn: payload.kardexCreatedOn?.trim() || CURRENT_SHAMSI_DATE,
      isNewKardex: Boolean(payload.isNewKardex),
      newKardexReason: payload.newKardexReason,
      referralSource: payload.referralSource || 'آشنایان',
      birthDate: payload.birthDate.trim(),
      installmentAllowed: payload.installmentAllowed,
      medicalHistory: createEmptyMedicalHistory(),
      supplementaryInsurances: [
        { insurerName: 'ندارد', ceilingAmount: 0, consumedAmount: 0, franchisePercent: 20, validUntil: '' },
        { insurerName: 'ندارد', ceilingAmount: 0, consumedAmount: 0, franchisePercent: 20, validUntil: '' },
      ],
      settlementSchedule: {
        patientDates: ['', '', ''],
        insuranceDates: ['', '', ''],
      },
      paymentModel: payload.paymentModel || 'cash',
      corporateOrgName: payload.corporateOrgName || '',
      kardexNotes: '',
      dischargeType: 'pending',
    };

    const newCoverage: Coverage = {
      id: `cov-${Date.now()}`,
      patientId,
      insurerName: payload.insurerName || 'بیمه ندارد',
      insuranceType: payload.insuranceType.trim() || 'عادی',
      policyNumber: payload.policyNumber.trim(),
      franchisePercent: Number.isFinite(payload.franchisePercent) ? payload.franchisePercent : 70,
      ceilingAmount: Math.max(0, Math.round(payload.ceilingAmount || 0)),
      consumedAmount: 0,
      validFrom: payload.validFrom.trim(),
      validUntil: payload.validUntil.trim(),
    };

    setPatients((prev) => [newPatient, ...prev]);
    setCoverages((prev) => [newCoverage, ...prev]);
    pushToast({
      type: 'success',
      title: `پرونده ${newPatient.firstName} ${newPatient.lastName} ایجاد شد`,
      message: `شماره پرونده: ${toPersianDigits(newPatient.fileNumber)}`,
    });
    return { ok: true, patient: newPatient };
  };

  const updatePatient = (patientId: string, patch: Partial<Patient>) => {
    setPatients((prev) => prev.map((p) => (p.id === patientId ? { ...p, ...patch } : p)));
  };

  const updatePatientMedicalHistory = (patientId: string, patch: Partial<MedicalHistory>) => {
    setPatients((prev) =>
      prev.map((p) =>
        p.id === patientId
          ? {
              ...p,
              medicalHistory: {
                ...p.medicalHistory,
                ...patch,
                conditions: patch.conditions
                  ? { ...p.medicalHistory.conditions, ...patch.conditions }
                  : p.medicalHistory.conditions,
              },
            }
          : p
      )
    );
  };

  const updatePatientCoverage = (
    patientId: string,
    patch: Partial<Omit<Coverage, 'id' | 'patientId'>>
  ) => {
    setCoverages((prev) => {
      const exists = prev.some((c) => c.patientId === patientId);
      if (!exists) {
        return [
          {
            id: `cov-${Date.now()}`,
            patientId,
            insurerName: patch.insurerName ?? 'آزاد',
            insuranceType: patch.insuranceType ?? 'عادی',
            policyNumber: patch.policyNumber ?? '',
            franchisePercent: patch.franchisePercent ?? 70,
            ceilingAmount: patch.ceilingAmount ?? 0,
            consumedAmount: patch.consumedAmount ?? 0,
            validFrom: patch.validFrom ?? CURRENT_SHAMSI_DATE,
            validUntil: patch.validUntil ?? '',
          },
          ...prev,
        ];
      }
      return prev.map((c) => (c.patientId === patientId ? { ...c, ...patch } : c));
    });
  };

  const setToothSurfaceCondition = (
    patientId: string,
    quadrant: ToothQuadrant,
    position: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8,
    surface: ToothSurface | 'ROOT',
    condition: ToothCondition,
    note?: string
  ) => {
    const toothCode = `${quadrant}-${position}`;
    setToothStates((prev) => {
      const patientMap = prev[patientId] ?? {};
      const existing: ToothSurfaceState = patientMap[toothCode] ?? {
        toothCode,
        quadrant,
        position,
        surfaces: { M: 'healthy', D: 'healthy', B: 'healthy', L: 'healthy', O: 'healthy' },
        rootCondition: 'healthy',
      };

      const nextRecord: ToothSurfaceState =
        surface === 'ROOT'
          ? {
              ...existing,
              rootCondition: condition,
              note: note !== undefined ? note : existing.note,
            }
          : {
              ...existing,
              surfaces: {
                ...existing.surfaces,
                [surface]: condition,
              },
              note: note !== undefined ? note : existing.note,
            };

      return {
        ...prev,
        [patientId]: {
          ...patientMap,
          [toothCode]: nextRecord,
        },
      };
    });
  };

  const addTreatmentPlanItem = (
    item: Omit<ToothTreatmentPlanItem, 'id' | 'branchId' | 'status'>
  ) => {
    const newItem: ToothTreatmentPlanItem = {
      ...item,
      id: `tp-${Date.now()}`,
      branchId: activeBranchId,
      status: 'planned',
    };
    setTreatmentPlans((prev) => [newItem, ...prev]);

    const surfacesToMark = item.surfaces.length > 0 ? item.surfaces : (['O'] as ToothSurface[]);
    for (const s of surfacesToMark) {
      setToothSurfaceCondition(
        item.patientId,
        item.quadrant,
        item.position,
        s,
        item.condition,
        item.notes
      );
    }
    if (item.condition === 'rct' || item.condition === 'implant' || item.condition === 'extract') {
      setToothSurfaceCondition(
        item.patientId,
        item.quadrant,
        item.position,
        'ROOT',
        item.condition,
        item.notes
      );
    }
    pushToast({
      type: 'success',
      title: `طرح درمان دندان ${item.toothCode} ثبت شد`,
      message: `${item.serviceTitle} — تخمین: ${formatToman(item.estimatedCost)} تومان`,
    });
  };

  const removeTreatmentPlanItem = (id: string) => {
    setTreatmentPlans((prev) => prev.filter((t) => t.id !== id));
  };

  const promotePlanToCompleted = (
    planId: string,
    options?: {
      assistantName?: string;
      hasLaboratory?: boolean;
      radiography?: boolean;
      consumablesCost?: number;
    }
  ) => {
    const plan = treatmentPlans.find((t) => t.id === planId);
    if (!plan) return;
    const cov = getPatientCoverage(plan.patientId);
    const hasLab =
      options?.hasLaboratory ??
      (plan.serviceTitle.includes('روکش') || plan.serviceTitle.includes('پروتز'));
    const hasRadio = options?.radiography ?? plan.condition === 'rct';
    const paFee = hasRadio ? resolveTariffAmount('srv-dn-pa', cov?.insurerName || 'آزاد', tariffs) : 0;
    const dentistFee = Math.round(plan.estimatedCost * 0.45);
    const consumablesCost = options?.consumablesCost ?? 0;
    const totalDue = plan.estimatedCost + consumablesCost + paFee;

    const newCompleted: CompletedDentalService = {
      id: `cd-${Date.now()}`,
      patientId: plan.patientId,
      branchId: activeBranchId,
      date: CURRENT_SHAMSI_DATE,
      shift: 'morning',
      systemLogged: true,
      dentistName: plan.dentistName,
      assistantName: options?.assistantName || 'سارا عباسی',
      toothCode: plan.toothCode,
      toothSurfaces: plan.surfaces,
      serviceId: plan.serviceId,
      serviceDescription: plan.serviceTitle,
      sessionsCount: 1,
      tariffAmount: plan.estimatedCost,
      dentistFee,
      consumablesCost,
      radiography: hasRadio,
      radiographyFee: paFee,
      radiographyNote: hasRadio ? 'گرافی پری‌اپیکال (PA) کنترلی' : '',
      hasLaboratory: hasLab,
      labStage: hasLab ? 'molded' : undefined,
      labName: hasLab ? 'لابراتوار دیجیتال پارس' : undefined,
      laboratoryNote: hasLab ? 'قالب‌گیری انجام شد — آماده ارسال به لابراتوار' : '',
      insurerName: cov?.insurerName || 'آزاد',
      insuranceNumber: cov?.policyNumber || '—',
      insuranceExpiry: cov?.validUntil || '—',
      bookletPage: '—',
      prescriptionDate: CURRENT_SHAMSI_DATE,
      insuranceRegistered: Boolean(cov && cov.insurerName !== 'آزاد' && cov.insurerName !== 'بیمه ندارد'),
      sentToInsurance: false,
      receivedAmount: 0,
      debtAmount: totalDue,
      notes: plan.notes || 'منتقل‌شده از طرح درمان چارت دندان',
    };

    setCompletedDentalServices((prev) => [newCompleted, ...prev]);
    setTreatmentPlans((prev) =>
      prev.map((t) => (t.id === planId ? { ...t, status: 'completed' } : t))
    );
    pushToast({
      type: 'success',
      title: `درمان دندان ${plan.toothCode} به جدول درمان‌های انجام‌شده منتقل شد`,
      message: hasLab ? 'به صورت خودکار در مرحله ۱ لابراتوار (قالب‌گیری‌شده) ثبت شد.' : undefined,
    });
  };

  const recordStockMovement = (payload: {
    branchId: string;
    warehouse: WarehouseType;
    itemId: string;
    type: 'in' | 'out';
    qty: number;
    unitCost?: number;
    reference: string;
    note?: string;
  }) => {
    const qty = Math.max(1, Math.round(payload.qty));
    const targetItem = warehouseItems.find(
      (i) => i.id === payload.itemId && i.warehouse === payload.warehouse
    );
    if (!targetItem) {
      return { ok: false, error: 'قلم انتخاب‌شده در این انبار یافت نشد.' };
    }
    if (payload.type === 'out' && targetItem.stock < qty) {
      return {
        ok: false,
        error: `موجودی انبار کافی نیست (موجودی فعلی: ${toPersianDigits(targetItem.stock)} ${targetItem.unit}).`,
      };
    }

    const nextStock = payload.type === 'in' ? targetItem.stock + qty : targetItem.stock - qty;
    setWarehouseItems((prev) =>
      prev.map((i) => (i.id === targetItem.id ? { ...i, stock: nextStock } : i))
    );

    const movement: StockMovement = {
      id: `sm-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      branchId: payload.branchId,
      warehouse: payload.warehouse,
      itemId: targetItem.id,
      itemName: targetItem.name,
      type: payload.type,
      qty,
      unitCost:
        payload.unitCost ??
        (payload.warehouse === 'dental'
          ? targetItem.purchasePrice
          : payload.type === 'in'
            ? targetItem.purchasePrice
            : targetItem.consumptionPrice),
      reference: payload.reference,
      shamsiDate: CURRENT_SHAMSI_DATE,
      shamsiTime: CURRENT_SHAMSI_TIME,
      createdByUserId: currentUser?.id ?? 'u-reception',
      note: payload.note,
    };
    setStockMovements((prev) => [movement, ...prev]);

    if (payload.type === 'out' && nextStock <= targetItem.minStock) {
      pushNotification({
        title: `هشدار کمبود موجودی (${payload.warehouse === 'emergency' ? 'انبار اورژانس' : 'انبار دندانپزشکی'})`,
        message: `موجودی «${targetItem.name}» به ${toPersianDigits(nextStock)} ${targetItem.unit} رسید.`,
        category: 'inventory',
        href: '/inventory',
      });
    }

    return { ok: true };
  };

  const addCompletedDentalService = (
    item: Omit<CompletedDentalService, 'id' | 'branchId'>,
    deductDentalItemId?: string
  ) => {
    const selectedItem = deductDentalItemId
      ? warehouseItems.find((w) => w.id === deductDentalItemId && w.warehouse === 'dental')
      : undefined;

    // Auto-calculate consumables cost from Dental Warehouse purchase price
    const autoConsumablesCost = selectedItem ? selectedItem.purchasePrice : item.consumablesCost || 0;
    // Auto-add PA radiograph tariff when radiography checkbox is enabled
    const autoRadiographyFee = item.radiography
      ? item.radiographyFee ?? resolveTariffAmount('srv-dn-pa', item.insurerName || 'آزاد', tariffs)
      : 0;
    const computedDebt = Math.max(
      0,
      item.tariffAmount + autoConsumablesCost + autoRadiographyFee - (item.receivedAmount || 0)
    );

    const record: CompletedDentalService = {
      ...item,
      id: `cd-${Date.now()}`,
      branchId: activeBranchId,
      shift: item.shift || 'morning',
      consumablesCost: autoConsumablesCost,
      selectedWarehouseItemId: selectedItem?.id,
      selectedWarehouseItemName: selectedItem?.name,
      radiographyFee: autoRadiographyFee,
      labStage: item.hasLaboratory ? item.labStage || 'molded' : undefined,
      labName: item.hasLaboratory ? item.labName || 'لابراتوار دیجیتال پارس' : undefined,
      sentToInsurance: false,
      debtAmount: computedDebt,
    };

    setCompletedDentalServices((prev) => [record, ...prev]);

    if (selectedItem) {
      recordStockMovement({
        branchId: activeBranchId,
        warehouse: 'dental',
        itemId: selectedItem.id,
        type: 'out',
        qty: 1,
        unitCost: selectedItem.purchasePrice,
        reference: `کاردکس دندانپزشکی (${item.toothCode})`,
        note: item.serviceDescription,
      });
    }

    const extras: string[] = [];
    if (selectedItem) extras.push(`ماده مصرفی (${formatToman(autoConsumablesCost)} تومان)`);
    if (item.radiography && autoRadiographyFee > 0)
      extras.push(`گرافی PA (${formatToman(autoRadiographyFee)} تومان)`);
    if (item.hasLaboratory) extras.push('ثبت خودکار در مرحله ۱ لابراتوار');

    pushToast({
      type: 'success',
      title: 'ردیف درمان انجام‌شده در کاردکس ثبت شد.',
      message: extras.length > 0 ? extras.join(' · ') : undefined,
    });
  };

  const toggleDentalServiceFlag = (
    id: string,
    field: 'hasLaboratory' | 'radiography' | 'insuranceRegistered' | 'systemLogged'
  ) => {
    setCompletedDentalServices((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        const nextVal = !row[field];
        if (field === 'hasLaboratory') {
          return {
            ...row,
            hasLaboratory: nextVal,
            labStage: nextVal ? row.labStage || 'molded' : undefined,
            labName: nextVal ? row.labName || 'لابراتوار دیجیتال پارس' : row.labName,
          };
        }
        if (field === 'radiography') {
          const paFee = nextVal
            ? resolveTariffAmount('srv-dn-pa', row.insurerName || 'آزاد', tariffs)
            : 0;
          return {
            ...row,
            radiography: nextVal,
            radiographyFee: paFee,
          };
        }
        return { ...row, [field]: nextVal };
      })
    );
  };

  const markDentalServiceSentToInsurance = (id: string, sent: boolean) => {
    if (currentUser?.role !== 'insurance_officer' && !isManagerRole(currentUser?.role)) {
      return {
        ok: false,
        error: 'علامت‌گذاری ارسال به بیمه فقط توسط «مسئول بیمه» یا «مدیر کل» مجاز است.',
      };
    }
    setCompletedDentalServices((prev) =>
      prev.map((row) =>
        row.id === id
          ? {
              ...row,
              sentToInsurance: sent,
              insuranceRegistered: sent ? true : row.insuranceRegistered,
              sentToInsuranceAt: sent ? CURRENT_SHAMSI_DATE : undefined,
              sentToInsuranceBy: sent ? currentUser?.displayName || 'مسئول بیمه' : undefined,
            }
          : row
      )
    );
    pushToast({
      type: 'success',
      title: sent ? 'ردیف با رنگ متمایز به‌عنوان «ارسال‌شده به بیمه» ثبت شد.' : 'وضعیت ارسال به بیمه لغو شد.',
    });
    return { ok: true };
  };

  const advanceLabStage = (completedServiceId: string, nextStage: LabStage, labName?: string) => {
    setCompletedDentalServices((prev) =>
      prev.map((row) => {
        if (row.id !== completedServiceId) return row;
        return {
          ...row,
          hasLaboratory: true,
          labStage: nextStage,
          labName: labName || row.labName || 'لابراتوار دیجیتال پارس',
          labSentDate:
            nextStage === 'sent_to_lab' ? row.labSentDate || CURRENT_SHAMSI_DATE : row.labSentDate,
          labReturnedDate:
            nextStage === 'returned_to_clinic'
              ? row.labReturnedDate || CURRENT_SHAMSI_DATE
              : row.labReturnedDate,
          labDeliveredDate:
            nextStage === 'delivered' ? CURRENT_SHAMSI_DATE : row.labDeliveredDate,
        };
      })
    );
    const stageToast: Record<LabStage, string> = {
      molded: 'وضعیت لابراتوار به «قالب‌گیری‌شده» بازگشت.',
      sent_to_lab: 'قالب به لابراتوار ارسال شد (انتقال به تب ارسال‌شده / بازگشت).',
      returned_to_clinic: 'محصول لابراتوار به کلینیک بازگشت و آماده تحویل به بیمار است.',
      delivered: 'پروتز/روکش به بیمار تحویل داده شد (انتقال به تب تحویل‌داده‌شده‌ها).',
    };
    pushToast({ type: 'success', title: stageToast[nextStage] });
    return { ok: true };
  };

  const addFollowUp = (item: Omit<FollowUpRecord, 'id'>) => {
    setFollowUps((prev) => [{ ...item, id: `fu-${Date.now()}` }, ...prev]);
    pushToast({ type: 'success', title: 'رکورد پیگیری (فالوآپ) ثبت شد.' });
  };

  const updateFollowUpResult = (id: string, result: string) => {
    setFollowUps((prev) => prev.map((f) => (f.id === id ? { ...f, result } : f)));
  };

  const deductPasteurLoan = (
    patientId: string,
    amount: number,
    description: string,
    visitId?: string
  ) => {
    const loan = pasteurLoans.find((l) => l.patientId === patientId);
    if (!loan || loan.status !== 'active') {
      return { ok: false, error: 'برای این بیمار اعتبار فعال وام پاستور پلاس یافت نشد.' };
    }
    const remaining = Math.max(0, loan.allocatedAmount - loan.usedAmount);
    if (amount <= 0 || amount > remaining) {
      return {
        ok: false,
        error: `مبلغ درخواستی از مانده وام پاستور پلاس (${formatToman(remaining)} تومان) بیشتر است.`,
      };
    }

    const nextUsed = loan.usedAmount + Math.round(amount);
    const remainingAfter = Math.max(0, loan.allocatedAmount - nextUsed);

    setPasteurLoans((prev) =>
      prev.map((l) =>
        l.id === loan.id
          ? {
              ...l,
              usedAmount: nextUsed,
              status: remainingAfter === 0 ? 'exhausted' : 'active',
            }
          : l
      )
    );

    const deduction: PasteurLoanDeduction = {
      id: `ld-${Date.now()}`,
      patientId,
      branchId: activeBranchId,
      visitId,
      amount: Math.round(amount),
      remainingAfter,
      description,
      shamsiDate: CURRENT_SHAMSI_DATE,
      shamsiTime: CURRENT_SHAMSI_TIME,
    };
    setLoanDeductions((prev) => [deduction, ...prev]);

    const patient = patients.find((p) => p.id === patientId);
    pushNotification({
      title: 'کسر خودکار از وام پاستور پلاس',
      message: `مبلغ ${formatToman(amount)} تومان از اعتبار ${patient ? `${patient.firstName} ${patient.lastName}` : 'بیمار'} کسر شد. مانده: ${formatToman(remainingAfter)} تومان.`,
      category: 'loan',
      href: '/dental',
    });

    return { ok: true };
  };

  const addWarehouseItem = (item: Omit<WarehouseItem, 'id'>) => {
    if (!item.name.trim() || !item.code.trim()) {
      return { ok: false, error: 'کد و نام کالا الزامی هستند.' };
    }
    const normalizedItem: WarehouseItem = {
      ...item,
      id: `wh-${Date.now()}`,
      consumptionPrice: item.warehouse === 'dental' ? item.purchasePrice : item.consumptionPrice,
    };
    setWarehouseItems((prev) => [normalizedItem, ...prev]);
    pushToast({ type: 'success', title: `قلم «${item.name}» به انبار اضافه شد.` });
    return { ok: true };
  };

  const createVisit = (payload: CreateVisitPayload) => {
    const branchId = payload.branchId || activeBranchId;
    const patient = patients.find((p) => p.id === payload.patientId);
    if (!patient) {
      return { ok: false, error: 'پرونده بیمار یافت نشد.' };
    }
    if (!payload.physicianName.trim()) {
      return { ok: false, error: 'انتخاب پزشک، دندانپزشک یا اپراتور الزامی است.' };
    }
    if (payload.lines.length === 0) {
      return { ok: false, error: 'حداقل یک خدمت باید به قبض اضافه شود.' };
    }

    const coverage = coverages.find((c) => c.patientId === patient.id);
    const guard = validateCoverageSubmission(payload.insurerName, coverage, payload.shamsiDate);
    if (!guard.allowed) {
      return { ok: false, error: guard.errorMessage };
    }

    // Validate Supplementary Insurance Ceiling & Expiry
    let matchedSupIdx = -1;
    if (payload.supplementaryInsurer && payload.supplementaryInsurer !== 'ندارد') {
      matchedSupIdx = patient.supplementaryInsurances.findIndex(
        (s) => s.insurerName === payload.supplementaryInsurer
      );
      if (matchedSupIdx >= 0) {
        const slot = patient.supplementaryInsurances[matchedSupIdx];
        const supCheck = calculateSupplementaryShare(
          payload.supplementaryShare || 1,
          slot,
          payload.shamsiDate
        );
        if ((payload.supplementaryShare ?? 0) > 0 && (supCheck.isCeilingExhausted || supCheck.isExpired)) {
          return {
            ok: false,
            error:
              supCheck.errorMessage ||
              `امکان تسویه با بیمه تکمیلی «${slot.insurerName}» وجود ندارد.`,
          };
        }
        if (
          slot.ceilingAmount > 0 &&
          (payload.supplementaryShare ?? 0) > supCheck.remainingCeiling
        ) {
          return {
            ok: false,
            error: `سهم بیمه تکمیلی از مانده سقف تعهد (${formatToman(supCheck.remainingCeiling)} تومان) بیشتر است.`,
          };
        }
      }
    }

    // Validate Pasteur Plus loan payment ceiling BEFORE committing
    const loanPayTotal = payload.payments
      .filter((p) => p.method === 'pasteur_plus')
      .reduce((sum, p) => sum + p.amount, 0);
    if (loanPayTotal > 0) {
      const loan = pasteurLoans.find((l) => l.patientId === patient.id);
      const remaining = loan ? Math.max(0, loan.allocatedAmount - loan.usedAmount) : 0;
      if (!loan || loan.status !== 'active' || loanPayTotal > remaining) {
        return {
          ok: false,
          error: `اعتبار وام پاستور پلاس کافی نیست. مانده قابل استفاده: ${formatToman(remaining)} تومان`,
        };
      }
    }

    for (const pay of payload.payments) {
      if (pay.method === 'refund' && !pay.reason?.trim()) {
        return { ok: false, error: 'برای ثبت عودت وجه، وارد کردن علت عودت الزامی است.' };
      }
      if (pay.method === 'check' && (!pay.checkNumber?.trim() || !pay.checkDueOn?.trim())) {
        return { ok: false, error: 'برای پرداخت چکی، شماره چک و تاریخ سررسید الزامی است.' };
      }
    }

    // Emergency Equipment & Drug segregated warehouse validation
    const emergencyDeductions: Array<{ item: WarehouseItem; qty: number }> = [];
    if (payload.department === 'emergency') {
      for (const line of payload.lines) {
        const srv = services.find((s) => s.id === line.serviceId);
        if (srv?.emergencyCategory === 'equipment_drug') {
          const whItem =
            warehouseItems.find(
              (w) =>
                w.branchId === branchId &&
                w.warehouse === 'emergency' &&
                (w.id === srv.linkedWarehouseItemId || w.linkedServiceId === srv.id)
            ) ??
            warehouseItems.find(
              (w) =>
                w.warehouse === 'emergency' &&
                (w.id === srv.linkedWarehouseItemId || w.linkedServiceId === srv.id)
            );
          if (whItem) {
            if (whItem.stock < line.qty) {
              return {
                ok: false,
                error: `موجودی «${whItem.name}» در انبار اورژانس کافی نیست (موجودی: ${toPersianDigits(whItem.stock)}).`,
              };
            }
            emergencyDeductions.push({ item: whItem, qty: line.qty });
          }
        }
      }
    }

    const maxSerial = visits.reduce((acc, v) => {
      const n = parseInt(v.receiptSerial, 10) || 337028;
      return Math.max(acc, n);
    }, 337028);
    const nextSerial = String(maxSerial + 1);

    const sameDayTurns = visits.filter(
      (v) =>
        v.branchId === branchId &&
        v.department === payload.department &&
        v.shamsiDate === payload.shamsiDate
    ).length;

    const visitId = `v-${nextSerial}`;
    const shamsiDate = payload.shamsiDate || CURRENT_SHAMSI_DATE;
    const shamsiTime = payload.shamsiTime || CURRENT_SHAMSI_TIME;
    const dischargeType: DischargeType =
      payload.dischargeType ??
      (payload.insurerName === 'آزاد' || payload.insurerName === 'بیمه ندارد'
        ? 'free'
        : 'insured');

    const consumablesTotal = payload.lines.reduce(
      (sum, l) => sum + (l.consumablesCost ?? 0),
      0
    );

    const totalDiscount = payload.lines.reduce((s, l) => s + l.discountAmount, 0);
    const dentistPct = payload.dentistDiscountPercent ?? (payload.department === 'dental' ? 50 : 0);
    const clinicPct = payload.clinicDiscountPercent ?? (payload.department === 'dental' ? 100 - dentistPct : 100);
    const dentistDiscAmt =
      payload.dentistDiscountAmount ?? Math.round(totalDiscount * (dentistPct / 100));
    const clinicDiscAmt =
      payload.clinicDiscountAmount ?? Math.max(0, totalDiscount - dentistDiscAmt);

    const newVisit: Visit = {
      id: visitId,
      branchId,
      shift: payload.shift || 'evening',
      receiptSerial: nextSerial,
      turnNumber: sameDayTurns + 1,
      patientId: patient.id,
      department: payload.department,
      physicianName: payload.physicianName,
      visitTypeId: payload.visitTypeId,
      insurerName: payload.insurerName || 'آزاد',
      supplementaryInsurer: payload.supplementaryInsurer || 'ندارد',
      supplementaryShare: payload.supplementaryShare || 0,
      policyNumberSnapshot: coverage?.policyNumber || '',
      policyDateSnapshot: shamsiDate,
      policyValidUntilSnap: coverage?.validUntil || '',
      status: 'final',
      dischargeType,
      createdByUserId: currentUser?.id ?? 'u-reception',
      openedAt: new Date().toISOString(),
      shamsiDate,
      shamsiTime,
      shamsiLabel: `${toPersianDigits(shamsiDate)} - ${toPersianDigits(shamsiTime)}`,
      lines: payload.lines,
      consumablesTotal,
      dentistDiscountPercent: totalDiscount > 0 ? dentistPct : undefined,
      clinicDiscountPercent: totalDiscount > 0 ? clinicPct : undefined,
      dentistDiscountAmount: totalDiscount > 0 ? dentistDiscAmt : undefined,
      clinicDiscountAmount: totalDiscount > 0 ? clinicDiscAmt : undefined,
    };

    const newPayments: Payment[] = payload.payments
      .filter((p) => p.amount > 0)
      .map((p, idx) => ({
        id: `pay-${nextSerial}-${idx + 1}`,
        branchId,
        visitId,
        method: p.method,
        amount: Math.round(p.amount),
        checkNumber: p.checkNumber?.trim(),
        checkDueOn: p.checkDueOn?.trim(),
        refCode: p.refCode?.trim(),
        reason: p.reason?.trim(),
        shamsiDate,
        shamsiTime: `${shamsiTime}:00`,
        createdByUserId: currentUser?.id ?? 'u-reception',
      }));

    const creditAdded = newPayments
      .filter((p) => p.method === 'credit')
      .reduce((sum, p) => sum + p.amount, 0);

    const orgConsumed = payload.lines.reduce((sum, l) => sum + l.orgShare, 0);

    setVisits((prev) => [newVisit, ...prev]);
    setPayments((prev) => [...newPayments, ...prev]);
    setPatients((prev) =>
      prev.map((p) => {
        if (p.id !== patient.id) return p;
        const nextSup = [...p.supplementaryInsurances] as Patient['supplementaryInsurances'];
        if (matchedSupIdx >= 0 && (payload.supplementaryShare ?? 0) > 0) {
          nextSup[matchedSupIdx] = {
            ...nextSup[matchedSupIdx],
            consumedAmount:
              (nextSup[matchedSupIdx].consumedAmount || 0) +
              Math.round(payload.supplementaryShare || 0),
          };
        }
        return { ...p, dischargeType, supplementaryInsurances: nextSup };
      })
    );

    if (loanPayTotal > 0) {
      deductPasteurLoan(
        patient.id,
        loanPayTotal,
        `تسویه قبض شماره ${toPersianDigits(nextSerial)}`,
        visitId
      );
    }

    for (const ded of emergencyDeductions) {
      recordStockMovement({
        branchId: ded.item.branchId,
        warehouse: 'emergency',
        itemId: ded.item.id,
        type: 'out',
        qty: ded.qty,
        reference: `قبض اورژانس ${toPersianDigits(nextSerial)}`,
        note: `کسر خودکار بابت بیمار ${patient.firstName} ${patient.lastName}`,
      });
    }

    if (creditAdded > 0) {
      setBalances((prev) => {
        const exists = prev.find((b) => b.patientId === patient.id);
        if (exists) {
          return prev.map((b) =>
            b.patientId === patient.id
              ? { ...b, creditAmount: b.creditAmount + creditAdded }
              : b
          );
        }
        return [...prev, { patientId: patient.id, creditAmount: creditAdded }];
      });
    }

    if (orgConsumed > 0 && coverage) {
      setCoverages((prev) =>
        prev.map((c) =>
          c.id === coverage.id
            ? { ...c, consumedAmount: c.consumedAmount + orgConsumed }
            : c
        )
      );
    }

    pushToast({
      type: 'success',
      title: `قبض شماره ${toPersianDigits(nextSerial)} صادر شد`,
      message:
        emergencyDeductions.length > 0
          ? 'موجودی تجهیزات و داروها به‌صورت خودکار از انبار اورژانس کسر گردید.'
          : loanPayTotal > 0
            ? `مبلغ ${formatToman(loanPayTotal)} تومان از وام پاستور پلاس کسر شد.`
            : 'تراکنش با موفقیت در صندوق ثبت شد.',
    });

    return { ok: true, visit: newVisit };
  };

  const setPatientDischarge = (patientId: string, dischargeType: DischargeType) => {
    setPatients((prev) =>
      prev.map((p) => (p.id === patientId ? { ...p, dischargeType } : p))
    );
    pushToast({
      type: 'success',
      title:
        dischargeType === 'free'
          ? 'ترخیص آزاد برای بیمار ثبت شد.'
          : dischargeType === 'insured'
            ? 'ترخیص بیمه‌ای برای بیمار ثبت شد.'
            : 'وضعیت بیمار به «در حال درمان» تغییر یافت.',
    });
  };

  const updateFinalizedVisit = (payload: UpdateFinalizedVisitPayload) => {
    if (!isManagerRole(currentUser?.role)) {
      return { ok: false, error: 'ویرایش قبض نهایی‌شده فقط در اختیار مدیریت است.' };
    }
    const target = visits.find((v) => v.id === payload.visitId);
    if (!target) return { ok: false, error: 'قبض مورد نظر یافت نشد.' };
    if (target.status === 'void') {
      return { ok: false, error: 'قبض ابطال‌شده قابل ویرایش نیست.' };
    }
    if (payload.lines.length === 0) {
      return { ok: false, error: 'قبض باید حداقل یک ردیف خدمت داشته باشد.' };
    }

    setVisits((prev) =>
      prev.map((v) =>
        v.id === payload.visitId
          ? {
              ...v,
              physicianName: payload.physicianName,
              visitTypeId: payload.visitTypeId,
              lines: payload.lines,
              printedTotalOverride: undefined,
            }
          : v
      )
    );
    return { ok: true };
  };

  const voidVisit = (visitId: string, voidReasonId: string) => {
    if (!isManagerRole(currentUser?.role)) {
      return { ok: false, error: 'ابطال قبض فقط توسط مدیریت مجاز است.' };
    }
    const reason = voidReasons.find((r) => r.id === voidReasonId && r.active);
    if (!reason) {
      return { ok: false, error: 'لطفاً یک علت ابطال معتبر و فعال انتخاب کنید.' };
    }
    const visit = visits.find((v) => v.id === visitId);
    if (!visit) return { ok: false, error: 'قبض یافت نشد.' };
    if (visit.status === 'void') return { ok: false, error: 'این قبض قبلاً ابطال شده است.' };

    const creditOnVisit = payments
      .filter((p) => p.visitId === visitId && p.method === 'credit')
      .reduce((sum, p) => sum + p.amount, 0);

    setVisits((prev) =>
      prev.map((v) =>
        v.id === visitId ? { ...v, status: 'void', voidReasonId } : v
      )
    );

    if (creditOnVisit > 0) {
      setBalances((prev) =>
        prev.map((b) =>
          b.patientId === visit.patientId
            ? { ...b, creditAmount: Math.max(0, b.creditAmount - creditOnVisit) }
            : b
        )
      );
    }

    pushToast({ type: 'warning', title: `قبض ${toPersianDigits(visit.receiptSerial)} ابطال شد.` });
    return { ok: true };
  };

  const settlePatientCredit = (
    patientId: string,
    amount: number,
    method: Exclude<PaymentMethod, 'credit' | 'refund' | 'insurance'>,
    refCode?: string
  ) => {
    const currentDebt = getPatientBalance(patientId);
    if (amount <= 0 || amount > currentDebt) {
      return { ok: false, error: 'مبلغ تسویه باید بین ۱ تومان تا سقف مانده بدهی باشد.' };
    }

    if (method === 'pasteur_plus') {
      const res = deductPasteurLoan(patientId, amount, 'تسویه مانده بدهی/نسیه پرونده');
      if (!res.ok) return res;
    }

    const latestVisit = visits.find((v) => v.patientId === patientId && v.status === 'final');
    const visitId = latestVisit?.id ?? visits[0]?.id ?? 'v-337024';

    const settlementPayment: Payment = {
      id: `pay-settle-${Date.now()}`,
      branchId: activeBranchId,
      visitId,
      method,
      amount: Math.round(amount),
      refCode: refCode?.trim() || 'تسویه نسیه',
      reason: 'تسویه مانده بدهی پرونده',
      shamsiDate: CURRENT_SHAMSI_DATE,
      shamsiTime: `${CURRENT_SHAMSI_TIME}:00`,
      createdByUserId: currentUser?.id ?? 'u-reception',
    };

    setPayments((prev) => [settlementPayment, ...prev]);
    setBalances((prev) =>
      prev.map((b) =>
        b.patientId === patientId
          ? { ...b, creditAmount: Math.max(0, b.creditAmount - Math.round(amount)) }
          : b
      )
    );
    pushToast({
      type: 'success',
      title: `مبلغ ${formatToman(amount)} تومان از بدهی پرونده تسویه شد.`,
    });
    return { ok: true };
  };

  const addService = (payload: {
    department: Department;
    emergencyCategory?: EmergencyCategory;
    code: string;
    title: string;
    freePrice: number;
    insuredPrice: number;
    linkedWarehouseItemId?: string;
  }) => {
    if (!payload.code.trim() || !payload.title.trim()) {
      return { ok: false, error: 'کد و عنوان خدمت الزامی هستند.' };
    }
    const groupMap: Record<Department, string> = {
      emergency:
        payload.emergencyCategory === 'gp_visit'
          ? 'sg-1'
          : payload.emergencyCategory === 'equipment_drug'
            ? 'sg-3'
            : 'sg-2',
      dental: 'sg-5',
      laser: 'sg-6',
      specialists: 'sg-7',
    };
    const newSrv: Service = {
      id: `srv-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      groupId: groupMap[payload.department],
      department: payload.department,
      emergencyCategory: payload.emergencyCategory,
      code: payload.code.trim(),
      title: payload.title.trim(),
      linkedWarehouseItemId: payload.linkedWarehouseItemId,
    };
    setServices((prev) => [newSrv, ...prev]);

    const maxNum = tariffs.reduce((acc, t) => Math.max(acc, t.numericId), 400);
    const newTariffs: Tariff[] = [
      {
        id: `trf-${newSrv.id}-آزاد`,
        numericId: maxNum + 1,
        serviceId: newSrv.id,
        insurerName: 'آزاد',
        amount: Math.max(0, Math.round(payload.freePrice)),
        title: 'تعرفه سال ۱۴۰۵',
        isoCode: newSrv.code,
      },
      {
        id: `trf-${newSrv.id}-تأمین اجتماعی`,
        numericId: maxNum + 2,
        serviceId: newSrv.id,
        insurerName: 'تأمین اجتماعی',
        amount: Math.max(0, Math.round(payload.insuredPrice)),
        title: 'تعرفه سال ۱۴۰۵',
        isoCode: newSrv.code,
      },
    ];
    setTariffs((prev) => [...newTariffs, ...prev]);
    return { ok: true, service: newSrv };
  };

  const importEmergencyServicesBulk = (
    rows: Array<{
      code: string;
      title: string;
      category: EmergencyCategory;
      freePrice: number;
      insuredPrice: number;
    }>
  ) => {
    let added = 0;
    const nextServices: Service[] = [];
    const nextTariffs: Tariff[] = [];
    let seq = tariffs.reduce((acc, t) => Math.max(acc, t.numericId), 600);

    for (const r of rows) {
      if (!r.title.trim()) continue;
      const srvId = `srv-imp-${Date.now()}-${added}`;
      const code = r.code.trim() || String(170 + added);
      nextServices.push({
        id: srvId,
        groupId: r.category === 'gp_visit' ? 'sg-1' : r.category === 'equipment_drug' ? 'sg-3' : 'sg-2',
        department: 'emergency',
        emergencyCategory: r.category,
        code,
        title: r.title.trim(),
      });
      nextTariffs.push(
        {
          id: `trf-${srvId}-آزاد`,
          numericId: ++seq,
          serviceId: srvId,
          insurerName: 'آزاد',
          amount: Math.max(0, Math.round(r.freePrice)),
          title: 'ایمپورت اکسل ۱۴۰۵',
          isoCode: code,
        },
        {
          id: `trf-${srvId}-تأمین اجتماعی`,
          numericId: ++seq,
          serviceId: srvId,
          insurerName: 'تأمین اجتماعی',
          amount: Math.max(0, Math.round(r.insuredPrice)),
          title: 'ایمپورت اکسل ۱۴۰۵',
          isoCode: code,
        }
      );
      added++;
    }

    if (added > 0) {
      setServices((prev) => [...nextServices, ...prev]);
      setTariffs((prev) => [...nextTariffs, ...prev]);
      pushToast({
        type: 'success',
        title: `${toPersianDigits(added)} خدمت از فایل اکسل به بخش اورژانس اضافه شد.`,
      });
    }
    return added;
  };

  const importInsurerTariffsBulk = (
    insurerName: string,
    rows: Array<{ serviceCodeOrTitle: string; amount: number; isoCode?: string }>
  ) => {
    let upserted = 0;
    let seq = tariffs.reduce((acc, t) => Math.max(acc, t.numericId), 800);
    setTariffs((prev) => {
      const next = [...prev];
      for (const r of rows) {
        const key = r.serviceCodeOrTitle.trim();
        if (!key || !Number.isFinite(r.amount) || r.amount < 0) continue;
        const matchedSrv = services.find(
          (s) =>
            s.code === toEnglishDigits(key) ||
            s.title.includes(key) ||
            key.includes(s.title)
        );
        if (!matchedSrv) continue;
        const existingIdx = next.findIndex(
          (t) => t.serviceId === matchedSrv.id && t.insurerName === insurerName
        );
        if (existingIdx >= 0) {
          next[existingIdx] = {
            ...next[existingIdx],
            amount: Math.round(r.amount),
            title: `تعرفه اختصاصی ${insurerName} (ایمپورت اکسل)`,
            isoCode: r.isoCode || next[existingIdx].isoCode,
          };
        } else {
          next.unshift({
            id: `trf-${matchedSrv.id}-${insurerName}-${++seq}`,
            numericId: seq,
            serviceId: matchedSrv.id,
            insurerName,
            amount: Math.round(r.amount),
            title: `تعرفه اختصاصی ${insurerName} (ایمپورت اکسل)`,
            isoCode: r.isoCode || matchedSrv.code,
          });
        }
        upserted++;
      }
      return next;
    });
    if (upserted > 0) {
      pushToast({
        type: 'success',
        title: `${toPersianDigits(upserted)} تعرفه اختصاصی برای «${insurerName}» بارگذاری شد.`,
      });
    }
    return upserted;
  };

  const upsertTariff = (item: Omit<Tariff, 'id' | 'numericId'> & { id?: string }) => {
    if (!isManagerRole(currentUser?.role)) {
      return { ok: false, error: 'افزودن یا ویرایش تعرفه فقط برای مدیریت مجاز است.' };
    }
    if (item.amount < 0) {
      return { ok: false, error: 'مبلغ تعرفه نمی‌تواند منفی باشد.' };
    }
    if (item.id) {
      setTariffs((prev) =>
        prev.map((t) =>
          t.id === item.id
            ? {
                ...t,
                serviceId: item.serviceId,
                insurerName: item.insurerName,
                amount: Math.round(item.amount),
                title: item.title,
                isoCode: item.isoCode,
              }
            : t
        )
      );
      return { ok: true };
    }

    const exists = tariffs.find(
      (t) => t.serviceId === item.serviceId && t.insurerName === item.insurerName
    );
    if (exists) {
      setTariffs((prev) =>
        prev.map((t) =>
          t.id === exists.id
            ? {
                ...t,
                amount: Math.round(item.amount),
                title: item.title,
                isoCode: item.isoCode,
              }
            : t
        )
      );
      return { ok: true };
    }

    const maxNum = tariffs.reduce((acc, t) => Math.max(acc, t.numericId), 100);
    setTariffs((prev) => [
      {
        id: `trf-${Date.now()}`,
        numericId: maxNum + 1,
        serviceId: item.serviceId,
        insurerName: item.insurerName,
        amount: Math.round(item.amount),
        title: item.title || 'تعرفه سال ۱۴۰۵',
        isoCode: item.isoCode,
      },
      ...prev,
    ]);
    return { ok: true };
  };

  const deleteTariff = (tariffId: string) => {
    if (!isManagerRole(currentUser?.role)) {
      return { ok: false, error: 'حذف تعرفه فقط برای مدیریت مجاز است.' };
    }
    setTariffs((prev) => prev.filter((t) => t.id !== tariffId));
    return { ok: true };
  };

  const upsertInsuranceCompany = (item: Omit<InsuranceCompany, 'id'> & { id?: string }) => {
    if (!item.name.trim()) return { ok: false, error: 'نام شرکت بیمه الزامی است.' };
    if (item.id) {
      setInsuranceCompanies((prev) =>
        prev.map((c) => (c.id === item.id ? { ...c, ...item, id: c.id } : c))
      );
      return { ok: true };
    }
    setInsuranceCompanies((prev) => [{ ...item, id: `ins-${Date.now()}` }, ...prev]);
    return { ok: true };
  };

  const toggleInsuranceCompany = (id: string) => {
    setInsuranceCompanies((prev) =>
      prev.map((c) => (c.id === id ? { ...c, active: !c.active } : c))
    );
  };

  const updateVisitTypePercent = (visitTypeId: string, discountPercent: number) => {
    if (!isManagerRole(currentUser?.role)) {
      return { ok: false, error: 'ویرایش درصد تخفیف فقط در اختیار مدیریت است.' };
    }
    const clamped = Math.max(0, Math.min(100, Math.round(discountPercent)));
    setVisitTypes((prev) =>
      prev.map((vt) => (vt.id === visitTypeId ? { ...vt, discountPercent: clamped } : vt))
    );
    return { ok: true };
  };

  const upsertProfessionalDiscount = (
    item: Omit<VisitTypeDiscount, 'id'> & { id?: string }
  ) => {
    if (!isManagerRole(currentUser?.role)) {
      return { ok: false, error: 'ثبت تخفیف حرفه‌ای فقط برای مدیریت مجاز است.' };
    }
    const clamped = Math.max(0, Math.min(100, Math.round(item.discountPercent)));
    const existing = visitTypeDiscounts.find(
      (d) =>
        d.visitTypeId === item.visitTypeId &&
        d.serviceId === item.serviceId &&
        d.insurerName === item.insurerName
    );
    if (existing) {
      setVisitTypeDiscounts((prev) =>
        prev.map((d) => (d.id === existing.id ? { ...d, discountPercent: clamped } : d))
      );
      return { ok: true };
    }
    setVisitTypeDiscounts((prev) => [
      {
        id: `vtd-${Date.now()}`,
        visitTypeId: item.visitTypeId,
        serviceId: item.serviceId,
        insurerName: item.insurerName,
        discountPercent: clamped,
      },
      ...prev,
    ]);
    return { ok: true };
  };

  const deleteProfessionalDiscount = (id: string) => {
    if (!isManagerRole(currentUser?.role)) {
      return { ok: false, error: 'حذف قاعده تخفیف فقط برای مدیریت مجاز است.' };
    }
    setVisitTypeDiscounts((prev) => prev.filter((d) => d.id !== id));
    return { ok: true };
  };

  const upsertCommissionRule = (item: Omit<CommissionRule, 'id'> & { id?: string }) => {
    if (!item.personnelName.trim()) {
      return { ok: false, error: 'نام پزشک یا پرسنل الزامی است.' };
    }
    if (item.id) {
      setCommissionRules((prev) =>
        prev.map((c) => (c.id === item.id ? { ...c, ...item, id: c.id } : c))
      );
      return { ok: true };
    }
    setCommissionRules((prev) => [{ ...item, id: `com-${Date.now()}` }, ...prev]);
    pushToast({ type: 'success', title: 'قانون پورسانت ذخیره شد.' });
    return { ok: true };
  };

  const deleteCommissionRule = (id: string) => {
    setCommissionRules((prev) => prev.filter((c) => c.id !== id));
  };

  const upsertVoidReason = (item: Omit<VoidReason, 'id'> & { id?: string }) => {
    if (!isManagerRole(currentUser?.role)) {
      return { ok: false, error: 'مدیریت علت‌های ابطال فقط برای مدیریت مجاز است.' };
    }
    if (!item.code.trim() || !item.title.trim()) {
      return { ok: false, error: 'کد و عنوان علت ابطال الزامی هستند.' };
    }
    if (item.id) {
      setVoidReasons((prev) =>
        prev.map((r) =>
          r.id === item.id
            ? { ...r, code: item.code.trim(), title: item.title.trim(), active: item.active }
            : r
        )
      );
      return { ok: true };
    }
    setVoidReasons((prev) => [
      ...prev,
      {
        id: `vr-${Date.now()}`,
        code: item.code.trim(),
        title: item.title.trim(),
        active: item.active,
      },
    ]);
    return { ok: true };
  };

  const toggleVoidReason = (id: string) => {
    if (!isManagerRole(currentUser?.role)) return;
    setVoidReasons((prev) =>
      prev.map((r) => (r.id === id ? { ...r, active: !r.active } : r))
    );
  };

  const addStaffUser = (payload: {
    displayName: string;
    username?: string;
    password?: string;
    role: StaffRole;
    branchIds?: string[];
    department?: Department;
  }) => {
    if (!isManagerRole(currentUser?.role)) {
      return { ok: false, error: 'افزودن کاربر فقط در اختیار مدیریت است.' };
    }
    if (!payload.displayName.trim()) {
      return { ok: false, error: 'نام کاربر را وارد کنید.' };
    }
    const username =
      payload.username?.trim().toLowerCase() || `user${users.length + 1}`;
    if (users.some((u) => u.username.toLowerCase() === username)) {
      return { ok: false, error: 'این نام کاربری قبلاً ثبت شده است.' };
    }
    setUsers((prev) => [
      ...prev,
      {
        id: `u-${Date.now()}`,
        username,
        password: payload.password?.trim() || '123',
        displayName: payload.displayName.trim(),
        role: payload.role,
        branchIds:
          payload.branchIds && payload.branchIds.length > 0 ? payload.branchIds : [activeBranchId],
        department: payload.department,
        active: true,
      },
    ]);
    pushToast({ type: 'success', title: `کاربر «${payload.displayName}» ثبت شد.` });
    return { ok: true };
  };

  const updateStaffUserBranches = (userId: string, branchIds: string[]) => {
    if (branchIds.length === 0) return;
    setUsers((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, branchIds } : u))
    );
  };

  const toggleStaffUser = (id: string) => {
    if (!isManagerRole(currentUser?.role)) return;
    setUsers((prev) =>
      prev.map((u) => (u.id === id ? { ...u, active: !u.active } : u))
    );
  };

  // ============================================================
  // 6-Tab Comprehensive Clinic Accounting Mutations
  // ============================================================

  const canWriteAccounting =
    isManagerRole(currentUser?.role) || currentUser?.role === 'accountant';

  const addAccountingTransaction = (
    tx: Omit<AccountingTransaction, 'id' | 'branchId' | 'createdByUserId' | 'createdByName'>
  ) => {
    if (!canWriteAccounting) {
      return { ok: false, error: 'دسترسی شما در حسابداری فقط خواندنی (مشاهده‌کننده) است.' };
    }
    if (!tx.amount || tx.amount <= 0) {
      return { ok: false, error: 'مبلغ تراکنش باید بزرگ‌تر از صفر باشد.' };
    }
    const ym = getShamsiYearMonth(tx.shamsiDate);
    if (ym && isPeriodClosed(ym, activeBranchId)) {
      return {
        ok: false,
        error: `دوره مالی ${toPersianDigits(ym)} بسته شده است. امکان ثبت سند جدید در این ماه وجود ندارد.`,
      };
    }
    const cleanReceipt = tx.receiptCode.trim();
    if (
      cleanReceipt &&
      accountingTransactions.some(
        (t) => t.branchId === activeBranchId && t.receiptCode.trim() === cleanReceipt
      )
    ) {
      return {
        ok: false,
        error: `شماره پیگیری / رسید «${cleanReceipt}» تکراری است و قبلاً ثبت شده است.`,
      };
    }

    const created: AccountingTransaction = {
      ...tx,
      id: `at-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      branchId: activeBranchId,
      amount: Math.round(tx.amount),
      receiptCode: cleanReceipt || `DOC-${Date.now().toString().slice(-5)}`,
      createdByUserId: currentUser?.id ?? 'u-accountant',
      createdByName: currentUser?.displayName ?? 'حسابدار',
    };
    setAccountingTransactions((prev) => [created, ...prev]);
    pushAuditLog(
      tx.kind === 'income' ? 'ثبت ورودی' : 'ثبت مخارج',
      tx.kind === 'income' ? 'ورودی' : 'مخارج',
      created.receiptCode,
      `${tx.description || 'سند جدید'} — ${formatToman(created.amount)} تومان`
    );
    pushToast({
      type: 'success',
      title: tx.kind === 'income' ? 'سند ورودی با موفقیت ثبت شد.' : 'سند مخارج با موفقیت ثبت شد.',
    });
    return { ok: true };
  };

  const updateAccountingTransaction = (id: string, patch: Partial<AccountingTransaction>) => {
    if (!canWriteAccounting) {
      return { ok: false, error: 'دسترسی شما فقط خواندنی است.' };
    }
    const target = accountingTransactions.find((t) => t.id === id);
    if (!target) return { ok: false, error: 'تراکنش یافت نشد.' };
    const ym = getShamsiYearMonth(patch.shamsiDate || target.shamsiDate);
    if (ym && isPeriodClosed(ym, target.branchId)) {
      return {
        ok: false,
        error: `دوره مالی ${toPersianDigits(ym)} قفل شده و قابل ویرایش نیست.`,
      };
    }
    setAccountingTransactions((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...patch, id: t.id } : t))
    );
    pushAuditLog(
      'ویرایش سند',
      target.kind === 'income' ? 'ورودی' : 'مخارج',
      target.receiptCode,
      `به‌روزرسانی توضیحات/دسته‌بندی سند ${target.receiptCode}`
    );
    pushToast({ type: 'success', title: 'تغییرات سند ذخیره شد.' });
    return { ok: true };
  };

  const requestOrExecuteDeleteTransaction = (id: string, reason: string) => {
    if (!canWriteAccounting) {
      return { ok: false, error: 'دسترسی شما فقط خواندنی است.' };
    }
    const target = accountingTransactions.find((t) => t.id === id);
    if (!target) return { ok: false, error: 'سند یافت نشد.' };
    const ym = getShamsiYearMonth(target.shamsiDate);
    if (ym && isPeriodClosed(ym, target.branchId)) {
      return {
        ok: false,
        error: `دوره مالی ${toPersianDigits(ym)} بسته شده است و امکان حذف وجود ندارد.`,
      };
    }

    if (isManagerRole(currentUser?.role)) {
      setAccountingTransactions((prev) => prev.filter((t) => t.id !== id));
      pushAuditLog(
        'حذف مستقیم سند',
        target.kind === 'income' ? 'ورودی' : 'مخارج',
        target.receiptCode,
        `حذف سند به مبلغ ${formatToman(target.amount)} تومان (${reason || 'تأیید مدیریت'})`
      );
      pushToast({ type: 'warning', title: `سند ${target.receiptCode} حذف شد.` });
      return { ok: true, mode: 'deleted' as const };
    }

    // Accountant CANNOT hard-delete; must submit a Delete Request to Superadmin!
    if (!reason.trim()) {
      return { ok: false, error: 'لطفاً علت درخواست حذف را برای بررسی مدیر کل وارد کنید.' };
    }
    setAccountingTransactions((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              deleteRequestedBy: currentUser?.displayName || 'حسابدار',
              deleteRequestReason: reason.trim(),
              deleteRequestedAt: `${CURRENT_SHAMSI_DATE} · ${CURRENT_SHAMSI_TIME}`,
            }
          : t
      )
    );
    pushAuditLog(
      'درخواست حذف',
      target.kind === 'income' ? 'ورودی' : 'مخارج',
      target.receiptCode,
      `ارسال درخواست حذف به مدیر کل — علت: ${reason.trim()}`
    );
    pushNotification({
      title: 'درخواست حذف سند حسابداری',
      message: `${currentUser?.displayName} درخواست حذف سند ${target.receiptCode} (${formatToman(target.amount)} تومان) را ثبت کرد.`,
      category: 'finance',
      href: '/accounting',
    });
    pushToast({
      type: 'info',
      title: 'درخواست حذف برای مدیر کل ارسال شد.',
      message: 'حذف نهایی فقط پس از تأیید مدیر کل در تب «بستن دوره و لاگ تغییرات» انجام می‌شود.',
    });
    return { ok: true, mode: 'requested' as const };
  };

  const resolveDeleteRequest = (id: string, approve: boolean) => {
    if (!isManagerRole(currentUser?.role)) {
      return { ok: false, error: 'تأیید یا رد درخواست حذف فقط در اختیار مدیر کل است.' };
    }
    const target = accountingTransactions.find((t) => t.id === id);
    if (!target) return { ok: false, error: 'سند یافت نشد.' };

    if (approve) {
      setAccountingTransactions((prev) => prev.filter((t) => t.id !== id));
      pushAuditLog(
        'تأیید و حذف نهایی سند',
        target.kind === 'income' ? 'ورودی' : 'مخارج',
        target.receiptCode,
        `تأیید درخواست حذف ${target.deleteRequestedBy || 'حسابدار'} — مبلغ ${formatToman(target.amount)} تومان`
      );
      pushToast({ type: 'warning', title: `درخواست حذف تأیید و سند ${target.receiptCode} حذف شد.` });
    } else {
      setAccountingTransactions((prev) =>
        prev.map((t) =>
          t.id === id
            ? {
                ...t,
                deleteRequestedBy: undefined,
                deleteRequestReason: undefined,
                deleteRequestedAt: undefined,
              }
            : t
        )
      );
      pushAuditLog(
        'رد درخواست حذف',
        target.kind === 'income' ? 'ورودی' : 'مخارج',
        target.receiptCode,
        `رد درخواست حذف سند ${target.receiptCode} توسط مدیریت`
      );
      pushToast({ type: 'info', title: `درخواست حذف سند ${target.receiptCode} رد شد.` });
    }
    return { ok: true };
  };

  const importBankStatementRows = (rows: BankStatementImportRow[]) => {
    if (!canWriteAccounting) {
      return {
        ok: false,
        importedCount: 0,
        skippedDuplicates: 0,
        error: 'دسترسی شما فقط خواندنی است.',
      };
    }
    const existingCodes = new Set(
      accountingTransactions
        .filter((t) => t.branchId === activeBranchId)
        .map((t) => t.receiptCode.trim())
    );
    const created: AccountingTransaction[] = [];
    let skippedDuplicates = 0;

    rows.forEach((row, idx) => {
      const code = row.receiptCode.trim() || `BNK-${Date.now()}-${idx}`;
      if (existingCodes.has(code)) {
        skippedDuplicates++;
        return;
      }
      const ym = getShamsiYearMonth(row.shamsiDate);
      if (ym && isPeriodClosed(ym, activeBranchId)) {
        skippedDuplicates++;
        return;
      }
      existingCodes.add(code);

      if (row.credit > 0) {
        created.push({
          id: `at-bnk-in-${Date.now()}-${idx}`,
          branchId: activeBranchId,
          kind: 'income',
          shamsiDate: row.shamsiDate || CURRENT_SHAMSI_DATE,
          shamsiTime: row.shamsiTime || '12:00',
          amount: Math.round(row.credit),
          incomeSource: (row.categoryOrSource as AccountingTransaction['incomeSource']) || 'other',
          paymentMethod: 'transfer',
          account: row.account || 'shahr_joint',
          receiptCode: code,
          description: row.description || 'ایمپورت خودکار بستانکار پرینت بانکی',
          createdByUserId: currentUser?.id ?? 'u-accountant',
          createdByName: currentUser?.displayName ?? 'حسابدار',
        });
      } else if (row.debit > 0) {
        created.push({
          id: `at-bnk-ex-${Date.now()}-${idx}`,
          branchId: activeBranchId,
          kind: 'expense',
          shamsiDate: row.shamsiDate || CURRENT_SHAMSI_DATE,
          shamsiTime: row.shamsiTime || '12:00',
          amount: Math.round(row.debit),
          expenseCategory: row.categoryOrSource || 'مواد مصرفی',
          unit: 'admin',
          vendorName: 'برداشت بانکی (نیاز به تکمیل)',
          paymentMethod: 'transfer',
          account: row.account || 'shahr_joint',
          receiptCode: code,
          paymentStatus: 'paid',
          paidAmount: Math.round(row.debit),
          description: row.description || 'ایمپورت خودکار بدهکار پرینت بانکی',
          createdByUserId: currentUser?.id ?? 'u-accountant',
          createdByName: currentUser?.displayName ?? 'حسابدار',
        });
      }
    });

    if (created.length > 0) {
      setAccountingTransactions((prev) => [...created, ...prev]);
      pushAuditLog(
        'ایمپورت اکسل بانکی',
        'دسته اسناد بانکی',
        `${toPersianDigits(created.length)} ردیف`,
        `ورود خودکار ${toPersianDigits(created.filter((c) => c.kind === 'income').length)} ورودی و ${toPersianDigits(created.filter((c) => c.kind === 'expense').length)} مخارج از پرینت بانکی`
      );
      pushToast({
        type: 'success',
        title: `${toPersianDigits(created.length)} ردیف پرینت بانکی تفکیک و ثبت شد.`,
        message:
          skippedDuplicates > 0
            ? `${toPersianDigits(skippedDuplicates)} ردیف تکراری یا متعلق به دوره بسته رد شد.`
            : 'بستانکارها به ورودی‌ها و بدهکارها به مخارج منتقل شدند.',
      });
    }
    return { ok: true, importedCount: created.length, skippedDuplicates };
  };

  const addExpenseCategory = (name: string) => {
    if (!isManagerRole(currentUser?.role)) {
      return { ok: false, error: 'افزودن دسته‌بندی جدید مخارج فقط برای مدیر کل مجاز است.' };
    }
    const clean = name.trim();
    if (!clean) return { ok: false, error: 'نام دسته‌بندی را وارد کنید.' };
    if (expenseCategories.includes(clean)) {
      return { ok: false, error: 'این دسته‌بندی قبلاً وجود دارد.' };
    }
    setExpenseCategories((prev) => [...prev, clean]);
    pushAuditLog('افزودن دسته هزینه', 'دسته‌بندی مخارج', clean, `ایجاد دسته سفارشی «${clean}»`);
    pushToast({ type: 'success', title: `دسته هزینه «${clean}» اضافه شد.` });
    return { ok: true };
  };

  const upsertPartnerShare = (partnerId: string, percent: number, effectiveFrom: string) => {
    if (!isManagerRole(currentUser?.role)) {
      return { ok: false, error: 'تغییر درصد سهام شرکا فقط در اختیار مدیر کل است.' };
    }
    const cleanDate = toEnglishDigits(effectiveFrom).trim();
    if (!/^\d{4}\/\d{2}\/\d{2}$/.test(cleanDate)) {
      return { ok: false, error: 'تاریخ شروع اعتبار باید با فرمت YYYY/MM/DD باشد (مثلاً 1406/01/01).' };
    }
    const clamped = Math.max(0, Math.min(100, Number(percent)));
    setPartnerShares((prev) => {
      const existing = prev.find(
        (s) => s.partnerId === partnerId && s.effectiveFrom === cleanDate
      );
      if (existing) {
        return prev.map((s) => (s.id === existing.id ? { ...s, percent: clamped } : s));
      }
      return [
        ...prev,
        {
          id: `ps-${Date.now()}`,
          partnerId,
          percent: clamped,
          effectiveFrom: cleanDate,
        },
      ];
    });
    const pName = partners.find((p) => p.id === partnerId)?.name || partnerId;
    pushAuditLog(
      'ثبت تاریخچه درصد سهم شریک',
      'سهام شرکا',
      pName,
      `درصد جدید ${toPersianDigits(clamped)}٪ با تاریخ اعتبار از ${toPersianDigits(cleanDate)} (بدون تغییر سال‌های قبل)`
    );
    pushToast({
      type: 'success',
      title: `سهم ${pName} از تاریخ ${toPersianDigits(cleanDate)} به ${toPersianDigits(clamped)}٪ ثبت شد.`,
    });
    return { ok: true };
  };

  const addPartnerPayout = (payout: Omit<PartnerPayout, 'id'>) => {
    if (!canWriteAccounting) {
      return { ok: false, error: 'دسترسی شما فقط خواندنی است.' };
    }
    if (payout.amount <= 0) {
      return { ok: false, error: 'مبلغ پرداختی باید بزرگ‌تر از صفر باشد.' };
    }
    const created: PartnerPayout = {
      ...payout,
      id: `pp-${Date.now()}`,
      amount: Math.round(payout.amount),
    };
    setPartnerPayouts((prev) => [created, ...prev]);
    const pName = partners.find((p) => p.id === payout.partnerId)?.name || payout.partnerId;
    pushAuditLog(
      'پرداخت سود شریک',
      'تسویه شرکا',
      pName,
      `پرداخت ${formatToman(created.amount)} تومان بابت سال مالی ${toPersianDigits(payout.fiscalYear)}`
    );
    pushToast({ type: 'success', title: `پرداخت سود ${pName} ثبت شد.` });
    return { ok: true };
  };

  const upsertInsuranceClaim = (
    claim: Omit<InsuranceClaimRecord, 'id' | 'branchId'> & { id?: string }
  ) => {
    if (!canWriteAccounting && currentUser?.role !== 'insurance_officer') {
      return { ok: false, error: 'مجوز ثبت یا ویرایش پرونده مطالبات بیمه ندارید.' };
    }
    if (!claim.insurerName.trim() || !claim.invoiceNumber.trim()) {
      return { ok: false, error: 'نام شرکت بیمه و شماره فاکتور الزامی هستند.' };
    }
    if (claim.id) {
      setInsuranceClaims((prev) =>
        prev.map((c) => (c.id === claim.id ? { ...c, ...claim, id: c.id } : c))
      );
      pushAuditLog(
        'به‌روزرسانی سند بیمه',
        'مطالبات بیمه',
        claim.invoiceNumber,
        `${claim.insurerName} — دریافتی: ${formatToman(claim.receivedAmount)} تومان`
      );
      pushToast({ type: 'success', title: `سند بیمه ${claim.invoiceNumber} به‌روزرسانی شد.` });
      return { ok: true };
    }
    const created: InsuranceClaimRecord = {
      ...claim,
      id: `clm-${Date.now()}`,
      branchId: activeBranchId,
    };
    setInsuranceClaims((prev) => [created, ...prev]);
    pushAuditLog(
      'ثبت فاکتور ارسالی بیمه',
      'مطالبات بیمه',
      created.invoiceNumber,
      `${created.insurerName} (ماه ${toPersianDigits(created.billMonth)}/${toPersianDigits(created.billYear)}) — مبلغ ${formatToman(created.submittedAmount)} تومان`
    );
    pushToast({ type: 'success', title: `صورت‌حساب بیمه ${created.invoiceNumber} ثبت شد.` });
    return { ok: true };
  };

  const toggleClosePeriod = (yearMonth: string, note?: string) => {
    if (!isManagerRole(currentUser?.role)) {
      return { ok: false, error: 'بستن یا باز کردن دوره مالی فقط در اختیار مدیر کل است.' };
    }
    const existing = closedPeriods.find(
      (cp) => cp.branchId === activeBranchId && cp.yearMonth === yearMonth
    );
    if (existing) {
      setClosedPeriods((prev) => prev.filter((cp) => cp.id !== existing.id));
      pushAuditLog(
        'باز کردن دوره مالی',
        'دوره ماهانه',
        yearMonth,
        `بازگشایی قفل دوره ${toPersianDigits(yearMonth)} توسط مدیر کل`
      );
      pushToast({ type: 'info', title: `دوره مالی ${toPersianDigits(yearMonth)} بازگشایی شد.` });
      return { ok: true };
    }
    const created: ClosedAccountingPeriod = {
      id: `cp-${Date.now()}`,
      branchId: activeBranchId,
      yearMonth,
      closedBy: currentUser?.displayName || 'مدیر کل',
      closedAt: `${CURRENT_SHAMSI_DATE} · ${CURRENT_SHAMSI_TIME}`,
      note: note?.trim() || 'بستن دوره پس از تطبیق اسناد',
    };
    setClosedPeriods((prev) => [created, ...prev]);
    pushAuditLog(
      'بستن دوره مالی',
      'دوره ماهانه',
      yearMonth,
      `قفل کردن کامل دوره ${toPersianDigits(yearMonth)} — ${created.note}`
    );
    pushToast({
      type: 'success',
      title: `دوره مالی ${toPersianDigits(yearMonth)} با موفقیت بسته و قفل شد.`,
    });
    return { ok: true };
  };

  const value: ClinicContextValue = {
    branches,
    activeBranchId,
    activeBranch,
    activeDepartment,
    setActiveBranchId,
    setActiveDepartment,
    upsertBranch,
    toggleBranchActive,

    currentUser,
    users,
    physicians: SEED_PHYSICIANS,
    loginWithCredentials,
    loginAs,
    switchRole,
    logout,
    addStaffUser,
    updateStaffUserBranches,
    toggleStaffUser,

    patients,
    coverages,
    insuranceCompanies,
    serviceGroups: SEED_SERVICE_GROUPS,
    services,
    tariffs,
    visitTypes,
    visitTypeDiscounts,
    voidReasons,
    visits,
    payments,
    balances,
    commissionRules,

    toothStates,
    treatmentPlans,
    completedDentalServices,
    followUps,
    pasteurLoans,
    loanDeductions,

    warehouseItems,
    stockMovements,

    accountingTransactions,
    expenseCategories,
    partners,
    partnerShares,
    partnerPayouts,
    insuranceClaims,
    closedPeriods,
    accountingAuditLogs,

    notifications,
    toasts,
    markNotificationRead,
    markAllNotificationsRead,
    pushToast,
    dismissToast,

    getPatientCoverage,
    getPatientBalance,
    getPatientLoan,
    getVisitPayments,
    inquireInsuranceByNationalId,
    isPeriodClosed,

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
    advanceLabStage,
    addFollowUp,
    updateFollowUpResult,
    deductPasteurLoan,

    createVisit,
    updateFinalizedVisit,
    voidVisit,
    setPatientDischarge,
    settlePatientCredit,

    addService,
    importEmergencyServicesBulk,
    importInsurerTariffsBulk,
    upsertTariff,
    deleteTariff,
    upsertInsuranceCompany,
    toggleInsuranceCompany,
    updateVisitTypePercent,
    upsertProfessionalDiscount,
    deleteProfessionalDiscount,
    upsertCommissionRule,
    deleteCommissionRule,
    upsertVoidReason,
    toggleVoidReason,

    addWarehouseItem,
    recordStockMovement,

    addAccountingTransaction,
    updateAccountingTransaction,
    requestOrExecuteDeleteTransaction,
    resolveDeleteRequest,
    importBankStatementRows,
    addExpenseCategory,
    upsertPartnerShare,
    addPartnerPayout,
    upsertInsuranceClaim,
    toggleClosePeriod,
  };

  return <ClinicContext.Provider value={value}>{children}</ClinicContext.Provider>;
}

export function useClinic() {
  const ctx = useContext(ClinicContext);
  if (!ctx) {
    throw new Error('useClinic must be used inside ClinicProvider');
  }
  return ctx;
}
