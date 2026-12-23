# Exercice 2 : Top 10 multi-fournisseurs (Apple + Spotify)

L'exercice 1 récupérait le Top 10 chez Apple, avec toute la logique dans une seule route. L'exercice 2 ajoute un second fournisseur, **Spotify**, et **sépare les responsabilités** : chaque élément fait une seule chose, et les éléments communiquent à travers des **interfaces**.

## 1. Séparation des responsabilités

| Couche | Élément | Responsabilité |
|---|---|---|
| Démarrage | `server.js` | Se connecte à Redis, crée les objets (providers → cache → service → contrôleur), déclare les routes Express et démarre le serveur sur le port 8000 |
| Web | `MusicController` | Reçoit `GET /api/top10?provider=&limit=`, appelle le service, renvoie le JSON ou l'erreur avec le bon code HTTP (400, 502, 504) |
| Métier | `MusicService` | Borne `limit` (1 à 50), choisit le fournisseur demandé, date la réponse |
| Contrat | `IMusicProvider` | Le contrat commun à tous les fournisseurs : `getTop(limit)` renvoie des `Morceau` |
| Cache | `CacheProvider` | Implémente `IMusicProvider` et enveloppe un autre provider : répond depuis Redis si le classement y est, sinon appelle le fournisseur et stocke le résultat (patron **Décorateur**) |
| Fournisseur | `AppleProvider` | Appelle le flux RSS d'Apple et convertit son JSON en `Morceau` |
| Fournisseur | `SpotifyProvider` | Lit la page du lecteur Spotify, en extrait la liste des titres, récupère les pochettes (oEmbed) et convertit en `Morceau` |
| Modèle | `Morceau`, `ReponseTop10` | Les données renvoyées, identiques quelle que soit la source |
| Erreurs | `ErreurProvider`, `ProviderInconnuError` | Signaler une panne du fournisseur ou un nom de fournisseur inconnu |

Ajouter un fournisseur (Deezer, Last.fm…) revient à écrire une nouvelle classe qui implémente `IMusicProvider` et à l'ajouter à la liste du service. Le contrôleur, le service et la page ne changent pas (principe **ouvert/fermé**, patron **Stratégie**). Le service ne dépend que de l'interface, jamais d'Apple ou de Spotify directement.

## 2. Diagramme de composants

![Diagramme de composants](diagramme-composants.svg)

**Notation UML**

- Le **rond** est une interface **fournie** : le composant qui le porte *implémente* le service.
- Le **demi-cercle** est une interface **requise** : le composant qui le porte *utilise* le service.
- Quand le demi-cercle « attrape » le rond, les deux composants sont branchés **uniquement à travers l'interface**.

| Interface | Méthode | Requise par (demi-cercle) | Fournie par (rond) |
|---|---|---|---|
| `IMusicApi` | `GET /api/top10?provider&limit` | PageTop10 (navigateur) | Music REST API |
| `IMusicService` | `getTop10(provider, limit)` | Music REST API | Music Business Service |
| `IMusicProvider` | `getTop(limit)` | Music Business Service | Cache Provider |
| `IMusicProvider` | `getTop(limit)` | Cache Provider | Apple Provider **et** Spotify Provider |

Le **Cache Provider** fournit et requiert la même interface : on peut l'ajouter ou le retirer sans toucher au service ni aux fournisseurs. **Redis** tourne dans son propre conteneur (`docker-compose.yml`).

Le navigateur ne voit que `IMusicApi` : il ignore l'existence d'Apple et de Spotify.

## 3. Diagramme de classes

Le diagramme de classes ne montre que le code **côté serveur** (Node.js). La page `public/index.html` tourne dans le navigateur et ne communique avec le serveur que par HTTP : elle apparaît dans le diagramme de composants, pas ici.

![Diagramme de classes](diagramme-classes.svg)

**Lecture du diagramme**

