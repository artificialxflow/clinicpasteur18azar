'use client';

import React, { useState } from 'react';
import {
  ArrowLeftRight,
  Building2,
  Eye,
  LayoutDashboard,
  Lock,
  PieChart,
  ShieldCheck,
  WalletCards,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { AccountingDashboardTab } from '@/components/accounting/AccountingDashboardTab';
import { AccountingLedgerTab } from '@/components/accounting/AccountingLedgerTab';
import { AccountingPartnersTab } from '@/components/accounting/AccountingPartnersTab';
import { AccountingPartnerPersonalTab } from '@/components/accounting/AccountingPartnerPersonalTab';
import { AccountingInsuranceClaimsTab } from '@/components/accounting/AccountingInsuranceClaimsTab';
import { AccountingClosingTab } from '@/components/accounting/AccountingClosingTab';
import { useClinic } from '@/src/context/ClinicContext';
import { ROLE_LABELS, isManagerRole, toPersianDigits } from '@/src/lib/format';

type AccountingTabKey =
  | 'dashboard'
  | 'ledger'
  | 'partners'
  | 'personal'
  | 'insurance'
  | 'closing';

export default function ClinicAccountingPage() {
  const { currentUser, activeBranch, activeBranchId, accountingTransactions } = useClinic();
  const [activeTab, setActiveTab] = useState<AccountingTabKey>('dashboard');

  const role = currentUser?.role;
  const hasAccess =
    isManagerRole(role) ||
    role === 'accountant' ||
    role === 'account_viewer' ||
    role === 'insurance_officer';

  const pendingDeletesCount = accountingTransactions.filter(
    (t) => t.branchId === activeBranchId && Boolean(t.deleteRequestedBy)
  ).length;

  const tabs: Array<{
    key: AccountingTabKey;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { key: 'dashboard', label: '۱. داشبورد حسابداری', icon: LayoutDashboard },
    { key: 'ledger', label: '۲. ثبت ورودی، مخارج و اکسل بانک', icon: ArrowLeftRight },
    { key: 'partners', label: '۳. سود شرکا', icon: PieChart },
    { key: 'personal', label: '۴. واریز و برداشت شخصی شرکا', icon: WalletCards },
    { key: 'insurance', label: '۵. بیمه‌ها؛ ارسالی و دریافتی', icon: Building2 },
    {
      key: 'closing',
      label: '۶. بستن دوره مالی و لاگ تغییرات',
      icon: Lock,
      badge: pendingDeletesCount,
    },
  ];

  if (!hasAccess) {
    return (
      <AppShell
        title="حسابداری جامع کلینیک"
        subtitle="دسترسی این بخش محدود به مدیر کل، حسابدار و مشاهده‌کننده حساب است."
      >
        <div className="bg-white border border-rose-200 rounded-xl p-8 text-center space-y-2">
          <Lock className="w-8 h-8 text-rose-500 mx-auto" />
          <div className="text-sm font-bold text-slate-900">عدم مجوز دسترسی به حسابداری</div>
          <p className="text-xs text-slate-500">
            نقش فعلی شما ({role ? ROLE_LABELS[role] : '—'}) مجوز مشاهده یا ویرایش دفاتر حسابداری کلینیک را ندارد.
          </p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="حسابداری جامع کلینیک"
      subtitle={`درمانگاه شبانه‌روزی پاستور · ${activeBranch.name} · تمامی مبالغ به تومان`}
      actions={
        <div className="flex items-center gap-2">
          {role === 'account_viewer' ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
              <Eye className="w-4 h-4" />
              حالت مشاهده‌کننده (فقط خواندنی)
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-bold">
              <ShieldCheck className="w-4 h-4" />
              سطح دسترسی: {role ? ROLE_LABELS[role] : '—'}
            </span>
          )}
        </div>
      }
    >
      {/* 6-Tab Navigation Strip */}
      <div className="no-print bg-white border border-slate-200 rounded-xl p-1.5 flex flex-wrap gap-1.5">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg text-xs font-bold transition-colors ${
                active
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
              {tab.badge && tab.badge > 0 ? (
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums ${
                    active ? 'bg-white text-indigo-700' : 'bg-rose-100 text-rose-700'
                  }`}
                >
                  {toPersianDigits(tab.badge)}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {activeTab === 'dashboard' && <AccountingDashboardTab />}
      {activeTab === 'ledger' && <AccountingLedgerTab />}
      {activeTab === 'partners' && <AccountingPartnersTab />}
      {activeTab === 'personal' && <AccountingPartnerPersonalTab />}
      {activeTab === 'insurance' && <AccountingInsuranceClaimsTab />}
      {activeTab === 'closing' && <AccountingClosingTab />}
    </AppShell>
  );
}
