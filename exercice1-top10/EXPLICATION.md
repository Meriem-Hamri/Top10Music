# Explication complète de l'exercice 1 (Top 10 Apple Music)

Ce document raconte l'application dans l'ordre, avec des mots. Les diagrammes (classes, séquence, cycle de vie) sont dans [README.md](README.md).

## Partie A. Du Dockerfile au conteneur qui tourne

**Au départ.** On a seulement des fichiers sur notre ordinateur : `Dockerfile`, `package.json`, `server.js`, le dossier `public` avec `index.html`. Il n'existe ni image, ni conteneur. Docker Desktop est vide pour ce projet.

**Commande 1 : `docker build -t top10 .`** Elle demande à Docker de lire le Dockerfile ligne par ligne et de fabriquer une **image**. Une image est un paquet figé, comme un modèle : elle contient Linux, Node.js et nos fichiers, mais elle ne s'exécute pas. Le point final indique que le dossier courant est le « contexte » : Docker ne peut copier que ce qui s'y trouve. `-t top10` donne un nom à l'image.

Ce que fait chaque ligne du Dockerfile pendant le build :
- `FROM node:22-alpine` : on part d'une image toute faite qui contient déjà Linux (Alpine, très léger) et Node.js 22. Sans cette ligne, notre image ne saurait pas exécuter du JavaScript.
- `WORKDIR /app` : on crée le dossier `/app` dans l'image et on s'y place. Toutes les lignes suivantes travaillent dans ce dossier. C'est dans `/app` que seront nos fichiers, et c'est là que Node va s'exécuter.
- `COPY package.json ./` : on copie d'abord seulement la liste des dépendances (ici Express).
- `RUN npm install --omit=dev` : pendant le build, Docker exécute npm, qui télécharge Express dans `/app/node_modules`. Contrairement à l'ancien formulaire, qui n'utilisait que des modules intégrés à Node, ici on a besoin d'Express, donc cette ligne est obligatoire. On copie `package.json` avant le reste pour que Docker garde cette étape en cache : si on modifie seulement `server.js`, il ne retélécharge pas Express.
- `COPY server.js ./` et `COPY public ./public` : on copie le programme et la page. Ce sont précisément ces fichiers parce qu'ils sont tout ce dont l'application a besoin pour fonctionner : `server.js` contient la logique, `public/index.html` contient l'interface, `package.json` décrit les dépendances. Le reste (README, diagrammes, `node_modules` de notre PC) ne sert pas à l'exécution et est exclu par `.dockerignore`.
- `USER node` : le serveur tournera avec un utilisateur sans droits d'administrateur, par sécurité.
- `EXPOSE 8000` : simple documentation, qui dit que le serveur écoute sur le port 8000. Cette ligne ne publie rien.
- `CMD ["node", "server.js"]` : la commande qui sera lancée au démarrage du conteneur. Elle n'est pas exécutée pendant le build, seulement plus tard.

À la fin du build, une image `top10` apparaît dans Docker Desktop, onglet Images. Toujours aucun programme en cours d'exécution.

**Commande 2 : `docker run -d --name top10 -p 127.0.0.1:8081:8000 top10`.** Docker prend l'image et en crée un **conteneur**, c'est-à-dire une instance vivante de l'image. Il exécute alors la ligne `CMD`, donc `node server.js`, dans le dossier `/app`. C'est le dossier `/app` du conteneur qui s'exécute, et c'est pour cela que les fichiers y ont été copiés : Node lit `server.js` là où il se trouve. Le conteneur apparaît dans l'onglet Containers de Docker Desktop. `-d` le lance en arrière-plan.

