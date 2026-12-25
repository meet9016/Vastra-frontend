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

export function groupColorsByName(colors = []) {
  const map = new Map();
  if (!Array.isArray(colors)) return [];
  for (const c of colors) {
    const name = String(c?.color_name || '').trim();
    const meters = Math.max(0, Number(c?.meters) || 0);
    if (!name || meters <= 0) continue;
    const key = name.toLowerCase();
    const prev = map.get(key);
    if (prev) {
      prev.meters = Math.round((prev.meters + meters) * 100) / 100;
    } else {
      map.set(key, {
        key,
        name,
        hex: String(c?.color_hex || '#64748b').trim(),
        meters: Math.round(meters * 100) / 100,
      });
    }
  }
  return Array.from(map.values());
}

export function getColorRowOptions(colors = []) {
  if (!Array.isArray(colors)) return [];
  const validParts = new Set(['top', 'bottom', 'dupatta']);
  const nameCounts = new Map();
  const rows = [];
  for (let idx = 0; idx < colors.length; idx++) {
    const c = colors[idx];
    const name = String(c?.color_name || '').trim();
    const meters = Math.max(0, Number(c?.meters) || 0);
    if (!name || meters <= 0) continue;
    const key = name.toLowerCase();
    const seq = (nameCounts.get(key) || 0) + 1;
    nameCounts.set(key, seq);
    const parts = Array.isArray(c?.parts)
      ? [...new Set(c.parts.map((p) => String(p || '').trim().toLowerCase()).filter((p) => validParts.has(p)))]
      : [];
    rows.push({
      idx,
      key,
      name,
      hex: String(c?.color_hex || '#64748b').trim(),
      meters: Math.round(meters * 100) / 100,
      parts,
      dupSeq: seq,
    });
  }
  return rows.map((r) => ({
    ...r,
    isDuplicate: (nameCounts.get(r.key) || 0) > 1,
    displayLabel:
      (nameCounts.get(r.key) || 0) > 1
        ? `${r.name} #${r.dupSeq} (${formatNum(r.meters)} MTR)`
        : `${r.name} (${formatNum(r.meters)} MTR)`,
  }));
}

