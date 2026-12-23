import { Morceau } from '../models/Morceau.js';
import { ErreurProvider } from '../errors/ErreurProvider.js';

const TIMEOUT_MS = 10000;

// Fournisseur Spotify : playlist « Top 50 - Global », sans clé.
// 1. La page du lecteur intégré (embed) est du HTML : la liste des titres y est
//    cachée en JSON dans <script id="__NEXT_DATA__">.
// 2. Pour chaque titre, l'oEmbed (JSON) donne la pochette.
export class SpotifyProvider {
  nom = 'spotify';
  #EMBED_URL = 'https://open.spotify.com/embed/playlist/37i9dQZEVXbMDoHDwVN2tF';
  #OEMBED_URL = 'https://open.spotify.com/oembed?url=';

  async getTop(limit) {
    let reponse;
    try {
      reponse = await fetch(this.#EMBED_URL, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    } catch (err) {
      const timeout = err.name === 'TimeoutError';
      throw new ErreurProvider(this.nom, timeout ? 504 : 502,
        timeout ? 'Spotify a mis trop de temps à répondre (10 s).' : 'Spotify est injoignable.');
    }
    if (!reponse.ok) {
      throw new ErreurProvider(this.nom, 502, `Spotify a répondu HTTP ${reponse.status}.`);
    }
    const html = await reponse.text();                 // c'est une page HTML, pas du JSON
    const titres = this.#extraireTitres(html).slice(0, limit);

    // uri = "spotify:track:<id>"  ->  lien public du titre
    const liens = titres.map((t) => 'https://open.spotify.com/track/' + t.uri.split(':')[2]);

    // Les 10 pochettes sont demandées en même temps
    const pochettes = await Promise.all(liens.map((lien) => this.#recupererPochette(lien)));

    return titres.map((t, i) => new Morceau({
      rang: i + 1,
      titre: t.title,
      artiste: t.subtitle,
      image: pochettes[i],
      duree: this.#formaterDuree(t.duration),
      lien: liens[i],
    }));
  }

  // Extrait la liste des titres du JSON caché dans la page.
  #extraireTitres(html) {
    const bloc = html.match(/<script id="__NEXT_DATA__" type="application\/json">(.*?)<\/script>/s);
    if (!bloc) {
      throw new ErreurProvider(this.nom, 502, 'Page Spotify inattendue (__NEXT_DATA__ absent).');
    }
    const data = JSON.parse(bloc[1]);
    const trackList = data?.props?.pageProps?.state?.data?.entity?.trackList;
    if (!Array.isArray(trackList) || trackList.length === 0) {
      throw new ErreurProvider(this.nom, 502, 'Page Spotify inattendue (liste des titres absente).');
    }
    return trackList;
  }

  // Pochette d'un titre. Si elle manque, on renvoie '' au lieu de faire échouer toute la liste.
  async #recupererPochette(lien) {
    try {
      const reponse = await fetch(this.#OEMBED_URL + encodeURIComponent(lien), { signal: AbortSignal.timeout(TIMEOUT_MS) });
      const json = await reponse.json();
      return json.thumbnail_url ?? '';
    } catch {
      return '';
    }
  }

  // 215000 ms  ->  "3:35"
  #formaterDuree(ms) {
    const secondes = Math.round(ms / 1000);
    return Math.floor(secondes / 60) + ':' + String(secondes % 60).padStart(2, '0');
  }
}
