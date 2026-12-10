'use client';

import React, { useMemo, useState } from 'react';
import { Edit3, Plus, Search, Tags, Trash2, X } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { SegmentedTabs } from '@/components/SegmentedTabs';
import { useClinic } from '@/src/context/ClinicContext';
import {
  DEPARTMENT_LABELS,
  EMERGENCY_CATEGORY_LABELS,
  formatRials,
  toEnglishDigits,
  toPersianDigits,
} from '@/src/lib/format';
import type { Department, EmergencyCategory, Tariff } from '@/src/types/clinic';

export default function TariffsPage() {
  const {
    services,
    tariffs,
    insuranceCompanies,
    addService,
    upsertTariff,
    deleteTariff,
  } = useClinic();

  const [deptFilter, setDeptFilter] = useState<'all' | Department>('all');
  const [search, setSearch] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Add/Edit Tariff Modal
  const [tariffModalOpen, setTariffModalOpen] = useState(false);
  const [editingTariffId, setEditingTariffId] = useState<string | undefined>(undefined);
  const [tServiceId, setTServiceId] = useState(services[0]?.id ?? '');
  const [tInsurer, setTInsurer] = useState('آزاد');
  const [tAmount, setTAmount] = useState('');
  const [tTitle, setTTitle] = useState('');

  // Add New Service Modal
  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [sDept, setSDept] = useState<Department>('dental');
  const [sEmergCat, setSEmergCat] = useState<EmergencyCategory>('gp_visit');
  const [sCode, setSCode] = useState('');
  const [sTitle, setSTitle] = useState('');
  const [sFreePrice, setSFreePrice] = useState('');
  const [sInsuredPrice, setSInsuredPrice] = useState('');

  const insurerOptions = useMemo(
    () => ['آزاد', ...insuranceCompanies.filter((i) => i.active).map((i) => i.name)],
    [insuranceCompanies]
  );

  const filteredTariffs = useMemo(() => {
    const q = toEnglishDigits(search.trim().toLowerCase());
    return tariffs.filter((t) => {
      const srv = services.find((s) => s.id === t.serviceId);
      if (!srv) return false;
      if (deptFilter !== 'all' && srv.department !== deptFilter) return false;
      if (!q) return true;
      const hay = toEnglishDigits(
        `${srv.code} ${srv.title} ${t.insurerName} ${t.title}`.toLowerCase()
      );
      return hay.includes(q);
    });
  }, [tariffs, services, deptFilter, search]);

  const openNewTariff = () => {
    setEditingTariffId(undefined);
    setTServiceId(services[0]?.id ?? '');
    setTInsurer('آزاد');
    setTAmount('');
    setTTitle('');
    setErrorMsg('');
    setTariffModalOpen(true);
  };

  const openEditTariff = (t: Tariff) => {
    setEditingTariffId(t.id);
    setTServiceId(t.serviceId);
    setTInsurer(t.insurerName);
    setTAmount(String(t.amount));
    setTTitle(t.title);
    setErrorMsg('');
    setTariffModalOpen(true);
  };

  const handleSaveTariff = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(toEnglishDigits(tAmount).replace(/[^\d]/g, ''));
    const srv = services.find((s) => s.id === tServiceId);
    const res = upsertTariff({
      id: editingTariffId,
      serviceId: tServiceId,
      insurerName: tInsurer,
      amount: numeric,
      title: tTitle.trim() || `${srv?.title ?? 'خدمت'} (${tInsurer})`,
    });
    if (!res.ok) {
      setErrorMsg(res.error ?? 'خطا در ذخیره تعرفه.');
      return;
    }
    setTariffModalOpen(false);
  };

  const handleSaveNewService = (e: React.FormEvent) => {
    e.preventDefault();
    const free = Number(toEnglishDigits(sFreePrice).replace(/[^\d]/g, '')) || 0;
    const insured = Number(toEnglishDigits(sInsuredPrice).replace(/[^\d]/g, '')) || Math.round(free * 0.75);
    const res = addService({
      department: sDept,
      emergencyCategory: sDept === 'emergency' ? sEmergCat : undefined,
      code: sCode,
      title: sTitle,
      freePrice: free,
      insuredPrice: insured,
    });
    if (!res.ok) {
      setErrorMsg(res.error ?? 'خطا در ثبت خدمت.');
      return;
    }
    setSCode('');
    setSTitle('');
    setSFreePrice('');
    setSInsuredPrice('');
    setServiceModalOpen(false);
  };

  return (
    <AppShell
      title="خدمات و تعرفه‌های آزاد و بیمه‌ای"
      subtitle="مدیریت فهرست خدمات تمامی بخش‌ها و تنظیم تعرفه‌های مجزا برای هر شرکت بیمه"
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setErrorMsg('');
              setServiceModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-teal-700 text-white hover:bg-teal-800 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>تعریف خدمت جدید</span>
          </button>
          <button
            type="button"
            onClick={openNewTariff}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer"
          >
            <Tags className="w-4 h-4" />
            <span>تعرفه جدید</span>
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
          <SegmentedTabs
            value={deptFilter}
            onChange={(val) => setDeptFilter(val as 'all' | Department)}
            items={[
              { value: 'all', label: 'همه بخش‌ها' },
              { value: 'dental', label: 'دندانپزشکی' },
              { value: 'emergency', label: 'اورژانس' },
              { value: 'laser', label: 'لیزر و زیبایی' },
              { value: 'specialists', label: 'متخصصین' },
            ]}
          />

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجوی خدمت، کد یا بیمه..."
              className="w-full ps-9 pe-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <section className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 text-[11px]">
                  <th className="py-2.5 text-start font-medium">کد خدمت</th>
                  <th className="py-2.5 text-start font-medium">عنوان خدمت و بخش</th>
                  <th className="py-2.5 text-start font-medium">طرف قرارداد / بیمه</th>
                  <th className="py-2.5 text-start font-medium">مبلغ تعرفه (تومان)</th>
                  <th className="py-2.5 text-end font-medium">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTariffs.map((t) => {
                  const srv = services.find((s) => s.id === t.serviceId);
                  return (
                    <tr key={t.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 font-bold text-indigo-700 tabular-nums">
                        {toPersianDigits(srv?.code ?? '—')}
                      </td>
                      <td className="py-2.5">
                        <div className="font-bold text-slate-900">{srv?.title ?? t.title}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {srv ? DEPARTMENT_LABELS[srv.department] : ''}
                          {srv?.emergencyCategory
                            ? ` · ${EMERGENCY_CATEGORY_LABELS[srv.emergencyCategory]}`
                            : ''}
                        </div>
                      </td>
                      <td className="py-2.5">
                        <span
                          className={`font-medium ${
                            t.insurerName === 'آزاد' ? 'text-slate-700' : 'text-teal-700'
                          }`}
                        >
                          {t.insurerName}
                        </span>
                      </td>
                      <td className="py-2.5 font-bold text-slate-900 tabular-nums">
                        {formatRials(t.amount)} تومان
                      </td>
                      <td className="py-2.5 text-end">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditTariff(t)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                            aria-label="ویرایش تعرفه"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteTariff(t.id)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            aria-label="حذف تعرفه"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Add/Edit Tariff Modal */}
      {tariffModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveTariff}
            className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {editingTariffId ? 'ویرایش تعرفه' : 'ثبت تعرفه جدید'}
              </h3>
              <button
                type="button"
                onClick={() => setTariffModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {errorMsg && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                {errorMsg}
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-600 mb-1">خدمت</label>
                <select
                  value={tServiceId}
                  onChange={(e) => setTServiceId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  {services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title} ({DEPARTMENT_LABELS[s.department]})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-slate-600 mb-1">نوع تعرفه (آزاد یا بیمه)</label>
                <select
                  value={tInsurer}
                  onChange={(e) => setTInsurer(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  {insurerOptions.map((ins) => (
                    <option key={ins} value={ins}>
                      {ins}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-slate-600 mb-1">مبلغ تعرفه (تومان) *</label>
                <input
                  required
                  value={tAmount}
                  onChange={(e) => setTAmount(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">شرح دلخواه (اختیاری)</label>
                <input
                  value={tTitle}
                  onChange={(e) => setTTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTariffModalOpen(false)}
                className="px-4 py-2 text-xs rounded-lg border border-slate-200 text-slate-600 cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-bold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer"
              >
                ذخیره تعرفه
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Service Modal */}
      {serviceModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveNewService}
            className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">تعریف خدمت جدید با تعرفه دوگانه</h3>
              <button
                type="button"
                onClick={() => setServiceModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {errorMsg && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                {errorMsg}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-slate-600 mb-1">بخش کلینیک</label>
                <select
                  value={sDept}
                  onChange={(e) => setSDept(e.target.value as Department)}
                  className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  {(['dental', 'emergency', 'laser', 'specialists'] as Department[]).map((d) => (
                    <option key={d} value={d}>
                      {DEPARTMENT_LABELS[d]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-slate-600 mb-1">کد خدمت *</label>
                <input
                  required
                  value={sCode}
                  onChange={(e) => setSCode(e.target.value)}
                  placeholder="مثلاً: D-450"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums"
                />
              </div>
              {sDept === 'emergency' && (
                <div className="col-span-2">
                  <label className="block text-slate-600 mb-1">دسته‌بندی اورژانس</label>
                  <select
                    value={sEmergCat}
                    onChange={(e) => setSEmergCat(e.target.value as EmergencyCategory)}
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    {(['gp_visit', 'nursing', 'equipment_drug'] as EmergencyCategory[]).map((c) => (
                      <option key={c} value={c}>
                        {EMERGENCY_CATEGORY_LABELS[c]}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="col-span-2">
                <label className="block text-slate-600 mb-1">عنوان خدمت *</label>
                <input
                  required
                  value={sTitle}
                  onChange={(e) => setSTitle(e.target.value)}
                  placeholder="مثلاً: بلیچینگ آفیس یک فک"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">تعرفه آزاد (تومان) *</label>
                <input
                  required
                  value={sFreePrice}
                  onChange={(e) => setSFreePrice(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">تعرفه بیمه‌ای (تومان)</label>
                <input
                  value={sInsuredPrice}
                  onChange={(e) => setSInsuredPrice(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setServiceModalOpen(false)}
                className="px-4 py-2 text-xs rounded-lg border border-slate-200 text-slate-600 cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-bold rounded-lg bg-teal-700 text-white hover:bg-teal-800 cursor-pointer"
              >
                ثبت خدمت و تعرفه‌ها
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
