'use client';

import { Ruler } from 'lucide-react';
import { SIZE_KEYS, label } from '../utils';

export function SizePills({ pcs, compact = false }) {
  if (!pcs) return null;
  const hasAny = SIZE_KEYS.some((k) => Number(pcs[k] || 0) > 0);
  if (!hasAny) return null;

  return (
    <div className={`flex flex-wrap ${compact ? 'gap-1' : 'gap-1.5'}`}>
      {SIZE_KEYS.map((k) => {
        const val = Number(pcs[k] || 0);
        return (
          <span
            key={k}
            className={`inline-flex items-center gap-1 rounded-lg border font-semibold ${val > 0
              ? 'bg-violet-50 border-violet-200 text-violet-900'
              : 'bg-slate-50 border-slate-200 text-slate-400'
              } ${compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px]'}`}
          >
            <span className="opacity-70">{k}:</span>
            <span className="font-extrabold">{val}</span>
          </span>
        );
      })}
    </div>
  );
}

export function SimpleSizeBreakdownEditor({
  value,
  onChange,
  totalPcs = 0,
  bilingual = true,
}) {
  const maxTotal = Math.max(0, Math.round(Number(totalPcs) || 0));
  const rawPcs = value?.pcs || {};
  const numericPcs = {};
  let allocated = 0;

  for (const k of SIZE_KEYS) {
    const n = Math.max(0, Math.floor(Number(rawPcs[k]) || 0));
    numericPcs[k] = n;
    allocated += n;
  }

  const remaining = maxTotal - allocated;
  const isOver = allocated > maxTotal;

  function handleSizeChange(key, rawVal) {
    let nextVal = '';
    if (rawVal !== '') {
      const parsed = Math.max(0, Math.floor(Number(rawVal) || 0));
      const otherSum = SIZE_KEYS.reduce((s, k) => (k === key ? s : s + numericPcs[k]), 0);
      const maxForKey = Math.max(0, maxTotal - otherSum);
      nextVal = String(Math.min(parsed, maxForKey));
    }
    onChange({
      ...(value || {}),
      mode: 'avg',
      pcs: {
        ...rawPcs,
        [key]: nextVal,
      },
    });
  }

  return (
    <div className="bg-violet-50/50 border border-violet-200/70 rounded-2xl p-3.5 sm:p-4 space-y-3">
      <div className="flex items-center gap-2">
        <span className="w-6 h-6 rounded-full bg-violet-600 text-white text-xs font-extrabold flex items-center justify-center shrink-0">4</span>
        <Ruler className="w-4 h-4 text-violet-700 shrink-0" />
        <div>
          <h3 className="text-xs sm:text-sm font-bold text-slate-900">
            {label('Size Breakdown (S, M, L, XL, XXL)', 'સાઈઝ પ્રમાણે પીસ', bilingual)}
          </h3>
          <p className="text-[11px] text-slate-500">
            {label('Optional: enter PCS per size. Max total:', 'દરેક સાઈઝના પીસ લખો. વધુમાં વધુ:', bilingual)}{' '}
            <strong className="text-slate-700">{maxTotal} PCS</strong>.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
        {SIZE_KEYS.map((k) => {
          const otherSum = allocated - numericPcs[k];
          const maxForKey = Math.max(0, maxTotal - otherSum);
          return (
            <div key={k} className="bg-white border border-violet-100 rounded-xl p-2 text-center space-y-1">
              <p className="text-[11px] font-extrabold text-violet-700">{k}</p>
              <input
                type="number"
                min="0"
                max={maxForKey}
                step="1"
                value={rawPcs[k] ?? ''}
                onChange={(e) => handleSizeChange(k, e.target.value)}
                placeholder="0"
                className="w-full text-center text-sm font-extrabold text-slate-900 bg-slate-50 border border-slate-200 rounded-lg py-1.5 outline-none focus:border-violet-500"
                aria-label={`${k} PCS`}
              />
              <p className="text-[10px] font-semibold text-slate-400">PCS</p>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
        <span className="text-slate-600">
          Total Entered:{' '}
          <strong className={isOver ? 'text-rose-700' : 'text-violet-800'}>
            {allocated} / {maxTotal} PCS
          </strong>
        </span>
        {maxTotal === 0 && allocated === 0 ? (
          <span className="text-slate-500 font-medium">Enter meters or target qty first</span>
        ) : isOver ? (
          <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 font-bold text-[11px]">
            {allocated - maxTotal} PCS over limit
          </span>
        ) : remaining === 0 ? (
          <span className="text-emerald-700 font-semibold">Exact match ({maxTotal} PCS)</span>
        ) : (
          <span className="text-emerald-700 font-semibold">{remaining} PCS left</span>
        )}
      </div>
    </div>
  );
}

export function SizeBreakdownEditor({
  value,
  onChange,
  totalPcs = 0,
  bilingual = true,
  headerAction = null,
}) {
  const maxTotal = Math.max(0, Math.round(Number(totalPcs) || 0));
  const rawPcs = value?.pcs || {};
  const numericPcs = {};
  let allocated = 0;

  for (const k of SIZE_KEYS) {
    const n = Math.max(0, Math.floor(Number(rawPcs[k]) || 0));
    numericPcs[k] = n;
    allocated += n;
  }

  const remaining = maxTotal - allocated;
  const isOver = maxTotal > 0 && allocated > maxTotal;

  function handleSizeChange(key, rawVal) {
    let nextVal = '';
    if (rawVal !== '') {
      const parsed = Math.max(0, Math.floor(Number(rawVal) || 0));
      if (maxTotal > 0) {
        const otherSum = SIZE_KEYS.reduce((s, k) => (k === key ? s : s + numericPcs[k]), 0);
        const maxForKey = Math.max(0, maxTotal - otherSum);
        nextVal = String(Math.min(parsed, maxForKey));
      } else {
        nextVal = String(parsed);
      }
    }
    onChange({
      ...(value || {}),
      mode: 'avg',
      pcs: {
        ...rawPcs,
        [key]: nextVal,
      },
    });
  }

  return (
    <div className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-6 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-violet-50 text-violet-700 flex items-center justify-center shrink-0 mt-0.5">
            <Ruler className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900">
              {label('Size Breakdown (S, M, L, XL, XXL)', 'સાઈઝ પ્રમાણે પીસ', bilingual)}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {maxTotal > 0 ? (
                <>
                  {label('Enter PCS directly for each size. Max total:', 'દરેક સાઈઝના પીસ સીધા લખો. વધુમાં વધુ:', bilingual)}{' '}
                  <strong className="text-slate-700">{maxTotal} PCS</strong>.
                </>
              ) : (
                label('Enter PCS directly for each size.', 'દરેક સાઈઝના પીસ સીધા લખો.', bilingual)
              )}
            </p>
          </div>
        </div>
        {headerAction && <div className="shrink-0">{headerAction}</div>}
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 sm:gap-2.5">
        {SIZE_KEYS.map((k) => {
          const otherSum = allocated - numericPcs[k];
          const maxForKey = maxTotal > 0 ? Math.max(0, maxTotal - otherSum) : undefined;
          return (
            <div key={k} className="bg-violet-50/40 border border-violet-100 rounded-xl p-2.5 text-center space-y-1.5">
              <p className="text-xs font-extrabold text-violet-700">{k}</p>
              <input
                type="number"
                min="0"
                max={maxForKey}
                step="1"
                value={rawPcs[k] ?? ''}
                onChange={(e) => handleSizeChange(k, e.target.value)}
                placeholder="0"
                className="w-full text-center text-sm font-extrabold text-slate-900 bg-white border border-slate-200 rounded-lg py-1.5 outline-none focus:border-violet-500 tabular-nums"
                aria-label={`${k} PCS`}
              />
              <p className="text-[10px] font-semibold text-slate-400">PCS</p>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
        <span className="text-slate-600">
          {label('Total Entered', 'કુલ પીસ', bilingual)}:{' '}
          <strong className={isOver ? 'text-rose-700' : 'text-violet-800'}>
            {maxTotal > 0 ? `${allocated} / ${maxTotal} PCS` : `${allocated} PCS`}
          </strong>
        </span>
        {maxTotal > 0 && (
          isOver ? (
            <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 font-bold text-[11px]">
              {allocated - maxTotal} PCS over limit
            </span>
          ) : remaining === 0 ? (
            <span className="text-emerald-700 font-semibold">Exact match ({maxTotal} PCS)</span>
          ) : (
            <span className="text-emerald-700 font-semibold">{remaining} PCS left</span>
          )
        )}
      </div>
    </div>
  );
}
