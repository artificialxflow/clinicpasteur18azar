'use client';

import React, { useState } from 'react';
import { Building2, Check, Edit3, MapPin, Phone, Plus, Power, X } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useClinic } from '@/src/context/ClinicContext';
import { formatRials, toPersianDigits } from '@/src/lib/format';
import type { Branch } from '@/src/types/clinic';

export default function BranchesManagementPage() {
  const {
    branches,
    activeBranchId,
    setActiveBranchId,
    upsertBranch,
    toggleBranchActive,
    patients,
    visits,
    users,
    warehouseItems,
  } = useClinic();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [city, setCity] = useState('تهران');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const openCreate = () => {
    setEditingId(null);
    setCode(`PST-0${branches.length + 1}`);
    setName('');
    setCity('تهران');
    setAddress('');
    setPhone('');
    setErrorMsg('');
    setFormOpen(true);
  };

  const openEdit = (br: Branch) => {
    setEditingId(br.id);
    setCode(br.code);
    setName(br.name);
    setCity(br.city);
    setAddress(br.address);
    setPhone(br.phone);
    setErrorMsg('');
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const res = upsertBranch({
      id: editingId ?? undefined,
      code,
      name,
      city,
      address,
      phone,
      active: true,
    });
    if (!res.ok) {
      setErrorMsg(res.error ?? 'خطا در ذخیره شعبه.');
      return;
    }
    setFormOpen(false);
  };

  return (
    <AppShell
      title="مدیریت شعب کلینیک"
      subtitle="تعریف، ویرایش و پایش عملکرد شعب درمانگاه شبانه‌روزی پاستور پلاس"
      actions={
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>افزودن شعبه جدید</span>
        </button>
      }
    >
      <div className="space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {branches.map((br) => {
            const isCurrent = br.id === activeBranchId;
            const brPatients = patients.filter((p) => p.branchId === br.id).length;
            const brVisits = visits.filter((v) => v.branchId === br.id && v.status === 'final');
            const brRevenue = brVisits.reduce(
              (sum, v) => sum + v.lines.reduce((s, l) => s + l.patientShare + l.orgShare, 0),
              0
            );
            const brStaff = users.filter((u) => u.branchIds.includes(br.id)).length;
            const brStockCount = warehouseItems.filter((w) => w.branchId === br.id).length;

            return (
              <div
                key={br.id}
                className={`bg-white rounded-2xl border p-5 shadow-xs space-y-4 transition-all ${
                  isCurrent
                    ? 'border-indigo-500 ring-1 ring-indigo-500/20'
                    : 'border-slate-200/80'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        isCurrent
                          ? 'bg-indigo-600 text-white'
                          : 'bg-indigo-50 text-indigo-600'
                      }`}
                    >
                      <Building2 className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900">{br.name}</h3>
                        <span className="text-[11px] font-medium text-indigo-600 tabular-nums">
                          {br.code}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          {br.city} — {br.address}
                        </span>
                      </div>
                      <div className="mt-1 inline-flex items-center gap-1 text-[11px] text-slate-500 tabular-nums">
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        {toPersianDigits(br.phone)}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-bold ${
                      br.active ? 'text-emerald-700' : 'text-rose-600'
                    }`}
                  >
                    {br.active ? 'فعال' : 'غیرفعال'}
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-2 pt-3 border-t border-slate-100 text-center">
                  <div className="p-2 rounded-lg bg-slate-50">
                    <div className="text-[10px] text-slate-500">پرونده‌ها</div>
                    <div className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                      {toPersianDigits(brPatients)}
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-50">
                    <div className="text-[10px] text-slate-500">پرسنل مجاز</div>
                    <div className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                      {toPersianDigits(brStaff)}
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-50">
                    <div className="text-[10px] text-slate-500">اقلام انبار</div>
                    <div className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                      {toPersianDigits(brStockCount)}
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-indigo-50/60">
                    <div className="text-[10px] text-indigo-700">کارکرد (ریال)</div>
                    <div className="text-xs font-bold text-indigo-900 tabular-nums mt-1">
                      {formatRials(brRevenue)}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(br)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>ویرایش</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleBranchActive(br.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <Power className="w-3.5 h-3.5" />
                      <span>{br.active ? 'غیرفعال‌سازی' : 'فعال‌سازی'}</span>
                    </button>
                  </div>

                  {isCurrent ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-indigo-700">
                      <Check className="w-4 h-4" />
                      شعبه فعال جاری
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!br.active}
                      onClick={() => setActiveBranchId(br.id)}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 text-white hover:bg-indigo-700 disabled:bg-slate-300 transition-colors cursor-pointer"
                    >
                      تغییر به این شعبه
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {formOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl shadow-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {editingId ? 'ویرایش اطلاعات شعبه' : 'ثبت شعبه جدید کلینیک'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-slate-600 mb-1">نام شعبه *</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثلاً: شعبه ۳ — سعادت‌آباد"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">کد شعبه *</label>
                <input
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">شهر</label>
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">تلفن تماس</label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="021-88901100"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-slate-600 mb-1">نشانی کامل</label>
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="px-4 py-2 text-xs rounded-lg border border-slate-200 text-slate-600 cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-bold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer"
              >
                ذخیره شعبه
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