**Le port.** Le conteneur est comme un petit ordinateur isolé : le serveur Node écoute sur le port 8000 *à l'intérieur* de cet ordinateur, et ton navigateur, qui est dehors, ne peut pas l'atteindre. L'option `-p 127.0.0.1:8081:8000` crée une porte : tout ce qui arrive sur le port 8081 de ton PC est transmis au port 8000 du conteneur. Le `127.0.0.1` limite cette porte à ton propre ordinateur. Dans le code, le serveur écoute sur `0.0.0.0`, ce qui veut dire « accepter les connexions sur toutes les interfaces réseau du conteneur » ; si on écoutait seulement sur `localhost` dans le conteneur, le trafic transmis par Docker serait refusé.

## Partie B. Ce que fait `server.js`, ligne par ligne

**`import express from 'express'` puis `const app = express()`.** On charge Express, une bibliothèque qui simplifie la création d'un serveur HTTP (dans l'ancien formulaire, on utilisait `createServer` de Node et on lisait soi-même le chemin avec `req.url`). `app` est notre application : on va lui déclarer des routes.

**`APPLE_URL(limit)`.** C'est l'adresse du flux d'Apple, dans laquelle on glisse le nombre de morceaux voulus. Elle se termine par `/json` : on choisit le format JSON (l'autre choix serait `/xml`). On préfère JSON parce que JavaScript sait le lire directement. Le XML demanderait une bibliothèque de parsing en plus.

**`parserTop(json)`.** Le JSON d'Apple est très imbriqué (`entry[0]['im:name'].label`, `['im:artist'].label`, etc.). Un *parser*, c'est une fonction qui prend des données brutes et les transforme en une structure simple. Ici, `.map()` parcourt les 10 entrées et construit pour chacune un objet `{rang, titre, artiste, album, image, lien, prix}`. `?.` et `??` évitent un plantage si un champ manque. `.at(-1)` choisit la dernière image de la liste, la plus grande pochette.

**`app.get('/api/top10', async (req, res) => {...})`.** On déclare une route. Cela veut dire : « quand le navigateur envoie une requête de type GET vers `/api/top10`, exécute cette fonction ». Cette fonction est un *callback* : on la donne à Express, et c'est lui qui l'appelle à chaque requête reçue, avec `req` (la requête) et `res` (la réponse à construire). Elle est `async` parce qu'elle contient des attentes réseau.

À l'intérieur :
- `limit` lit `?limit=` dans l'adresse, avec 10 par défaut, borné entre 1 et 50. C'est ce qui protège contre une valeur absurde.
- `await fetch(APPLE_URL(limit))` : le serveur envoie sa propre requête vers Apple. C'est ici que le conteneur sort vers Internet. `fetch` retourne une promesse, car Apple met du temps à répondre. **Sans `await`**, la ligne suivante s'exécuterait tout de suite avec une promesse encore vide au lieu de la réponse, et `reponse.ok` ou `.json()` échoueraient.
- `AbortSignal.timeout(10000)` : si Apple ne répond pas en 10 secondes, on abandonne au lieu d'attendre indéfiniment.
- `if (!reponse.ok) throw ...` : `fetch` ne signale pas une erreur 404 ou 500 comme un échec, il faut donc tester soi-même le statut.
- `await reponse.json()` : lire le corps de la réponse et le transformer en objet JavaScript prend du temps lui aussi (le corps arrive en morceaux), donc c'est une deuxième promesse et un deuxième `await`.
- `res.set('Cache-Control', 'no-store')` : on dit au navigateur de ne pas garder la réponse en mémoire, pour que chaque clic donne des données fraîches.
- `res.json({...})` : on envoie la réponse au navigateur, en JSON, avec le statut 200 par défaut et le bon type de contenu.
- `try / catch` : si Apple est injoignable, si le délai est dépassé ou si le JSON est invalide, on ne veut pas que le serveur plante. Le `catch` renvoie un statut 502 (« passerelle défaillante » : notre serveur est un intermédiaire et c'est l'autre côté qui a échoué) avec un message.

