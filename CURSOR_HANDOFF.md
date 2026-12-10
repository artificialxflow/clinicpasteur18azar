# راهنمای فنی اتصال و تحویل پروژه پذیرش و حسابداری کلینیک پاستور (`clinic.pasteur.plus`) در Cursor

این سند راهنمای جامع مهندسی برای تیم بک‌اند و توسعه‌دهنده در محیط **Cursor** است تا پروتوتایپ کامل و بدون وابستگی فعلی **«درمانگاه شبانه‌روزی پاستور (`clinic.pasteur.plus`)»** را به پایگاه‌داده مشترک **PostgreSQL** پروژه اصلی **`pasteur.plus`** متصل کند و بدون بازنویسی کامپوننت‌های UI به نسخه پروداکشن برساند.

---

## ۱. معماری کلان و استراتژی همزیستی با `pasteur.plus`

پروژه `clinic.pasteur.plus` به صورت یک اپلیکیشن مستقل Next.js (App Router) روی ساب‌دامین اختصاصی مستقر می‌شود اما از **یک پایگاه‌داده PostgreSQL مشترک** با پروژه `pasteur.plus` استفاده می‌کند:

- **اسکیمای `public` (فقط خواندنی / Owned by `pasteur.plus`):** شامل جداول کاربری، پروفایل، افراد تحت تکفل، درخواست عضویت و تسهیلات/وام پاستور پلاس (`User`, `PatientProfile`, `Dependent`, `MembershipApplication`, `InstallmentPlan`, `InstallmentPayment`).
- **اسکیمای `clinic` (اختصاصی / Owned by `clinic.pasteur.plus`):** شامل تمامی جداول عملیات کلینیک، چندشعبه‌ای، کاردکس دندانپزشکی، لابراتوار سه‌مرحله‌ای، اورژانس، انبارهای تفکیک‌شده، پورسانت پرسنل و ماژول جامع حسابداری ۶ بخشی.
- **واحد پولی یکپارچه:** تمامی مبالغ در کل رابط کاربری، محاسبات و اسکیمای `clinic` بر پایه **تومان** (`BigInt` در PostgreSQL) استانداردسازی شده‌اند.
- **شیفت‌های استاندارد در کل سامانه:**
  1. شیفت صبح (`morning`): `۰۸:۰۰` تا `۱۴:۰۰`
  2. شیفت عصر (`evening`): `۱۴:۰۰` تا `۲۰:۰۰`
  3. شیفت شب (`night`): `۲۰:۰۰` تا `۰۸:۰۰`

---

## ۲. تنظیم متغیرهای محیطی و امنیت نشست مشترک (SSO)

فایل `env.example` در ریشه پروژه الگوی استاندارد محیط پروداکشن است. هنگام استقرار کنار `pasteur.plus`:

1. مقدار `SESSION_SECRET` و نام کوکی `ADMIN_SESSION_COOKIE=pasteur_admin_session` باید دقیقاً با تنظیمات نشست در `pasteur.plus` برابر باشد و `COOKIE_DOMAIN=.pasteur.plus` تنظیم شود تا مدیران احراز هویت‌شده بتوانند با یک نشست واحد بین هر دو سامانه جابه‌جا شوند.
2. ارتباط سرور-به-سرور برای استعلام و کسر اعتبار وام پاستور پلاس صرفاً از مسیر داخلی `PASTEUR_INTERNAL_API_URL` همراه با هدر احراز هویت `x-internal-secret: process.env.INTERNAL_API_SECRET` انجام شود و هرگز در سمت کلاینت (`NEXT_PUBLIC_*`) قرار نگیرد.
3. اتصال پایگاه‌داده حتماً شامل `?schema=clinic` در `DATABASE_URL` و `DIRECT_URL` باشد تا Prisma تنها اسکیمای `clinic` را در مایگریشن‌های خود مدیریت کند.

---

## ۳. نگاشت دقیق جداول بین اسکیمای `public` و `clinic`

فایل `prisma/schema.prisma` با قابلیت `previewFeatures = ["multiSchema"]` همگام‌سازی شده است:

