'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Home,
  Languages,
  Layers,
  PackagePlus,
  RefreshCw,
  Scissors,
  Users,
} from 'lucide-react';
import { api } from './api';
import { PrintSlipModal, Toast } from './components/UI';
import DashboardPage from './views/DashboardPage';
import FabricInPage from './views/FabricInPage';
import Step2Page from './views/Step2Page';
import DesignsPage from './views/DesignsPage';
import MastersPage from './views/MastersPage';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Home', mobileLabel: 'Home', labelGu: 'હોમ', icon: Home },
  { id: 'fabric-in', label: '1. Fabric In', mobileLabel: 'Fabric In', labelGu: 'માલ આવ્યો', icon: PackagePlus },
  { id: 'step2', label: '2. Issue / Jama', mobileLabel: 'Issue/Jama', labelGu: 'આપ્યું / જમા', icon: ArrowLeftRight },
  { id: 'designs', label: '3. Designs', mobileLabel: 'Designs', labelGu: 'ડિઝાઇન', icon: Layers },
  { id: 'masters', label: '4. Hisab', mobileLabel: 'Hisab', labelGu: 'પાર્ટી / કારીગર', icon: Users },
];

const VALID_PAGES = new Set(NAV_ITEMS.map((item) => item.id));

function readInitialRoute() {
  try {
    const savedPage = localStorage.getItem('vf_active_page');
    const savedDesignId = localStorage.getItem('vf_selected_design_id');
    if (savedPage && VALID_PAGES.has(savedPage)) {
      return {
        page: savedPage,
        designId: savedPage === 'designs' && savedDesignId ? savedDesignId : null,
      };
    }
  } catch {
    // ignore
  }
  return { page: 'dashboard', designId: null };
}

function persistRoute(nextPage, nextDesignId = null) {
  try {
    localStorage.setItem('vf_active_page', nextPage);
    if (nextPage === 'designs' && nextDesignId) {
      localStorage.setItem('vf_selected_design_id', String(nextDesignId));
    } else {
      localStorage.removeItem('vf_selected_design_id');
    }
    if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  } catch {
    // ignore
  }
}

