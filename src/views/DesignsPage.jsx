'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Layers,
  LayoutGrid,
  List,
  Plus,
  Save,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../api';
import { Badge, EmptyState } from '../components/UI';
import { SizeBreakdownEditor, SizePills } from '../components/SizeBreakdown';
import {
  SIZE_KEYS,
  WORK_TYPE_PRESETS,
  computeSizeBreakdown,
  createDefaultSizeBreakdown,
  formatDate,
  formatINR,
  formatNum,
  label,
} from '../utils';

function statusInfo(status) {
  if (status === 'COMPLETED') return { tone: 'emerald', text: 'Completed' };
  if (status === 'IN_WORK') return { tone: 'amber', text: 'In Work' };
  return { tone: 'indigo', text: 'Active' };
}

function hasAnySize(pcs) {
  return Boolean(pcs && SIZE_KEYS.some((k) => Number(pcs[k] || 0) > 0));
}

function getWorkProgress(d) {
  const isPcs = Number(d.issued_pcs || 0) > 0;
  const issued = isPcs ? Number(d.issued_pcs || 0) : Number(d.issued_mtr || 0);
  const received = isPcs ? Number(d.received_pcs || 0) : Number(d.received_mtr || 0);
  const unit = isPcs ? 'PCS' : 'MTR';
  const pct = issued > 0 ? Math.min(100, Math.round((received / issued) * 100)) : 0;
  return { hasWork: issued > 0, issued, received, unit, pct };
}

