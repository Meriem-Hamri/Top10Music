// Interface IMusicProvider : le contrat que tout fournisseur de musique doit respecter.
//
// JavaScript n'a pas de mot-clé "interface" : le contrat est décrit en JSDoc
// (l'éditeur s'en sert pour l'autocomplétion et les vérifications), et
// verifierProvider() le contrôle à l'exécution quand on enregistre un fournisseur.

/**
 * @interface
 * @typedef {Object} IMusicProvider
 * @property {string} nom identifiant du fournisseur, utilisé dans ?provider=
 * @property {(limit: number) => Promise<import('../models/Morceau.js').Morceau[]>} getTop
 *           renvoie les `limit` premiers morceaux du classement
 */

/**
 * Vérifie qu'un objet respecte bien IMusicProvider.
 * @param {any} p
 * @returns {IMusicProvider}
 */
export function verifierProvider(p) {
  if (!p || typeof p.nom !== 'string' || p.nom === '') {
    throw new TypeError('Un provider doit avoir un "nom" (chaîne non vide).');
  }
  if (typeof p.getTop !== 'function') {
    throw new TypeError(`Le provider "${p.nom}" doit implémenter getTop(limit).`);
  }
  return p;
}