| جدول در `clinic` | ارتباط با `public` | توضیح فنی |
|---|---|---|
| `clinic.ClinicPatient` | `pasteurUserId -> public.User.id` | اتصال پرونده کلینیک (بر اساس کد ملی یا موبایل) به حساب کاربری پاستور پلاس |
| `clinic.PasteurLoanDeduction` | `installmentPlanId -> public.InstallmentPlan.id` | ثبت لاگ کسر اعتبار هنگام تسویه؛ در `public.InstallmentPlan` فقط رکوردهایی با شرط `source = 'loan'` و `status = 'ACTIVE'` واجد اعتبار هستند |
| `clinic.PatientInsuranceCoverage` | مستقل در `clinic` | نگهداری بیمه پایه (`slotIndex = 0`) و دو بیمه تکمیلی مجزا (`slotIndex = 1, 2`) همراه با `franchisePercent`، `ceilingAmount` و `consumedAmount` فردی |
| `clinic.CompletedDentalService` | مستقل در `clinic` | شامل ردیابی ۳ مرحله‌ای لابراتوار (`labStage`: `molded` / `sent_to_lab` / `returned_to_clinic` / `delivered`)، هزینه خودکار مواد مصرفی انبار دندان، هزینه خودکار گرافی PA و فلگ `sentToInsurance` توسط مسئول بیمه |
| `clinic.Invoice` | مستقل در `clinic` | ذخیره تخفیف تفکیکی `dentistDiscountPercent / Amount` و `clinicDiscountPercent / Amount` جهت کسر سهم تخفیف دندانپزشک از پورسانت خالص |
| `clinic.AccountingTransaction` | مستقل در `clinic` | دفتر یکپارچه ورودی و مخارج با پشتیبانی از ایمپورت اکسل بانک (`bankImportBatchId`)، جریان درخواست حذف حسابدار و تایید ادمین کل (`deleteRequestedBy`, `deletedAt`) و واریز/برداشت شخصی شرکا |
| `clinic.PartnerShareVersion` | مستقل در `clinic` | تاریخچه درصد سهم سود شرکا بر اساس `effectiveFrom` (مثلاً ۱۴۰۲، ۱۴۰۴، ۱۴۰۵) برای محاسبه دقیق سود سنواتی |
| `clinic.ClosedAccountingPeriod` | مستقل در `clinic` | قفل‌کردن ماه‌های بسته‌شده (`branchId + yearMonth`) جهت جلوگیری از ثبت، ویرایش یا حذف سند پس از بستن حساب |

### نکته حیاتی پیش از اجرای Prisma Migrate
چون جداول `public.*` متعلق به پروژه اصلی `pasteur.plus` هستند:
1. ابتدا در PostgreSQL مطمئن شوید اسکیمای `clinic` وجود دارد:
   ```sql
   CREATE SCHEMA IF NOT EXISTS clinic;
   ```
2. پیش از اجرای `prisma migrate deploy`، حتماً فایل SQL تولیدشده توسط `prisma migrate dev --create-only` را بررسی کنید و اطمینان حاصل کنید هیچ دستور `ALTER TABLE public.*` یا `DROP TABLE public.*` در آن نباشد (تنها DDL روی اسکیمای `clinic.*` باقی بماند).

---

## ۴. نقشه جایگزینی لایه داده (`ClinicContext` -> API Routes)

تمام منطق‌های CRUD پروتوتایپ به‌صورت ایزوله درون `src/context/ClinicContext.tsx` قرار گرفته‌اند و هیچ کامپوننت صفحه‌ای مستقیم به `localStorage` یا آرایه‌های Seed دسترسی ندارد. برای تبدیل به فول‌استک واقعی:

1. **ایجاد Prisma Client واحد** در `src/lib/prisma.ts` با تنظیم Serialization مناسب برای `BigInt` (تبدیل به `Number` در پاسخ‌های JSON تا کل UI بدون تغییر کار کند).
2. **جایگزینی تدریجی اکشن‌های `ClinicContext`** با فراخوانی `fetch('/api/clinic/...')` همراه با `useEffect` اولیه برای دریافت داده‌های شعبه فعال و کاربر نشست جاری.
3. **حفظ امضای متدهای Context:** با حفظ همان نام‌ها و خروجی‌های `{ ok: boolean; error?: string }` در `ClinicContext.tsx`، تمامی صفحات UI بدون نیاز به تغییر ساختاری به دیتابیس واقعی متصل می‌شوند.

