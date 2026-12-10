'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowLeft,
  Building2,
  Calculator,
  ClipboardList,
  CreditCard,
  HeartPulse,
  Package,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Users,
  Wallet,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useClinic } from '@/src/context/ClinicContext';
import { formatRials, toPersianDigits } from '@/src/lib/format';
import type { Department } from '@/src/types/clinic';

export default function WorkspaceHubPage() {
  const {
    activeBranch,
    activeBranchId,
    branches,
    setActiveBranchId,
    setActiveDepartment,
    currentUser,
    patients,
    visits,
    warehouseItems,
    pasteurLoans,
  } = useClinic();

  const branchPatients = useMemo(
    () => patients.filter((p) => p.branchId === activeBranchId),
    [patients, activeBranchId]
  );

  const branchVisits = useMemo(
    () => visits.filter((v) => v.branchId === activeBranchId && v.status !== 'void'),
    [visits, activeBranchId]
  );

  const branchLowStockCount = useMemo(
    () =>
      warehouseItems.filter(
        (w) => w.branchId === activeBranchId && w.stock <= w.minStock
      ).length,
    [warehouseItems, activeBranchId]
  );

  const totalBranchLoanRemaining = useMemo(() => {
    const pids = new Set(branchPatients.map((p) => p.id));
    return pasteurLoans
      .filter((l) => pids.has(l.patientId))
      .reduce((sum, l) => sum + Math.max(0, l.allocatedAmount - l.usedAmount), 0);
  }, [branchPatients, pasteurLoans]);

  const departments: Array<{
    id: Department;
    title: string;
    subtitle: string;
    href: string;
    icon: React.ComponentType<{ className?: string }>;
    accent: string;
    highlights: string;
  }> = [
    {
      id: 'dental',
      title: 'بخش دندانپزشکی',
      subtitle: 'کاردکس دیجیتال کامل (جایگزین لبخند)',
      href: '/dental',
      icon: HeartPulse,
      accent: 'bg-indigo-600 text-white',
      highlights:
        'چارت دندان تعاملی ۵سطحی، طرح درمان با هزینه تخمینی، سوابق پزشکی ۱۲گانه، جدول درمان‌های انجام‌شده و لابراتوار، وام پاستور پلاس و فالوآپ.',
    },
    {
      id: 'emergency',
      title: 'بخش اورژانس',
      subtitle: 'پذیرش و تریاژ مالی شبانه‌روزی (جایگزین سیب)',
      href: '/emergency',
      icon: Activity,
      accent: 'bg-teal-700 text-white',
      highlights:
        'استعلام آنلاین بیمه با کد ملی، ویزیت عمومی، پرستاری، تجهیزات و دارو با ایمپورت اکسل، ویرایش دستی قیمت و کسر خودکار از انبار مجزای اورژانس.',
    },
    {
      id: 'laser',
      title: 'لیزر و زیبایی',
      subtitle: 'پذیرش سریع خدمات پوست، مو و لیزر',
      href: '/laser',
      icon: Sparkles,
      accent: 'bg-indigo-500 text-white',
      highlights:
        'ثبت سریع جلسات لیزر و خدمات زیبایی، انتخاب پزشک یا اپراتور، محاسبه تعرفه، پرداخت از محل پاستور پلاس و صدور قبض آنی.',
    },
    {
      id: 'specialists',
      title: 'کلینیک متخصصین',
      subtitle: 'قلب، داخلی، ارتوپدی و سایر تخصص‌ها',
      href: '/specialists',
      icon: Stethoscope,
      accent: 'bg-slate-800 text-white',
      highlights:
        'نوبت‌دهی و پذیرش سریع متخصصین، اعمال تعرفه بیمه‌های پایه و تکمیلی، ثبت ترخیص بیمه‌ای یا آزاد و محاسبه پورسانت پزشک.',
    },
  ];

  const canAccessAccounting =
    currentUser?.role === 'superadmin' ||
    currentUser?.role === 'manager' ||
    currentUser?.role === 'accountant' ||
    currentUser?.role === 'account_viewer';

  const isManagerOrAccountant =
    currentUser?.role === 'superadmin' ||
    currentUser?.role === 'manager' ||
    currentUser?.role === 'accountant';

  return (
    <AppShell
      title={`انتخاب بخش کلینیک — ${activeBranch.name}`}
      subtitle="بخش مورد نظر خود را انتخاب کنید. تمامی پرونده‌ها، انبارها و تراکنش‌های مالی بر اساس شعبه فعال هم‌گام هستند."
      action={
        <div className="flex items-center gap-2">
          <Building2 className="w-4 h-4 text-indigo-600" />
          <select
            aria-label="تغییر شعبه فعال"
            value={activeBranchId}
            onChange={(e) => setActiveBranchId(e.target.value)}
            className="px-3 py-2 text-xs font-medium border border-slate-200 rounded-lg bg-white text-slate-800 focus:outline-none focus:border-indigo-600"
          >
            {branches
              .filter((b) => b.active)
              .map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.code})
                </option>
              ))}
          </select>
        </div>
      }
    >
      {/* Branch Summary KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border border-slate-200/80 rounded-xl p-4">
          <div className="text-xs text-slate-500">پرونده‌های فعال شعبه</div>
          <div className="text-xl font-bold text-slate-900 tabular-nums mt-1.5">
            {toPersianDigits(branchPatients.length)} پرونده
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            دندانپزشکی، اورژانس، لیزر و متخصصین
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-xl p-4">
          <div className="text-xs text-slate-500">پذیرش‌های ثبت‌شده شعبه</div>
          <div className="text-xl font-bold text-indigo-700 tabular-nums mt-1.5">
            {toPersianDigits(branchVisits.length)} قبض فعال
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            قابل مشاهده در لیست نسخ و صندوق
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-xl p-4">
          <div className="text-xs text-slate-500">مانده اعتبار وام پاستور پلاس</div>
          <div className="text-xl font-bold text-emerald-700 tabular-nums mt-1.5">
            {formatRials(totalBranchLoanRemaining)} <span className="text-xs font-normal">تومان</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            کسر خودکار هنگام تسویه خدمات
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-xl p-4">
          <div className="text-xs text-slate-500">وضعیت انبارهای مجزا</div>
          <div
            className={`text-xl font-bold tabular-nums mt-1.5 ${
              branchLowStockCount > 0 ? 'text-rose-600' : 'text-teal-700'
            }`}
          >
            {branchLowStockCount > 0
              ? `${toPersianDigits(branchLowStockCount)} قلم کمبود`
              : 'موجودی مطلوب'}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            انبار دندانپزشکی و انبار اورژانس مجزا
          </div>
        </div>
      </div>

      {/* 4 Clinic Department Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {departments.map((dept) => {
          const Icon = dept.icon;
          const deptPatientCount = branchPatients.filter((p) => p.department === dept.id).length;
          const deptVisitCount = branchVisits.filter((v) => v.department === dept.id).length;

          return (
            <Link
              key={dept.id}
              href={dept.href}
              prefetch
              onClick={() => setActiveDepartment(dept.id)}
              className="group bg-white border border-slate-200/90 hover:border-indigo-400 rounded-2xl p-5 sm:p-6 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${dept.accent}`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-slate-900 group-hover:text-indigo-700 transition-colors">
                        {dept.title}
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">{dept.subtitle}</p>
                    </div>
                  </div>
                  <ArrowLeft className="w-5 h-5 text-slate-400 group-hover:text-indigo-600 transition-transform group-hover:-translate-x-1 shrink-0 mt-1" />
                </div>

                <p className="text-xs text-slate-600 leading-6">{dept.highlights}</p>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <div className="flex items-center gap-3 tabular-nums">
                  <span>{toPersianDigits(deptPatientCount)} پرونده فعال</span>
                  <span aria-hidden="true">·</span>
                  <span>{toPersianDigits(deptVisitCount)} قبض ثبت‌شده</span>
                </div>
                <span className="font-bold text-indigo-600 group-hover:underline">
                  ورود به بخش
                </span>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Unified Management & Shared Operations Strip (Inside Reception Workspace) */}
      <section className="bg-white border border-slate-200/90 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              عملیات مشترک و مدیریت یکپارچه درون پنل پذیرش
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              بخش مدیریت به‌صورت یکپارچه بر اساس سطح دسترسی کاربر در همین سامانه قرار دارد.
            </p>
          </div>
          <span className="text-xs text-teal-700 font-medium">
            شعبه جاری: {activeBranch.name}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Link
            href="/inventory"
            prefetch
            className="p-3.5 rounded-xl border border-slate-200 hover:border-teal-500 hover:bg-teal-50/30 transition-colors flex items-center gap-3"
          >
            <Package className="w-5 h-5 text-teal-700 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900">انبارداری تفکیک‌شده</div>
              <div className="text-[11px] text-slate-500 truncate mt-0.5">
                انبار دندانپزشکی و انبار اورژانس
              </div>
            </div>
          </Link>

          <Link
            href="/patients"
            prefetch
            className="p-3.5 rounded-xl border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/30 transition-colors flex items-center gap-3"
          >
            <Users className="w-5 h-5 text-indigo-600 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900">پرونده‌های بیماران</div>
              <div className="text-[11px] text-slate-500 truncate mt-0.5">
                جستجو، نسیه و تشکیل پرونده جدید
              </div>
            </div>
          </Link>

          {canAccessAccounting && (
            <Link
              href="/accounting"
              prefetch
              className="p-3.5 rounded-xl border border-indigo-200 bg-indigo-50/30 hover:border-indigo-400 hover:bg-indigo-50/60 transition-colors flex items-center gap-3"
            >
              <Calculator className="w-5 h-5 text-indigo-700 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-indigo-950">حسابداری جامع کلینیک</div>
                <div className="text-[11px] text-slate-600 truncate mt-0.5">
                  ورودی، مخارج، شرکا، مطالبات و بستن حساب
                </div>
              </div>
            </Link>
          )}

          {isManagerOrAccountant ? (
            <>
              <Link
                href="/reports/comprehensive"
                prefetch
                className="p-3.5 rounded-xl border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/30 transition-colors flex items-center gap-3"
              >
                <ClipboardList className="w-5 h-5 text-indigo-600 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900">گزارش‌گیری جامع شعب</div>
                  <div className="text-[11px] text-slate-500 truncate mt-0.5">
                    شعبه، شیفت، پرسنل، خدمات، بیمه/آزاد
                  </div>
                </div>
              </Link>

              <Link
                href="/management/commissions"
                prefetch
                className="p-3.5 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/30 transition-colors flex items-center gap-3"
              >
                <CreditCard className="w-5 h-5 text-emerald-700 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900">پورسانت و مدیریت</div>
                  <div className="text-[11px] text-slate-500 truncate mt-0.5">
                    شعب، کاربران، تعرفه‌ها و پورسانت
                  </div>
                </div>
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/tariffs"
                prefetch
                className="p-3.5 rounded-xl border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/30 transition-colors flex items-center gap-3"
              >
                <ShieldCheck className="w-5 h-5 text-indigo-600 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900">تعرفه‌های کلینیک</div>
                  <div className="text-[11px] text-slate-500 truncate mt-0.5">
                    مشاهده تعرفه آزاد و بیمه‌ها
                  </div>
                </div>
              </Link>

              <Link
                href="/invoices/v-337024"
                prefetch
                className="p-3.5 rounded-xl border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/30 transition-colors flex items-center gap-3"
              >
                <Wallet className="w-5 h-5 text-indigo-600 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900">قبض و چاپ حرارتی</div>
                  <div className="text-[11px] text-slate-500 truncate mt-0.5">
                    مشاهده و چاپ نمونه قبض
                  </div>
                </div>
              </Link>
            </>
          )}
        </div>
      </section>
    </AppShell>
  );
}
