/**
 * Module layout.js
 * Rendu de la structure principale : navbar (logo, nom, langue, thème, reset, déconnexion)
 * et menu latéral (sidebar) responsive avec support RTL.
 */
import { t, getLang } from '../core/i18n.js';
import { getSession } from '../core/auth.js';
import { escapeHtml } from '../core/utils.js';

const ICONS = {
  dashboard: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg>`,
  motos: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="5.5" cy="16.5" r="3.5"/><circle cx="18.5" cy="16.5" r="3.5"/><path d="M5.5 16.5 9 10h6l3.5 6.5M9 10l-2-3h3m4 3 2-3h2"/></svg>`,
  accessoires: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a7 7 0 0 0-7 7v4a3 3 0 0 0 3 3h11l2-3a7 7 0 0 0-9-11Z"/><path d="M14 10h7"/></svg>`,
  clients: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
  commandes: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18M16 10a4 4 0 0 1-8 0"/></svg>`,
  employes: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M15 9h3M15 13h3M6 17a3 3 0 0 1 6 0"/></svg>`,
  menu: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>`,
  sun: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>`,
  moon: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z"/></svg>`,
  reset: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>`,
  logout: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg>`,
  install: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m0 0-4-4m4 4 4-4M4 19h16"/></svg>`,
  brand: `<svg width="24" height="24" viewBox="0 0 64 64" fill="none" aria-hidden="true"><rect width="64" height="64" rx="10" fill="#0b0b0d"/><polygon points="4,45 19,45 16,50 1,50" fill="#e11d2e"/><polygon points="49,15 61,15 58,20 46,20" fill="#e11d2e" opacity="0.85"/><g transform="skewX(-14) translate(10,0)"><path d="M12 18 H25 C31 18 34 21 34 26 C34 30 31 32 27 33 L33 46 H26 L21 34 H18 V46 H12 Z M18 23 V29 H24 C27 29 28 28 28 26 C28 24 27 23 24 23 Z" fill="#ffffff"/><path d="M35 18 H48 C54 18 57 21 57 26 C57 30 54 32 50 33 L56 46 H49 L44 34 H41 V46 H35 Z M41 23 V29 H47 C50 29 51 28 51 26 C51 24 50 23 47 23 Z" fill="#e11d2e"/></g></svg>`,
};

export function renderAppShell(route, { isDark, canInstall }) {
  const user = getSession();
  const lang = getLang();
  const activeNav = route.view === 'dashboard' ? 'dashboard' : route.entity;
  const pageTitle = activeNav === 'dashboard' ? t('nav.dashboard') : t(`nav.${activeNav}`);

  const navItems = [
    { key: 'dashboard', label: t('nav.dashboard'), view: 'dashboard', entity: null },
    { key: 'motos', label: t('nav.motos'), view: 'list', entity: 'motos' },
    { key: 'accessoires', label: t('nav.accessoires'), view: 'list', entity: 'accessoires' },
    { key: 'clients', label: t('nav.clients'), view: 'list', entity: 'clients' },
    { key: 'commandes', label: t('nav.commandes'), view: 'list', entity: 'commandes' },
    { key: 'employes', label: t('nav.employes'), view: 'list', entity: 'employes' },
  ];

  const roleLabel = user?.role === 'admin' ? t('auth.roleAdmin') : t('auth.roleUser');

  return `
    <div class="app-shell">
      <div class="sidebar-backdrop" data-action="close-sidebar" aria-hidden="true"></div>
      <aside class="sidebar" id="sidebar" aria-label="Navigation principale">
        <div class="sidebar-brand">
          <span class="brand-mark" aria-hidden="true">${ICONS.brand}</span>
          <span class="brand-wordmark">${escapeHtml(t('appName'))}</span>
        </div>

        <nav class="sidebar-nav">
          ${navItems
            .map(
              (item) => `
              <button
                type="button"
                class="nav-item ${activeNav === item.key ? 'active' : ''}"
                data-action="navigate"
                data-view="${item.view}"
                ${item.entity ? `data-entity="${item.entity}"` : ''}
                ${activeNav === item.key ? 'aria-current="page"' : ''}
              >
                ${ICONS[item.key]}
                <span>${escapeHtml(item.label)}</span>
              </button>`
            )
            .join('')}
        </nav>

        <div class="sidebar-footer">
          <div class="user-summary">
            <div class="user-avatar" aria-hidden="true">${escapeHtml(user?.initials || 'U')}</div>
            <div class="user-meta">
              <div class="user-name">${escapeHtml(user?.name || '')}</div>
              <div class="user-role">${escapeHtml(roleLabel)} · ${escapeHtml(user?.email || '')}</div>
            </div>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" data-action="navigate" data-view="shop">
            <span>${escapeHtml(t('nav.shop'))}</span>
          </button>
          <button type="button" class="btn btn-secondary btn-sm" data-action="logout">
            ${ICONS.logout}
            <span>${escapeHtml(t('nav.logout'))}</span>
          </button>
        </div>
      </aside>

      <div class="main-column">
        <header class="navbar">
          <div class="navbar-start">
            <button
              type="button"
              class="btn btn-ghost btn-icon menu-toggle"
              data-action="toggle-sidebar"
              aria-label="Menu"
            >
              ${ICONS.menu}
            </button>
            <div class="navbar-title">${escapeHtml(pageTitle)}</div>
          </div>

          <div class="navbar-actions">
            ${
              canInstall
                ? `<button type="button" class="btn btn-secondary btn-sm" data-action="install-pwa">
                    ${ICONS.install}
                    <span class="hide-mobile">${escapeHtml(t('nav.installApp'))}</span>
                  </button>`
                : ''
            }
            <button
              type="button"
              class="btn btn-secondary btn-sm"
              data-action="reset-data"
              title="${escapeHtml(t('nav.resetData'))}"
            >
              ${ICONS.reset}
              <span class="hide-mobile">${escapeHtml(t('nav.resetData'))}</span>
            </button>
            <select
              class="lang-select"
              id="lang-switcher"
              data-action="change-lang"
              aria-label="Langue"
            >
              <option value="fr" ${lang === 'fr' ? 'selected' : ''}>FR</option>
              <option value="ar" ${lang === 'ar' ? 'selected' : ''}>AR</option>
              <option value="en" ${lang === 'en' ? 'selected' : ''}>EN</option>
            </select>
            <button
              type="button"
              class="btn btn-secondary btn-icon"
              data-action="toggle-theme"
              title="${escapeHtml(isDark ? t('nav.lightMode') : t('nav.darkMode'))}"
              aria-label="${escapeHtml(isDark ? t('nav.lightMode') : t('nav.darkMode'))}"
            >
              ${isDark ? ICONS.sun : ICONS.moon}
            </button>
            <button
              type="button"
              class="btn btn-ghost btn-icon hide-mobile"
              data-action="logout"
              title="${escapeHtml(t('nav.logout'))}"
              aria-label="${escapeHtml(t('nav.logout'))}"
            >
              ${ICONS.logout}
            </button>
          </div>
        </header>

        <main class="content" id="view-container"></main>
      </div>
    </div>
  `;
}

export { ICONS };
