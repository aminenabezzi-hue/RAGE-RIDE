/**
 * Module app.js — Point d'entrée principal de RAGE RIDE
 * Séparation stricte des espaces :
 * - Boutique publique / Client : shop, product, cart, my-orders, login, register
 * - Administration (admin@app.com) : dashboard + 5 CRUD
 */
import Swal from 'sweetalert2';
import {
  initDatabase,
  getCollection,
  saveCollection,
  resetDatabase,
  generateId,
} from './core/storage.js';
import { getSession, login, registerClient, logout, isAdmin } from './core/auth.js';
import { t, setLang, applyDirection } from './core/i18n.js';
import { getRoute, navigate, onRouteChange, initRouter, isAdminView } from './core/router.js';
import {
  getCart,
  addToCart,
  updateCartQuantity,
  removeFromCart,
  clearCart,
  getCartCount,
} from './core/cart.js';
import {
  debounce,
  exportToCsv,
  exportDetailToPdf,
  formatCurrency,
} from './core/utils.js';
import { ENTITY_CONFIGS, Commande, Client, Moto } from './models/entities.js';
import { renderAppShell } from './components/layout.js';
import { renderLoginView } from './views/login-view.js';
import {
  renderShopLayout,
  renderCatalogView,
  renderCatalogGridContent,
  renderProductDetailView,
  renderCartView,
  renderMyOrdersView,
  setShopState,
} from './views/shop-view.js';
import {
  renderCrudListView,
  renderCrudTableContent,
  getListState,
  getFilteredItems,
} from './components/crud-list.js';
import { renderCrudFormView, bindCrudFormValidation } from './components/crud-form.js';
import { renderCrudDetailView } from './components/crud-detail.js';
import {
  renderDashboardView,
  mountDashboardCharts,
  destroyCharts,
  setDashboardFilter,
} from './views/dashboard.js';

const THEME_KEY = 'motovente_theme';
const rootEl = document.getElementById('app');

let isDark = false;
let authError = '';
let deferredInstallPrompt = null;

/* ---------- Theme ---------- */
function initTheme() {
  try {
    isDark = localStorage.getItem(THEME_KEY) === 'dark';
  } catch {
    isDark = false;
  }
  document.documentElement.classList.toggle('dark', isDark);
}

function toggleTheme() {
  isDark = !isDark;
  document.documentElement.classList.toggle('dark', isDark);
  try {
    localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
  } catch {
    // ignore
  }
  renderApp();
}

/* ---------- Offline / PWA ---------- */
function initOfflineAndPwa() {
  const banner = document.getElementById('offline-banner');
  const bannerText = document.getElementById('offline-banner-text');

  const syncOnline = () => {
    if (!banner || !bannerText) return;
    bannerText.textContent = t('offlineBanner');
    banner.hidden = navigator.onLine;
  };

  window.addEventListener('online', syncOnline);
  window.addEventListener('offline', syncOnline);
  syncOnline();

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    if (getSession() && isAdmin()) renderApp();
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    if (getSession() && isAdmin()) renderApp();
  });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.warn('[SW] Enregistrement ignoré:', err);
    });
  }
}

