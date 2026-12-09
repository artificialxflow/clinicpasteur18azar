import type {
  Department,
  DischargeType,
  EmergencyCategory,
  MedicalConditionKey,
  Patient,
  PaymentMethod,
  ReferralSource,
  ShiftType,
  StaffRole,
  ToothCondition,
  ToothQuadrant,
  ToothSurface,
  WarehouseType,
} from '@/src/types/clinic';

export const CURRENT_SHAMSI_DATE = '1405/09/14';
export const CURRENT_SHAMSI_TIME = '14:42';
export const CURRENT_SHAMSI_YEAR = 1405;

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toPersianDigits(value: string | number | undefined | null): string {
  if (value === undefined || value === null) return '';
  return String(value).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)] ?? d);
}

export function toEnglishDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632));
}

export function formatRials(amount: number): string {
  const safe = Math.round(Number.isFinite(amount) ? amount : 0);
  const absFormatted = Math.abs(safe)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '٬');
  const signed = safe < 0 ? `-${absFormatted}` : absFormatted;
  return toPersianDigits(signed);
}

export function parseShamsiComparable(dateStr?: string): number | null {
  if (!dateStr) return null;
  const normalized = toEnglishDigits(dateStr).trim();
  const match = normalized.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return year * 10000 + month * 100 + day;
}

export function isCoverageExpired(
  validUntil?: string,
  referenceDate: string = CURRENT_SHAMSI_DATE
): boolean {
  if (!validUntil || !validUntil.trim()) return false;
  const untilNum = parseShamsiComparable(validUntil);
  const refNum = parseShamsiComparable(referenceDate);
  if (untilNum === null || refNum === null) return false;
  return untilNum < refNum;
}

export function calculateAgeFromShamsi(
  birthDate?: string,
  referenceYear: number = CURRENT_SHAMSI_YEAR
): number | null {
  if (!birthDate) return null;
  const normalized = toEnglishDigits(birthDate).trim();
  const match = normalized.match(/^(\d{4})/);
  if (!match) return null;
  const birthYear = Number(match[1]);
  if (birthYear < 1280 || birthYear > referenceYear) return null;
  return referenceYear - birthYear;
}

export function getLastFileNumber(
  patients: Patient[],
  department: Department,
  branchId?: string
): string {
  const deptPatients = patients.filter(
    (p) => p.department === department && (!branchId || p.branchId === branchId)
  );
  if (deptPatients.length === 0) {
    if (department === 'dental') return branchId === 'br-2' ? '28390' : '08390';
    if (department === 'laser') return branchId === 'br-2' ? '25100' : '5100';
    if (department === 'specialists') return branchId === 'br-2' ? '26100' : '6100';
    return branchId === 'br-2' ? '43300' : '33338';
  }
  const sorted = [...deptPatients].sort((a, b) => {
    const numA = parseInt(toEnglishDigits(a.fileNumber), 10) || 0;
    const numB = parseInt(toEnglishDigits(b.fileNumber), 10) || 0;
    return numB - numA;
  });
  return sorted[0].fileNumber;
}

export function getNextFileNumber(
  patients: Patient[],
  department: Department,
  branchId?: string
): string {
  const last = getLastFileNumber(patients, department, branchId);
  const num = parseInt(toEnglishDigits(last), 10) || (department === 'dental' ? 8393 : 33340);
  const next = num + 1;
  if (department === 'dental') {
    return String(next).padStart(5, '0');
  }
  return String(next);
}

export const DEPARTMENT_LABELS: Record<Department, string> = {
  dental: 'دندانپزشکی',
  emergency: 'اورژانس',
  laser: 'لیزر و زیبایی',
  specialists: 'متخصصین',
};

export const ROLE_LABELS: Record<StaffRole, string> = {
  reception: 'پذیرش',
  manager: 'مدیریت',
  accountant: 'حسابدار',
  dentist: 'دندانپزشک',
  specialist_dentist: 'دندانپزشک متخصص',
  physician: 'پزشک عمومی / اورژانس',
  specialist_physician: 'پزشک متخصص',
  nurse: 'پرستار',
};

