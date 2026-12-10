'use client';

import React, { useState } from 'react';
import { Building2, KeyRound, Plus, Power, ShieldCheck, UserCheck } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useClinic } from '@/src/context/ClinicContext';
import { DEPARTMENT_LABELS, ROLE_LABELS, toPersianDigits } from '@/src/lib/format';
import type { Department, StaffRole } from '@/src/types/clinic';

const ALL_ROLES: StaffRole[] = [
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

export default function UsersSettingsPage() {
  const {
    branches,
    users,
    currentUser,
    addStaffUser,
    updateStaffUserBranches,
    toggleStaffUser,
    loginAs,
  } = useClinic();

  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('123');
  const [role, setRole] = useState<StaffRole>('reception');
  const [department, setDepartment] = useState<Department | ''>('');
  const [selectedBranches, setSelectedBranches] = useState<string[]>(() =>
    branches.length > 0 ? [branches[0].id] : []
  );
  const [errorMsg, setErrorMsg] = useState('');

  const toggleSelectedBranch = (brId: string) => {
    setSelectedBranches((prev) =>
      prev.includes(brId) ? prev.filter((id) => id !== brId) : [...prev, brId]
    );
  };

  const handleAddUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedBranches.length === 0) {
      setErrorMsg('حداقل یک شعبه مجاز باید برای کاربر انتخاب شود.');
      return;
    }
    const res = addStaffUser({
      displayName,
      username,
      password,
      role,
      branchIds: selectedBranches,
      department: department || undefined,
    });
    if (!res.ok) {
      setErrorMsg(res.error ?? 'خطا در ثبت کاربر.');
      return;
    }
    setDisplayName('');
    setUsername('');
    setPassword('123');
    setErrorMsg('');
  };

  const handleToggleUserBranch = (userId: string, currentBranchIds: string[], brId: string) => {
    const next = currentBranchIds.includes(brId)
      ? currentBranchIds.filter((id) => id !== brId)
      : [...currentBranchIds, brId];
    if (next.length === 0) return;
    updateStaffUserBranches(userId, next);
  };

  return (
    <AppShell
      title="کاربران، نقش‌ها و دسترسی شعبه‌ای"
      subtitle="تعریف نام کاربری، رمز ورود، سطح دسترسی (یکپارچه در پنل پذیرش) و شعب مجاز هر کاربر"
    >
      <div className="space-y-5">
        {/* Add User Form */}
        <form
          onSubmit={handleAddUser}
          className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4"
        >
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-indigo-600" />
            <h2 className="text-sm font-bold text-slate-900">افزودن کاربر جدید با دسترسی شعبه‌ای</h2>
          </div>

          {errorMsg && (
            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
            <div>
              <label className="block text-slate-600 mb-1">نام و نام خانوادگی *</label>
              <input
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="مثلاً: مریم رادمنش"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">نام کاربری (انگلیسی)</label>
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="m.radmanesh"
                dir="ltr"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-start"
              />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">رمز عبور ورود</label>
              <input
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                dir="ltr"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-start"
              />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">نقش و سطح دسترسی</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as StaffRole)}
                className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
              >
                {ALL_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-600 mb-1">بخش پیش‌فرض (اختیاری)</label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value as Department | '')}
                className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="">همه بخش‌ها</option>
                {(['dental', 'emergency', 'laser', 'specialists'] as Department[]).map((d) => (
                  <option key={d} value={d}>
                    {DEPARTMENT_LABELS[d]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="text-slate-600 font-medium inline-flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5 text-indigo-600" />
                شعب مجاز برای ورود:
              </span>
              {branches.map((br) => (
                <label key={br.id} className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedBranches.includes(br.id)}
                    onChange={() => toggleSelectedBranch(br.id)}
                    className="rounded border-slate-300 text-indigo-600"
                  />
                  <span className="text-slate-700">{br.name}</span>
                </label>
              ))}
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>ایجاد حساب کاربری</span>
            </button>
          </div>
        </form>

        {/* Users Table */}
        <section className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">فهرست کاربران سامانه</h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {toPersianDigits(users.length)} کاربر ثبت‌شده
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 text-[11px]">
                  <th className="py-2.5 text-start font-medium">نام و نقش</th>
                  <th className="py-2.5 text-start font-medium">اطلاعات ورود</th>
                  <th className="py-2.5 text-start font-medium">شعب مجاز (تیک بزنید)</th>
                  <th className="py-2.5 text-start font-medium">وضعیت</th>
                  <th className="py-2.5 text-end font-medium">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => {
                  const isSelf = currentUser?.id === u.id;
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="py-3">
                        <div className="font-bold text-slate-900">
                          {u.displayName}
                          {isSelf && (
                            <span className="ms-2 text-[10px] font-medium text-indigo-600">
                              (کاربر جاری)
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {ROLE_LABELS[u.role]}
                          {u.department ? ` · ${DEPARTMENT_LABELS[u.department]}` : ''}
                        </div>
                      </td>
                      <td className="py-3">
                        <div className="inline-flex items-center gap-1.5 text-slate-700 font-medium" dir="ltr">
                          <KeyRound className="w-3.5 h-3.5 text-slate-400" />
                          <span>{u.username}</span>
                          <span className="text-slate-400">/</span>
                          <span className="text-slate-500">{u.password}</span>
                        </div>
                      </td>
                      <td className="py-3">
                        <div className="flex flex-wrap gap-2">
                          {branches.map((br) => (
                            <label
                              key={br.id}
                              className="inline-flex items-center gap-1 text-[11px] text-slate-700 cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={u.branchIds.includes(br.id)}
                                onChange={() =>
                                  handleToggleUserBranch(u.id, u.branchIds, br.id)
                                }
                                className="rounded border-slate-300 text-indigo-600"
                              />
                              <span>{br.name}</span>
                            </label>
                          ))}
                        </div>
                      </td>
                      <td className="py-3">
                        <span
                          className={`font-bold ${
                            u.active ? 'text-emerald-700' : 'text-rose-600'
                          }`}
                        >
                          {u.active ? 'فعال' : 'غیرفعال'}
                        </span>
                      </td>
                      <td className="py-3 text-end">
                        <div className="inline-flex items-center gap-1.5">
                          {!isSelf && u.active && (
                            <button
                              type="button"
                              onClick={() => loginAs(u.id, u.branchIds[0])}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-indigo-50 text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>ورود دمو</span>
                            </button>
                          )}
                          {!isSelf && (
                            <button
                              type="button"
                              onClick={() => toggleStaffUser(u.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                            >
                              <Power className="w-3.5 h-3.5" />
                              <span>{u.active ? 'غیرفعال' : 'فعال'}</span>
                            </button>
                          )}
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
    </AppShell>
  );
}
