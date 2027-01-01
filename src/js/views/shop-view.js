/**
 * Module shop-view.js
 * Espace client / Boutique publique (accessible sans connexion) :
 * - Barre de navigation boutique sobre (logo, liens, panier, langue, thème, compte)
 * - Accueil & catalogue motos + accessoires (recherche debounced, filtres, tri)
 * - Page détails produit avec sélecteur de quantité
 * - Panier et validation de commande (Paiement à la livraison)
 * - Page « Mes commandes » filtrée pour le client connecté
 */
import { t, getLang } from '../core/i18n.js';
import { getSession, isAdmin, isClient } from '../core/auth.js';
import { getCollection } from '../core/storage.js';
import { getCart, getCartCount, getCartTotal } from '../core/cart.js';
import { escapeHtml, formatCurrency, resolveImagePath, statusColorClass } from '../core/utils.js';
import { Moto, Accessoire } from '../models/entities.js';
import { ICONS } from '../components/layout.js';

const shopState = {
  type: 'all', // 'all' | 'motos' | 'accessoires'
  subCategory: '',
  search: '',
  sort: 'default', // 'default' | 'price_asc' | 'price_desc'
};

export function getShopState() {
  return shopState;
}

export function setShopState(patch) {
  Object.assign(shopState, patch);
}

const SHOP_ICONS = {
  cart: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>`,
  search: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>`,
  gear: `<svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a7 7 0 0 0-7 7v4a3 3 0 0 0 3 3h11l2-3a7 7 0 0 0-9-11Z"/><path d="M14 10h7"/></svg>`,
  trash: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>`,
  arrowLeft: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>`,
};

function resolveProductImage(entityType, item) {
  const raw = resolveImagePath(item.image);
  if (raw) return raw;
  return entityType === 'motos'
    ? Moto.defaultImageFor(item.categorie)
    : Accessoire.defaultImageFor(item.categorie);
}

function getAllCatalogProducts() {
  const motos = getCollection('motos').map((m) => ({
    entityType: 'motos',
    id: m.id,
    title: `${m.marque} ${m.modele}`,
    brand: m.marque,
    subCategory: m.categorie,
    price: Number(m.prix) || 0,
    stock: Number(m.stock) || 0,
    status: m.statut || (Number(m.stock) > 0 ? 'Disponible' : 'Rupture'),
    image: resolveProductImage('motos', m),
    meta: `${m.categorie} · ${m.annee} · ${m.cylindree} cc`,
    raw: m,
  }));

  const accessoires = getCollection('accessoires').map((a) => ({
    entityType: 'accessoires',
    id: a.id,
    title: a.nom,
    brand: a.marque,
    subCategory: a.categorie,
    price: Number(a.prix) || 0,
    stock: Number(a.stock) || 0,
    status: a.statut || (Number(a.stock) > 0 ? 'Disponible' : 'Rupture'),
    image: resolveProductImage('accessoires', a),
    meta: `${a.marque} · ${a.categorie}`,
    raw: a,
  }));

  return [...motos, ...accessoires];
}

