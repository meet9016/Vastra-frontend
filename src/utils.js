export function formatINR(value, maximumFractionDigits = 0) {
  const num = Number(value) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits,
    minimumFractionDigits: 0,
  }).format(num);
}

export function formatNum(value, maxDecimals = 2) {
  const num = Number(value) || 0;
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: maxDecimals,
    minimumFractionDigits: 0,
  }).format(num);
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const [y, m, d] = String(dateStr).slice(0, 10).split('-');
  if (!y || !m || !d) return dateStr;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${Number(d)} ${months[Number(m) - 1] || m} ${y}`;
}

export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export function label(en, gu, bilingual) {
  return bilingual && gu ? `${en} (${gu})` : en;
}

export const COLOR_PRESETS = [
  { name: 'Maroon', hex: '#7f1d1d' },
  { name: 'Rani Pink', hex: '#be185d' },
  { name: 'Red', hex: '#dc2626' },
  { name: 'Mustard', hex: '#b45309' },
  { name: 'Rama Green', hex: '#0f766e' },
  { name: 'Peacock Blue', hex: '#0369a1' },
  { name: 'Navy', hex: '#1e3a8a' },
  { name: 'Wine', hex: '#581c87' },
  { name: 'Black', hex: '#111827' },
  { name: 'Ivory', hex: '#e7e5e4' },
  { name: 'Mint', hex: '#10b981' },
  { name: 'Lavender', hex: '#8b5cf6' },
];

export const WORK_TYPE_PRESETS = [
  'Embroidery',
  'Stitching',
  'Handwork',
  'Diamond / Stone',
  'Dyeing / Wash',
  'Cutting',
  'Finishing & Packing',
  'Ironing / Press',
];

export const SIZE_KEYS = ['S', 'M', 'L', 'XL', 'XXL'];

export function createDefaultSizeBreakdown(baseAvg = 3.75) {
  const b = Math.max(0, Number(baseAvg) || 0);
  const r2 = (n) => Math.round(n * 100) / 100;
  return {
    mode: 'ratio',
    ratios: { S: 1, M: 2, L: 2, XL: 1, XXL: 1 },
    avgs: {
      S: b > 0 ? r2(Math.max(0.1, b - 0.2)) : 3.55,
      M: b > 0 ? r2(Math.max(0.1, b - 0.1)) : 3.65,
      L: b > 0 ? r2(b) : 3.75,
      XL: b > 0 ? r2(b + 0.15) : 3.9,
      XXL: b > 0 ? r2(b + 0.3) : 4.05,
    },
    pcs: { S: 0, M: 0, L: 0, XL: 0, XXL: 0 },
  };
}

export function computeSizeBreakdown(draft, { totalMtr = 0, totalPcs = 0, combinedAvg = 0 } = {}) {
  const safe = draft || createDefaultSizeBreakdown(combinedAvg);
  const mode = safe.mode === 'avg' ? 'avg' : 'ratio';
  const r2 = (n) => Math.round(n * 100) / 100;
  const ratios = {};
  const avgs = {};
  const customPcs = {};

  for (const k of SIZE_KEYS) {
    ratios[k] = Math.max(0, Math.round(Number(safe.ratios?.[k]) || 0));
    avgs[k] = Math.max(0, Number(safe.avgs?.[k]) || 0);
    customPcs[k] = Math.max(0, Math.round(Number(safe.pcs?.[k]) || 0));
  }

  if (mode === 'ratio') {
    const ratioSum = SIZE_KEYS.reduce((s, k) => s + ratios[k], 0);
    const sets = ratioSum > 0 && totalPcs > 0 ? Math.floor(totalPcs / ratioSum) : 0;
    const pcs = {};
    let allocated = 0;
    for (const k of SIZE_KEYS) {
      pcs[k] = sets * ratios[k];
      allocated += pcs[k];
    }
    return {
      mode: 'ratio',
      ratios,
      avgs,
      pcs,
      ratio_sum: ratioSum,
      sets,
      allocated_pcs: allocated,
      remainder_pcs: Math.max(0, Math.round(totalPcs) - allocated),
      total_pcs: Math.round(totalPcs),
    };
  }

  // mode === 'avg'
  const max_pcs = {};
  let usedMtr = 0;
  let allocated = 0;
  for (const k of SIZE_KEYS) {
    max_pcs[k] = avgs[k] > 0 && totalMtr > 0 ? Math.floor(totalMtr / avgs[k]) : 0;
    usedMtr += customPcs[k] * avgs[k];
    allocated += customPcs[k];
  }
  usedMtr = r2(usedMtr);
  return {
    mode: 'avg',
    ratios,
    avgs,
    pcs: customPcs,
    max_pcs,
    allocated_pcs: allocated,
    used_mtr: usedMtr,
    remaining_mtr: r2(totalMtr - usedMtr),
    total_pcs: allocated > 0 ? allocated : Math.round(totalPcs),
  };
}

export function computeAvgPreview({ totalMtr, avgTop, avgBottom, avgDupatta, customPcs }) {
  const mtr = Math.max(0, Number(totalMtr) || 0);
  const top = Math.max(0, Number(avgTop) || 0);
  const bottom = Math.max(0, Number(avgBottom) || 0);
  const dupatta = Math.max(0, Number(avgDupatta) || 0);
  const combined = Math.round((top + bottom + dupatta) * 100) / 100;
  const estFullPcs = combined > 0 ? Math.floor(mtr / combined) : 0;
  const estTopPcs = top > 0 ? Math.floor(mtr / top) : 0;
  const estBottomPcs = bottom > 0 ? Math.floor(mtr / bottom) : 0;
  const estDupattaPcs = dupatta > 0 ? Math.floor(mtr / dupatta) : 0;
  const effectivePcs =
    customPcs !== '' && customPcs !== null && customPcs !== undefined && Number(customPcs) > 0
      ? Math.round(Number(customPcs))
      : estFullPcs;
  return {
    combined,
    estFullPcs,
    estTopPcs,
    estBottomPcs,
    estDupattaPcs,
    effectivePcs,
  };
}
