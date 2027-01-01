/**
 * Module auth.js
 * Authentification locale avec séparation stricte des rôles :
 * - admin (admin@app.com / admin123) : dashboard & 5 CRUD
 * - client (user@app.com / user123 + comptes inscrits) : boutique, panier & mes commandes
 */
import { getCollection, saveCollection, generateId } from './storage.js';
import { Client } from '../models/entities.js';

const SESSION_KEY = 'motovente_session_v1';
const ACCOUNTS_KEY = 'motovente_accounts_v1';

const DEFAULT_ACCOUNTS = [
  {
    email: 'admin@app.com',
    password: 'admin123',
    name: 'Julien Marchand',
    role: 'admin',
    initials: 'JM',
    telephone: '+33 6 10 20 30 40',
    ville: 'Paris',
  },
  {
    email: 'user@app.com',
    password: 'user123',
    name: 'Inès Boudjemaa',
    role: 'client',
    initials: 'IB',
    telephone: '+33 6 33 44 55 66',
    ville: 'Lyon',
  },
];

function getAccounts() {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore corrupt cache
  }
  return [...DEFAULT_ACCOUNTS];
}

function saveAccounts(accounts) {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch (error) {
    console.error('[Auth] Impossible de sauvegarder les comptes:', error);
  }
}

function makeInitials(name) {
  return String(name || 'CL')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'CL';
}

function persistSession(account) {
  const session = {
    email: account.email,
    name: account.name,
    role: account.role === 'user' ? 'client' : account.role,
    initials: account.initials || makeInitials(account.name),
    telephone: account.telephone || '',
    ville: account.ville || '',
    loginAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch (error) {
    console.error('[Auth] Impossible de sauvegarder la session:', error);
  }
  return session;
}

/**
 * Retourne l'utilisateur connecté ou null.
 */
export function getSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw);
    if (!session || !session.email) return null;
    // Migration douce des anciennes sessions 'user' -> 'client'
    if (session.role === 'user') session.role = 'client';
    return session;
  } catch {
    return null;
  }
}

/**
 * Tente une connexion. Retourne la session si valide, sinon null.
 */
export function login(email, password) {
  const normalized = String(email || '').trim().toLowerCase();
  const match = getAccounts().find(
    (acc) => acc.email.toLowerCase() === normalized && acc.password === String(password || '')
  );
  if (!match) return null;
  return persistSession(match);
}

/**
 * Inscrit un nouveau client, crée sa fiche dans la collection clients (visible admin)
 * et démarre sa session immédiatement.
 * @returns {{ session?: object, error?: string }}
 */
export function registerClient({ name, email, password, telephone, ville }) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const cleanName = String(name || '').trim();
  const cleanTel = String(telephone || '').trim();
  const cleanCity = String(ville || '').trim();
  const accounts = getAccounts();

  if (accounts.some((acc) => acc.email.toLowerCase() === normalizedEmail)) {
    return { error: 'email_exists' };
  }

  const newAccount = {
    email: normalizedEmail,
    password: String(password || ''),
    name: cleanName,
    role: 'client',
    initials: makeInitials(cleanName),
    telephone: cleanTel,
    ville: cleanCity,
  };

  accounts.push(newAccount);
  saveAccounts(accounts);

  // Synchronise aussi dans la base clients de l'admin
  try {
    const clients = getCollection('clients');
    if (!clients.some((c) => String(c.email || '').toLowerCase() === normalizedEmail)) {
      const clientEntity = new Client({
        id: generateId('CLI', clients),
        nom: cleanName,
        email: normalizedEmail,
        telephone: cleanTel || '+33 6 00 00 00 00',
        ville: cleanCity || 'Paris',
        type: 'Particulier',
        statut: 'Actif',
        totalAchats: 0,
        dateInscription: new Date().toISOString().slice(0, 10),
      });
      clients.unshift(clientEntity.toJSON());
      saveCollection('clients', clients);
    }
  } catch (error) {
    console.warn('[Auth] Sync fiche client échouée:', error);
  }

  return { session: persistSession(newAccount) };
}

/**
 * Supprime la session locale (déconnexion).
 */
export function logout() {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch (error) {
    console.error('[Auth] Erreur logout:', error);
  }
}

export function isAdmin() {
  return getSession()?.role === 'admin';
}

export function isClient() {
  return getSession()?.role === 'client';
}
