'use client';

import React from 'react';
import {
  TOOTH_CONDITION_COLORS,
  TOOTH_CONDITION_LABELS,
  TOOTH_QUADRANT_LABELS,
  TOOTH_SURFACE_LABELS,
  toPersianDigits,
} from '@/src/lib/format';
import type {
  ToothCondition,
  ToothQuadrant,
  ToothSurface,
  ToothSurfaceState,
} from '@/src/types/clinic';

interface OdontogramChartProps {
  toothMap: Record<string, ToothSurfaceState>;
  selectedToothCode: string;
  selectedSurface: ToothSurface | 'ROOT';
  onSelectTooth: (
    quadrant: ToothQuadrant,
    position: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8,
    surface: ToothSurface | 'ROOT'
  ) => void;
}

const UPPER_RIGHT: Array<1 | 2 | 3 | 4 | 5 | 6 | 7 | 8> = [8, 7, 6, 5, 4, 3, 2, 1];
const UPPER_LEFT: Array<1 | 2 | 3 | 4 | 5 | 6 | 7 | 8> = [1, 2, 3, 4, 5, 6, 7, 8];
const LOWER_RIGHT: Array<1 | 2 | 3 | 4 | 5 | 6 | 7 | 8> = [8, 7, 6, 5, 4, 3, 2, 1];
const LOWER_LEFT: Array<1 | 2 | 3 | 4 | 5 | 6 | 7 | 8> = [1, 2, 3, 4, 5, 6, 7, 8];

const LEGEND_CONDITIONS: ToothCondition[] = [
  'healthy',
  'caries',
  'restored',
  'rct',
  'crown',
  'extract',
  'implant',
  'missing',
];

function getConditionFill(cond?: ToothCondition): string {
  if (!cond || cond === 'healthy') return '#FFFFFF';
  return TOOTH_CONDITION_COLORS[cond];
}

