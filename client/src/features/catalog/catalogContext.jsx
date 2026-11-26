import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../../shared/lib/api';

const EMPTY = { categories: [], occasions: [], sizes: [], addons: [], slots: [], stores: [] };
const CatalogContext = createContext(null);

export function useCatalog() {
  const ctx = useContext(CatalogContext);
  if (!ctx) throw new Error('useCatalog must be within CatalogProvider');
  return ctx;
}

// Справочники (категории, размеры, допы, слоты, магазины) грузим один раз на всё приложение
export function CatalogProvider({ children }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    const reload = () => api.catalog().then(next => {if(active){setData(next);setError(null)}}, err => {if(active)setError(err)});
    reload();
    window.addEventListener('vardiflor:catalog-changed', reload);
    // New catalog/add-on settings from the admin can be seen by another tab as well.
    const onFocus = () => reload();
    window.addEventListener('focus', onFocus);
    return () => { active = false; window.removeEventListener('vardiflor:catalog-changed', reload); window.removeEventListener('focus', onFocus); };
  }, []);

  const value = useMemo(() => ({ ...EMPTY, ...(data ?? {}), loaded: !!data, error }), [data, error]);
  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}
