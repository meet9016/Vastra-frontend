'use client';
import { useEffect, useMemo, useState } from 'react';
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
import { Badge, EmptyState, Modal } from '../components/UI';
import { SimpleSizeBreakdownEditor, SizePills } from '../components/SizeBreakdown';
import {
  COLOR_PRESETS,
  SIZE_KEYS,
  computeAvgPreview,
  computeSizeBreakdown,
  createDefaultSizeBreakdown,
  formatDate,
  formatINR,
  formatNum,
  label,
  todayISO,
} from '../utils';

function emptyForm() {
  return {
    id: null,
    entry_date: todayISO(),
    bill_no: '',
    party_id: '',
    party_name: '',
    design_no: '',
    fabric_rate: '',
    avg_top: '1.20',
    avg_bottom: '1.40',
    avg_dupatta: '1.15',
    custom_pcs: '',
    has_inner: false,
    inner_avg: '',
    inner_rate: '',
    inner_rate_unit: 'PER_MTR',
    colors: [{ color_name: '', color_hex: '#be185d', meters: '' }],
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
  { num: 4, title: 'Sizes', titleGu: 'સાઈઝ' },
  { num: 5, title: 'Price', titleGu: 'ભાવ' },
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
      custom_pcs: target.custom_pcs ? String(target.custom_pcs) : '',
      has_inner: Boolean(target.has_inner),
      inner_avg: target.inner_avg ? String(target.inner_avg) : '',
      inner_rate: target.inner_rate ? String(target.inner_rate) : '',
      inner_rate_unit: target.inner_rate_unit || 'PER_MTR',
      colors:
        target.colors && target.colors.length > 0
          ? target.colors.map((c) => ({
            color_name: c.color_name,
            color_hex: c.color_hex || '#64748b',
            meters: String(c.meters),
          }))
          : [{ color_name: '', color_hex: '#be185d', meters: '' }],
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
      colors: [...prev.colors, { color_name: '', color_hex: nextPreset.hex, meters: '' }],
    }));
  }

  function updateColorRow(idx, patch) {
    setForm((prev) => {
      const next = [...prev.colors];
      next[idx] = { ...next[idx], ...patch };
      return { ...prev, colors: next };
    });
  }

  function removeColorRow(idx) {
    setForm((prev) => ({
      ...prev,
      colors: prev.colors.length > 1 ? prev.colors.filter((_, i) => i !== idx) : [{ color_name: '', color_hex: '#be185d', meters: '' }],
    }));
  }

  const totalMtr = form.colors.reduce((sum, c) => sum + Math.max(0, Number(c.meters) || 0), 0);
  const avgPreview = computeAvgPreview({
    totalMtr,
    avgTop: form.avg_top,
    avgBottom: form.avg_bottom,
    avgDupatta: form.avg_dupatta,
    customPcs: form.custom_pcs,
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
    if (step === 4) {
      const sizeTotal = SIZE_KEYS.reduce(
        (sum, k) => sum + Math.max(0, Math.floor(Number(form.size_breakdown?.pcs?.[k]) || 0)),
        0
      );
      if (sizeTotal > avgPreview.effectivePcs) {
        onToast(`Size Breakdown total (${sizeTotal} PCS) cannot exceed Total Qty (${avgPreview.effectivePcs} PCS).`, 'error');
        return false;
      }
    }
    return true;
  }

  function goNext() {
    if (!validateStep(formStep)) return;
    setFormStep((s) => Math.min(5, s + 1));
  }

  function goBack() {
    setFormStep((s) => Math.max(1, s - 1));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (formStep < 5) {
      goNext();
      return;
    }
    const cleanedColors = form.colors
      .map((c) => ({
        color_name: c.color_name.trim(),
        color_hex: c.color_hex || '#64748b',
        meters: Number(c.meters) || 0,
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

    const sizePcs = Object.fromEntries(
      SIZE_KEYS.map((k) => [k, Math.max(0, Math.floor(Number(form.size_breakdown?.pcs?.[k]) || 0))])
    );
    const sizeTotal = SIZE_KEYS.reduce((sum, k) => sum + sizePcs[k], 0);
    if (sizeTotal > avgPreview.effectivePcs) {
      onToast(`Size Breakdown total (${sizeTotal} PCS) cannot exceed Total Qty (${avgPreview.effectivePcs} PCS).`, 'error');
      return;
    }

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

  async function handleDelete(entry) {
    if (!window.confirm(`Delete Fabric In entry for D.No. ${entry.design_no} (${formatNum(entry.total_mtr)} MTR)?`)) return;
    try {
      await api.deleteFabricEntry(entry.id);
      onToast('Fabric In entry deleted.');
      await onRefresh();
    } catch (err) {
      onToast(err.message, 'error');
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
            </div>
            <div className="border border-slate-200 rounded-lg p-2">
              <p className="text-slate-500">Bottom (બોટમ)</p>
              <p className="font-bold">{formatNum(e.avg_bottom)}</p>
            </div>
            <div className="border border-slate-200 rounded-lg p-2">
              <p className="text-slate-500">Dupatta (દુપટ્ટો)</p>
              <p className="font-bold">{formatNum(e.avg_dupatta)}</p>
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
        subtitle={`Step ${formStep} of 5 · ${label(FORM_STEPS[formStep - 1].title, FORM_STEPS[formStep - 1].titleGu, bilingual)}`}
        maxWidth="max-w-3xl"
        footer={
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="text-xs text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
              <span>Total: <strong className="text-slate-900">{formatNum(totalMtr)} MTR</strong></span>
              <span>Sets: <strong className="text-indigo-700">{avgPreview.effectivePcs} PCS</strong></span>
              <span>Value: <strong className="text-emerald-700">{formatINR(fabricAmount + innerAmount)}</strong></span>
            </div>
            <div className="flex items-center gap-2 justify-end">
              {formStep === 1 ? (
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false);
                    setFormStep(1);
                  }}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {label('Cancel', 'રદ કરો', bilingual)}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={goBack}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  {label('Back', 'પાછળ', bilingual)}
                </button>
              )}

              {formStep < 5 ? (
                <button
                  type="button"
                  onClick={goNext}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-700 cursor-pointer"
                >
                  {label('Next', 'આગળ', bilingual)}
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="submit"
                  form="fabric-in-form"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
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
        {/* 5-Step Progress Indicator */}
        <div className="grid grid-cols-5 gap-1.5 sm:gap-2 mb-4 pb-3 border-b border-slate-100">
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
              <div className="flex items-center justify-between gap-2">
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
                {form.colors.map((c, idx) => (
                  <div key={idx} className="flex items-center gap-2">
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
                      className="flex-1 min-w-0 px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                    />
                    <div className="relative w-28 sm:w-32 shrink-0">
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={c.meters}
                        onChange={(e) => updateColorRow(idx, { meters: e.target.value })}
                        placeholder="MTR"
                        className="w-full pl-3 pr-9 py-2 text-sm font-semibold bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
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
                ))}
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
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-xs font-extrabold flex items-center justify-center shrink-0">3</span>
                <Calculator className="w-4 h-4 text-indigo-700" />
                <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                  {label('Average & Total PCS', 'સરેરાશ અને કુલ પીસ', bilingual)}
                </h3>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">TOP (MTR)</label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={form.avg_top}
                    onChange={(e) => setForm((p) => ({ ...p, avg_top: e.target.value }))}
                    placeholder="1.20"
                    className="w-full px-3 py-2 text-sm font-semibold bg-white border border-slate-200 rounded-xl outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">{label('Bottom', 'બોટમ', bilingual)}</label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={form.avg_bottom}
                    onChange={(e) => setForm((p) => ({ ...p, avg_bottom: e.target.value }))}
                    placeholder="1.40"
                    className="w-full px-3 py-2 text-sm font-semibold bg-white border border-slate-200 rounded-xl outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">{label('Dupatta', 'દુપટ્ટો', bilingual)}</label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={form.avg_dupatta}
                    onChange={(e) => setForm((p) => ({ ...p, avg_dupatta: e.target.value }))}
                    placeholder="1.15"
                    className="w-full px-3 py-2 text-sm font-semibold bg-white border border-slate-200 rounded-xl outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="bg-white rounded-xl p-2.5 border border-indigo-100">
                  <p className="text-slate-500">{label('1 Set Avg', '૧ સેટ મીટર', bilingual)}</p>
                  <p className="font-extrabold text-slate-900 text-sm">{avgPreview.combined} MTR</p>
                </div>
                <div className="bg-white rounded-xl p-2.5 border border-indigo-100">
                  <p className="text-slate-500">{label('Auto PCS', 'અંદાજિત પીસ', bilingual)}</p>
                  <p className="font-extrabold text-indigo-700 text-sm">{avgPreview.estFullPcs} PCS</p>
                </div>
                <div className="bg-white rounded-xl p-2.5 border border-indigo-100">
                  <p className="text-slate-500">{label('Only TOP', 'ફક્ત ટોપ', bilingual)}</p>
                  <p className="font-bold text-slate-800 text-sm">{avgPreview.estTopPcs} PCS</p>
                </div>
                <div className="bg-white rounded-xl p-2.5 border border-indigo-100">
                  <p className="text-slate-500">{label('Custom PCS', 'જાતે પીસ લખો', bilingual)}</p>
                  <input
                    type="number"
                    min="0"
                    value={form.custom_pcs}
                    onChange={(e) => setForm((p) => ({ ...p, custom_pcs: e.target.value }))}
                    placeholder={`${avgPreview.estFullPcs || 'PCS'}`}
                    className="w-full text-sm font-extrabold text-slate-900 outline-none bg-transparent placeholder:text-slate-400"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Size Breakdown (S, M, L, XL, XXL) */}
          {formStep === 4 && (
            <SimpleSizeBreakdownEditor
              value={form.size_breakdown}
              onChange={(next) => setForm((p) => ({ ...p, size_breakdown: next }))}
              totalPcs={avgPreview.effectivePcs}
              bilingual={bilingual}
            />
          )}

          {/* 5. Fabric Rate & Inner (અસ્તર) */}
          {formStep === 5 && (
            <>
              <div className="border border-slate-200 rounded-2xl p-3.5 sm:p-4 space-y-3 bg-white">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs font-extrabold flex items-center justify-center shrink-0">5</span>
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                    {label('Fabric Price & Astar (Inner)', 'કાપડનો ભાવ અને અસ્તર', bilingual)}
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="border border-slate-200 rounded-2xl p-3.5 space-y-2.5">
                    <h4 className="text-xs sm:text-sm font-bold text-slate-900">{label('Fabric Rate', 'કાપડનો ભાવ', bilingual)}</h4>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                        {label('Price per Meter (₹)', '૧ મીટરનો ભાવ (₹)', bilingual)}
                      </label>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={form.fabric_rate}
                        onChange={(e) => setForm((p) => ({ ...p, fabric_rate: e.target.value }))}
                        placeholder="e.g. 115"
                        className="w-full px-3 py-2 text-sm font-semibold border border-slate-200 rounded-xl outline-none focus:border-indigo-500"
                      />
                    </div>
                    <div className="flex justify-between text-xs pt-1">
                      <span className="text-slate-500">Fabric Total ({formatNum(totalMtr)} × ₹{formatNum(form.fabric_rate)})</span>
                      <strong className="text-emerald-700">{formatINR(fabricAmount)}</strong>
                    </div>
                  </div>

                  <div className="border border-slate-200 rounded-2xl p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs sm:text-sm font-bold text-slate-900">{label('Inner', 'અસ્તર', bilingual)}</h4>
                      <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-semibold">
                        <input
                          type="checkbox"
                          checked={form.has_inner}
                          onChange={(e) => setForm((p) => ({ ...p, has_inner: e.target.checked }))}
                          className="w-4 h-4 accent-indigo-600 rounded"
                        />
                        <span>Include Inner</span>
                      </label>
                    </div>
                    {form.has_inner ? (
                      <>
                        <div className="grid grid-cols-3 gap-2">
                          <div className="col-span-1">
                            <label className="block text-[10px] font-semibold text-slate-500 mb-1">Avg/PC</label>
                            <input
                              type="number"
                              step="any"
                              min="0"
                              value={form.inner_avg}
                              onChange={(e) => setForm((p) => ({ ...p, inner_avg: e.target.value }))}
                              placeholder="1.80"
                              disabled={form.inner_rate_unit === 'PER_PCS'}
                              className="w-full px-2.5 py-1.5 text-sm border border-slate-200 rounded-lg outline-none disabled:bg-slate-100"
                            />
                          </div>
                          <div className="col-span-1">
                            <label className="block text-[10px] font-semibold text-slate-500 mb-1">Rate (₹)</label>
                            <input
                              type="number"
                              step="any"
                              min="0"
                              value={form.inner_rate}
                              onChange={(e) => setForm((p) => ({ ...p, inner_rate: e.target.value }))}
                              placeholder="24"
                              className="w-full px-2.5 py-1.5 text-sm border border-slate-200 rounded-lg outline-none"
                            />
                          </div>
                          <div className="col-span-1">
                            <label className="block text-[10px] font-semibold text-slate-500 mb-1">Unit</label>
                            <select
                              value={form.inner_rate_unit}
                              onChange={(e) => setForm((p) => ({ ...p, inner_rate_unit: e.target.value }))}
                              className="w-full px-1.5 py-1.5 text-xs border border-slate-200 rounded-lg outline-none bg-white"
                            >
                              <option value="PER_MTR">/ MTR</option>
                              <option value="PER_PCS">/ PCS</option>
                            </select>
                          </div>
                        </div>
                        <div className="flex justify-between text-xs pt-1">
                          <span className="text-slate-500">Est. Inner Cost</span>
                          <strong className="text-emerald-700">{formatINR(innerAmount)}</strong>
                        </div>
                      </>
                    ) : (
                      <p className="text-xs text-slate-400 py-3">Toggle on if this design uses cotton/crepe inner (અસ્તર).</p>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                  placeholder="Optional lot quality, shrinkage, or cutting remarks..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl outline-none focus:border-indigo-500"
                />
              </div>
            </>
          )}
        </form>
      </Modal>
    </div>
  );
}