function ToothUnit({
  quadrant,
  position,
  isUpper,
  state,
  isSelected,
  selectedSurface,
  onSelect,
}: {
  quadrant: ToothQuadrant;
  position: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  isUpper: boolean;
  state?: ToothSurfaceState;
  isSelected: boolean;
  selectedSurface: ToothSurface | 'ROOT';
  onSelect: (surface: ToothSurface | 'ROOT') => void;
}) {
  const surfaces = state?.surfaces ?? {
    M: 'healthy',
    D: 'healthy',
    B: 'healthy',
    L: 'healthy',
    O: 'healthy',
  };
  const rootCond = state?.rootCondition ?? 'healthy';
  const isRightSide = quadrant === 'UR' || quadrant === 'LR';

  // Anatomical orientation: Mesial points toward midline (center of mouth)
  const leftSurface: ToothSurface = isRightSide ? 'D' : 'M';
  const rightSurface: ToothSurface = isRightSide ? 'M' : 'D';
  const topSurface: ToothSurface = isUpper ? 'B' : 'L';
  const bottomSurface: ToothSurface = isUpper ? 'L' : 'B';

  const isMissing = surfaces.O === 'missing' || rootCond === 'missing';
  const isExtract = surfaces.O === 'extract' || rootCond === 'extract';
  const isMolar = position >= 6;

  const rootSvg = (
    <svg
      viewBox="0 0 40 24"
      className="w-9 h-5 mx-auto cursor-pointer overflow-visible"
      onClick={() => onSelect('ROOT')}
    >
      <title>ریشه دندان {quadrant}-{position}</title>
      {isUpper ? (
        isMolar ? (
          <path
            d="M8 23 L11 4 Q14 1 17 12 L20 2 Q23 1 25 12 L29 4 Q32 2 32 23 Z"
            fill={rootCond === 'healthy' ? '#F8FAFC' : getConditionFill(rootCond)}
            fillOpacity={rootCond === 'healthy' ? 1 : 0.85}
            stroke={isSelected && selectedSurface === 'ROOT' ? '#4F46E5' : '#94A3B8'}
            strokeWidth={isSelected && selectedSurface === 'ROOT' ? 2 : 1.2}
          />
        ) : (
          <path
            d="M12 23 Q18 2 20 2 Q22 2 28 23 Z"
            fill={rootCond === 'healthy' ? '#F8FAFC' : getConditionFill(rootCond)}
            fillOpacity={rootCond === 'healthy' ? 1 : 0.85}
            stroke={isSelected && selectedSurface === 'ROOT' ? '#4F46E5' : '#94A3B8'}
            strokeWidth={isSelected && selectedSurface === 'ROOT' ? 2 : 1.2}
          />
        )
      ) : isMolar ? (
        <path
          d="M8 1 L11 20 Q14 23 17 12 L20 22 Q23 23 25 12 L29 20 Q32 22 32 1 Z"
          fill={rootCond === 'healthy' ? '#F8FAFC' : getConditionFill(rootCond)}
          fillOpacity={rootCond === 'healthy' ? 1 : 0.85}
          stroke={isSelected && selectedSurface === 'ROOT' ? '#4F46E5' : '#94A3B8'}
          strokeWidth={isSelected && selectedSurface === 'ROOT' ? 2 : 1.2}
        />
      ) : (
        <path
          d="M12 1 Q18 22 20 22 Q22 22 28 1 Z"
          fill={rootCond === 'healthy' ? '#F8FAFC' : getConditionFill(rootCond)}
          fillOpacity={rootCond === 'healthy' ? 1 : 0.85}
          stroke={isSelected && selectedSurface === 'ROOT' ? '#4F46E5' : '#94A3B8'}
          strokeWidth={isSelected && selectedSurface === 'ROOT' ? 2 : 1.2}
        />
      )}
      {rootCond === 'rct' && (
        <line
          x1="20"
          y1={isUpper ? 5 : 2}
          x2="20"
          y2={isUpper ? 22 : 19}
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeLinecap="round"
        />
      )}
      {rootCond === 'implant' && (
        <path
          d="M16 6 H24 M16 11 H24 M16 16 H24"
          stroke="#FFFFFF"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      )}
    </svg>
  );

  const crownSvg = (
    <svg
      viewBox="0 0 40 40"
      className="w-9 h-9 mx-auto select-none"
      aria-label={`دندان ${quadrant}-${position}`}
    >
      {/* Top Trapezoid (Buccal on upper, Lingual on lower) */}
      <polygon
        points="2,2 38,2 29,11 11,11"
        fill={getConditionFill(surfaces[topSurface])}
        stroke={isSelected && selectedSurface === topSurface ? '#4F46E5' : '#64748B'}
        strokeWidth={isSelected && selectedSurface === topSurface ? 2.2 : 1}
        className="cursor-pointer hover:opacity-80 transition-opacity"
        onClick={() => onSelect(topSurface)}
      >
        <title>{TOOTH_SURFACE_LABELS[topSurface]}</title>
      </polygon>

      {/* Bottom Trapezoid */}
      <polygon
        points="11,29 29,29 38,38 2,38"
        fill={getConditionFill(surfaces[bottomSurface])}
        stroke={isSelected && selectedSurface === bottomSurface ? '#4F46E5' : '#64748B'}
        strokeWidth={isSelected && selectedSurface === bottomSurface ? 2.2 : 1}
        className="cursor-pointer hover:opacity-80 transition-opacity"
        onClick={() => onSelect(bottomSurface)}
      >
        <title>{TOOTH_SURFACE_LABELS[bottomSurface]}</title>
      </polygon>

      {/* Left Trapezoid */}
      <polygon
        points="2,2 11,11 11,29 2,38"
        fill={getConditionFill(surfaces[leftSurface])}
        stroke={isSelected && selectedSurface === leftSurface ? '#4F46E5' : '#64748B'}
        strokeWidth={isSelected && selectedSurface === leftSurface ? 2.2 : 1}
        className="cursor-pointer hover:opacity-80 transition-opacity"
        onClick={() => onSelect(leftSurface)}
      >
        <title>{TOOTH_SURFACE_LABELS[leftSurface]}</title>
      </polygon>

      {/* Right Trapezoid */}
      <polygon
        points="29,11 38,2 38,38 29,29"
        fill={getConditionFill(surfaces[rightSurface])}
        stroke={isSelected && selectedSurface === rightSurface ? '#4F46E5' : '#64748B'}
        strokeWidth={isSelected && selectedSurface === rightSurface ? 2.2 : 1}
        className="cursor-pointer hover:opacity-80 transition-opacity"
        onClick={() => onSelect(rightSurface)}
      >
        <title>{TOOTH_SURFACE_LABELS[rightSurface]}</title>
      </polygon>

      {/* Center Occlusal Square */}
      <rect
        x="11"
        y="11"
        width="18"
        height="18"
        fill={getConditionFill(surfaces.O)}
        stroke={isSelected && selectedSurface === 'O' ? '#4F46E5' : '#64748B'}
        strokeWidth={isSelected && selectedSurface === 'O' ? 2.2 : 1}
        className="cursor-pointer hover:opacity-80 transition-opacity"
        onClick={() => onSelect('O')}
      >
        <title>{TOOTH_SURFACE_LABELS.O}</title>
      </rect>

      {/* Overlay X for Extract / Missing */}
      {(isExtract || isMissing) && (
        <g pointerEvents="none">
          <line
            x1="5"
            y1="5"
            x2="35"
            y2="35"
            stroke={isExtract ? '#FFFFFF' : '#475569'}
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <line
            x1="35"
            y1="5"
            x2="5"
            y2="35"
            stroke={isExtract ? '#FFFFFF' : '#475569'}
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </g>
      )}
    </svg>
  );

  return (
    <div
      className={`flex flex-col items-center gap-0.5 p-1 rounded-lg border transition-all ${
        isSelected
          ? 'border-indigo-600 bg-indigo-50/70 shadow-xs'
          : 'border-transparent hover:border-slate-200 hover:bg-slate-50'
      }`}
    >
      {isUpper ? (
        <>
          <span className="text-[10px] font-bold text-slate-600 tabular-nums leading-none mb-0.5">
            {toPersianDigits(position)}
          </span>
          {rootSvg}
          {crownSvg}
        </>
      ) : (
        <>
          {crownSvg}
          {rootSvg}
          <span className="text-[10px] font-bold text-slate-600 tabular-nums leading-none mt-0.5">
            {toPersianDigits(position)}
          </span>
        </>
      )}
    </div>
  );
}

