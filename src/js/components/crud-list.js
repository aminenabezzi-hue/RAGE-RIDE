/**
 * Module crud-list.js
 * Composant de liste CRUD réutilisable pour les 5 entités :
 * - Recherche avec debounce
 * - 2 filtres par entité
 * - Tri ascendant/descendant sur chaque colonne
 * - Pagination (10 / 25 / 50 lignes par page)
 * - Export CSV
 * - Actions : Détails, Modifier, Supprimer (SweetAlert2)
 */
import { t } from '../core/i18n.js';
import { getCollection } from '../core/storage.js';
import { isAdmin } from '../core/auth.js';
import {
  escapeHtml,
  formatCurrency,
  resolveImagePath,
  statusColorClass,
} from '../core/utils.js';

const listStates = new Map();

export function getListState(entityKey) {
  if (!listStates.has(entityKey)) {
    listStates.set(entityKey, {
      search: '',
      filters: {},
      sortKey: 'id',
      sortDir: 'asc',
      page: 1,
      pageSize: 10,
    });
  }
  return listStates.get(entityKey);
}

/**
 * Retourne les enregistrements filtrés et triés (utilisé aussi par l'export CSV).
 */
export function getFilteredItems(config) {
  const state = getListState(config.key);
  const raw = getCollection(config.key);
  const q = state.search.trim().toLowerCase();

  const filtered = raw.filter((item) => {
    if (q) {
      const hit = config.searchFields.some((field) =>
        String(item[field] ?? '').toLowerCase().includes(q)
      );
      if (!hit) return false;
    }

    for (const f of config.filters) {
      const activeVal = state.filters[f.key];
      if (activeVal && String(item[f.key]) !== String(activeVal)) {
        return false;
      }
    }
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    const va = a[state.sortKey];
    const vb = b[state.sortKey];
    const numA = Number(va);
    const numB = Number(vb);
    let cmp = 0;
    if (va !== '' && vb !== '' && !Number.isNaN(numA) && !Number.isNaN(numB)) {
      cmp = numA - numB;
    } else {
      cmp = String(va ?? '').localeCompare(String(vb ?? ''), undefined, { sensitivity: 'base' });
    }
    return state.sortDir === 'asc' ? cmp : -cmp;
  });

  return sorted;
}

const ACTION_ICONS = {
  search: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>`,
  plus: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>`,
  download: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>`,
  eye: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>`,
  edit: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`,
  trash: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>`,
};

function renderCell(col, item) {
  const val = item[col.key];
  if (col.type === 'currency') return `<td class="num mono">${escapeHtml(formatCurrency(val))}</td>`;
  if (col.type === 'num') return `<td class="num mono">${escapeHtml(val)}</td>`;
  if (col.type === 'mono') return `<td class="mono">${escapeHtml(val)}</td>`;
  if (col.type === 'strong') return `<td class="cell-strong">${escapeHtml(val)}</td>`;
  if (col.type === 'status') {
    return `<td><span class="${statusColorClass(val)}">${escapeHtml(val)}</span></td>`;
  }
  return `<td>${escapeHtml(val)}</td>`;
}

/**
 * Rend le tableau et la pagination seuls (pratique pour mise à jour fluide lors de la recherche).
 */
