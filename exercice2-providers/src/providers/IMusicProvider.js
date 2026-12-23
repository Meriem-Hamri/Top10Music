// Interface IMusicProvider : le contrat que tout fournisseur de musique doit respecter.
//
//   nom            : identifiant du fournisseur ("apple", "spotify"), utilisé dans ?provider=
//   getTop(limit)  : renvoie (promesse) les `limit` premiers morceaux du classement
//
// JavaScript n'a pas de mot-clé "interface" : AppleProvider et SpotifyProvider
// respectent ce contrat, et verifierProvider() le contrôle au démarrage.

export function verifierProvider(p) {
  if (!p || typeof p.nom !== 'string' || p.nom === '') {
    throw new TypeError('Un provider doit avoir un "nom".');
  }
  if (typeof p.getTop !== 'function') {
    throw new TypeError(`Le provider "${p.nom}" doit avoir une méthode getTop(limit).`);
  }
  return p;
}