export default function DesignsPage({
  designs,
  workers,
  bilingual,
  selectedDesignId,
  setSelectedDesignId,
  onRefresh,
  onToast,
  onQuickTx,
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [viewMode, setViewMode] = useState('grid');
  const [apiDesigns, setApiDesigns] = useState(null);

  const [detail, setDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [stageDraft, setStageDraft] = useState([]);
  const [metaDraft, setMetaDraft] = useState(null);
  const [sizeDraft, setSizeDraft] = useState(null);
  const [savingStages, setSavingStages] = useState(false);
  const [savingMeta, setSavingMeta] = useState(false);
  const [savingSizes, setSavingSizes] = useState(false);

  useEffect(() => {
    if (!selectedDesignId) {
      setDetail(null);
      return;
    }
    let cancelled = false;
    setLoadingDetail(true);
    api
      .getDesign(selectedDesignId)
      .then((d) => {
        if (cancelled) return;
        setDetail(d);
        setStageDraft(
          (d.stages || []).map((s) => ({
            id: s.id,
            stage_name: s.stage_name,
            worker_id: s.worker_id ? String(s.worker_id) : '',
            work_type: s.work_type || '',
            rate: String(s.rate ?? 0),
            rate_unit: s.rate_unit || 'PER_PCS',
            notes: s.notes || '',
            issued_qty: s.issued_qty || 0,
            received_qty: s.received_qty || 0,
          }))
        );
        setMetaDraft({
          title: d.title || '',
          status: d.status || 'ACTIVE',
          planned_pcs: d.planned_pcs ?? '',
          notes: d.notes || '',
        });
        const base = createDefaultSizeBreakdown(d.costing?.combined || 3.75);
        const existing = d.size_breakdown || base;
        const existingPcs = existing.pcs || {};
        setSizeDraft({
          ...base,
          ...existing,
          mode: 'avg',
          pcs: Object.fromEntries(
            SIZE_KEYS.map((k) => [k, Number(existingPcs[k] || 0) > 0 ? String(existingPcs[k]) : ''])
          ),
        });
      })
      .catch((err) => onToast(err.message, 'error'))
      .finally(() => !cancelled && setLoadingDetail(false));
    return () => {
      cancelled = true;
    };
  }, [selectedDesignId, designs]);

  const hasFilters = Boolean(search.trim() || statusFilter);

  useEffect(() => {
    if (!hasFilters) {
      setApiDesigns(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      api
        .getDesigns({
          search: search.trim() || undefined,
          status: statusFilter || undefined,
        })
        .then((rows) => {
          if (!cancelled) setApiDesigns(rows);
        })
        .catch((err) => {
          if (!cancelled) onToast(err.message || 'Failed to filter designs', 'error');
        });
    }, search.trim() ? 250 : 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [hasFilters, search, statusFilter, designs, onToast]);

  const filtered = hasFilters && apiDesigns !== null ? apiDesigns : designs;

  const stats = useMemo(() => {
    let active = 0;
    let inWork = 0;
    let completed = 0;
    let totalMtr = 0;
    let totalPcs = 0;
    for (const d of designs) {
      if (d.status === 'COMPLETED') completed += 1;
      else if (d.status === 'IN_WORK') inWork += 1;
      else active += 1;
      totalMtr += Number(d.total_mtr || 0);
      totalPcs += Number(d.costing?.effectivePcs || 0);
    }
    return {
      total: designs.length,
      active,
      inWork,
      completed,
      totalMtr: Math.round(totalMtr * 100) / 100,
      totalPcs: Math.round(totalPcs),
    };
  }, [designs]);

  function addStage() {
    setStageDraft((prev) => [
      ...prev,
      {
        id: null,
        stage_name: `Work - ${prev.length + 1}`,
        worker_id: '',
        work_type: '',
        rate: '',
        rate_unit: 'PER_PCS',
        notes: '',
        issued_qty: 0,
        received_qty: 0,
      },
    ]);
  }

  function updateStage(idx, patch) {
    setStageDraft((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], ...patch };
      return next;
    });
  }

  function removeStage(idx) {
    setStageDraft((prev) => prev.filter((_, i) => i !== idx));
  }

  async function saveStages() {
    if (!detail) return;
    setSavingStages(true);
    try {
      await api.saveDesignStages(
        detail.id,
        stageDraft.map((s, idx) => ({
          id: s.id || undefined,
          stage_name: s.stage_name.trim() || `Work - ${idx + 1}`,
          worker_id: s.worker_id || null,
          work_type: s.work_type.trim(),
          rate: Number(s.rate) || 0,
          rate_unit: s.rate_unit === 'PER_MTR' ? 'PER_MTR' : 'PER_PCS',
          notes: s.notes.trim(),
        }))
      );
      onToast('Work stages saved & costing updated!');
      await onRefresh();
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setSavingStages(false);
    }
  }

  async function saveMeta() {
    if (!detail || !metaDraft) return;
    setSavingMeta(true);
    try {
      await api.updateDesign(detail.id, {
        title: metaDraft.title,
        status: metaDraft.status,
        planned_pcs: metaDraft.planned_pcs === '' ? null : Number(metaDraft.planned_pcs),
        notes: metaDraft.notes,
      });
      onToast('Design details updated.');
      await onRefresh();
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setSavingMeta(false);
    }
  }

  async function saveSizes() {
    if (!detail || !sizeDraft) return;
    setSavingSizes(true);
    try {
      const c = detail.costing || {};
      const sizePcs = Object.fromEntries(
        SIZE_KEYS.map((k) => [k, Math.max(0, Math.floor(Number(sizeDraft.pcs?.[k]) || 0))])
      );
      const computed = computeSizeBreakdown(
        {
          ...sizeDraft,
          mode: 'avg',
          pcs: sizePcs,
        },
        {
          totalMtr: detail.total_mtr,
          totalPcs: c.effectivePcs || 0,
          combinedAvg: c.combined || 0,
        }
      );
      await api.updateDesign(detail.id, { size_breakdown: computed });
      onToast('Size breakdown (S–XXL) saved!');
      await onRefresh();
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setSavingSizes(false);
    }
  }

  // ==================== DETAIL VIEW ====================
  if (selectedDesignId) {
    if (loadingDetail && !detail) {
      return (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-14 text-center space-y-2.5">
          <div className="w-7 h-7 mx-auto rounded-full border-2 border-indigo-200 border-t-indigo-600 animate-spin" />
          <p className="text-sm text-slate-500 font-medium">Loading design...</p>
        </div>
      );
    }

    if (!detail) {
      return (
        <EmptyState
          icon={Layers}
          title="Design not found"
          action={
            <button
              type="button"
              onClick={() => setSelectedDesignId(null)}
              className="px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold cursor-pointer hover:bg-slate-800"
            >
              Back to Designs
            </button>
          }
        />
      );
    }

    const c = detail.costing || {};
    const status = statusInfo(detail.status);
    const draftWorkPerPc = stageDraft.reduce((acc, s) => {
      const r = Number(s.rate) || 0;
      return acc + (s.rate_unit === 'PER_MTR' ? r * (c.combined > 0 ? c.combined : 1) : r);
    }, 0);
    const liveTotalPerPc =
      Math.round(((c.fabric_per_pc || 0) + (c.inner_per_pc || 0) + draftWorkPerPc) * 100) / 100;

    return (
      <div className="space-y-4">
        {/* Back link */}
        <button
          type="button"
          onClick={() => setSelectedDesignId(null)}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900 transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          {label('All Designs', 'બધી ડિઝાઇન', bilingual)}
        </button>

        {/* Clean Summary Header */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-6 shadow-xs">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                  D.No. {detail.design_no}
                </h1>
                <Badge tone={status.tone}>{status.text}</Badge>
                {Boolean(detail.has_inner) && (
                  <Badge tone="slate">{label('Inner', 'અસ્તર', bilingual)}</Badge>
                )}
              </div>
              <p className="text-sm text-slate-500">
                {detail.title || label('Fabric design lot', 'ફેબ્રિક ડિઝાઇન', bilingual)}
                {' · '}
                <span className="font-semibold text-slate-700 tabular-nums">{formatNum(detail.total_mtr)} MTR</span>
                {' · '}
                <span className="font-semibold text-slate-700 tabular-nums">{c.effectivePcs || 0} PCS</span>
              </p>
            </div>

            <div className="flex items-center justify-between md:justify-start gap-4 bg-slate-950 text-white rounded-2xl px-4 py-3 sm:px-5 w-full md:w-auto shrink-0">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Cost / Piece
                </p>
                <p className="text-2xl font-extrabold tabular-nums leading-tight mt-0.5">
                  {formatINR(liveTotalPerPc, 2)}
                </p>
              </div>
              <div className="h-9 w-px bg-white/15" />
              <div className="text-[11px] space-y-0.5 text-slate-300 tabular-nums">
                <p>Fabric <strong className="text-white">{formatINR(c.fabric_per_pc, 0)}</strong></p>
                {Boolean(detail.has_inner) && (
                  <p>{label('Inner', 'અસ્તર', bilingual)} <strong className="text-white">{formatINR(c.inner_per_pc, 0)}</strong></p>
                )}
                <p>Work <strong className="text-amber-300">{formatINR(draftWorkPerPc, 0)}</strong></p>
              </div>
            </div>
          </div>
        </div>

        {/* Overview: Fabric Averages + Design Details */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-6 shadow-xs space-y-5">
            <div>
              <h2 className="text-sm font-bold text-slate-900 mb-3">
                {label('Fabric Averages & Qty', 'કાપડ એવરેજ અને પીસ', bilingual)}
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-slate-50 rounded-xl p-3">
                  <p className="text-[11px] text-slate-500">TOP Avg</p>
                  <p className="text-base font-extrabold text-slate-900 tabular-nums mt-0.5">
                    {formatNum(detail.avg_top)} <span className="text-xs font-medium text-slate-500">m</span>
                  </p>
                </div>
                <div className="bg-slate-50 rounded-xl p-3">
                  <p className="text-[11px] text-slate-500">{label('Bottom', 'બોટમ', bilingual)}</p>
                  <p className="text-base font-extrabold text-slate-900 tabular-nums mt-0.5">
                    {formatNum(detail.avg_bottom)} <span className="text-xs font-medium text-slate-500">m</span>
                  </p>
                </div>
                <div className="bg-slate-50 rounded-xl p-3">
                  <p className="text-[11px] text-slate-500">{label('Dupatta', 'દુપટ્ટો', bilingual)}</p>
                  <p className="text-base font-extrabold text-slate-900 tabular-nums mt-0.5">
                    {formatNum(detail.avg_dupatta)} <span className="text-xs font-medium text-slate-500">m</span>
                  </p>
                </div>
                <div className="bg-indigo-50 rounded-xl p-3">
                  <p className="text-[11px] font-semibold text-indigo-700">Full Avg</p>
                  <p className="text-base font-extrabold text-indigo-900 tabular-nums mt-0.5">
                    {formatNum(c.combined)} <span className="text-xs font-medium text-indigo-600">m</span>
                  </p>
                </div>
              </div>
            </div>

            {detail.color_totals?.length > 0 && (
              <div className="pt-4 border-t border-slate-100">
                <h3 className="text-sm font-bold text-slate-900 mb-2.5">
                  {label('Color Stock (All Bills)', 'કલર પ્રમાણે સ્ટોક', bilingual)}
                </h3>
                <div className="flex flex-wrap gap-2">
                  {detail.color_totals.map((ct) => (
                    <span
                      key={ct.color_name}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold bg-slate-50 border border-slate-200 text-slate-800"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: ct.color_hex || '#64748b' }}
                      />
                      {ct.color_name}
                      <strong className="tabular-nums">{formatNum(ct.meters)}m</strong>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Design Info Edit Card */}
          {metaDraft && (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-6 shadow-xs space-y-3.5">
              <h2 className="text-sm font-bold text-slate-900">
                {label('Design Details', 'ડિઝાઇન વિગત', bilingual)}
              </h2>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Title</label>
                <input
                  type="text"
                  value={metaDraft.title}
                  onChange={(e) => setMetaDraft((p) => ({ ...p, title: e.target.value }))}
                  placeholder="e.g. Chanderi Suit Set"
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Status</label>
                <select
                  value={metaDraft.status}
                  onChange={(e) => setMetaDraft((p) => ({ ...p, status: e.target.value }))}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-indigo-500"
                >
                  <option value="ACTIVE">Active</option>
                  <option value="IN_WORK">In Work</option>
                  <option value="COMPLETED">Completed</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={metaDraft.notes}
                  onChange={(e) => setMetaDraft((p) => ({ ...p, notes: e.target.value }))}
                  placeholder="Optional note..."
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-indigo-500 resize-none"
                />
              </div>
              <button
                type="button"
                onClick={saveMeta}
                disabled={savingMeta}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-slate-800 transition cursor-pointer disabled:opacity-60"
              >
                <CheckCircle2 className="w-4 h-4" />
                {savingMeta ? 'Saving...' : 'Save Info'}
              </button>
            </div>
          )}
        </div>

        {/* Size Cutting (S–XXL) */}
        {sizeDraft && (
          <SizeBreakdownEditor
            value={sizeDraft}
            onChange={setSizeDraft}
            totalPcs={c.effectivePcs || 0}
            bilingual={bilingual}
            headerAction={
              <button
                type="button"
                onClick={saveSizes}
                disabled={savingSizes}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-violet-600 text-white text-xs font-bold hover:bg-violet-700 transition cursor-pointer disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" /> {savingSizes ? 'Saving...' : 'Save Sizes'}
              </button>
            }
          />
        )}

        {/* Work Stages */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {label('Work Stages & Karigar Rates', 'વર્ક - 1 / વર્ક - 2 / વર્ક - 3', bilingual)}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  These rates auto-fill when you Issue or take Jama in Step 2.
                </p>
              </div>
              <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
                <button
                  type="button"
                  onClick={addStage}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-bold hover:bg-indigo-100 transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Stage
                </button>
                <button
                  type="button"
                  onClick={saveStages}
                  disabled={savingStages}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition cursor-pointer disabled:opacity-60"
                >
                  <Save className="w-3.5 h-3.5" /> {savingStages ? 'Saving...' : 'Save Stages'}
                </button>
              </div>
            </div>

            {stageDraft.length === 0 ? (
              <div className="text-center py-10 bg-slate-50 rounded-2xl border border-dashed border-slate-200 space-y-3">
                <p className="text-sm text-slate-500 font-medium">
                  No work stages yet. Add Work - 1, Work - 2, etc.
                </p>
                <button
                  type="button"
                  onClick={addStage}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add First Stage
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="hidden sm:grid sm:grid-cols-12 gap-2.5 px-3.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <span className="sm:col-span-2">Stage</span>
                  <span className="sm:col-span-3">Karigar</span>
                  <span className="sm:col-span-3">Work Type</span>
                  <span className="sm:col-span-2">Rate (₹)</span>
                  <span className="sm:col-span-2">Unit</span>
                </div>
                {stageDraft.map((s, idx) => {
                  const pending = Math.max(0, (Number(s.issued_qty) || 0) - (Number(s.received_qty) || 0));
                  return (
                    <div
                      key={s.id || `new-${idx}`}
                      className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-3"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                        <input
                          type="text"
                          value={s.stage_name}
                          onChange={(e) => updateStage(idx, { stage_name: e.target.value })}
                          placeholder={`Work - ${idx + 1}`}
                          className="sm:col-span-2 px-3 py-2 text-sm font-bold bg-white border border-slate-200 rounded-lg outline-none focus:border-indigo-500"
                        />
                        <select
                          value={s.worker_id}
                          onChange={(e) => updateStage(idx, { worker_id: e.target.value })}
                          className="sm:col-span-3 px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg outline-none focus:border-indigo-500"
                        >
                          <option value="">Select Karigar...</option>
                          {workers.map((w) => (
                            <option key={w.id} value={w.id}>
                              {label(w.name, w.name_gu, bilingual)}
                            </option>
                          ))}
                        </select>
                        <input
                          list="work-type-presets"
                          type="text"
                          value={s.work_type}
                          onChange={(e) => updateStage(idx, { work_type: e.target.value })}
                          placeholder="e.g. Embroidery"
                          className="sm:col-span-3 px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg outline-none focus:border-indigo-500"
                        />
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={s.rate}
                          onChange={(e) => updateStage(idx, { rate: e.target.value })}
                          placeholder="Rate ₹"
                          className="sm:col-span-2 px-3 py-2 text-sm font-bold bg-white border border-slate-200 rounded-lg outline-none focus:border-indigo-500 tabular-nums"
                        />
                        <div className="sm:col-span-2 flex items-center gap-1.5">
                          <select
                            value={s.rate_unit}
                            onChange={(e) => updateStage(idx, { rate_unit: e.target.value })}
                            className="flex-1 px-2 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-lg outline-none"
                          >
                            <option value="PER_PCS">/ PCS</option>
                            <option value="PER_MTR">/ MTR</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => removeStage(idx)}
                            className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                            title="Remove stage"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {s.id && (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2.5 border-t border-slate-200/70 text-xs">
                          <div className="flex flex-wrap gap-3 text-slate-600 tabular-nums">
                            <span>Issued: <strong className="text-slate-900">{formatNum(s.issued_qty)}</strong></span>
                            <span>Jama: <strong className="text-emerald-700">{formatNum(s.received_qty)}</strong></span>
                            {pending > 0 && (
                              <span className="text-amber-700 font-bold">Pending: {formatNum(pending)}</span>
                            )}
                          </div>
                          <div className="grid grid-cols-2 sm:flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => onQuickTx('ISSUE', detail.id, s.id)}
                              className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 cursor-pointer"
                            >
                              <Send className="w-3 h-3" /> Issue
                            </button>
                            <button
                              type="button"
                              onClick={() => onQuickTx('RECEIVE', detail.id, s.id)}
                              className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 cursor-pointer"
                            >
                              <ArrowDownLeft className="w-3 h-3" /> {label('Jama', 'જમા', bilingual)}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
                <datalist id="work-type-presets">
                  {WORK_TYPE_PRESETS.map((t) => (
                    <option key={t} value={t} />
                  ))}
                </datalist>
              </div>
            )}
        </div>

        {/* Bills & Entries */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Fabric In Bills</h3>
                <Badge tone="slate">{detail.fabric_entries?.length || 0}</Badge>
              </div>
              <div className="divide-y divide-slate-100">
                {(detail.fabric_entries || []).length === 0 ? (
                  <p className="px-4 py-10 text-center text-xs text-slate-500">No Fabric In bills yet.</p>
                ) : (
                  detail.fabric_entries.map((e) => (
                    <div key={e.id} className="px-4 py-3 flex items-center justify-between gap-2 text-xs hover:bg-slate-50">
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">{e.party_name}</p>
                        <p className="text-slate-500 mt-0.5">
                          {formatDate(e.entry_date)} · {e.bill_no ? `#${e.bill_no}` : 'No Bill'}
                        </p>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <p className="font-bold text-slate-900">{formatNum(e.total_mtr)} MTR</p>
                        <p className="text-emerald-700 font-semibold">{formatINR(e.fabric_amount)}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Issue &amp; Jama Entries</h3>
                <Badge tone="slate">{detail.transactions?.length || 0}</Badge>
              </div>
              <div className="divide-y divide-slate-100">
                {(detail.transactions || []).length === 0 ? (
                  <p className="px-4 py-10 text-center text-xs text-slate-500">No work entries yet.</p>
                ) : (
                  detail.transactions.map((t) => (
                    <div key={t.id} className="px-4 py-3 flex items-center justify-between gap-2 text-xs hover:bg-slate-50">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <Badge tone={t.tx_type === 'ISSUE' ? 'indigo' : t.tx_type === 'PAYMENT' ? 'sky' : 'emerald'}>
                            {t.tx_type === 'RECEIVE' ? label('Jama', 'જમા', bilingual) : t.tx_type}
                          </Badge>
                          <span className="font-bold text-slate-900 truncate">{t.worker_name}</span>
                        </div>
                        <p className="text-slate-500 mt-0.5">
                          {formatDate(t.tx_date)}
                          {t.stage_name ? ` · ${t.stage_name}` : ''}
                        </p>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <p className="font-bold text-slate-900">{formatINR(t.total_amount)}</p>
                        {t.tx_type !== 'PAYMENT' && (
                          <p className="text-slate-500">
                            {formatNum(t.qty)} {t.rate_unit === 'PER_MTR' ? 'MTR' : 'PCS'}
                          </p>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
        </div>
      </div>
    );
  }

  // ==================== ALL DESIGNS LIST VIEW ====================
  const statusTabs = [
    { id: '', text: 'All', count: stats.total },
    { id: 'ACTIVE', text: 'Active', count: stats.active },
    { id: 'IN_WORK', text: 'In Work', count: stats.inWork },
    { id: 'COMPLETED', text: 'Completed', count: stats.completed },
  ];

  return (
    <div className="space-y-4">
      {/* Header + Compact Inline Totals */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            {label('All Designs', 'બધી ડિઝાઇન', bilingual)}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            {label(
              'Tap any design to manage work rates, sizes & bills.',
              'કોઈ પણ ડિઝાઇન ખોલીને ભાવ, સાઈઝ અને બિલ મેનેજ કરો.',
              bilingual
            )}
          </p>
        </div>

        <div className="flex items-center justify-between sm:justify-start gap-3 sm:gap-4 text-xs text-slate-600 tabular-nums bg-white border border-slate-200/80 rounded-xl px-3.5 py-2 shadow-xs w-full sm:w-auto">
          <span>
            <strong className="text-slate-900">{stats.total}</strong> Designs
          </span>
          <span className="h-3.5 w-px bg-slate-200" />
          <span>
            <strong className="text-slate-900">{formatNum(stats.totalMtr)}</strong> MTR
          </span>
          <span className="h-3.5 w-px bg-slate-200" />
          <span>
            <strong className="text-indigo-700">{formatNum(stats.totalPcs, 0)}</strong> PCS
          </span>
        </div>
      </div>

      {/* Search + Status Filter + View Toggle */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-3 shadow-xs flex flex-col lg:flex-row lg:items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search D.No. or design name..."
            className="w-full pl-9 pr-9 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-indigo-500 transition"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded text-slate-400 hover:text-slate-700 cursor-pointer"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5 lg:pb-0">
            {statusTabs.map((t) => {
              const active = statusFilter === t.id;
              return (
                <button
                  key={t.id || 'ALL'}
                  type="button"
                  onClick={() => setStatusFilter(t.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {t.text}
                  <span
                    className={`text-[10px] tabular-nums ${
                      active ? 'text-slate-300' : 'text-slate-400'
                    }`}
                  >
                    {t.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="hidden sm:flex items-center bg-slate-100 rounded-xl p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-lg transition cursor-pointer ${
                viewMode === 'grid' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
              }`}
              title="Card view"
              aria-label="Card view"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-lg transition cursor-pointer ${
                viewMode === 'table' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
              }`}
              title="List view"
              aria-label="List view"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={Layers}
          title={hasFilters ? 'No matching designs' : label('No designs yet', 'હજુ કોઈ ડિઝાઇન નથી', bilingual)}
          description={
            hasFilters
              ? 'Try another search or switch the status filter.'
              : label(
                  'Add Fabric In with a Design No. and it will appear here automatically.',
                  'પહેલા "1. માલ આવ્યો" માં Design No. નાખો, અહીં આપમેળે દેખાશે.',
                  bilingual
                )
          }
          action={
            hasFilters ? (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setStatusFilter('');
                }}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 cursor-pointer"
              >
                Clear Filters
              </button>
            ) : null
          }
        />
      ) : viewMode === 'table' ? (
        /* Clean Table View */
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <tr>
                  <th className="text-left px-4 py-3">Design</th>
                  <th className="text-left px-4 py-3">Status</th>
                  <th className="text-right px-4 py-3">Fabric</th>
                  <th className="text-right px-4 py-3">Avg</th>
                  <th className="text-right px-4 py-3">PCS</th>
                  <th className="text-left px-4 py-3">Sizes</th>
                  <th className="text-right px-4 py-3">Cost / PC</th>
                  <th className="w-10 px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((d) => {
                  const st = statusInfo(d.status);
                  const sizes = hasAnySize(d.size_totals)
                    ? d.size_totals
                    : hasAnySize(d.size_breakdown?.pcs)
                      ? d.size_breakdown.pcs
                      : null;
                  return (
                    <tr
                      key={d.id}
                      onClick={() => setSelectedDesignId(d.id)}
                      className="hover:bg-indigo-50/30 transition cursor-pointer group"
                    >
                      <td className="px-4 py-3">
                        <p className="font-extrabold text-slate-900 group-hover:text-indigo-700 transition-colors">
                          D.No. {d.design_no}
                        </p>
                        <p className="text-xs text-slate-500 truncate max-w-[200px]">
                          {d.title || `${d.bill_count} bill(s) · ${d.stages?.length || 0} stage(s)`}
                        </p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <Badge tone={st.tone}>{st.text}</Badge>
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-slate-900 whitespace-nowrap tabular-nums">
                        {formatNum(d.total_mtr)} MTR
                      </td>
                      <td className="px-4 py-3 text-right text-slate-600 whitespace-nowrap tabular-nums">
                        {d.costing?.combined || 0}m
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-slate-900 whitespace-nowrap tabular-nums">
                        {d.costing?.effectivePcs || 0}
                      </td>
                      <td className="px-4 py-3">
                        {sizes ? <SizePills pcs={sizes} compact /> : <span className="text-xs text-slate-300">—</span>}
                      </td>
                      <td className="px-4 py-3 text-right font-extrabold text-indigo-700 whitespace-nowrap tabular-nums">
                        {formatINR(d.costing?.total_per_pc || 0)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-indigo-600 inline transition-transform group-hover:translate-x-0.5" />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Clean Card Grid View */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {filtered.map((d) => {
            const st = statusInfo(d.status);
            const prog = getWorkProgress(d);
            const sizes = hasAnySize(d.size_totals)
              ? d.size_totals
              : hasAnySize(d.size_breakdown?.pcs)
                ? d.size_breakdown.pcs
                : null;

            return (
              <button
                key={d.id}
                type="button"
                onClick={() => setSelectedDesignId(d.id)}
                className="group w-full text-left bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-xs hover:border-indigo-300 hover:shadow-md transition-all cursor-pointer flex flex-col justify-between gap-3.5"
              >
                <div className="space-y-3">
                  {/* Top Row: D.No. + Cost */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-lg font-extrabold text-slate-900 group-hover:text-indigo-700 transition-colors">
                          D.No. {d.design_no}
                        </h2>
                        <Badge tone={st.tone}>{st.text}</Badge>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        {d.title || label('Fabric design lot', 'ફેબ્રિક ડિઝાઇન', bilingual)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Cost/PC
                      </p>
                      <p className="text-base font-extrabold text-indigo-700 tabular-nums leading-tight">
                        {formatINR(d.costing?.total_per_pc || 0)}
                      </p>
                    </div>
                  </div>

                  {/* Clean 3-Stat Row */}
                  <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 text-xs tabular-nums">
                    <div>
                      <p className="text-slate-400 font-medium">Fabric</p>
                      <p className="font-extrabold text-slate-900 mt-0.5">{formatNum(d.total_mtr)}m</p>
                    </div>
                    <div>
                      <p className="text-slate-400 font-medium">Full Avg</p>
                      <p className="font-extrabold text-slate-900 mt-0.5">{d.costing?.combined || 0}m</p>
                    </div>
                    <div>
                      <p className="text-slate-400 font-medium">PCS</p>
                      <p className="font-extrabold text-slate-900 mt-0.5">{d.costing?.effectivePcs || 0}</p>
                    </div>
                  </div>

                  {/* Optional Sizes */}
                  {sizes && <SizePills pcs={sizes} compact />}

                  {/* Optional Work Progress */}
                  {prog.hasWork && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] tabular-nums">
                        <span className="text-slate-500 font-medium">
                          Jama {formatNum(prog.received)} / {formatNum(prog.issued)} {prog.unit}
                        </span>
                        <span className="font-bold text-slate-700">{prog.pct}%</span>
                      </div>
                      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${prog.pct >= 100 ? 'bg-emerald-500' : 'bg-indigo-500'}`}
                          style={{ width: `${prog.pct}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Footer */}
                <div className="flex items-center justify-between pt-2.5 border-t border-slate-100 text-xs text-slate-500">
                  <span>
                    {d.bill_count} bill(s) · {d.stages?.length || 0} stage(s)
                    {Boolean(d.has_inner) ? ` · ${label('Inner', 'અસ્તર', bilingual)}` : ''}
                  </span>
                  <span className="inline-flex items-center gap-0.5 font-bold text-indigo-700">
                    Open
                    <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
