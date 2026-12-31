/**
 * Notes de version — RÈGLE STRICTE :
 * Afficher uniquement la dernière version dans l'interface (3 à 5 puces courtes).
 * L'historique complet reste dans Git, jamais empilé dans l'app.
 */
export const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.6.1';

const SEEN_KEY = 'done.seenVersion';

export const LATEST_PATCH_NOTE = {
  version: '1.6.1',
  title: 'v1.6.1 — Quotas & correctif visuel',
  items: [
    'Tâches hebdomadaires : option « Dépassement du quota » (objectif minimum autorisé ou plafond strict max. X/sem.).',
    'Plafond strict : blocage des ajouts au-delà du maximum tout en gardant les jours déjà cochés modifiables.',
    'Plancher 100 % : correctif de l’aura résiduelle et déclenchement strict sur validation manuelle du jour.',
    'Bilans & Historique : distinction claire entre objectifs minimum et plafonds respectés.',
  ],
};

// Conservé avec une seule entrée : seule la dernière version doit apparaître dans l'interface.
export const CHANGELOG = [LATEST_PATCH_NOTE];

export function hasUnseenUpdate() {
  try {
    const seen = localStorage.getItem(SEEN_KEY);
    if (seen === APP_VERSION) return false;
    if (seen) return true;
    // Utilisateur déjà existant avant le suivi de version -> afficher les nouveautés
    const hasOldInstall = Boolean(localStorage.getItem('done.v2') || localStorage.getItem('done.v1'));
    if (hasOldInstall) return true;
    localStorage.setItem(SEEN_KEY, APP_VERSION);
    return false;
  } catch {
    return false;
  }
}

export function markVersionSeen() {
  try {
    localStorage.setItem(SEEN_KEY, APP_VERSION);
  } catch {
    // Stockage indisponible (navigation privée stricte)
  }
}
