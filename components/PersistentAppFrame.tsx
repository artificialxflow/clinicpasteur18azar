'use client';

import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  Activity,
  AlertTriangle,
  Ban,
  BarChart3,
  Bell,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  CreditCard,
  FileSpreadsheet,
  FlaskConical,
  HeartPulse,
  LayoutGrid,
  LogOut,
  Menu,
  Package,
  Percent,
  ReceiptText,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Tags,
  TrendingUp,
  Type,
  User,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { BrandLogo } from '@/components/BrandLogo';
import { useClinic } from '@/src/context/ClinicContext';
import {
  CLINIC_DISPLAY_NAME,
  CURRENT_SHAMSI_DATE,
  DEPARTMENT_LABELS,
  ROLE_LABELS,
  getDefaultRouteForRole,
  toPersianDigits,
} from '@/src/lib/format';
import type { Department, StaffRole } from '@/src/types/clinic';

interface NavSubItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: StaffRole[];
  department?: Department;
}

interface NavGroup {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  items: NavSubItem[];
}

const ALL_CLINICAL_ROLES: StaffRole[] = [
  'superadmin',
  'manager',
  'reception',
  'accountant',
  'account_viewer',
  'insurance_officer',
  'dentist',
  'specialist_dentist',
  'physician',
  'specialist_physician',
  'nurse',
];

const MANAGER_ROLES: StaffRole[] = ['superadmin', 'manager'];
const FINANCE_ROLES: StaffRole[] = ['superadmin', 'manager', 'accountant', 'account_viewer'];

const NAV_GROUPS: NavGroup[] = [
  {
    id: 'departments',
    label: 'بخش‌های کلینیک',
    icon: LayoutGrid,
    items: [
      { href: '/workspace', label: 'انتخاب بخش‌ها', icon: LayoutGrid, roles: ALL_CLINICAL_ROLES },
      {
        href: '/provider-dashboard',
        label: 'داشبورد کارکرد پزشک/دندانپزشک',
        icon: TrendingUp,
        roles: [
          'superadmin',
          'manager',
          'accountant',
          'dentist',
          'specialist_dentist',
          'physician',
          'specialist_physician',
        ],
      },
      {
        href: '/dental',
        label: 'دندانپزشکی و کاردکس',
        icon: HeartPulse,
        roles: ['superadmin', 'manager', 'reception', 'dentist', 'specialist_dentist', 'insurance_officer'],
        department: 'dental',
      },
      {
        href: '/dental/lab',
        label: 'لابراتوار دندانپزشکی (۳مرحله‌ای)',
        icon: FlaskConical,
        roles: ['superadmin', 'manager', 'reception', 'dentist', 'specialist_dentist'],
        department: 'dental',
      },
      {
        href: '/emergency',
        label: 'بخش اورژانس',
        icon: Activity,
        roles: ['superadmin', 'manager', 'reception', 'physician', 'nurse'],
        department: 'emergency',
      },
      {
        href: '/laser',
        label: 'لیزر و زیبایی',
        icon: Sparkles,
        roles: ['superadmin', 'manager', 'reception', 'specialist_physician', 'nurse'],
        department: 'laser',
      },
      {
        href: '/specialists',
        label: 'کلینیک متخصصین',
        icon: Stethoscope,
        roles: ['superadmin', 'manager', 'reception', 'specialist_physician'],
        department: 'specialists',
      },
    ],
  },
  {
    id: 'patients',
    label: 'پذیرش و پرونده بیماران',
    icon: Users,
    items: [
      {
        href: '/patients',
        label: 'فهرست پرونده‌ها',
        icon: Users,
        roles: ALL_CLINICAL_ROLES,
      },
      {
        href: '/patients/new',
        label: 'تشکیل پرونده جدید',
        icon: UserPlus,
        roles: ['superadmin', 'manager', 'reception', 'dentist', 'physician'],
      },
      {
        href: '/invoices/v-337024',
        label: 'قبض و چاپ حرارتی',
        icon: ReceiptText,
        roles: ['superadmin', 'manager', 'reception', 'accountant', 'insurance_officer'],
      },
    ],
  },
  {
    id: 'finance',
    label: 'حسابداری جامع و صندوق',
    icon: Wallet,
    items: [
      {
        href: '/accounting',
        label: 'حسابداری جامع کلینیک (۶ بخش)',
        icon: BarChart3,
        roles: FINANCE_ROLES,
      },
      {
        href: '/treasury',
        label: 'گردش صندوق شیفت',
        icon: Wallet,
        roles: ['superadmin', 'manager', 'accountant'],
      },
      {
        href: '/reports/income',
        label: 'درآمد بیمه‌های طرف قرارداد',
        icon: BarChart3,
        roles: ['superadmin', 'manager', 'accountant', 'account_viewer', 'insurance_officer'],
      },
      {
        href: '/reports/copies',
        label: 'لیست نسخ و ابطال',
        icon: FileSpreadsheet,
        roles: ['superadmin', 'manager', 'accountant', 'insurance_officer'],
      },
    ],
  },
  {
    id: 'inventory',
    label: 'انبارداری مجزا',
    icon: Package,
    items: [
      {
        href: '/inventory',
        label: 'انبار دندانپزشکی و اورژانس',
        icon: Package,
        roles: ['superadmin', 'manager', 'reception', 'accountant', 'nurse', 'dentist'],
      },
    ],
  },
  {
    id: 'management',
    label: 'مدیریت و گزارش‌ها',
    icon: ShieldCheck,
    items: [
      {
        href: '/reports/comprehensive',
        label: 'گزارش‌گیری جامع شعب',
        icon: ClipboardList,
        roles: FINANCE_ROLES,
      },
      {
        href: '/management/branches',
        label: 'مدیریت شعب کلینیک',
        icon: Building2,
        roles: MANAGER_ROLES,
      },
      {
        href: '/settings/users',
        label: 'کاربران و دسترسی شعبه',
        icon: ShieldCheck,
        roles: MANAGER_ROLES,
      },
      {
        href: '/tariffs',
        label: 'خدمات و تعرفه‌ها',
        icon: Tags,
        roles: ['superadmin', 'manager', 'reception', 'accountant', 'insurance_officer'],
      },
      {
        href: '/tariffs/discounts',
        label: 'بیمه‌ها و گروه‌های تخفیف',
        icon: Percent,
        roles: ['superadmin', 'manager', 'insurance_officer'],
      },
      {
        href: '/management/commissions',
        label: 'پورسانت پزشکان و پرسنل',
        icon: CreditCard,
        roles: ['superadmin', 'manager', 'accountant', 'account_viewer'],
      },
      {
        href: '/settings/void-reasons',
        label: 'علت‌های ابطال قبض',
        icon: Ban,
        roles: MANAGER_ROLES,
      },
    ],
  },
];