**`app.use(express.static(...))`.** Express sert les fichiers du dossier `public` tels quels. Quand le navigateur demande `/`, Express renvoie `public/index.html`. Pourquoi donner un chemin alors que `index.html` a déjà été copié dans le conteneur par le Dockerfile ? Parce que le Dockerfile ne fait que *poser* le fichier dans l'image. Le programme Node, lui, ne sait pas que ce fichier existe tant qu'on ne lui dit pas où le chercher. Le chemin est construit à partir de l'emplacement de `server.js` (`import.meta.url`), donc il est juste dans le conteneur (`/app/public`) comme sur ton PC.

**`app.listen(8000, '0.0.0.0')`.** Le serveur HTTP commence à écouter. À partir de cette ligne, le processus ne se termine plus, il attend des requêtes. C'est ce qui garde le conteneur en vie.

## Partie C. Le navigateur, le conteneur et Apple : ce qui se passe quand on ouvre la page

1. Tu tapes `http://localhost:8081`. Le navigateur envoie une requête GET `/` au port 8081 de ton PC.
2. Docker transmet cette requête au port 8000 du conteneur. Le serveur Express reçoit la requête, voit qu'aucune route `app.get` ne correspond à `/`, passe au serveur de fichiers statiques et renvoie `index.html` avec le statut 200 et le type `text/html`.
3. Le navigateur affiche la page. Elle contient un petit script. Dès son chargement, il appelle `charger()`.
4. `charger()` fait `await fetch('/api/top10')` : le navigateur envoie une deuxième requête GET au même serveur, cette fois vers la route de l'API.
5. Le serveur exécute le callback de `app.get('/api/top10')`. Il envoie à son tour une requête à Apple. À ce moment il y a donc deux conversations : navigateur avec conteneur, et conteneur avec Apple. Le navigateur ne parle jamais directement à Apple. C'est volontaire : le serveur sert d'intermédiaire, ce qui évite les problèmes de sécurité entre domaines (CORS) et permet de simplifier les données avant de les envoyer.
6. Apple répond avec le JSON brut. Le serveur le lit (`await reponse.json()`), le simplifie avec `parserTop()` et répond au navigateur avec `res.json()`.
7. Le script du navigateur lit la réponse (`await reponse.json()`), construit une ligne `<li>` par morceau avec `createElement` et les affiche avec `replaceChildren`. La fonction `esc()` neutralise les caractères spéciaux du texte, pour qu'un titre contenant `<` ne casse pas la page.
8. Un clic sur « Actualiser » refait les étapes 4 à 7. Le conteneur rappelle Apple à chaque fois, donc les données ne sont jamais statiques.

Si Apple est en panne, l'étape 5 échoue, le serveur renvoie un 502 avec `{ erreur: ... }`, et le script du navigateur affiche ce message en rouge.

## Partie D. Réponses aux questions « Network »

**1. Le rôle de `app.get()`.** Il déclare une route : il associe une méthode HTTP (GET) et un chemin (`/api/top10`) à une fonction qui construit la réponse. Dans l'ancien formulaire, on faisait la même chose à la main avec `if (req.method === 'GET' && req.url === '/')`. Express le fait proprement : il compare, appelle la bonne fonction, et renvoie une erreur 404 si aucune route ne correspond. Il existe `app.post()`, `app.put()`, etc. pour les autres méthodes.

**2. `async` et `await`.** Une opération réseau prend du temps (des dizaines à des milliers de millisecondes). JavaScript ne s'arrête pas pour attendre : il lance l'opération et continue. Une fonction `async` retourne toujours une promesse, c'est-à-dire un objet qui dit « le résultat arrivera plus tard ». `await` met la fonction en pause jusqu'à ce que la promesse soit tenue, et donne le résultat. Pendant la pause, le serveur n'est pas bloqué : il peut traiter d'autres requêtes. Sans `await`, on récupère la promesse elle-même et non le résultat, et les lignes suivantes travaillent sur des données qui n'existent pas encore. Le `try/catch` joue, avec `await`, le rôle que `.catch()` jouait avec les promesses seules : si la promesse échoue, on arrive dans le `catch`.

