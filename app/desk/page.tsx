'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Activity, HeartPulse, Sparkles, Stethoscope } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useClinic } from '@/src/context/ClinicContext';

export default function DeskRedirectPage() {
  const router = useRouter();
  const { activeBranch } = useClinic();

  useEffect(() => {
    router.replace('/workspace');
  }, [router]);

  return (
    <AppShell
      title="میز پذیرش یکپارچه درمانگاه پاستور"
      subtitle={`انتخاب بخش مورد نظر در ${activeBranch.name}`}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          href="/dental"
          prefetch
          className="p-5 bg-white border border-slate-200 rounded-2xl hover:border-indigo-400 transition-colors flex items-center gap-3"
        >
          <HeartPulse className="w-5 h-5 text-indigo-600" />
          <span className="text-sm font-bold text-slate-900">بخش دندانپزشکی</span>
        </Link>
        <Link
          href="/emergency"
          prefetch
          className="p-5 bg-white border border-slate-200 rounded-2xl hover:border-teal-500 transition-colors flex items-center gap-3"
        >
          <Activity className="w-5 h-5 text-teal-700" />
          <span className="text-sm font-bold text-slate-900">بخش اورژانس</span>
        </Link>
        <Link
          href="/laser"
          prefetch
          className="p-5 bg-white border border-slate-200 rounded-2xl hover:border-indigo-400 transition-colors flex items-center gap-3"
        >
          <Sparkles className="w-5 h-5 text-indigo-600" />
          <span className="text-sm font-bold text-slate-900">لیزر و زیبایی</span>
        </Link>
        <Link
          href="/specialists"
          prefetch
          className="p-5 bg-white border border-slate-200 rounded-2xl hover:border-teal-500 transition-colors flex items-center gap-3"
        >
          <Stethoscope className="w-5 h-5 text-teal-700" />
          <span className="text-sm font-bold text-slate-900">کلینیک متخصصین</span>
        </Link>
      </div>
    </AppShell>
  );
}
