import { createContext, useContext, useMemo, useState } from 'react';
import { useCatalog } from '../catalog/catalogContext';

const StoreContext = createContext(null);
const KEY = 'vardiflor_store';

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be within StoreProvider');
  return ctx;
}

export function StoreProvider({ children }) {
  const { stores } = useCatalog();
  const [id, setId] = useState(() => {
    try { return localStorage.getItem(KEY); } catch { return null; }
  });

  // По умолчанию всегда первый магазин каталога
  const current = stores.find((s) => s.id === id) ?? stores[0] ?? null;

  const select = (storeId) => {
    setId(storeId);
    try { localStorage.setItem(KEY, storeId); } catch { /* приватный режим */ }
  };

  const value = useMemo(() => ({ stores, current, select }), [stores, current]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}
