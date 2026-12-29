export const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.5.0';

const SEEN_KEY = 'done.seenVersion';

export const CHANGELOG = [
  {
    version: '1.5.0',
    title: 'Nouveautés · v1.5',
    items: [
      'Export bilan amélioré pour l’IA : exclut la journée en cours non terminée, regroupe la douche matin/soir, affiche le contexte de la période, le mode, les séries, les habitudes clés de rythme, la marge d’endormissement et le résumé par catégorie Kill-List.',
      'Snapshots & deltas Kill-List : enregistre les valeurs de chaque compteur au moment où un bilan est passé en « Fait » (actualisable), et affiche automatiquement les variations (Δ) dans le bilan suivant.',
      'Champ « Contexte de la période » ajouté dans chaque fiche bilan.',
    ],
  },
  {
    version: '1.4.0',
    title: 'Nouveautés · v1.4',
    items: [
      'Bilans : nouveau bouton « Préparer pour l’IA » qui compile automatiquement les chiffres de ta période (plancher, habitudes les moins régulières, sommeil, Kill-List et ajustement précédent) en un résumé prêt à copier pour en discuter avec une IA.',
    ],
  },
  {
    version: '1.3.0',
    title: 'Nouveautés · v1.3',
    items: [
      'Cibles de coucher par soir : tester une heure dans la calculatrice Sommeil ne modifie plus tes autres jours ; applique ta cible à un soir précis (ce soir, demain soir…) sans écraser la veille.',
      'Enregistrement complet des nuits : réveil, durée et temps d’endormissement calculent automatiquement ton heure de coucher, avec édition facile des nuits passées oubliées.',
      'Historique enrichi : moyennes d’heure de coucher et de réveil sur 14 nuits, plus détail au toucher sur chaque barre.',
    ],
  },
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
