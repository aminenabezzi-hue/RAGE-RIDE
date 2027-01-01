/**
 * Module utils.js
 * Fonctions utilitaires réutilisables : debounce, validation,
 * échappement HTML (sécurité XSS), formatage devise, export CSV et export PDF (jsPDF).
 */
import { jsPDF } from 'jspdf';
import { t, getLang } from './i18n.js';

/**
 * Limite la fréquence d'exécution d'une fonction (recherche avec debounce).
 * @param {Function} fn
 * @param {number} delay
 */
export function debounce(fn, delay = 250) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

/**
 * Échappe les caractères HTML spéciaux pour prévenir toute injection XSS.
 * @param {any} value
 * @returns {string}
 */
export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Formate un montant en euros selon la locale active.
 * @param {number} amount
 * @returns {string}
 */
export function formatCurrency(amount) {
  const locale = getLang() === 'en' ? 'en-IE' : getLang() === 'ar' ? 'ar-MA' : 'fr-FR';
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: 'EUR',
      maximumFractionDigits: 0,
    }).format(Number(amount) || 0);
  } catch {
    return `${Number(amount) || 0} €`;
  }
}

/**
 * Valide un champ unique selon les règles définies dans entities.js.
 * @param {Record<string, any>} field
 * @param {string} rawValue
 * @returns {string | null} message d'erreur ou null si valide
 */
export function validateField(field, rawValue) {
  const value = String(rawValue ?? '').trim();

  if (field.required && value === '') {
    return t('validation.required');
  }

  if (value === '') return null;

  if (field.type === 'email') {
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRe.test(value)) return t('validation.email');
  }

  if (field.type === 'tel') {
    const telRe = /^[+\d][\d\s\-()]{6,}$/;
    if (!telRe.test(value)) return t('validation.tel');
  }

  if (field.minLength && value.length < field.minLength) {
    return t('validation.minLength', { n: field.minLength });
  }

  if (field.type === 'number') {
    const num = Number(value);
    if (Number.isNaN(num)) return t('validation.required');
    if (field.min !== undefined && num < field.min) return t('validation.min', { n: field.min });
    if (field.max !== undefined && num > field.max) return t('validation.max', { n: field.max });
  }

  if (field.type === 'image') {
    const isDataUrl = /^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(value);
    const isExternal = /^https?:\/\//i.test(value);
    const hasValidExt = /\.(jpe?g|png|webp|svg|gif)$/i.test(value);
    const isLocalPath = /^(\/?src\/)?assets\/images\/[a-zA-Z0-9._\-/]+$/i.test(value) || value.startsWith('/assets/images/');
    if (isDataUrl) return null;
    if (isExternal || !hasValidExt || !isLocalPath) {
      return t('validation.image');
    }
  }

  return null;
}

/**
 * Normalise un chemin local d'image et conserve les Data URLs intactes.
 * @param {string} rawPath
 * @returns {string}
 */
