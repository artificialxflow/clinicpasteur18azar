'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  Building2,
  ClipboardList,
  Eye,
  HeartPulse,
  KeyRound,
  Send,
  ShieldCheck,
  User,
  Wallet,
} from 'lucide-react';
import { BrandLogo } from '@/components/BrandLogo';
import { useClinic } from '@/src/context/ClinicContext';
import {
  CLINIC_DISPLAY_NAME,
  CLINIC_DOMAIN,
  CURRENT_SHAMSI_DATE,
  getDefaultRouteForRole,
  toPersianDigits,
} from '@/src/lib/format';

const QUICK_DEMO_ACCOUNTS = [
  {
    userId: 'u-manager',
    title: 'مدیر کل (سوپرادمین)',
    person: 'دکتر سجاد رضاییان',
    username: 'admin',
    summary: 'دسترسی کامل به تمام بخش‌ها، حسابداری ۶تب، تایید درخواست‌های حذف، بستن دوره و مدیریت شعب.',
    icon: ShieldCheck,
    target: '/workspace',
  },
  {
    userId: 'u-reception',
    title: 'پذیرش شیفت',
    person: 'امیررضا لاهور',
    username: 'reception',
    summary: 'تشکیل پرونده، کاردکس، چارت دندان، استعلام بیمه کد ملی، کسر وام پاستور پلاس و صدور قبض.',
    icon: ClipboardList,
    target: '/workspace',
  },
  {
    userId: 'u-dentist',
    title: 'دندانپزشک (داشبورد کارکرد)',
    person: 'دکتر نگار شریفی',
    username: 'dr.sharifi',
    summary: 'ورود مستقیم به داشبورد اختصاصی دندانپزشک (کارکرد، نقدی/بیمه، کسورات مواد، لابراتوار و تخفیف).',
    icon: HeartPulse,
    target: '/provider-dashboard',
  },
  {
    userId: 'u-physician',
    title: 'پزشک اورژانس (داشبورد کارکرد)',
    person: 'دکتر مهدی تقی‌زاده',
    username: 'dr.taghizadeh',
    summary: 'ورود مستقیم به داشبورد اختصاصی پزشک اورژانس (تعداد ویزیت/سرم × نرخ مصوب و پورسانت خالص).',
    icon: Activity,
    target: '/provider-dashboard',
  },
  {
    userId: 'u-accountant',
    title: 'حسابدار کلینیک',
    person: 'مریم حسینی',
    username: 'finance',
    summary: 'ورود مستقیم به حسابداری جامع کلینیک (ثبت ورودی/مخارج، ایمپورت اکسل بانک، شرکا و ارسال درخواست حذف).',
    icon: Wallet,
    target: '/accounting',
  },
  {
    userId: 'u-viewer',
    title: 'حسابدار فقط‌خواندنی (شریک)',
    person: 'مهندس آرش مرادی',
    username: 'viewer',
    summary: 'مشاهده کامل داشبورد حسابداری، سهم شرکا، مطالبات بیمه و گزارش‌ها بدون امکان تغییر یا حذف.',
    icon: Eye,
    target: '/accounting',
  },
  {
    userId: 'u-insurance',
    title: 'مسئول بیمه (کاردکس دندان)',
    person: 'فاطمه کریمی',
    username: 'bimeh',
    summary: 'بررسی کاردکس درمان‌های انجام‌شده، علامت‌گذاری ردیف‌های «ارسال به بیمه» و ایمپورت تعرفه بیمه‌ها.',
    icon: Send,
    target: '/dental',
  },
];

