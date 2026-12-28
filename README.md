# Done.

Suivi quotidien personnel : plancher matin/soir, Kill-List 2027, sommeil par cycles, historique et bilans.
PWA mobile-first (React + Vite + Tailwind + Lucide), 100 % locale (`localStorage`), aucun compte, aucun serveur.

## Principe « gratuit & public, données privées »

Le code est publiable (GitHub Pages / Vercel) **sans aucune donnée perso** : au premier lancement, l'app est vide
(menus et structure en place). Tes données vivent uniquement dans le navigateur de chaque appareil.

- `private/modele-2027.json` = ton modèle de départ (habitudes, Kill-List, bilans). Le dossier `private/` est dans `.gitignore`.
- Sur chaque appareil : **Réglages → Importer** (ou *Coller*) pour charger le modèle ou une sauvegarde.
- Tout reste modifiable à la main : ajouter, renommer, supprimer, réordonner (icône crayon sur Aujourd'hui, Kill-List, bouton + sur Bilans).
- **Réglages → Exporter** pour sauvegarder / transférer PC ↔ iPhone (fichier JSON, AirDrop, Fichiers…).

## Lancer en local

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # sortie dans dist/
npm run preview
```

## Déployer gratuitement

**GitHub Pages** : pousse sur la branche `main`, puis *Settings → Pages → Source : GitHub Actions*.
Le workflow `.github/workflows/deploy.yml` construit et publie automatiquement.

**Vercel** : importe le dépôt, preset *Vite* (build `npm run build`, sortie `dist`). Rien d'autre.

## Installer sur iPhone

Safari → Partager → **Sur l'écran d'accueil**. L'app s'ouvre en plein écran et fonctionne hors-ligne.
> Fais un export de temps en temps : le stockage local est lié à l'appareil/navigateur.

## Structure

```
src/
  storage/    schéma + normalisation, adaptateur localStorage (point d'entrée unique : index.js)
  state/      store React (état + actions), navigation
  lib/        dates, heures, calcul des cycles, statistiques
  components/ layout (nav, shell) et briques UI (feuille modale, champs…)
  features/   today · killlist · sleep · history · reviews · settings
```

### Compte connectable (Supabase, optionnel)
Sans configuration, l'app est 100 % locale. Pour activer la connexion et la synchro entre appareils :

1. Crée un projet gratuit sur supabase.com, puis exécute `supabase/schema.sql` (SQL Editor).
2. *Authentication → Providers → Email* : activé (tu peux désactiver « Confirm email » pour un usage perso).
3. *Authentication → URL Configuration* : mets l'URL de ton site dans *Site URL* et *Redirect URLs*.
4. Renseigne `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` :
   en local dans `.env.local` (voir `.env.example`), et sur GitHub dans *Settings → Secrets and variables → Actions → Variables*.

La clé « anon » est publique par conception ; chaque utilisateur n'accède qu'à sa ligne grâce aux règles RLS.
La synchro est « local d'abord » : l'app fonctionne hors-ligne et réconcilie avec le compte au retour du réseau
(si les deux côtés ont changé, l'app te demande quelle version garder).

### Autre backend
Tout passe par `src/storage/index.js` (stockage local) et `src/sync/` (compte). Aucun composant d'écran n'est concerné.

## Palette

| Rôle | Couleur |
|---|---|
| Fond | `#111214` |
| Cartes / bordures | `#1A1C20` / `#292C33` |
| Accent ambre / validation | `#C8955A` / `#2F5D4B` |
| Texte / secondaire | `#F2EFE9` / `#94969E` |