---

## ۵. فهرست کامل اندپوینت‌های مورد نیاز در `app/api/clinic/*`

### الف) احراز هویت، شعب و کاربران
- `POST /api/clinic/auth/login` و `POST /api/clinic/auth/logout` و `GET /api/clinic/auth/me`: بررسی نشست کوکی مشترک یا ورود با `username`، `password` (bcrypt/argon2) و `branchId` و هدایت خودکار بر اساس نقش (`dentist` / `physician` -> `/provider-dashboard`، `insurance_officer` -> `/dental`، `accountant` / `account_viewer` -> `/accounting`).
- `GET/POST/PATCH /api/clinic/branches` و `GET/POST/PATCH /api/clinic/users`: مدیریت شعب و دسترسی شعبه‌ای کاربران.

### ب) پرونده بیماران، دندانپزشکی، لابراتوار و بیمه
- `GET/POST/PATCH /api/clinic/patients`: جستجو با شماره پرونده لبخند، کد ملی یا موبایل؛ بروزرسانی کاردکس، سوابق پزشکی ۱۲گانه، بیمه پایه و دو بیمه تکمیلی با سقف و فرانشیز فردی.
- `POST /api/clinic/dental/completed`: ثبت درمان انجام‌شده با کسر خودکار موجودی از انبار دندانپزشکی، محاسبه خودکار `consumablesCost` از `purchasePrice` کالای انبار و افزودن خودکار تعرفه `گرافی پری‌اپیکال` در صورت تیک‌خوردن.
- `PATCH /api/clinic/dental/completed/[id]/insurance-sent`: مخصوص نقش `insurance_officer` و مدیران برای تیک‌زدن «ارسال‌شده به بیمه» و ثبت نام و تاریخ ارسال.
- `PATCH /api/clinic/dental/lab/[id]`: جابه‌جایی ۳ مرحله‌ای لابراتوار (`molded` -> `sent_to_lab` -> `returned_to_clinic` -> `delivered`) همراه با تاریخ هر مرحله.
- `POST /api/clinic/tariffs/import-excel`: آپلود و Parse فایل اکسل/CSV تعرفه‌های اختصاصی هر شرکت بیمه (`xlsx` / `csv-parse`) و `upsert` گروهی در `clinic.ServiceTariff`.

### ج) اورژانس، پذیرش، قبض و وام پاستور پلاس
- `POST /api/clinic/insurance/inquiry`: اتصال به وب‌سرویس استعلام آنلاین بیمه (تأمین اجتماعی/سلامت) و هم‌زمان استعلام اعتبار وام `public.InstallmentPlan` با `source = 'loan'`.
- `POST /api/clinic/visits` و `PATCH /api/clinic/visits/[id]/void`: صدور قبض نهایی، بررسی عدم اتمام سقف بیمه تکمیلی، ثبت سهم تخفیف دندانپزشک/کلینیک، کسر موجودی انبار اورژانس و در صورت پرداخت با `pasteur_plus` اجرای تراکنش اتمیک کسر اعتبار از `PASTEUR_INTERNAL_API_URL`.

### د) انبارهای مجزا، داشبورد پزشکان و پورسانت
- `GET/POST/PATCH /api/clinic/inventory`: مدیریت مجزای `warehouse = 'dental'` (بدون فیلد قیمت مصرف) و `warehouse = 'emergency'` (دارای قیمت خرید و قیمت مصرف + ایمپورت اکسل).
- `GET /api/clinic/provider-dashboard`: خروجی فیلترشده بر اساس پزشک/دندانپزشک جاری، شعبه، تاریخ و شیفت (درمان‌های دندانپزشکی + سهم مواد مصرفی/تخفیف، یا جدول تعداد خدمات پورسانت‌دار اورژانس × نرخ مصوب).
- `GET /api/clinic/commissions`: محاسبه ترکیبی پورسانت بر اساس شعبه، نقش، پرسنل، بازه تاریخ و شیفت همراه با کسر سهم تخفیف دندانپزشک و هزینه لابراتوار.

