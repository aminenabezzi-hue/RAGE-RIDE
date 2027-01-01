/**
 * Module router.js
 * Gestionnaire de routes SPA pour :
 * - Espace boutique public/client : shop, product, cart, my-orders, login, register
 * - Espace admin : dashboard, list, create, edit, detail
 */

const state = {
  view: 'shop',
  entity: 'motos',
  id: null,
};

const listeners = new Set();

export function getRoute() {
  return { ...state };
}

function buildHash(route) {
  if (['shop', 'cart', 'my-orders', 'login', 'register', 'dashboard'].includes(route.view)) {
    return `#/${route.view}`;
  }
  if (route.view === 'product') {
    return `#/product/${route.entity}/${route.id}`;
  }
  return route.id
    ? `#/${route.entity}/${route.view}/${route.id}`
    : `#/${route.entity}/${route.view}`;
}

export function navigate(nextRoute) {
  Object.assign(state, {
    view: nextRoute.view || 'shop',
    entity: nextRoute.entity || state.entity,
    id: nextRoute.id ?? null,
  });

  const hash = buildHash(state);
  if (window.location.hash !== hash) {
    window.history.pushState(null, '', hash);
  }

  window.scrollTo({ top: 0, behavior: 'instant' });
  listeners.forEach((cb) => cb(getRoute()));
}

export function onRouteChange(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function isAdminView(view) {
  return ['dashboard', 'list', 'create', 'edit', 'detail'].includes(view);
}

export function initRouter() {
  const parseHash = () => {
    const raw = window.location.hash.replace(/^#\/?/, '');
    if (!raw || raw === 'shop') {
      state.view = 'shop';
      state.id = null;
      return;
    }

    const parts = raw.split('/');
    const first = parts[0];

    if (['cart', 'my-orders', 'login', 'register', 'dashboard'].includes(first)) {
      state.view = first;
      state.id = null;
      return;
    }

    if (first === 'product' && ['motos', 'accessoires'].includes(parts[1]) && parts[2]) {
      state.view = 'product';
      state.entity = parts[1];
      state.id = parts[2];
      return;
    }

    const validEntities = ['motos', 'accessoires', 'clients', 'commandes', 'employes'];
    const validAdminViews = ['list', 'create', 'edit', 'detail'];
    if (validEntities.includes(first) && validAdminViews.includes(parts[1] || 'list')) {
      state.entity = first;
      state.view = parts[1] || 'list';
      state.id = parts[2] || null;
      return;
    }

    state.view = 'shop';
    state.id = null;
  };

  parseHash();
  window.addEventListener('popstate', () => {
    parseHash();
    listeners.forEach((cb) => cb(getRoute()));
  });
}
