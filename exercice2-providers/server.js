import express from 'express';
import { fileURLToPath } from 'node:url';

import { AppleProvider } from './src/providers/AppleProvider.js';
import { SpotifyProvider } from './src/providers/SpotifyProvider.js';
import { MusicService } from './src/services/MusicService.js';
import { MusicController } from './src/controllers/MusicController.js';

const PORT = 8000;
const app = express();

// Point d'assemblage : c'est le seul endroit qui connaît les classes concrètes.
// Chaque objet reçoit ce dont il a besoin (injection de dépendances).
function demarrer() {
  const service = new MusicService([
    new AppleProvider(),
    new SpotifyProvider(),
  ]);
  const controller = new MusicController(service);

  app.get('/api/top10', (req, res) => controller.getTop10(req, res));
  app.use(express.static(fileURLToPath(new URL('public', import.meta.url))));

  app.listen(PORT, '0.0.0.0', () => console.log(`Top 10 sur http://localhost:${PORT}`));
}

demarrer();