/* ---------- Role-Aware Rendering ---------- */
function renderApp() {
  destroyCharts();
  applyDirection();

  const bannerText = document.getElementById('offline-banner-text');
  if (bannerText) bannerText.textContent = t('offlineBanner');

  const route = getRoute();
  const session = getSession();

  // Synchronise dynamiquement le titre de l'onglet
  const viewTitleMap = {
    shop: t('appTagline'),
    product: t('nav.shop'),
    cart: t('nav.cart'),
    'my-orders': t('nav.myOrders'),
    login: t('auth.title'),
    register: t('auth.tabRegister'),
    dashboard: t('nav.dashboard'),
  };
  const pageTitle = viewTitleMap[route.view] || t(`nav.${route.entity}`);
  document.title = route.view === 'shop' ? `${t('appName')} — ${t('appTagline')}` : `${pageTitle} — ${t('appName')}`;

  // Protection stricte de l'espace Admin
  if (isAdminView(route.view)) {
    if (!session) {
      navigate({ view: 'login' });
      return;
    }
    if (!isAdmin()) {
      navigate({ view: 'shop' });
      return;
    }
  }

  // Protection de la page "Mes commandes"
  if (route.view === 'my-orders' && !session) {
    navigate({ view: 'login' });
    return;
  }

  // Écrans Connexion / Inscription
  if (route.view === 'login' || route.view === 'register') {
    rootEl.innerHTML = renderLoginView({ mode: route.view, error: authError, isDark });
    bindAuthForms(route.view);
    return;
  }

  // Espace Boutique / Client
  if (['shop', 'product', 'cart', 'my-orders'].includes(route.view)) {
    rootEl.innerHTML = renderShopLayout(route, { isDark });
    const container = document.getElementById('shop-view-container');
    if (!container) return;

    if (route.view === 'shop') {
      container.innerHTML = renderCatalogView();
    } else if (route.view === 'product') {
      container.innerHTML = renderProductDetailView(route.entity, route.id);
    } else if (route.view === 'cart') {
      container.innerHTML = renderCartView();
      bindCheckoutForm();
    } else if (route.view === 'my-orders') {
      container.innerHTML = renderMyOrdersView();
    }
    return;
  }

  // Espace Admin (Dashboard + 5 CRUD)
  rootEl.innerHTML = renderAppShell(route, {
    isDark,
    canInstall: Boolean(deferredInstallPrompt),
  });

  const viewContainer = document.getElementById('view-container');
  if (!viewContainer) return;

  if (route.view === 'dashboard') {
    viewContainer.innerHTML = renderDashboardView();
    mountDashboardCharts(isDark);
    return;
  }

  const config = ENTITY_CONFIGS[route.entity];
  if (!config) {
    navigate({ view: 'dashboard' });
    return;
  }

  const items = getCollection(config.key);

  if (route.view === 'list') {
    viewContainer.innerHTML = renderCrudListView(config);
  } else if (route.view === 'create') {
    viewContainer.innerHTML = renderCrudFormView(config, null);
    const form = document.getElementById('crud-form');
    if (form) {
      bindCrudFormValidation(form, config, (payload) => handleSaveEntity(config, null, payload));
    }
  } else if (route.view === 'edit') {
    const item = items.find((x) => x.id === route.id);
    viewContainer.innerHTML = renderCrudFormView(config, item);
    const form = document.getElementById('crud-form');
    if (form && item) {
      bindCrudFormValidation(form, config, (payload) => handleSaveEntity(config, item.id, payload));
    }
  } else if (route.view === 'detail') {
    const item = items.find((x) => x.id === route.id);
    viewContainer.innerHTML = renderCrudDetailView(config, item);
  }
}

/* ---------- Auth Forms ---------- */
function bindAuthForms(mode) {
  if (mode === 'login') {
    const form = document.getElementById('login-form');
    if (!form) return;
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const email = form.elements.email.value;
      const password = form.elements.password.value;
      const session = login(email, password);
      if (!session) {
        authError = t('auth.invalid');
        renderApp();
        return;
      }
      authError = '';
      if (session.role === 'admin') {
        navigate({ view: 'dashboard' });
      } else {
        navigate({ view: getCartCount() > 0 ? 'cart' : 'shop' });
      }
    });
  } else {
    const form = document.getElementById('register-form');
    if (!form) return;
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const name = form.elements.name.value.trim();
      const email = form.elements.email.value.trim();
      const telephone = form.elements.telephone.value.trim();
      const ville = form.elements.ville.value.trim();
      const password = form.elements.password.value;

      if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 6) {
        authError = t('validation.formError');
        renderApp();
        return;
      }

      const result = registerClient({ name, email, password, telephone, ville });
      if (result.error === 'email_exists') {
        authError = t('auth.emailExists');
        renderApp();
        return;
      }
      authError = '';
      navigate({ view: getCartCount() > 0 ? 'cart' : 'shop' });
    });
  }
}

