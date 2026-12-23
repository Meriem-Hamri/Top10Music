import express from 'express';
import { createClient } from 'redis';
import { fileURLToPath } from 'node:url';

import { AppleProvider } from './src/providers/AppleProvider.js';
import { CacheProvider } from './src/providers/CacheProvider.js';
import { SpotifyProvider } from './src/providers/SpotifyProvider.js';
import { MusicService } from './src/services/MusicService.js';
import { MusicController } from './src/controllers/MusicController.js';

const PORT = 8000;
const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
const CACHE_TTL = parseInt(process.env.CACHE_TTL) || 300;   // durée de vie du cache, en secondes
const app = express();

// Connexion à Redis, en arrière-plan : le serveur démarre même si Redis est absent,
// et la bibliothèque se reconnecte toute seule quand il revient.
function connecterRedis() {
  const redis = createClient({ url: REDIS_URL, disableOfflineQueue: true });
  let enPanne = false;
  redis.on('ready', () => { enPanne = false; console.log('Redis connecté.'); });
  redis.on('error', (err) => {
    if (!enPanne) console.warn('Redis indisponible, cache désactivé :', err.code || err.message);
    enPanne = true;
  });
  redis.connect().catch(() => {});
  return redis;
}

// Point d'assemblage : c'est le seul endroit qui connaît les classes concrètes.
// Chaque objet reçoit ce dont il a besoin (injection de dépendances).
function demarrer() {
  const redis = connecterRedis();
  const service = new MusicService(
    [new AppleProvider(), new SpotifyProvider()]
      .map((provider) => new CacheProvider(provider, redis, CACHE_TTL)),
  );
  const controller = new MusicController(service);

  app.get('/api/top10', (req, res) => controller.getTop10(req, res));
  app.use(express.static(fileURLToPath(new URL('public', import.meta.url))));

  app.listen(PORT, '0.0.0.0', () => console.log(`Top 10 sur http://localhost:${PORT}`));
}

demarrer();
