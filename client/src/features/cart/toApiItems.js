// Корзина в формате, который ждёт сервер
export const toApiItems = (items) =>
  items.map((it) => ({ productId: it.product.id, size: it.size, qty: it.qty, addons: it.addons, addonCounts: it.addonCounts || Object.fromEntries(it.addons.map(id => [id, 1])) }));
