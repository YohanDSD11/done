# Done.

Application web personnelle (PWA mobile-first) de suivi quotidien, sobre et sans gamification : plancher matin/soir, objectifs binaires (Kill-List), calculateur de sommeil par cycles, historique factuel et bilans périodiques.

Conçue pour une utilisation rapide d'une main sur mobile comme sur ordinateur, avec une esthétique sombre et apaisée.

---

## Philosophie

- **Zéro friction** : pas de confettis, pas de messages culpabilisants, pas de tableaux surchargés. Uniquement des faits et des repères lisibles d'un coup d'œil.
- **Démarrage vierge & privé** : le code source ne contient aucune donnée personnelle ni modèle imposé. Chacun construit ses habitudes, ses catégories et ses points de contrôle selon ses besoins.
- **Local d'abord, synchronisé si souhaité** : l'application fonctionne hors-ligne dès le chargement grâce au stockage local (`localStorage`). La gestion de compte (e-mail / mot de passe) et la synchronisation multi-appareils sont déjà intégrées avec isolation stricte des données par utilisateur (Row Level Security sur Supabase).

---

## Fonctionnalités

### Aujourd'hui (écran principal)
- **Blocs structurés** : *Matin*, *Soir* (plancher quotidien) et *Bonus / Rythme* (hors décompte du taux).
- **Rattrapage sans friction** : navigation *Hier / Aujourd'hui / Demain* pour compléter ou corriger un oubli à tout moment.
- **Suivi de traitement optionnel** (activable globalement ou sur une plage de dates) : 1 ou 2 prises/jour et **3 états** (*À faire / Pris / Non prévu* via le bouton *Pas prévu ce soir*). L'état *Non prévu* exclut la prise du total du jour sans casser la validation globale ni la série.
- **Habitudes liées** : possibilité de lier une habitude du matin et une du soir (ex. douche matin / soir) pour ne la compter qu'une fois par jour ; cocher l'une passe automatiquement l'autre en état neutre.
- **Période allégée** : programmation d'une plage de dates (*Du / Au*) pour mettre automatiquement en pause les habitudes marquées comme optionnelles (examens, déplacements, surcharge…).
- **Log rapide du sommeil** en bas d'écran (avec ajout/modification de n'importe quelle nuit passée) et rappel discret à l'approche d'un bilan.

### Kill-List (objectifs binaires)
- Catégories et objectifs entièrement éditables, réordonnables et pliables.
- Filtres *Toutes / À faire / Faites*.
- Micro-trackers chiffrés avec barre de progression, badge *Cible atteinte*, saisie directe ou ajustement incrémental (`+250` / `-100`).

### Sommeil (cycles de 1h30)
- **Calculateur de coucher par soir** selon l'heure de réveil (2 raccourcis personnalisables + heure libre + marge d'endormissement réglable), affichant les cibles à **5 cycles (7h30)** et **6 cycles (9h00)**. Simuler une heure ne modifie pas les autres jours : la cible s'enregistre indépendamment pour le soir choisi (*Ce soir*, *Demain soir*…).
- **Journal complet des nuits passées** (chaque nuit est classée au matin du réveil, avec raccourcis rapides vers les nuits oubliées) : enregistre le réveil, la durée et la marge d'endormissement pour calculer l'heure de coucher, ou saisit directement *Coucher → Réveil*.

### Historique
- Heatmap sur **30 ou 90 jours** avec navigation dans les mois passés et détail au toucher.
- Filtres *Global / Traitement / Hygiène / Sommeil* (adaptés aux options actives).
- Distinction visuelle des jours *Non prévu*, séries en cours accompagnées du **record**, et graphique interactif des 14 dernières nuits avec **durée moyenne, coucher moyen et réveil moyen** (calcul circulaire autour de minuit) et modification directe au toucher.

