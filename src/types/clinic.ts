export type StaffRole =
  | 'superadmin'
  | 'manager'
  | 'reception'
  | 'accountant'
  | 'account_viewer'
  | 'insurance_officer'
  | 'dentist'
  | 'specialist_dentist'
  | 'physician'
  | 'specialist_physician'
  | 'nurse';

export type Department = 'dental' | 'emergency' | 'laser' | 'specialists';

export type ShiftType = 'morning' | 'evening' | 'night';

export type VisitStatus = 'open' | 'final' | 'void';

export type DischargeType = 'pending' | 'free' | 'insured';

export type PaymentMethod =
  | 'insurance'
  | 'pasteur_plus'
  | 'cash'
  | 'pos'
  | 'card_transfer'
  | 'check'
  | 'credit'
  | 'refund';

export type EmergencyCategory = 'gp_visit' | 'nursing' | 'equipment_drug';

export type WarehouseType = 'dental' | 'emergency';

export type LabStage = 'molded' | 'sent_to_lab' | 'returned_to_clinic' | 'delivered';

export type PatientRelation =
  | 'همسر'
  | 'فرزند'
  | 'خواهر'
  | 'برادر'
  | 'پدر'
  | 'مادر';

export type ReferralSource =
  | 'آشنایان'
  | 'شبکه‌های اجتماعی'
  | 'مراجع قبلی کلینیک'
  | 'قراردادهای سازمانی'
  | 'تبلیغات محیطی'
  | 'بنر/پوستر/تراکت';

export type MedicalConditionKey =
  | 'heart'
  | 'diabetes'
  | 'pregnancy'
  | 'hospitalization'
  | 'hiv'
  | 'hypertension'
  | 'kidney'
  | 'allergy'
  | 'hepatitis'
  | 'chemotherapy'
  | 'alcohol_drugs'
  | 'respiratory';

export type ToothQuadrant = 'UR' | 'UL' | 'LR' | 'LL';
export type ToothSurface = 'M' | 'D' | 'B' | 'L' | 'O';
export type ToothCondition =
  | 'healthy'
  | 'caries'
  | 'restored'
  | 'rct'
  | 'crown'
  | 'extract'
  | 'implant'
  | 'missing';

export type DentalPaymentModel = 'cash' | 'pasteur_plus' | 'corporate';

export interface Branch {
  id: string;
  code: string;
  name: string;
  city: string;
  address: string;
  phone: string;
  active: boolean;
}

export interface StaffUser {
  id: string;
  username: string;
  password: string;
  displayName: string;
  role: StaffRole;
  branchIds: string[];
  department?: Department;
  active: boolean;
}

export interface Physician {
  id: string;
  name: string;
  department: Department;
  specialty: string;
  branchIds: string[];
  roleType: StaffRole;
}

export interface MedicalHistory {
  conditions: Record<MedicalConditionKey, boolean>;
  medications: string;
  patientConfirmed: boolean;
  confirmedNationalId: string;
  confirmedAt?: string;
}

export interface SupplementaryInsuranceSlot {
  insurerName: string;
  ceilingAmount: number;
  consumedAmount?: number;
  franchisePercent?: number;
  validUntil: string;
}

export interface SettlementSchedule {
  patientDates: [string, string, string];
  insuranceDates: [string, string, string];
}

export interface Patient {
  id: string;
  branchId: string;
  department: Department;
  fileNumber: string;
  firstName: string;
  lastName: string;
  nationalId: string;
  mobile: string;
  homePhone?: string;
  address?: string;
  occupation?: string;
  isFamilyMember: boolean;
  guardianName: string;
  relation?: PatientRelation;
  openedOn: string;
  kardexCreatedOn: string;
  isNewKardex: boolean;
  newKardexReason?: 'insurance_change' | 'medical';
  referralSource?: ReferralSource;
  birthDate: string;
  installmentAllowed: boolean;
  medicalHistory: MedicalHistory;
  supplementaryInsurances: [SupplementaryInsuranceSlot, SupplementaryInsuranceSlot];
  settlementSchedule: SettlementSchedule;
  paymentModel: DentalPaymentModel;
  corporateOrgName?: string;
  kardexNotes?: string;
  dischargeType: DischargeType;
}

export interface Coverage {
  id: string;
  patientId: string;
  insurerName: string;
  insuranceType: string;
  policyNumber: string;
  franchisePercent: number;
  ceilingAmount: number;
  consumedAmount: number;
  validFrom: string;
  validUntil: string;
}

export interface InsuranceCompany {
  id: string;
  name: string;
  code: string;
  defaultFranchisePercent: number;
  defaultCeilingAmount: number;
  rules: string;
  active: boolean;
}

export interface ToothSurfaceState {
  toothCode: string; // e.g., UR-6
  quadrant: ToothQuadrant;
  position: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  surfaces: Record<ToothSurface, ToothCondition>;
  rootCondition: ToothCondition;
  note?: string;
}

