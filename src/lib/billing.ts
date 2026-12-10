import type {
  Coverage,
  Tariff,
  VisitLine,
  VisitType,
  VisitTypeDiscount,
} from '@/src/types/clinic';
import { CURRENT_SHAMSI_DATE, isCoverageExpired } from '@/src/lib/format';

export interface LineCalculationInput {
  serviceId: string;
  qty: number;
  manualPriceOverride?: number;
  insurerName: string;
  coverage?: Coverage;
  visitTypeId: string;
  tariffs: Tariff[];
  visitTypes: VisitType[];
  visitTypeDiscounts: VisitTypeDiscount[];
  alreadyConsumedInVisit: number;
}

export interface LineCalculationResult {
  unitPrice: number;
  grossAmount: number;
  orgShare: number;
  rawPatientShare: number;
  discountPercent: number;
  discountAmount: number;
  patientShare: number;
  payable: number;
}

export function resolveTariffAmount(
  serviceId: string,
  insurerName: string,
  tariffs: Tariff[]
): number {
  const exact = tariffs.find(
    (t) => t.serviceId === serviceId && t.insurerName === insurerName
  );
  if (exact) return exact.amount;
  const free = tariffs.find(
    (t) => t.serviceId === serviceId && t.insurerName === 'آزاد'
  );
  return free ? free.amount : 0;
}

export function resolveDiscountPercent(
  visitTypeId: string,
  serviceId: string,
  insurerName: string,
  visitTypes: VisitType[],
  visitTypeDiscounts: VisitTypeDiscount[]
): number {
  const professionalOverride = visitTypeDiscounts.find(
    (d) =>
      d.visitTypeId === visitTypeId &&
      d.serviceId === serviceId &&
      d.insurerName === insurerName
  );
  if (professionalOverride) {
    return professionalOverride.discountPercent;
  }
  const vt = visitTypes.find((v) => v.id === visitTypeId);
  return vt ? vt.discountPercent : 0;
}

export function calculateVisitLine(input: LineCalculationInput): LineCalculationResult {
  const {
    serviceId,
    qty,
    manualPriceOverride,
    insurerName,
    coverage,
    visitTypeId,
    tariffs,
    visitTypes,
    visitTypeDiscounts,
    alreadyConsumedInVisit,
  } = input;

  const isFreeInsurer =
    !insurerName ||
    insurerName === 'آزاد' ||
    insurerName === 'بیمه ندارد' ||
    (coverage ? isCoverageExpired(coverage.validUntil, CURRENT_SHAMSI_DATE) : false);

  const effectiveInsurer = isFreeInsurer ? 'آزاد' : insurerName;
  const resolvedBase = resolveTariffAmount(serviceId, effectiveInsurer, tariffs);
  const unitPrice =
    typeof manualPriceOverride === 'number' && manualPriceOverride >= 0
      ? Math.round(manualPriceOverride)
      : resolvedBase;
  const grossAmount = unitPrice * Math.max(1, qty);

  let orgShare = 0;
  if (!isFreeInsurer && coverage) {
    const franchise = Math.max(0, Math.min(100, coverage.franchisePercent));
    const insurerShareRatio = (100 - franchise) / 100;
    const theoreticalOrg = Math.round(grossAmount * insurerShareRatio);

    if (coverage.ceilingAmount > 0) {
      const remainingCeiling = Math.max(
        0,
        coverage.ceilingAmount - coverage.consumedAmount - alreadyConsumedInVisit
      );
      orgShare = Math.min(theoreticalOrg, remainingCeiling);
    } else {
      orgShare = theoreticalOrg;
    }
  }

  const rawPatientShare = Math.max(0, grossAmount - orgShare);
  const discountPercent = resolveDiscountPercent(
    visitTypeId,
    serviceId,
    effectiveInsurer,
    visitTypes,
    visitTypeDiscounts
  );
  const discountAmount = Math.round(rawPatientShare * (discountPercent / 100));
  const patientShare = Math.max(0, rawPatientShare - discountAmount);

  return {
    unitPrice,
    grossAmount,
    orgShare,
    rawPatientShare,
    discountPercent,
    discountAmount,
    patientShare,
    payable: patientShare,
  };
}