- Chaque classe indique sous son nom **le fichier qui l'implémente** (`src/controllers/MusicController.js`, etc.).
- `server.js` (module) est le **point d'assemblage** : il crée les providers, les donne au `MusicService`, donne le service au `MusicController`, puis branche le contrôleur sur la route `GET /api/top10` (voir la note). C'est l'**injection de dépendances** : aucune classe ne crée elle-même ce dont elle a besoin. Le losange plein vers `MusicController` est une **composition** : le contrôleur est créé et gardé par le serveur.

- `<|..` (pointillé, tête creuse) : **réalisation**. `AppleProvider`, `SpotifyProvider` et `CacheProvider` implémentent `IMusicProvider`. `CacheProvider` contient aussi le provider qu'il enveloppe (**Décorateur**).
- `-->` : **association**. Le contrôleur garde une référence vers `MusicService` et lui délègue tout le travail. Il n'y a qu'une seule implémentation du service, donc pas d'interface entre les deux dans le diagramme de classes : l'interface `IMusicService` reste dans le diagramme de composants, où elle décrit le contrat entre les deux composants.
- `o--` : **agrégation**. Le service garde la liste des fournisseurs (`"apple"`, `"spotify"`) et choisit celui demandé avec `choisirProvider()`. La réponse regroupe de 1 à 50 `Morceau`.
- `..>` : **dépendance** (crée, lance).
- `+` public, `-` privé : seules `getTop10` et `getTop` sont visibles de l'extérieur ; le reste (conversion, extraction, pochettes) est interne à chaque classe.
- Les deux providers renvoient le **même type `Morceau`** : c'est ce qui rend la page indépendante de la source.
- `ErreurProvider` est traduite par le contrôleur en **502** (fournisseur en erreur) ou **504** (trop lent) ; `ProviderInconnuError` en **400** (`?provider=` inconnu).
- **Pas de classe abstraite** : `AppleProvider` et `SpotifyProvider` n'ont pas de code commun à partager, l'interface suffit. Le cache, commun aux deux, est écrit une seule fois dans `CacheProvider`.

## 4. Diagramme de séquence (boîte blanche)

Scénario : l'utilisateur choisit **Apple** et clique sur « Actualiser ». En boîte blanche, on ouvre le serveur et on montre **chaque objet du code, chaque méthode appelée avec ses paramètres, et chaque retour**, y compris les méthodes privées (`choisirProvider`, `convertir`…).

Les participants, de gauche à droite : **Navigateur** (la page), **Server** (Express, `server.js`), **MusicController**, **MusicService**, **CacheProvider**, **Redis**, **AppleProvider**, et **Apple** (le service extérieur qui fournit le classement).

![Diagramme de séquence boîte blanche](diagramme-sequence.svg)

**Notation**