export interface ToothTreatmentPlanItem {
  id: string;
  patientId: string;
  branchId: string;
  toothCode: string;
  quadrant: ToothQuadrant;
  position: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  surfaces: ToothSurface[];
  serviceId: string;
  serviceTitle: string;
  condition: ToothCondition;
  estimatedCost: number;
  dentistName: string;
  date: string;
  notes: string;
  status: 'planned' | 'completed';
}

export interface CompletedDentalService {
  id: string;
  patientId: string;
  branchId: string;
  date: string;
  shift?: ShiftType;
  systemLogged: boolean;
  dentistName: string;
  assistantName: string;
  toothCode: string;
  toothSurfaces?: ToothSurface[];
  serviceId: string;
  serviceDescription: string;
  sessionsCount: number;
  tariffAmount: number;
  dentistFee: number;
  consumablesCost: number;
  selectedWarehouseItemId?: string;
  selectedWarehouseItemName?: string;
  radiography: boolean;
  radiographyFee?: number;
  radiographyNote?: string;
  hasLaboratory: boolean;
  labStage?: LabStage;
  labName?: string;
  labSentDate?: string;
  labReturnedDate?: string;
  labDeliveredDate?: string;
  labCost?: number;
  laboratoryNote?: string;
  insurerName: string;
  insuranceNumber: string;
  insuranceExpiry: string;
  bookletPage: string;
  prescriptionDate: string;
  insuranceRegistered: boolean;
  sentToInsurance?: boolean;
  sentToInsuranceAt?: string;
  sentToInsuranceBy?: string;
  receivedAmount: number;
  debtAmount: number;
  notes: string;
}

export interface FollowUpRecord {
  id: string;
  patientId: string;
  reason: string;
  date: string;
  result: string;
  notes: string;
}

export interface PasteurLoanAccount {
  id: string;
  patientId: string;
  nationalId: string;
  contractCode: string;
  allocatedAmount: number;
  usedAmount: number;
  validUntil: string;
  status: 'active' | 'exhausted' | 'inactive';
}

export interface PasteurLoanDeduction {
  id: string;
  patientId: string;
  branchId: string;
  visitId?: string;
  amount: number;
  remainingAfter: number;
  description: string;
  shamsiDate: string;
  shamsiTime: string;
}

export interface ServiceGroup {
  id: string;
  title: string;
}

export interface Service {
  id: string;
  groupId: string;
  department: Department;
  emergencyCategory?: EmergencyCategory;
  code: string;
  title: string;
  linkedWarehouseItemId?: string;
}

export interface Tariff {
  id: string;
  numericId: number;
  serviceId: string;
  insurerName: string;
  amount: number;
  title: string;
  isoCode?: string;
}

export interface VisitType {
  id: string;
  title: string;
  discountPercent: number;
}

export interface VisitTypeDiscount {
  id: string;
  visitTypeId: string;
  serviceId: string;
  insurerName: string;
  discountPercent: number;
}

export interface VoidReason {
  id: string;
  code: string;
  title: string;
  active: boolean;
}

export interface VisitLine {
  id: string;
  serviceId: string;
  qty: number;
  unitPrice: number;
  manualPriceOverride?: number;
  discountAmount: number;
  orgShare: number;
  patientShare: number;
  consumablesCost?: number;
}

export interface Payment {
  id: string;
  branchId: string;
  visitId: string;
  method: PaymentMethod;
  amount: number;
  checkNumber?: string;
  checkDueOn?: string;
  refCode?: string;
  reason?: string;
  shamsiDate: string;
  shamsiTime: string;
  createdByUserId: string;
}

export interface Visit {
  id: string;
  branchId: string;
  shift: ShiftType;
  receiptSerial: string;
  turnNumber: number;
  patientId: string;
  department: Department;
  physicianName: string;
  visitTypeId: string;
  insurerName: string;
  supplementaryInsurer?: string;
  supplementaryShare?: number;
  policyNumberSnapshot?: string;
  policyDateSnapshot?: string;
  policyValidUntilSnap?: string;
  status: VisitStatus;
  dischargeType: DischargeType;
  voidReasonId?: string;
  createdByUserId: string;
  openedAt: string;
  shamsiDate: string;
  shamsiTime: string;
  shamsiLabel: string;
  lines: VisitLine[];
  consumablesTotal?: number;
  dentistDiscountPercent?: number;
  clinicDiscountPercent?: number;
  dentistDiscountAmount?: number;
  clinicDiscountAmount?: number;
  printedTotalOverride?: number;
}

export interface PatientBalance {
  patientId: string;
  creditAmount: number;
}

export interface CommissionRule {
  id: string;
  personnelName: string;
  role: StaffRole;
  department: Department;
  branchId: string | 'all';
  type: 'percent' | 'fixed';
  value: number;
  serviceId?: string;
  active: boolean;
}