export default function MultiBranchLoginPage() {
  const router = useRouter();
  const { branches, activeBranchId, loginWithCredentials, loginAs } = useClinic();

  const activeBranches = branches.filter((b) => b.active);
  const [selectedBranchId, setSelectedBranchId] = useState(
    activeBranchId || activeBranches[0]?.id || 'br-1'
  );
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('123');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = loginWithCredentials(username, password, selectedBranchId);
    if (!res.ok || !res.user) {
      setError(res.error ?? 'خطا در ورود به سامانه.');
      return;
    }
    router.push(getDefaultRouteForRole(res.user.role));
  };

  const handleQuickLogin = (userId: string, target: string) => {
    setError(null);
    loginAs(userId, selectedBranchId);
    router.push(target);
  };

  return (
    <div className="min-h-dvh bg-slate-50 flex flex-col justify-between overflow-x-hidden">
      {/* Minimal Clean Top Bar */}
      <header className="w-full border-b border-slate-200/80 bg-white px-4 sm:px-6 py-3.5">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <BrandLogo size="md" showSubtitle />
          <div className="text-xs text-slate-500 flex items-center gap-2 whitespace-nowrap">
            <span dir="ltr">{CLINIC_DOMAIN}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{toPersianDigits(CURRENT_SHAMSI_DATE)}</span>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-8 lg:py-10">
        <div className="animate-page-enter w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Login Form Card (5 cols) */}
          <section className="lg:col-span-5 bg-white border border-slate-200/90 rounded-2xl p-6 sm:p-8 shadow-sm flex flex-col justify-between">
            <div className="space-y-6">
              <div className="space-y-2">
                <p className="text-xs font-medium text-teal-700">
                  {CLINIC_DISPLAY_NAME} · سامانه پذیرش، کلینیک و حسابداری
                </p>
                <h1 className="text-2xl font-bold text-slate-900 leading-snug">
                  ورود به سامانه پذیرش پاستور
                </h1>
                <p className="text-xs text-slate-500 leading-6">
                  لطفاً شعبه کاری، نام کاربری و رمز عبور خود را وارد کنید. دندانپزشکان، پزشکان اورژانس، حسابداران و مسئول بیمه به‌صورت مستقیم وارد داشبورد اختصاصی نقش خود می‌شوند.
                </p>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="login-branch"
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    انتخاب شعبه کلینیک
                  </label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-indigo-600 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      id="login-branch"
                      value={selectedBranchId}
                      onChange={(e) => setSelectedBranchId(e.target.value)}
                      className="w-full ps-10 pe-3 py-2.5 text-sm border border-slate-200 rounded-xl bg-slate-50/50 focus:bg-white focus:outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 transition-all"
                    >
                      {activeBranches.map((br) => (
                        <option key={br.id} value={br.id}>
                          {br.name} ({br.code})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="login-username"
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    نام کاربری
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="login-username"
                      type="text"
                      required
                      dir="ltr"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="admin"
                      className="w-full ps-10 pe-3 py-2.5 text-sm border border-slate-200 rounded-xl bg-white text-left focus:outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    رمز عبور
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="login-password"
                      type="password"
                      required
                      dir="ltr"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="•••"
                      className="w-full ps-10 pe-3 py-2.5 text-sm border border-slate-200 rounded-xl bg-white text-left focus:outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 transition-all"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-sm transition-colors cursor-pointer"
                >
                  <span>ورود به سامانه</span>
                  <ArrowLeft className="w-4 h-4" />
                </button>
              </form>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between gap-2">
              <span>
                رمز پیش‌فرض دمو برای همه کاربران:{' '}
                <strong dir="ltr" className="text-slate-800">
                  123
                </strong>
              </span>
              <span className="text-teal-700 font-medium">متصل به وام پاستور پلاس</span>
            </div>
          </section>

          {/* 1-Click Demo Role Access Panel (7 cols) */}
          <section className="lg:col-span-7 bg-white border border-slate-200/90 rounded-2xl p-6 sm:p-8 shadow-sm flex flex-col justify-between space-y-5">
            <div className="space-y-1.5">
              <h2 className="text-base font-bold text-slate-900">
                ورود سریع دمو بر اساس نقش پرسنلی ({toPersianDigits(QUICK_DEMO_ACCOUNTS.length)} نقش)
              </h2>
              <p className="text-xs text-slate-500 leading-6">
                برای ارزیابی سریع تمامی ماژول‌ها در شعبه انتخاب‌شده، روی هر نقش کلیک کنید تا مستقیم به صفحه اختصاصی همان نقش هدایت شوید.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {QUICK_DEMO_ACCOUNTS.map((acc) => {
                const Icon = acc.icon;
                return (
                  <button
                    key={acc.userId}
                    type="button"
                    onClick={() => handleQuickLogin(acc.userId, acc.target)}
                    className="group text-start p-3.5 rounded-xl border border-slate-200/90 hover:border-indigo-400 hover:bg-indigo-50/35 transition-all flex flex-col justify-between gap-2.5 cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white transition-colors flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 truncate">
                            {acc.title}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate mt-0.5">
                            {acc.person} · <span dir="ltr">{acc.username}</span>
                          </div>
                        </div>
                      </div>
                      <ArrowLeft className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 shrink-0 mt-1 transition-transform group-hover:-translate-x-0.5" />
                    </div>
                    <p className="text-[11px] text-slate-600 leading-5">{acc.summary}</p>
                  </button>
                );
              })}
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 text-xs text-slate-600 leading-6">
              <strong className="text-slate-900">شیفت‌های استاندارد:</strong> صبح (۰۸ تا ۱۴) · عصر (۱۴ تا ۲۰) · شب (۲۰ تا ۰۸) — واحد یکپارچه مبالغ: <strong>تومان</strong>
            </div>
          </section>
        </div>
      </main>

      <footer className="px-6 py-4 text-center text-xs text-slate-500 border-t border-slate-200/60 bg-white/70">
        {CLINIC_DISPLAY_NAME} · سامانه جامع پذیرش، کلینیک و حسابداری ({CLINIC_DOMAIN})
      </footer>
    </div>
  );
}