/* ---------- Storefront Checkout (Paiement à la livraison) ---------- */
function bindCheckoutForm() {
  const form = document.getElementById('checkout-form');
  if (!form) return;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const session = getSession();
    if (!session) {
      navigate({ view: 'login' });
      return;
    }

    const name = form.elements.name.value.trim();
    const phone = form.elements.phone.value.trim();
    const city = form.elements.city.value.trim();
    const address = form.elements.address.value.trim();

    if (name.length < 2 || phone.length < 6 || city.length < 2 || address.length < 4) {
      Swal.fire({ icon: 'warning', title: t('validation.formError') });
      return;
    }

    const cart = getCart();
    if (cart.length === 0) return;

    try {
      const commandes = getCollection('commandes');
      const motos = getCollection('motos');
      const accessoires = getCollection('accessoires');
      const clients = getCollection('clients');
      const today = new Date().toISOString().slice(0, 10);
      let orderTotal = 0;

      for (const item of cart) {
        const lineAmount = (Number(item.price) || 0) * (Number(item.quantity) || 1);
        orderTotal += lineAmount;

        // Crée la commande directement dans la base admin (apparaît dans Admin + Dashboard!)
        const newOrder = new Commande({
          id: generateId('CMD', commandes),
          client: name,
          article: item.title,
          categorie: item.categorie,
          quantite: item.quantity,
          montant: lineAmount,
          statut: 'En cours',
          date: today,
          paiement: 'Paiement à la livraison',
        });
        const orderObj = newOrder.toJSON();
        orderObj.clientEmail = session.email;
        orderObj.adresseLivraison = `${address}, ${city}`;
        orderObj.telephone = phone;
        commandes.unshift(orderObj);

        // Décrémente le stock produit
        const targetList = item.entityType === 'motos' ? motos : accessoires;
        const prodIdx = targetList.findIndex((p) => p.id === item.id);
        if (prodIdx !== -1) {
          const nextStock = Math.max(0, (Number(targetList[prodIdx].stock) || 0) - item.quantity);
          targetList[prodIdx].stock = nextStock;
          targetList[prodIdx].statut =
            nextStock <= 0 ? 'Rupture' : nextStock <= 3 ? 'Stock faible' : 'Disponible';
          if (item.entityType === 'motos') {
            targetList[prodIdx] = new Moto(targetList[prodIdx]).toJSON();
          }
        }
      }

      // Met à jour ou crée la fiche client
      const clientIdx = clients.findIndex(
        (c) => String(c.email || '').toLowerCase() === session.email.toLowerCase()
      );
      if (clientIdx !== -1) {
        clients[clientIdx].totalAchats = (Number(clients[clientIdx].totalAchats) || 0) + orderTotal;
        clients[clientIdx].ville = city;
        clients[clientIdx].telephone = phone;
        if (clients[clientIdx].statut === 'Prospect') clients[clientIdx].statut = 'Actif';
      } else {
        clients.unshift(
          new Client({
            id: generateId('CLI', clients),
            nom: name,
            email: session.email,
            telephone: phone,
            ville: city,
            type: 'Particulier',
            statut: 'Actif',
            totalAchats: orderTotal,
            dateInscription: today,
          }).toJSON()
        );
      }

      saveCollection('commandes', commandes);
      saveCollection('motos', motos);
      saveCollection('accessoires', accessoires);
      saveCollection('clients', clients);
      clearCart();

      await Swal.fire({
        icon: 'success',
        title: t('shop.orderSuccessTitle'),
        text: t('shop.orderSuccessText'),
        confirmButtonColor: '#c81e1e',
      });

      navigate({ view: 'my-orders' });
    } catch (error) {
      console.error('[Checkout] Erreur validation commande:', error);
      Swal.fire({ icon: 'error', title: 'Erreur', text: String(error.message || error) });
    }
  });
}