export interface WarehouseItem {
  id: string;
  branchId: string;
  warehouse: WarehouseType;
  code: string;
  name: string;
  unit: string;
  purchasePrice: number;
  consumptionPrice: number;
  stock: number;
  minStock: number;
  linkedServiceId?: string;
}

export interface StockMovement {
  id: string;
  branchId: string;
  warehouse: WarehouseType;
  itemId: string;
  itemName: string;
  type: 'in' | 'out';
  qty: number;
  unitCost: number;
  reference: string;
  shamsiDate: string;
  shamsiTime: string;
  createdByUserId: string;
  note?: string;
}

export interface NationalIdInquiryResult {
  nationalId: string;
  fullName: string;
  insurerName: string;
  insuranceType: string;
  policyNumber: string;
  active: boolean;
  franchisePercent: number;
  ceilingAmount: number;
  remainingCeiling: number;
  validUntil: string;
  supplementaryInsurer?: string;
  pasteurLoanRemaining?: number;
}

export interface ClinicNotification {
  id: string;
  title: string;
  message: string;
  category: 'medical' | 'loan' | 'inventory' | 'finance';
  timestamp: string;
  read: boolean;
  href?: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'warning' | 'error' | 'info';
  title: string;
  message?: string;
}

// ============================================================
// Clinic Accounting Module Types (6-Tab Comprehensive Module)
// ============================================================

export type AccountingIncomeSource =
  | 'pasteur_plus'
  | 'emergency'
  | 'dental'
  | 'beauty'
  | 'insurance'
  | 'equipment_rent'
  | 'partner_deposit'
  | 'other';

export type AccountingPayMethod =
  | 'cash'
  | 'pos'
  | 'transfer'
  | 'online'
  | 'insurance'
  | 'check';

export type AccountingAccount =
  | 'cash_box'
  | 'shahr'
  | 'shahr_joint'
  | 'refah'
  | 'refah_joint'
  | 'melli_joint'
  | 'check_box'
  | 'sepah';

export type ExpenseUnit = 'emergency' | 'dental' | 'beauty' | 'admin';

export type ExpensePaymentStatus = 'paid' | 'unpaid' | 'partial';

export interface AccountingTransaction {
  id: string;
  branchId: string;
  kind: 'income' | 'expense';
  shamsiDate: string;
  shamsiTime: string;
  amount: number; // Toman
  // Income fields
  incomeSource?: AccountingIncomeSource;
  insurerName?: string;
  isOpeningBalance?: boolean;
  // Expense fields
  expenseCategory?: string;
  unit?: ExpenseUnit;
  vendorName?: string;
  invoiceNumber?: string;
  receiptImageLabel?: string;
  paymentStatus?: ExpensePaymentStatus;
  paidAmount?: number;
  // Shared fields
  paymentMethod: AccountingPayMethod;
  account: AccountingAccount;
  receiptCode: string;
  partnerId?: string;
  description: string;
  createdByUserId: string;
  createdByName: string;
  // Delete request workflow (accountant requests -> superadmin approves)
  deleteRequestedBy?: string;
  deleteRequestReason?: string;
  deleteRequestedAt?: string;
}

export interface Partner {
  id: string;
  name: string;
  active: boolean;
}

export interface PartnerShareHistory {
  id: string;
  partnerId: string;
  percent: number;
  effectiveFrom: string; // e.g., '1402/01/01', '1404/01/01'
}

export interface PartnerPayout {
  id: string;
  partnerId: string;
  fiscalYear: string; // '1402', '1403', '1404', '1405'
  amount: number;
  shamsiDate: string;
  paymentMethod: AccountingPayMethod;
  account: AccountingAccount;
  note?: string;
}

export type InsuranceClaimStatus =
  | 'ready'
  | 'submitted'
  | 'under_review'
  | 'approved'
  | 'partial_paid'
  | 'settled'
  | 'rejected';

export interface InsuranceClaimRecord {
  id: string;
  branchId: string;
  insurerName: string;
  invoiceNumber: string;
  billMonth: string; // '01'..'12'
  billYear: string; // '1405'
  submittedDate: string;
  submittedAmount: number;
  approvedAmount: number;
  rejectedAmount: number;
  receivedDate?: string;
  receivedAmount: number;
  status: InsuranceClaimStatus;
  notes?: string;
}

export interface ClosedAccountingPeriod {
  id: string;
  branchId: string;
  yearMonth: string; // '1405/08'
  closedBy: string;
  closedAt: string;
  note?: string;
}

export interface AccountingAuditLog {
  id: string;
  shamsiDate: string;
  shamsiTime: string;
  actorName: string;
  actorRole: StaffRole;
  action: string;
  targetType: string;
  targetLabel: string;
  details: string;
}
