/**
 * Notes de version — RÈGLE STRICTE :
 * Afficher uniquement la dernière version dans l'interface (5 à 8 puces factuelles max).
 * L'historique complet reste dans Git, jamais empilé dans l'app.
 */
export const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.6.0';

const SEEN_KEY = 'done.seenVersion';

export const LATEST_PATCH_NOTE = {
  version: '1.6.0',
  title: 'v1.6.0 — Évolution quotidienne',
  items: [
    'Nouvel onglet To-Do : tâches ponctuelles persistantes, priorité, échéance optionnelle et archivage avec annulation.',
    'Habitudes flexibles : objectifs hebdomadaires (X fois / sem.) hors score du jour et récurrence tous les N jours.',
    'Validation 100 % : animation sobre au moment où le plancher quotidien est complété.',
    'Sommeil : saisie par heure de coucher et de réveil avec déduction de la marge d’endormissement.',
    'Réglages : interrupteur « Mode synchro Apple Santé » (saisie/correction manuelle toujours possible) et moyennes dans Bilans.',
    'Notes de version limitées à la dernière mise à jour uniquement.',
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
