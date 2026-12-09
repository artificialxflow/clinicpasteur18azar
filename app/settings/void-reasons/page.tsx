'use client';

import React, { useState } from 'react';
import { Ban, Plus, Power } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useClinic } from '@/src/context/ClinicContext';

export default function VoidReasonsSettingsPage() {
  const { voidReasons, upsertVoidReason, toggleVoidReason } = useClinic();

  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const res = upsertVoidReason({
      code: code.trim() || `VR-${voidReasons.length + 1}`,
      title,
      active: true,
    });
    if (!res.ok) {
      setErrorMsg(res.error ?? 'خطا در ثبت علت ابطال.');
      return;
    }
    setCode('');
    setTitle('');
    setErrorMsg('');
  };

  return (
    <AppShell
      title="علت‌های استاندارد ابطال قبض"
      subtitle="تعریف علت‌های اجباری هنگام ابطال قبض توسط مدیریت"
    >
      <div className="space-y-5 max-w-3xl">
        <form
          onSubmit={handleAdd}
          className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4"
        >
          <div className="flex items-center gap-2">
            <Ban className="w-4 h-4 text-rose-600" />
            <h2 className="text-sm font-bold text-slate-900">افزودن علت ابطال جدید</h2>
          </div>

          {errorMsg && (
            <div className="p-2.5 rounded-lg bg-rose-50 text-rose-700 text-xs">{errorMsg}</div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block text-slate-600 mb-1">کد اختصاری</label>
              <input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="VR-06"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-slate-600 mb-1">عنوان علت ابطال *</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثلاً: ثبت تکراری خدمت در شیفت"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>ثبت</span>
              </button>
            </div>
          </div>
        </form>

        <section className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs">
          <div className="divide-y divide-slate-100 text-xs">
            {voidReasons.map((vr) => (
              <div key={vr.id} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-slate-900">{vr.title}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{vr.code}</div>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`font-bold ${vr.active ? 'text-emerald-700' : 'text-rose-600'}`}
                  >
                    {vr.active ? 'فعال' : 'غیرفعال'}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleVoidReason(vr.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>{vr.active ? 'غیرفعال' : 'فعال'}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
