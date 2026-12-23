// Couche web : transforme la requête HTTP en appel au service,
// et le résultat (ou l'erreur) en réponse HTTP. Aucune règle métier ici.
export class MusicController {
  #service;

  constructor(service) {
    this.#service = service;
  }

  // GET /api/top10?provider=apple|spotify&limit=1..50
  async getTop10(req, res) {
    try {
      const reponse = await this.#service.getTop10(req.query.provider, req.query.limit);
      res.set('Cache-Control', 'no-store');   // pas de cache navigateur : le cache est géré côté serveur (Redis)
      res.json(reponse);
    } catch (err) {
      this.#envoyerErreur(err, res);
    }
  }

  // ErreurProvider -> 502 ou 504, ProviderInconnuError -> 400, toute autre erreur -> 500.
  #envoyerErreur(err, res) {
    const code = err.codeHttp ?? 500;
    if (code >= 500) console.error('Erreur /api/top10 :', err);
    res.status(code).json({
      erreur: code === 500 ? 'Erreur interne du serveur.' : err.message,
    });
  }
}
