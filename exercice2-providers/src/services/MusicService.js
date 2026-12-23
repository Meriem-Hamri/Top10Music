import { verifierProvider } from '../providers/IMusicProvider.js';
import { ReponseTop10 } from '../models/ReponseTop10.js';
import { ProviderInconnuError } from '../errors/ProviderInconnuError.js';

// Couche métier : choisit le fournisseur, borne la limite, date la réponse.
// Ne connaît que l'interface IMusicProvider, jamais Apple ou Spotify directement.
export class MusicService {
  #providers = new Map();          // "apple" -> AppleProvider, "spotify" -> SpotifyProvider
  #providerParDefaut = 'apple';

  constructor(providers) {
    for (const p of providers) {
      verifierProvider(p);
      this.#providers.set(p.nom, p);
    }
  }

  async getTop10(provider, limit) {
    const p = this.#choisirProvider(provider);
    const morceaux = await p.getTop(this.#bornerLimit(limit));
    return new ReponseTop10(p.nom, morceaux, morceaux.recupereLe);
  }

  #choisirProvider(nom) {
    const p = this.#providers.get(nom || this.#providerParDefaut);
    if (!p) throw new ProviderInconnuError(nom, [...this.#providers.keys()]);
    return p;
  }

  // On ne fait jamais confiance à une valeur venue de l'URL : entier entre 1 et 50, 10 par défaut.
  #bornerLimit(limit) {
    return Math.min(Math.max(parseInt(limit) || 10, 1), 50);
  }
}
