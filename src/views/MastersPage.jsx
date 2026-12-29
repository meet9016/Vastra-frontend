'use client';

import { useState } from 'react';
import {
  Building2,
  Edit3,
  Plus,
  Trash2,
  Users,
  Wallet,
  Phone,
} from 'lucide-react';
import { api } from '../api';
import { Badge, EmptyState, Modal } from '../components/UI';
import { formatDate, formatINR, formatNum, label } from '../utils';

export default function MastersPage({
  parties,
  workers,
  bilingual,
  onRefresh,
  onRefreshParties,
  onRefreshWorkers,
  onToast,
}) {
  const [tab, setTab] = useState('workers');
  const [partyModal, setPartyModal] = useState(null);
  const [workerModal, setWorkerModal] = useState(null);
  const [ledgerData, setLedgerData] = useState(null);
  const [saving, setSaving] = useState(false);

  async function saveParty(e) {
    e.preventDefault();
    if (!partyModal.name?.trim()) return onToast('Party name is required.', 'error');
    setSaving(true);
    try {
      if (partyModal.id) {
        await api.updateParty(partyModal.id, partyModal);
        onToast('Party updated.');
      } else {
        await api.createParty(partyModal);
        onToast('Party added.');
      }
      setPartyModal(null);
      await onRefresh();
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function deleteParty(p) {
    if (!window.confirm(`Delete party "${p.name}"?`)) return;
    try {
      await api.deleteParty(p.id);
      onToast('Party deleted.');
      await onRefresh();
    } catch (err) {
      onToast(err.message, 'error');
    }
  }

  async function saveWorker(e) {
    e.preventDefault();
    if (!workerModal.name?.trim()) return onToast('Work Person name is required.', 'error');
    setSaving(true);
    try {
      if (workerModal.id) {
        await api.updateWorker(workerModal.id, workerModal);
        onToast('Worker updated.');
      } else {
        await api.createWorker(workerModal);
        onToast('Worker added.');
      }
      setWorkerModal(null);
      await onRefresh();
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function deleteWorker(w) {
    if (!window.confirm(`Delete work person "${w.name}"?`)) return;
    try {
      await api.deleteWorker(w.id);
      onToast('Worker deleted.');
      await onRefresh();
    } catch (err) {
      onToast(err.message, 'error');
    }
  }

  async function openLedger(w) {
    try {
      const data = await api.getWorkerLedger(w.id);
      setLedgerData(data);
    } catch (err) {
      onToast(err.message, 'error');
    }
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            {label('Parties & Karigar', 'પાર્ટી અને કારીગરનો હિસાબ', bilingual)}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            {label('See pending work, paid money, and balance left.', 'બાકી કામ, આપેલા રૂપિયા અને બાકી હિસાબ અહીં જુઓ.', bilingual)}
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            tab === 'workers'
              ? setWorkerModal({ name: '', name_gu: '', specialty: '', phone: '', default_rate: '', default_rate_unit: 'PER_PCS', notes: '' })
              : setPartyModal({ name: '', name_gu: '', phone: '', city: '', gst_no: '', notes: '' })
          }
          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-semibold hover:bg-slate-800 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {tab === 'workers' ? label('Add Karigar', 'નવો કારીગર', bilingual) : label('Add Party', 'નવી પાર્ટી', bilingual)}
        </button>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-2 sm:inline-flex gap-1.5 bg-white border border-slate-200/80 p-1.5 rounded-2xl w-full sm:w-fit shadow-xs">
        <button
          type="button"
          onClick={() => {
            setTab('workers');
            onRefreshWorkers?.();
          }}
          className={`inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold cursor-pointer transition whitespace-nowrap ${
            tab === 'workers' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Users className="w-4 h-4 shrink-0" /> Work Persons ({workers.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('parties');
            onRefreshParties?.();
          }}
          className={`inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold cursor-pointer transition whitespace-nowrap ${
            tab === 'parties' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Building2 className="w-4 h-4 shrink-0" /> Parties ({parties.length})
        </button>
      </div>

      {tab === 'workers' ? (
        workers.length === 0 ? (
          <EmptyState icon={Users} title="No work persons yet" description="Add embroidery, stitching, dyeing, or finishing karigars." />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {workers.map((w) => (
              <div key={w.id} className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-xs space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-base font-extrabold text-slate-900 truncate">{label(w.name, w.name_gu, bilingual)}</h3>
                    <p className="text-xs text-slate-500">{w.specialty || 'Job Worker'}</p>
                    {w.phone && (
                      <p className="text-xs text-slate-400 inline-flex items-center gap-1 mt-0.5">
                        <Phone className="w-3 h-3" /> {w.phone}
                      </p>
                    )}
                  </div>
                  <Badge tone="indigo">
                    ₹{formatNum(w.default_rate)}/{w.default_rate_unit === 'PER_MTR' ? 'm' : 'pc'}
                  </Badge>
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs pt-2 border-t border-slate-100">
                  <div>
                    <p className="text-slate-400">Pending</p>
                    <p className="font-bold text-amber-700">
                      {w.pending_pcs > 0 ? `${formatNum(w.pending_pcs)} pc` : w.pending_mtr > 0 ? `${formatNum(w.pending_mtr)} m` : '0'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400">Paid</p>
                    <p className="font-bold text-slate-800">{formatINR(w.paid_amount)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-slate-400">Balance</p>
                    <p className={`font-extrabold ${w.balance_amount > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                      {formatINR(w.balance_amount)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => openLedger(w)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-indigo-700 bg-indigo-50 rounded-lg hover:bg-indigo-100 cursor-pointer"
                  >
                    <Wallet className="w-3.5 h-3.5" /> View Ledger
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setWorkerModal({
                          ...w,
                          default_rate: w.default_rate ? String(w.default_rate) : '',
                        })
                      }
                      className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteWorker(w)}
                      className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : parties.length === 0 ? (
        <EmptyState icon={Building2} title="No parties yet" description="Add fabric supplier parties for Step 1 Fabric In." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {parties.map((p) => (
            <div key={p.id} className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-xs space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-base font-extrabold text-slate-900 truncate">{label(p.name, p.name_gu, bilingual)}</h3>
                  <p className="text-xs text-slate-500">{p.city || 'Supplier'} {p.gst_no ? `· GST: ${p.gst_no}` : ''}</p>
                  {p.phone && (
                    <p className="text-xs text-slate-400 inline-flex items-center gap-1 mt-0.5">
                      <Phone className="w-3 h-3" /> {p.phone}
                    </p>
                  )}
                </div>
                <Badge tone="slate">{p.entry_count} bill(s)</Badge>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                <div>
                  <span className="text-slate-500">Supplied:</span>{' '}
                  <strong className="text-slate-900">{formatNum(p.total_mtr)} MTR</strong>
                </div>
                <strong className="text-emerald-700 text-sm">{formatINR(p.total_amount)}</strong>
              </div>
              <div className="flex justify-end gap-1 pt-1">
                <button
                  type="button"
                  onClick={() => setPartyModal({ ...p })}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => deleteParty(p)}
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Party Modal */}
      <Modal
        open={Boolean(partyModal)}
        onClose={() => setPartyModal(null)}
        title={partyModal?.id ? 'Edit Party' : 'Add Supplier Party'}
        maxWidth="max-w-md"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPartyModal(null)} className="px-4 py-2 text-sm font-semibold rounded-xl border border-slate-200 bg-white cursor-pointer">Cancel</button>
            <button type="submit" form="party-form" disabled={saving} className="px-5 py-2 text-sm font-semibold rounded-xl bg-slate-900 text-white cursor-pointer disabled:opacity-60">
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        }
      >
        {partyModal && (
          <form id="party-form" onSubmit={saveParty} className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Party Name (English) *</label>
              <input value={partyModal.name} onChange={(e) => setPartyModal((p) => ({ ...p, name: e.target.value }))} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl outline-none focus:border-indigo-500" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Gujarati Name (Optional)</label>
              <input value={partyModal.name_gu || ''} onChange={(e) => setPartyModal((p) => ({ ...p, name_gu: e.target.value }))} placeholder="e.g. લક્ષ્મી ટેક્સટાઈલ" className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl outline-none focus:border-indigo-500" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Phone</label>
                <input value={partyModal.phone || ''} onChange={(e) => setPartyModal((p) => ({ ...p, phone: e.target.value }))} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl outline-none" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">City</label>
                <input value={partyModal.city || ''} onChange={(e) => setPartyModal((p) => ({ ...p, city: e.target.value }))} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl outline-none" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">GST No.</label>
              <input value={partyModal.gst_no || ''} onChange={(e) => setPartyModal((p) => ({ ...p, gst_no: e.target.value }))} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl outline-none" />
            </div>
          </form>
        )}
      </Modal>

      {/* Worker Modal */}
      <Modal
        open={Boolean(workerModal)}
        onClose={() => setWorkerModal(null)}
        title={workerModal?.id ? 'Edit Work Person' : 'Add Work Person (Karigar)'}
        maxWidth="max-w-md"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setWorkerModal(null)} className="px-4 py-2 text-sm font-semibold rounded-xl border border-slate-200 bg-white cursor-pointer">Cancel</button>
            <button type="submit" form="worker-form" disabled={saving} className="px-5 py-2 text-sm font-semibold rounded-xl bg-slate-900 text-white cursor-pointer disabled:opacity-60">
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        }
      >
        {workerModal && (
          <form id="worker-form" onSubmit={saveWorker} className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Name (English) *</label>
              <input value={workerModal.name} onChange={(e) => setWorkerModal((p) => ({ ...p, name: e.target.value }))} placeholder="e.g. Dineshbhai" className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl outline-none focus:border-indigo-500" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Gujarati Name (Optional)</label>
              <input value={workerModal.name_gu || ''} onChange={(e) => setWorkerModal((p) => ({ ...p, name_gu: e.target.value }))} placeholder="e.g. દિનેશ" className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl outline-none focus:border-indigo-500" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Specialty</label>
                <input value={workerModal.specialty || ''} onChange={(e) => setWorkerModal((p) => ({ ...p, specialty: e.target.value }))} placeholder="Embroidery / Stitching" className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl outline-none" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Phone</label>
                <input value={workerModal.phone || ''} onChange={(e) => setWorkerModal((p) => ({ ...p, phone: e.target.value }))} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl outline-none" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Default Rate (₹)</label>
                <input type="number" step="any" min="0" value={workerModal.default_rate} onChange={(e) => setWorkerModal((p) => ({ ...p, default_rate: e.target.value }))} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl outline-none" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Rate Unit</label>
                <select value={workerModal.default_rate_unit || 'PER_PCS'} onChange={(e) => setWorkerModal((p) => ({ ...p, default_rate_unit: e.target.value }))} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white outline-none">
                  <option value="PER_PCS">Per PCS</option>
                  <option value="PER_MTR">Per MTR</option>
                </select>
              </div>
            </div>
          </form>
        )}
      </Modal>

      {/* Worker Ledger Statement Modal */}
      <Modal
        open={Boolean(ledgerData)}
        onClose={() => setLedgerData(null)}
        title={ledgerData ? `${label(ledgerData.worker.name, ledgerData.worker.name_gu, bilingual)} — Ledger` : ''}
        subtitle={ledgerData?.worker.specialty || 'Complete issue, receive (જમા) & payment history'}
        maxWidth="max-w-2xl"
      >
        {ledgerData && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="bg-slate-50 rounded-xl p-2.5">
                <p className="text-slate-500">Issued</p>
                <p className="font-bold text-slate-900">
                  {formatNum(ledgerData.summary.issued_pcs)} PCS
                  {ledgerData.summary.issued_mtr > 0 ? ` / ${formatNum(ledgerData.summary.issued_mtr)}m` : ''}
                </p>
              </div>
              <div className="bg-emerald-50 rounded-xl p-2.5">
                <p className="text-emerald-700">{label('Work Total (Jama)', 'કુલ કામ (જમા)', bilingual)}</p>
                <p className="font-extrabold text-emerald-900">{formatINR(ledgerData.summary.payable_amount)}</p>
              </div>
              <div className="bg-sky-50 rounded-xl p-2.5">
                <p className="text-sky-700">{label('Paid Money', 'આપેલા રૂપિયા', bilingual)}</p>
                <p className="font-extrabold text-sky-900">{formatINR(ledgerData.summary.paid_amount)}</p>
              </div>
              <div className="bg-amber-50 rounded-xl p-2.5">
                <p className="text-amber-700">{label('Left to Pay', 'બાકી રૂપિયા', bilingual)}</p>
                <p className="font-extrabold text-amber-900">{formatINR(ledgerData.summary.balance_amount)}</p>
              </div>
            </div>

            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
              {ledgerData.transactions.length === 0 ? (
                <p className="p-6 text-center text-sm text-slate-500">No entries recorded yet for this worker.</p>
              ) : (
                ledgerData.transactions.map((t) => (
                  <div key={t.id} className="px-3.5 py-2.5 flex items-start sm:items-center justify-between gap-2 text-xs bg-white">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Badge tone={t.tx_type === 'ISSUE' ? 'indigo' : t.tx_type === 'PAYMENT' ? 'sky' : 'emerald'}>
                          {t.tx_type === 'RECEIVE' ? 'Receive/જમા' : t.tx_type}
                        </Badge>
                        {t.design_no && <span className="font-bold text-slate-800">D.{t.design_no}</span>}
                        {t.stage_name && <span className="text-slate-500">{t.stage_name}</span>}
                      </div>
                      <p className="text-slate-500 mt-0.5">{formatDate(t.tx_date)} {t.challan_no ? `· #${t.challan_no}` : ''}</p>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <p className="font-bold text-slate-900">{formatINR(t.total_amount)}</p>
                      {t.tx_type !== 'PAYMENT' && (
                        <p className="text-slate-500">{formatNum(t.qty)} {t.rate_unit === 'PER_MTR' ? 'MTR' : 'PCS'} × ₹{t.rate}</p>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