export const SHIFT_LABELS: Record<ShiftType, string> = {
  morning: 'شیفت صبح (۰۸ تا ۱۴)',
  evening: 'شیفت عصر (۱۴ تا ۲۱)',
  night: 'شیفت شب (۲۱ تا ۰۸)',
};

export const DISCHARGE_LABELS: Record<DischargeType, string> = {
  pending: 'در حال درمان',
  free: 'ترخیص آزاد',
  insured: 'ترخیص بیمه‌ای',
};

export const EMERGENCY_CATEGORY_LABELS: Record<EmergencyCategory, string> = {
  gp_visit: 'ویزیت پزشک عمومی',
  nursing: 'خدمات پرستاری',
  equipment_drug: 'تجهیزات پزشکی و دارو',
};

export const WAREHOUSE_LABELS: Record<WarehouseType, string> = {
  dental: 'انبار دندانپزشکی',
  emergency: 'انبار اورژانس',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  pasteur_plus: 'پاستور پلاس (وام)',
  cash: 'نقد',
  pos: 'کارتخوان',
  card_transfer: 'کارت‌به‌کارت',
  check: 'چک',
  insurance: 'سهم بیمه',
  credit: 'نسیه',
  refund: 'عودت وجه',
};

export const REFERRAL_SOURCES: ReferralSource[] = [
  'آشنایان',
  'شبکه‌های اجتماعی',
  'مراجع قبلی کلینیک',
  'قراردادهای سازمانی',
  'تبلیغات محیطی',
  'بنر/پوستر/تراکت',
];

export const MEDICAL_CONDITION_LABELS: Record<MedicalConditionKey, string> = {
  heart: 'مشکلات قلبی',
  diabetes: 'دیابت',
  pregnancy: 'بارداری',
  hospitalization: 'سابقه بستری',
  hiv: 'HIV+',
  hypertension: 'فشار خون',
  kidney: 'نارسایی کلیه',
  allergy: 'آلرژی',
  hepatitis: 'هپاتیت',
  chemotherapy: 'شیمی‌درمانی',
  alcohol_drugs: 'الکل و مخدر',
  respiratory: 'مشکلات تنفسی',
};

export const HIGH_RISK_CONDITIONS: MedicalConditionKey[] = [
  'hiv',
  'hepatitis',
  'heart',
  'allergy',
  'hypertension',
  'diabetes',
  'pregnancy',
  'chemotherapy',
];

export const TOOTH_QUADRANT_LABELS: Record<ToothQuadrant, string> = {
  UR: 'بالا راست (UR)',
  UL: 'بالا چپ (UL)',
  LR: 'پایین راست (LR)',
  LL: 'پایین چپ (LL)',
};

export const TOOTH_SURFACE_LABELS: Record<ToothSurface, string> = {
  M: 'مزیال (M)',
  D: 'دیستال (D)',
  B: 'باکال (B)',
  L: 'لینگوال (L)',
  O: 'اکلوزال (O)',
};

export const TOOTH_CONDITION_LABELS: Record<ToothCondition, string> = {
  healthy: 'سالم',
  caries: 'پوسیدگی',
  restored: 'ترمیم / کامپوزیت',
  rct: 'عصب‌کشی (RCT)',
  crown: 'روکش / پروتز',
  extract: 'نیاز به کشیدن',
  implant: 'ایمپلنت',
  missing: 'غایب / کشیده‌شده',
};

export const TOOTH_CONDITION_COLORS: Record<ToothCondition, string> = {
  healthy: '#FFFFFF',
  caries: '#E11D48',
  restored: '#4F46E5',
  rct: '#D97706',
  crown: '#0F766E',
  extract: '#9F1239',
  implant: '#059669',
  missing: '#CBD5E1',
};

export const SHAMSI_MONTHS = [
  { value: '01', label: 'فروردین' },
  { value: '02', label: 'اردیبهشت' },
  { value: '03', label: 'خرداد' },
  { value: '04', label: 'تیر' },
  { value: '05', label: 'مرداد' },
  { value: '06', label: 'شهریور' },
  { value: '07', label: 'مهر' },
  { value: '08', label: 'آبان' },
  { value: '09', label: 'آذر' },
  { value: '10', label: 'دی' },
  { value: '11', label: 'بهمن' },
  { value: '12', label: 'اسفند' },
];