export function recalculateAllLines(
  draftLines: Array<{
    id: string;
    serviceId: string;
    qty: number;
    manualPriceOverride?: number;
    consumablesCost?: number;
  }>,
  insurerName: string,
  coverage: Coverage | undefined,
  visitTypeId: string,
  tariffs: Tariff[],
  visitTypes: VisitType[],
  visitTypeDiscounts: VisitTypeDiscount[]
): VisitLine[] {
  let consumedRunning = 0;
  return draftLines.map((item) => {
    const calc = calculateVisitLine({
      serviceId: item.serviceId,
      qty: item.qty,
      manualPriceOverride: item.manualPriceOverride,
      insurerName,
      coverage,
      visitTypeId,
      tariffs,
      visitTypes,
      visitTypeDiscounts,
      alreadyConsumedInVisit: consumedRunning,
    });
    consumedRunning += calc.orgShare;
    return {
      id: item.id,
      serviceId: item.serviceId,
      qty: item.qty,
      unitPrice: calc.unitPrice,
      manualPriceOverride: item.manualPriceOverride,
      discountAmount: calc.discountAmount,
      orgShare: calc.orgShare,
      patientShare: calc.patientShare,
      consumablesCost: item.consumablesCost,
    };
  });
}

export function validateCoverageSubmission(
  selectedInsurer: string,
  coverage?: Coverage,
  referenceDate: string = CURRENT_SHAMSI_DATE
): { allowed: boolean; errorMessage?: string } {
  const isFree = !selectedInsurer || selectedInsurer === 'آزاد' || selectedInsurer === 'بیمه ندارد';
  if (isFree) {
    return { allowed: true };
  }
  if (coverage && isCoverageExpired(coverage.validUntil, referenceDate)) {
    return {
      allowed: false,
      errorMessage: `تاریخ اعتبار بیمه «${coverage.insurerName}» (${coverage.validUntil}) منقضی شده است. ثبت قبض با تعرفه یا نام بیمهٔ منقضی مجاز نیست؛ لطفاً با تعرفه «آزاد» ثبت کنید.`,
    };
  }
  return { allowed: true };
}

export interface SupplementaryCalculationResult {
  insurerName: string;
  franchisePercent: number;
  remainingCeiling: number;
  coveredBySupplementary: number;
  patientPayableAfterSupplementary: number;
  isExpired: boolean;
  isCeilingExhausted: boolean;
  errorMessage?: string;
}

export function calculateSupplementaryShare(
  amountAfterBase: number,
  slot?: {
    insurerName: string;
    ceilingAmount: number;
    consumedAmount?: number;
    franchisePercent?: number;
    validUntil: string;
  },
  referenceDate: string = CURRENT_SHAMSI_DATE
): SupplementaryCalculationResult {
  const safeAmount = Math.max(0, Math.round(amountAfterBase));
  if (!slot || !slot.insurerName || slot.insurerName === 'ندارد') {
    return {
      insurerName: 'ندارد',
      franchisePercent: 100,
      remainingCeiling: 0,
      coveredBySupplementary: 0,
      patientPayableAfterSupplementary: safeAmount,
      isExpired: false,
      isCeilingExhausted: false,
    };
  }

  const isExpired = isCoverageExpired(slot.validUntil, referenceDate);
  const ceiling = Math.max(0, Math.round(slot.ceilingAmount || 0));
  const consumed = Math.max(0, Math.round(slot.consumedAmount || 0));
  const remainingCeiling = Math.max(0, ceiling - consumed);
  const franchisePercent = Math.max(0, Math.min(100, slot.franchisePercent ?? 20));
  const isCeilingExhausted = ceiling > 0 && remainingCeiling <= 0;

  if (isExpired) {
    return {
      insurerName: slot.insurerName,
      franchisePercent,
      remainingCeiling,
      coveredBySupplementary: 0,
      patientPayableAfterSupplementary: safeAmount,
      isExpired: true,
      isCeilingExhausted,
      errorMessage: `تاریخ اعتبار بیمه تکمیلی «${slot.insurerName}» (${slot.validUntil}) منقضی شده است.`,
    };
  }

  if (isCeilingExhausted) {
    return {
      insurerName: slot.insurerName,
      franchisePercent,
      remainingCeiling: 0,
      coveredBySupplementary: 0,
      patientPayableAfterSupplementary: safeAmount,
      isExpired: false,
      isCeilingExhausted: true,
      errorMessage: `سقف تعهد بیمه تکمیلی «${slot.insurerName}» تکمیل شده است و تسویه از این بیمه مجاز نیست.`,
    };
  }

  const theoreticalCovered = Math.round(safeAmount * ((100 - franchisePercent) / 100));
  const coveredBySupplementary =
    ceiling > 0 ? Math.min(theoreticalCovered, remainingCeiling) : theoreticalCovered;

  return {
    insurerName: slot.insurerName,
    franchisePercent,
    remainingCeiling,
    coveredBySupplementary,
    patientPayableAfterSupplementary: Math.max(0, safeAmount - coveredBySupplementary),
    isExpired: false,
    isCeilingExhausted: false,
  };
}

