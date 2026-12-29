# Politique de sécurité (Security Policy)

## Modèle de sécurité de Done.

- **Aucune donnée dans le code** : le dépôt public ne contient ni données personnelles, ni clés privées.
- **Stockage local** : les données utilisateur sont conservées dans le navigateur (`localStorage`) et exportables manuellement au format JSON.
- **Isolation côté serveur (Supabase)** : la table `public.snapshots` est protégée par **Row Level Security (RLS)** (`auth.uid() = user_id`), garantissant que chaque compte authentifié n'accède qu'à ses propres données. La clé `VITE_SUPABASE_ANON_KEY` est une clé publique (*publishable*) prévue pour le navigateur.
- **Dépendances & analyse** : les dépendances sont surveillées par Dependabot et le code est analysé automatiquement via GitHub CodeQL (`security-and-quality`).

## Signaler une vulnérabilité

Si vous découvrez une faille de sécurité (faille XSS, contournement RLS, fuite de données ou dépendance critique) :

1. **Ne créez pas d'issue publique** détaillant l'exploitation.
2. Utilisez l'onglet **Security → Advisories → Report a vulnerability** sur GitHub pour un signalement privé.

Merci d'inclure :
- une description claire du problème et de son impact potentiel ;
- les étapes pour reproduire ou le fichier/composant concerné.