export function OdontogramChart({
  toothMap,
  selectedToothCode,
  selectedSurface,
  onSelectTooth,
}: OdontogramChartProps) {
  return (
    <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            چارت دندانپزشکی تعاملی (Odontogram — ۵ سطح تاج و ریشه)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            روی هر دندان، ریشه یا هر یک از ۵ سطح تاج (مزیال، دیستال، باکال، لینگوال، اکلوزال) کلیک کنید.
          </p>
        </div>

        {/* Color Legend */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-slate-600">
          {LEGEND_CONDITIONS.map((cond) => (
            <span key={cond} className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span
                className="w-3 h-3 rounded-xs border border-slate-300 shrink-0"
                style={{ backgroundColor: TOOTH_CONDITION_COLORS[cond] }}
              />
              <span>{TOOTH_CONDITION_LABELS[cond]}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Horizontally scrollable anatomical chart for complete mobile & desktop clarity */}
      <div className="overflow-x-auto pb-2" dir="ltr">
        <div className="min-w-[780px] space-y-4">
          {/* Upper Arch */}
          <div className="space-y-1.5">
            <div className="grid grid-cols-2 text-[11px] font-bold text-teal-800 px-2">
              <div className="text-left">Right · {TOOTH_QUADRANT_LABELS.UR}</div>
              <div className="text-right">{TOOTH_QUADRANT_LABELS.UL} · Left</div>
            </div>
            <div className="grid grid-cols-2 gap-3 p-2.5 rounded-xl bg-slate-50/70 border border-slate-200/70 relative">
              {/* Vertical Midline */}
              <div
                className="hidden sm:block absolute top-2 bottom-2 left-1/2 -translate-x-1/2 w-px bg-indigo-300"
                aria-hidden="true"
              />
              {/* UR: 8..1 */}
              <div className="grid grid-cols-8 gap-1">
                {UPPER_RIGHT.map((pos) => {
                  const code = `UR-${pos}`;
                  return (
                    <ToothUnit
                      key={code}
                      quadrant="UR"
                      position={pos}
                      isUpper
                      state={toothMap[code]}
                      isSelected={selectedToothCode === code}
                      selectedSurface={selectedSurface}
                      onSelect={(surface) => onSelectTooth('UR', pos, surface)}
                    />
                  );
                })}
              </div>
              {/* UL: 1..8 */}
              <div className="grid grid-cols-8 gap-1">
                {UPPER_LEFT.map((pos) => {
                  const code = `UL-${pos}`;
                  return (
                    <ToothUnit
                      key={code}
                      quadrant="UL"
                      position={pos}
                      isUpper
                      state={toothMap[code]}
                      isSelected={selectedToothCode === code}
                      selectedSurface={selectedSurface}
                      onSelect={(surface) => onSelectTooth('UL', pos, surface)}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          {/* Horizontal Arch Divider */}
          <div className="flex items-center gap-3 px-2">
            <span className="text-[10px] font-bold text-slate-400">RIGHT (راست بیمار)</span>
            <div className="flex-1 h-px bg-indigo-200" />
            <span className="text-[10px] font-bold text-indigo-600">فک بالا / فک پایین</span>
            <div className="flex-1 h-px bg-indigo-200" />
            <span className="text-[10px] font-bold text-slate-400">LEFT (چپ بیمار)</span>
          </div>

          {/* Lower Arch */}
          <div className="space-y-1.5">
            <div className="grid grid-cols-2 gap-3 p-2.5 rounded-xl bg-slate-50/70 border border-slate-200/70 relative">
              <div
                className="hidden sm:block absolute top-2 bottom-2 left-1/2 -translate-x-1/2 w-px bg-indigo-300"
                aria-hidden="true"
              />
              {/* LR: 8..1 */}
              <div className="grid grid-cols-8 gap-1">
                {LOWER_RIGHT.map((pos) => {
                  const code = `LR-${pos}`;
                  return (
                    <ToothUnit
                      key={code}
                      quadrant="LR"
                      position={pos}
                      isUpper={false}
                      state={toothMap[code]}
                      isSelected={selectedToothCode === code}
                      selectedSurface={selectedSurface}
                      onSelect={(surface) => onSelectTooth('LR', pos, surface)}
                    />
                  );
                })}
              </div>
              {/* LL: 1..8 */}
              <div className="grid grid-cols-8 gap-1">
                {LOWER_LEFT.map((pos) => {
                  const code = `LL-${pos}`;
                  return (
                    <ToothUnit
                      key={code}
                      quadrant="LL"
                      position={pos}
                      isUpper={false}
                      state={toothMap[code]}
                      isSelected={selectedToothCode === code}
                      selectedSurface={selectedSurface}
                      onSelect={(surface) => onSelectTooth('LL', pos, surface)}
                    />
                  );
                })}
              </div>
            </div>
            <div className="grid grid-cols-2 text-[11px] font-bold text-teal-800 px-2">
              <div className="text-left">Right · {TOOTH_QUADRANT_LABELS.LR}</div>
              <div className="text-right">{TOOTH_QUADRANT_LABELS.LL} · Left</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
