export const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.2.0';

const SEEN_KEY = 'done.seenVersion';

export const CHANGELOG = [
  {
    version: '1.2.0',
    title: 'Nouveautés · v1.2',
    items: [
      'Sommeil : libellés plus clairs (« Nuit dernière »), raccourcis de réveil modifiables, saisie par heure de coucher, et bouton rapide directement depuis Aujourd’hui.',
      'Habitudes : bouton « Pas prévu ce soir » sur le traitement (neutre sur la série) et possibilité de lier n’importe quelle paire matin/soir.',
      'Kill-List & Bilans : ajustement rapide (+250 / −100), filtre À faire / Faites, catégories pliables, et repères chiffrés figés lors de la validation d’un bilan.',
      'Historique & Synchro : repère visuel des jours non prévus, record de série, navigation dans les mois passés, fusion intelligente en cas de conflit, et mise à jour automatique.',
    ],
  },
];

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
    /* ignore */
  }
}
