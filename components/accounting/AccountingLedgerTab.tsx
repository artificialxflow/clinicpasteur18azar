'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Edit3,
  FileSpreadsheet,
  Lock,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useClinic, type BankStatementImportRow } from '@/src/context/ClinicContext';
import {
  ACCOUNTING_ACCOUNT_LABELS,
  ACCOUNTING_METHOD_LABELS,
  CURRENT_SHAMSI_DATE,
  CURRENT_SHAMSI_TIME,
  EXPENSE_STATUS_LABELS,
  EXPENSE_UNIT_LABELS,
  INCOME_SOURCE_LABELS,
  formatToman,
  getShamsiYearMonth,
  isManagerRole,
  toEnglishDigits,
  toPersianDigits,
} from '@/src/lib/format';
import type {
  AccountingAccount,
  AccountingIncomeSource,
  AccountingPayMethod,
  AccountingTransaction,
  ExpensePaymentStatus,
  ExpenseUnit,
} from '@/src/types/clinic';

const SAMPLE_BANK_ROWS: BankStatementImportRow[] = [
  {
    shamsiDate: '1405/09/14',
    shamsiTime: '11:20',
    credit: 18500000,
    debit: 0,
    account: 'shahr_joint',
    receiptCode: 'BNK-91401',
    description: 'واریز شاپرک پوز پذیرش دندانپزشکی',
    categoryOrSource: 'dental',
  },
  {
    shamsiDate: '1405/09/14',
    shamsiTime: '12:05',
    credit: 6400000,
    debit: 0,
    account: 'refah_joint',
    receiptCode: 'BNK-91402',
    description: 'واریز شاپرک بخش اورژانس شیفت صبح',
    categoryOrSource: 'emergency',
  },
  {
    shamsiDate: '1405/09/14',
    shamsiTime: '13:30',
    credit: 0,
    debit: 4200000,
    account: 'shahr_joint',
    receiptCode: 'BNK-91403',
    description: 'پرداخت پایا بابت خرید مواد مصرفی کلینیک',
    categoryOrSource: 'مواد مصرفی',
  },
  {
    shamsiDate: '1405/09/14',
    shamsiTime: '14:15',
    credit: 0,
    debit: 1850000,
    account: 'shahr_joint',
    receiptCode: 'BNK-91404',
    description: 'پرداخت قبض اینترنت و مخابرات کلینیک',
    categoryOrSource: 'قبوض و انرژی',
  },
];

