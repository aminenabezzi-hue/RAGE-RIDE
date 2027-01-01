/**
 * Module login-view.js
 * Connexion (admin & client) + Inscription client, avec retour vers la boutique.
 */
import { t, getLang } from '../core/i18n.js';
import { escapeHtml } from '../core/utils.js';
import { ICONS } from '../components/layout.js';

export function renderLoginView({ mode = 'login', error = '', isDark = false } = {}) {
  const lang = getLang();
  const isRegister = mode === 'register';

  return `
    <div class="login-shell">
      <section class="login-visual" aria-label="Présentation showroom">
        <img
          src="/src/assets/images/login_moto_showroom_1798822806676.jpg"
          alt="Showroom RAGE RIDE"
          referrerpolicy="no-referrer"
        />
        <div class="login-visual-content">
          <div class="login-visual-brand">
            <span class="brand-mark" aria-hidden="true">${ICONS.brand}</span>
            <span class="brand-wordmark">${escapeHtml(t('appName'))}</span>
          </div>
          <h1 class="display-title">${escapeHtml(t('appName'))}</h1>
          <p class="hero-slogan">${escapeHtml(t('appTagline'))}</p>
          <p>${escapeHtml(t('shop.heroSubtitle'))}</p>
        </div>
      </section>

      <main class="login-panel">
        <div class="login-top-controls">
          <button type="button" class="btn btn-ghost btn-sm" data-action="navigate" data-view="shop">
            ${escapeHtml(t('auth.backToShop'))}
          </button>
          <select class="lang-select" data-action="change-lang" aria-label="Langue">
            <option value="fr" ${lang === 'fr' ? 'selected' : ''}>FR</option>
            <option value="ar" ${lang === 'ar' ? 'selected' : ''}>AR</option>
            <option value="en" ${lang === 'en' ? 'selected' : ''}>EN</option>
          </select>
          <button
            type="button"
            class="btn btn-secondary btn-icon"
            data-action="toggle-theme"
            aria-label="${escapeHtml(isDark ? t('nav.lightMode') : t('nav.darkMode'))}"
          >
            ${isDark ? ICONS.sun : ICONS.moon}
          </button>
        </div>

        <div class="login-card">
          <div class="segmented" style="width:100%;margin-bottom:22px;">
            <button type="button" class="seg-btn ${!isRegister ? 'active' : ''}" style="flex:1;" data-action="navigate" data-view="login">
              ${escapeHtml(t('auth.tabLogin'))}
            </button>
            <button type="button" class="seg-btn ${isRegister ? 'active' : ''}" style="flex:1;" data-action="navigate" data-view="register">
              ${escapeHtml(t('auth.tabRegister'))}
            </button>
          </div>

          <h2>${escapeHtml(isRegister ? t('auth.registerTitle') : t('auth.title'))}</h2>
          <p class="login-subtitle">${escapeHtml(isRegister ? t('auth.registerSubtitle') : t('auth.subtitle'))}</p>

          ${error ? `<div class="login-error" role="alert">${escapeHtml(error)}</div>` : ''}

          ${
            isRegister
              ? `
                <form id="register-form" novalidate>
                  <div class="field" style="margin-bottom:12px;">
                    <label for="reg-name">${escapeHtml(t('shop.fullName'))} *</label>
                    <input id="reg-name" name="name" type="text" class="input" required placeholder="Karim Benali" />
                  </div>
                  <div class="field" style="margin-bottom:12px;">
                    <label for="reg-email">${escapeHtml(t('auth.email'))} *</label>
                    <input id="reg-email" name="email" type="email" class="input" required placeholder="client@mail.com" />
                  </div>
                  <div class="field" style="margin-bottom:12px;">
                    <label for="reg-phone">${escapeHtml(t('shop.phone'))} *</label>
                    <input id="reg-phone" name="telephone" type="tel" class="input" required placeholder="+33 6 12 34 56 78" />
                  </div>
                  <div class="field" style="margin-bottom:12px;">
                    <label for="reg-city">${escapeHtml(t('shop.city'))} *</label>
                    <input id="reg-city" name="ville" type="text" class="input" required placeholder="Lyon" />
                  </div>
                  <div class="field" style="margin-bottom:18px;">
                    <label for="reg-password">${escapeHtml(t('auth.password'))} *</label>
                    <input id="reg-password" name="password" type="password" class="input" required minlength="6" placeholder="••••••••" />
                  </div>
                  <button type="submit" class="btn btn-primary" style="width:100%;height:42px;">
                    ${escapeHtml(t('auth.registerSubmit'))}
                  </button>
                </form>
              `
              : `
                <form id="login-form" novalidate>
                  <div class="field" style="margin-bottom:14px;">
                    <label for="login-email">${escapeHtml(t('auth.email'))}</label>
                    <input id="login-email" name="email" type="email" class="input" autocomplete="username" placeholder="user@app.com" required />
                  </div>
                  <div class="field" style="margin-bottom:18px;">
                    <label for="login-password">${escapeHtml(t('auth.password'))}</label>
                    <input id="login-password" name="password" type="password" class="input" autocomplete="current-password" placeholder="••••••••" required />
                  </div>
                  <button type="submit" class="btn btn-primary" style="width:100%;height:42px;">
                    ${escapeHtml(t('auth.submit'))}
                  </button>
                </form>

                <div class="demo-accounts">
                  <div class="demo-accounts-title">${escapeHtml(t('auth.demoTitle'))}</div>
                  <button type="button" class="demo-btn" data-action="fill-demo" data-email="user@app.com" data-password="user123">
                    <div>
                      <strong>${escapeHtml(t('auth.clientLabel'))}</strong>
                      <span>user@app.com / user123</span>
                    </div>
                    <span class="mono" style="color:var(--accent);">→</span>
                  </button>
                  <button type="button" class="demo-btn" data-action="fill-demo" data-email="admin@app.com" data-password="admin123">
                    <div>
                      <strong>${escapeHtml(t('auth.adminLabel'))}</strong>
                      <span>admin@app.com / admin123</span>
                    </div>
                    <span class="mono" style="color:var(--text-muted);">→</span>
                  </button>
                </div>
              `
          }
        </div>
      </main>
    </div>
  `;
}