- Flèche pleine à tête pleine : **appel de méthode** (synchrone : l'appelant attend le résultat, ici grâce à `await`).
- Flèche pointillée : **retour** (valeur renvoyée ou réponse HTTP).
- Flèche pointillée rouge : **exception** (`throw`).
- Flèche qui revient sur la même ligne : **appel à soi-même** (une méthode de la même classe).
- Rectangle étroit sur une ligne de vie : **activation**, c'est-à-dire la période où l'objet travaille.
- Fragments : `loop` = boucle ; `break` = si la condition est vraie, on exécute ce bloc **et on sort** du scénario ; `alt` = bloc exécuté seulement si la condition est vraie.

**Lecture, étape par étape**

1. **Navigateur.** Le clic lance `charger()`, qui envoie la requête **HTTP GET `/api/top10?provider=apple`** au Server.
2. **Server → MusicController.** La route déclarée dans `server.js` appelle `controller.getTop10(req, res)`.
3. **Contrôleur → service.** Le contrôleur passe seulement les données utiles : `service.getTop10("apple", limit)`. Il ne fait aucun traitement métier.
4. **Service.** `#choisirProvider("apple")` cherche le fournisseur dans sa table.
   - `break` : si le nom est inconnu, le service lance `ProviderInconnuError` ; le contrôleur l'attrape et `#envoyerErreur` répond **HTTP 400**. Le scénario s'arrête là.
   - Sinon, `#bornerLimit(limit)` ramène la limite entre 1 et 50 (ici 10).
5. **Cache.** Le service appelle `getTop(10)` **à travers l'interface `IMusicProvider`** : c'est `CacheProvider` qui répond. Il demande `GET top10:apple:10` à **Redis**. Si la clé existe (*cache HIT*), il renvoie directement les morceaux stockés : Apple n'est pas appelé.
6. **Fournisseur** (`alt`, *cache MISS*). `AppleProvider` envoie `fetch(URL)` à **Apple**, qui répond **HTTP 200 + JSON** ; puis `await reponse.json()` et `convertir(json)`, qui crée un `Morceau` par entrée du flux. `CacheProvider` stocke le résultat avec sa date (`SET … EX 300`).
7. **`break` : panne du fournisseur.** Délai de 10 s dépassé, réponse HTTP non 2xx ou format inattendu : `AppleProvider` lance `ErreurProvider`, rien n'est mis en cache, l'erreur remonte au contrôleur à travers les `await`, et `#envoyerErreur` répond **HTTP 502 ou 504**.
8. **Réponse.** `getTop` renvoie `Morceau[]` avec `recupereLe`. Le service crée la `ReponseTop10` et la renvoie. Le contrôleur ajoute `Cache-Control: no-store` (pas de cache dans le navigateur) et fait `res.json(reponse)` : le Server envoie **HTTP 200 + JSON** au Navigateur.
9. **Affichage.** La page lit le corps avec `await reponse.json()`, puis appelle `afficher(data)`.

Une panne de **Redis** n'est pas une erreur pour l'utilisateur : `CacheProvider` fait alors comme pour un *cache MISS*.

Avec `provider=spotify`, le scénario est identique : seule la ligne de vie `AppleProvider` serait remplacée par `SpotifyProvider`. Le `CacheProvider` appelle `getTop(10)` de la même façon, c'est le polymorphisme apporté par l'interface.

**Ce que le diagramme montre sur la conception**

- Chaque objet ne parle qu'à son **voisin direct** : le Navigateur ne parle qu'au Server, le contrôleur qu'au service, le service qu'au provider. Seul `CacheProvider` parle à Redis, et seul `AppleProvider` parle à Apple.
- Les erreurs sont **lancées** là où elles se produisent (service, provider) et **traduites en code HTTP à un seul endroit** : `MusicController.#envoyerErreur`.

## 5. Correspondance avec l'exercice 1

| Exercice 1 (`server.js`) | Exercice 2 |
|---|---|
| `app.get('/api/top10', ...)`, `res.status().json()` | `MusicController.getTop10()`, `envoyerErreur()` |
| calcul de `limit` | `MusicService.bornerLimit()` |
| `APPLE_URL`, `fetch` Apple | `AppleProvider.getTop()` |
| `parserTop()` | `AppleProvider.convertir()` |
| `{ recupereLe, morceaux }` | `ReponseTop10` (+ `provider`) |
| — (nouveau) | `SpotifyProvider` |

## 6. Arborescence du code

```
exercice2-providers/
├── server.js                          ← assemblage + démarrage Express
├── public/index.html                  ← PageTop10
├── src/
│   ├── controllers/MusicController.js
│   ├── services/MusicService.js
│   ├── providers/IMusicProvider.js     (interface + verifierProvider)
│   ├── providers/AppleProvider.js
│   ├── providers/SpotifyProvider.js
│   ├── providers/CacheProvider.js      (cache Redis)
│   ├── models/Morceau.js
│   ├── models/ReponseTop10.js
│   ├── errors/ErreurProvider.js
│   └── errors/ProviderInconnuError.js
├── package.json
├── Dockerfile
└── docker-compose.yml                 ← application + Redis
```
