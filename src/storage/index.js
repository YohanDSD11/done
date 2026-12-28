import { localAdapter } from './localAdapter.js';

/**
 * Point d'entrée unique de la persistance.
 *
 * Brancher Supabase plus tard :
 *  1. garder localAdapter comme cache local (l'app reste instantanée et hors-ligne) ;
 *  2. créer `supabaseAdapter.js` qui expose la même interface { load, save, clear }
 *     et pousse/tire un snapshot JSON (table `snapshots(user_id, data jsonb, updated_at)`) ;
 *  3. exporter ici un adaptateur composé : écriture locale immédiate + sync distante en arrière-plan.
 *
 * Le reste de l'app ne dépend que de ce module.
 */
export const storage = localAdapter;
