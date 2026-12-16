// Ce que l'API renvoie au navigateur : la source, la date de récupération et les morceaux.
export class ReponseTop10 {
  /**
   * @param {string} provider nom du fournisseur ("apple", "spotify")
   * @param {import('./Morceau.js').Morceau[]} morceaux
   */
  constructor(provider, morceaux) {
    this.provider = provider;
    this.recupereLe = new Date().toISOString();
    this.morceaux = morceaux;
  }
}
