'use client';

import {
  ArrowDownLeft,
  ArrowUpRight,
  IndianRupee,
  Layers,
  PackagePlus,
  Ruler,
  Send,
  Users,
  ChevronRight,
  Clock,
} from 'lucide-react';
import { Badge } from '../components/UI';
import { SizePills } from '../components/SizeBreakdown';
import { formatDate, formatINR, formatNum, label } from '../utils';

export default function DashboardPage({
  data,
  bilingual,
  onNavigate,
  onOpenNewFabricIn,
  onOpenNewTx,
  onOpenDesign,
}) {
  const kpis = data?.kpis || {};
  const designs = data?.designs || [];
  const workers = data?.worker_balances || [];
  const recentTx = data?.recent_transactions || [];

  const statCards = [
    {
      title: label('Total Fabric', 'કુલ કાપડ', bilingual),
      value: `${formatNum(kpis.total_mtr)} MTR`,
      sub: `${kpis.entry_count || 0} bills · ${formatINR(kpis.total_fabric_amount)}`,
      icon: Ruler,
      iconBg: 'bg-indigo-50 text-indigo-700',
    },
    {
      title: label('Total Designs', 'કુલ ડિઝાઇન', bilingual),
      value: `${kpis.design_count || 0}`,
      sub: `${formatNum(kpis.total_planned_pcs, 0)} planned PCS`,
      icon: Layers,
      iconBg: 'bg-slate-100 text-slate-700',
    },
    {
      title: label('Work Pending', 'કારીગર પાસે બાકી', bilingual),
      value: `${formatNum(kpis.pending_pcs)} PCS`,
      sub: kpis.pending_mtr ? `+ ${formatNum(kpis.pending_mtr)} MTR in work` : `${formatNum(kpis.received_pcs)} PCS jama`,
      icon: Clock,
      iconBg: 'bg-amber-50 text-amber-700',
    },
    {
      title: label('Money to Pay', 'આપવાના બાકી ₹', bilingual),
      value: formatINR(kpis.balance_amount),
      sub: `Paid ${formatINR(kpis.paid_amount)}`,
      icon: IndianRupee,
      iconBg: 'bg-emerald-50 text-emerald-700',
    },
  ];

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Simple 3-Step Quick Start */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-6 shadow-xs space-y-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-indigo-700">
            {label('Easy 3-Step Flow', 'સરળ ૩ સ્ટેપ', bilingual)}
          </p>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-0.5 tracking-tight">
            {label('What do you want to do today?', 'આજે શું કામ કરવું છે?', bilingual)}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {label('Tap any big button below to start quickly.', 'નીચેના મોટા બટન પર ક્લિક કરીને સીધી એન્ટ્રી કરો.', bilingual)}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={onOpenNewFabricIn}
            className="flex items-center gap-3.5 p-4 rounded-2xl bg-slate-900 text-white hover:bg-slate-800 active:scale-[0.99] transition cursor-pointer text-left shadow-xs"
          >
            <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <PackagePlus className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-extrabold leading-tight">
                {label('1. Add Fabric In', '૧. માલ આવ્યો', bilingual)}
              </p>
              <p className="text-[11px] text-slate-300 mt-0.5">
                {label('New bill, colors & meters', 'નવું બિલ, કલર અને મીટર', bilingual)}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onOpenNewTx('ISSUE')}
            className="flex items-center gap-3.5 p-4 rounded-2xl bg-indigo-600 text-white hover:bg-indigo-700 active:scale-[0.99] transition cursor-pointer text-left shadow-xs"
          >
            <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Send className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-extrabold leading-tight">
                {label('2. Give Work (Issue)', '૨. કામ આપ્યું', bilingual)}
              </p>
              <p className="text-[11px] text-indigo-100 mt-0.5">
                {label('Send maal to karigar', 'કારીગરને માલ આપો', bilingual)}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onOpenNewTx('RECEIVE')}
            className="flex items-center gap-3.5 p-4 rounded-2xl bg-emerald-600 text-white hover:bg-emerald-700 active:scale-[0.99] transition cursor-pointer text-left shadow-xs"
          >
            <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <ArrowDownLeft className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-extrabold leading-tight">
                {label('3. Take Back (Jama)', '૩. માલ જમા લો', bilingual)}
              </p>
              <p className="text-[11px] text-emerald-100 mt-0.5">
                {label('Ready pcs back from karigar', 'તૈયાર માલ પાછો લો', bilingual)}
              </p>
            </div>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {statCards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.title}
              className="bg-white rounded-2xl border border-slate-200/80 p-3.5 sm:p-5 shadow-xs flex flex-col justify-between"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-[11px] sm:text-xs font-semibold text-slate-500 leading-tight">{c.title}</span>
                <div className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center shrink-0 ${c.iconBg}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2.5 sm:mt-3 min-w-0">
                <p className="text-base sm:text-2xl font-extrabold text-slate-900 tracking-tight truncate tabular-nums">{c.value}</p>
                <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 truncate">{c.sub}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Active Designs + Worker Ledger */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 sm:gap-6">
        {/* Designs Pipeline */}
        <div className="xl:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-slate-100">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                {label('Your Designs', 'તમારી ડિઝાઇન', bilingual)}
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500">
                {label('Tap any Design No. to check Work & Cost', 'કામ અને ભાવ જોવા કોઈપણ ડિઝાઇન પર ક્લિક કરો', bilingual)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('designs')}
              className="text-xs font-semibold text-indigo-700 hover:text-indigo-800 inline-flex items-center gap-0.5 cursor-pointer"
            >
              View all <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {designs.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">No designs yet. Add your first Fabric In entry!</div>
            ) : (
              designs.map((d) => {
                const pendingPcs = Math.max(0, Number(d.issued_pcs || 0) - Number(d.received_pcs || 0));
                const progress = d.issued_pcs > 0 ? Math.min(100, Math.round((d.received_pcs / d.issued_pcs) * 100)) : 0;
                const combinedAvg = Math.round(((d.avg_top || 0) + (d.avg_bottom || 0) + (d.avg_dupatta || 0)) * 100) / 100;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => onOpenDesign(d.id)}
                    className="w-full text-left px-4 sm:px-5 py-3.5 hover:bg-slate-50/80 transition cursor-pointer flex flex-col sm:flex-row sm:items-center gap-3"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-extrabold text-slate-900">D.No. {d.design_no}</span>
                        <Badge tone={d.status === 'COMPLETED' ? 'emerald' : d.status === 'IN_WORK' ? 'amber' : 'indigo'}>
                          {d.status === 'IN_WORK' ? 'In Work' : d.status === 'COMPLETED' ? 'Completed' : 'Active'}
                        </Badge>
                        {Boolean(d.has_inner) && <Badge tone="slate">{label('Inner', 'અસ્તર', bilingual)}</Badge>}
                      </div>
                      <p className="text-xs text-slate-500 mt-1 truncate">
                        {d.title ? `${d.title} · ` : ''}
                        Avg {combinedAvg} MTR · {d.stage_count} work stage(s)
                      </p>
                      {d.size_totals && (
                        <div className="mt-1.5">
                          <SizePills pcs={d.size_totals} compact />
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4 sm:gap-5 shrink-0 w-full sm:w-auto">
                      <div className="text-left sm:text-right shrink-0">
                        <p className="text-xs font-bold text-slate-900 tabular-nums">{formatNum(d.total_mtr)} MTR</p>
                        <p className="text-[11px] text-slate-500">{d.bill_count} bill(s)</p>
                      </div>
                      <div className="flex-1 max-w-[140px] sm:flex-none sm:w-28">
                        <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500 mb-1">
                          <span>Jama</span>
                          <span>{pendingPcs > 0 ? `${pendingPcs} pend.` : `${progress}%`}</span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${progress === 100 && d.issued_pcs > 0 ? 'bg-emerald-500' : 'bg-indigo-600'}`}
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-300 hidden sm:block" />
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Worker Pending Ledger */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-slate-500" />
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                {label('Karigar Hisab', 'કારીગરનો હિસાબ', bilingual)}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('masters')}
              className="text-xs font-semibold text-indigo-700 hover:text-indigo-800 cursor-pointer"
            >
              Manage
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {workers.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">No workers added yet.</div>
            ) : (
              workers.map((w) => (
                <div key={w.id} className="px-4 sm:px-5 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {label(w.name, w.name_gu, bilingual)}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {w.pending_pcs > 0 && `${formatNum(w.pending_pcs)} PCS pend.`}
                      {w.pending_pcs > 0 && w.pending_mtr > 0 && ' · '}
                      {w.pending_mtr > 0 && `${formatNum(w.pending_mtr)} MTR pend.`}
                      {w.pending_pcs <= 0 && w.pending_mtr <= 0 && (w.specialty || 'Up to date')}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className={`text-sm font-bold ${w.balance_amount > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                      {formatINR(w.balance_amount)}
                    </p>
                    <p className="text-[10px] font-medium text-slate-400 uppercase">
                      {w.balance_amount > 0 ? label('Baki', 'બાકી', bilingual) : label('OK', 'પૂર્ણ', bilingual)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Recent Step 2 Activity */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-slate-100">
          <h2 className="text-sm sm:text-base font-bold text-slate-900">
            {label('Recent Work Entries', 'તાજેતરની એન્ટ્રી', bilingual)}
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('step2')}
            className="text-xs font-semibold text-indigo-700 hover:text-indigo-800 inline-flex items-center gap-0.5 cursor-pointer"
          >
            {label('See All', 'બધું જુઓ', bilingual)} <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="divide-y divide-slate-100">
          {recentTx.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">No transactions yet.</div>
          ) : (
            recentTx.map((t) => {
              const isIssue = t.tx_type === 'ISSUE';
              const isPay = t.tx_type === 'PAYMENT';
              return (
                <div key={t.id} className="px-3.5 sm:px-5 py-3 flex items-center justify-between gap-2.5 sm:gap-3">
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isIssue
                          ? 'bg-indigo-50 text-indigo-700'
                          : isPay
                            ? 'bg-sky-50 text-sky-700'
                            : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {isIssue ? (
                        <ArrowUpRight className="w-4 h-4" />
                      ) : isPay ? (
                        <IndianRupee className="w-4 h-4" />
                      ) : (
                        <ArrowDownLeft className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-semibold text-slate-900 truncate">
                          {label(t.worker_name, t.worker_name_gu, bilingual)}
                        </span>
                        {t.design_no && <Badge tone="slate">D.{t.design_no}</Badge>}
                      </div>
                      <p className="text-[11px] text-slate-500 truncate">
                        {formatDate(t.tx_date)}
                        {t.stage_name ? ` · ${t.stage_name}` : ''}
                        {t.challan_no ? ` · #${t.challan_no}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-slate-900">{formatINR(t.total_amount)}</p>
                    <p className="text-[11px] text-slate-500">
                      {isPay
                        ? `Paid (${t.payment_mode || 'Cash'})`
                        : `${formatNum(t.qty)} ${t.rate_unit === 'PER_MTR' ? 'MTR' : 'PCS'} × ₹${formatNum(t.rate)}`}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