export function renderCrudTableContent(config) {
  const state = getListState(config.key);
  const items = getFilteredItems(config);
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / state.pageSize));
  if (state.page > totalPages) state.page = totalPages;

  const start = (state.page - 1) * state.pageSize;
  const pageItems = items.slice(start, start + state.pageSize);
  const admin = isAdmin();

  if (total === 0) {
    return `
      <div class="empty-state">
        <h3>${escapeHtml(t('crud.emptyTitle'))}</h3>
        <p>${escapeHtml(t('crud.emptyDesc'))}</p>
        <button type="button" class="btn btn-primary" data-action="crud-create" data-entity="${config.key}">
          ${ACTION_ICONS.plus}
          <span>${escapeHtml(t('crud.addNew'))}</span>
        </button>
      </div>
    `;
  }

  return `
    <div class="table-scroll">
      <table class="data-table">
        <thead>
          <tr>
            ${config.hasImage ? `<th style="width:64px;"></th>` : ''}
            ${config.columns
              .map((col) => {
                const isSorted = state.sortKey === col.key;
                const arrow = isSorted ? (state.sortDir === 'asc' ? '▲' : '▼') : '↕';
                const numClass = col.type === 'num' || col.type === 'currency' ? 'num' : '';
                return `<th class="sortable ${numClass}" data-action="crud-sort" data-entity="${config.key}" data-sort="${col.key}" scope="col">
                  ${escapeHtml(t(col.labelKey))}<span class="sort-indicator" aria-hidden="true">${arrow}</span>
                </th>`;
              })
              .join('')}
            <th class="num" scope="col">${escapeHtml(t('crud.actions'))}</th>
          </tr>
        </thead>
        <tbody>
          ${pageItems
            .map(
              (item) => `
              <tr>
                ${
                  config.hasImage
                    ? `<td>
                        <img
                          class="table-thumb"
                          src="${escapeHtml(resolveImagePath(item.image) || config.model.defaultImageFor(item.categorie))}"
                          alt="${escapeHtml(config.displayField(item))}"
                          referrerpolicy="no-referrer"
                          onerror="this.hidden=true;this.nextElementSibling.hidden=false;"
                        />
                        <div class="table-thumb-fallback" hidden aria-hidden="true">${escapeHtml(String(item.marque || '?').slice(0, 2).toUpperCase())}</div>
                      </td>`
                    : ''
                }
                ${config.columns.map((col) => renderCell(col, item)).join('')}
                <td class="num">
                  <div class="row-actions">
                    <button
                      type="button"
                      class="btn btn-ghost btn-icon"
                      data-action="crud-detail"
                      data-entity="${config.key}"
                      data-id="${escapeHtml(item.id)}"
                      title="${escapeHtml(t('crud.view'))}"
                      aria-label="${escapeHtml(t('crud.view'))}"
                    >${ACTION_ICONS.eye}</button>
                    <button
                      type="button"
                      class="btn btn-ghost btn-icon"
                      data-action="crud-edit"
                      data-entity="${config.key}"
                      data-id="${escapeHtml(item.id)}"
                      title="${escapeHtml(t('crud.edit'))}"
                      aria-label="${escapeHtml(t('crud.edit'))}"
                    >${ACTION_ICONS.edit}</button>
                    <button
                      type="button"
                      class="btn btn-danger-ghost btn-icon"
                      data-action="crud-delete"
                      data-entity="${config.key}"
                      data-id="${escapeHtml(item.id)}"
                      ${admin ? '' : 'disabled'}
                      title="${escapeHtml(t('crud.delete'))}"
                      aria-label="${escapeHtml(t('crud.delete'))}"
                    >${ACTION_ICONS.trash}</button>
                  </div>
                </td>
              </tr>`
            )
            .join('')}
        </tbody>
      </table>
    </div>

    <div class="pagination-bar">
      <div class="tabular">
        ${escapeHtml(t('crud.showing'))} <strong>${start + 1}–${Math.min(start + state.pageSize, total)}</strong>
        ${escapeHtml(t('crud.of'))} <strong>${total}</strong>
      </div>
      <div class="pagination-controls">
        <label for="page-size-${config.key}" style="font-size:12px;">${escapeHtml(t('crud.rowsPerPage'))}</label>
        <select
          id="page-size-${config.key}"
          class="select"
          style="width:auto;height:32px;padding:0 8px;"
          data-action="crud-page-size"
          data-entity="${config.key}"
        >
          ${[10, 25, 50]
            .map((size) => `<option value="${size}" ${state.pageSize === size ? 'selected' : ''}>${size}</option>`)
            .join('')}
        </select>
        <button
          type="button"
          class="btn btn-secondary btn-sm"
          data-action="crud-page"
          data-entity="${config.key}"
          data-page="${state.page - 1}"
          ${state.page <= 1 ? 'disabled' : ''}
        >${escapeHtml(t('crud.prev'))}</button>
        <span class="mono" style="padding:0 4px;">${state.page}/${totalPages}</span>
        <button
          type="button"
          class="btn btn-secondary btn-sm"
          data-action="crud-page"
          data-entity="${config.key}"
          data-page="${state.page + 1}"
          ${state.page >= totalPages ? 'disabled' : ''}
        >${escapeHtml(t('crud.next'))}</button>
      </div>
    </div>
  `;
}

export function renderCrudListView(config) {
  const state = getListState(config.key);
  const admin = isAdmin();
  const totalRaw = getCollection(config.key).length;

  return `
    <div class="page-header">
      <div>
        <h1>${escapeHtml(t(config.titleKey))}</h1>
        <p class="page-subtitle tabular">${totalRaw} ${escapeHtml(t(config.titleKey).toLowerCase())}</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn btn-secondary" data-action="crud-export-csv" data-entity="${config.key}">
          ${ACTION_ICONS.download}
          <span>${escapeHtml(t('crud.exportCsv'))}</span>
        </button>
        <button type="button" class="btn btn-primary" data-action="crud-create" data-entity="${config.key}">
          ${ACTION_ICONS.plus}
          <span>${escapeHtml(t('crud.addNew'))}</span>
        </button>
      </div>
    </div>

    ${!admin ? `<div class="notice-bar">${escapeHtml(t('crud.readOnlyNotice'))}</div>` : ''}

    <section class="panel">
      <div class="toolbar">
        <div class="search-wrap">
          ${ACTION_ICONS.search}
          <input
            type="search"
            class="input"
            id="crud-search-input"
            data-action="crud-search"
            data-entity="${config.key}"
            value="${escapeHtml(state.search)}"
            placeholder="${escapeHtml(t('crud.searchPlaceholder'))}"
            aria-label="${escapeHtml(t('crud.searchPlaceholder'))}"
          />
        </div>
        ${config.filters
          .map(
            (filter) => `
            <select
              class="select filter-select"
              data-action="crud-filter"
              data-entity="${config.key}"
              data-filter-key="${filter.key}"
              aria-label="${escapeHtml(t(filter.labelKey))}"
            >
              <option value="">${escapeHtml(t(filter.labelKey))}: ${escapeHtml(t('crud.allFilter'))}</option>
              ${filter.options
                .map(
                  (opt) => `<option value="${escapeHtml(opt)}" ${state.filters[filter.key] === opt ? 'selected' : ''}>${escapeHtml(opt)}</option>`
                )
                .join('')}
            </select>`
          )
          .join('')}
      </div>

      <div id="crud-table-region">
        ${renderCrudTableContent(config)}
      </div>
    </section>
  `;
}
