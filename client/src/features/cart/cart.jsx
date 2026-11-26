import { createContext, useContext, useState, useEffect, useCallback } from 'react';

const CartContext = createContext();

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be within CartProvider');
  return ctx;
}

function load() {
  try {
    const raw = localStorage.getItem('vardiflor_cart');
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

function save(items) {
  try { localStorage.setItem('vardiflor_cart', JSON.stringify(items)); } catch {}
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(load);
  const [toast, setToast] = useState('');
  const [offerAccepted, setOfferAccepted] = useState(false);

  useEffect(() => { save(items); }, [items]);

  const add = useCallback((product, size = 's', addons = []) => {
    setToast(`«${product.name}» добавлен в корзину`);
    const sorted = [...addons].sort();
    const same = (it) =>
      it.product.id === product.id && it.size === size && it.addons.join(',') === sorted.join(',');
    setItems(prev =>
      prev.some(same)
        ? prev.map(it => (same(it) ? { ...it, qty: Math.min(it.qty + 1, 20) } : it))
        : [...prev, { product, size, addons: sorted, addonCounts: Object.fromEntries(sorted.map(id=>[id,1])), qty: 1 }],
    );
  }, []);

  const update = useCallback((index, qty) => {
    setItems(prev => prev.map((it, i) => i === index ? { ...it, qty: Math.max(1, Math.min(20, qty)) } : it));
  }, []);

  const updateAddons = useCallback((index, addons) => {
    setItems(prev => prev.map((it,i)=>i===index?{...it,addons:[...new Set(addons)].sort(),addonCounts:Object.fromEntries([...new Set(addons)].map(id=>[id,it.addonCounts?.[id]||1]))}:it));
  },[]);

  const updateAddonCount = useCallback((index, addonId, count) => {
    setItems(prev => prev.map((it,i) => i === index && it.addons.includes(addonId) ? { ...it, addonCounts: { ...Object.fromEntries(it.addons.map(id => [id, it.addonCounts?.[id] || 1])), [addonId]: Math.max(1, Math.min(20, count)) } } : it));
  }, []);

  const remove = useCallback((index) => {
    setItems(prev => prev.filter((_, i) => i !== index));
  }, []);

  const clear = useCallback(() => { setItems([]); setOfferAccepted(false); }, []);

  useEffect(() => { if(!toast)return; const timer=setTimeout(()=>setToast(''),2800); return ()=>clearTimeout(timer); },[toast]);
  const count = items.reduce((s, it) => s + it.qty, 0);

  return (
    <CartContext.Provider value={{ items, count, add, update, updateAddons, updateAddonCount, remove, clear, offerAccepted, setOfferAccepted }}>
      {children}
      {toast && <div role="status" aria-live="polite" style={{position:'fixed',bottom:24,right:24,zIndex:120,background:'var(--poppy)',color:'#fff',padding:'15px 24px',borderRadius:16,boxShadow:'0 16px 45px #30204a33',maxWidth:'min(440px,calc(100vw - 40px))',fontWeight:600}}>{toast}</div>}
    </CartContext.Provider>
  );
}
