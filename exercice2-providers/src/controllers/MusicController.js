/**
 * Couche web : traduit la requête HTTP en appel au service, et le résultat
 * (ou l'erreur) en réponse HTTP. Aucune règle métier ici.
 */
export class MusicController {
  /** @type {import('../services/IMusicService.js').IMusicService} */
  #service;

  /** @param {import('../services/IMusicService.js').IMusicService} service */
  constructor(service) {
    this.#service = service;
  }

  /**
   * GET /api/top10?provider=apple|spotify&limit=1..50
   * @param {import('express').Request} req
   * @param {import('express').Response} res
   */
  async getTop10(req, res) {
    try {
      const reponse = await this.#service.getTop10(req.query.provider, req.query.limit);
      res.set('Cache-Control', 'no-store');   // chaque appel doit vraiment rappeler le fournisseur
      res.json(reponse);
    } catch (err) {
      this.#envoyerErreur(err, res);
    }
  }

  // ErreurProvider -> 502/504, ProviderInconnuError -> 400, tout le reste -> 500.
  #envoyerErreur(err, res) {
    const code = Number.isInteger(err.codeHttp) ? err.codeHttp : 500;
    if (code >= 500) console.error('Erreur /api/top10 :', err);
    res.status(code).json({
      erreur: code === 500 ? 'Erreur interne du serveur.' : err.message,
    });
  }
}