export function resolveImagePath(rawPath) {
  const s = String(rawPath || '').trim();
  if (!s) return '';
  if (/^data:image\//i.test(s)) return s;
  const cleaned = s.replace(/^\.\//, '');
  if (cleaned.startsWith('/src/assets/images/')) return cleaned;
  if (cleaned.startsWith('src/assets/images/')) return `/${cleaned}`;
  if (cleaned.startsWith('assets/images/')) return `/src/${cleaned}`;
  if (cleaned.startsWith('/assets/images/')) return `/src${cleaned}`;
  return s;
}

/**
 * Redimensionne un fichier image via <canvas> (largeur max 800 px)
 * et le compresse en Data URL JPEG (qualité 0.7) pour localStorage.
 * @param {File} file
 * @param {number} [maxWidth=800]
 * @param {number} [quality=0.7]
 * @returns {Promise<string>}
 */
export function resizeImageToDataUrl(file, maxWidth = 800, quality = 0.7) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type || !file.type.startsWith('image/')) {
      reject(new Error('INVALID_IMAGE_TYPE'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('IMAGE_READ_ERROR'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('IMAGE_DECODE_ERROR'));
      img.onload = () => {
        try {
          const scale = img.width > maxWidth ? maxWidth / img.width : 1;
          const targetW = Math.max(1, Math.round(img.width * scale));
          const targetH = Math.max(1, Math.round(img.height * scale));

          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('CANVAS_UNAVAILABLE'));
            return;
          }

          // Fond blanc pour éviter les zones noires sur les PNG transparents convertis en JPEG
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, targetW, targetH);
          ctx.drawImage(img, 0, 0, targetW, targetH);

          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          resolve(dataUrl);
        } catch (err) {
          reject(err);
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Exporte un tableau d'objets vers un fichier CSV téléchargeable (UTF-8 avec BOM pour Excel).
 * @param {string} filename
 * @param {Array<{key: string, label: string}>} columns
 * @param {Array<Record<string, any>>} rows
 */
export function exportToCsv(filename, columns, rows) {
  try {
    const header = columns.map((c) => `"${String(c.label).replace(/"/g, '""')}"`).join(';');
    const lines = rows.map((row) =>
      columns
        .map((c) => {
          const val = String(row[c.key] ?? '').replace(/"/g, '""');
          return `"${val}"`;
        })
        .join(';')
    );
    const csvContent = '\uFEFF' + [header, ...lines].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${filename}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  } catch (error) {
    console.error('[Utils] Erreur export CSV:', error);
    throw error;
  }
}

/**
 * Exporte une fiche détaillée vers un PDF propre via jsPDF.
 * @param {string} title
 * @param {string} subtitle
 * @param {Array<{label: string, value: string}>} entries
 * @param {string} filename
 */
export function exportDetailToPdf(title, subtitle, entries, filename) {
  try {
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const margin = 48;
    let y = 60;

    // En-tête de marque RAGE RIDE
    doc.setFillColor(225, 29, 46);
    doc.rect(margin, y - 22, 6, 46, 'F');

    doc.setFont('helvetica', 'bolditalic');
    doc.setFontSize(20);
    doc.setTextColor(11, 11, 13);
    doc.text('RAGE RIDE', margin + 16, y - 4);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(225, 29, 46);
    doc.text(t('appTagline'), margin + 16, y + 12);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(82, 82, 91);
    doc.text(new Date().toLocaleDateString('fr-FR'), 547, y - 4, { align: 'right' });

    y += 34;
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y, 547, y);

    y += 30;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(15, 23, 42);
    doc.text(String(title), margin, y);

    y += 18;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(71, 85, 105);
    doc.text(String(subtitle), margin, y);

    y += 28;

    // Tableau clé / valeur
    for (const entry of entries) {
      if (y > 760) {
        doc.addPage();
        y = 60;
      }
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y - 14, 499, 28, 'F');
      doc.setDrawColor(226, 232, 240);
      doc.line(margin, y + 14, margin + 499, y + 14);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(71, 85, 105);
      doc.text(String(entry.label), margin + 12, y + 4);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(15, 23, 42);
      doc.text(String(entry.value ?? '-'), margin + 190, y + 4);

      y += 30;
    }

    doc.save(`${filename}.pdf`);
  } catch (error) {
    console.error('[Utils] Erreur export PDF:', error);
    throw error;
  }
}

/**
 * Retourne la classe sémantique sobre pour les statuts (texte coloré, pas de pilule criarde).
 * @param {string} status
 * @returns {string}
 */
export function statusColorClass(status) {
  const s = String(status || '').toLowerCase();
  if (['disponible', 'livrée', 'actif', 'vip'].includes(s)) return 'status-positive';
  if (['stock faible', 'en cours', 'en congé', 'payée', 'prospect'].includes(s)) return 'status-warning';
  if (['rupture', 'annulée'].includes(s)) return 'status-danger';
  return 'status-neutral';
}
