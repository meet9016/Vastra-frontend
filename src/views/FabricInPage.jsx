'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Download,
  Edit3,
  PackagePlus,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
  Calculator,
  Layers,
} from 'lucide-react';
import { api, API_BASE_URL } from '../api';
import { Badge, ConfirmDeleteModal, EmptyState, Modal } from '../components/UI';
import { SizePills } from '../components/SizeBreakdown';
import {
  COLOR_PRESETS,
  SIZE_KEYS,
  computeAvgPreview,
  computeSizeBreakdown,
  createDefaultSizeBreakdown,
  formatDate,
  formatINR,
  formatNum,
  getColorRowOptions,
  label,
  todayISO,
} from '../utils';

const PART_TO_FIELD = {
  top: 'top_color',
  bottom: 'bottom_color',
  dupatta: 'dupatta_color',
};

function syncPartColorNames(colors) {
  const fields = { top_color: '', bottom_color: '', dupatta_color: '' };
  for (const c of colors) {
    const name = String(c?.color_name || '').trim();
    const parts = Array.isArray(c?.parts) ? c.parts : [];
    for (const p of parts) {
      if (PART_TO_FIELD[p]) fields[PART_TO_FIELD[p]] = name;
    }
  }
  return fields;
}

function emptyForm() {
  return {
    id: null,
    entry_date: todayISO(),
    bill_no: '',
    party_id: '',
    party_name: '',
    design_no: '',
    fabric_rate: '',
    avg_top: '',
    avg_bottom: '',
    avg_dupatta: '',
    top_color: '',
    bottom_color: '',
    dupatta_color: '',
    custom_top_pcs: '',
    custom_bottom_pcs: '',
    custom_dupatta_pcs: '',
    custom_pcs: '',
    has_inner: false,
    inner_avg: '',
    inner_rate: '',
    inner_rate_unit: 'PER_MTR',
    colors: [{ color_name: '', color_hex: '#be185d', meters: '', parts: [] }],
    size_breakdown: {
      ...createDefaultSizeBreakdown(3.75),
      mode: 'avg',
      pcs: { S: '', M: '', L: '', XL: '', XXL: '' },
    },
    notes: '',
  };
}

const FORM_STEPS = [
  { num: 1, title: 'Party', titleGu: 'પાર્ટી' },
  { num: 2, title: 'Colors', titleGu: 'કલર' },
  { num: 3, title: 'Avg', titleGu: 'સરેરાશ' },
];