export function computeAvgPreview({
  totalMtr,
  avgTop,
  avgBottom,
  avgDupatta,
  customPcs,
  customTopPcs = '',
  customBottomPcs = '',
  customDupattaPcs = '',
  colors = [],
  topColor = '',
  bottomColor = '',
  dupattaColor = '',
}) {
  const r2 = (n) => Math.round(n * 100) / 100;
  const mtr = Math.max(0, Number(totalMtr) || 0);
  const top = Math.max(0, Number(avgTop) || 0);
  const bottom = Math.max(0, Number(avgBottom) || 0);
  const dupatta = Math.max(0, Number(avgDupatta) || 0);
  const combined = r2(top + bottom + dupatta);

  const validRows = getColorRowOptions(colors);
  const hasRowParts = validRows.some((r) => r.parts.length > 0);

  let estFullPcs = 0;
  let estTopPcs = 0;
  let estBottomPcs = 0;
  let estDupattaPcs = 0;
  let topMtr = mtr;
  let bottomMtr = mtr;
  let dupattaMtr = mtr;
  let assignedMtr = 0;
  let unassignedMtr = mtr;
  let hasColorMapping = false;
  const sharedInfo = { top: null, bottom: null, dupatta: null };
  const missingUnassignedParts = [];
  const partRowIndex = { top: '', bottom: '', dupatta: '' };

  if (hasRowParts) {
    hasColorMapping = true;
    const partToRow = { top: null, bottom: null, dupatta: null };
    for (const r of validRows) {
      for (const p of r.parts) {
        partToRow[p] = r;
        partRowIndex[p] = String(r.idx);
      }
    }

    const assignedRowIds = new Set(
      Object.values(partToRow)
        .filter(Boolean)
        .map((r) => r.idx)
    );
    for (const r of validRows) {
      if (assignedRowIds.has(r.idx)) assignedMtr += r.meters;
    }
    assignedMtr = r2(assignedMtr);
    unassignedMtr = r2(Math.max(0, mtr - assignedMtr));

    const partDefs = [
      { key: 'top', label: 'TOP', avg: top, row: partToRow.top },
      { key: 'bottom', label: 'Bottom', avg: bottom, row: partToRow.bottom },
      { key: 'dupatta', label: 'Dupatta', avg: dupatta, row: partToRow.dupatta },
    ];

    const groups = new Map();
    for (const p of partDefs) {
      const poolMtr = p.row ? p.row.meters : unassignedMtr;
      if (p.key === 'top') topMtr = poolMtr;
      else if (p.key === 'bottom') bottomMtr = poolMtr;
      else dupattaMtr = poolMtr;

      if (p.avg > 0) {
        const gKey = p.row ? `row:${p.row.idx}` : '__ALL__';
        const g = groups.get(gKey) || { mtr: poolMtr, sumAvg: 0, members: [] };
        g.sumAvg = r2(g.sumAvg + p.avg);
        g.members.push(p);
        groups.set(gKey, g);
        if (!p.row && unassignedMtr <= 0) {
          missingUnassignedParts.push(p.label);
        }
      }
    }

    if (groups.size > 0) {
      let minSets = Infinity;
      for (const g of groups.values()) {
        const sets = g.sumAvg > 0 ? Math.floor(g.mtr / g.sumAvg) : 0;
        for (const m of g.members) {
          if (m.key === 'top') estTopPcs = sets;
          else if (m.key === 'bottom') estBottomPcs = sets;
          else estDupattaPcs = sets;
        }
        if (sets < minSets) minSets = sets;
        if (g.members.length > 1) {
          for (const m of g.members) {
            const others = g.members.filter((x) => x.key !== m.key).map((x) => x.label);
            sharedInfo[m.key] = {
              with: others,
              combinedAvg: g.sumAvg,
              sets,
              poolMtr: g.mtr,
            };
          }
        }
      }
      estFullPcs = Number.isFinite(minSets) ? minSets : 0;
    }
  } else {
    // Legacy fallback: match by color name
    const groupedColors = groupColorsByName(colors);
    const colorMap = new Map(groupedColors.map((c) => [c.key, c]));

    const parts = [
      { key: 'top', label: 'TOP', avg: top, rawColor: String(topColor || '').trim() },
      { key: 'bottom', label: 'Bottom', avg: bottom, rawColor: String(bottomColor || '').trim() },
      { key: 'dupatta', label: 'Dupatta', avg: dupatta, rawColor: String(dupattaColor || '').trim() },
    ].map((p) => {
      const cKey = p.rawColor.toLowerCase();
      const matched = cKey && colorMap.has(cKey) ? colorMap.get(cKey) : null;
      if (matched) {
        const firstRow = validRows.find((r) => r.key === cKey);
        if (firstRow) partRowIndex[p.key] = String(firstRow.idx);
      }
      return { ...p, colorKey: matched ? cKey : '', colorObj: matched };
    });

    const assignedColorKeys = new Set(parts.filter((p) => p.colorKey).map((p) => p.colorKey));
    hasColorMapping = assignedColorKeys.size > 0;

    if (!hasColorMapping) {
      estFullPcs = combined > 0 ? Math.floor(mtr / combined) : 0;
      estTopPcs = top > 0 ? Math.floor(mtr / top) : 0;
      estBottomPcs = bottom > 0 ? Math.floor(mtr / bottom) : 0;
      estDupattaPcs = dupatta > 0 ? Math.floor(mtr / dupatta) : 0;
    } else {
      for (const cKey of assignedColorKeys) {
        assignedMtr += colorMap.get(cKey).meters;
      }
      assignedMtr = r2(assignedMtr);
      unassignedMtr = r2(Math.max(0, mtr - assignedMtr));

      const groups = new Map();
      for (const p of parts) {
        const poolMtr = p.colorKey ? p.colorObj.meters : unassignedMtr;
        if (p.key === 'top') topMtr = poolMtr;
        else if (p.key === 'bottom') bottomMtr = poolMtr;
        else dupattaMtr = poolMtr;

        if (p.avg > 0) {
          const gKey = p.colorKey || '__ALL__';
          const g = groups.get(gKey) || { mtr: poolMtr, sumAvg: 0, members: [] };
          g.sumAvg = r2(g.sumAvg + p.avg);
          g.members.push(p);
          groups.set(gKey, g);
          if (!p.colorKey && unassignedMtr <= 0) {
            missingUnassignedParts.push(p.label);
          }
        }
      }

      if (groups.size > 0) {
        let minSets = Infinity;
        for (const g of groups.values()) {
          const sets = g.sumAvg > 0 ? Math.floor(g.mtr / g.sumAvg) : 0;
          for (const m of g.members) {
            if (m.key === 'top') estTopPcs = sets;
            else if (m.key === 'bottom') estBottomPcs = sets;
            else estDupattaPcs = sets;
          }
          if (sets < minSets) minSets = sets;
          if (g.members.length > 1) {
            for (const m of g.members) {
              const others = g.members.filter((x) => x.key !== m.key).map((x) => x.label);
              sharedInfo[m.key] = {
                with: others,
                combinedAvg: g.sumAvg,
                sets,
                poolMtr: g.mtr,
              };
            }
          }
        }
        estFullPcs = Number.isFinite(minSets) ? minSets : 0;
      }
    }
  }

  const autoFullPcs = estFullPcs;
  const autoTopPcs = estTopPcs;
  const autoBottomPcs = estBottomPcs;
  const autoDupattaPcs = estDupattaPcs;

  const parseOpt = (v) =>
    v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v)) && Number(v) >= 0
      ? Math.round(Number(v))
      : null;
  const cTop = parseOpt(customTopPcs);
  const cBottom = parseOpt(customBottomPcs);
  const cDupatta = parseOpt(customDupattaPcs);
  const hasCustomPartPcs = cTop !== null || cBottom !== null || cDupatta !== null;

  if (cTop !== null) estTopPcs = cTop;
  if (cBottom !== null) estBottomPcs = cBottom;
  if (cDupatta !== null) estDupattaPcs = cDupatta;

  if (hasCustomPartPcs) {
    const activePcs = [];
    if (top > 0 || cTop !== null) activePcs.push(estTopPcs);
    if (bottom > 0 || cBottom !== null) activePcs.push(estBottomPcs);
    if (dupatta > 0 || cDupatta !== null) activePcs.push(estDupattaPcs);
    if (activePcs.length > 0) estFullPcs = Math.min(...activePcs);
  }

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
    autoFullPcs,
    autoTopPcs,
    autoBottomPcs,
    autoDupattaPcs,
    hasCustomPartPcs,
    topMtr,
    bottomMtr,
    dupattaMtr,
    assignedMtr,
    unassignedMtr,
    hasColorMapping,
    sharedInfo,
    missingUnassignedParts,
    partRowIndex,
    effectivePcs,
  };
}
