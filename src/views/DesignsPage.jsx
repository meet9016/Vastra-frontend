'use client';

import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowDownLeft,
  Layers,
  Plus,
  Save,
  Search,
  Send,
  Trash2,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { api } from '../api';
import { Badge, EmptyState } from '../components/UI';
import { SizeBreakdownEditor, SizePills } from '../components/SizeBreakdown';
import {
  WORK_TYPE_PRESETS,
  computeSizeBreakdown,
  createDefaultSizeBreakdown,
  formatDate,
  formatINR,
  formatNum,
  label,
} from '../utils';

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
        setSizeDraft(d.size_breakdown || createDefaultSizeBreakdown(d.costing?.combined || 3.75));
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
      const computed = computeSizeBreakdown(sizeDraft, {
        totalMtr: detail.total_mtr,
        totalPcs: c.effectivePcs || 0,
        combinedAvg: c.combined || 0,
      });
      await api.updateDesign(detail.id, { size_breakdown: computed });
      onToast('Size breakdown (S–XXL) saved!');
      await onRefresh();
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setSavingSizes(false);
    }
  }

  // Detail View
  if (selectedDesignId) {
    if (loadingDetail && !detail) {
      return (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Loading design details...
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
              className="px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold cursor-pointer"
            >
              Back to Designs
            </button>
          }
        />
      );
    }

    const c = detail.costing || {};
    const draftWorkPerPc = stageDraft.reduce((acc, s) => {
      const r = Number(s.rate) || 0;
      return acc + (s.rate_unit === 'PER_MTR' ? r * (c.combined > 0 ? c.combined : 1) : r);
    }, 0);
    const liveTotalPerPc = Math.round(((c.fabric_per_pc || 0) + (c.inner_per_pc || 0) + draftWorkPerPc) * 100) / 100;

    return (
      <div className="space-y-4 sm:space-y-5">
        <button
          type="button"
          onClick={() => setSelectedDesignId(null)}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Back to All Designs
        </button>

        {/* Top Design Header + Live Costing Summary */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-6 shadow-xs space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
            <div className="space-y-1.5 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">D.No. {detail.design_no}</h1>
                <Badge tone={detail.status === 'COMPLETED' ? 'emerald' : detail.status === 'IN_WORK' ? 'amber' : 'indigo'}>
                  {detail.status === 'IN_WORK' ? 'In Work' : detail.status === 'COMPLETED' ? 'Completed' : 'Active'}
                </Badge>
                {Boolean(detail.has_inner) && <Badge tone="slate">{label('Inner', 'અસ્તર', bilingual)}</Badge>}
              </div>
              {metaDraft && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 max-w-2xl">
                  <input
                    type="text"
                    value={metaDraft.title}
                    onChange={(e) => setMetaDraft((p) => ({ ...p, title: e.target.value }))}
                    placeholder="Design title (e.g. Chanderi Suit)"
                    className="px-3 py-1.5 text-sm border border-slate-200 rounded-xl outline-none focus:border-indigo-500"
                  />
                  <select
                    value={metaDraft.status}
                    onChange={(e) => setMetaDraft((p) => ({ ...p, status: e.target.value }))}
                    className="px-3 py-1.5 text-sm border border-slate-200 rounded-xl bg-white outline-none focus:border-indigo-500"
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="IN_WORK">In Work</option>
                    <option value="COMPLETED">Completed</option>
                  </select>
                  <button
                    type="button"
                    onClick={saveMeta}
                    disabled={savingMeta}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-slate-100 text-slate-800 hover:bg-slate-200 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> {savingMeta ? 'Saving...' : 'Update Info'}
                  </button>
                </div>
              )}
            </div>

            <div className="bg-slate-900 text-white rounded-2xl p-4 min-w-[230px] shrink-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-amber-400" /> Landed Cost / Piece
              </p>
              <p className="text-3xl font-extrabold mt-1">{formatINR(liveTotalPerPc, 2)}</p>
              <div className="mt-3 pt-2.5 border-t border-white/15 space-y-1 text-xs text-slate-300">
                <div className="flex justify-between">
                  <span>Fabric ({c.combined}m × ₹{formatNum(detail.fabric_rate)})</span>
                  <span className="font-semibold text-white">{formatINR(c.fabric_per_pc, 2)}</span>
                </div>
                {Boolean(detail.has_inner) && (
                  <div className="flex justify-between">
                    <span>{label('Inner', 'અસ્તર', bilingual)}</span>
                    <span className="font-semibold text-white">{formatINR(c.inner_per_pc, 2)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Work Stages ({stageDraft.length})</span>
                  <span className="font-semibold text-amber-300">{formatINR(draftWorkPerPc, 2)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Metrics strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-3 border-t border-slate-100 text-xs">
            <div className="bg-slate-50 rounded-xl p-2.5">
              <p className="text-slate-500">Total Fabric</p>
              <p className="font-extrabold text-sm text-slate-900">{formatNum(detail.total_mtr)} MTR</p>
            </div>
            <div className="bg-slate-50 rounded-xl p-2.5">
              <p className="text-slate-500">TOP Avg</p>
              <p className="font-extrabold text-sm text-slate-900">{formatNum(detail.avg_top)} MTR</p>
            </div>
            <div className="bg-slate-50 rounded-xl p-2.5">
              <p className="text-slate-500">{label('Bottom', 'બોટમ', bilingual)}</p>
              <p className="font-extrabold text-sm text-slate-900">{formatNum(detail.avg_bottom)} MTR</p>
            </div>
            <div className="bg-slate-50 rounded-xl p-2.5">
              <p className="text-slate-500">{label('Dupatta', 'દુપટ્ટો', bilingual)}</p>
              <p className="font-extrabold text-sm text-slate-900">{formatNum(detail.avg_dupatta)} MTR</p>
            </div>
            <div className="bg-indigo-50 rounded-xl p-2.5 col-span-2 sm:col-span-1">
              <p className="text-indigo-700 font-semibold">Est. / Target PCS</p>
              <p className="font-extrabold text-sm text-indigo-900">{c.effectivePcs || 0} PCS</p>
            </div>
          </div>

          {/* Combined Color Breakdown */}
          {detail.color_totals?.length > 0 && (
            <div className="pt-2">
              <p className="text-xs font-bold text-slate-600 mb-2">Total Color-Wise Stock (All Bills)</p>
              <div className="flex flex-wrap gap-2">
                {detail.color_totals.map((ct) => (
                  <span
                    key={ct.color_name}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-800"
                  >
                    <span className="w-2.5 h-2.5 rounded-full border border-black/15" style={{ backgroundColor: ct.color_hex || '#64748b' }} />
                    {ct.color_name}: <strong>{formatNum(ct.meters)} MTR</strong>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Combined S–XXL Totals from all bills */}
          {detail.size_totals && (
            <div className="pt-2 border-t border-slate-100">
              <p className="text-xs font-bold text-slate-600 mb-2">
                {label('Total PCS Across All Bills (S, M, L, XL, XXL)', 'કુલ સાઈઝ પ્રમાણે પીસ', bilingual)}
              </p>
              <SizePills pcs={detail.size_totals} />
            </div>
          )}
        </div>

        {/* Size Calculator Card */}
        {sizeDraft && (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900">
                  {label('Size Cutting Calculator (S–XXL)', 'સાઈઝ કટિંગ ગણતરી', bilingual)}
                </h2>
                <p className="text-xs text-slate-500">Plan exact pieces by ratio or by individual MTR average per size.</p>
              </div>
              <button
                type="button"
                onClick={saveSizes}
                disabled={savingSizes}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-600 text-white text-xs font-bold hover:bg-violet-700 cursor-pointer disabled:opacity-60 shrink-0"
              >
                <Save className="w-3.5 h-3.5" /> {savingSizes ? 'Saving...' : 'Save Sizes'}
              </button>
            </div>
            <SizeBreakdownEditor
              value={sizeDraft}
              onChange={setSizeDraft}
              totalMtr={detail.total_mtr}
              totalPcs={c.effectivePcs || 0}
              combinedAvg={c.combined || 0}
              bilingual={bilingual}
            />
          </div>
        )}

        {/* Work Stages Builder (Step 2: Work 1 / Work 2 / Work 3) */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-6 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {label('Work Stages & Karigar Rates', 'વર્ક - 1 / વર્ક - 2 / વર્ક - 3', bilingual)}
              </h2>
              <p className="text-xs text-slate-500">Define default work person and rate for each stage (auto-fills in Step 2 Issue/Receive).</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={addStage}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-bold hover:bg-indigo-100 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Work Stage
              </button>
              <button
                type="button"
                onClick={saveStages}
                disabled={savingStages}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 cursor-pointer disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" /> {savingStages ? 'Saving...' : 'Save Stages'}
              </button>
            </div>
          </div>

          {stageDraft.length === 0 ? (
            <div className="text-center py-8 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-sm text-slate-500">
              No work stages yet. Click <strong>Add Work Stage</strong> to add Work - 1, Work - 2, etc.
            </div>
          ) : (
            <div className="space-y-3">
              {stageDraft.map((s, idx) => {
                const pending = Math.max(0, (Number(s.issued_qty) || 0) - (Number(s.received_qty) || 0));
                return (
                  <div key={s.id || `new-${idx}`} className="border border-slate-200 rounded-xl p-3.5 bg-slate-50/50 space-y-2.5">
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
                        <option value="">Default Worker...</option>
                        {workers.map((w) => (
                          <option key={w.id} value={w.id}>{label(w.name, w.name_gu, bilingual)}</option>
                        ))}
                      </select>
                      <input
                        list="work-type-presets"
                        type="text"
                        value={s.work_type}
                        onChange={(e) => updateStage(idx, { work_type: e.target.value })}
                        placeholder="Work type (Embroidery)"
                        className="sm:col-span-3 px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg outline-none focus:border-indigo-500"
                      />
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={s.rate}
                        onChange={(e) => updateStage(idx, { rate: e.target.value })}
                        placeholder="Rate ₹"
                        className="sm:col-span-2 px-3 py-2 text-sm font-bold bg-white border border-slate-200 rounded-lg outline-none focus:border-indigo-500"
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
                          className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="Remove stage"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {s.id && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 text-xs">
                        <div className="flex gap-3 text-slate-600">
                          <span>Issued: <strong>{formatNum(s.issued_qty)}</strong></span>
                          <span>Received: <strong className="text-emerald-700">{formatNum(s.received_qty)}</strong></span>
                          {pending > 0 && <span className="text-amber-700 font-bold">Pending: {formatNum(pending)}</span>}
                        </div>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => onQuickTx('ISSUE', detail.id, s.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-semibold cursor-pointer"
                          >
                            <Send className="w-3 h-3" /> Issue
                          </button>
                          <button
                            type="button"
                            onClick={() => onQuickTx('RECEIVE', detail.id, s.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold cursor-pointer"
                          >
                            <ArrowDownLeft className="w-3 h-3" /> {label('Receive', 'જમા', bilingual)}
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

        {/* Bills & Transactions */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">Fabric In Bills ({detail.fabric_entries?.length || 0})</h3>
            </div>
            <div className="divide-y divide-slate-100">
              {(detail.fabric_entries || []).map((e) => (
                <div key={e.id} className="px-4 py-3 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-bold text-slate-900">{e.party_name}</p>
                    <p className="text-slate-500">{formatDate(e.entry_date)} · {e.bill_no ? `#${e.bill_no}` : 'No Bill'}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-slate-900">{formatNum(e.total_mtr)} MTR</p>
                    <p className="text-emerald-700 font-semibold">{formatINR(e.fabric_amount)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">Step 2 Transactions ({detail.transactions?.length || 0})</h3>
            </div>
            <div className="divide-y divide-slate-100">
              {(detail.transactions || []).length === 0 ? (
                <p className="px-4 py-6 text-center text-xs text-slate-500">No work transactions yet for this design.</p>
              ) : (
                detail.transactions.map((t) => (
                  <div key={t.id} className="px-4 py-3 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <Badge tone={t.tx_type === 'ISSUE' ? 'indigo' : t.tx_type === 'PAYMENT' ? 'sky' : 'emerald'}>
                          {t.tx_type === 'RECEIVE' ? label('Receive', 'જમા', bilingual) : t.tx_type}
                        </Badge>
                        <span className="font-bold text-slate-900">{t.worker_name}</span>
                      </div>
                      <p className="text-slate-500 mt-0.5">{formatDate(t.tx_date)} {t.stage_name ? `· ${t.stage_name}` : ''}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-slate-900">{formatINR(t.total_amount)}</p>
                      {t.tx_type !== 'PAYMENT' && (
                        <p className="text-slate-500">{formatNum(t.qty)} {t.rate_unit === 'PER_MTR' ? 'MTR' : 'PCS'}</p>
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

  // Designs List Grid
  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            {label('Designs & Costing', 'ડિઝાઇન અને ભાવ', bilingual)}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            {label('Check total meters, set work rates (Work 1/2/3), and see 1 PCS cost.', 'કુલ મીટર, કારીગરના ભાવ (Work 1/2/3) અને ૧ પીસનો ખર્ચ જુઓ.', bilingual)}
          </p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-xs flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Design No. or title..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-indigo-500"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="sm:w-44 px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-indigo-500"
        >
          <option value="">All Status</option>
          <option value="ACTIVE">Active</option>
          <option value="IN_WORK">In Work</option>
          <option value="COMPLETED">Completed</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Layers}
          title={label('No designs yet', 'હજુ કોઈ ડિઝાઇન નથી', bilingual)}
          description={label('First add Fabric In with a Design No. It will show here automatically.', 'પહેલા "1. માલ આવ્યો" માં Design No. નાખો, અહીં આપમેળે દેખાશે.', bilingual)}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((d) => (
            <div
              key={d.id}
              onClick={() => setSelectedDesignId(d.id)}
              className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-xs hover:border-indigo-300 hover:shadow-sm transition cursor-pointer flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-lg font-extrabold text-slate-900">D.No. {d.design_no}</h2>
                      <Badge tone={d.status === 'COMPLETED' ? 'emerald' : d.status === 'IN_WORK' ? 'amber' : 'indigo'}>
                        {d.status === 'IN_WORK' ? 'In Work' : d.status === 'COMPLETED' ? 'Completed' : 'Active'}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{d.title || 'Fabric design lot'}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-400 font-semibold uppercase">Cost/PC</p>
                    <p className="text-base font-extrabold text-indigo-700">{formatINR(d.costing?.total_per_pc || 0)}</p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 mt-4 text-xs">
                  <div className="bg-slate-50 rounded-xl p-2">
                    <p className="text-slate-500">Total MTR</p>
                    <p className="font-bold text-slate-900">{formatNum(d.total_mtr)}</p>
                  </div>
                  <div className="bg-slate-50 rounded-xl p-2">
                    <p className="text-slate-500">Full Avg</p>
                    <p className="font-bold text-slate-900">{d.costing?.combined || 0}m</p>
                  </div>
                  <div className="bg-slate-50 rounded-xl p-2">
                    <p className="text-slate-500">PCS</p>
                    <p className="font-bold text-slate-900">{d.costing?.effectivePcs || 0}</p>
                  </div>
                </div>

                {(d.size_totals || d.size_breakdown?.pcs) && (
                  <div className="mt-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Sizes (S–XXL)
                    </p>
                    <SizePills pcs={d.size_totals || d.size_breakdown?.pcs} compact />
                  </div>
                )}

                {d.stages?.length > 0 && (
                  <div className="mt-3 space-y-1">
                    {d.stages.slice(0, 3).map((st) => (
                      <div key={st.id} className="flex items-center justify-between text-[11px] text-slate-600 bg-slate-50/70 px-2.5 py-1 rounded-lg">
                        <span className="font-semibold truncate">{st.stage_name}: {st.worker_name || 'Unassigned'}</span>
                        <span className="font-bold text-slate-900 shrink-0 ml-2">₹{st.rate}/{st.rate_unit === 'PER_MTR' ? 'm' : 'pc'}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
                <span className="text-slate-500">{d.bill_count} bill(s) · {Boolean(d.has_inner) ? label('With Inner', 'અસ્તર સાથે', bilingual) : 'No Inner'}</span>
                <span className="font-bold text-indigo-700">Open →</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
