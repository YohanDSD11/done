# Done.

Application web personnelle (PWA mobile-first) de suivi quotidien, sobre et sans gamification : plancher matin/soir, tâches To-Do intemporelles, objectifs binaires (Kill-List), calculateur et journal de sommeil par cycles, historique factuel et bilans périodiques.

Conçue pour une utilisation rapide d'une main sur mobile comme sur ordinateur, avec une esthétique sombre et apaisée.

---

## Philosophie

- **Zéro friction** : pas de tableaux surchargés ni de messages culpabilisants — uniquement des faits, des repères lisibles d'un coup d'œil et une confirmation discrète lorsque le plancher quotidien est atteint.
- **Démarrage vierge & privé** : le code source ne contient aucune donnée personnelle ni modèle imposé. Chacun construit ses habitudes, ses tâches, ses catégories et ses points de contrôle selon ses besoins.
- **Local d'abord, synchronisé si souhaité** : l'application fonctionne hors-ligne dès le chargement grâce au stockage local (`localStorage`). La gestion de compte (e-mail / mot de passe) et la synchronisation multi-appareils sont déjà intégrées avec isolation stricte des données par utilisateur (Row Level Security sur Supabase).

---

## Fonctionnalités

### Aujourd'hui (écran principal)
- **Blocs structurés** : *Matin*, *Soir* (plancher quotidien), *Objectifs de la semaine* et *Bonus / Rythme* (hors décompte du taux).
- **Fréquences flexibles** :
  - **Quotidienne** : présente chaque jour dans son bloc.
  - **Hebdomadaire (`X fois / semaine`)** : évaluée du lundi au dimanche, avec choix entre objectif minimum (`min. X/sem.`, dépassement autorisé) ou plafond strict (`max. X/sem.`, ajout bloqué une fois la limite atteinte), sans impacter le score quotidien.
  - **Tous les `N` jours** : en *calendrier fixe* ou *après validation* (`J+N`), incluse dans le score uniquement les jours d'échéance et consultable les autres jours dans *Hors planning aujourd'hui*.
- **Confirmation sobre à 100 %** : légère onde ambre → vert sur la jauge et micro-particules discrètes (respectant `prefers-reduced-motion`) au moment exact où le plancher quotidien est validé.
- **Rattrapage sans friction** : navigation *Hier / Aujourd'hui / Demain* pour compléter ou corriger un oubli à tout moment.
- **Suivi de traitement optionnel** (activable globalement ou sur une plage de dates) : 1 ou 2 prises/jour et **3 états** (*À faire / Pris / Non prévu* via *Pas prévu ce soir*).
- **Habitudes liées & Période allégée** : liaison entre matin et soir pour ne compter une action qu'une fois par jour, et plage de dates pour mettre en pause les habitudes optionnelles.
- **Saisie rapide du sommeil** en bas d'écran par heure de coucher et de réveil.

### To-Do (tâches intemporelles)
- **Persistantes par défaut** : chaque tâche reste active tant qu'elle n'est pas validée ou supprimée, sans jamais affecter le taux quotidien ni les séries.
- **Ajout rapide & options** : saisie en une touche, note courte, tag/catégorie libre, échéance optionnelle et indicateur prioritaire.
- **Archivage fluide** : courte animation à la validation, notification *Tâche archivée · Annuler* pendant quelques secondes, puis consultation dans *Archivées* avec restauration ou suppression définitive.

### Kill-List (objectifs binaires)
- Catégories et objectifs entièrement éditables, réordonnables et pliables.
- Filtres *Toutes / À faire / Faites*.
- Micro-trackers chiffrés avec barre de progression, badge *Cible atteinte*, saisie directe ou ajustement incrémental (`+250` / `-100`).

### Sommeil (cycles de 1h30)
- **Calculateur de coucher par soir** selon l'heure de réveil (2 raccourcis personnalisables + heure libre + marge d'endormissement réglable), affichant les cibles à **5 cycles (7h30)** et **6 cycles (9h00)**.
- **Journal des nuits par coucher et réveil** : calcul automatique du temps au lit et de la durée de sommeil réelle avec déduction systématique de la marge d'endormissement configurée en saisie manuelle, plus rattrapage facile des nuits oubliées.
- **Mode synchro Apple Santé (optionnel dans Réglages)** : interrupteur permettant de privilégier les nuits importées sans double déduction de marge, tout en conservant à tout moment l'ajout et la correction manuelle (*Apple Santé* / *Modifié* / *Manuel*).

### Historique
- Heatmap sur **30 ou 90 jours** avec navigation dans les mois passés et détail au toucher.
- Filtres *Global / Traitement / Hygiène / Sommeil* (adaptés aux options actives).
- Séries en cours accompagnées du **record**, récapitulatif des **objectifs hebdomadaires** (`X/N cette sem. · W/T sem. validées`) et graphique interactif des 14 dernières nuits avec **durée moyenne, coucher moyen, réveil moyen** et méthode appliquée.

### Bilans
- Points de contrôle datés (*À venir / Fait*) avec champ optionnel **Contexte de la période** et trois rubriques libres (*Faits marquants*, *Points de blocage*, *Ajustement concret*).
- Capture automatique d'un snapshot léger lorsqu'un bilan est marqué *Fait*, actualisable à tout moment.
- **Synthèse prête pour l'IA** (*Préparer pour l'IA*) : génère un résumé Markdown factuel sur les jours terminés (plancher, habitudes tous les N jours sur échéance uniquement, résultats hebdomadaires, sommeil avec coucher/réveil moyens et méthode, Kill-List avec **deltas Δ**).

### Réglages, synchronisation & PWA
- **Compte & synchro** : connexion, création de compte, réinitialisation ou modification du mot de passe déjà intégrées, avec **fusion intelligente** hors-ligne.
- **Sauvegarde manuelle** : export et import complet au format JSON (habitudes, To-Do actives et archivées, nuits, bilans et réglages).
- **Mise à jour automatique** : vérification discrète des nouvelles versions et notes de version limitées à la dernière mise à jour.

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
  features/     today · todo · killlist · sleep · history · reviews · settings
tests/          tests unitaires (statistiques, schéma, fusion, sommeil, bilans)
supabase/       schéma SQL idempotent et politiques RLS
```

---

## Sécurité, Qualité & Licence

- **Sécurité** : analyse CodeQL automatique (`security-and-quality`), alertes et mises à jour Dependabot, détection de secrets activée. Voir [SECURITY.md](SECURITY.md) pour la politique de signalement.
- **Contributions** : voir [CONTRIBUTING.md](CONTRIBUTING.md).
- **Licence** : distribué sous licence [MIT](LICENSE).