### Bilans
- Points de contrôle datés (*À venir / Fait*) avec champ optionnel **Contexte de la période** et trois rubriques libres (*Faits marquants*, *Points de blocage*, *Ajustement concret*).
- Capture automatique d'un snapshot léger (taux sur 30 j, sommeil moyen, progression Kill-List, valeurs des trackers et cases cochées) lorsqu'un bilan est marqué *Fait*, actualisable à tout moment.
- **Synthèse prête pour l'IA** (*Préparer pour l'IA*) : génère un résumé factuel sur les jours terminés depuis le bilan précédent (exclusion de la journée en cours non finie, habitudes liées regroupées, mode, séries, habitudes clés de rythme, marge d'endormissement précisée, bilan par catégorie et **deltas Δ** depuis le relevé précédent), copiable ou partageable en un geste.

### Réglages, synchronisation & PWA
- **Compte & synchro** : connexion, création de compte, réinitialisation ou modification du mot de passe déjà intégrées, avec **fusion intelligente** en cas de modification hors-ligne sur deux appareils.
- **Sauvegarde manuelle** : export et import complet au format JSON (fonctionne également sans compte).
- **Mise à jour automatique** : vérification discrète des nouvelles versions à l'ouverture / reprise de l'application, rechargement automatique et affichage des notes de version (*Nouveautés*).

---

## Obtenir et installer l'application

### Option 1 — Déployer sa propre copie (gratuit)

Le dépôt inclut tout le nécessaire pour héberger une instance personnelle gratuitement :

- **GitHub Pages** :
  1. Forker (ou cloner) ce dépôt sur un compte GitHub.
  2. Ouvrir **Settings → Pages** et choisir **Source : GitHub Actions**.
  3. Le workflow fourni exécute les tests, compile l'application et publie automatiquement chaque mise à jour de `main`.
- **Vercel** :
  Importer le dépôt en sélectionnant le preset **Vite** (commande de build `npm run build`, dossier de sortie `dist`).

### Option 2 — Lancer en local

Prérequis : **Node.js 20+**

```bash
git clone <url-du-depot>
cd done
npm install
npm test          # exécute la suite de tests Vitest
npm run dev       # lance le serveur de développement
npm run build     # génère le bundle de production dans dist/
npm run preview   # prévisualise le build de production
```

### Installer sur iPhone (PWA)

Ouvrir l'application déployée dans **Safari** → toucher **Partager** → **Sur l'écran d'accueil**. L'application s'ouvre en plein écran et reste utilisable hors-ligne.

> **Note sur la base de données** : la synchronisation par compte est déjà prête dans le code. Si vous déployez une instance séparée et souhaitez lui associer votre propre base Supabase (plutôt qu'un usage uniquement local avec export JSON), le schéma SQL (`supabase/schema.sql`) et le modèle de variables (`.env.example`) sont déjà en place (`VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`).

---

## Stack & Architecture

| Couche | Choix technique |
|---|---|
| Interface | React 18, Vite 5, Tailwind CSS, Lucide React |
| Persistance locale | `localStorage` avec validation/normalisation de schéma |
| Compte & synchro | Supabase Auth + PostgreSQL (RLS) · approche *local-first* |
| Tests & Qualité | Vitest, GitHub Actions, CodeQL, Dependabot |

```text
src/
  storage/      schéma, validation et adaptateur localStorage
  sync/         client Supabase, réconciliation et fusion des conflits
  state/        store React et mutations
  lib/          dates, heures, calcul des cycles, statistiques, changelog
  components/   navigation responsive, UI réutilisable, mise à jour PWA
  features/     today · killlist · sleep · history · reviews · settings
tests/          tests unitaires (statistiques, schéma, fusion, sommeil)
supabase/       schéma SQL idempotent et politiques RLS
```

---

## Sécurité, Qualité & Licence

- **Sécurité** : analyse CodeQL automatique (`security-and-quality`), alertes et mises à jour Dependabot, détection de secrets activée. Voir [SECURITY.md](SECURITY.md) pour la politique de signalement.
- **Contributions** : voir [CONTRIBUTING.md](CONTRIBUTING.md).
- **Licence** : distribué sous licence [MIT](LICENSE).
