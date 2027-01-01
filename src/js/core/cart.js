/**
 * Module cart.js
 * Gestion du panier client persisté dans localStorage.
 */

const CART_KEY = 'motovente_cart_v1';

export function getCart() {
  try {
    const raw = localStorage.getItem(CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCart(items) {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(items));
  } catch (error) {
    console.error('[Cart] Erreur sauvegarde panier:', error);
  }
}

/**
 * Ajoute un produit (moto ou accessoire) au panier.
 * @param {'motos'|'accessoires'} entityType
 * @param {Record<string, any>} item
 * @param {number} quantity
 */
export function addToCart(entityType, item, quantity = 1) {
  const cart = getCart();
  const maxStock = Math.max(1, Number(item.stock) || 1);
  const qty = Math.max(1, Math.min(maxStock, Number(quantity) || 1));
  const title = entityType === 'motos' ? `${item.marque} ${item.modele}` : item.nom;
  const existing = cart.find((c) => c.entityType === entityType && c.id === item.id);

  if (existing) {
    existing.quantity = Math.min(maxStock, existing.quantity + qty);
    existing.maxStock = maxStock;
  } else {
    cart.push({
      id: item.id,
      entityType,
      categorie: entityType === 'motos' ? 'Motos' : 'Accessoires',
      title,
      brand: item.marque || '',
      subCategory: item.categorie || '',
      price: Number(item.prix) || 0,
      image: item.image || '',
      quantity: qty,
      maxStock,
    });
  }
  saveCart(cart);
  return cart;
}

export function updateCartQuantity(entityType, id, deltaOrQty, absolute = false) {
  const cart = getCart();
  const idx = cart.findIndex((c) => c.entityType === entityType && c.id === id);
  if (idx === -1) return cart;

  const nextQty = absolute ? Number(deltaOrQty) : cart[idx].quantity + Number(deltaOrQty);
  if (nextQty <= 0) {
    cart.splice(idx, 1);
  } else {
    cart[idx].quantity = Math.min(cart[idx].maxStock || 99, nextQty);
  }
  saveCart(cart);
  return cart;
}

export function removeFromCart(entityType, id) {
  const next = getCart().filter((c) => !(c.entityType === entityType && c.id === id));
  saveCart(next);
  return next;
}

export function clearCart() {
  saveCart([]);
}

export function getCartCount() {
  return getCart().reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
}

export function getCartTotal() {
  return getCart().reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 0), 0);
}