/* ---------- Admin CRUD Actions ---------- */
async function handleSaveEntity(config, existingId, payload) {
  try {
    const items = getCollection(config.key);
    const ModelClass = config.model;

    if (existingId) {
      const idx = items.findIndex((item) => item.id === existingId);
      if (idx !== -1) {
        const instance = new ModelClass({ ...items[idx], ...payload, id: existingId });
        items[idx] = instance.toJSON();
      }
    } else {
      const newId = generateId(config.prefix, items);
      const instance = new ModelClass({ ...payload, id: newId });
      items.unshift(instance.toJSON());
    }

    saveCollection(config.key, items);

    await Swal.fire({
      icon: 'success',
      title: t('crud.savedTitle'),
      text: t('crud.savedText'),
      timer: 1300,
      showConfirmButton: false,
    });

    navigate({ view: 'list', entity: config.key, id: null });
  } catch (error) {
    console.error('[App] Erreur sauvegarde:', error);
    if (error?.message === 'QUOTA_EXCEEDED' || error?.code === 'QUOTA_EXCEEDED') {
      Swal.fire({
        icon: 'warning',
        title: t('imageUi.storageFullTitle'),
        text: t('imageUi.storageFullText'),
        confirmButtonColor: '#c81e1e',
      });
      return;
    }
    Swal.fire({ icon: 'error', title: 'Erreur', text: String(error.message || error) });
  }
}

async function handleDeleteEntity(config, id) {
  if (!isAdmin()) {
    Swal.fire({ icon: 'info', title: t('crud.readOnlyNotice') });
    return;
  }

  const result = await Swal.fire({
    icon: 'warning',
    title: t('crud.confirmDeleteTitle'),
    text: t('crud.confirmDeleteText'),
    showCancelButton: true,
    confirmButtonColor: '#c81e1e',
    confirmButtonText: t('crud.confirmDeleteBtn'),
    cancelButtonText: t('crud.cancel'),
  });

  if (!result.isConfirmed) return;

  try {
    const items = getCollection(config.key).filter((item) => item.id !== id);
    saveCollection(config.key, items);

    await Swal.fire({
      icon: 'success',
      title: t('crud.deletedTitle'),
      text: t('crud.deletedText'),
      timer: 1200,
      showConfirmButton: false,
    });

    navigate({ view: 'list', entity: config.key, id: null });
  } catch (error) {
    console.error('[App] Erreur suppression:', error);
  }
}

async function handleResetData() {
  const result = await Swal.fire({
    icon: 'question',
    title: t('crud.resetTitle'),
    text: t('crud.resetText'),
    showCancelButton: true,
    confirmButtonColor: '#c81e1e',
    confirmButtonText: t('crud.resetConfirm'),
    cancelButtonText: t('crud.cancel'),
  });

  if (!result.isConfirmed) return;

  try {
    await resetDatabase();
    renderApp();
    Swal.fire({
      icon: 'success',
      title: t('crud.resetDone'),
      timer: 1300,
      showConfirmButton: false,
    });
  } catch (error) {
    console.error('[App] Erreur réinitialisation:', error);
    Swal.fire({ icon: 'error', title: 'Erreur', text: String(error.message || error) });
  }
}

function updateCartBadge() {
  const el = document.getElementById('shop-cart-count');
  if (el) el.textContent = `(${getCartCount()})`;
}

function refreshCrudTable(config) {
  const region = document.getElementById('crud-table-region');
  if (region) region.innerHTML = renderCrudTableContent(config);
}

function refreshShopGrid() {
  const region = document.getElementById('catalog-grid-region');
  if (region) region.innerHTML = renderCatalogGridContent();
}

const debouncedCrudSearch = debounce((entityKey, value) => {
  const config = ENTITY_CONFIGS[entityKey];
  if (!config) return;
  const state = getListState(entityKey);
  state.search = value;
  state.page = 1;
  refreshCrudTable(config);
}, 250);

const debouncedShopSearch = debounce((value) => {
  setShopState({ search: value });
  refreshShopGrid();
}, 220);