export function getFilteredCatalogProducts() {
  const all = getAllCatalogProducts();
  const q = shopState.search.trim().toLowerCase();

  let list = all.filter((p) => {
    if (shopState.type !== 'all' && p.entityType !== shopState.type) return false;
    if (shopState.subCategory && p.subCategory !== shopState.subCategory) return false;
    if (q) {
      const hay = `${p.id} ${p.title} ${p.brand} ${p.subCategory} ${p.meta}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (shopState.sort === 'price_asc') {
    list = [...list].sort((a, b) => a.price - b.price);
  } else if (shopState.sort === 'price_desc') {
    list = [...list].sort((a, b) => b.price - a.price);
  }

  return list;
}

export function getAvailableSubCategories() {
  const base = getAllCatalogProducts().filter(
    (p) => shopState.type === 'all' || p.entityType === shopState.type
  );
  return [...new Set(base.map((p) => p.subCategory))].sort();
}

export function renderShopLayout(route, { isDark }) {
  const session = getSession();
  const lang = getLang();
  const cartCount = getCartCount();
  const admin = isAdmin();
  const client = isClient();

  return `
    <div class="shop-shell">
      <header class="shop-header">
        <div class="shop-header-inner">
          <a href="#/shop" class="shop-brand" data-action="navigate" data-view="shop">
            <span class="brand-mark" aria-hidden="true">${ICONS.brand}</span>
            <span class="brand-wordmark">${escapeHtml(t('appName'))}</span>
          </a>

          <nav class="shop-nav" aria-label="Navigation boutique">
            <button type="button" class="shop-nav-link ${route.view === 'shop' && shopState.type === 'all' ? 'active' : ''}" data-action="shop-nav-type" data-type="all">
              ${escapeHtml(t('nav.shop'))}
            </button>
            <button type="button" class="shop-nav-link ${route.view === 'shop' && shopState.type === 'motos' ? 'active' : ''}" data-action="shop-nav-type" data-type="motos">
              ${escapeHtml(t('nav.motos'))}
            </button>
            <button type="button" class="shop-nav-link ${route.view === 'shop' && shopState.type === 'accessoires' ? 'active' : ''}" data-action="shop-nav-type" data-type="accessoires">
              ${escapeHtml(t('nav.accessoires'))}
            </button>
            ${
              client
                ? `<button type="button" class="shop-nav-link ${route.view === 'my-orders' ? 'active' : ''}" data-action="navigate" data-view="my-orders">
                    ${escapeHtml(t('nav.myOrders'))}
                  </button>`
                : ''
            }
            ${
              admin
                ? `<button type="button" class="shop-nav-link" data-action="navigate" data-view="dashboard">
                    ${escapeHtml(t('nav.adminSpace'))}
                  </button>`
                : ''
            }
          </nav>

          <div class="shop-actions">
            <button type="button" class="btn btn-secondary btn-sm" data-action="navigate" data-view="cart" aria-label="${escapeHtml(t('nav.cart'))}">
              ${SHOP_ICONS.cart}
              <span class="hide-mobile">${escapeHtml(t('nav.cart'))}</span>
              <span class="mono" id="shop-cart-count">(${cartCount})</span>
            </button>
            <select class="lang-select" data-action="change-lang" aria-label="Langue">
              <option value="fr" ${lang === 'fr' ? 'selected' : ''}>FR</option>
              <option value="ar" ${lang === 'ar' ? 'selected' : ''}>AR</option>
              <option value="en" ${lang === 'en' ? 'selected' : ''}>EN</option>
            </select>
            <button type="button" class="btn btn-secondary btn-icon" data-action="toggle-theme" aria-label="${escapeHtml(isDark ? t('nav.lightMode') : t('nav.darkMode'))}">
              ${isDark ? ICONS.sun : ICONS.moon}
            </button>
            ${
              session
                ? `<button type="button" class="btn btn-ghost btn-sm" data-action="logout" title="${escapeHtml(session.name)}">
                    ${escapeHtml(t('nav.logout'))}
                  </button>`
                : `<button type="button" class="btn btn-primary btn-sm" data-action="navigate" data-view="login">
                    ${escapeHtml(t('nav.login'))}
                  </button>`
            }
          </div>
        </div>
      </header>

      <main class="shop-main" id="shop-view-container"></main>

      <footer class="shop-footer">
        <div class="shop-footer-inner">
          <span class="brand-wordmark" style="font-size:14px;">© 2026 ${escapeHtml(t('appName'))}</span>
          <span>${escapeHtml(t('appTagline'))} · ${escapeHtml(t('shop.paymentMethod'))}</span>
        </div>
      </footer>
    </div>
  `;
}

export function renderCatalogGridContent() {
  const products = getFilteredCatalogProducts();

  if (products.length === 0) {
    return `
      <div class="empty-state panel" style="margin-top:16px;">
        <h3>${escapeHtml(t('crud.emptyTitle'))}</h3>
        <p>${escapeHtml(t('crud.emptyDesc'))}</p>
        <button type="button" class="btn btn-secondary" data-action="shop-reset-filters">
          ${escapeHtml(t('nav.resetData'))}
        </button>
      </div>
    `;
  }

  return `
    <div class="catalog-meta tabular">${products.length} ${escapeHtml(t('shop.results'))}</div>
    <div class="product-grid">
      ${products
        .map((p) => {
          const outOfStock = p.stock <= 0;
          const mediaHtml = `
            <img
              src="${escapeHtml(p.image)}"
              alt="${escapeHtml(p.title)}"
              referrerpolicy="no-referrer"
              loading="lazy"
              onerror="this.hidden=true;this.nextElementSibling.hidden=false;"
            />
            <div class="product-plate" hidden aria-hidden="true">${SHOP_ICONS.gear}<span>${escapeHtml(p.brand)}</span></div>
          `;

          return `
            <article class="product-card">
              <a href="#/product/${p.entityType}/${encodeURIComponent(p.id)}" class="product-media" data-action="shop-detail" data-entity="${p.entityType}" data-id="${escapeHtml(p.id)}">
                ${mediaHtml}
              </a>
              <div class="product-body">
                <div class="product-kicker">${escapeHtml(p.meta)}</div>
                <h3 class="product-title">
                  <a href="#/product/${p.entityType}/${encodeURIComponent(p.id)}" data-action="shop-detail" data-entity="${p.entityType}" data-id="${escapeHtml(p.id)}">
                    ${escapeHtml(p.title)}
                  </a>
                </h3>
                <div class="product-price-row">
                  <span class="product-price mono">${escapeHtml(formatCurrency(p.price))}</span>
                  <span class="${outOfStock ? 'status-danger' : p.stock <= 3 ? 'status-warning' : 'status-positive'}" style="font-size:12px;">
                    ${escapeHtml(outOfStock ? t('shop.outOfStock') : `${t('shop.inStock')} (${p.stock})`)}
                  </span>
                </div>
                <div class="product-actions">
                  <button type="button" class="btn btn-secondary btn-sm" data-action="shop-detail" data-entity="${p.entityType}" data-id="${escapeHtml(p.id)}">
                    ${escapeHtml(t('shop.viewDetails'))}
                  </button>
                  <button
                    type="button"
                    class="btn btn-primary btn-sm"
                    data-action="cart-add"
                    data-entity="${p.entityType}"
                    data-id="${escapeHtml(p.id)}"
                    ${outOfStock ? 'disabled' : ''}
                  >
                    ${escapeHtml(t('shop.addToCart'))}
                  </button>
                </div>
              </div>
            </article>
          `;
        })
        .join('')}
    </div>
  `;
}

export function renderCatalogView() {
  const subCategories = getAvailableSubCategories();

  return `
    <section class="shop-hero">
      <img
        src="/src/assets/images/login_moto_showroom_1798822806676.jpg"
        alt="Showroom RAGE RIDE"
        referrerpolicy="no-referrer"
      />
      <div class="shop-hero-content">
        <h1 class="hero-brand-title">${escapeHtml(t('shop.heroTitle'))}</h1>
        <div class="hero-slogan">${escapeHtml(t('shop.heroSlogan'))}</div>
        <p>${escapeHtml(t('shop.heroSubtitle'))}</p>
        <a href="#catalog-section" class="btn btn-primary btn-hero" data-action="scroll-catalog">
          ${escapeHtml(t('shop.heroCta'))}
        </a>
      </div>
    </section>

    <section id="catalog-section" class="catalog-section">
      <div class="catalog-toolbar">
        <div class="segmented" role="tablist" aria-label="Type de produit">
          <button type="button" class="seg-btn ${shopState.type === 'all' ? 'active' : ''}" data-action="shop-filter-type" data-type="all">
            ${escapeHtml(t('shop.allProducts'))}
          </button>
          <button type="button" class="seg-btn ${shopState.type === 'motos' ? 'active' : ''}" data-action="shop-filter-type" data-type="motos">
            ${escapeHtml(t('nav.motos'))}
          </button>
          <button type="button" class="seg-btn ${shopState.type === 'accessoires' ? 'active' : ''}" data-action="shop-filter-type" data-type="accessoires">
            ${escapeHtml(t('nav.accessoires'))}
          </button>
        </div>

        <div class="catalog-filters">
          <div class="search-wrap" style="flex: 1 1 220px; max-width: 300px;">
            ${SHOP_ICONS.search}
            <input
              type="search"
              class="input"
              id="shop-search-input"
              data-action="shop-search"
              value="${escapeHtml(shopState.search)}"
              placeholder="${escapeHtml(t('shop.searchPlaceholder'))}"
              aria-label="${escapeHtml(t('shop.searchPlaceholder'))}"
            />
          </div>

          <select class="select filter-select" data-action="shop-subcategory" aria-label="${escapeHtml(t('fields.categorie'))}">
            <option value="">${escapeHtml(t('fields.categorie'))}: ${escapeHtml(t('crud.allFilter'))}</option>
            ${subCategories
              .map(
                (cat) => `<option value="${escapeHtml(cat)}" ${shopState.subCategory === cat ? 'selected' : ''}>${escapeHtml(cat)}</option>`
              )
              .join('')}
          </select>

          <select class="select filter-select" data-action="shop-sort" aria-label="Tri">
            <option value="default" ${shopState.sort === 'default' ? 'selected' : ''}>${escapeHtml(t('shop.sortDefault'))}</option>
            <option value="price_asc" ${shopState.sort === 'price_asc' ? 'selected' : ''}>${escapeHtml(t('shop.sortPriceAsc'))}</option>
            <option value="price_desc" ${shopState.sort === 'price_desc' ? 'selected' : ''}>${escapeHtml(t('shop.sortPriceDesc'))}</option>
          </select>
        </div>
      </div>

      <div id="catalog-grid-region">
        ${renderCatalogGridContent()}
      </div>
    </section>
  `;
}

export function renderProductDetailView(entityType, id) {
  const item = getCollection(entityType).find((x) => x.id === id);
  if (!item) {
    return `
      <div class="empty-state panel" style="margin-top:32px;">
        <h3>${escapeHtml(t('crud.emptyTitle'))}</h3>
        <button type="button" class="btn btn-secondary" data-action="navigate" data-view="shop">
          ${escapeHtml(t('shop.backCatalog'))}
        </button>
      </div>
    `;
  }

  const isMoto = entityType === 'motos';
  const title = isMoto ? `${item.marque} ${item.modele}` : item.nom;
  const outOfStock = (Number(item.stock) || 0) <= 0;
  const specs = isMoto
    ? [
        [t('fields.id'), item.id],
        [t('fields.marque'), item.marque],
        [t('fields.categorie'), item.categorie],
        [t('fields.annee'), item.annee],
        [t('fields.cylindree'), `${item.cylindree} cc`],
        [t('fields.puissance'), `${item.puissance} ch`],
        [t('fields.couleur'), item.couleur],
        [t('fields.stock'), item.stock],
      ]
    : [
        [t('fields.id'), item.id],
        [t('fields.marque'), item.marque],
        [t('fields.categorie'), item.categorie],
        [t('fields.compatibilite'), item.compatibilite],
        [t('fields.stock'), item.stock],
      ];

  return `
    <div style="margin-bottom: 18px;">
      <button type="button" class="btn btn-ghost btn-sm" data-action="navigate" data-view="shop">
        ${SHOP_ICONS.arrowLeft}
        <span>${escapeHtml(t('shop.backCatalog'))}</span>
      </button>
    </div>

    <div class="product-detail-layout panel">
      <div class="product-detail-media">
        <img
          src="${escapeHtml(resolveProductImage(entityType, item))}"
          alt="${escapeHtml(title)}"
          referrerpolicy="no-referrer"
          onerror="this.hidden=true;this.nextElementSibling.hidden=false;"
        />
        <div class="product-plate large" hidden aria-hidden="true">${SHOP_ICONS.gear}<span>${escapeHtml(item.marque)}</span></div>
      </div>

      <div class="product-detail-info">
        <div class="product-kicker">${escapeHtml(item.marque)} · ${escapeHtml(item.categorie)}</div>
        <h1>${escapeHtml(title)}</h1>
        <div class="product-detail-price mono">${escapeHtml(formatCurrency(item.prix))}</div>
        <p class="${outOfStock ? 'status-danger' : 'status-positive'}" style="font-size:13px;">
          ${escapeHtml(outOfStock ? t('shop.outOfStock') : `${t('shop.inStock')} — ${item.stock}`)}
        </p>

        <p style="color:var(--text-secondary);font-size:13.5px;margin-top:8px;">
          ${escapeHtml(t('shop.paymentHint'))}
        </p>

        <div class="product-buy-row">
          <label for="detail-qty" style="font-size:13px;font-weight:600;">${escapeHtml(t('shop.quantity'))}</label>
          <input
            id="detail-qty"
            type="number"
            class="input mono"
            style="width:88px;"
            value="1"
            min="1"
            max="${Math.max(1, Number(item.stock) || 1)}"
            ${outOfStock ? 'disabled' : ''}
          />
          <button
            type="button"
            class="btn btn-primary"
            data-action="cart-add-detail"
            data-entity="${entityType}"
            data-id="${escapeHtml(item.id)}"
            ${outOfStock ? 'disabled' : ''}
          >
            ${SHOP_ICONS.cart}
            <span>${escapeHtml(t('shop.addToCart'))}</span>
          </button>
        </div>

        <h3 style="font-size:14px;margin-top:20px;margin-bottom:8px;">${escapeHtml(t('shop.specsTitle'))}</h3>
        <dl class="detail-list compact">
          ${specs
            .map(
              ([label, val]) => `
              <div class="detail-item">
                <dt>${escapeHtml(label)}</dt>
                <dd class="tabular">${escapeHtml(val ?? '-')}</dd>
              </div>`
            )
            .join('')}
        </dl>
      </div>
    </div>
  `;
}

export function renderCartView() {
  const cart = getCart();
  const total = getCartTotal();
  const session = getSession();

  if (cart.length === 0) {
    return `
      <div class="page-header">
        <h1>${escapeHtml(t('shop.cartTitle'))}</h1>
      </div>
      <div class="empty-state panel">
        <h3>${escapeHtml(t('shop.cartEmptyTitle'))}</h3>
        <p>${escapeHtml(t('shop.cartEmptyDesc'))}</p>
        <button type="button" class="btn btn-primary" data-action="navigate" data-view="shop">
          ${escapeHtml(t('shop.continueShopping'))}
        </button>
      </div>
    `;
  }

  return `
    <div class="page-header">
      <div>
        <h1>${escapeHtml(t('shop.cartTitle'))}</h1>
        <p class="page-subtitle">${escapeHtml(t('shop.paymentMethod'))}</p>
      </div>
      <button type="button" class="btn btn-secondary" data-action="navigate" data-view="shop">
        ${escapeHtml(t('shop.backCatalog'))}
      </button>
    </div>

    <div class="cart-layout">
      <section class="panel">
        <div class="cart-list">
          ${cart
            .map(
              (item) => `
              <div class="cart-row">
                <div class="cart-row-media">
                  <img
                    src="${escapeHtml(resolveProductImage(item.entityType, { image: item.image, categorie: item.subCategory }))}"
                    alt="${escapeHtml(item.title)}"
                    referrerpolicy="no-referrer"
                    onerror="this.hidden=true;this.nextElementSibling.hidden=false;"
                  />
                  <div class="product-plate mini" hidden aria-hidden="true">${SHOP_ICONS.gear}</div>
                </div>
                <div class="cart-row-info">
                  <div class="product-kicker">${escapeHtml(item.categorie)} · ${escapeHtml(item.subCategory)}</div>
                  <div class="cell-strong">${escapeHtml(item.title)}</div>
                  <div class="mono" style="font-size:13px;color:var(--text-secondary);">${escapeHtml(formatCurrency(item.price))}</div>
                </div>
                <div class="cart-qty-controls">
                  <button type="button" class="btn btn-secondary btn-icon btn-sm" data-action="cart-qty" data-entity="${item.entityType}" data-id="${escapeHtml(item.id)}" data-delta="-1" aria-label="-">−</button>
                  <span class="mono" style="min-width:24px;text-align:center;">${item.quantity}</span>
                  <button type="button" class="btn btn-secondary btn-icon btn-sm" data-action="cart-qty" data-entity="${item.entityType}" data-id="${escapeHtml(item.id)}" data-delta="1" aria-label="+">+</button>
                </div>
                <div class="cart-row-total mono">${escapeHtml(formatCurrency(item.price * item.quantity))}</div>
                <button type="button" class="btn btn-danger-ghost btn-icon" data-action="cart-remove" data-entity="${item.entityType}" data-id="${escapeHtml(item.id)}" aria-label="${escapeHtml(t('shop.remove'))}">
                  ${SHOP_ICONS.trash}
                </button>
              </div>`
            )
            .join('')}
        </div>
      </section>

      <aside class="panel checkout-card">
        <h3>${escapeHtml(t('shop.checkoutTitle'))}</h3>
        <div class="checkout-summary-line">
          <span>${escapeHtml(t('shop.subtotal'))}</span>
          <strong class="mono">${escapeHtml(formatCurrency(total))}</strong>
        </div>
        <div class="checkout-cod">
          <strong>${escapeHtml(t('shop.paymentMethod'))}</strong>
          <p>${escapeHtml(t('shop.paymentHint'))}</p>
        </div>

        ${
          !session
            ? `
              <div class="notice-bar" style="margin-top:14px;">${escapeHtml(t('shop.loginToCheckout'))}</div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button type="button" class="btn btn-primary" style="flex:1;" data-action="navigate" data-view="login">
                  ${escapeHtml(t('nav.login'))}
                </button>
                <button type="button" class="btn btn-secondary" style="flex:1;" data-action="navigate" data-view="register">
                  ${escapeHtml(t('nav.register'))}
                </button>
              </div>
            `
            : `
              <form id="checkout-form" novalidate style="margin-top:16px;">
                <div class="field" style="margin-bottom:12px;">
                  <label for="co-name">${escapeHtml(t('shop.fullName'))} *</label>
                  <input id="co-name" name="name" type="text" class="input" required value="${escapeHtml(session.name || '')}" />
                </div>
                <div class="field" style="margin-bottom:12px;">
                  <label for="co-phone">${escapeHtml(t('shop.phone'))} *</label>
                  <input id="co-phone" name="phone" type="tel" class="input" required value="${escapeHtml(session.telephone || '')}" placeholder="+33 6 12 34 56 78" />
                </div>
                <div class="field" style="margin-bottom:12px;">
                  <label for="co-city">${escapeHtml(t('shop.city'))} *</label>
                  <input id="co-city" name="city" type="text" class="input" required value="${escapeHtml(session.ville || '')}" placeholder="Lyon" />
                </div>
                <div class="field" style="margin-bottom:16px;">
                  <label for="co-address">${escapeHtml(t('shop.address'))} *</label>
                  <input id="co-address" name="address" type="text" class="input" required placeholder="12 Rue de la République" />
                </div>
                <button type="submit" class="btn btn-primary" style="width:100%;height:42px;">
                  ${escapeHtml(t('shop.confirmOrder'))}
                </button>
              </form>
            `
        }
      </aside>
    </div>
  `;
}

export function renderMyOrdersView() {
  const session = getSession();
  const commandes = getCollection('commandes');

  const myOrders = commandes
    .filter(
      (o) =>
        (o.clientEmail && session?.email && o.clientEmail.toLowerCase() === session.email.toLowerCase()) ||
        (session?.name && o.client === session.name)
    )
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

  if (myOrders.length === 0) {
    return `
      <div class="page-header">
        <div>
          <h1>${escapeHtml(t('shop.myOrdersTitle'))}</h1>
          <p class="page-subtitle">${escapeHtml(t('shop.myOrdersSubtitle'))}</p>
        </div>
      </div>
      <div class="empty-state panel">
        <h3>${escapeHtml(t('shop.myOrdersEmptyTitle'))}</h3>
        <p>${escapeHtml(t('shop.myOrdersEmptyDesc'))}</p>
        <button type="button" class="btn btn-primary" data-action="navigate" data-view="shop">
          ${escapeHtml(t('shop.continueShopping'))}
        </button>
      </div>
    `;
  }

  return `
    <div class="page-header">
      <div>
        <h1>${escapeHtml(t('shop.myOrdersTitle'))}</h1>
        <p class="page-subtitle">${escapeHtml(t('shop.myOrdersSubtitle'))}</p>
      </div>
      <button type="button" class="btn btn-secondary" data-action="navigate" data-view="shop">
        ${escapeHtml(t('shop.continueShopping'))}
      </button>
    </div>

    <section class="panel">
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>${escapeHtml(t('fields.id'))}</th>
              <th>${escapeHtml(t('shop.orderDate'))}</th>
              <th>${escapeHtml(t('shop.orderItems'))}</th>
              <th class="num">${escapeHtml(t('shop.quantity'))}</th>
              <th class="num">${escapeHtml(t('shop.orderAmount'))}</th>
              <th>${escapeHtml(t('shop.orderPayment'))}</th>
              <th>${escapeHtml(t('shop.orderStatus'))}</th>
            </tr>
          </thead>
          <tbody>
            ${myOrders
              .map(
                (order) => `
                <tr>
                  <td class="mono">${escapeHtml(order.id)}</td>
                  <td class="mono">${escapeHtml(order.date)}</td>
                  <td class="cell-strong">${escapeHtml(order.article)}</td>
                  <td class="num mono">${escapeHtml(order.quantite)}</td>
                  <td class="num mono">${escapeHtml(formatCurrency(order.montant))}</td>
                  <td>${escapeHtml(order.paiement)}</td>
                  <td><span class="${statusColorClass(order.statut)}">${escapeHtml(order.statut)}</span></td>
                </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </section>
  `;
}
