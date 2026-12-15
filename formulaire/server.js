import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

// Charger la page au démarrage.
const chemin = new URL('index.html', import.meta.url);
const page = await readFile(chemin, 'utf8');

// Envoyer une réponse en texte simple.
function repondre(res, statut, message) {
  res.writeHead(statut, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(message);
}

async function traiterRequete(req, res) {
  // Afficher le formulaire.
  if (req.method === 'GET' && req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(page);
    return;
  }

  // Recevoir le formulaire envoyé par le navigateur.
  if (req.method === 'POST' && req.url === '/api/choix') {
    try {
      let corps = '';
      req.setEncoding('utf8');
      for await (const morceau of req) {
        corps += morceau;
        if (Buffer.byteLength(corps) > 8192) {
          repondre(res, 413, 'Formulaire trop volumineux.');
          return;
        }
      }

      // Exemple de corps reçu : nom=Yasmine&album=Discovery
      const champs = new URLSearchParams(corps);
      const nom = (champs.get('nom') || '').trim();
      const album = (champs.get('album') || '').trim();

      if (!nom || !album || nom.length > 80 || album.length > 160) {
        repondre(res, 400, 'Indiquez un nom (80 caractères maximum) et un album (160 maximum).');
        return;
      }

      repondre(res, 200, `Merci ${nom} ! Votre album préféré : ${album}.`);
    } catch (error) {
      repondre(res, 500, 'Impossible de lire le formulaire.');
    }
    return;
  }

  repondre(res, 404, 'Page introuvable.');
}
//cree le serveur http pour chaque requete reçue appeler la fonction 
const server = createServer(traiterRequete);
server.listen(8000, '0.0.0.0');
//serveur ecoute : 8000 port dans le conteneur ,  les 0 : le serveur accepte les connexions arrivant sur les interfaces réseau du conteneur