const ROUTE_TITLES: Record<string, string> = {
  '/workspace': 'انتخاب بخش‌های کلینیک',
  '/provider-dashboard': 'داشبورد کارکرد پزشک و دندانپزشک',
  '/dental': 'بخش دندانپزشکی و کاردکس دیجیتال',
  '/dental/lab': 'پیگیری ۳مرحله‌ای لابراتوار دندانپزشکی',
  '/emergency': 'بخش اورژانس و استعلام آنلاین',
  '/laser': 'بخش لیزر و زیبایی',
  '/specialists': 'کلینیک متخصصین',
  '/accounting': 'حسابداری جامع کلینیک',
  '/desk': 'میز پذیرش سریع',
  '/patients': 'فهرست پرونده‌های بیماران',
  '/patients/new': 'تشکیل پرونده جدید',
  '/treasury': 'گردش صندوق شیفت',
  '/reports/income': 'درآمد بیمه‌های طرف قرارداد',
  '/reports/copies': 'لیست نسخ',
  '/reports/comprehensive': 'گزارش‌گیری جامع چندبعدی',
  '/inventory': 'انبارداری تفکیک‌شده (دندانپزشکی و اورژانس)',
  '/management/branches': 'مدیریت شعب کلینیک',
  '/management/commissions': 'مدیریت پورسانت پرسنل',
  '/tariffs': 'خدمات و تعرفه‌ها',
  '/tariffs/discounts': 'بیمه‌ها و گروه‌های تخفیف',
  '/settings/void-reasons': 'علت‌های ابطال قبض',
  '/settings/users': 'کاربران و دسترسی شعبه‌ای',
};