export default function App() {
  const [page, setPage] = useState('dashboard');
  const [bilingual, setBilingual] = useState(true);
  const [routeRestored, setRouteRestored] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('vf_bilingual');
      if (saved !== null) setBilingual(saved !== 'false');
    } catch {
      // ignore
    }
    const initial = readInitialRoute();
    setPage(initial.page);
    if (initial.designId) setSelectedDesignId(initial.designId);
    setRouteRestored(true);
  }, []);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [dashboard, setDashboard] = useState(null);
  const [parties, setParties] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [designs, setDesigns] = useState([]);
  const [fabricEntries, setFabricEntries] = useState([]);
  const [transactions, setTransactions] = useState([]);

  const [showFabricModal, setShowFabricModal] = useState(false);
  const [txModalState, setTxModalState] = useState({ open: false, applied: false });
  const [selectedDesignId, setSelectedDesignId] = useState(null);
  const [toast, setToast] = useState(null);
  const [printSlip, setPrintSlip] = useState(null);

  useEffect(() => {
    if (!routeRestored) return;
    persistRoute(page, selectedDesignId);
  }, [routeRestored, page, selectedDesignId]);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
  }, []);

  const loadAll = useCallback(async (isInitial = false) => {
    if (!isInitial) setRefreshing(true);
    try {
      const [dash, p, w, d, fe, tx] = await Promise.all([
        api.getDashboard(),
        api.getParties(),
        api.getWorkers(),
        api.getDesigns(),
        api.getFabricEntries(),
        api.getTransactions(),
      ]);
      setDashboard(dash);
      setParties(p);
      setWorkers(w);
      setDesigns(d);
      setFabricEntries(fe);
      setTransactions(tx);
    } catch (err) {
      showToast(err.message || 'Failed to load data from API', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAll(true);
  }, [loadAll]);

  function toggleBilingual() {
    setBilingual((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('vf_bilingual', String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }

  const refreshPage = useCallback(async (targetPage) => {
    setRefreshing(true);
    try {
      if (targetPage === 'dashboard') {
        const dash = await api.getDashboard();
        setDashboard(dash);
      } else if (targetPage === 'fabric-in') {
        const [fe, p, d] = await Promise.all([
          api.getFabricEntries(),
          api.getParties(),
          api.getDesigns(),
        ]);
        setFabricEntries(fe);
        setParties(p);
        setDesigns(d);
      } else if (targetPage === 'step2') {
        const [tx, d, w] = await Promise.all([
          api.getTransactions(),
          api.getDesigns(),
          api.getWorkers(),
        ]);
        setTransactions(tx);
        setDesigns(d);
        setWorkers(w);
      } else if (targetPage === 'designs') {
        const [d, w] = await Promise.all([
          api.getDesigns(),
          api.getWorkers(),
        ]);
        setDesigns(d);
        setWorkers(w);
      } else if (targetPage === 'masters') {
        const [p, w] = await Promise.all([
          api.getParties(),
          api.getWorkers(),
        ]);
        setParties(p);
        setWorkers(w);
      }
    } catch (err) {
      showToast(err.message || 'Failed to load data from API', 'error');
    } finally {
      setRefreshing(false);
    }
  }, [showToast]);

  const refreshParties = useCallback(async () => {
    setRefreshing(true);
    try {
      setParties(await api.getParties());
    } catch (err) {
      showToast(err.message || 'Failed to load parties', 'error');
    } finally {
      setRefreshing(false);
    }
  }, [showToast]);

  const refreshWorkers = useCallback(async () => {
    setRefreshing(true);
    try {
      setWorkers(await api.getWorkers());
    } catch (err) {
      showToast(err.message || 'Failed to load workers', 'error');
    } finally {
      setRefreshing(false);
    }
  }, [showToast]);

  function handleNavigate(nextPage) {
    setPage(nextPage);
    if (nextPage !== 'designs') setSelectedDesignId(null);
    refreshPage(nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openNewFabricIn() {
    setPage('fabric-in');
    setShowFabricModal(true);
    refreshPage('fabric-in');
  }

  function openNewTx(type = 'ISSUE', presetDesignId = '', presetStageId = '') {
    setPage('step2');
    setTxModalState({ open: true, initType: type, presetDesignId, presetStageId, applied: false });
    refreshPage('step2');
  }

  function openDesignDetail(id) {
    setSelectedDesignId(id);
    setPage('designs');
    refreshPage('designs');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <div className="min-h-screen flex bg-[#E8ECF1] text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-64 shrink-0 bg-slate-950 text-white fixed inset-y-0 left-0 z-30">
        <div className="px-5 py-5 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-900/50">
              <Scissors className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-base font-extrabold tracking-tight leading-none">VastraFlow</p>
              <p className="text-[11px] text-slate-400 mt-1">Kapad, Karigar &amp; Hisab</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = page === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-bold transition cursor-pointer ${active
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-300 hover:bg-white/8 hover:text-white'
                  }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="flex-1 text-left">
                  <span className="block leading-tight">{item.label}</span>
                  {bilingual && <span className="block text-[11px] opacity-75 font-medium mt-0.5">{item.labelGu}</span>}
                </span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-2">
          <button
            type="button"
            onClick={toggleBilingual}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-white/8 hover:bg-white/12 text-xs font-semibold text-slate-200 cursor-pointer transition"
          >
            <span className="inline-flex items-center gap-2">
              <Languages className="w-4 h-4 text-indigo-400" />
              Language
            </span>
            <span className="px-2 py-0.5 rounded-md bg-indigo-500/30 text-indigo-200">
              {bilingual ? 'EN + ગુજ' : 'EN'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => loadAll(false)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white hover:bg-white/8 cursor-pointer transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            {bilingual ? 'Refresh (રીફ્રેશ)' : 'Refresh Data'}
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen w-full min-w-0">
        {/* Mobile Sticky Top Header */}
        <header className="lg:hidden sticky top-0 z-30 bg-slate-950 text-white px-4 py-3 flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center">
              <Scissors className="w-4 h-4 text-white" />
            </div>
            <div>
              <p className="text-sm font-extrabold leading-none">VastraFlow</p>
              <p className="text-[10px] text-slate-400 mt-0.5">Fabric In &amp; Work Jama</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleBilingual}
              className="px-2.5 py-1.5 rounded-lg bg-white/10 text-[11px] font-bold text-indigo-200 cursor-pointer"
            >
              {bilingual ? 'EN+ગુજ' : 'EN'}
            </button>
            <button
              type="button"
              onClick={() => loadAll(false)}
              className="p-1.5 rounded-lg bg-white/10 text-slate-200 cursor-pointer"
              aria-label="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-6 pb-24 lg:pb-8">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-24 text-slate-500">
              <RefreshCw className="w-6 h-6 animate-spin text-indigo-600 mb-3" />
              <p className="text-sm font-semibold">Loading VastraFlow...</p>
            </div>
          ) : (
            <>
              {page === 'dashboard' && (
                <DashboardPage
                  data={dashboard}
                  bilingual={bilingual}
                  onNavigate={handleNavigate}
                  onOpenNewFabricIn={openNewFabricIn}
                  onOpenNewTx={openNewTx}
                  onOpenDesign={openDesignDetail}
                />
              )}
              {page === 'fabric-in' && (
                <FabricInPage
                  entries={fabricEntries}
                  parties={parties}
                  designs={designs}
                  bilingual={bilingual}
                  showModal={showFabricModal}
                  setShowModal={setShowFabricModal}
                  onRefresh={() => loadAll(false)}
                  onToast={showToast}
                  onPrintSlip={setPrintSlip}
                  onOpenDesign={openDesignDetail}
                />
              )}
              {page === 'step2' && (
                <Step2Page
                  transactions={transactions}
                  designs={designs}
                  workers={workers}
                  bilingual={bilingual}
                  txModalState={txModalState}
                  setTxModalState={setTxModalState}
                  onRefresh={() => loadAll(false)}
                  onToast={showToast}
                  onPrintSlip={setPrintSlip}
                />
              )}
              {page === 'designs' && (
                <DesignsPage
                  designs={designs}
                  workers={workers}
                  bilingual={bilingual}
                  selectedDesignId={selectedDesignId}
                  setSelectedDesignId={setSelectedDesignId}
                  onRefresh={() => loadAll(false)}
                  onToast={showToast}
                  onQuickTx={openNewTx}
                />
              )}
              {page === 'masters' && (
                <MastersPage
                  parties={parties}
                  workers={workers}
                  bilingual={bilingual}
                  onRefresh={() => loadAll(false)}
                  onRefreshParties={refreshParties}
                  onRefreshWorkers={refreshWorkers}
                  onToast={showToast}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 safe-bottom shadow-[0_-4px_20px_rgba(15,23,42,0.06)]">
        <div className="grid grid-cols-5 px-1 pt-1.5 pb-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = page === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl transition cursor-pointer ${active ? 'text-indigo-700' : 'text-slate-500'
                  }`}
              >
                <div className={`px-2.5 sm:px-3 py-1 rounded-full transition ${active ? 'bg-indigo-50' : ''}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <span className={`text-[10px] leading-tight whitespace-nowrap ${active ? 'font-bold' : 'font-medium'}`}>
                  {item.mobileLabel || item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <PrintSlipModal slip={printSlip} onClose={() => setPrintSlip(null)} />
      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
