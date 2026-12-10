'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, UserPlus } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { SegmentedTabs } from '@/components/SegmentedTabs';
import { useClinic } from '@/src/context/ClinicContext';
import {
  CURRENT_SHAMSI_DATE,
  REFERRAL_SOURCES,
  getLastFileNumber,
  getNextFileNumber,
  toEnglishDigits,
  toPersianDigits,
} from '@/src/lib/format';
import type { Department, PatientRelation, ReferralSource } from '@/src/types/clinic';

export default function NewPatientPage() {
  const router = useRouter();
  const { activeBranch, activeBranchId, patients, insuranceCompanies, addPatient } = useClinic();

  const [department, setDepartment] = useState<Department>('dental');
  const suggestedNext = useMemo(
    () => getNextFileNumber(patients, department, activeBranchId),
    [patients, department, activeBranchId]
  );
  const lastFile = useMemo(
    () => getLastFileNumber(patients, department, activeBranchId),
    [patients, department, activeBranchId]
  );

  const [fileNumber, setFileNumber] = useState(suggestedNext);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [nationalId, setNationalId] = useState('');
  const [mobile, setMobile] = useState('');
  const [homePhone, setHomePhone] = useState('');
  const [occupation, setOccupation] = useState('');
  const [address, setAddress] = useState('');
  const [birthDate, setBirthDate] = useState('1370/01/01');
  const [isFamilyMember, setIsFamilyMember] = useState(false);
  const [guardianName, setGuardianName] = useState('');
  const [relation, setRelation] = useState<PatientRelation>('همسر');
  const [referralSource, setReferralSource] = useState<ReferralSource>('آشنایان');
  const [insurerName, setInsurerName] = useState('تأمین اجتماعی');
  const [policyNumber, setPolicyNumber] = useState('');
  const [franchisePercent, setFranchisePercent] = useState('70');
  const [ceilingAmount, setCeilingAmount] = useState('3500000');
  const [validUntil, setValidUntil] = useState('1405/12/29');
  const [installmentAllowed, setInstallmentAllowed] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const handleDepartmentChange = (nextDept: Department) => {
    setDepartment(nextDept);
    setFileNumber(getNextFileNumber(patients, nextDept, activeBranchId));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addPatient({
      branchId: activeBranchId,
      department,
      fileNumber,
      firstName,
      lastName,
      nationalId,
      mobile,
      homePhone,
      occupation,
      address,
      isFamilyMember,
      guardianName: isFamilyMember ? guardianName : `${firstName} ${lastName}`.trim(),
      relation: isFamilyMember ? relation : undefined,
      referralSource,
      openedOn: CURRENT_SHAMSI_DATE,
      kardexCreatedOn: CURRENT_SHAMSI_DATE,
      birthDate,
      installmentAllowed,
      insurerName,
      insuranceType: insurerName === 'آزاد' ? 'آزاد' : 'عادی',
      policyNumber,
      franchisePercent: Number(toEnglishDigits(franchisePercent)) || 70,
      ceilingAmount: Number(toEnglishDigits(ceilingAmount).replace(/[^\d]/g, '')) || 0,
      validFrom: CURRENT_SHAMSI_DATE,
      validUntil,
    });
    if (!res.ok) {
      setErrorMsg(res.error ?? 'خطا در تشکیل پرونده.');
      return;
    }
    if (department === 'dental') router.push('/dental');
    else if (department === 'emergency') router.push('/emergency');
    else if (department === 'laser') router.push('/laser');
    else router.push('/specialists');
  };

  return (
    <AppShell
      title="تشکیل پرونده جدید مراجع"
      subtitle={`شماره‌گذاری مستقل و تفکیک‌شده در ${activeBranch.name} (سازگار با شماره‌های لبخند و سیب)`}
    >
      <form onSubmit={handleSubmit} className="space-y-5 max-w-4xl">
        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
            {errorMsg}
          </div>
        )}

        <section className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-indigo-600" />
              <h2 className="text-sm font-bold text-slate-900">بخش و شماره پرونده</h2>
            </div>
            <span className="text-xs text-slate-500 tabular-nums">
              آخرین شماره ثبت‌شده در این بخش: {toPersianDigits(lastFile)}
            </span>
          </div>

          <SegmentedTabs
            value={department}
            onChange={(val) => handleDepartmentChange(val as Department)}
            items={[
              { value: 'dental', label: 'دندانپزشکی' },
              { value: 'emergency', label: 'اورژانس' },
              { value: 'laser', label: 'لیزر و زیبایی' },
              { value: 'specialists', label: 'متخصصین' },
            ]}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-2">
            <div>
              <label className="block text-slate-600 mb-1">شماره پرونده (لبخند / کلینیک) *</label>
              <input
                required
                value={fileNumber}
                onChange={(e) => setFileNumber(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-bold text-indigo-700 tabular-nums"
              />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">نام *</label>
              <input
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">نام خانوادگی *</label>
              <input
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-slate-600 mb-1">کد ملی (۱۰ رقم)</label>
              <input
                value={nationalId}
                onChange={(e) => setNationalId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">شماره موبایل</label>
              <input
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="0912..."
                className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">تاریخ تولد (شمسی)</label>
              <input
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums"
              />
            </div>

            <div>
              <label className="block text-slate-600 mb-1">تلفن منزل</label>
              <input
                value={homePhone}
                onChange={(e) => setHomePhone(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">شغل</label>
              <input
                value={occupation}
                onChange={(e) => setOccupation(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">طریقه آشنایی</label>
              <select
                value={referralSource}
                onChange={(e) => setReferralSource(e.target.value as ReferralSource)}
                className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
              >
                {REFERRAL_SOURCES.map((src) => (
                  <option key={src} value={src}>
                    {src}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3">
              <label className="block text-slate-600 mb-1">آدرس منزل</label>
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-4 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isFamilyMember}
                onChange={(e) => setIsFamilyMember(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600"
              />
              <span>عضو خانواده / تحت تکفل</span>
            </label>
            {isFamilyMember && (
              <>
                <input
                  value={guardianName}
                  onChange={(e) => setGuardianName(e.target.value)}
                  placeholder="نام سرپرست خانوار"
                  className="px-3 py-1.5 border border-slate-200 rounded-lg"
                />
                <select
                  value={relation}
                  onChange={(e) => setRelation(e.target.value as PatientRelation)}
                  className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
                >
                  {(['همسر', 'فرزند', 'پدر', 'مادر', 'خواهر', 'برادر'] as PatientRelation[]).map(
                    (r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    )
                  )}
                </select>
              </>
            )}
          </div>
        </section>

        {/* Insurance Info */}
        <section className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
          <h2 className="text-sm font-bold text-slate-900">اطلاعات بیمه پایه و اعتبار</h2>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block text-slate-600 mb-1">بیمه‌گر</label>
              <select
                value={insurerName}
                onChange={(e) => setInsurerName(e.target.value)}
                className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="آزاد">آزاد (بدون بیمه)</option>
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
              <label className="block text-slate-600 mb-1">شماره بیمه / کد رهگیری</label>
              <input
                value={policyNumber}
                onChange={(e) => setPolicyNumber(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">فرانشیز (٪ سهم بیمار)</label>
              <input
                value={franchisePercent}
                onChange={(e) => setFranchisePercent(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">تاریخ اعتبار بیمه</label>
              <input
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">سقف تعهد (تومان)</label>
              <input
                value={ceilingAmount}
                onChange={(e) => setCeilingAmount(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums"
              />
            </div>
            <div className="sm:col-span-3 flex items-end pb-2">
              <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700">
                <input
                  type="checkbox"
                  checked={installmentAllowed}
                  onChange={(e) => setInstallmentAllowed(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600"
                />
                <span>مجاز به پرداخت اقساطی / استفاده از اعتبار پاستور پلاس</span>
              </label>
            </div>
          </div>
        </section>

        <div className="flex justify-end gap-2">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-700 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>ثبت پرونده و ورود به میز بخش</span>
          </button>
        </div>
      </form>
    </AppShell>
  );
}
