async function request(path, options) {
  const res = await fetch('/api' + path, {
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || data.message || (res.status === 429 ? 'Слишком много запросов. Подождите немного.' : `Ошибка сервера (${res.status}). Повторите попытку.`));
    err.field = data.field;
    err.status = res.status;
    throw err;
  }
  if (options?.method && options.method !== 'GET' && path !== '/quote' && typeof window !== 'undefined') {
    window.dispatchEvent(new Event('vardiflor:data-changed'));
  }
  return data;
}

const qs = (params) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== '' && v != null) p.set(k, v);
  const s = p.toString();
  return s ? `?${s}` : '';
};

const post = (path, body) => request(path, { method: 'POST', body: JSON.stringify(body ?? {}) });

export const api = {
  catalog: () => request('/catalog'),
  products: (params = {}) => request('/products' + qs(params)),
  product: (slug) => request(`/products/${encodeURIComponent(slug)}`),
  showcase: (storeId) => request(`/stores/${encodeURIComponent(storeId)}/showcase`),
  quote: (body) => post('/quote', body),
  order: (body) => post('/orders', body),
  myOrders: () => request('/orders'),
  claimOrder: (code) => post('/orders/claim', {code}),
  reviews: () => request('/reviews'),
  addReview: (body) => post('/reviews',body),
  myReviews: () => request('/my/reviews'),
  addReviewPhoto: async (id, file) => {
    const res = await fetch(`/api/reviews/${id}/photo`,{method:'POST',headers:{'Content-Type':file.type},body:file,credentials:'same-origin'});
    const data=await res.json();if(!res.ok)throw new Error(data.error || 'Не удалось отправить фотографию');return data;
  },
  me: () => request('/auth/me'),
  login: (body) => post('/auth/login', body),
  register: (body) => post('/auth/register', body),
  logout: () => post('/auth/logout'),
  admin: {
    orders: () => request('/admin/orders'),
    categories: () => request('/admin/categories'),
    createCategory: (body) => post('/admin/categories',body),
    renameCategory: (id,name) => request(`/admin/categories/${encodeURIComponent(id)}`,{method:'PATCH',body:JSON.stringify({name})}),
    deleteCategory: (id) => request(`/admin/categories/${encodeURIComponent(id)}`,{method:'DELETE'}),
    createSubcategory: (cat,body) => post(`/admin/categories/${encodeURIComponent(cat)}/subcategories`,body),
    renameSubcategory: (cat,id,name) => request(`/admin/categories/${encodeURIComponent(cat)}/subcategories/${encodeURIComponent(id)}`,{method:'PATCH',body:JSON.stringify({name})}),
    deleteSubcategory: (cat,id) => request(`/admin/categories/${encodeURIComponent(cat)}/subcategories/${encodeURIComponent(id)}`,{method:'DELETE'}),
    reviews: () => request('/admin/reviews'),
    approveReview: (id, approved) => request(`/admin/reviews/${id}`, {method:'PATCH',body:JSON.stringify({approved})}),
    deleteReview: (id) => request(`/admin/reviews/${id}`, {method:'DELETE'}),
    setOrderStatus: (code, status) => request(`/admin/orders/${encodeURIComponent(code)}`, { method: 'PATCH', body: JSON.stringify({ status }) }),
    stats: () => request('/admin/stats'),
    addons: () => request('/admin/addons'),
    createAddon: body => post('/admin/addons',body),
    patchAddon: (id,body) => request(`/admin/addons/${encodeURIComponent(id)}`,{method:'PATCH',body:JSON.stringify(body)}),
    removeAddon: id => request(`/admin/addons/${encodeURIComponent(id)}`,{method:'DELETE'}),
    stores: () => request('/admin/stores'),
    disableStore: (id) => request(`/admin/stores/${encodeURIComponent(id)}`,{method:'DELETE'}),
    restoreStore: (id) => post(`/admin/stores/${encodeURIComponent(id)}/restore`,{}),
    patchStore: (id, body) => request(`/admin/stores/${encodeURIComponent(id)}`,{method:'PATCH',body:JSON.stringify(body)}),
    setStoreShowcase: (storeId, productIds) => request(`/admin/stores/${encodeURIComponent(storeId)}/showcase`, { method: 'PUT', body: JSON.stringify({ productIds }) }),
    products: () => request('/admin/products'),
    createProduct: (body) => post('/admin/products', body),
    patchProduct: (id, body) => request(`/admin/products/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
    deleteProduct: (id) => request(`/admin/products/${id}`, { method: 'DELETE' }),
    uploadPhoto: async (id, file) => {
      const res = await fetch(`/api/admin/products/${id}/photos`, { method: 'POST', headers: { 'Content-Type': file.type }, body: file, credentials: 'same-origin' });
      const data = await res.json(); if (!res.ok) throw new Error(data.error || 'Ошибка загрузки'); return data;
    },
    primaryPhoto: (id, index) => request(`/admin/products/${id}/photos`, { method: 'PATCH', body: JSON.stringify({ index }) }),
    deletePhoto: (id, index) => request(`/admin/products/${id}/photos/${index}`, { method: 'DELETE' }),
  },
};