const QUICK_DEPARTMENTS: Array<{ id: Department; href: string; label: string }> = [
  { id: 'dental', href: '/dental', label: 'دندانپزشکی' },
  { id: 'emergency', href: '/emergency', label: 'اورژانس' },
  { id: 'laser', href: '/laser', label: 'لیزر و زیبایی' },
  { id: 'specialists', href: '/specialists', label: 'متخصصین' },
];

type FontScale = 'compact' | 'balanced' | 'comfortable';

const FONT_SCALE_STORAGE_KEY = 'pasteur_font_scale';

const FONT_SCALE_OPTIONS: Array<{ id: FontScale; label: string }> = [
  { id: 'compact', label: 'فشرده' },
  { id: 'balanced', label: 'متعادل' },
  { id: 'comfortable', label: 'درشت‌تر' },
];

const fontScaleListeners = new Set<() => void>();

function readFontScaleSnapshot(): FontScale {
  if (typeof window === 'undefined') return 'balanced';
  const stored = window.localStorage.getItem(FONT_SCALE_STORAGE_KEY);
  if (stored === 'compact' || stored === 'balanced' || stored === 'comfortable') {
    return stored;
  }
  return 'balanced';
}

function subscribeFontScale(listener: () => void) {
  fontScaleListeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === FONT_SCALE_STORAGE_KEY) listener();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage);
  }
  return () => {
    fontScaleListeners.delete(listener);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorage);
    }
  };
}

function setPersistedFontScale(next: FontScale) {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(FONT_SCALE_STORAGE_KEY, next);
    document.documentElement.dataset.fontScale = next;
  }
  fontScaleListeners.forEach((fn) => fn());
}

const MENU_SPRING = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 34,
  mass: 0.75,
};

function findGroupForPath(pathname: string): string {
  for (const grp of NAV_GROUPS) {
    if (
      grp.items.some((item) =>
        item.href === '/invoices/v-337024'
          ? pathname.startsWith('/invoices/')
          : pathname === item.href || pathname.startsWith(`${item.href}/`)
      )
    ) {
      return grp.id;
    }
  }
  return 'departments';
}

