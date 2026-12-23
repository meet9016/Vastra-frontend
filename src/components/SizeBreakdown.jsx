'use client';

import { Ruler } from 'lucide-react';
import { SIZE_KEYS, computeSizeBreakdown, formatNum, label } from '../utils';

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

      <div className="grid grid-cols-5 gap-2">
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
  totalMtr = 0,
  totalPcs = 0,
  combinedAvg = 0,
  bilingual = true,
}) {
  const mode = value?.mode === 'avg' ? 'avg' : 'ratio';
  const result = computeSizeBreakdown(value, { totalMtr, totalPcs, combinedAvg });

  function setMode(nextMode) {
    onChange({
      ...value,
      mode: nextMode,
    });
  }

  function applyRatioPreset(ratios) {
    onChange({
      ...value,
      mode: 'ratio',
      ratios,
    });
  }

  function autoFillAvgsFromBase() {
    const b = combinedAvg > 0 ? combinedAvg : 3.75;
    const r2 = (n) => Math.round(n * 100) / 100;
    onChange({
      ...value,
      mode: 'avg',
      avgs: {
        S: r2(Math.max(0.1, b - 0.2)),
        M: r2(Math.max(0.1, b - 0.1)),
        L: r2(b),
        XL: r2(b + 0.15),
        XXL: r2(b + 0.3),
      },
    });
  }

  function updateField(group, key, rawVal) {
    onChange({
      ...value,
      [group]: {
        ...(value?.[group] || {}),
        [key]: rawVal,
      },
    });
  }

  return (
    <div className="bg-violet-50/50 border border-violet-200/70 rounded-2xl p-3.5 sm:p-4 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Ruler className="w-4 h-4 text-violet-700 shrink-0" />
          <div>
            <h3 className="text-xs sm:text-sm font-bold text-slate-900">
              {label('Size Breakdown (S, M, L, XL, XXL)', 'સાઈઝ પ્રમાણે પીસ', bilingual)}
            </h3>
            <p className="text-[11px] text-slate-500">
              {mode === 'ratio'
                ? 'Set ratio per size to split your total PCS cleanly across S–XXL.'
                : 'Enter MTR average per size to see max PCS per size & allocate exact pieces.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1 bg-white border border-violet-200 rounded-xl p-0.5 shrink-0 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setMode('ratio')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${mode === 'ratio' ? 'bg-violet-600 text-white' : 'text-slate-600 hover:bg-slate-50'
              }`}
          >
            By Ratio
          </button>
          <button
            type="button"
            onClick={() => setMode('avg')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${mode === 'avg' ? 'bg-violet-600 text-white' : 'text-slate-600 hover:bg-slate-50'
              }`}
          >
            By Size Avg
          </button>
        </div>
      </div>

      {mode === 'ratio' ? (
        <>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1">Presets:</span>
            <button
              type="button"
              onClick={() => applyRatioPreset({ S: 1, M: 1, L: 1, XL: 1, XXL: 1 })}
              className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold text-slate-700 hover:border-violet-400 cursor-pointer"
            >
              Equal (1:1:1:1:1)
            </button>
            <button
              type="button"
              onClick={() => applyRatioPreset({ S: 1, M: 2, L: 2, XL: 1, XXL: 1 })}
              className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold text-slate-700 hover:border-violet-400 cursor-pointer"
            >
              M/L Heavy (1:2:2:1:1)
            </button>
            <button
              type="button"
              onClick={() => applyRatioPreset({ S: 0, M: 1, L: 2, XL: 2, XXL: 1 })}
              className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold text-slate-700 hover:border-violet-400 cursor-pointer"
            >
              M–XXL (0:1:2:2:1)
            </button>
          </div>

          <div className="grid grid-cols-5 gap-2">
            {SIZE_KEYS.map((k) => (
              <div key={k} className="bg-white border border-violet-100 rounded-xl p-2 text-center space-y-1">
                <p className="text-[11px] font-extrabold text-violet-700">{k}</p>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={value?.ratios?.[k] ?? 0}
                  onChange={(e) => updateField('ratios', k, e.target.value)}
                  className="w-full text-center text-xs font-bold bg-slate-50 border border-slate-200 rounded-lg py-1 outline-none focus:border-violet-500"
                  aria-label={`${k} ratio`}
                />
                <div className="pt-1 border-t border-slate-100">
                  <p className="text-sm sm:text-base font-extrabold text-slate-900 leading-none">{result.pcs[k]}</p>
                  <p className="text-[10px] font-semibold text-slate-400 mt-0.5">PCS</p>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
            <span className="text-slate-600">
              {result.sets} full set(s) × ratio <strong>{result.ratio_sum}</strong> ={' '}
              <strong className="text-violet-800">{result.allocated_pcs} PCS</strong>
            </span>
            {result.remainder_pcs > 0 ? (
              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[11px]">
                +{result.remainder_pcs} extra PCS
              </span>
            ) : (
              <span className="text-emerald-700 font-semibold">Exact match ({result.total_pcs} PCS)</span>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-slate-600">
              Shows max PCS if all <strong>{formatNum(totalMtr)} MTR</strong> are cut in a single size, plus custom planned split:
            </p>
            <button
              type="button"
              onClick={autoFillAvgsFromBase}
              className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold text-violet-700 hover:border-violet-400 cursor-pointer"
            >
              Auto-fill from Avg
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {SIZE_KEYS.map((k) => (
              <div key={k} className="bg-white border border-violet-100 rounded-xl p-2.5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-violet-700">{k}</span>
                  <span className="text-[10px] font-bold text-slate-400">Max {result.max_pcs[k]}</span>
                </div>
                <div>
                  <label className="block text-[9px] font-semibold uppercase text-slate-400">Avg MTR</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={value?.avgs?.[k] ?? ''}
                    onChange={(e) => updateField('avgs', k, e.target.value)}
                    placeholder="3.75"
                    className="w-full px-2 py-1 text-xs font-bold bg-slate-50 border border-slate-200 rounded-lg outline-none focus:border-violet-500"
                  />
                </div>
                <div>
                  <label className="block text-[9px] font-semibold uppercase text-slate-400">Plan PCS</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={value?.pcs?.[k] ?? ''}
                    onChange={(e) => updateField('pcs', k, e.target.value)}
                    placeholder="0"
                    className="w-full px-2 py-1 text-xs font-extrabold text-violet-800 bg-violet-50/50 border border-violet-200 rounded-lg outline-none focus:border-violet-500"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
            <span className="text-slate-600">
              Planned: <strong className="text-violet-800">{result.allocated_pcs} PCS</strong> · Used:{' '}
              <strong>{formatNum(result.used_mtr)} MTR</strong>
            </span>
            <span
              className={`font-bold ${result.remaining_mtr < 0 ? 'text-rose-700' : 'text-emerald-700'
                }`}
            >
              {result.remaining_mtr < 0
                ? `${formatNum(Math.abs(result.remaining_mtr))} MTR short`
                : `${formatNum(result.remaining_mtr)} MTR left`}
            </span>
          </div>
        </>
      )}
    </div>
  );
}
