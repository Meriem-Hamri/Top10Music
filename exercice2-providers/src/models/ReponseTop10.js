// Ce que l'API renvoie au navigateur : la source, la date de récupération et les morceaux.
export class ReponseTop10 {
  // recupereLe est fourni quand les morceaux viennent du cache ; sinon c'est maintenant.
  constructor(provider, morceaux, recupereLe = new Date().toISOString()) {
    this.provider = provider;
    this.recupereLe = recupereLe;
    this.morceaux = morceaux;
  }
}