export function PersistentAppFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    branches,
    activeBranch,
    activeBranchId,
    setActiveBranchId,
    setActiveDepartment,
    currentUser,
    switchRole,
    logout,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    toasts,
    dismissToast,
  } = useClinic();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openGroupId, setOpenGroupId] = useState<string>(() => findGroupForPath(pathname));
  const [openPopover, setOpenPopover] = useState<'branch' | 'notifications' | 'profile' | null>(
    null
  );
  const [prevPathname, setPrevPathname] = useState(pathname);

  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setOpenGroupId(findGroupForPath(pathname));
    setMobileMenuOpen(false);
    setOpenPopover(null);
  }

  const scrollViewportRef = useRef<HTMLDivElement>(null);
  const branchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const fontScale = useSyncExternalStore<FontScale>(
    subscribeFontScale,
    readFontScaleSnapshot,
    () => 'balanced'
  );

  // Sync font scale attribute on root <html>
  useEffect(() => {
    document.documentElement.dataset.fontScale = fontScale;
  }, [fontScale]);

  // Reset scroll position smoothly on route change
  useEffect(() => {
    if (scrollViewportRef.current) {
      scrollViewportRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [pathname]);

  // Reliable click-outside & Escape handler for all popovers and mobile drawer
  useEffect(() => {
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (
        openPopover === 'branch' &&
        branchRef.current &&
        !branchRef.current.contains(target)
      ) {
        setOpenPopover(null);
      }
      if (
        openPopover === 'notifications' &&
        notifRef.current &&
        !notifRef.current.contains(target)
      ) {
        setOpenPopover(null);
      }
      if (
        openPopover === 'profile' &&
        profileRef.current &&
        !profileRef.current.contains(target)
      ) {
        setOpenPopover(null);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenPopover(null);
        setMobileMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openPopover]);

  const activeRole: StaffRole = currentUser?.role ?? 'manager';
  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  // Login page renders full-screen without sidebar chrome
  if (pathname === '/') {
    return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
  }

  const pageTitle = pathname.startsWith('/invoices/')
    ? 'قبض و چاپ حرارتی'
    : ROUTE_TITLES[pathname] ?? CLINIC_DISPLAY_NAME;

  const handleToggleGroup = (groupId: string) => {
    setOpenGroupId((prev) => (prev === groupId ? '' : groupId));
  };

  const handleSignOut = () => {
    setMobileMenuOpen(false);
    setOpenPopover(null);
    logout();
    router.push('/');
  };

  const handleQuickRoleSwitch = (role: StaffRole) => {
    switchRole(role);
    setOpenPopover(null);
    router.push(getDefaultRouteForRole(role));
  };

  const visibleGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => item.roles.includes(activeRole)),
  })).filter((group) => group.items.length > 0);

  const activeBranches = branches.filter((b) => b.active);

  const renderSidebarContent = (mode: 'desktop' | 'mobile') => (
    <div className="flex h-full flex-col bg-white">
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-200/80 shrink-0">
        <Link
          href="/workspace"
          prefetch
          onClick={() => setMobileMenuOpen(false)}
          className="focus-visible:outline-2 focus-visible:outline-indigo-600 rounded-lg"
        >
          <BrandLogo size="md" showSubtitle />
        </Link>
        {mode === 'mobile' && (
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="بستن منو"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Active Branch Context Strip */}
      <div className="px-4 py-2.5 bg-indigo-50/60 border-b border-indigo-100 flex items-center justify-between gap-2 text-xs shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Building2 className="w-4 h-4 text-indigo-600 shrink-0" />
          <span className="font-medium text-indigo-950 truncate">{activeBranch.name}</span>
        </div>
        <span className="text-[11px] text-indigo-600 tabular-nums shrink-0">
          {activeBranch.code}
        </span>
      </div>

      {/* Single-Open Collapsible Accordion Sidebar Navigation */}
      <nav
        className="flex-1 overflow-y-auto pasteur-scroll-subtle px-3 py-3 space-y-1.5"
        aria-label="منوی اصلی سامانه"
      >
        {visibleGroups.map((group) => {
          const GroupIcon = group.icon;
          const isOpen = openGroupId === group.id;
          const hasActiveChild = group.items.some((item) =>
            item.href === '/invoices/v-337024'
              ? pathname.startsWith('/invoices/')
              : pathname === item.href
          );

          return (
            <div key={group.id} className="rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => handleToggleGroup(group.id)}
                aria-expanded={isOpen}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  hasActiveChild
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-700 hover:bg-slate-100/80'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <GroupIcon
                    className={`w-4 h-4 shrink-0 ${
                      hasActiveChild ? 'text-indigo-600' : 'text-slate-500'
                    }`}
                  />
                  <span className="truncate">{group.label}</span>
                </span>
                <ChevronDown
                  className={`w-4 h-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                    isOpen ? 'rotate-180 text-indigo-600' : ''
                  }`}
                />
              </button>

              <div
                className={`grid transition-[grid-template-rows] duration-250 ease-out ${
                  isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                }`}
              >
                <div className="overflow-hidden">
                  <ul className="pt-1 pb-1.5 ps-2 space-y-0.5">
                    {group.items.map((item) => {
                      const ItemIcon = item.icon;
                      const isActive =
                        item.href === '/invoices/v-337024'
                          ? pathname.startsWith('/invoices/')
                          : pathname === item.href;

                      return (
                        <li key={item.href}>
                          <Link
                            href={item.href}
                            prefetch
                            onClick={() => {
                              if (item.department) setActiveDepartment(item.department);
                              setMobileMenuOpen(false);
                            }}
                            className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs transition-colors whitespace-nowrap ${
                              isActive
                                ? 'bg-indigo-600 text-white font-medium shadow-xs'
                                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                            }`}
                          >
                            <ItemIcon
                              className={`w-3.5 h-3.5 shrink-0 ${
                                isActive ? 'text-white' : 'text-teal-700'
                              }`}
                            />
                            <span className="truncate">{item.label}</span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            </div>
          );
        })}
      </nav>

      {/* Sidebar Footer */}
      <div className="p-3.5 border-t border-slate-200/80 bg-slate-50/80 space-y-2.5 shrink-0">
        <div className="text-xs text-slate-500">
          <div className="font-bold text-slate-900 truncate">
            {currentUser?.displayName ?? 'دکتر سجاد رضاییان'}
          </div>
          <div className="mt-0.5 flex items-center gap-1.5 text-[11px]">
            <span>{ROLE_LABELS[activeRole]}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{toPersianDigits(CURRENT_SHAMSI_DATE)}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-indigo-700 bg-white border border-slate-200 rounded-lg hover:bg-indigo-50 transition-colors cursor-pointer whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>خروج / تغییر شعبه و کاربر</span>
        </button>
      </div>
    </div>
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="app-shell-frame h-dvh w-full overflow-hidden flex bg-slate-50/70 text-slate-900">
        {/* Desktop Persistent Sidebar */}
        <aside className="no-print hidden lg:flex lg:w-[268px] lg:flex-col border-e border-slate-200/80 h-full shrink-0 bg-white">
          {renderSidebarContent('desktop')}
        </aside>

        {/* Mobile RTL Slide-Over Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <div className="no-print fixed inset-0 z-50 lg:hidden flex">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
                onClick={() => setMobileMenuOpen(false)}
              />
              <motion.aside
                initial={{ x: 280 }}
                animate={{ x: 0 }}
                exit={{ x: 280 }}
                transition={MENU_SPRING}
                className="relative z-10 w-72 max-w-[85vw] bg-white border-e border-slate-200 h-full shadow-xl"
              >
                {renderSidebarContent('mobile')}
              </motion.aside>
            </div>
          )}
        </AnimatePresence>

        {/* Main Column: Fixed Top Bar + Internal Scroll Area */}
        <div className="flex-1 min-w-0 h-full flex flex-col overflow-hidden">
          <header className="no-print shrink-0 z-30 bg-white border-b border-slate-200/80 px-3 sm:px-5 py-2.5 flex items-center justify-between gap-3">
            {/* Zone 1: Mobile trigger + Breadcrumb */}
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
                aria-label="باز کردن منو"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div className="min-w-0 flex items-center gap-1.5 text-xs text-slate-500">
                <Link
                  href="/workspace"
                  prefetch
                  className="font-bold text-slate-900 hover:text-indigo-600 transition-colors whitespace-nowrap hidden sm:inline"
                >
                  {CLINIC_DISPLAY_NAME}
                </Link>
                <span aria-hidden="true" className="hidden sm:inline">
                  /
                </span>
                <span className="truncate font-medium text-slate-700">{pageTitle}</span>
              </div>
            </div>

            {/* Zone 2: Quick Department Switcher (Desktop) */}
            <div
              className="hidden xl:flex items-center gap-1 p-1 bg-slate-100 border border-slate-200/80 rounded-lg shrink-0"
              role="navigation"
              aria-label="تغییر سریع بخش کلینیک"
            >
              {QUICK_DEPARTMENTS.map((dept) => {
                const active = pathname === dept.href;
                return (
                  <Link
                    key={dept.id}
                    href={dept.href}
                    prefetch
                    onClick={() => setActiveDepartment(dept.id)}
                    className={`px-3 py-1 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-indigo-600 text-white font-medium shadow-xs'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                    }`}
                  >
                    {dept.label}
                  </Link>
                );
              })}
            </div>

            {/* Zone 3: Branch Switcher, Notification Center & User Profile */}
            <div className="flex items-center gap-2 shrink-0">
              {/* Branch Switcher Popover */}
              <div ref={branchRef} className="relative">
                <button
                  type="button"
                  onClick={() =>
                    setOpenPopover((prev) => (prev === 'branch' ? null : 'branch'))
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-indigo-50/60 hover:border-indigo-200 text-xs text-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Building2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                  <span className="max-w-[110px] sm:max-w-[150px] truncate font-medium">
                    {activeBranch.name}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </button>

                {openPopover === 'branch' && (
                  <div className="absolute end-0 mt-2 w-[calc(100vw-2rem)] sm:w-72 max-w-[calc(100vw-1.5rem)] bg-white border border-slate-200 rounded-xl shadow-xl z-50 overflow-hidden">
                    <div className="px-3.5 py-2.5 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">انتخاب شعبه فعال</span>
                      <span className="text-[11px] text-slate-500">
                        {toPersianDigits(activeBranches.length)} شعبه فعال
                      </span>
                    </div>
                    <div className="p-1.5 space-y-1 max-h-64 overflow-y-auto">
                      {activeBranches.map((br) => {
                        const isSelected = br.id === activeBranchId;
                        return (
                          <button
                            key={br.id}
                            type="button"
                            onClick={() => {
                              setActiveBranchId(br.id);
                              setOpenPopover(null);
                            }}
                            className={`w-full text-start px-3 py-2 rounded-lg text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-indigo-50 text-indigo-800 font-medium'
                                : 'text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="truncate">{br.name}</div>
                              <div className="text-[11px] text-slate-500 truncate mt-0.5">
                                {br.city} · {br.phone}
                              </div>
                            </div>
                            {isSelected && <Check className="w-4 h-4 text-indigo-600 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Notification Center Popover */}
              <div ref={notifRef} className="relative">
                <button
                  type="button"
                  onClick={() =>
                    setOpenPopover((prev) =>
                      prev === 'notifications' ? null : 'notifications'
                    )
                  }
                  className="relative p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-colors cursor-pointer"
                  aria-label="اعلان‌ها"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -end-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                      {toPersianDigits(unreadCount)}
                    </span>
                  )}
                </button>

                {openPopover === 'notifications' && (
                  <div className="absolute end-0 mt-2 w-[calc(100vw-2rem)] sm:w-96 max-w-[calc(100vw-1.5rem)] bg-white border border-slate-200 rounded-xl shadow-xl z-50 overflow-hidden">
                    <div className="px-3.5 py-3 border-b border-slate-100 bg-slate-50/80 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900">اعلان‌ها</span>
                        {unreadCount > 0 && (
                          <span className="text-[11px] text-indigo-600 font-medium tabular-nums">
                            {toPersianDigits(unreadCount)} خوانده‌نشده
                          </span>
                        )}
                      </div>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllNotificationsRead}
                          className="text-[11px] font-medium text-indigo-600 hover:text-indigo-800 cursor-pointer"
                        >
                          خواندن همه
                        </button>
                      )}
                    </div>

                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                      {notifications.length === 0 ? (
                        <div className="p-8 text-center text-xs text-slate-500">
                          اعلان جدیدی ثبت نشده است.
                        </div>
                      ) : (
                        notifications.map((n) => {
                          const iconColor =
                            n.category === 'medical'
                              ? 'text-rose-600 bg-rose-50'
                              : n.category === 'loan'
                                ? 'text-emerald-700 bg-emerald-50'
                                : n.category === 'inventory'
                                  ? 'text-amber-700 bg-amber-50'
                                  : 'text-indigo-600 bg-indigo-50';
                          const CategoryIcon =
                            n.category === 'medical'
                              ? AlertTriangle
                              : n.category === 'loan'
                                ? CreditCard
                                : n.category === 'inventory'
                                  ? Package
                                  : Wallet;

                          return (
                            <div
                              key={n.id}
                              onClick={() => {
                                markNotificationRead(n.id);
                                if (n.href) {
                                  setOpenPopover(null);
                                  router.push(n.href);
                                }
                              }}
                              className={`p-3.5 flex items-start gap-3 transition-colors cursor-pointer ${
                                n.read ? 'bg-white hover:bg-slate-50' : 'bg-indigo-50/35 hover:bg-indigo-50/60'
                              }`}
                            >
                              <div
                                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${iconColor}`}
                              >
                                <CategoryIcon className="w-4 h-4" />
                              </div>
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-bold text-slate-900 truncate">
                                    {n.title}
                                  </span>
                                  {!n.read && (
                                    <span className="text-[10px] font-medium text-indigo-600 shrink-0">
                                      جدید
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-slate-600 leading-5">
                                  {n.message}
                                </p>
                                <div className="text-[10px] text-slate-400 tabular-nums">
                                  {n.timestamp}
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* User Profile & Role Switcher Popover */}
              <div ref={profileRef} className="relative">
                <button
                  type="button"
                  onClick={() =>
                    setOpenPopover((prev) => (prev === 'profile' ? null : 'profile'))
                  }
                  className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs transition-colors cursor-pointer whitespace-nowrap"
                >
                  <div className="w-6 h-6 rounded-md bg-indigo-600 text-white flex items-center justify-center shrink-0">
                    <User className="w-3.5 h-3.5" />
                  </div>
                  <div className="hidden md:flex flex-col text-start leading-tight">
                    <span className="font-bold text-slate-900">
                      {currentUser?.displayName ?? 'مدیر کلینیک'}
                    </span>
                    <span className="text-[10px] text-slate-500">
                      {ROLE_LABELS[activeRole]}
                    </span>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </button>

                {openPopover === 'profile' && (
                  <div className="absolute end-0 mt-2 w-[calc(100vw-2rem)] sm:w-72 max-w-[calc(100vw-1.5rem)] bg-white border border-slate-200 rounded-xl shadow-xl z-50 overflow-hidden">
                    <div className="p-3.5 border-b border-slate-100 bg-slate-50/70">
                      <div className="text-xs font-bold text-slate-900">
                        {currentUser?.displayName ?? 'کاربر'}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {ROLE_LABELS[activeRole]} · {DEPARTMENT_LABELS.dental} و سایر بخش‌ها
                      </div>
                    </div>

                    {/* User-Selectable Font Size Control */}
                    <div className="p-3 border-b border-slate-100 space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-medium text-slate-600">
                        <span className="inline-flex items-center gap-1.5">
                          <Type className="w-3.5 h-3.5 text-indigo-600" />
                          <span>اندازه نمایش متن</span>
                        </span>
                        <span className="text-[10px] text-slate-500">
                          {FONT_SCALE_OPTIONS.find((o) => o.id === fontScale)?.label}
                        </span>
                      </div>
                      <div
                        className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-100 border border-slate-200/80"
                        role="radiogroup"
                        aria-label="تنظیم اندازه فونت سامانه"
                      >
                        {FONT_SCALE_OPTIONS.map((opt) => {
                          const active = fontScale === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              onClick={() => setPersistedFontScale(opt.id)}
                              className={`px-2 py-1.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                                active
                                  ? 'bg-indigo-600 text-white shadow-xs'
                                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="p-2 border-b border-slate-100 space-y-1">
                      <div className="px-2 py-1 text-[10px] font-medium text-slate-400">
                        تغییر سریع نقش (تست دمو)
                      </div>
                      {(
                        [
                          'superadmin',
                          'reception',
                          'dentist',
                          'physician',
                          'accountant',
                          'account_viewer',
                          'insurance_officer',
                        ] as StaffRole[]
                      ).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => handleQuickRoleSwitch(r)}
                          className={`w-full text-start px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between transition-colors cursor-pointer ${
                            activeRole === r
                              ? 'bg-indigo-50 text-indigo-700 font-medium'
                              : 'text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <span>{ROLE_LABELS[r]}</span>
                          {activeRole === r && <Check className="w-3.5 h-3.5 text-indigo-600" />}
                        </button>
                      ))}
                    </div>

                    <div className="p-2">
                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs text-rose-600 hover:bg-rose-50 font-medium transition-colors cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>خروج به صفحه ورود</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* Main Scrollable Viewport — Zero Horizontal Layout Shift */}
          <main
            ref={scrollViewportRef}
            className="app-scroll-viewport flex-1 overflow-y-auto overflow-x-hidden pasteur-scroll"
          >
            <div className="p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
              {children}
            </div>
          </main>
        </div>

        {/* RTL-Aware Toast Notification Stack */}
        <div
          className="no-print fixed bottom-4 start-4 z-50 flex flex-col gap-2 max-w-[calc(100vw-2rem)] w-80 pointer-events-none"
          aria-live="polite"
        >
          <AnimatePresence>
            {toasts.map((t) => {
              const style =
                t.type === 'success'
                  ? 'border-emerald-200 bg-white text-slate-900'
                  : t.type === 'error'
                    ? 'border-rose-200 bg-rose-50 text-rose-900'
                    : t.type === 'warning'
                      ? 'border-amber-200 bg-amber-50 text-amber-900'
                      : 'border-indigo-200 bg-white text-slate-900';

              return (
                <motion.div
                  key={t.id}
                  initial={{ opacity: 0, y: 12, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.98 }}
                  transition={{ duration: 0.2 }}
                  className={`pointer-events-auto rounded-xl border shadow-lg p-3.5 flex items-start gap-2.5 text-xs ${style}`}
                >
                  <CheckCircle2
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      t.type === 'error'
                        ? 'text-rose-600'
                        : t.type === 'warning'
                          ? 'text-amber-600'
                          : t.type === 'info'
                            ? 'text-indigo-600'
                            : 'text-emerald-600'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="font-bold">{t.title}</div>
                    {t.message && (
                      <div className="text-[11px] opacity-80 mt-0.5 leading-5">
                        {t.message}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => dismissToast(t.id)}
                    className="text-slate-400 hover:text-slate-700 cursor-pointer shrink-0"
                    aria-label="بستن اعلان"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      </div>
    </MotionConfig>
  );
}
