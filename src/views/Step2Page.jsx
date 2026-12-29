'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  Edit3,
  Printer,
  Search,
  Send,
  Trash2,
  ClipboardList,
} from 'lucide-react';
import { api, API_BASE_URL } from '../api';
import { Badge, ConfirmDeleteModal, EmptyState, Modal } from '../components/UI';
import { formatDate, formatINR, formatNum, label, todayISO } from '../utils';

function emptyTx(type = 'ISSUE', defaultDesignId = '') {
  return {
    id: null,
    tx_date: todayISO(),
    tx_type: type,
    challan_no: '',
    design_id: defaultDesignId ? String(defaultDesignId) : '',
    stage_id: '',
    worker_id: '',
    worker_name_new: '',
    rate_unit: 'PER_PCS',
    qty: '',
    damage_qty: '',
    rate: '',
    color_note: '',
    notes: '',
  };
}

export default function Step2Page({
  transactions,
  designs,
  workers,
  bilingual,
  txModalState,
  setTxModalState,
  onRefresh,
  onToast,
  onPrintSlip,
}) {
  const [tab, setTab] = useState('ALL');
  const [search, setSearch] = useState('');
  const [designFilter, setDesignFilter] = useState('');
  const [workerFilter, setWorkerFilter] = useState('');
  const [apiTransactions, setApiTransactions] = useState(null);
  const [form, setForm] = useState(() => emptyTx('ISSUE'));
  const [addingWorker, setAddingWorker] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const hasFilters = Boolean(tab !== 'ALL' || search.trim() || designFilter || workerFilter);

  useEffect(() => {
    if (!hasFilters) {
      setApiTransactions(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      api
        .getTransactions({
          tx_type: tab !== 'ALL' ? tab : undefined,
          design_id: designFilter || undefined,
          worker_id: workerFilter || undefined,
          search: search.trim() || undefined,
        })
        .then((rows) => {
          if (!cancelled) setApiTransactions(rows);
        })
        .catch((err) => {
          if (!cancelled) onToast(err.message || 'Failed to filter transactions', 'error');
        });
    }, search.trim() ? 250 : 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [hasFilters, tab, search, designFilter, workerFilter, transactions, onToast]);

  // Sync external quick-action trigger (from Dashboard / Design Detail)
  const isModalOpen = Boolean(txModalState?.open);

  function openModal(type = 'ISSUE', existing = null, presetDesignId = '', presetStageId = '') {
    setAddingWorker(false);
    if (existing) {
      setForm({
        id: existing.id,
        tx_date: existing.tx_date || todayISO(),
        tx_type: existing.tx_type,
        challan_no: existing.challan_no || '',
        design_id: existing.design_id ? String(existing.design_id) : '',
        stage_id: existing.stage_id ? String(existing.stage_id) : '',
        worker_id: String(existing.worker_id || ''),
        worker_name_new: '',
        rate_unit: existing.rate_unit === 'PER_MTR' ? 'PER_MTR' : 'PER_PCS',
        qty: existing.qty ? String(existing.qty) : '',
        damage_qty: existing.damage_qty ? String(existing.damage_qty) : '',
        rate: existing.rate ? String(existing.rate) : '',
        color_note: existing.color_note || '',
        notes: existing.notes || '',
      });
    } else {
      const next = emptyTx(type, presetDesignId);
      const designObj = designs.find((d) => String(d.id) === String(presetDesignId));
      const stageObj = designObj?.stages?.find((s) => String(s.id) === String(presetStageId));
      if (stageObj) {
        next.stage_id = String(stageObj.id);
        next.worker_id = stageObj.worker_id ? String(stageObj.worker_id) : '';
        next.rate = stageObj.rate ? String(stageObj.rate) : '';
        next.rate_unit = stageObj.rate_unit || 'PER_PCS';
      }
      setForm(next);
    }
    setTxModalState({ open: true, key: Date.now() });
  }

  // Sync external quick-action trigger (from Dashboard / Design Detail) cleanly in an effect
  useEffect(() => {
    if (txModalState?.open && txModalState?.initType && !txModalState?.applied) {
      const presetDesign = txModalState.presetDesignId || '';
      const presetStage = txModalState.presetStageId || '';
      const init = emptyTx(txModalState.initType, presetDesign);
      const designObj = designs.find((d) => String(d.id) === String(presetDesign));
      const stageObj = designObj?.stages?.find((s) => String(s.id) === String(presetStage));
      if (stageObj) {
        init.stage_id = String(stageObj.id);
        init.worker_id = stageObj.worker_id ? String(stageObj.worker_id) : '';
        init.rate = stageObj.rate ? String(stageObj.rate) : '';
        init.rate_unit = stageObj.rate_unit || 'PER_PCS';
      }
      setForm(init);
      setAddingWorker(false);
      setTxModalState({ open: true, applied: true });
    }
  }, [txModalState, designs, setTxModalState]);

  const activeForm = form;
  const selectedDesign = designs.find((d) => String(d.id) === String(activeForm.design_id));

  const filtered = useMemo(() => {
    const source = hasFilters && apiTransactions !== null ? apiTransactions : transactions;
    return source.filter((t) => t.tx_type !== 'PAYMENT');
  }, [hasFilters, apiTransactions, transactions]);

  const summary = useMemo(() => {
    let issuedPcs = 0;
    let receivedPcs = 0;
    let issuedMtr = 0;
    let receivedMtr = 0;
    let receivedAmount = 0;
    let issuedAmount = 0;
    for (const t of filtered) {
      if (t.tx_type === 'ISSUE' && t.rate_unit === 'PER_PCS') issuedPcs += Number(t.qty || 0);
      if (t.tx_type === 'RECEIVE' && t.rate_unit === 'PER_PCS') receivedPcs += Number(t.qty || 0);
      if (t.tx_type === 'ISSUE' && t.rate_unit === 'PER_MTR') issuedMtr += Number(t.qty || 0);
      if (t.tx_type === 'RECEIVE' && t.rate_unit === 'PER_MTR') receivedMtr += Number(t.qty || 0);
      if (t.tx_type === 'ISSUE') issuedAmount += Number(t.total_amount || 0);
      if (t.tx_type === 'RECEIVE') receivedAmount += Number(t.total_amount || 0);
    }
    return {
      issuedPcs,
      receivedPcs,
      pendingPcs: Math.round((issuedPcs - receivedPcs) * 100) / 100,
      issuedMtr,
      receivedMtr,
      pendingMtr: Math.round((issuedMtr - receivedMtr) * 100) / 100,
      issuedAmount,
      receivedAmount,
    };
  }, [filtered]);

  function applyStage(stage) {
    setForm((prev) => ({
      ...prev,
      stage_id: String(stage.id),
      worker_id: stage.worker_id ? String(stage.worker_id) : prev.worker_id,
      rate: stage.rate ? String(stage.rate) : prev.rate,
      rate_unit: stage.rate_unit || prev.rate_unit,
    }));
  }

  function handleWorkerChange(wId) {
    const w = workers.find((x) => String(x.id) === String(wId));
    setForm((prev) => ({
      ...prev,
      worker_id: wId,
      rate: prev.rate || (w?.default_rate ? String(w.default_rate) : ''),
      rate_unit: prev.stage_id ? prev.rate_unit : (w?.default_rate_unit || prev.rate_unit),
    }));
  }

  const computedTotal =
    Math.round(Math.max(0, Number(activeForm.qty) || 0) * Math.max(0, Number(activeForm.rate) || 0) * 100) / 100;

  const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
  const activeUnitLabel = activeForm.rate_unit === 'PER_MTR' ? 'MTR' : 'PCS';

  const receivePool = useMemo(() => {
    if (activeForm.tx_type !== 'RECEIVE' || addingWorker || !activeForm.worker_id) return null;
    const workerId = String(activeForm.worker_id);
    const designId = activeForm.design_id ? String(activeForm.design_id) : '';
    const stageId = activeForm.stage_id ? String(activeForm.stage_id) : '';
    const unit = activeForm.rate_unit;

    let issued = 0;
    let received = 0;
    for (const t of transactions) {
      if (t.tx_type !== 'ISSUE' && t.tx_type !== 'RECEIVE') continue;
      if (activeForm.id && String(t.id) === String(activeForm.id)) continue;
      if (String(t.worker_id || '') !== workerId) continue;
      if (String(t.design_id || '') !== designId) continue;
      if (String(t.stage_id || '') !== stageId) continue;
      if (t.rate_unit !== unit) continue;
      if (t.tx_type === 'ISSUE') issued += Number(t.qty || 0);
      if (t.tx_type === 'RECEIVE') received += Number(t.qty || 0);
    }
    issued = round2(issued);
    received = round2(received);
    const available = round2(Math.max(0, issued - received));
    return { issued, received, available };
  }, [activeForm.tx_type, activeForm.worker_id, activeForm.design_id, activeForm.stage_id, activeForm.rate_unit, activeForm.id, addingWorker, transactions]);

  const issueEditCheck = useMemo(() => {
    if (!activeForm.id) return null;
    const existing = transactions.find((t) => String(t.id) === String(activeForm.id));
    if (!existing || existing.tx_type !== 'ISSUE') return null;

    const oldWorkerId = String(existing.worker_id || '');
    const oldDesignId = existing.design_id ? String(existing.design_id) : '';
    const oldStageId = existing.stage_id ? String(existing.stage_id) : '';
    const oldUnit = existing.rate_unit;

    let otherIssued = 0;
    let received = 0;
    for (const t of transactions) {
      if (t.tx_type !== 'ISSUE' && t.tx_type !== 'RECEIVE') continue;
      if (String(t.id) === String(existing.id)) continue;
      if (String(t.worker_id || '') !== oldWorkerId) continue;
      if (String(t.design_id || '') !== oldDesignId) continue;
      if (String(t.stage_id || '') !== oldStageId) continue;
      if (t.rate_unit !== oldUnit) continue;
      if (t.tx_type === 'ISSUE') otherIssued += Number(t.qty || 0);
      if (t.tx_type === 'RECEIVE') received += Number(t.qty || 0);
    }
    otherIssued = round2(otherIssued);
    received = round2(received);
    const samePool =
      activeForm.tx_type === 'ISSUE' &&
      !addingWorker &&
      String(activeForm.worker_id || '') === oldWorkerId &&
      String(activeForm.design_id || '') === oldDesignId &&
      String(activeForm.stage_id || '') === oldStageId &&
      activeForm.rate_unit === oldUnit;
    const enteredQty = round2(Math.max(0, Number(activeForm.qty) || 0));
    const newIssuedInOldPool = round2(otherIssued + (samePool ? enteredQty : 0));
    const exceeded = newIssuedInOldPool < received;
    const minRequired = round2(Math.max(0, received - otherIssued));
    return {
      received,
      newIssuedInOldPool,
      minRequired,
      exceeded,
      unitLabel: oldUnit === 'PER_MTR' ? 'MTR' : 'PCS',
    };
  }, [activeForm.id, activeForm.tx_type, activeForm.worker_id, activeForm.design_id, activeForm.stage_id, activeForm.rate_unit, activeForm.qty, addingWorker, transactions]);

  const enteredQtyNum = round2(Math.max(0, Number(activeForm.qty) || 0));
  const receiveQtyBlocked =
    activeForm.tx_type === 'RECEIVE' &&
    (addingWorker || (receivePool !== null && (receivePool.issued <= 0 || enteredQtyNum > receivePool.available)));
  const issueEditBlocked = Boolean(issueEditCheck?.exceeded);
  const qtyValidationError = (() => {
    if (activeForm.tx_type === 'RECEIVE') {
      if (addingWorker) {
        return label(
          'New worker has no issued work yet. Issue work first before adding Jama.',
          'નવા કારીગરને હજી કામ આપ્યું નથી. પહેલા કામ આપો (Issue), પછી જમા કરો.',
          bilingual
        );
      }
      if (receivePool && receivePool.issued <= 0) {
        return label(
          `No work issued yet for this selection (0 ${activeUnitLabel} issued).`,
          `આ પસંદગી માટે હજી કોઈ કામ આપ્યું નથી (0 ${activeUnitLabel} આપ્યું છે).`,
          bilingual
        );
      }
      if (receivePool && enteredQtyNum > receivePool.available) {
        return label(
          `Cannot receive more than issued! Only ${formatNum(receivePool.available)} ${activeUnitLabel} pending.`,
          `આપ્યા કરતાં વધુ જમા ન થઈ શકે! ફક્ત ${formatNum(receivePool.available)} ${activeUnitLabel} બાકી છે.`,
          bilingual
        );
      }
    }
    if (issueEditCheck?.exceeded) {
      return label(
        `Cannot reduce/change: ${formatNum(issueEditCheck.received)} ${issueEditCheck.unitLabel} already received (Jama). Minimum required: ${formatNum(issueEditCheck.minRequired)}.`,
        `ઓછું ન થઈ શકે: ${formatNum(issueEditCheck.received)} ${issueEditCheck.unitLabel} પહેલાથી જમા છે. ઓછામાં ઓછું ${formatNum(issueEditCheck.minRequired)} હોવું જોઈએ.`,
        bilingual
      );
    }
    return '';
  })();

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      if (qtyValidationError) {
        onToast(qtyValidationError, 'error');
        setSaving(false);
        return;
      }

      let workerId = activeForm.worker_id || null;
      if (addingWorker) {
        if (!activeForm.worker_name_new.trim()) {
          onToast('Enter the new Work Person name.', 'error');
          setSaving(false);
          return;
        }
        const created = await api.createWorker({
          name: activeForm.worker_name_new.trim(),
          default_rate: Number(activeForm.rate) || 0,
          default_rate_unit: activeForm.rate_unit,
        });
        workerId = created.id;
      }

      if (!workerId) {
        onToast('Select a Work Person.', 'error');
        setSaving(false);
        return;
      }
      if ((Number(activeForm.qty) || 0) <= 0) {
        onToast('Enter a valid quantity greater than 0.', 'error');
        setSaving(false);
        return;
      }

      const payload = {
        tx_date: activeForm.tx_date,
        tx_type: activeForm.tx_type,
        challan_no: activeForm.challan_no.trim(),
        design_id: activeForm.design_id || null,
        stage_id: activeForm.stage_id || null,
        worker_id: workerId,
        rate_unit: activeForm.rate_unit,
        qty: Number(activeForm.qty) || 0,
        damage_qty: activeForm.tx_type === 'RECEIVE' ? Number(activeForm.damage_qty) || 0 : 0,
        rate: Number(activeForm.rate) || 0,
        total_amount: computedTotal,
        color_note: activeForm.color_note.trim(),
        notes: activeForm.notes.trim(),
      };

      if (activeForm.id) {
        await api.updateTransaction(activeForm.id, payload);
        onToast('Entry updated.');
      } else {
        await api.createTransaction(payload);
        onToast(
          activeForm.tx_type === 'ISSUE'
            ? 'Work issued successfully.'
            : 'Receive (જમા) entry recorded.'
        );
      }
      setTxModalState({ open: false, applied: false });
      await onRefresh();
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  function handleDelete(t) {
    setDeleteTarget(t);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteTransaction(deleteTarget.id);
      setDeleteTarget(null);
      onToast('Transaction deleted.');
      await onRefresh();
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setDeleting(false);
    }
  }

  function printChallan(t) {
    onPrintSlip({
      title: t.tx_type === 'ISSUE' ? 'Issue Challan' : 'Receive / Jama Slip',
      content: (
        <div className="space-y-4 text-sm">
          <div className="flex items-start justify-between border-b border-slate-200 pb-3">
            <div>
              <h3 className="text-lg font-extrabold tracking-tight">VastraFlow</h3>
              <p className="text-xs text-slate-500">
                Step 2 · {t.tx_type === 'ISSUE' ? 'Work Issue Challan (આપ્યું)' : 'Work Receive / Jama (જમા)'}
              </p>
            </div>
            <div className="text-right text-xs">
              <p className="font-bold">Date: {formatDate(t.tx_date)}</p>
              <p className="text-slate-600">Challan: {t.challan_no || `#${t.id}`}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 rounded-lg p-3">
            <div>
              <p className="text-slate-500">Work Person (કારીગર)</p>
              <p className="font-bold text-sm text-slate-900">{t.worker_name} {t.worker_name_gu ? `(${t.worker_name_gu})` : ''}</p>
            </div>
            <div className="text-right">
              <p className="text-slate-500">Design No. (D.No.)</p>
              <p className="font-bold text-sm text-indigo-700">{t.design_no ? `D.No. ${t.design_no}` : 'General'}</p>
              {t.stage_name && <p className="text-slate-600">{t.stage_name} {t.work_type ? `· ${t.work_type}` : ''}</p>}
            </div>
          </div>

          <table className="w-full text-xs border border-slate-200 rounded-lg overflow-hidden">
            <thead className="bg-slate-100">
              <tr>
                <th className="text-left px-3 py-2 font-semibold">Qty</th>
                <th className="text-left px-3 py-2 font-semibold">Unit</th>
                <th className="text-right px-3 py-2 font-semibold">Rate</th>
                <th className="text-right px-3 py-2 font-semibold">Total</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="px-3 py-2 font-bold">
                  {formatNum(t.qty)}
                  {t.damage_qty > 0 ? <span className="text-rose-600 font-normal"> (Dmg: {formatNum(t.damage_qty)})</span> : null}
                </td>
                <td className="px-3 py-2">{t.rate_unit === 'PER_MTR' ? 'Per MTR' : 'Per PCS'}</td>
                <td className="px-3 py-2 text-right">{formatINR(t.rate, 2)}</td>
                <td className="px-3 py-2 text-right font-extrabold">{formatINR(t.total_amount)}</td>
              </tr>
            </tbody>
          </table>

          {t.color_note && <p className="text-xs text-slate-600"><strong>Colors:</strong> {t.color_note}</p>}
          {t.notes && <p className="text-xs text-slate-500 italic">Notes: {t.notes}</p>}

          <div className="grid grid-cols-2 gap-8 pt-8 text-xs text-slate-500">
            <div className="border-t border-slate-300 pt-1 text-center">Authorized Sign</div>
            <div className="border-t border-slate-300 pt-1 text-center">Work Person Sign</div>
          </div>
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
            {label('Step 2 · Karigar Work', 'સ્ટેપ ૨ · કારીગરનું કામ', bilingual)}
          </p>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            {label('Issue & Jama', 'કામ આપ્યું / જમા લીધું', bilingual)}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            {label('Pick Design → Karigar → PCS or MTR → Qty & Rate.', 'ડિઝાઇન → કારીગર → પીસ/મીટર → નંગ અને ભાવ પસંદ કરો.', bilingual)}
          </p>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
          <a
            href={`${API_BASE_URL}/transactions/export/csv`}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs sm:text-sm font-semibold hover:bg-slate-50"
          >
            <Download className="w-4 h-4" /> CSV
          </a>
          <button
            type="button"
            onClick={() => openModal('ISSUE')}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs sm:text-sm font-bold hover:bg-indigo-700 cursor-pointer whitespace-nowrap"
          >
            <Send className="w-4 h-4" /> {label('Give Work', 'આપ્યું', bilingual)}
          </button>
          <button
            type="button"
            onClick={() => openModal('RECEIVE')}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-bold hover:bg-emerald-700 cursor-pointer whitespace-nowrap"
          >
            <ArrowDownLeft className="w-4 h-4" /> {label('Take Back', 'જમા લો', bilingual)}
          </button>
        </div>
      </div>

      {/* Tabs + Filters */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 sm:p-4 shadow-xs space-y-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {[
            { id: 'ALL', text: 'All Entries' },
            { id: 'ISSUE', text: label('Issue', 'આપ્યું', bilingual) },
            { id: 'RECEIVE', text: label('Receive', 'જમા', bilingual) },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition cursor-pointer ${
                tab === t.id
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {t.text}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search D.No, worker, challan..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-indigo-500"
            />
          </div>
          <select
            value={designFilter}
            onChange={(e) => setDesignFilter(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-indigo-500"
          >
            <option value="">All Designs (D.No.)</option>
            {designs.map((d) => (
              <option key={d.id} value={d.id}>D.No. {d.design_no}</option>
            ))}
          </select>
          <select
            value={workerFilter}
            onChange={(e) => setWorkerFilter(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-indigo-500"
          >
            <option value="">All Work Persons</option>
            {workers.map((w) => (
              <option key={w.id} value={w.id}>{label(w.name, w.name_gu, bilingual)}</option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-100 text-xs">
          <div>
            <span className="text-slate-500">PCS Pending:</span>{' '}
            <strong className="text-amber-700">{formatNum(summary.pendingPcs)}</strong>
          </div>
          <div>
            <span className="text-slate-500">MTR Pending:</span>{' '}
            <strong className="text-indigo-700">{formatNum(summary.pendingMtr)}</strong>
          </div>
          <div>
            <span className="text-slate-500">Issued Value:</span>{' '}
            <strong className="text-slate-900">{formatINR(summary.issuedAmount)}</strong>
          </div>
          <div className="sm:text-right">
            <span className="text-slate-500">Jama Value:</span>{' '}
            <strong className="text-emerald-700">{formatINR(summary.receivedAmount)}</strong>
          </div>
        </div>
      </div>

      {/* Records */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No Step 2 entries found"
          description="Issue work to a karigar or record a Receive / Jama entry."
          action={
            <button
              type="button"
              onClick={() => openModal('ISSUE')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 cursor-pointer"
            >
              <Send className="w-4 h-4" /> Issue Work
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
                    <th className="text-left px-4 py-3">Date / Challan</th>
                    <th className="text-left px-4 py-3">Type</th>
                    <th className="text-left px-4 py-3">D.No. / Stage</th>
                    <th className="text-left px-4 py-3">{label('Work Person', 'કારીગર', bilingual)}</th>
                    <th className="text-right px-4 py-3">Qty & Unit</th>
                    <th className="text-right px-4 py-3">Rate</th>
                    <th className="text-right px-4 py-3">Total</th>
                    <th className="text-right px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50/60 transition">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className="font-semibold text-slate-900">{formatDate(t.tx_date)}</p>
                        <p className="text-xs text-slate-500">{t.challan_no || '—'}</p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {t.tx_type === 'ISSUE' ? (
                          <Badge tone="indigo"><ArrowUpRight className="w-3 h-3" /> Issue</Badge>
                        ) : (
                          <Badge tone="emerald"><ArrowDownLeft className="w-3 h-3" /> {label('Receive', 'જમા', bilingual)}</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-900">{t.design_no ? `D.No. ${t.design_no}` : 'General'}</p>
                        <p className="text-xs text-slate-500">{t.stage_name || '—'}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{label(t.worker_name, t.worker_name_gu, bilingual)}</p>
                        {t.color_note && <p className="text-[11px] text-slate-500 truncate max-w-[200px]">{t.color_note}</p>}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <span className="font-bold text-slate-900">{formatNum(t.qty)}</span>{' '}
                        <span className="text-xs text-slate-500">{t.rate_unit === 'PER_MTR' ? 'MTR' : 'PCS'}</span>
                        {t.damage_qty > 0 && (
                          <p className="text-[11px] text-rose-600">Dmg: {formatNum(t.damage_qty)}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap text-slate-700">
                        {`₹${formatNum(t.rate)}`}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap font-extrabold text-slate-900">
                        {formatINR(t.total_amount)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => printChallan(t)}
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                            title="Print Challan"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openModal(t.tx_type, t)}
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-indigo-50 hover:text-indigo-700 cursor-pointer"
                            title="Edit"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(t)}
                            className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Cards */}
          <div className="lg:hidden space-y-3">
            {filtered.map((t) => (
              <div key={t.id} className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {t.tx_type === 'ISSUE' ? (
                        <Badge tone="indigo">Issue</Badge>
                      ) : (
                        <Badge tone="emerald">{label('Receive', 'જમા', bilingual)}</Badge>
                      )}
                      {t.design_no && <Badge tone="slate">D.{t.design_no}</Badge>}
                    </div>
                    <p className="text-sm font-bold text-slate-900 mt-1">{label(t.worker_name, t.worker_name_gu, bilingual)}</p>
                    <p className="text-xs text-slate-500">
                      {formatDate(t.tx_date)}
                      {t.stage_name ? ` · ${t.stage_name}` : ''}
                      {t.challan_no ? ` · #${t.challan_no}` : ''}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-base font-extrabold text-slate-900">{formatINR(t.total_amount)}</p>
                    <p className="text-xs text-slate-500">
                      {`${formatNum(t.qty)} ${t.rate_unit === 'PER_MTR' ? 'MTR' : 'PCS'} × ₹${formatNum(t.rate)}`}
                    </p>
                  </div>
                </div>
                {t.color_note && <p className="text-xs text-slate-600 bg-slate-50 px-2.5 py-1.5 rounded-lg">{t.color_note}</p>}
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => printChallan(t)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" /> Challan
                  </button>
                  <button
                    type="button"
                    onClick={() => openModal(t.tx_type, t)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 rounded-lg cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(t)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Issue / Receive Modal */}
      <Modal
        open={isModalOpen}
        onClose={() => setTxModalState({ open: false, applied: false })}
        title={
          activeForm.id
            ? 'Edit Entry'
            : activeForm.tx_type === 'ISSUE'
              ? label('Issue Work', 'કામ આપો (Issue)', bilingual)
              : label('Receive / Jama', 'માલ જમા (Receive)', bilingual)
        }
        subtitle="Select D.No., Work Stage & Work Person — Total auto-calculates"
        maxWidth="max-w-xl"
        footer={
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
            <div className="flex sm:block items-baseline justify-between">
              <p className="text-[11px] font-semibold text-slate-500 uppercase">Total Amount</p>
              <p className="text-lg font-extrabold text-slate-900 tabular-nums">{formatINR(computedTotal)}</p>
            </div>
            <div className="grid grid-cols-2 sm:flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTxModalState({ open: false, applied: false })}
                className="px-4 py-2.5 sm:py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="step2-form"
                disabled={saving || receiveQtyBlocked || issueEditBlocked}
                className={`px-5 py-2.5 sm:py-2 rounded-xl text-white text-sm font-semibold cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                  activeForm.tx_type === 'ISSUE'
                    ? 'bg-indigo-600 hover:bg-indigo-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {saving ? 'Saving...' : activeForm.id ? 'Update' : 'Save Entry'}
              </button>
            </div>
          </div>
        }
      >
        <form id="step2-form" onSubmit={handleSubmit} className="space-y-4">
          {/* Segmented Type Selector */}
          <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl">
            {[
              { id: 'ISSUE', text: label('Give Work (Issue)', 'કામ આપ્યું', bilingual), cls: 'bg-indigo-600 text-white shadow-xs' },
              { id: 'RECEIVE', text: label('Take Back (Jama)', 'માલ જમા લીધો', bilingual), cls: 'bg-emerald-600 text-white shadow-xs' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setForm((p) => ({ ...p, tx_type: opt.id }))}
                className={`py-2.5 rounded-lg text-xs sm:text-sm font-bold transition cursor-pointer ${
                  activeForm.tx_type === opt.id ? opt.cls : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.text}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {label('1. Which Design? (D.No.)', '૧. કઈ ડિઝાઇન?', bilingual)}
              </label>
              <select
                value={activeForm.design_id}
                onChange={(e) => setForm((p) => ({ ...p, design_id: e.target.value, stage_id: '' }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white outline-none focus:border-indigo-500"
              >
                <option value="">Select D.No...</option>
                {designs.map((d) => (
                  <option key={d.id} value={d.id}>
                    D.No. {d.design_no} ({formatNum(d.total_mtr)} MTR)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Date</label>
              <input
                type="date"
                value={activeForm.tx_date}
                onChange={(e) => setForm((p) => ({ ...p, tx_date: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Live Design Summary + Quick Work Stage Pills */}
          {selectedDesign && (
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-900">D.No. {selectedDesign.design_no}</span>
                <div className="flex gap-3 text-slate-600">
                  <span>{formatNum(selectedDesign.total_mtr)} MTR</span>
                  <span>Target: <strong>{selectedDesign.costing?.effectivePcs || 0} PCS</strong></span>
                  {selectedDesign.pending_pcs > 0 && (
                    <span className="text-amber-700 font-semibold">{formatNum(selectedDesign.pending_pcs)} pend.</span>
                  )}
                </div>
              </div>
              {selectedDesign.stages && selectedDesign.stages.length > 0 && (
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Tap a work stage to auto-fill person & rate:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedDesign.stages.map((st) => {
                      const active = String(activeForm.stage_id) === String(st.id);
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => applyStage(st)}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                            active
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-400'
                          }`}
                        >
                          {st.stage_name}
                          {st.worker_name ? ` · ${st.worker_name}` : ''}
                          {` · ₹${st.rate}/${st.rate_unit === 'PER_MTR' ? 'm' : 'pc'}`}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Worker selector */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-700">
                  {label('2. Karigar Name', '૨. કારીગરનું નામ', bilingual)} *
                </label>
                <button
                  type="button"
                  onClick={() => {
                    const nextAdding = !addingWorker;
                    setAddingWorker(nextAdding);
                    setForm((p) => ({
                      ...p,
                      worker_id: nextAdding ? '' : p.worker_id,
                      worker_name_new: '',
                      rate: '',
                    }));
                  }}
                  className="text-[11px] font-semibold text-indigo-700 hover:underline cursor-pointer"
                >
                  {addingWorker ? 'Select existing' : '+ New Worker'}
                </button>
              </div>
              {addingWorker ? (
                <input
                  type="text"
                  value={activeForm.worker_name_new}
                  onChange={(e) => setForm((p) => ({ ...p, worker_name_new: e.target.value }))}
                  placeholder="e.g. Vijaybhai"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl outline-none focus:border-indigo-500"
                />
              ) : (
                <select
                  value={activeForm.worker_id}
                  onChange={(e) => handleWorkerChange(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white outline-none focus:border-indigo-500"
                >
                  <option value="">Select Work Person...</option>
                  {workers.map((w) => (
                    <option key={w.id} value={w.id}>
                      {label(w.name, w.name_gu, bilingual)} {w.specialty ? `— ${w.specialty}` : ''}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Challan / Slip No.</label>
              <input
                type="text"
                value={activeForm.challan_no}
                onChange={(e) => setForm((p) => ({ ...p, challan_no: e.target.value }))}
                placeholder="Optional slip number"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Rate Unit Toggle */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {label('3. Count by PCS or MTR?', '૩. પીસ કે મીટર?', bilingual)}
            </label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'PER_PCS', text: label('Per PCS', 'પીસ પ્રમાણે', bilingual) },
                { id: 'PER_MTR', text: label('Per MTR', 'મીટર પ્રમાણે', bilingual) },
              ].map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, rate_unit: u.id }))}
                  className={`py-2 rounded-xl border text-xs sm:text-sm font-bold transition cursor-pointer ${
                    activeForm.rate_unit === u.id
                      ? 'bg-indigo-50 border-indigo-500 text-indigo-700'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  {u.text}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-bold text-slate-700 mb-1.5">
              {label('4. Enter Qty & Rate', '૪. નંગ/મીટર અને ભાવ લખો', bilingual)}
            </p>
            {receivePool && (
              <div
                className={`mb-2.5 rounded-xl border px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2 ${
                  receivePool.issued <= 0 || enteredQtyNum > receivePool.available
                    ? 'bg-rose-50 border-rose-200 text-rose-800'
                    : 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                }`}
              >
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span>
                    {label('Issued', 'આપ્યું', bilingual)}: <strong>{formatNum(receivePool.issued)}</strong>
                  </span>
                  <span>
                    {label('Already Jama', 'જમા થયું', bilingual)}: <strong>{formatNum(receivePool.received)}</strong>
                  </span>
                  <span>
                    {label('Pending (Max)', 'બાકી (વધુમાં વધુ)', bilingual)}:{' '}
                    <strong>{formatNum(receivePool.available)} {activeUnitLabel}</strong>
                  </span>
                </div>
                {receivePool.available > 0 && (
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, qty: String(receivePool.available) }))}
                    className="px-2 py-0.5 rounded-md bg-white border border-emerald-300 text-emerald-700 font-bold text-[11px] hover:bg-emerald-100 cursor-pointer"
                  >
                    Fill Max ({formatNum(receivePool.available)})
                  </button>
                )}
              </div>
            )}
            <div className={`grid ${activeForm.tx_type === 'RECEIVE' ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2'} gap-3`}>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Qty ({activeUnitLabel}) *
              </label>
              <input
                type="number"
                step="any"
                min="0"
                max={receivePool && receivePool.issued > 0 ? receivePool.available : undefined}
                value={activeForm.qty}
                onChange={(e) => setForm((p) => ({ ...p, qty: e.target.value }))}
                placeholder={receivePool && receivePool.available > 0 ? `Max ${formatNum(receivePool.available)}` : 'e.g. 222'}
                className={`w-full px-3 py-2 text-sm font-bold border rounded-xl outline-none ${
                  qtyValidationError
                    ? 'border-rose-500 bg-rose-50/40 focus:border-rose-600'
                    : 'border-slate-200 focus:border-indigo-500'
                }`}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Rate (₹/{activeForm.rate_unit === 'PER_MTR' ? 'MTR' : 'PC'}) *
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={activeForm.rate}
                onChange={(e) => setForm((p) => ({ ...p, rate: e.target.value }))}
                placeholder="e.g. 150"
                className="w-full px-3 py-2 text-sm font-bold border border-slate-200 rounded-xl outline-none focus:border-indigo-500"
              />
            </div>
            {activeForm.tx_type === 'RECEIVE' && (
              <div className="col-span-2 sm:col-span-1">
                <label className="block text-xs font-bold text-rose-700 mb-1">Damage Qty</label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={activeForm.damage_qty}
                  onChange={(e) => setForm((p) => ({ ...p, damage_qty: e.target.value }))}
                  placeholder="0"
                  className="w-full px-3 py-2 text-sm font-bold border border-rose-200 bg-rose-50/40 rounded-xl outline-none focus:border-rose-500"
                />
              </div>
            )}
            </div>
            {qtyValidationError && (
              <p className="mt-2 text-xs font-semibold text-rose-600">{qtyValidationError}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Remarks / Notes</label>
            <input
              type="text"
              value={activeForm.notes}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              placeholder="Optional note..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl outline-none focus:border-indigo-500"
            />
          </div>
        </form>
      </Modal>

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        title={label('Delete Entry', 'એન્ટ્રી ડિલીટ કરો', bilingual)}
        message={
          deleteTarget
            ? `Are you sure you want to delete this ${deleteTarget.tx_type} entry for ${deleteTarget.worker_name}?`
            : ''
        }
        confirmLabel={label('Delete', 'ડિલીટ કરો', bilingual)}
        cancelLabel={label('Cancel', 'રદ કરો', bilingual)}
      />
    </div>
  );
}