export function AccountingLedgerTab() {
  const {
    currentUser,
    activeBranchId,
    accountingTransactions,
    expenseCategories,
    insuranceCompanies,
    partners,
    isPeriodClosed,
    addAccountingTransaction,
    updateAccountingTransaction,
    requestOrExecuteDeleteTransaction,
    importBankStatementRows,
    addExpenseCategory,
  } = useClinic();

  const isManager = isManagerRole(currentUser?.role);
  const isReadOnly = currentUser?.role === 'account_viewer' || (!isManager && currentUser?.role !== 'accountant');

  // Top dual-mode form state
  const [formKind, setFormKind] = useState<'income' | 'expense'>('income');
  const [shamsiDate, setShamsiDate] = useState(CURRENT_SHAMSI_DATE);
  const [shamsiTime, setShamsiTime] = useState(CURRENT_SHAMSI_TIME);
  const [amountStr, setAmountStr] = useState('');
  const [incomeSource, setIncomeSource] = useState<AccountingIncomeSource>('dental');
  const [insurerName, setInsurerName] = useState(insuranceCompanies[0]?.name ?? 'بیمه آسیا (تکمیلی)');
  const [isOpeningBalance, setIsOpeningBalance] = useState(false);

  const [expenseCategory, setExpenseCategory] = useState(expenseCategories[0] ?? 'مواد مصرفی');
  const [newCategoryName, setNewCategoryName] = useState('');
  const [showNewCat, setShowNewCat] = useState(false);
  const [unit, setUnit] = useState<ExpenseUnit>('dental');
  const [vendorName, setVendorName] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<ExpensePaymentStatus>('paid');
  const [paidAmountStr, setPaidAmountStr] = useState('');

  const [paymentMethod, setPaymentMethod] = useState<AccountingPayMethod>('pos');
  const [account, setAccount] = useState<AccountingAccount>('shahr_joint');
  const [receiptCode, setReceiptCode] = useState('');
  const [partnerId, setPartnerId] = useState(partners[0]?.id ?? 'ptn-1');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState('');

  // Bottom unified ledger filters
  const [search, setSearch] = useState('');
  const [filterKind, setFilterKind] = useState<'all' | 'income' | 'expense'>('all');
  const [filterAccount, setFilterAccount] = useState<string>('all');

  // Bank Excel import modal
  const [showBankModal, setShowBankModal] = useState(false);
  const [stagedRows, setStagedRows] = useState<BankStatementImportRow[]>([]);

  // Delete request modal (for Accountant)
  const [deleteTarget, setDeleteTarget] = useState<AccountingTransaction | null>(null);
  const [deleteReason, setDeleteReason] = useState('');

  // Inline Edit modal (especially useful after bank import to complete description & category)
  const [editTarget, setEditTarget] = useState<AccountingTransaction | null>(null);
  const [editDesc, setEditDesc] = useState('');
  const [editCat, setEditCat] = useState('');

  const currentMonthClosed = isPeriodClosed(getShamsiYearMonth(shamsiDate), activeBranchId);

  const branchRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accountingTransactions
      .filter((t) => t.branchId === activeBranchId)
      .filter((t) => (filterKind === 'all' ? true : t.kind === filterKind))
      .filter((t) => (filterAccount === 'all' ? true : t.account === filterAccount))
      .filter((t) => {
        if (!q) return true;
        return (
          t.description.toLowerCase().includes(q) ||
          t.receiptCode.toLowerCase().includes(q) ||
          (t.vendorName || '').toLowerCase().includes(q) ||
          (t.expenseCategory || '').toLowerCase().includes(q) ||
          (t.insurerName || '').toLowerCase().includes(q)
        );
      });
  }, [accountingTransactions, activeBranchId, filterKind, filterAccount, search]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const numAmount = Number(toEnglishDigits(amountStr).replace(/[^\d]/g, ''));
    if (!numAmount || numAmount <= 0) {
      setFormError('لطفاً مبلغ معتبر به تومان وارد کنید.');
      return;
    }

    const res = addAccountingTransaction({
      kind: formKind,
      shamsiDate: toEnglishDigits(shamsiDate).trim() || CURRENT_SHAMSI_DATE,
      shamsiTime: toEnglishDigits(shamsiTime).trim() || CURRENT_SHAMSI_TIME,
      amount: numAmount,
      incomeSource: formKind === 'income' ? incomeSource : undefined,
      insurerName: formKind === 'income' && incomeSource === 'insurance' ? insurerName : undefined,
      isOpeningBalance: formKind === 'income' ? isOpeningBalance : undefined,
      expenseCategory: formKind === 'expense' ? expenseCategory : undefined,
      unit: formKind === 'expense' ? unit : undefined,
      vendorName: formKind === 'expense' ? vendorName.trim() : undefined,
      invoiceNumber: formKind === 'expense' ? invoiceNumber.trim() : undefined,
      paymentStatus: formKind === 'expense' ? paymentStatus : undefined,
      paidAmount:
        formKind === 'expense'
          ? paymentStatus === 'paid'
            ? numAmount
            : paymentStatus === 'unpaid'
              ? 0
              : Number(toEnglishDigits(paidAmountStr).replace(/[^\d]/g, '')) || 0
          : undefined,
      paymentMethod,
      account,
      receiptCode: receiptCode.trim(),
      partnerId:
        (formKind === 'income' && incomeSource === 'partner_deposit') ||
        (formKind === 'expense' && expenseCategory === 'شخصی شرکا')
          ? partnerId
          : undefined,
      description: description.trim(),
    });

    if (!res.ok) {
      setFormError(res.error || 'خطا در ثبت سند.');
      return;
    }

    setAmountStr('');
    setReceiptCode('');
    setDescription('');
    setVendorName('');
    setInvoiceNumber('');
    setPaidAmountStr('');
    setIsOpeningBalance(false);
  };

  const handleAddCategory = () => {
    const res = addExpenseCategory(newCategoryName);
    if (res.ok) {
      setExpenseCategory(newCategoryName.trim());
      setNewCategoryName('');
      setShowNewCat(false);
    } else if (res.error) {
      setFormError(res.error);
    }
  };

  const handleBankFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const parsed: BankStatementImportRow[] = [];
      // Expected CSV columns: date,time,credit,debit,receiptCode,description
      lines.slice(1).forEach((line, idx) => {
        const cols = line.split(',').map((c) => c.replace(/^"|"$/g, '').trim());
        const credit = Number(toEnglishDigits(cols[2] || '0').replace(/[^\d]/g, '')) || 0;
        const debit = Number(toEnglishDigits(cols[3] || '0').replace(/[^\d]/g, '')) || 0;
        if (credit === 0 && debit === 0) return;
        parsed.push({
          shamsiDate: toEnglishDigits(cols[0] || CURRENT_SHAMSI_DATE),
          shamsiTime: toEnglishDigits(cols[1] || '12:00'),
          credit,
          debit,
          account: 'shahr_joint',
          receiptCode: cols[4] || `CSV-${idx + 101}`,
          description: cols[5] || '',
          categoryOrSource: credit > 0 ? 'dental' : 'مواد مصرفی',
        });
      });
      setStagedRows(parsed.length > 0 ? parsed : SAMPLE_BANK_ROWS);
    };
    reader.readAsText(file, 'utf-8');
  };

  const confirmBankImport = () => {
    if (stagedRows.length === 0) return;
    const res = importBankStatementRows(stagedRows);
    if (res.ok) {
      setShowBankModal(false);
      setStagedRows([]);
    }
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    const res = requestOrExecuteDeleteTransaction(deleteTarget.id, deleteReason);
    if (res.ok) {
      setDeleteTarget(null);
      setDeleteReason('');
    }
  };

  const saveEdit = () => {
    if (!editTarget) return;
    const patch: Partial<AccountingTransaction> = { description: editDesc };
    if (editTarget.kind === 'expense') patch.expenseCategory = editCat;
    else patch.incomeSource = editCat as AccountingIncomeSource;
    const res = updateAccountingTransaction(editTarget.id, patch);
    if (res.ok) setEditTarget(null);
  };

  return (
    <div className="space-y-5">
      {/* Dual-Mode Form Card + Bank Excel Import Action */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setFormKind('income');
                setFormError('');
              }}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
                formKind === 'income'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <ArrowDownLeft className="w-4 h-4" />
              ثبت ورودی (درآمد)
            </button>
            <button
              type="button"
              onClick={() => {
                setFormKind('expense');
                setFormError('');
              }}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
                formKind === 'expense'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <ArrowUpRight className="w-4 h-4" />
              ثبت مخارج (هزینه)
            </button>
          </div>

          {!isReadOnly && (
            <button
              type="button"
              onClick={() => {
                setStagedRows(SAMPLE_BANK_ROWS);
                setShowBankModal(true);
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 text-xs font-bold transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4" />
              ایمپورت اکسل پرینت بانکی
            </button>
          )}
        </div>

        {isReadOnly ? (
          <div className="mt-4 p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-center gap-3 text-xs text-amber-900">
            <Lock className="w-4 h-4 shrink-0 text-amber-600" />
            <span>
              شما با نقش <strong>مشاهده‌کننده حساب</strong> وارد شده‌اید؛ امکان مشاهده و جستجو در دفتر کل فعال است ولی ثبت، ویرایش یا حذف سند مجاز نیست.
            </span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            {currentMonthClosed && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center gap-2">
                <Lock className="w-4 h-4 shrink-0" />
                <span>
                  هشدار: دوره مالی {toPersianDigits(getShamsiYearMonth(shamsiDate))} بسته شده است و ثبت سند در این ماه قفل می‌باشد.
                </span>
              </div>
            )}

            {formError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-300 text-xs text-rose-800 font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">تاریخ شمسی</label>
                <input
                  type="text"
                  value={shamsiDate}
                  onChange={(e) => setShamsiDate(e.target.value)}
                  dir="ltr"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ساعت</label>
                <input
                  type="text"
                  value={shamsiTime}
                  onChange={(e) => setShamsiTime(e.target.value)}
                  dir="ltr"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  مبلغ (تومان)
                </label>
                <input
                  type="text"
                  value={amountStr}
                  onChange={(e) => setAmountStr(e.target.value)}
                  placeholder="مثلاً 12500000"
                  dir="ltr"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  شماره رسید / پیگیری (ضد تکراری)
                </label>
                <input
                  type="text"
                  value={receiptCode}
                  onChange={(e) => setReceiptCode(e.target.value)}
                  placeholder="مثلاً POS-91488"
                  dir="ltr"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {formKind === 'income' ? (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">منبع درآمد</label>
                    <select
                      value={incomeSource}
                      onChange={(e) => setIncomeSource(e.target.value as AccountingIncomeSource)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      {(Object.keys(INCOME_SOURCE_LABELS) as AccountingIncomeSource[]).map((k) => (
                        <option key={k} value={k}>
                          {INCOME_SOURCE_LABELS[k]}
                        </option>
                      ))}
                    </select>
                  </div>

                  {incomeSource === 'insurance' && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        شرکت بیمه طرف قرارداد
                      </label>
                      <select
                        value={insurerName}
                        onChange={(e) => setInsurerName(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        {insuranceCompanies.map((ins) => (
                          <option key={ins.id} value={ins.name}>
                            {ins.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {incomeSource === 'partner_deposit' && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        نام شریک واریزکننده
                      </label>
                      <select
                        value={partnerId}
                        onChange={(e) => setPartnerId(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        {partners.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-slate-700">دسته‌بندی مخارج</label>
                      {isManager && (
                        <button
                          type="button"
                          onClick={() => setShowNewCat((v) => !v)}
                          className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 inline-flex items-center gap-0.5"
                        >
                          <Plus className="w-3 h-3" />
                          دسته جدید
                        </button>
                      )}
                    </div>
                    {showNewCat ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={newCategoryName}
                          onChange={(e) => setNewCategoryName(e.target.value)}
                          placeholder="نام دسته جدید..."
                          className="flex-1 px-2.5 py-2 text-xs border border-indigo-300 rounded-lg focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleAddCategory}
                          className="px-2.5 py-2 rounded-lg bg-indigo-600 text-white text-xs font-bold"
                        >
                          ثبت
                        </button>
                      </div>
                    ) : (
                      <select
                        value={expenseCategory}
                        onChange={(e) => setExpenseCategory(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        {expenseCategories.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  {expenseCategory === 'شخصی شرکا' && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        نام شریک برداشت‌کننده
                      </label>
                      <select
                        value={partnerId}
                        onChange={(e) => setPartnerId(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        {partners.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">واحد کلینیک</label>
                    <select
                      value={unit}
                      onChange={(e) => setUnit(e.target.value as ExpenseUnit)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      {(Object.keys(EXPENSE_UNIT_LABELS) as ExpenseUnit[]).map((u) => (
                        <option key={u} value={u}>
                          {EXPENSE_UNIT_LABELS[u]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      تأمین‌کننده / طرف حساب
                    </label>
                    <input
                      type="text"
                      value={vendorName}
                      onChange={(e) => setVendorName(e.target.value)}
                      placeholder="نام شرکت یا شخص"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      شماره فاکتور خرید
                    </label>
                    <input
                      type="text"
                      value={invoiceNumber}
                      onChange={(e) => setInvoiceNumber(e.target.value)}
                      placeholder="اختیاری"
                      dir="ltr"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      وضعیت پرداخت
                    </label>
                    <select
                      value={paymentStatus}
                      onChange={(e) => setPaymentStatus(e.target.value as ExpensePaymentStatus)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      {(Object.keys(EXPENSE_STATUS_LABELS) as ExpensePaymentStatus[]).map((st) => (
                        <option key={st} value={st}>
                          {EXPENSE_STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>
                  </div>

                  {paymentStatus === 'partial' && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        مبلغ پرداخت‌شده تاکنون (تومان)
                      </label>
                      <input
                        type="text"
                        value={paidAmountStr}
                        onChange={(e) => setPaidAmountStr(e.target.value)}
                        dir="ltr"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  )}
                </>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">روش پرداخت</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as AccountingPayMethod)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {(Object.keys(ACCOUNTING_METHOD_LABELS) as AccountingPayMethod[]).map((m) => (
                    <option key={m} value={m}>
                      {ACCOUNTING_METHOD_LABELS[m]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">صندوق / حساب</label>
                <select
                  value={account}
                  onChange={(e) => setAccount(e.target.value as AccountingAccount)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {(Object.keys(ACCOUNTING_ACCOUNT_LABELS) as AccountingAccount[]).map((acc) => (
                    <option key={acc} value={acc}>
                      {ACCOUNTING_ACCOUNT_LABELS[acc]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">توضیحات سند</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="شرح کامل سند ورودی یا مخارج..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="flex items-center gap-4">
                {formKind === 'income' && (
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isOpeningBalance}
                      onChange={(e) => setIsOpeningBalance(e.target.checked)}
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span>ثبت به‌عنوان موجودی اول دوره</span>
                  </label>
                )}
                <span className="text-xs text-slate-500">
                  ثبت‌کننده: <strong className="text-slate-700">{currentUser?.displayName}</strong>
                </span>
              </div>
              <button
                type="submit"
                disabled={currentMonthClosed}
                className={`px-5 py-2.5 rounded-lg text-sm font-bold text-white transition-colors disabled:opacity-50 ${
                  formKind === 'income'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {formKind === 'income' ? 'ثبت سند ورودی' : 'ثبت سند مخارج'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Unified Bottom Ledger Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-slate-900">
            دفتر یکپارچه ورودی‌ها و مخارج ({toPersianDigits(branchRows.length)} سند)
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="جستجو در شرح، رسید، طرف حساب..."
                className="ps-9 pe-3 py-1.5 text-xs border border-slate-300 rounded-lg w-56 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <select
              value={filterKind}
              onChange={(e) => setFilterKind(e.target.value as 'all' | 'income' | 'expense')}
              className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="all">همه اسناد</option>
              <option value="income">فقط ورودی‌ها</option>
              <option value="expense">فقط مخارج</option>
            </select>
            <select
              value={filterAccount}
              onChange={(e) => setFilterAccount(e.target.value)}
              className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="all">همه حساب‌ها</option>
              {(Object.keys(ACCOUNTING_ACCOUNT_LABELS) as AccountingAccount[]).map((acc) => (
                <option key={acc} value={acc}>
                  {ACCOUNTING_ACCOUNT_LABELS[acc]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-right">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-3 px-3 font-semibold">تاریخ و ساعت</th>
                <th className="py-3 px-3 font-semibold">نوع</th>
                <th className="py-3 px-3 font-semibold">منبع / دسته‌بندی</th>
                <th className="py-3 px-3 font-semibold">حساب / روش</th>
                <th className="py-3 px-3 font-semibold">شماره پیگیری</th>
                <th className="py-3 px-3 font-semibold">مبلغ (تومان)</th>
                <th className="py-3 px-3 font-semibold">شرح و وضعیت</th>
                {!isReadOnly && <th className="py-3 px-3 font-semibold text-center">عملیات</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {branchRows.map((tx) => {
                const locked = isPeriodClosed(getShamsiYearMonth(tx.shamsiDate), tx.branchId);
                return (
                  <tr
                    key={tx.id}
                    className={`hover:bg-slate-50/80 ${
                      tx.deleteRequestedBy ? 'bg-amber-50/70' : ''
                    }`}
                  >
                    <td className="py-3 px-3 whitespace-nowrap tabular-nums text-slate-700">
                      <div className="font-semibold">{toPersianDigits(tx.shamsiDate)}</div>
                      <div className="text-[11px] text-slate-400">{toPersianDigits(tx.shamsiTime)}</div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      {tx.kind === 'income' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-bold">
                          ورودی
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 font-bold">
                          مخارج
                        </span>
                      )}
                      {tx.isOpeningBalance && (
                        <div className="text-[10px] text-indigo-700 font-semibold mt-0.5">
                          اول دوره
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-slate-800">
                        {tx.kind === 'income'
                          ? INCOME_SOURCE_LABELS[tx.incomeSource || 'other']
                          : tx.expenseCategory}
                      </div>
                      {tx.insurerName && (
                        <div className="text-[11px] text-sky-700">{tx.insurerName}</div>
                      )}
                      {tx.vendorName && (
                        <div className="text-[11px] text-slate-500">{tx.vendorName}</div>
                      )}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="text-slate-800">{ACCOUNTING_ACCOUNT_LABELS[tx.account]}</div>
                      <div className="text-[11px] text-slate-500">
                        {ACCOUNTING_METHOD_LABELS[tx.paymentMethod]}
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap tabular-nums font-mono text-slate-600">
                      {tx.receiptCode}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap tabular-nums font-bold">
                      <span className={tx.kind === 'income' ? 'text-emerald-700' : 'text-rose-700'}>
                        {tx.kind === 'income' ? '+' : '-'}
                        {formatToman(tx.amount)}
                      </span>
                    </td>
                    <td className="py-3 px-3 max-w-xs">
                      <div className="text-slate-800">{tx.description}</div>
                      <div className="flex flex-wrap items-center gap-2 mt-1">
                        <span className="text-[11px] text-slate-400">ثبت: {tx.createdByName}</span>
                        {tx.kind === 'expense' && tx.paymentStatus && tx.paymentStatus !== 'paid' && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                            {EXPENSE_STATUS_LABELS[tx.paymentStatus]}
                          </span>
                        )}
                        {tx.deleteRequestedBy && (
                          <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-bold">
                            در انتظار تأیید حذف ({tx.deleteRequestedBy})
                          </span>
                        )}
                        {locked && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] text-slate-500">
                            <Lock className="w-3 h-3" /> دوره بسته
                          </span>
                        )}
                      </div>
                    </td>
                    {!isReadOnly && (
                      <td className="py-3 px-3 whitespace-nowrap text-center">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => {
                              setEditTarget(tx);
                              setEditDesc(tx.description);
                              setEditCat(
                                tx.kind === 'expense'
                                  ? tx.expenseCategory || 'مواد مصرفی'
                                  : tx.incomeSource || 'other'
                              );
                            }}
                            title="ویرایش توضیحات و دسته‌بندی"
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-indigo-700 disabled:opacity-40"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={locked || Boolean(tx.deleteRequestedBy && !isManager)}
                            onClick={() => {
                              setDeleteTarget(tx);
                              setDeleteReason('');
                            }}
                            title={isManager ? 'حذف مستقیم سند' : 'ثبت درخواست حذف برای مدیر کل'}
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 disabled:opacity-40"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bank Statement Excel Import Modal */}
      {showBankModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-4xl max-h-[88vh] flex flex-col shadow-xl">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-indigo-600" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    ایمپورت اکسل پرینت بانکی (تفکیک خودکار بستانکار / بدهکار)
                  </h3>
                  <p className="text-xs text-slate-500">
                    ردیف‌های بستانکار خودکار به «ورودی‌ها» و بدهکارها به «مخارج» منتقل می‌شوند؛ فقط توضیحات و دسته‌بندی را تکمیل کنید.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowBankModal(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-4 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 border border-dashed border-slate-300 rounded-xl p-3.5">
                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer hover:bg-slate-100">
                  <Upload className="w-4 h-4 text-indigo-600" />
                  <span>انتخاب فایل CSV / Excel پرینت بانک</span>
                  <input
                    type="file"
                    accept=".csv,.txt"
                    onChange={handleBankFileUpload}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setStagedRows(SAMPLE_BANK_ROWS)}
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                >
                  بارگذاری مجدد نمونه پرینت بانکی (۴ ردیف)
                </button>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-xs text-right">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-2.5 px-3">تشخیص خودکار</th>
                      <th className="py-2.5 px-3">تاریخ</th>
                      <th className="py-2.5 px-3">مبلغ (تومان)</th>
                      <th className="py-2.5 px-3">شماره پیگیری</th>
                      <th className="py-2.5 px-3">دسته‌بندی / منبع</th>
                      <th className="py-2.5 px-3">توضیحات تکمیلی حسابدار</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {stagedRows.map((row, idx) => {
                      const isIncome = row.credit > 0;
                      return (
                        <tr key={`${row.receiptCode}-${idx}`}>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            {isIncome ? (
                              <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold">
                                بستانکار ← ورودی
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 font-bold">
                                بدهکار ← مخارج
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 tabular-nums whitespace-nowrap">
                            {toPersianDigits(row.shamsiDate)}
                          </td>
                          <td className="py-2.5 px-3 tabular-nums font-bold whitespace-nowrap">
                            {formatToman(isIncome ? row.credit : row.debit)}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-600">{row.receiptCode}</td>
                          <td className="py-2.5 px-3">
                            {isIncome ? (
                              <select
                                value={row.categoryOrSource || 'other'}
                                onChange={(e) =>
                                  setStagedRows((prev) =>
                                    prev.map((r, i) =>
                                      i === idx ? { ...r, categoryOrSource: e.target.value } : r
                                    )
                                  )
                                }
                                className="px-2 py-1 border border-slate-300 rounded-md bg-white text-xs"
                              >
                                {(Object.keys(INCOME_SOURCE_LABELS) as AccountingIncomeSource[]).map(
                                  (k) => (
                                    <option key={k} value={k}>
                                      {INCOME_SOURCE_LABELS[k]}
                                    </option>
                                  )
                                )}
                              </select>
                            ) : (
                              <select
                                value={row.categoryOrSource || 'مواد مصرفی'}
                                onChange={(e) =>
                                  setStagedRows((prev) =>
                                    prev.map((r, i) =>
                                      i === idx ? { ...r, categoryOrSource: e.target.value } : r
                                    )
                                  )
                                }
                                className="px-2 py-1 border border-slate-300 rounded-md bg-white text-xs"
                              >
                                {expenseCategories.map((c) => (
                                  <option key={c} value={c}>
                                    {c}
                                  </option>
                                ))}
                              </select>
                            )}
                          </td>
                          <td className="py-2.5 px-3">
                            <input
                              type="text"
                              value={row.description}
                              onChange={(e) =>
                                setStagedRows((prev) =>
                                  prev.map((r, i) =>
                                    i === idx ? { ...r, description: e.target.value } : r
                                  )
                                )
                              }
                              className="w-full px-2.5 py-1 border border-slate-300 rounded-md text-xs"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="p-4 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowBankModal(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={confirmBankImport}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700"
              >
                <CheckCircle2 className="w-4 h-4" />
                تأیید و ثبت یکجای {toPersianDigits(stagedRows.length)} ردیف
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete / Delete Request Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-5 space-y-4 shadow-xl">
            <h3 className="text-sm font-bold text-slate-900">
              {isManager ? 'حذف مستقیم سند حسابداری' : 'ثبت درخواست حذف برای مدیر کل'}
            </h3>
            <p className="text-xs text-slate-600 leading-6">
              {isManager
                ? `آیا از حذف سند ${deleteTarget.receiptCode} به مبلغ ${formatToman(deleteTarget.amount)} تومان مطمئن هستید؟`
                : `حسابدار مجاز به حذف مستقیم نیست. درخواست حذف سند ${deleteTarget.receiptCode} (${formatToman(deleteTarget.amount)} تومان) جهت تأیید نهایی به مدیر کل ارسال می‌شود.`}
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                علت حذف {!isManager && '(الزامی)'}
              </label>
              <textarea
                rows={3}
                value={deleteReason}
                onChange={(e) => setDeleteReason(e.target.value)}
                placeholder="علت اصلاح یا حذف این ردیف را توضیح دهید..."
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-bold hover:bg-rose-700"
              >
                {isManager ? 'حذف قطعی سند' : 'ارسال درخواست حذف'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Edit Modal */}
      {editTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-5 space-y-4 shadow-xl">
            <h3 className="text-sm font-bold text-slate-900">
              تکمیل / ویرایش سند {editTarget.receiptCode}
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {editTarget.kind === 'expense' ? 'دسته‌بندی مخارج' : 'منبع درآمد'}
              </label>
              {editTarget.kind === 'expense' ? (
                <select
                  value={editCat}
                  onChange={(e) => setEditCat(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  {expenseCategories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  value={editCat}
                  onChange={(e) => setEditCat(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  {(Object.keys(INCOME_SOURCE_LABELS) as AccountingIncomeSource[]).map((k) => (
                    <option key={k} value={k}>
                      {INCOME_SOURCE_LABELS[k]}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">توضیحات</label>
              <input
                type="text"
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={saveEdit}
                className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700"
              >
                ذخیره تغییرات
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