export default function FabricInPage({
  entries,
  parties,
  designs,
  bilingual,
  showModal,
  setShowModal,
  onRefresh,
  onToast,
  onPrintSlip,
  onOpenDesign,
}) {
  const [search, setSearch] = useState('');
  const [partyFilter, setPartyFilter] = useState('');
  const [designFilter, setDesignFilter] = useState('');
  const [apiEntries, setApiEntries] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [formStep, setFormStep] = useState(1);
  const [addingParty, setAddingParty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pcsDraft, setPcsDraft] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const lastStepAdvanceRef = useRef(0);

  const hasFilters = Boolean(search.trim() || partyFilter || designFilter);

  useEffect(() => {
    if (!hasFilters) {
      setApiEntries(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      api
        .getFabricEntries({
          party_id: partyFilter || undefined,
          design_id: designFilter || undefined,
        })
        .then((rows) => {
          if (!cancelled) setApiEntries(rows);
        })
        .catch((err) => {
          if (!cancelled) onToast(err.message || 'Failed to filter Fabric In entries', 'error');
        });
    }, search.trim() ? 250 : 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [hasFilters, search, partyFilter, designFilter, entries, onToast]);

  const filtered = useMemo(() => {
    const source = hasFilters && apiEntries !== null ? apiEntries : entries;
    const q = search.trim().toLowerCase();
    if (!q) return source;
    return source.filter((e) => {
      return (
        String(e.party_name || '').toLowerCase().includes(q) ||
        String(e.design_no || '').toLowerCase().includes(q) ||
        String(e.bill_no || '').toLowerCase().includes(q) ||
        String(e.notes || '').toLowerCase().includes(q) ||
        (e.colors || []).some((c) => c.color_name.toLowerCase().includes(q))
      );
    });
  }, [hasFilters, apiEntries, entries, search]);

  const totals = useMemo(() => {
    return filtered.reduce(
      (acc, e) => ({
        mtr: acc.mtr + Number(e.total_mtr || 0),
        fabric: acc.fabric + Number(e.fabric_amount || 0),
        inner: acc.inner + Number(e.inner_amount || 0),
        pcs: acc.pcs + Number(e.custom_pcs || e.est_full_pcs || 0),
      }),
      { mtr: 0, fabric: 0, inner: 0, pcs: 0 }
    );
  }, [filtered]);

  function openCreate() {
    setForm(emptyForm());
    setPcsDraft(null);
    setFormStep(1);
    setAddingParty(parties.length === 0);
    setShowModal(true);
  }

  async function openEdit(entry) {
    let target = entry;
    try {
      const fresh = await api.getFabricEntry(entry.id);
      if (fresh?.id) target = fresh;
    } catch (err) {
      onToast(err.message || 'Could not refresh entry details', 'error');
    }
    setAddingParty(false);
    setPcsDraft(null);
    setFormStep(1);
    setForm({
      id: target.id,
      entry_date: target.entry_date || todayISO(),
      bill_no: target.bill_no || '',
      party_id: String(target.party_id || ''),
      party_name: '',
      design_no: target.design_no || '',
      fabric_rate: target.fabric_rate ? String(target.fabric_rate) : '',
      avg_top: target.avg_top ? String(target.avg_top) : '',
      avg_bottom: target.avg_bottom ? String(target.avg_bottom) : '',
      avg_dupatta: target.avg_dupatta ? String(target.avg_dupatta) : '',
      top_color: target.top_color || '',
      bottom_color: target.bottom_color || '',
      dupatta_color: target.dupatta_color || '',
      custom_top_pcs: target.custom_top_pcs !== null && target.custom_top_pcs !== undefined ? String(target.custom_top_pcs) : '',
      custom_bottom_pcs: target.custom_bottom_pcs !== null && target.custom_bottom_pcs !== undefined ? String(target.custom_bottom_pcs) : '',
      custom_dupatta_pcs: target.custom_dupatta_pcs !== null && target.custom_dupatta_pcs !== undefined ? String(target.custom_dupatta_pcs) : '',
      custom_pcs: target.custom_pcs ? String(target.custom_pcs) : '',
      has_inner: Boolean(target.has_inner),
      inner_avg: target.inner_avg ? String(target.inner_avg) : '',
      inner_rate: target.inner_rate ? String(target.inner_rate) : '',
      inner_rate_unit: target.inner_rate_unit || 'PER_MTR',
      colors:
        target.colors && target.colors.length > 0
          ? (() => {
              const hasSavedParts = target.colors.some((c) => Array.isArray(c.parts) && c.parts.length > 0);
              if (hasSavedParts) {
                return target.colors.map((c) => ({
                  color_name: c.color_name,
                  color_hex: c.color_hex || '#64748b',
                  meters: String(c.meters),
                  parts: Array.isArray(c.parts) ? [...c.parts] : [],
                }));
              }
              // Legacy entries without row-level parts: attach saved color names to first matching row
              const used = new Set();
              const targets = {
                top: String(target.top_color || '').trim().toLowerCase(),
                bottom: String(target.bottom_color || '').trim().toLowerCase(),
                dupatta: String(target.dupatta_color || '').trim().toLowerCase(),
              };
              return target.colors.map((c) => {
                const key = String(c.color_name || '').trim().toLowerCase();
                const assigned = [];
                for (const p of ['top', 'bottom', 'dupatta']) {
                  if (targets[p] && targets[p] === key && !used.has(p)) {
                    assigned.push(p);
                    used.add(p);
                  }
                }
                return {
                  color_name: c.color_name,
                  color_hex: c.color_hex || '#64748b',
                  meters: String(c.meters),
                  parts: assigned,
                };
              });
            })()
          : [{ color_name: '', color_hex: '#be185d', meters: '', parts: [] }],
      size_breakdown: (() => {
        const base = createDefaultSizeBreakdown(
          (Number(target.avg_top) || 0) + (Number(target.avg_bottom) || 0) + (Number(target.avg_dupatta) || 0)
        );
        const existing = target.size_breakdown;
        const existingPcs = existing?.pcs || {};
        return {
          ...base,
          ...(existing || {}),
          mode: 'avg',
          pcs: Object.fromEntries(
            SIZE_KEYS.map((k) => [k, Number(existingPcs[k] || 0) > 0 ? String(existingPcs[k]) : ''])
          ),
        };
      })(),
      notes: target.notes || '',
    });
    setShowModal(true);
  }

  function handleDesignBlur(dNo) {
    const match = designs.find((d) => d.design_no.toLowerCase() === String(dNo).trim().toLowerCase());
    if (match && !form.id) {
      setForm((prev) => ({
        ...prev,
        avg_top: match.avg_top ? String(match.avg_top) : prev.avg_top,
        avg_bottom: match.avg_bottom ? String(match.avg_bottom) : prev.avg_bottom,
        avg_dupatta: match.avg_dupatta ? String(match.avg_dupatta) : prev.avg_dupatta,
        fabric_rate: prev.fabric_rate || (match.fabric_rate ? String(match.fabric_rate) : ''),
        has_inner: prev.has_inner || Boolean(match.has_inner),
        inner_avg: prev.inner_avg || (match.inner_avg ? String(match.inner_avg) : ''),
        inner_rate: prev.inner_rate || (match.inner_rate ? String(match.inner_rate) : ''),
      }));
    }
  }

  function addColorRow() {
    const nextPreset = COLOR_PRESETS[form.colors.length % COLOR_PRESETS.length];
    setForm((prev) => ({
      ...prev,
      colors: [...prev.colors, { color_name: '', color_hex: nextPreset.hex, meters: '', parts: [] }],
    }));
  }

  function updateColorRow(idx, patch) {
    setForm((prev) => {
      const next = [...prev.colors];
      next[idx] = { ...next[idx], ...patch };
      return {
        ...prev,
        colors: next,
        ...syncPartColorNames(next),
      };
    });
  }

  function removeColorRow(idx) {
    setForm((prev) => {
      const nextColors =
        prev.colors.length > 1
          ? prev.colors.filter((_, i) => i !== idx)
          : [{ color_name: '', color_hex: '#be185d', meters: '', parts: [] }];
      return {
        ...prev,
        colors: nextColors,
        ...syncPartColorNames(nextColors),
      };
    });
  }

  function toggleColorPart(rowIdx, partKey) {
    const trimmed = String(form.colors[rowIdx]?.color_name || '').trim();
    if (!trimmed) {
      onToast('Enter a color name first.', 'error');
      return;
    }
    setForm((prev) => {
      const alreadyHas = Array.isArray(prev.colors[rowIdx]?.parts) && prev.colors[rowIdx].parts.includes(partKey);
      const nextColors = prev.colors.map((c, idx) => {
        const curParts = Array.isArray(c.parts) ? c.parts.filter((p) => p !== partKey) : [];
        if (idx === rowIdx && !alreadyHas) {
          return { ...c, parts: [...curParts, partKey] };
        }
        return { ...c, parts: curParts };
      });
      return {
        ...prev,
        colors: nextColors,
        ...syncPartColorNames(nextColors),
      };
    });
  }

  function assignPartToRowIndex(partKey, targetIdxStr) {
    setForm((prev) => {
      const targetIdx = targetIdxStr === '' ? -1 : Number(targetIdxStr);
      const nextColors = prev.colors.map((c, idx) => {
        const curParts = Array.isArray(c.parts) ? c.parts.filter((p) => p !== partKey) : [];
        if (idx === targetIdx) {
          return { ...c, parts: [...curParts, partKey] };
        }
        return { ...c, parts: curParts };
      });
      return {
        ...prev,
        colors: nextColors,
        ...syncPartColorNames(nextColors),
      };
    });
  }

  function resetAllColorParts() {
    setPcsDraft(null);
    setForm((prev) => ({
      ...prev,
      colors: prev.colors.map((c) => ({ ...c, parts: [] })),
      top_color: '',
      bottom_color: '',
      dupatta_color: '',
      custom_top_pcs: '',
      custom_bottom_pcs: '',
      custom_dupatta_pcs: '',
    }));
  }

  function handleCustomPartPcsChange(draftKey, field, title, rawValue, autoMax) {
    if (rawValue === '') {
      setPcsDraft({ field: draftKey, value: '' });
      setForm((p) => ({ ...p, [field]: '' }));
      return;
    }
    const parsed = Math.max(0, Math.floor(Number(rawValue) || 0));
    if (autoMax > 0 && parsed > autoMax) {
      onToast(`${title} cannot exceed ${autoMax} PCS from available meters.`, 'error');
      return;
    }
    setPcsDraft(null);
    setForm((p) => ({ ...p, [field]: String(parsed) }));
  }

  function handleCustomFullPcsChange(rawValue) {
    if (rawValue === '') {
      setPcsDraft({ field: 'full', value: '' });
      setForm((p) => ({ ...p, custom_pcs: '' }));
      return;
    }
    const parsed = Math.max(0, Math.floor(Number(rawValue) || 0));
    const maxPcs = avgPreview.estFullPcs;
    if (maxPcs > 0 && parsed > maxPcs) {
      onToast(`Custom PCS cannot exceed ${maxPcs} PCS from available meters.`, 'error');
      return;
    }
    setPcsDraft(null);
    setForm((p) => ({ ...p, custom_pcs: String(parsed) }));
  }

  function applySamePcsToAll() {
    const target = avgPreview.autoFullPcs;
    if (!target || target <= 0) return;
    setPcsDraft(null);
    setForm((p) => ({
      ...p,
      custom_top_pcs: Number(p.avg_top) > 0 ? String(target) : p.custom_top_pcs,
      custom_bottom_pcs: Number(p.avg_bottom) > 0 ? String(target) : p.custom_bottom_pcs,
      custom_dupatta_pcs: Number(p.avg_dupatta) > 0 ? String(target) : p.custom_dupatta_pcs,
    }));
  }

  function resetCustomPartPcs() {
    setPcsDraft(null);
    setForm((p) => ({
      ...p,
      custom_top_pcs: '',
      custom_bottom_pcs: '',
      custom_dupatta_pcs: '',
    }));
  }

  const totalMtr = form.colors.reduce((sum, c) => sum + Math.max(0, Number(c.meters) || 0), 0);
  const colorRowOptions = useMemo(() => getColorRowOptions(form.colors), [form.colors]);
  const avgPreview = computeAvgPreview({
    totalMtr,
    avgTop: form.avg_top,
    avgBottom: form.avg_bottom,
    avgDupatta: form.avg_dupatta,
    customPcs: form.custom_pcs,
    customTopPcs: form.custom_top_pcs,
    customBottomPcs: form.custom_bottom_pcs,
    customDupattaPcs: form.custom_dupatta_pcs,
    colors: form.colors,
    topColor: form.top_color,
    bottomColor: form.bottom_color,
    dupattaColor: form.dupatta_color,
  });
  const fabricAmount = Math.round(totalMtr * Math.max(0, Number(form.fabric_rate) || 0) * 100) / 100;
  const innerAmount = form.has_inner
    ? form.inner_rate_unit === 'PER_PCS'
      ? Math.round(avgPreview.effectivePcs * Math.max(0, Number(form.inner_rate) || 0) * 100) / 100
      : Math.round(
        (Number(form.inner_avg) > 0 ? avgPreview.effectivePcs * Number(form.inner_avg) : totalMtr) *
        Math.max(0, Number(form.inner_rate) || 0) *
        100
      ) / 100
    : 0;

  function validateStep(step) {
    if (step === 1) {
      if (!addingParty && !form.party_id) {
        onToast('Select a Party Name or click "+ New Party".', 'error');
        return false;
      }
      if (addingParty && !form.party_name.trim()) {
        onToast('Enter the new Party Name.', 'error');
        return false;
      }
      if (!form.design_no.trim()) {
        onToast('Enter a Design No. (D.No.).', 'error');
        return false;
      }
    }
    if (step === 2) {
      const validColors = form.colors
        .map((c) => ({ color_name: c.color_name.trim(), meters: Number(c.meters) || 0 }))
        .filter((c) => c.color_name && c.meters > 0);
      if (validColors.length === 0) {
        onToast('Add at least one color with meters greater than 0.', 'error');
        return false;
      }
    }
    if (step === 3) {
      if (
        (Number(form.avg_top) || 0) > 10 ||
        (Number(form.avg_bottom) || 0) > 10 ||
        (Number(form.avg_dupatta) || 0) > 10
      ) {
        onToast('Average (TOP, Bottom, Dupatta) cannot exceed 10 MTR.', 'error');
        return false;
      }
    }
    return true;
  }

  function handleAvgChange(field, rawValue) {
    if (rawValue !== '' && Number(rawValue) > 10) {
      onToast('Average cannot be more than 10 MTR.', 'error');
      return;
    }
    setForm((p) => ({ ...p, [field]: rawValue }));
  }

  function goNext(e) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (!validateStep(formStep)) return;
    lastStepAdvanceRef.current = Date.now();
    setFormStep((s) => Math.min(3, s + 1));
  }

  function goBack() {
    setFormStep((s) => Math.max(1, s - 1));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (formStep < 3) {
      goNext();
      return;
    }
    if (Date.now() - lastStepAdvanceRef.current < 400) {
      return;
    }
    const cleanedColors = form.colors
      .map((c) => ({
        color_name: c.color_name.trim(),
        color_hex: c.color_hex || '#64748b',
        meters: Number(c.meters) || 0,
        parts: Array.isArray(c.parts) ? c.parts.filter((p) => ['top', 'bottom', 'dupatta'].includes(p)) : [],
      }))
      .filter((c) => c.color_name && c.meters > 0);

    if (cleanedColors.length === 0) {
      onToast('Add at least one color with meters greater than 0.', 'error');
      return;
    }
    if (!addingParty && !form.party_id) {
      onToast('Select a Party Name or click "+ New Party".', 'error');
      return;
    }
    if (addingParty && !form.party_name.trim()) {
      onToast('Enter the new Party Name.', 'error');
      return;
    }
    if (!form.design_no.trim()) {
      onToast('Enter a Design No. (D.No.).', 'error');
      return;
    }
    if (
      (Number(form.avg_top) || 0) > 10 ||
      (Number(form.avg_bottom) || 0) > 10 ||
      (Number(form.avg_dupatta) || 0) > 10
    ) {
      onToast('Average (TOP, Bottom, Dupatta) cannot exceed 10 MTR.', 'error');
      return;
    }

    const sizePcs = Object.fromEntries(
      SIZE_KEYS.map((k) => [k, Math.max(0, Math.floor(Number(form.size_breakdown?.pcs?.[k]) || 0))])
    );

    setSaving(true);
    try {
      const payload = {
        entry_date: form.entry_date,
        bill_no: form.bill_no.trim(),
        party_id: addingParty ? undefined : form.party_id,
        party_name: addingParty ? form.party_name.trim() : undefined,
        design_no: form.design_no.trim(),
        colors: cleanedColors,
        total_mtr: totalMtr,
        fabric_rate: Number(form.fabric_rate) || 0,
        avg_top: Number(form.avg_top) || 0,
        avg_bottom: Number(form.avg_bottom) || 0,
        avg_dupatta: Number(form.avg_dupatta) || 0,
        top_color: form.top_color || '',
        bottom_color: form.bottom_color || '',
        dupatta_color: form.dupatta_color || '',
        custom_top_pcs: form.custom_top_pcs !== '' ? Number(form.custom_top_pcs) : null,
        custom_bottom_pcs: form.custom_bottom_pcs !== '' ? Number(form.custom_bottom_pcs) : null,
        custom_dupatta_pcs: form.custom_dupatta_pcs !== '' ? Number(form.custom_dupatta_pcs) : null,
        custom_pcs: form.custom_pcs !== '' ? Number(form.custom_pcs) : null,
        has_inner: form.has_inner,
        inner_avg: Number(form.inner_avg) || 0,
        inner_rate: Number(form.inner_rate) || 0,
        inner_rate_unit: form.inner_rate_unit,
        size_breakdown: computeSizeBreakdown(
          {
            ...form.size_breakdown,
            mode: 'avg',
            pcs: sizePcs,
          },
          {
            totalMtr,
            totalPcs: avgPreview.effectivePcs,
            combinedAvg: avgPreview.combined,
          }
        ),
        notes: form.notes.trim(),
      };
      if (form.id) {
        await api.updateFabricEntry(form.id, payload);
        onToast('Fabric In entry updated.');
      } else {
        await api.createFabricEntry(payload);
        onToast('Fabric In saved! Design updated automatically.');
      }
      setShowModal(false);
      setFormStep(1);
      setForm(emptyForm());
      await onRefresh();
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  function handleDelete(entry) {
    setDeleteTarget(entry);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteFabricEntry(deleteTarget.id);
      setDeleteTarget(null);
      onToast('Fabric In entry deleted.');
      await onRefresh();
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setDeleting(false);
    }
  }

  function printEntry(e) {
    const combinedAvg = Math.round(((e.avg_top || 0) + (e.avg_bottom || 0) + (e.avg_dupatta || 0)) * 100) / 100;
    onPrintSlip({
      title: `Fabric In Slip — D.No. ${e.design_no}`,
      content: (
        <div className="space-y-4 text-sm">
          <div className="flex items-start justify-between border-b border-slate-200 pb-3">
            <div>
              <h3 className="text-lg font-extrabold tracking-tight">VastraFlow</h3>
              <p className="text-xs text-slate-500">Step 1 · Fabric Inward Slip (ફેબ્રિક ઇન)</p>
            </div>
            <div className="text-right text-xs">
              <p className="font-bold text-slate-900">Date: {formatDate(e.entry_date)}</p>
              <p className="text-slate-600">Bill No: {e.bill_no || 'Optional / Pending'}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 rounded-lg p-3">
            <div>
              <p className="text-slate-500">Party Name (પાર્ટી)</p>
              <p className="font-bold text-sm text-slate-900">{e.party_name}</p>
            </div>
            <div className="text-right">
              <p className="text-slate-500">Design No. (D.No.)</p>
              <p className="font-bold text-sm text-indigo-700">{e.design_no}</p>
            </div>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Color Breakdown</p>
            <table className="w-full text-xs border border-slate-200 rounded-lg overflow-hidden">
              <thead className="bg-slate-100">
                <tr>
                  <th className="text-left px-3 py-2 font-semibold">Color</th>
                  <th className="text-right px-3 py-2 font-semibold">Meters (MTR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(e.colors || []).map((c, idx) => (
                  <tr key={idx}>
                    <td className="px-3 py-1.5 font-medium">{c.color_name}</td>
                    <td className="px-3 py-1.5 text-right">{formatNum(c.meters)}</td>
                  </tr>
                ))}
                <tr className="bg-slate-50 font-bold">
                  <td className="px-3 py-2">Total MTR</td>
                  <td className="px-3 py-2 text-right">{formatNum(e.total_mtr)} MTR</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs text-center">
            <div className="border border-slate-200 rounded-lg p-2">
              <p className="text-slate-500">TOP Avg</p>
              <p className="font-bold">{formatNum(e.avg_top)}</p>
              {e.top_color && (
                <p className="text-[10px] font-semibold text-indigo-700 mt-0.5">
                  {e.top_color} · {e.est_top_pcs || 0} PCS
                </p>
              )}
            </div>
            <div className="border border-slate-200 rounded-lg p-2">
              <p className="text-slate-500">Bottom (બોટમ)</p>
              <p className="font-bold">{formatNum(e.avg_bottom)}</p>
              {e.bottom_color && (
                <p className="text-[10px] font-semibold text-indigo-700 mt-0.5">
                  {e.bottom_color} · {e.est_bottom_pcs || 0} PCS
                </p>
              )}
            </div>
            <div className="border border-slate-200 rounded-lg p-2">
              <p className="text-slate-500">Dupatta (દુપટ્ટો)</p>
              <p className="font-bold">{formatNum(e.avg_dupatta)}</p>
              {e.dupatta_color && (
                <p className="text-[10px] font-semibold text-indigo-700 mt-0.5">
                  {e.dupatta_color} · {e.est_dupatta_pcs || 0} PCS
                </p>
              )}
            </div>
          </div>

          {e.size_breakdown?.pcs && SIZE_KEYS.some((k) => Number(e.size_breakdown.pcs[k] || 0) > 0) && (
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                Size-Wise PCS (S, M, L, XL, XXL)
              </p>
              <div className="grid grid-cols-5 gap-2 text-center text-xs">
                {SIZE_KEYS.map((k) => (
                  <div key={k} className="border border-violet-200 bg-violet-50/60 rounded-lg p-2">
                    <p className="text-[10px] font-bold text-violet-700">{k}</p>
                    <p className="font-extrabold text-sm text-slate-900">{e.size_breakdown.pcs[k] || 0}</p>
                  </div>
                ))}
              </div>
              {e.size_breakdown.remainder_pcs > 0 && (
                <p className="text-[11px] text-amber-700 mt-1">
                  +{e.size_breakdown.remainder_pcs} extra PCS unallocated (Total: {e.size_breakdown.total_pcs} PCS)
                </p>
              )}
            </div>
          )}

          <div className="border-t border-slate-200 pt-3 space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">Combined Avg / Full Sets</span>
              <span className="font-bold">{combinedAvg} MTR → {e.est_full_pcs} PCS {e.custom_pcs ? `(Target: ${e.custom_pcs})` : ''}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Fabric Rate ({formatINR(e.fabric_rate)}/MTR)</span>
              <span className="font-bold">{formatINR(e.fabric_amount)}</span>
            </div>
            {Boolean(e.has_inner) && (
              <div className="flex justify-between">
                <span className="text-slate-600">Inner / અસ્તર</span>
                <span className="font-bold">{formatINR(e.inner_amount)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm font-extrabold pt-2 border-t border-slate-200">
              <span>Total Material Value</span>
              <span>{formatINR(Number(e.fabric_amount) + Number(e.inner_amount))}</span>
            </div>
          </div>
          {e.notes && <p className="text-xs text-slate-500 italic">Notes: {e.notes}</p>}
        </div>
      ),
    });
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-indigo-700">
            {label('Step 1 · Maal Aavyo', 'સ્ટેપ ૧ · માલ આવ્યો', bilingual)}
          </p>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            {label('Fabric In', 'ફેબ્રિક ઇન', bilingual)}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            {label('Add party bill, colors, meters, average & fabric rate.', 'પાર્ટી બિલ, કલર, મીટર, સરેરાશ અને કાપડનો ભાવ અહીં ઉમેરો.', bilingual)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href={`${API_BASE_URL}/fabric-in/export/csv`}
            className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs sm:text-sm font-semibold hover:bg-slate-50"
          >
            <Download className="w-4 h-4" />
            CSV
          </a>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-bold hover:bg-slate-800 cursor-pointer flex-1 sm:flex-none justify-center"
          >
            <PackagePlus className="w-4 h-4" />
            {label('Add New Fabric', 'નવો માલ ઉમેરો', bilingual)}
          </button>
        </div>
      </div>

      {/* Filters & summary strip */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 sm:p-4 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search party, D.No, bill, color..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>
          <select
            value={partyFilter}
            onChange={(e) => setPartyFilter(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
          >
            <option value="">All Parties</option>
            {parties.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <select
            value={designFilter}
            onChange={(e) => setDesignFilter(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
          >
            <option value="">All Designs (D.No.)</option>
            {designs.map((d) => (
              <option key={d.id} value={d.id}>D.No. {d.design_no}</option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-100 text-xs">
          <div>
            <span className="text-slate-500">Entries:</span>{' '}
            <strong className="text-slate-900">{filtered.length}</strong>
          </div>
          <div>
            <span className="text-slate-500">Total MTR:</span>{' '}
            <strong className="text-indigo-700">{formatNum(totals.mtr)}</strong>
          </div>
          <div>
            <span className="text-slate-500">Est./Target PCS:</span>{' '}
            <strong className="text-slate-900">{formatNum(totals.pcs, 0)}</strong>
          </div>
          <div className="sm:text-right">
            <span className="text-slate-500">Value:</span>{' '}
            <strong className="text-emerald-700">{formatINR(totals.fabric + totals.inner)}</strong>
          </div>
        </div>
      </div>

      {/* Empty state */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="No Fabric In entries found"
          description="Add your first fabric inward bill with party name, design number, color-wise meters, and average."
          action={
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> New Fabric In
            </button>
          }
        />
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden lg:block bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50/80 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <tr>
                    <th className="text-left px-4 py-3">Date / Bill</th>
                    <th className="text-left px-4 py-3">{label('Party Name', 'પાર્ટી', bilingual)}</th>
                    <th className="text-left px-4 py-3">D.No.</th>
                    <th className="text-left px-4 py-3">Colors & MTR</th>
                    <th className="text-right px-4 py-3">Total MTR</th>
                    <th className="text-right px-4 py-3">Avg → PCS</th>
                    <th className="text-right px-4 py-3">Rate / Value</th>
                    <th className="text-right px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((e) => {
                    const combinedAvg = Math.round(((e.avg_top || 0) + (e.avg_bottom || 0) + (e.avg_dupatta || 0)) * 100) / 100;
                    return (
                      <tr key={e.id} className="hover:bg-slate-50/60 transition">
                        <td className="px-4 py-3 whitespace-nowrap">
                          <p className="font-semibold text-slate-900">{formatDate(e.entry_date)}</p>
                          <p className="text-xs text-slate-500">{e.bill_no ? `Bill #${e.bill_no}` : 'No Bill #'}</p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">{label(e.party_name, e.party_name_gu, bilingual)}</p>
                          {Boolean(e.has_inner) && (
                            <Badge tone="slate" className="mt-1">{label('Inner', 'અસ્તર', bilingual)}: {formatINR(e.inner_amount)}</Badge>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onOpenDesign(e.design_id)}
                            className="font-extrabold text-indigo-700 hover:underline cursor-pointer"
                          >
                            {e.design_no}
                          </button>
                        </td>
                        <td className="px-4 py-3 max-w-xs">
                          <div className="flex flex-wrap gap-1">
                            {(e.colors || []).map((c, idx) => (
                              <span
                                key={idx}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-700"
                              >
                                <span className="w-2 h-2 rounded-full border border-black/10" style={{ backgroundColor: c.color_hex || '#64748b' }} />
                                {c.color_name}: {formatNum(c.meters)}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap font-bold text-slate-900">
                          {formatNum(e.total_mtr)}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <p className="font-bold text-slate-900">{e.custom_pcs || e.est_full_pcs} PCS</p>
                          <p className="text-[11px] text-slate-500">Avg {combinedAvg} ({e.est_full_pcs} auto)</p>
                          {e.size_breakdown?.pcs && (
                            <div className="mt-1.5 flex justify-end">
                              <SizePills pcs={e.size_breakdown.pcs} compact />
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <p className="font-bold text-emerald-700">{formatINR(e.fabric_amount)}</p>
                          <p className="text-[11px] text-slate-500">₹{formatNum(e.fabric_rate)}/MTR</p>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => printEntry(e)}
                              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                              title="Print Slip"
                            >
                              <Printer className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEdit(e)}
                              className="p-1.5 rounded-lg text-slate-500 hover:bg-indigo-50 hover:text-indigo-700 cursor-pointer"
                              title="Edit"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(e)}
                              className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                              title="Delete"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile & Tablet Cards */}
          <div className="lg:hidden space-y-3">
            {filtered.map((e) => {
              const combinedAvg = Math.round(((e.avg_top || 0) + (e.avg_bottom || 0) + (e.avg_dupatta || 0)) * 100) / 100;
              return (
                <div key={e.id} className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => onOpenDesign(e.design_id)}
                          className="text-sm font-extrabold text-indigo-700"
                        >
                          D.No. {e.design_no}
                        </button>
                        {e.bill_no ? <Badge tone="slate">#{e.bill_no}</Badge> : <Badge tone="amber">No Bill</Badge>}
                        {Boolean(e.has_inner) && <Badge tone="emerald">{label('Inner', 'અસ્તર', bilingual)}</Badge>}
                      </div>
                      <p className="text-sm font-bold text-slate-900 mt-1">{label(e.party_name, e.party_name_gu, bilingual)}</p>
                      <p className="text-xs text-slate-500">{formatDate(e.entry_date)}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-base font-extrabold text-slate-900">{formatNum(e.total_mtr)} MTR</p>
                      <p className="text-xs font-semibold text-emerald-700">{formatINR(e.fabric_amount)}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {(e.colors || []).map((c, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-700"
                      >
                        <span className="w-2 h-2 rounded-full border border-black/10" style={{ backgroundColor: c.color_hex || '#64748b' }} />
                        {c.color_name}: {formatNum(c.meters)}
                      </span>
                    ))}
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-xs">
                    <div>
                      <p className="text-slate-400">Avg</p>
                      <p className="font-bold text-slate-800">{combinedAvg} MTR</p>
                    </div>
                    <div>
                      <p className="text-slate-400">PCS</p>
                      <p className="font-bold text-slate-800">{e.custom_pcs || e.est_full_pcs} pcs</p>
                    </div>
                    <div>
                      <p className="text-slate-400">Rate</p>
                      <p className="font-bold text-slate-800">₹{formatNum(e.fabric_rate)}/m</p>
                    </div>
                  </div>

                  {e.size_breakdown?.pcs && (
                    <div className="pt-1">
                      <SizePills pcs={e.size_breakdown.pcs} compact />
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => printEntry(e)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" /> Slip
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(e)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 rounded-lg cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(e)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Fabric In Form Modal */}
      <Modal
        open={showModal}
        onClose={() => {
          setShowModal(false);
          setFormStep(1);
        }}
        title={form.id ? 'Edit Fabric In Entry' : label('New Fabric In', 'નવી ફેબ્રિક ઇન એન્ટ્રી', bilingual)}
        subtitle={`Step ${formStep} of 3 · ${label(FORM_STEPS[formStep - 1].title, FORM_STEPS[formStep - 1].titleGu, bilingual)}`}
        maxWidth="max-w-3xl"
        footer={
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="text-xs text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
              <span>Total: <strong className="text-slate-900">{formatNum(totalMtr)} MTR</strong></span>
              {formStep !== 2 && (
                <>
                  <span>Sets: <strong className="text-indigo-700">{avgPreview.effectivePcs} PCS</strong></span>
                  <span>Value: <strong className="text-emerald-700">{formatINR(fabricAmount + innerAmount)}</strong></span>
                </>
              )}
            </div>
            <div className="grid grid-cols-2 sm:flex items-center gap-2 sm:justify-end">
              {formStep === 1 ? (
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false);
                    setFormStep(1);
                  }}
                  className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {label('Cancel', 'રદ કરો', bilingual)}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={goBack}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  {label('Back', 'પાછળ', bilingual)}
                </button>
              )}

              {formStep < 3 ? (
                <button
                  key="step-next-btn"
                  type="button"
                  onClick={goNext}
                  className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-700 cursor-pointer"
                >
                  {label('Next', 'આગળ', bilingual)}
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  key="step-save-btn"
                  type="submit"
                  form="fabric-in-form"
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  {saving
                    ? 'Saving...'
                    : form.id
                      ? label('Update Entry', 'અપડેટ કરો', bilingual)
                      : label('Save Fabric In', 'સેવ કરો', bilingual)}
                </button>
              )}
            </div>
          </div>
        }
      >
        {/* 3-Step Progress Indicator */}
        <div className="grid grid-cols-3 gap-1.5 sm:gap-2 mb-4 pb-3 border-b border-slate-100">
          {FORM_STEPS.map((st) => {
            const isActive = formStep === st.num;
            const isDone = formStep > st.num;
            const canClick = Boolean(form.id) || st.num <= formStep;
            return (
              <button
                key={st.num}
                type="button"
                disabled={!canClick}
                onClick={() => canClick && setFormStep(st.num)}
                className={`flex flex-col items-center gap-1 py-2 px-1 rounded-xl border text-center transition ${isActive
                  ? 'bg-indigo-50 border-indigo-500 text-indigo-800 shadow-xs cursor-pointer'
                  : isDone
                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800 hover:bg-emerald-50 cursor-pointer'
                    : canClick
                      ? 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer'
                      : 'bg-slate-50 border-slate-100 text-slate-400 cursor-not-allowed'
                  }`}
              >
                <span
                  className={`w-6 h-6 rounded-full text-xs font-extrabold flex items-center justify-center ${isActive
                    ? 'bg-indigo-600 text-white'
                    : isDone
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200 text-slate-600'
                    }`}
                >
                  {isDone ? <Check className="w-3.5 h-3.5" /> : st.num}
                </span>
                <span className="text-[10px] sm:text-xs font-bold leading-tight truncate max-w-full">
                  {bilingual ? st.titleGu : st.title}
                </span>
              </button>
            );
          })}
        </div>

        <form id="fabric-in-form" onSubmit={handleSubmit} className="space-y-4">
          {/* 1. Basic Details */}
          {formStep === 1 && (
            <div className="border border-slate-200/80 rounded-2xl p-3.5 sm:p-4 space-y-3 bg-white">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-slate-900 text-white text-xs font-extrabold flex items-center justify-center shrink-0">1</span>
                <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                  {label('Party & Bill Details', 'પાર્ટી અને બિલની વિગત', bilingual)}
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-slate-700">{label('Party Name', 'Party નામ', bilingual)} *</label>
                    <button
                      type="button"
                      onClick={() => setAddingParty((v) => !v)}
                      className="text-[11px] font-semibold text-indigo-700 hover:underline cursor-pointer"
                    >
                      {addingParty ? 'Select existing' : '+ New Party'}
                    </button>
                  </div>
                  {addingParty ? (
                    <input
                      type="text"
                      value={form.party_name}
                      onChange={(e) => setForm((p) => ({ ...p, party_name: e.target.value }))}
                      placeholder="Enter new party name"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                    />
                  ) : (
                    <select
                      value={form.party_id}
                      onChange={(e) => setForm((p) => ({ ...p, party_id: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none bg-white"
                    >
                      <option value="">Select Party...</option>
                      {parties.map((p) => (
                        <option key={p.id} value={p.id}>{label(p.name, p.name_gu, bilingual)}</option>
                      ))}
                    </select>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Design No. (D.No.) *</label>
                  <input
                    list="design-no-list"
                    type="text"
                    value={form.design_no}
                    onChange={(e) => setForm((p) => ({ ...p, design_no: e.target.value }))}
                    onBlur={(e) => handleDesignBlur(e.target.value)}
                    placeholder="e.g. 1103 or 1210"
                    className="w-full px-3 py-2 text-sm font-semibold border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                  />
                  <datalist id="design-no-list">
                    {designs.map((d) => (
                      <option key={d.id} value={d.design_no} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Bill No. (Optional)</label>
                  <div className="relative">
                    <input
                      type="text"
                      value={form.bill_no}
                      onChange={(e) => setForm((p) => ({ ...p, bill_no: e.target.value }))}
                      placeholder="Optional bill / invoice no."
                      className="w-full pl-3 pr-9 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                    />
                    {form.bill_no && (
                      <button
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, bill_no: '' }))}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                        title="Clear Bill No"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    value={form.entry_date}
                    onChange={(e) => setForm((p) => ({ ...p, entry_date: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* 2. Color & MTR Rows (+) */}
          {formStep === 2 && (
            <div className="bg-slate-50/80 border border-slate-200/80 rounded-2xl p-3.5 sm:p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-xs font-extrabold flex items-center justify-center shrink-0">2</span>
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                      {label('Colors & Meters', 'કલર અને મીટર', bilingual)}
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {label('Tap + Add Color for each color.', 'દરેક કલર માટે + કલર ઉમેરો.', bilingual)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={addColorRow}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" /> {label('Add Color', 'કલર ઉમેરો', bilingual)}
                </button>
              </div>

              <div className="space-y-2">
                {form.colors.map((c, idx) => {
                  const rowParts = Array.isArray(c.parts) ? c.parts : [];
                  return (
                    <div key={idx} className="bg-white border border-slate-200/80 rounded-xl p-2.5 space-y-2">
                      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          <input
                            type="color"
                            value={c.color_hex || '#64748b'}
                            onChange={(e) => updateColorRow(idx, { color_hex: e.target.value })}
                            className="w-9 h-9 rounded-lg border border-slate-200 p-0.5 bg-white shrink-0 cursor-pointer"
                            title="Color swatch"
                          />
                          <input
                            list="color-preset-list"
                            type="text"
                            value={c.color_name}
                            onChange={(e) => {
                              const val = e.target.value;
                              const preset = COLOR_PRESETS.find((p) => p.name.toLowerCase() === val.toLowerCase());
                              updateColorRow(idx, preset ? { color_name: val, color_hex: preset.hex } : { color_name: val });
                            }}
                            placeholder="Color name (e.g. Maroon)"
                            className="flex-1 min-w-0 px-3 py-2 text-sm bg-slate-50/70 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                          />
                        </div>
                        <div className="flex items-center gap-2 pl-11 sm:pl-0 shrink-0">
                          <div className="relative flex-1 sm:w-32 sm:flex-none">
                            <input
                              type="number"
                              step="any"
                              min="0"
                              value={c.meters}
                              onChange={(e) => updateColorRow(idx, { meters: e.target.value })}
                              placeholder="MTR"
                              className="w-full pl-3 pr-9 py-2 text-sm font-semibold bg-slate-50/70 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                            />
                            <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400">MTR</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeColorRow(idx)}
                            className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                            aria-label="Remove color"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 sm:pl-11">
                        <span className="text-[11px] font-semibold text-slate-400 mr-0.5">
                          {label('For:', 'માટે:', bilingual)}
                        </span>
                        {[
                          { key: 'top', title: 'TOP' },
                          { key: 'bottom', title: label('Bottom', 'બોટમ', bilingual) },
                          { key: 'dupatta', title: label('Dupatta', 'દુપટ્ટો', bilingual) },
                        ].map((part) => {
                          const isActive = rowParts.includes(part.key);
                          return (
                            <button
                              key={part.key}
                              type="button"
                              onClick={() => toggleColorPart(idx, part.key)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                                isActive
                                  ? 'bg-indigo-600 border-indigo-600 text-white shadow-xs'
                                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-indigo-300 hover:text-indigo-700'
                              }`}
                            >
                              {isActive && <Check className="w-3 h-3" />}
                              {part.title}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
                <datalist id="color-preset-list">
                  {COLOR_PRESETS.map((p) => (
                    <option key={p.name} value={p.name} />
                  ))}
                </datalist>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-200/80 text-sm">
                <span className="font-semibold text-slate-600">Total MTR</span>
                <span className="font-extrabold text-slate-900 text-base">{formatNum(totalMtr)} MTR</span>
              </div>
            </div>
          )}

          {/* 3. Average Calculator (TOP / Bottom / Dupatta) */}
          {formStep === 3 && (
            <div className="bg-indigo-50/50 border border-indigo-100 rounded-2xl p-3.5 sm:p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-xs font-extrabold flex items-center justify-center shrink-0">3</span>
                  <Calculator className="w-4 h-4 text-indigo-700" />
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                      {label('Average & Total PCS', 'સરેરાશ અને કુલ પીસ', bilingual)}
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {label('Pick color for TOP, Bottom & Dupatta to see exact PCS.', 'કયો કલર ટોપ, બોટમ, દુપટ્ટા માટે છે તે પસંદ કરો.', bilingual)}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {avgPreview.autoFullPcs > 0 &&
                    (avgPreview.estTopPcs !== avgPreview.autoFullPcs ||
                      avgPreview.estBottomPcs !== avgPreview.autoFullPcs ||
                      avgPreview.estDupattaPcs !== avgPreview.autoFullPcs) && (
                      <button
                        type="button"
                        onClick={applySamePcsToAll}
                        className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-[11px] font-bold hover:bg-indigo-700 cursor-pointer"
                      >
                        {label(`Same PCS (${avgPreview.autoFullPcs})`, `સરખા પીસ (${avgPreview.autoFullPcs})`, bilingual)}
                      </button>
                    )}
                  {avgPreview.hasCustomPartPcs && (
                    <button
                      type="button"
                      onClick={resetCustomPartPcs}
                      className="text-[11px] font-semibold text-slate-600 hover:text-indigo-700 hover:underline cursor-pointer"
                    >
                      {label('Reset PCS', 'ઓટો પીસ', bilingual)}
                    </button>
                  )}
                  {avgPreview.hasColorMapping && (
                    <button
                      type="button"
                      onClick={resetAllColorParts}
                      className="text-[11px] font-semibold text-indigo-700 hover:underline cursor-pointer"
                    >
                      {label('Reset to All Colors', 'બધા કલર વાપરો', bilingual)}
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                {[
                  {
                    key: 'top',
                    title: 'TOP',
                    placeholder: '1.20',
                    avgField: 'avg_top',
                    customPcsField: 'custom_top_pcs',
                    partMtr: avgPreview.topMtr,
                    partPcs: avgPreview.estTopPcs,
                    autoPcs: avgPreview.autoTopPcs,
                    shared: avgPreview.sharedInfo?.top,
                  },
                  {
                    key: 'bottom',
                    title: label('Bottom', 'બોટમ', bilingual),
                    placeholder: '1.40',
                    avgField: 'avg_bottom',
                    customPcsField: 'custom_bottom_pcs',
                    partMtr: avgPreview.bottomMtr,
                    partPcs: avgPreview.estBottomPcs,
                    autoPcs: avgPreview.autoBottomPcs,
                    shared: avgPreview.sharedInfo?.bottom,
                  },
                  {
                    key: 'dupatta',
                    title: label('Dupatta', 'દુપટ્ટો', bilingual),
                    placeholder: '1.15',
                    avgField: 'avg_dupatta',
                    customPcsField: 'custom_dupatta_pcs',
                    partMtr: avgPreview.dupattaMtr,
                    partPcs: avgPreview.estDupattaPcs,
                    autoPcs: avgPreview.autoDupattaPcs,
                    shared: avgPreview.sharedInfo?.dupatta,
                  },
                ].map((part) => {
                  const selectedIdxStr = avgPreview.partRowIndex?.[part.key] ?? '';
                  const matchedColor = colorRowOptions.find((c) => String(c.idx) === selectedIdxStr);
                  const partAvgNum = Math.max(0, Number(form[part.avgField]) || 0);
                  const isCustomPcs = form[part.customPcsField] !== '';
                  const isOverAuto = isCustomPcs && part.autoPcs > 0 && Number(form[part.customPcsField]) > part.autoPcs;
                  return (
                    <div
                      key={part.key}
                      className="bg-white border border-indigo-100 rounded-xl p-2.5 sm:p-3 space-y-2"
                    >
                      <div className="grid grid-cols-12 gap-2.5 sm:gap-2 items-center">
                        {/* Part label */}
                        <div className="col-span-6 sm:col-span-2 flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-full border border-black/10 shrink-0"
                            style={{ backgroundColor: matchedColor ? matchedColor.hex : '#cbd5e1' }}
                          />
                          <span className="text-xs font-extrabold text-slate-800">{part.title}</span>
                        </div>

                        {/* Calculated / Editable PCS (top-right on mobile, last col on sm+) */}
                        <div className="col-span-6 sm:col-span-3 sm:order-4 text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            <input
                              type="number"
                              min="0"
                              max={part.autoPcs > 0 ? part.autoPcs : undefined}
                              step="1"
                              value={
                                pcsDraft?.field === part.key
                                  ? pcsDraft.value
                                  : isCustomPcs
                                    ? form[part.customPcsField]
                                    : part.autoPcs > 0
                                      ? String(part.autoPcs)
                                      : ''
                              }
                              onChange={(e) =>
                                handleCustomPartPcsChange(part.key, part.customPcsField, part.title, e.target.value, part.autoPcs)
                              }
                              onBlur={() => setPcsDraft((cur) => (cur?.field === part.key ? null : cur))}
                              placeholder="0"
                              className={`w-16 sm:w-20 text-right px-1.5 py-1 text-sm sm:text-base font-extrabold rounded-lg border outline-none transition ${
                                isOverAuto
                                  ? 'text-rose-700 border-rose-400 bg-rose-50'
                                  : isCustomPcs
                                    ? 'text-indigo-700 border-indigo-400 bg-indigo-50/70'
                                    : 'text-indigo-700 border-slate-200 bg-slate-50/60 focus:border-indigo-500'
                              }`}
                              aria-label={`${part.title} PCS`}
                            />
                            <span className="text-[10px] font-bold text-indigo-500 shrink-0">PCS</span>
                          </div>
                          <div className="text-[10px] mt-0.5 truncate">
                            {isCustomPcs ? (
                              <button
                                type="button"
                                onClick={() => setForm((p) => ({ ...p, [part.customPcsField]: '' }))}
                                className={`font-semibold hover:underline cursor-pointer ${
                                  isOverAuto ? 'text-rose-600' : 'text-slate-500 hover:text-indigo-700'
                                }`}
                              >
                                Auto: {part.autoPcs} ↺
                              </button>
                            ) : (
                              <span className="text-slate-400">
                                {partAvgNum > 0
                                  ? `${formatNum(part.partMtr)} ÷ ${formatNum(part.shared ? part.shared.combinedAvg : partAvgNum)}`
                                  : 'No avg'}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Color selector */}
                        <div className="col-span-7 sm:col-span-4 sm:order-2">
                          <label className="block text-[10px] font-semibold text-slate-400 mb-0.5 sm:hidden">Color</label>
                          <select
                            value={matchedColor ? String(matchedColor.idx) : ''}
                            onChange={(e) => assignPartToRowIndex(part.key, e.target.value)}
                            className="w-full px-2.5 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg outline-none focus:border-indigo-500"
                            aria-label={`${part.title} color`}
                          >
                            <option value="">
                              {avgPreview.hasColorMapping
                                ? `Remaining (${formatNum(avgPreview.unassignedMtr)} MTR)`
                                : `All Colors (${formatNum(totalMtr)} MTR)`}
                            </option>
                            {colorRowOptions.map((c) => (
                              <option key={c.idx} value={String(c.idx)}>
                                {c.displayLabel}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Avg MTR input */}
                        <div className="col-span-5 sm:col-span-3 sm:order-3">
                          <label className="block text-[10px] font-semibold text-slate-400 mb-0.5 sm:hidden">Avg</label>
                          <div className="relative">
                            <input
                              type="number"
                              step="any"
                              min="0"
                              max="10"
                              value={form[part.avgField]}
                              onChange={(e) => handleAvgChange(part.avgField, e.target.value)}
                              placeholder={part.placeholder}
                              className="w-full pl-2.5 pr-9 py-2 text-sm font-semibold bg-white border border-slate-200 rounded-lg outline-none focus:border-indigo-500"
                              aria-label={`${part.title} average meters`}
                            />
                            <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[9px] font-bold text-slate-400">
                              MTR
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {avgPreview.missingUnassignedParts.length > 0 && (
                <p className="text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                  Select a color for <strong>{avgPreview.missingUnassignedParts.join(', ')}</strong> (0 MTR unassigned left).
                </p>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="bg-white rounded-xl p-2.5 border border-indigo-100">
                  <p className="text-slate-500">{label('1 Set Avg', '૧ સેટ મીટર', bilingual)}</p>
                  <p className="font-extrabold text-slate-900 text-sm">{avgPreview.combined} MTR</p>
                </div>
                <div className="bg-white rounded-xl p-2.5 border border-indigo-100">
                  <p className="text-slate-500">
                    {label('Auto PCS', 'અંદાજિત પીસ', bilingual)}
                  </p>
                  <p className="font-extrabold text-indigo-700 text-sm">{avgPreview.estFullPcs} PCS</p>
                  <p className="text-[10px] text-slate-400">
                    {avgPreview.hasColorMapping ? 'By color' : 'All colors'}
                  </p>
                </div>
                <div className="bg-white rounded-xl p-2.5 border border-indigo-100">
                  <p className="text-slate-500">Top / Btm / Dup</p>
                  <p className="font-bold text-slate-800 text-xs mt-0.5">
                    {avgPreview.estTopPcs} / {avgPreview.estBottomPcs} / {avgPreview.estDupattaPcs}
                  </p>
                </div>
                <div className="bg-white rounded-xl p-2.5 border border-indigo-100">
                  <p className="text-slate-500">{label('Custom PCS', 'જાતે પીસ લખો', bilingual)}</p>
                  <input
                    type="number"
                    min="0"
                    max={avgPreview.estFullPcs > 0 ? avgPreview.estFullPcs : undefined}
                    step="1"
                    value={
                      pcsDraft?.field === 'full'
                        ? pcsDraft.value
                        : form.custom_pcs !== ''
                          ? form.custom_pcs
                          : avgPreview.estFullPcs > 0
                            ? String(avgPreview.estFullPcs)
                            : ''
                    }
                    onChange={(e) => handleCustomFullPcsChange(e.target.value)}
                    onBlur={() => setPcsDraft((cur) => (cur?.field === 'full' ? null : cur))}
                    placeholder="0"
                    className="w-full text-sm font-extrabold text-slate-900 outline-none bg-transparent placeholder:text-slate-400"
                  />
                  {form.custom_pcs !== '' && (
                    <button
                      type="button"
                      onClick={() => {
                        setPcsDraft(null);
                        setForm((p) => ({ ...p, custom_pcs: '' }));
                      }}
                      className="text-[10px] font-semibold text-slate-500 hover:text-indigo-700 hover:underline cursor-pointer"
                    >
                      Auto: {avgPreview.estFullPcs} ↺
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

        </form>
      </Modal>

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        title={label('Delete Fabric In Entry', 'ફેબ્રિક ઇન ડિલીટ કરો', bilingual)}
        message={
          deleteTarget
            ? `Are you sure you want to delete Fabric In entry for D.No. ${deleteTarget.design_no} (${formatNum(deleteTarget.total_mtr)} MTR)?`
            : ''
        }
        confirmLabel={label('Delete', 'ડિલીટ કરો', bilingual)}
        cancelLabel={label('Cancel', 'રદ કરો', bilingual)}
      />
    </div>
  );
}