/* ---------- Global Event Delegation ---------- */
function bindGlobalDelegation() {
  rootEl.addEventListener('click', async (event) => {
    const target = event.target.closest('[data-action]');
    if (!target) return;

    const action = target.dataset.action;
    const entity = target.dataset.entity;
    const id = target.dataset.id;

    try {
      switch (action) {
        case 'toggle-sidebar':
          document.getElementById('sidebar')?.classList.toggle('open');
          document.querySelector('.sidebar-backdrop')?.classList.toggle('open');
          break;

        case 'close-sidebar':
          document.getElementById('sidebar')?.classList.remove('open');
          document.querySelector('.sidebar-backdrop')?.classList.remove('open');
          break;

        case 'navigate':
          event.preventDefault();
          authError = '';
          document.getElementById('sidebar')?.classList.remove('open');
          document.querySelector('.sidebar-backdrop')?.classList.remove('open');
          navigate({ view: target.dataset.view, entity: entity || getRoute().entity, id: null });
          break;

        case 'toggle-theme':
          toggleTheme();
          break;

        case 'logout':
          logout();
          authError = '';
          navigate({ view: 'shop' });
          break;

        case 'reset-data':
          await handleResetData();
          break;

        case 'install-pwa':
          if (deferredInstallPrompt) {
            await deferredInstallPrompt.prompt();
            await deferredInstallPrompt.userChoice;
            deferredInstallPrompt = null;
            renderApp();
          }
          break;

        case 'fill-demo': {
          const emailInput = document.getElementById('login-email');
          const passInput = document.getElementById('login-password');
          if (emailInput && passInput) {
            emailInput.value = target.dataset.email || '';
            passInput.value = target.dataset.password || '';
          }
          break;
        }

        /* ---- Storefront actions ---- */
        case 'scroll-catalog':
          event.preventDefault();
          document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
          break;

        case 'shop-nav-type':
          setShopState({ type: target.dataset.type || 'all', subCategory: '' });
          navigate({ view: 'shop' });
          break;

        case 'shop-filter-type':
          setShopState({ type: target.dataset.type || 'all', subCategory: '' });
          renderApp();
          break;

        case 'shop-reset-filters':
          setShopState({ type: 'all', subCategory: '', search: '', sort: 'default' });
          renderApp();
          break;

        case 'shop-detail':
          event.preventDefault();
          navigate({ view: 'product', entity, id });
          break;

        case 'cart-add': {
          const item = getCollection(entity).find((x) => x.id === id);
          if (!item || Number(item.stock) <= 0) return;
          addToCart(entity, item, 1);
          updateCartBadge();
          Swal.fire({
            toast: true,
            position: 'bottom-end',
            icon: 'success',
            title: t('shop.addedToast'),
            showConfirmButton: false,
            timer: 1400,
          });
          break;
        }

        case 'cart-add-detail': {
          const item = getCollection(entity).find((x) => x.id === id);
          if (!item || Number(item.stock) <= 0) return;
          const qtyInput = document.getElementById('detail-qty');
          const qty = Math.max(1, Number(qtyInput?.value) || 1);
          addToCart(entity, item, qty);
          updateCartBadge();
          Swal.fire({
            toast: true,
            position: 'bottom-end',
            icon: 'success',
            title: t('shop.addedToast'),
            showConfirmButton: false,
            timer: 1400,
          });
          break;
        }

        case 'cart-qty':
          updateCartQuantity(entity, id, Number(target.dataset.delta) || 0, false);
          renderApp();
          break;

        case 'cart-remove':
          removeFromCart(entity, id);
          renderApp();
          break;

        /* ---- Admin CRUD actions ---- */
        case 'crud-create':
          navigate({ view: 'create', entity, id: null });
          break;

        case 'crud-edit':
          navigate({ view: 'edit', entity, id });
          break;

        case 'crud-detail':
          navigate({ view: 'detail', entity, id });
          break;

        case 'crud-delete':
          if (ENTITY_CONFIGS[entity]) {
            await handleDeleteEntity(ENTITY_CONFIGS[entity], id);
          }
          break;

        case 'crud-sort': {
          const config = ENTITY_CONFIGS[entity];
          if (!config) return;
          const state = getListState(entity);
          const col = target.dataset.sort;
          if (state.sortKey === col) {
            state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
          } else {
            state.sortKey = col;
            state.sortDir = 'asc';
          }
          refreshCrudTable(config);
          break;
        }

        case 'crud-page': {
          const config = ENTITY_CONFIGS[entity];
          if (!config) return;
          const state = getListState(entity);
          state.page = Math.max(1, Number(target.dataset.page) || 1);
          refreshCrudTable(config);
          break;
        }

        case 'crud-export-csv': {
          const config = ENTITY_CONFIGS[entity];
          if (!config) return;
          const rows = getFilteredItems(config);
          const columns = config.columns.map((c) => ({ key: c.key, label: t(c.labelKey) }));
          exportToCsv(`rageride_${config.key}`, columns, rows);
          break;
        }

        case 'crud-export-pdf': {
          const config = ENTITY_CONFIGS[entity];
          if (!config) return;
          const item = getCollection(config.key).find((x) => x.id === id);
          if (!item) return;
          const entries = [
            { label: t('fields.id'), value: item.id },
            ...config.fields.map((f) => ({
              label: t(f.labelKey),
              value: ['prix', 'montant', 'totalAchats', 'salaire'].includes(f.name)
                ? formatCurrency(item[f.name])
                : String(item[f.name] ?? '-'),
            })),
          ];
          exportDetailToPdf(
            config.displayField(item),
            config.subtitleField(item),
            entries,
            `rageride_${item.id}`
          );
          break;
        }

        default:
          break;
      }
    } catch (error) {
      console.error(`[App] Erreur action ${action}:`, error);
    }
  });

  // Search delegation
  rootEl.addEventListener('input', (event) => {
    const target = event.target;
    if (target?.dataset?.action === 'crud-search') {
      debouncedCrudSearch(target.dataset.entity, target.value);
    } else if (target?.dataset?.action === 'shop-search') {
      debouncedShopSearch(target.value);
    }
  });

  // Select / change delegation
  rootEl.addEventListener('change', (event) => {
    const target = event.target;
    const action = target?.dataset?.action;
    if (!action) return;

    if (action === 'change-lang') {
      setLang(target.value);
      renderApp();
    } else if (action === 'shop-subcategory') {
      setShopState({ subCategory: target.value });
      refreshShopGrid();
    } else if (action === 'shop-sort') {
      setShopState({ sort: target.value });
      refreshShopGrid();
    } else if (action === 'crud-filter') {
      const entity = target.dataset.entity;
      const key = target.dataset.filterKey;
      const config = ENTITY_CONFIGS[entity];
      if (!config) return;
      const state = getListState(entity);
      state.filters[key] = target.value;
      state.page = 1;
      refreshCrudTable(config);
    } else if (action === 'crud-page-size') {
      const entity = target.dataset.entity;
      const config = ENTITY_CONFIGS[entity];
      if (!config) return;
      const state = getListState(entity);
      state.pageSize = Number(target.value) || 10;
      state.page = 1;
      refreshCrudTable(config);
    } else if (action === 'dashboard-filter') {
      setDashboardFilter(target.dataset.filterKey, target.value);
      renderApp();
    }
  });
}

/* ---------- Bootstrap ---------- */
async function bootstrap() {
  initTheme();
  applyDirection();
  initOfflineAndPwa();
  initRouter();
  bindGlobalDelegation();
  onRouteChange(() => renderApp());

  try {
    await initDatabase();
  } catch (error) {
    console.error('[App] Erreur initDatabase:', error);
    Swal.fire({
      icon: 'error',
      title: 'Chargement des données',
      text: 'Impossible de charger les données initiales.',
    });
  }

  renderApp();
}

bootstrap();
