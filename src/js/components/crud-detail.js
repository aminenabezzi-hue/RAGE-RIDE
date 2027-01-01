/**
 * Module crud-detail.js
 * Page de détails d'un enregistrement avec export PDF (jsPDF),
 * bouton Modifier et bouton Supprimer (SweetAlert2).
 */
import { t } from '../core/i18n.js';
import { isAdmin } from '../core/auth.js';
import { escapeHtml, formatCurrency, resolveImagePath, statusColorClass } from '../core/utils.js';

export function renderCrudDetailView(config, item) {
  if (!item) {
    return `
      <div class="empty-state panel">
        <h3>${escapeHtml(t('crud.emptyTitle'))}</h3>
        <button type="button" class="btn btn-secondary" data-action="navigate" data-view="list" data-entity="${config.key}">
          ${escapeHtml(t('crud.back'))}
        </button>
      </div>
    `;
  }

  const admin = isAdmin();
  const title = config.displayField(item);
  const subtitle = config.subtitleField(item);

  return `
    <div class="page-header">
      <div>
        <h1>${escapeHtml(title)}</h1>
        <p class="page-subtitle">${escapeHtml(subtitle)}</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn btn-secondary" data-action="navigate" data-view="list" data-entity="${config.key}">
          ${escapeHtml(t('crud.back'))}
        </button>
        <button type="button" class="btn btn-secondary" data-action="crud-export-pdf" data-entity="${config.key}" data-id="${escapeHtml(item.id)}">
          ${escapeHtml(t('crud.exportPdf'))}
        </button>
        <button type="button" class="btn btn-primary" data-action="crud-edit" data-entity="${config.key}" data-id="${escapeHtml(item.id)}">
          ${escapeHtml(t('crud.edit'))}
        </button>
        <button
          type="button"
          class="btn btn-danger-ghost"
          data-action="crud-delete"
          data-entity="${config.key}"
          data-id="${escapeHtml(item.id)}"
          ${admin ? '' : 'disabled'}
        >
          ${escapeHtml(t('crud.delete'))}
        </button>
      </div>
    </div>

    <div class="detail-grid ${config.hasImage ? 'with-media' : ''}">
      ${
        config.hasImage
          ? `<div class="detail-media">
              <img
                src="${escapeHtml(resolveImagePath(item.image) || config.model.defaultImageFor(item.categorie))}"
                alt="${escapeHtml(title)}"
                referrerpolicy="no-referrer"
                onerror="this.hidden=true;this.nextElementSibling.hidden=false;"
              />
              <div class="product-plate large" hidden aria-hidden="true">${escapeHtml(item.marque || '')}</div>
            </div>`
          : ''
      }

      <section class="panel" aria-label="${escapeHtml(t('crud.detailTitle'))}">
        <dl class="detail-list">
          <div class="detail-item">
            <dt>${escapeHtml(t('fields.id'))}</dt>
            <dd class="mono">${escapeHtml(item.id)}</dd>
          </div>
          ${config.fields
            .map((field) => {
              let value = item[field.name];
              let cls = '';
              if (['prix', 'montant', 'totalAchats', 'salaire'].includes(field.name)) {
                value = formatCurrency(value);
                cls = 'mono';
              } else if (['statut'].includes(field.name)) {
                cls = statusColorClass(value);
              } else if (field.type === 'number' || field.type === 'date') {
                cls = 'mono';
              }
              return `
                <div class="detail-item">
                  <dt>${escapeHtml(t(field.labelKey))}</dt>
                  <dd class="${cls}">${escapeHtml(value ?? '-')}</dd>
                </div>`;
            })
            .join('')}
        </dl>
      </section>
    </div>
  `;
}
