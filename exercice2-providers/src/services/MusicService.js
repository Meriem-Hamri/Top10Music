import { verifierProvider } from '../providers/IMusicProvider.js';
import { ReponseTop10 } from '../models/ReponseTop10.js';
import { ProviderInconnuError } from '../errors/ProviderInconnuError.js';

/**
 * Couche métier : choisit le fournisseur, borne la limite, date la réponse.
 * Ne connaît que l'interface IMusicProvider, jamais Apple ou Spotify directement.
 * @implements {import('./IMusicService.js').IMusicService}
 */
export class MusicService {
  /** @type {Map<string, import('../providers/IMusicProvider.js').IMusicProvider>} */
  #providers = new Map();
  #providerParDefaut = 'apple';

  /**
   * @param {import('../providers/IMusicProvider.js').IMusicProvider[]} providers
   */
  constructor(providers) {
    for (const p of providers) {
      verifierProvider(p);
      this.#providers.set(p.nom, p);
    }
  }

  /**
   * @param {string | undefined} provider nom demandé (?provider=), par défaut "apple"
   * @param {any} limit valeur brute de ?limit=
   * @returns {Promise<ReponseTop10>}
   */
  async getTop10(provider, limit) {
    const p = this.#choisirProvider(provider);
    const morceaux = await p.getTop(this.#bornerLimit(limit));
    return new ReponseTop10(p.nom, morceaux);
  }

  #choisirProvider(nom) {
    const cle = String(nom || this.#providerParDefaut).toLowerCase();
    const p = this.#providers.get(cle);
    if (!p) throw new ProviderInconnuError(nom, [...this.#providers.keys()]);
    return p;
  }

  // On ne fait jamais confiance à une valeur venue de l'URL : entier entre 1 et 50, 10 par défaut.
  #bornerLimit(limit) {
    return Math.min(Math.max(parseInt(limit) || 10, 1), 50);
  }
}
