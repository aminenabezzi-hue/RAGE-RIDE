/**
 * Module storage.js
 * Gère le chargement initial via fetch() + async/await,
 * la persistance dans localStorage, la migration douce des images
 * (sans jamais supprimer les commandes ni les clients) et la réinitialisation.
 */
import { Moto, Accessoire } from '../models/entities.js';

const STORAGE_KEY = 'motovente_data_v1';
const INITIAL_DATA_URL = '/data/initial-data.json';

/**
 * Charge les données initiales depuis le fichier JSON statique.
 */
export async function fetchInitialData() {
  try {
    const response = await fetch(INITIAL_DATA_URL, { cache: 'no-cache' });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} lors du chargement de ${INITIAL_DATA_URL}`);
    }
    return await response.json();
  } catch (error) {
    console.error('[Storage] Erreur fetchInitialData:', error);
    throw error;
  }
}

/**
 * Vérifie si un chemin d'image est un chemin local valide (exclut les champs vides et liens externes).
 */
function isUsableLocalImage(value) {
  const s = String(value || '').trim();
  if (!s) return false;
  if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(s)) return true;
  if (/^https?:\/\//i.test(s)) return false;
  return /\.(jpe?g|png|webp|svg|gif)$/i.test(s);
}

/**
 * Met à jour uniquement le champ `image` des motos et accessoires déjà enregistrés
 * dans localStorage, sans toucher aux commandes, clients, employés, prix ni stocks.
 */
function migrateImagesOnly(db, initialData = null) {
  let changed = false;

  const initialMotosMap = new Map(
    (initialData?.motos || []).map((m) => [m.id, m.image])
  );
  const initialAccMap = new Map(
    (initialData?.accessoires || []).map((a) => [a.id, a.image])
  );

  if (Array.isArray(db.motos)) {
    db.motos = db.motos.map((moto) => {
      if (isUsableLocalImage(moto.image)) return moto;
      const replacement = initialMotosMap.get(moto.id) || Moto.defaultImageFor(moto.categorie);
      changed = true;
      return { ...moto, image: replacement };
    });
  }

  if (Array.isArray(db.accessoires)) {
    db.accessoires = db.accessoires.map((acc) => {
      if (isUsableLocalImage(acc.image)) return acc;
      const replacement = initialAccMap.get(acc.id) || Accessoire.defaultImageFor(acc.categorie);
      changed = true;
      return { ...acc, image: replacement };
    });
  }

  return changed;
}

/**
 * Lit la base locale depuis localStorage.
 * - Si déjà présente : migre uniquement les images manquantes (commandes & clients préservés).
 * - Si absente : charge le JSON initial et l'enregistre.
 */
export async function initDatabase() {
  try {
    const cached = localStorage.getItem(STORAGE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (parsed && typeof parsed === 'object' && Array.isArray(parsed.motos)) {
        const needsImageMigration =
          parsed.motos.some((m) => !isUsableLocalImage(m.image)) ||
          (Array.isArray(parsed.accessoires) &&
            parsed.accessoires.some((a) => !isUsableLocalImage(a.image)));

        if (needsImageMigration) {
          let initial = null;
          try {
            initial = await fetchInitialData();
          } catch {
            // Hors ligne : on s'appuie sur defaultImageFor() des classes
            initial = null;
          }
          if (migrateImagesOnly(parsed, initial)) {
            saveDatabase(parsed);
          }
        }
        return parsed;
      }
    }
  } catch (error) {
    console.warn('[Storage] Cache local invalide, rechargement du JSON initial.', error);
  }

  const initial = await fetchInitialData();
  saveDatabase(initial);
  return initial;
}

/**
 * Sauvegarde l'ensemble des collections dans localStorage.
 */
export function saveDatabase(db) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch (error) {
    console.error('[Storage] Impossible de sauvegarder dans localStorage:', error);
    const isQuotaError =
      error?.name === 'QuotaExceededError' ||
      error?.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      error?.code === 22 ||
      error?.code === 1014;
    if (isQuotaError) {
      const quotaErr = new Error('QUOTA_EXCEEDED');
      quotaErr.code = 'QUOTA_EXCEEDED';
      throw quotaErr;
    }
    throw error;
  }
}

/**
 * Récupère un tableau d'enregistrements pour une entité donnée.
 */
export function getCollection(entityKey) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const db = JSON.parse(raw);
    return Array.isArray(db[entityKey]) ? db[entityKey] : [];
  } catch (error) {
    console.error(`[Storage] Erreur lecture ${entityKey}:`, error);
    return [];
  }
}

/**
 * Enregistre une collection spécifique dans localStorage.
 */
export function saveCollection(entityKey, items) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const db = raw ? JSON.parse(raw) : {};
    db[entityKey] = items;
    saveDatabase(db);
  } catch (error) {
    console.error(`[Storage] Erreur écriture ${entityKey}:`, error);
    throw error;
  }
}

/**
 * Réinitialise la base de données à partir du JSON initial.
 */
export async function resetDatabase() {
  localStorage.removeItem(STORAGE_KEY);
  const fresh = await fetchInitialData();
  saveDatabase(fresh);
  return fresh;
}

/**
 * Génère un identifiant unique lisible (ex: MOT-016).
 */
export function generateId(prefix, items) {
  const maxNum = items.reduce((max, item) => {
    const match = String(item.id || '').match(/(\d+)$/);
    const num = match ? Number(match[1]) : 0;
    return Math.max(max, num);
  }, 0);
  return `${prefix}-${String(maxNum + 1).padStart(3, '0')}`;
}
