import type { Metadata } from 'next';
import './globals.css';
import { ClinicProvider } from '@/src/context/ClinicContext';
import { PersistentAppFrame } from '@/components/PersistentAppFrame';

export const metadata: Metadata = {
  title: 'پاستور پلاس | پنل پذیرش، کلینیک و مدیریت درمانگاه شبانه‌روزی پاستور',
  description:
    'سامانه یکپارچه پذیرش، دندانپزشکی، اورژانس، لیزر و زیبایی، متخصصین، انبارداری مجزا، وام پاستور پلاس و مدیریت شعب درمانگاه شبانه‌روزی پاستور',
  openGraph: {
    title: 'پاستور پلاس | پنل پذیرش، کلینیک و مدیریت درمانگاه شبانه‌روزی پاستور',
    description:
      'سامانه یکپارچه پذیرش، دندانپزشکی، اورژانس، لیزر و زیبایی، متخصصین، انبارداری مجزا، وام پاستور پلاس و مدیریت شعب درمانگاه شبانه‌روزی پاستور',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'پاستور پلاس | پنل پذیرش، کلینیک و مدیریت درمانگاه شبانه‌روزی پاستور',
    description:
      'سامانه یکپارچه پذیرش، دندانپزشکی، اورژانس، لیزر و زیبایی، متخصصین، انبارداری مجزا، وام پاستور پلاس و مدیریت شعب درمانگاه شبانه‌روزی پاستور',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fa" dir="rtl" data-font-scale="balanced" suppressHydrationWarning>
      <body suppressHydrationWarning className="min-h-screen bg-slate-50 text-slate-900">
        <ClinicProvider>
          <PersistentAppFrame>{children}</PersistentAppFrame>
        </ClinicProvider>
      </body>
    </html>
  );
}