### هـ) ماژول حسابداری جامع کلینیک (۶ بخشی)
- `GET /api/clinic/accounting/dashboard`: محاسبه KPIها، مقایسه ماه جاری با ماه قبل، روند ۶ماهه ورودی/مخارج، سهم سود شرکا، وضعیت بیمه و هزینه‌های پرداخت‌نشده.
- `GET/POST/PATCH /api/clinic/accounting/transactions`: ثبت ورودی و مخارج با بررسی قفل نبودن دوره (`ClosedAccountingPeriod`)؛ در صورت آپلود اکسل بانکی، تفکیک خودکار ستون بستانکار (ورودی) و بدهکار (مخارج).
- `POST /api/clinic/accounting/transactions/[id]/delete-request` و `POST /api/clinic/accounting/transactions/[id]/approve-delete`: اجرای دقیق کنترل دسترسی (نقش `accountant` فقط درخواست حذف ثبت می‌کند، نقش `superadmin` حذف نهایی را تایید یا رد می‌کند، نقش `account_viewer` کاملاً Read-Only است).
- `GET/POST /api/clinic/accounting/partners` و `POST /api/clinic/accounting/partners/shares` و `POST /api/clinic/accounting/partners/payouts`: مدیریت شرکا، تاریخچه درصدهای سود سنواتی و تسویه سود.
- `GET/POST/PATCH /api/clinic/accounting/insurance-claims`: پیگیری چرخه مطالبات بیمه‌ای و ثبت کسورات/واریز (با گزینه ثبت خودکار سند ورودی پس از تسویه).
- `POST /api/clinic/accounting/periods/close` و `POST /api/clinic/accounting/periods/reopen` (فقط `superadmin`) + `GET /api/clinic/accounting/audit-logs`.

---

## ۶. چک‌لیست کنترل دسترسی (RBAC) سمت سرور

در تمام Middlewareها و API Routeها باید مجوز نقش‌ها در سرور نیز Enforce شود (نه فقط در UI):

| نقش (`StaffRole`) | مسیر پیش‌فرض پس از ورود | محدوده دسترسی کلیدی |
|---|---|---|
| `superadmin` | `/workspace` | دسترسی کامل، حذف مستقیم اسناد حسابداری، تایید درخواست حذف، بازگشایی دوره‌های بسته‌شده |
| `manager` | `/workspace` | مدیریت عملیات کلینیک، شعب، تعرفه‌ها، گزارش‌ها، پورسانت و حسابداری |
| `accountant` | `/accounting` | ثبت و ویرایش اسناد حسابداری و بستن دوره؛ **فاقد حق حذف مستقیم** (تنها ثبت درخواست حذف) |
| `account_viewer` | `/accounting` | **فقط مشاهده** در تمامی تب‌های حسابداری (مسدودکردن همه `POST/PATCH/DELETE` سمت سرور) |
| `insurance_officer` | `/dental` | مشاهده کاردکس و تیک‌زدن «ارسال‌شده به بیمه»، مدیریت قوانین و ایمپورت اکسل تعرفه بیمه‌ها |
| `dentist` / `specialist_dentist` | `/provider-dashboard` | داشبورد اختصاصی عملکرد، کاردکس دندان، کسورات مواد مصرفی/تخفیف و لابراتوار |
| `physician` / `specialist_physician` | `/provider-dashboard` | داشبورد اختصاصی عملکرد اورژانس، تعداد خدمات پورسانت‌دار و ویزیت‌های ثبت‌شده |
| `reception` / `nurse` | `/workspace` | پذیرش بیماران، ثبت خدمات، قبض حرارتی و مشاهده موجودی انبار |

---

## ۷. چک‌لیست نهایی استقرار (Deployment Checklist)

1. اجرای `node scripts/setup-fonts.mjs` (به‌صورت خودکار در `postinstall` و `prebuild` اجرا می‌شود) برای اطمینان از وجود فونت‌های محلی شبنم در `public/fonts/`.
2. فعال‌سازی ذخیره‌سازی پیوست رسیدها (`receiptFileKey`) در مسیر `STORAGE_ROOT=/data` یا Object Storage داخلی (بدون لینک‌های CDN خارجی).
3. پیکربندی Backup روزانه مجزا از اسکیمای `clinic` در PostgreSQL و فعال‌سازی لاگ‌های ممیزی (`clinic.AccountingAuditLog`) برای هرگونه تغییر در اسناد مالی و بستن دوره‌ها.