**3. `reponse.json()` et `res.json()`.** Les deux noms se ressemblent mais ne sont pas du tout au même endroit.
- `reponse.json()` appartient à l'objet `Response` que `fetch` rend. Cet objet a deux façons principales de lire son contenu : `.json()` convertit le texte reçu en objet JavaScript, `.text()` rend le texte tel quel. On prend `.text()` quand la réponse n'est pas du JSON (du HTML, du texte brut). Pour une image, comme un JPG, ni l'un ni l'autre ne convient : il faut `.blob()`, qui rend les octets. Ces méthodes retournent des promesses, donc on met `await`.
- `res.json(objet)` appartient à Express, côté serveur. Il transforme un objet en texte JSON, écrit l'en-tête `Content-Type: application/json` et envoie. Ce n'est pas une promesse, donc pas de `await`.

**`fetch` est une promesse.** `fetch(url)` rend tout de suite une promesse. Elle est tenue dès que l'en-tête de la réponse (statut 200, type de contenu) est arrivé, et son résultat est l'objet `Response`. Le corps n'est pas forcément arrivé : c'est pourquoi `.json()` est une deuxième promesse, d'où deux `await` de suite. La promesse de `fetch` n'est rejetée que si le réseau échoue ; un 404 ou un 500 est un succès pour `fetch`, d'où le test de `reponse.ok`.

## Partie E. Apple RSS : JSON ou XML

Apple propose le même flux en deux formats. Le XML est une suite de balises (`<entry><im:name>...`). Pour l'exploiter en JavaScript, il faut une bibliothèque de parsing XML. Le JSON est déjà de la syntaxe JavaScript, et un seul appel (`.json()`) suffit. Notre provider 1 est donc JSON. Le « parser » de l'exercice a deux niveaux : `.json()` parse le texte en objet, puis `parserTop()` parse la structure d'Apple en une structure simple, la nôtre.

## Partie F. Les mêmes questions sur l'ancien formulaire (pour comprendre la différence)

Tes questions de l'exemple concernaient le formulaire. Voici les réponses courtes.
- **Pourquoi `await` pour lire le fichier ?** Lire un fichier sur le disque est asynchrone. Sans `await`, `page` serait une promesse et non du texte, et le navigateur recevrait `[object Promise]`.
- **Pourquoi la fonction `traiterRequete` retourne une promesse ?** Parce qu'elle est déclarée `async` et contient des `await` : toute fonction `async` retourne une promesse, même si elle ne retourne rien explicitement.
- **`res.writeHead(200, ...)` et `res.end(page)`.** `writeHead` fixe le statut (200 = succès) et les en-têtes (type `text/html`). `res.end(page)` envoie le corps (la page elle-même, donc le HTML est « à l'intérieur ») et clôt la réponse : sans `end`, le navigateur attendrait indéfiniment.
- **Pourquoi `try/catch` ?** Lire le corps peut échouer (connexion coupée). Sans lui, une erreur ferait planter le serveur.
- **Morceau, corps, champs.** Le *morceau* (chunk) est un petit bout de texte reçu par la requête, car un corps arrive en plusieurs paquets. Le *corps* est la concaténation de tous les morceaux, un seul texte, par exemple `nom=Yasmine&album=Discovery`. Les *champs* sont ce que `URLSearchParams` fabrique à partir de ce texte : un objet où on retrouve chaque valeur par son nom avec `champs.get('nom')`.
- **Le 413.** Statut HTTP « contenu trop volumineux ». Avec deux champs courts, on n'atteint jamais 8192 octets ; la limite protège contre quelqu'un qui enverrait un énorme corps pour saturer la mémoire du serveur.
- **400, 200, 500, 404.** 400 : données invalides (champ vide ou trop long). 200 : succès avec le message de remerciement. 500 : erreur interne dans le `catch`. 404 : aucune route ne correspond (« page introuvable »).
- **`.trim()`** retire les espaces au début et à la fin avant de valider.
