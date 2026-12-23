const rawBase = (process.env.NEXT_PUBLIC_API_BASE_URL || '/api').trim();
export const API_BASE_URL = (rawBase || '/api').replace(/\/+$/, '');
const BASE = API_BASE_URL;

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error) msg = data.error;
    } catch {
      // ignore non-JSON errors
    }
    throw new Error(msg);
  }
  return res.json();
}

export const api = {
  getDashboard: () => request('/dashboard'),

  // Parties
  getParties: () => request('/parties'),
  createParty: (data) => request('/parties', { method: 'POST', body: JSON.stringify(data) }),
  updateParty: (id, data) => request(`/parties/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteParty: (id) => request(`/parties/${id}`, { method: 'DELETE' }),

  // Workers
  getWorkers: () => request('/workers'),
  getWorkerLedger: (id) => request(`/workers/${id}/ledger`),
  createWorker: (data) => request('/workers', { method: 'POST', body: JSON.stringify(data) }),
  updateWorker: (id, data) => request(`/workers/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteWorker: (id) => request(`/workers/${id}`, { method: 'DELETE' }),

  // Designs
  getDesigns: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)).toString();
    return request(`/designs${qs ? `?${qs}` : ''}`);
  },
  getDesign: (id) => request(`/designs/${id}`),
  createDesign: (data) => request('/designs', { method: 'POST', body: JSON.stringify(data) }),
  updateDesign: (id, data) => request(`/designs/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  saveDesignStages: (id, stages) => request(`/designs/${id}/stages`, { method: 'PUT', body: JSON.stringify({ stages }) }),
  deleteDesign: (id) => request(`/designs/${id}`, { method: 'DELETE' }),

  // Fabric In
  getFabricEntries: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)).toString();
    return request(`/fabric-in${qs ? `?${qs}` : ''}`);
  },
  getFabricEntry: (id) => request(`/fabric-in/${id}`),
  createFabricEntry: (data) => request('/fabric-in', { method: 'POST', body: JSON.stringify(data) }),
  updateFabricEntry: (id, data) => request(`/fabric-in/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteFabricEntry: (id) => request(`/fabric-in/${id}`, { method: 'DELETE' }),

  // Step 2 Transactions
  getTransactions: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)).toString();
    return request(`/transactions${qs ? `?${qs}` : ''}`);
  },
  createTransaction: (data) => request('/transactions', { method: 'POST', body: JSON.stringify(data) }),
  updateTransaction: (id, data) => request(`/transactions/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteTransaction: (id) => request(`/transactions/${id}`, { method: 'DELETE' }),
};
