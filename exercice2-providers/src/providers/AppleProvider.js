import { Morceau } from '../models/Morceau.js';
import { ErreurProvider } from '../errors/ErreurProvider.js';

const TIMEOUT_MS = 10000;

/**
 * Fournisseur Apple : flux RSS JSON public d'iTunes (sans clé).
 * @implements {import('./IMusicProvider.js').IMusicProvider}
 */
export class AppleProvider {
  nom = 'apple';
  #URL = 'https://itunes.apple.com/us/rss/topsongs/limit={limit}/json';

  /**
   * @param {number} limit
   * @returns {Promise<Morceau[]>}
   */
  async getTop(limit) {
    let reponse;
    try {
      reponse = await fetch(this.#URL.replace('{limit}', limit), { signal: AbortSignal.timeout(TIMEOUT_MS) });
    } catch (err) {
      // fetch n'est rejeté que pour une erreur réseau ou le dépassement du délai
      const timeout = err.name === 'TimeoutError' || err.name === 'AbortError';
      throw new ErreurProvider(this.nom, timeout ? 504 : 502,
        timeout ? 'Apple a mis trop de temps à répondre (10 s).' : 'Apple est injoignable.');
    }
    if (!reponse.ok) {
      throw new ErreurProvider(this.nom, 502, `Apple a répondu HTTP ${reponse.status}.`);
    }
    let json;
    try {
      json = await reponse.json();
    } catch {
      throw new ErreurProvider(this.nom, 502, 'Apple a renvoyé une réponse qui n\'est pas du JSON.');
    }
    return this.#convertir(json).slice(0, limit);
  }

  /**
   * JSON brut d'Apple (très imbriqué) -> tableau de Morceau.
   * @param {any} json
   * @returns {Morceau[]}
   */
  #convertir(json) {
    let entries = json?.feed?.entry;
    if (entries && !Array.isArray(entries)) entries = [entries]; // limit=1 : Apple renvoie un objet
    if (!Array.isArray(entries) || entries.length === 0) {
      throw new ErreurProvider(this.nom, 502, 'Format de réponse Apple inattendu (feed.entry absent).');
    }
    return entries.map((e, i) => new Morceau({
      rang: i + 1,
      titre: e['im:name']?.label ?? 'Inconnu',
      artiste: e['im:artist']?.label ?? 'Inconnu',
      album: e['im:collection']?.['im:name']?.label ?? '',
      image: e['im:image']?.at(-1)?.label ?? '',          // la plus grande pochette
      lien: e.link?.attributes?.href ?? e.id?.label ?? '#',
    }));
  }
}
