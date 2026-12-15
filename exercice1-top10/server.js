import express from 'express';
import { fileURLToPath } from 'node:url'; //bibliotheque qui simplifie la creation de serveur http

//objet server web app est notre application on va lui declarer des routes 
const app = express();
const PORT = 8000;

// Provider 1 : flux JSON d'Apple (iTunes RSS). Le "10" est modifiable via ?limit=
const APPLE_URL = (limit) =>
  `https://itunes.apple.com/us/rss/topsongs/limit=${limit}/json`;

// Parser : transforme le JSON brut d'Apple (très imbriqué) en objets simples.
function parserTop(json) {
  let entries = json?.feed?.entry;
  if (entries && !Array.isArray(entries)) entries = [entries]; // limit=1 : Apple renvoie un objet, pas un tableau
  if (!Array.isArray(entries) || entries.length === 0) {
    throw new Error('Format de réponse Apple inattendu (feed.entry absent)');
  }
  return entries.map((e, i) => ({
    rang: i + 1,
    titre: e['im:name']?.label ?? 'Inconnu',
    artiste: e['im:artist']?.label ?? 'Inconnu',
    album: e['im:collection']?.['im:name']?.label ?? '',
    image: e['im:image']?.at(-1)?.label ?? '',          // la plus grande pochette
    prix: e['im:price']?.label ?? '',
    lien: e.link?.attributes?.href ?? e.id?.label ?? '#',
  }));
}

// GET /api/top10 : à CHAQUE appel on re-contacte Apple => données jamais statiques.
app.get('/api/top10', async (req, res) => {
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 10, 1), 50);
  try {
    const reponse = await fetch(APPLE_URL(limit), { signal: AbortSignal.timeout(10000) });
    if (!reponse.ok) throw new Error(`Apple a répondu ${reponse.status}`);
    const json = await reponse.json();           // Promise -> objet JS
    const morceaux = parserTop(json);
    res.set('Cache-Control', 'no-store');
    res.json({ recupereLe: new Date().toISOString(), morceaux });
  } catch (err) {
    const timeout = err.name === 'TimeoutError' || err.name === 'AbortError';
    console.error('Erreur /api/top10 :', err);
    res.status(timeout ? 504 : 502).json({
      erreur: timeout ? 'Apple a mis trop de temps à répondre (timeout 10 s).' : `Impossible de récupérer le top Apple : ${err.message}`,
    });
  }
});

// Pages statiques (index.html) : seule l'interface est statique, pas les données.
app.use(express.static(fileURLToPath(new URL('public', import.meta.url))));

app.listen(PORT, '0.0.0.0', () => console.log(`Top 10 sur http://localhost:${PORT}`));
