/**
 * Module crud-form.js
 * Formulaire dynamique avec validation en temps réel (input/change/blur)
 * et téléversement d'image par bouton ou glisser-déposer :
 * - Redimensionnement via <canvas> (800 px max, JPEG qualité 0.7)
 * - Stockage en Data URL dans le champ `image`
 * - Aperçu immédiat + bouton pour retirer l'image
 * - Compatibilité conservée avec les chemins locaux /src/assets/images/
 */
import { t } from '../core/i18n.js';
import {
  escapeHtml,
  validateField,
  resolveImagePath,
  resizeImageToDataUrl,
} from '../core/utils.js';

const UPLOAD_ICON = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>`;

export function renderCrudFormView(config, item = null) {
  const isEdit = Boolean(item);
  const heading = isEdit
    ? `${t('crud.editTitle')} — ${t(config.singularKey)}`
    : `${t('crud.createTitle')} — ${t(config.singularKey)}`;

  return `
    <div class="page-header">
      <div>
        <h1>${escapeHtml(heading)}</h1>
        <p class="page-subtitle">${isEdit ? escapeHtml(item.id) : escapeHtml(t(config.titleKey))}</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn btn-secondary" data-action="navigate" data-view="list" data-entity="${config.key}">
          ${escapeHtml(t('crud.back'))}
        </button>
      </div>
    </div>

    <section class="panel form-panel">
      <form id="crud-form" data-entity="${config.key}" data-id="${isEdit ? escapeHtml(item.id) : ''}" novalidate>
        <div class="form-grid">
          ${config.fields
            .map((field) => {
              const val = isEdit
                ? (item[field.name] ?? '')
                : field.type === 'date'
                  ? new Date().toISOString().slice(0, 10)
                  : '';
              const inputId = `field-${field.name}`;

              if (field.type === 'image') {
                const previewSrc = resolveImagePath(val);
                return `
                  <div class="field field-full">
                    <label for="file-${field.name}">${escapeHtml(t(field.labelKey))}</label>
                    <input type="hidden" id="${inputId}" name="${field.name}" value="${escapeHtml(val)}" />
                    <input
                      type="file"
                      id="file-${field.name}"
                      accept="image/*"
                      hidden
                    />

                    <div class="image-upload-layout">
                      <div class="image-dropzone" id="dropzone-${field.name}" tabindex="0" role="button" aria-label="${escapeHtml(t('imageUi.chooseBtn'))}">
                        <span class="dropzone-icon" aria-hidden="true">${UPLOAD_ICON}</span>
                        <div class="dropzone-actions">
                          <button type="button" class="btn btn-secondary btn-sm" id="btn-choose-${field.name}">
                            ${escapeHtml(t('imageUi.chooseBtn'))}
                          </button>
                          <button type="button" class="btn btn-danger-ghost btn-sm" id="btn-remove-${field.name}" ${previewSrc ? '' : 'hidden'}>
                            ${escapeHtml(t('imageUi.removeBtn'))}
                          </button>
                        </div>
                        <p class="field-hint" id="status-${field.name}">${escapeHtml(t('imageUi.dropHint'))}</p>
                      </div>

                      <div class="image-preview-box" id="preview-box-${field.name}">
                        <img
                          id="preview-img-${field.name}"
                          src="${escapeHtml(previewSrc)}"
                          alt="${escapeHtml(t('imageUi.preview'))}"
                          referrerpolicy="no-referrer"
                          ${previewSrc ? '' : 'hidden'}
                        />
                        <div class="image-preview-placeholder" id="preview-msg-${field.name}" ${previewSrc ? 'hidden' : ''}>
                          ${escapeHtml(previewSrc ? '' : t('imageUi.empty'))}
                        </div>
                      </div>
                    </div>

                    <div class="field-error" id="error-${field.name}" role="alert"></div>
                  </div>
                `;
              }

              let control = '';
              if (field.type === 'select') {
                control = `
                  <select id="${inputId}" name="${field.name}" class="select" ${field.required ? 'required' : ''}>
                    <option value="">—</option>
                    ${field.options
                      .map((opt) => `<option value="${escapeHtml(opt)}" ${String(val) === String(opt) ? 'selected' : ''}>${escapeHtml(opt)}</option>`)
                      .join('')}
                  </select>`;
              } else {
                const attrs = [
                  `id="${inputId}"`,
                  `name="${field.name}"`,
                  `type="${field.type}"`,
                  `class="input"`,
                  `value="${escapeHtml(val)}"`,
                  field.required ? 'required' : '',
                  field.min !== undefined ? `min="${field.min}"` : '',
                  field.max !== undefined ? `max="${field.max}"` : '',
                  field.step !== undefined ? `step="${field.step}"` : '',
                ]
                  .filter(Boolean)
                  .join(' ');
                control = `<input ${attrs} />`;
              }

              return `
                <div class="field">
                  <label for="${inputId}">${escapeHtml(t(field.labelKey))}${field.required ? ' *' : ''}</label>
                  ${control}
                  <div class="field-error" id="error-${field.name}" role="alert"></div>
                </div>
              `;
            })
            .join('')}
        </div>

        <div class="form-footer">
          <button type="button" class="btn btn-secondary" data-action="navigate" data-view="list" data-entity="${config.key}">
            ${escapeHtml(t('crud.cancel'))}
          </button>
          <button type="submit" class="btn btn-primary">
            ${escapeHtml(t('crud.save'))}
          </button>
        </div>
      </form>
    </section>
  `;
}

/**
 * Attache la validation temps réel, le glisser-déposer et la compression canvas.
 */
export function bindCrudFormValidation(form, config, onSubmitValid) {
  const bindImageField = (field) => {
    const name = field.name;
    const hiddenInput = form.elements[name];
    const fileInput = form.querySelector(`#file-${name}`);
    const dropzone = form.querySelector(`#dropzone-${name}`);
    const chooseBtn = form.querySelector(`#btn-choose-${name}`);
    const removeBtn = form.querySelector(`#btn-remove-${name}`);
    const imgEl = form.querySelector(`#preview-img-${name}`);
    const msgEl = form.querySelector(`#preview-msg-${name}`);
    const statusEl = form.querySelector(`#status-${name}`);
    const errorEl = form.querySelector(`#error-${name}`);

    if (!hiddenInput || !fileInput || !dropzone || !imgEl || !msgEl) return;

    const showPreview = (value) => {
      const clean = String(value || '').trim();
      if (!clean) {
        imgEl.hidden = true;
        imgEl.removeAttribute('src');
        msgEl.hidden = false;
        msgEl.textContent = t('imageUi.empty');
        if (removeBtn) removeBtn.hidden = true;
        return;
      }

      const resolved = resolveImagePath(clean);
      imgEl.onload = () => {
        imgEl.hidden = false;
        msgEl.hidden = true;
      };
      imgEl.onerror = () => {
        imgEl.hidden = true;
        msgEl.hidden = false;
        msgEl.textContent = t('imageUi.notFound');
      };
      imgEl.src = resolved;
      if (removeBtn) removeBtn.hidden = false;
    };

    const handleFile = async (file) => {
      if (errorEl) errorEl.textContent = '';
      if (!file) return;

      if (!file.type || !file.type.startsWith('image/')) {
        if (errorEl) errorEl.textContent = t('imageUi.invalidType');
        return;
      }

      if (statusEl) statusEl.textContent = t('imageUi.processing');
      try {
        const dataUrl = await resizeImageToDataUrl(file, 800, 0.7);
        hiddenInput.value = dataUrl;
        showPreview(dataUrl);
        if (statusEl) statusEl.textContent = t('imageUi.dropHint');
      } catch (err) {
        console.error('[ImageUpload] Erreur traitement image:', err);
        if (errorEl) errorEl.textContent = t('imageUi.resizeError');
        if (statusEl) statusEl.textContent = t('imageUi.dropHint');
      }
    };

    chooseBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      fileInput.click();
    });

    dropzone.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      fileInput.click();
    });

    dropzone.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fileInput.click();
      }
    });

    fileInput.addEventListener('change', () => {
      const file = fileInput.files?.[0];
      handleFile(file);
      fileInput.value = '';
    });

    removeBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      hiddenInput.value = '';
      if (errorEl) errorEl.textContent = '';
      showPreview('');
    });

    // Glisser-déposer
    ['dragenter', 'dragover'].forEach((evtName) => {
      dropzone.addEventListener(evtName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropzone.classList.add('drag-over');
      });
    });

    ['dragleave', 'drop'].forEach((evtName) => {
      dropzone.addEventListener(evtName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropzone.classList.remove('drag-over');
      });
    });

    dropzone.addEventListener('drop', (e) => {
      const file = e.dataTransfer?.files?.[0];
      handleFile(file);
    });

    // Affiche l'aperçu initial si un chemin local ou une Data URL existe déjà
    showPreview(hiddenInput.value);
  };

  const validateSingle = (field) => {
    const input = form.elements[field.name];
    const errorEl = form.querySelector(`#error-${field.name}`);
    if (!input || !errorEl) return true;

    const message = validateField(field, input.value);
    errorEl.textContent = message || '';
    if (field.type !== 'image') {
      input.classList.toggle('invalid', Boolean(message));
      input.classList.toggle('valid', !message && String(input.value).trim() !== '');
      input.setAttribute('aria-invalid', message ? 'true' : 'false');
    }
    return !message;
  };

  for (const field of config.fields) {
    if (field.type === 'image') {
      bindImageField(field);
      continue;
    }
    const input = form.elements[field.name];
    if (!input) continue;
    const handler = () => validateSingle(field);
    input.addEventListener('input', handler);
    input.addEventListener('change', handler);
    input.addEventListener('blur', handler);
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    let allValid = true;
    const payload = {};

    for (const field of config.fields) {
      const ok = validateSingle(field);
      if (!ok) allValid = false;
      const input = form.elements[field.name];
      if (field.type === 'number') {
        payload[field.name] = Number(input.value);
      } else if (field.type === 'image') {
        payload[field.name] = resolveImagePath(input.value);
      } else {
        payload[field.name] = String(input.value).trim();
      }
    }

    if (!allValid) {
      const firstInvalid = form.querySelector('.invalid');
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    onSubmitValid(payload);
  });
}
