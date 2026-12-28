# Done.

Suivi quotidien personnel : plancher matin/soir, Kill-List, sommeil par cycles, historique et bilans.
PWA mobile-first (React + Vite + Tailwind CSS + Lucide), rapide d'une main sur iPhone et desktop, sans gamification.

## Principe « gratuit & public, données privées »

Le code source est public et déployable gratuitement sur GitHub Pages ou Vercel **sans aucune donnée personnelle** :
au premier lancement, l'application démarre vide (tous les écrans et réglages sont prêts à l'emploi).
Tes données restent dans le navigateur de chaque appareil (`localStorage`) et, si tu le souhaites, dans ton propre
compte Supabase privé protégé par Row Level Security (RLS).

## Fonctionnalités

- **Aujourd'hui** :
  - Blocs **Matin**, **Soir** (plancher non-négociable) et **Bonus / Rythme**.
  - Navigation **Hier / Aujourd'hui / Demain** pour cocher ou corriger un jour oublié à tout moment.
  - **Prise de traitement** (optionnelle globalement dans Réglages, 1 ou 2 prises/jour, limitable à une période) :
    3 états possibles (*À faire / Pris / Non prévu* via le bouton « Pas prévu ce soir »). L'état *Non prévu* exclut
    la prise du dénominateur du jour sans casser la validation globale ni la série.
  - **Habitudes liées** (ex. Douche matin / Douche soir, ou toute paire choisie dans la fiche) : ne compte
    qu'une seule fois par jour ; cocher l'une passe automatiquement l'autre en état neutre.
  - **Période allégée** : masque automatiquement les habitudes marquées comme optionnelles sur une plage de dates.
  - **Log rapide de la nuit** directement en bas d'écran (`7h30+` / `6h` / `Autre…`) + rappel discret à l'approche d'un bilan.
- **Kill-List** : règle binaire par catégories, barres de progression chiffrées, saisie directe ou incrémentale
  (`+250` / `-100`), badge *Cible atteinte*, filtres *Toutes / À faire / Faites* et catégories pliables.
- **Sommeil** : calculateur par cycles de 1h30 selon l'heure de réveil (2 raccourcis personnalisables + heure libre
  + marge d'endormissement), et enregistrement des nuits passées (durée directe ou *Coucher → Réveil*).
- **Historique** : heatmap 30 ou 90 jours avec navigation dans les mois passés, filtres *Global / Traitement /
  Hygiène / Sommeil*, repère visuel des jours *Non prévu*, séries en cours + records, graphique 14 nuits et résumé.
- **Bilans** : fiches datées (*À venir / Fait*) avec 3 champs (*Faits marquants*, *Points de blocage*,
  *Ajustement concret*) et capture des repères chiffrés du jour au moment de la validation.
- **Réglages & PWA** :
  - **Compte optionnel (Supabase)** : connexion e-mail/mot de passe, mot de passe oublié ou modifiable,
    synchronisation « local d'abord » et fusion intelligente en cas de conflit entre appareils.
  - **Export / Import JSON** (sauvegarde manuelle et transfert sans compte) et réinitialisation confirmée.
  - **Mise à jour automatique** : l'application vérifie les nouvelles versions à chaque retour au premier plan,
    actualise proprement et affiche les notes de version (*Nouveautés*).

## Lancer et tester en local

```bash
npm install
npm test          # tests unitaires Vitest
npm run dev       # serveur local (http://localhost:5173)
npm run build     # build de production dans dist/
npm run preview
```

## Déployer gratuitement

- **GitHub Pages** : pousse sur `main`, puis active *Settings → Pages → Source : GitHub Actions*.
  Le workflow `.github/workflows/deploy.yml` lance `npm test`, construit `dist/` et publie.
  *(L'archive initiale v1.0 est conservée sur la branche `archive/v1` et le tag `v1.0-stable`.)*
- **Vercel** : importe le dépôt avec le preset *Vite* (`npm run build`, dossier `dist`).

## Activer la synchronisation par compte (Supabase, optionnel)

Sans configuration, l'app reste 100 % locale. Pour activer le compte :

1. Crée un projet gratuit sur supabase.com, puis exécute `supabase/schema.sql` dans **SQL Editor**.
2. **Authentication → Providers → Email** : activé.
3. **Authentication → URL Configuration** : renseigne l'URL de ton site dans *Site URL* et *Redirect URLs*.
4. Renseigne `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` :
   - en local dans `.env.local` (voir `.env.example`, ignoré par Git),
   - sur GitHub dans **Settings → Secrets and variables → Actions → Variables**.

## Installer sur iPhone

Ouvre le site dans Safari → **Partager** → **Sur l'écran d'accueil**. L'app fonctionne en plein écran et hors-ligne.

## Architecture

```
src/
  storage/    schéma, normalisation/rétrocompatibilité, adaptateur localStorage
  sync/       client Supabase, contexte de synchro, fusion intelligente des conflits
  state/      store React et actions
  lib/        dates, heures, calcul des cycles, statistiques, notes de version
  components/ layout, briques UI réutilisables, gestionnaire de mise à jour PWA
  features/   today · killlist · sleep · history · reviews · settings
tests/        tests unitaires Vitest (stats, schéma, fusion, sommeil)
```
