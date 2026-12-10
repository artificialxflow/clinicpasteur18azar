'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Package,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { SegmentedTabs } from '@/components/SegmentedTabs';
import { useClinic } from '@/src/context/ClinicContext';
import {
  WAREHOUSE_LABELS,
  formatRials,
  toEnglishDigits,
  toPersianDigits,
} from '@/src/lib/format';
import type { WarehouseType } from '@/src/types/clinic';

export default function SegregatedInventoryPage() {
  const {
    activeBranch,
    activeBranchId,
    warehouseItems,
    stockMovements,
    addWarehouseItem,
    recordStockMovement,
    pushToast,
  } = useClinic();

  const [warehouse, setWarehouse] = useState<WarehouseType>('emergency');
  const [query, setQuery] = useState('');
  const [addModalOpen, setAddModalOpen] = useState(false);

  // Add Item Form State
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('عدد');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [consumptionPrice, setConsumptionPrice] = useState('');
  const [initialStock, setInitialStock] = useState('10');
  const [minStock, setMinStock] = useState('5');

  // Stock Movement Form State
  const [moveItemId, setMoveItemId] = useState('');
  const [moveType, setMoveType] = useState<'in' | 'out'>('in');
  const [moveQty, setMoveQty] = useState('5');
  const [moveRef, setMoveRef] = useState('');
  const [moveNote, setMoveNote] = useState('');
  const [moveError, setMoveError] = useState<string | null>(null);

  const scopedItems = useMemo(() => {
    const q = toEnglishDigits(query.trim().toLowerCase());
    return warehouseItems.filter((item) => {
      if (item.branchId !== activeBranchId || item.warehouse !== warehouse) return false;
      if (!q) return true;
      return (
        toEnglishDigits(item.code).toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q)
      );
    });
  }, [warehouseItems, activeBranchId, warehouse, query]);

  const scopedMovements = useMemo(
    () =>
      stockMovements.filter(
        (m) => m.branchId === activeBranchId && m.warehouse === warehouse
      ),
    [stockMovements, activeBranchId, warehouse]
  );

  const lowStockCount = useMemo(
    () => scopedItems.filter((i) => i.stock <= i.minStock).length,
    [scopedItems]
  );

  const totalInventoryValue = useMemo(
    () => scopedItems.reduce((sum, i) => sum + i.stock * i.purchasePrice, 0),
    [scopedItems]
  );

  const activeMoveItemId =
    scopedItems.some((i) => i.id === moveItemId) ? moveItemId : scopedItems[0]?.id ?? '';

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addWarehouseItem({
      branchId: activeBranchId,
      warehouse,
      code: code.trim() || `${warehouse === 'emergency' ? 'EM' : 'DN'}-${Date.now().toString().slice(-3)}`,
      name: name.trim(),
      unit: unit.trim() || 'عدد',
      purchasePrice: parseInt(toEnglishDigits(purchasePrice).replace(/[^\d]/g, ''), 10) || 0,
      consumptionPrice:
        warehouse === 'emergency'
          ? parseInt(toEnglishDigits(consumptionPrice).replace(/[^\d]/g, ''), 10) || 0
          : 0,
      stock: Math.max(0, parseInt(toEnglishDigits(initialStock), 10) || 0),
      minStock: Math.max(1, parseInt(toEnglishDigits(minStock), 10) || 5),
    });
    if (res.ok) {
      setAddModalOpen(false);
      setCode('');
      setName('');
      setPurchasePrice('');
      setConsumptionPrice('');
    }
  };

  const handleRecordMovement = (e: React.FormEvent) => {
    e.preventDefault();
    setMoveError(null);
    if (!activeMoveItemId) return;
    const qtyNum = Math.max(1, parseInt(toEnglishDigits(moveQty), 10) || 1);
    const res = recordStockMovement({
      branchId: activeBranchId,
      warehouse,
      itemId: activeMoveItemId,
      type: moveType,
      qty: qtyNum,
      reference:
        moveRef.trim() ||
        (moveType === 'in' ? 'سند ورود دستی انبار' : 'سند خروج دستی انبار'),
      note: moveNote.trim(),
    });
    if (!res.ok) {
      setMoveError(res.error ?? 'خطا در ثبت سند انبار.');
      return;
    }
    pushToast({
      type: 'success',
      title:
        moveType === 'in'
          ? `ورود ${toPersianDigits(qtyNum)} عدد در ${WAREHOUSE_LABELS[warehouse]} ثبت شد.`
          : `خروج ${toPersianDigits(qtyNum)} عدد از ${WAREHOUSE_LABELS[warehouse]} ثبت شد.`,
    });
    setMoveRef('');
    setMoveNote('');
  };

  return (
    <AppShell
      title={`انبارداری تفکیک‌شده — ${activeBranch.name}`}
      subtitle="انبار مواد مصرفی دندانپزشکی و انبار تجهیزات/داروهای اورژانس به‌صورت کاملاً مجزا با ثبت سند ورود و خروج مدیریت می‌شوند"
      action={
        <button
          type="button"
          onClick={() => setAddModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>تعریف کالا در {WAREHOUSE_LABELS[warehouse]}</span>
        </button>
      }
    >
      {/* Warehouse Switcher + Isolation Banner */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <SegmentedTabs<WarehouseType>
            id="dual-warehouse-tabs"
            value={warehouse}
            onChange={(next) => {
              setWarehouse(next);
              setMoveError(null);
            }}
            options={[
              { value: 'emergency', label: 'انبار اورژانس (تجهیزات و دارو)' },
              { value: 'dental', label: 'انبار دندانپزشکی (مواد مصرفی)' },
            ]}
          />
          <span className="text-xs text-teal-700 font-medium">
            {warehouse === 'emergency'
              ? 'کسر خودکار هنگام ثبت تجهیزات در پذیرش اورژانس'
              : 'مختص مواد و لوازم مصرفی یونیت‌های دندانپزشکی'}
          </span>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`جستجو در ${WAREHOUSE_LABELS[warehouse]}...`}
            className="w-full ps-9 pe-3 py-2 text-xs border border-slate-200 rounded-lg bg-slate-50/70 focus:bg-white focus:outline-none focus:border-indigo-600"
          />
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-white border border-slate-200/90 rounded-xl p-4">
          <div className="text-xs text-slate-500">تعداد اقلام {WAREHOUSE_LABELS[warehouse]}</div>
          <div className="text-xl font-bold text-slate-900 tabular-nums mt-1">
            {toPersianDigits(scopedItems.length)} قلم کالا
          </div>
        </div>
        <div className="bg-white border border-slate-200/90 rounded-xl p-4">
          <div className="text-xs text-slate-500">ارزش کل موجودی (بهای خرید)</div>
          <div className="text-xl font-bold text-indigo-700 tabular-nums mt-1">
            {formatRials(totalInventoryValue)} <span className="text-xs font-normal">تومان</span>
          </div>
        </div>
        <div className="bg-white border border-slate-200/90 rounded-xl p-4">
          <div className="text-xs text-slate-500">اقلام زیر حد سفارش</div>
          <div
            className={`text-xl font-bold tabular-nums mt-1 ${
              lowStockCount > 0 ? 'text-rose-600' : 'text-emerald-700'
            }`}
          >
            {lowStockCount > 0
              ? `${toPersianDigits(lowStockCount)} قلم نیاز به شارژ`
              : 'بدون کمبود'}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Inventory Items Table (8 cols) */}
        <div className="lg:col-span-8 bg-white border border-slate-200/90 rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
              <Package className="w-4 h-4 text-teal-700" />
              <span>موجودی فعلی {WAREHOUSE_LABELS[warehouse]} ({activeBranch.name})</span>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 px-3 text-start font-medium">کد</th>
                  <th className="py-2.5 px-3 text-start font-medium">نام کالا / ماده مصرفی</th>
                  <th className="py-2.5 px-3 text-end font-medium">قیمت خرید (تومان)</th>
                  {warehouse === 'emergency' && (
                    <th className="py-2.5 px-3 text-end font-medium">قیمت مصرف (تومان)</th>
                  )}
                  <th className="py-2.5 px-3 text-center font-medium">موجودی فعلی</th>
                  <th className="py-2.5 px-3 text-center font-medium">وضعیت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scopedItems.length === 0 ? (
                  <tr>
                    <td
                      colSpan={warehouse === 'emergency' ? 6 : 5}
                      className="py-8 text-center text-slate-500"
                    >
                      کالایی در {WAREHOUSE_LABELS[warehouse]} این شعبه یافت نشد.
                    </td>
                  </tr>
                ) : (
                  scopedItems.map((item) => {
                    const low = item.stock <= item.minStock;
                    return (
                      <tr key={item.id} className={low ? 'bg-rose-50/35' : 'hover:bg-slate-50/60'}>
                        <td className="py-3 px-3 tabular-nums text-slate-500">
                          {toPersianDigits(item.code)}
                        </td>
                        <td className="py-3 px-3 font-bold text-slate-900">{item.name}</td>
                        <td className="py-3 px-3 text-end tabular-nums text-slate-600">
                          {formatRials(item.purchasePrice)}
                        </td>
                        {warehouse === 'emergency' && (
                          <td className="py-3 px-3 text-end tabular-nums font-medium text-indigo-700">
                            {formatRials(item.consumptionPrice)}
                          </td>
                        )}
                        <td className="py-3 px-3 text-center tabular-nums font-bold text-slate-900">
                          {toPersianDigits(item.stock)} {item.unit}
                        </td>
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          {low ? (
                            <span className="inline-flex items-center gap-1 text-rose-600 font-bold">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              <span>کمبود (حداقل {toPersianDigits(item.minStock)})</span>
                            </span>
                          ) : (
                            <span className="text-emerald-700 font-medium">مناسب</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Manual Stock In / Out Voucher Form (4 cols) */}
        <form
          onSubmit={handleRecordMovement}
          className="lg:col-span-4 bg-white border border-slate-200/90 rounded-2xl p-5 space-y-3.5 text-xs"
        >
          <h3 className="text-sm font-bold text-slate-900 pb-2 border-b border-slate-100">
            ثبت سند ورود / خروج ({WAREHOUSE_LABELS[warehouse]})
          </h3>

          {moveError && (
            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700">
              {moveError}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMoveType('in')}
              className={`py-2 px-3 rounded-lg border font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                moveType === 'in'
                  ? 'bg-emerald-600 border-emerald-600 text-white'
                  : 'bg-white border-slate-200 text-slate-700'
              }`}
            >
              <ArrowDownLeft className="w-3.5 h-3.5" />
              <span>ورود به انبار</span>
            </button>
            <button
              type="button"
              onClick={() => setMoveType('out')}
              className={`py-2 px-3 rounded-lg border font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                moveType === 'out'
                  ? 'bg-rose-600 border-rose-600 text-white'
                  : 'bg-white border-slate-200 text-slate-700'
              }`}
            >
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>خروج / مصرف</span>
            </button>
          </div>

          <div>
            <label className="block text-slate-600 mb-1">انتخاب کالا</label>
            <select
              value={activeMoveItemId}
              onChange={(e) => setMoveItemId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
            >
              {scopedItems.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} (موجودی: {toPersianDigits(i.stock)})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-slate-600 mb-1">تعداد</label>
              <input
                type="number"
                min={1}
                required
                value={moveQty}
                onChange={(e) => setMoveQty(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">شماره سند / فاکتور</label>
              <input
                type="text"
                value={moveRef}
                onChange={(e) => setMoveRef(e.target.value)}
                placeholder="مثلاً: فاکتور ۴۰۶"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-600 mb-1">توضیحات</label>
            <input
              type="text"
              value={moveNote}
              onChange={(e) => setMoveNote(e.target.value)}
              placeholder="تحویل به شیفت عصر / خرید جدید..."
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer"
          >
            ثبت سند در {WAREHOUSE_LABELS[warehouse]}
          </button>
        </form>
      </div>

      {/* Stock Movement Audit Trail */}
      <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between text-xs">
          <span className="font-bold text-slate-900">
            گردش اسناد ورود و خروج ({WAREHOUSE_LABELS[warehouse]})
          </span>
          <span className="text-slate-500 tabular-nums">
            {toPersianDigits(scopedMovements.length)} سند
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                <th className="py-2.5 px-3 text-start font-medium">تاریخ و ساعت</th>
                <th className="py-2.5 px-3 text-center font-medium">نوع سند</th>
                <th className="py-2.5 px-3 text-start font-medium">نام کالا</th>
                <th className="py-2.5 px-3 text-center font-medium">تعداد</th>
                <th className="py-2.5 px-3 text-start font-medium">مرجع / شماره قبض</th>
                <th className="py-2.5 px-3 text-start font-medium">توضیحات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {scopedMovements.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    سندی در این انبار ثبت نشده است.
                  </td>
                </tr>
              ) : (
                scopedMovements.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/60">
                    <td className="py-2.5 px-3 tabular-nums whitespace-nowrap">
                      {toPersianDigits(m.shamsiDate)} · {toPersianDigits(m.shamsiTime)}
                    </td>
                    <td className="py-2.5 px-3 text-center whitespace-nowrap">
                      <span
                        className={`font-bold ${
                          m.type === 'in' ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        {m.type === 'in' ? 'ورود (+)' : 'خروج (-)'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-bold text-slate-900">{m.itemName}</td>
                    <td className="py-2.5 px-3 text-center tabular-nums font-bold">
                      {toPersianDigits(m.qty)}
                    </td>
                    <td className="py-2.5 px-3 text-indigo-700 font-medium">{m.reference}</td>
                    <td className="py-2.5 px-3 text-slate-600">{m.note || '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Warehouse Item Modal */}
      {addModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleAddItem}
            className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-md p-5 space-y-3.5 text-xs"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">
                افزودن کالا به {WAREHOUSE_LABELS[warehouse]}
              </h3>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-600 mb-1">کد کالا</label>
                <input
                  type="text"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder={warehouse === 'emergency' ? 'EM-209' : 'DN-109'}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">واحد شمارش</label>
                <input
                  type="text"
                  required
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-slate-600 mb-1">نام کالا / ماده مصرفی</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div className={warehouse === 'dental' ? 'col-span-2' : ''}>
                <label className="block text-slate-600 mb-1">قیمت خرید (تومان)</label>
                <input
                  type="text"
                  required
                  value={purchasePrice}
                  onChange={(e) => setPurchasePrice(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums"
                />
              </div>
              {warehouse === 'emergency' && (
                <div>
                  <label className="block text-slate-600 mb-1">قیمت مصرف (تومان)</label>
                  <input
                    type="text"
                    required
                    value={consumptionPrice}
                    onChange={(e) => setConsumptionPrice(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums"
                  />
                </div>
              )}
              <div>
                <label className="block text-slate-600 mb-1">موجودی اولیه</label>
                <input
                  type="number"
                  min={0}
                  value={initialStock}
                  onChange={(e) => setInitialStock(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">حداقل هشدار</label>
                <input
                  type="number"
                  min={1}
                  value={minStock}
                  onChange={(e) => setMinStock(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 text-slate-600 cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer"
              >
                ذخیره کالا
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
