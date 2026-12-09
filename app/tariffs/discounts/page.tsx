'use client';

import React, { useState } from 'react';
import { Percent, Plus, Power, ShieldCheck, Trash2 } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { SegmentedTabs } from '@/components/SegmentedTabs';
import { useClinic } from '@/src/context/ClinicContext';
import { DEPARTMENT_LABELS, formatRials, toEnglishDigits, toPersianDigits } from '@/src/lib/format';

export default function InsurancesAndDiscountsPage() {
  const {
    insuranceCompanies,
    visitTypes,
    visitTypeDiscounts,
    services,
    upsertInsuranceCompany,
    toggleInsuranceCompany,
    updateVisitTypePercent,
    upsertProfessionalDiscount,
    deleteProfessionalDiscount,
  } = useClinic();

  const [tab, setTab] = useState<'insurers' | 'simple' | 'professional'>('insurers');
  const [errorMsg, setErrorMsg] = useState('');

  // New Insurance Company state
  const [insName, setInsName] = useState('');
  const [insCode, setInsCode] = useState('');
  const [insFranchise, setInsFranchise] = useState('70');
  const [insCeiling, setInsCeiling] = useState('35000000');
  const [insRules, setInsRules] = useState('');

  // Professional discount state
  const [proVtId, setProVtId] = useState(visitTypes[0]?.id ?? '');
  const [proServiceId, setProServiceId] = useState(services[0]?.id ?? '');
  const [proInsurer, setProInsurer] = useState('آزاد');
  const [proPercent, setProPercent] = useState('20');

  const handleAddInsurer = (e: React.FormEvent) => {
    e.preventDefault();
    const res = upsertInsuranceCompany({
      name: insName,
      code: insCode || `INS-${insuranceCompanies.length + 1}`,
      defaultFranchisePercent: Number(toEnglishDigits(insFranchise)) || 70,
      defaultCeilingAmount: Number(toEnglishDigits(insCeiling).replace(/[^\d]/g, '')) || 0,
      rules: insRules,
      active: true,
    });
    if (!res.ok) {
      setErrorMsg(res.error ?? 'خطا در ثبت شرکت بیمه.');
      return;
    }
    setInsName('');
    setInsCode('');
    setInsRules('');
    setErrorMsg('');
  };

  const handleAddProDiscount = (e: React.FormEvent) => {
    e.preventDefault();
    const pct = Number(toEnglishDigits(proPercent));
    const res = upsertProfessionalDiscount({
      visitTypeId: proVtId,
      serviceId: proServiceId,
      insurerName: proInsurer,
      discountPercent: pct,
    });
    if (!res.ok) {
      setErrorMsg(res.error ?? 'خطا در ثبت تخفیف.');
      return;
    }
    setErrorMsg('');
  };

  return (
    <AppShell
      title="شرکت‌های بیمه و گروه‌های تخفیف"
      subtitle="مدیریت فرانشیز، سقف تعهدات و قوانین بیمه‌های پایه و تکمیلی و تعریف تخفیف‌های ساده و حرفه‌ای"
    >
      <div className="space-y-5">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
          <SegmentedTabs
            value={tab}
            onChange={(val) => setTab(val as 'insurers' | 'simple' | 'professional')}
            items={[
              { value: 'insurers', label: 'شرکت‌های بیمه (فرانشیز و سقف)' },
              { value: 'simple', label: 'تخفیف ساده (گروه‌های پذیرش)' },
              { value: 'professional', label: 'تخفیف حرفه‌ای (خدمت و بیمه)' },
            ]}
          />
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
            {errorMsg}
          </div>
        )}

        {/* Tab 1: Insurance Companies */}
        {tab === 'insurers' && (
          <div className="space-y-5">
            <form
              onSubmit={handleAddInsurer}
              className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4"
            >
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-teal-700" />
                <h2 className="text-sm font-bold text-slate-900">افزودن شرکت بیمه یا قرارداد سازمانی</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                <div>
                  <label className="block text-slate-600 mb-1">نام بیمه *</label>
                  <input
                    required
                    value={insName}
                    onChange={(e) => setInsName(e.target.value)}
                    placeholder="مثلاً: بیمه سامان تکمیلی"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">کد اختصاری</label>
                  <input
                    value={insCode}
                    onChange={(e) => setInsCode(e.target.value)}
                    placeholder="SAMAN"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">فرانشیز پیش‌فرض (٪ سهم بیمار)</label>
                  <input
                    value={insFranchise}
                    onChange={(e) => setInsFranchise(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">سقف تعهد سالانه (ریال)</label>
                  <input
                    value={insCeiling}
                    onChange={(e) => setInsCeiling(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">ضوابط و توضیحات</label>
                  <input
                    value={insRules}
                    onChange={(e) => setInsRules(e.target.value)}
                    placeholder="نیاز به گرافی قبل و بعد..."
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>ثبت شرکت بیمه</span>
                </button>
              </div>
            </form>

            <section className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 text-[11px]">
                      <th className="py-2.5 text-start font-medium">نام بیمه / کد</th>
                      <th className="py-2.5 text-start font-medium">فرانشیز (سهم بیمار)</th>
                      <th className="py-2.5 text-start font-medium">سقف تعهد پیش‌فرض</th>
                      <th className="py-2.5 text-start font-medium">ضوابط پوشش</th>
                      <th className="py-2.5 text-start font-medium">وضعیت</th>
                      <th className="py-2.5 text-end font-medium">عملیات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {insuranceCompanies.map((ins) => (
                      <tr key={ins.id} className="hover:bg-slate-50/70">
                        <td className="py-3">
                          <div className="font-bold text-slate-900">{ins.name}</div>
                          <div className="text-[11px] text-slate-400">{ins.code}</div>
                        </td>
                        <td className="py-3 font-bold text-teal-700 tabular-nums">
                          {toPersianDigits(ins.defaultFranchisePercent)}٪
                        </td>
                        <td className="py-3 tabular-nums">
                          {ins.defaultCeilingAmount > 0
                            ? `${formatRials(ins.defaultCeilingAmount)} ریال`
                            : 'بدون سقف'}
                        </td>
                        <td className="py-3 text-slate-600 max-w-xs">{ins.rules || '—'}</td>
                        <td className="py-3">
                          <span
                            className={`font-bold ${
                              ins.active ? 'text-emerald-700' : 'text-rose-600'
                            }`}
                          >
                            {ins.active ? 'فعال' : 'غیرفعال'}
                          </span>
                        </td>
                        <td className="py-3 text-end">
                          <button
                            type="button"
                            onClick={() => toggleInsuranceCompany(ins.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                          >
                            <Power className="w-3.5 h-3.5" />
                            <span>{ins.active ? 'غیرفعال' : 'فعال'}</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* Tab 2: Simple Discount Groups */}
        {tab === 'simple' && (
          <section className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex items-center gap-2">
              <Percent className="w-4 h-4 text-indigo-600" />
              <h2 className="text-sm font-bold text-slate-900">
                درصد تخفیف عمومی هر گروه پذیرش (تخفیف ساده)
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {visitTypes.map((vt) => (
                <div
                  key={vt.id}
                  className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-xs font-bold text-slate-900">{vt.title}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      اعمال خودکار روی سهم بیمار در زمان صدور قبض
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={vt.discountPercent}
                      onChange={(e) => updateVisitTypePercent(vt.id, Number(e.target.value))}
                      className="w-20 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-center font-bold tabular-nums"
                    />
                    <span className="text-xs font-bold text-indigo-700">٪</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Tab 3: Professional Discounts */}
        {tab === 'professional' && (
          <div className="space-y-5">
            <form
              onSubmit={handleAddProDiscount}
              className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900">
                ثبت تخفیف تخصصی بر اساس ترکیب گروه + خدمت + بیمه
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <label className="block text-slate-600 mb-1">گروه پذیرش</label>
                  <select
                    value={proVtId}
                    onChange={(e) => setProVtId(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    {visitTypes.map((vt) => (
                      <option key={vt.id} value={vt.id}>
                        {vt.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">خدمت</label>
                  <select
                    value={proServiceId}
                    onChange={(e) => setProServiceId(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title} ({DEPARTMENT_LABELS[s.department]})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">بیمه</label>
                  <select
                    value={proInsurer}
                    onChange={(e) => setProInsurer(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="آزاد">آزاد</option>
                    {insuranceCompanies.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">درصد تخفیف (٪)</label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={proPercent}
                      onChange={(e) => setProPercent(e.target.value)}
                      className="flex-1 min-w-0 px-3 py-2 border border-slate-200 rounded-lg tabular-nums"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-2 rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700 cursor-pointer"
                    >
                      ثبت
                    </button>
                  </div>
                </div>
              </div>
            </form>

            <section className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 text-[11px]">
                      <th className="py-2.5 text-start font-medium">گروه پذیرش</th>
                      <th className="py-2.5 text-start font-medium">خدمت</th>
                      <th className="py-2.5 text-start font-medium">بیمه</th>
                      <th className="py-2.5 text-start font-medium">درصد تخفیف</th>
                      <th className="py-2.5 text-end font-medium">حذف</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visitTypeDiscounts.map((d) => {
                      const vt = visitTypes.find((v) => v.id === d.visitTypeId);
                      const srv = services.find((s) => s.id === d.serviceId);
                      return (
                        <tr key={d.id} className="hover:bg-slate-50/70">
                          <td className="py-2.5 font-bold text-slate-900">{vt?.title ?? '—'}</td>
                          <td className="py-2.5 text-slate-700">{srv?.title ?? '—'}</td>
                          <td className="py-2.5 text-teal-700">{d.insurerName}</td>
                          <td className="py-2.5 font-bold text-indigo-700 tabular-nums">
                            {toPersianDigits(d.discountPercent)}٪
                          </td>
                          <td className="py-2.5 text-end">
                            <button
                              type="button"
                              onClick={() => deleteProfessionalDiscount(d.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}
      </div>
    </AppShell>
  );
}
