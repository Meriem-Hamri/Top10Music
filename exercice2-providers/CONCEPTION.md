# Exercice 2 : Top 10 multi-fournisseurs (Apple + Spotify)

L'exercice 1 récupérait le Top 10 chez Apple, avec toute la logique dans une seule route. L'exercice 2 ajoute un second fournisseur, **Spotify**, et **sépare les responsabilités** : chaque élément fait une seule chose, et les éléments communiquent à travers des **interfaces**.

## 1. Séparation des responsabilités

| Couche | Élément | Responsabilité |
|---|---|---|
| Démarrage | `server.js` | Crée les objets (providers → service → contrôleur), déclare les routes Express et démarre le serveur sur le port 8000 |
| Présentation | `PageTop10` (`public/index.html`) | Laisse choisir Apple ou Spotify, appelle `/api/top10` et affiche la liste |
| Web | `MusicController` | Reçoit `GET /api/top10?provider=&limit=`, appelle le service, renvoie le JSON ou l'erreur avec le bon code HTTP (400, 502, 504) |
| Métier | `IMusicService` / `MusicService` | Borne `limit` (1 à 50), choisit le fournisseur demandé, date la réponse |
| Contrat | `IMusicProvider` | Le contrat commun à tous les fournisseurs : `getTop(limit)` renvoie des `Morceau` |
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
| `IMusicProvider` | `getTop(limit)` | Music Business Service | Apple Provider **et** Spotify Provider |

Le navigateur ne voit que `IMusicApi` : il ignore l'existence d'Apple et de Spotify.

## 3. Diagramme de classes

![Diagramme de classes](diagramme-classes.svg)

**Lecture du diagramme**

- Chaque classe indique sous son nom **le fichier qui l'implémente** (`src/controllers/MusicController.js`, etc.).
- `server.js` (module) est le **point d'assemblage** : il crée les providers, les donne au `MusicService`, donne le service au `MusicController`, puis branche le contrôleur sur la route `GET /api/top10` (voir la note). C'est l'**injection de dépendances** : aucune classe ne crée elle-même ce dont elle a besoin. Le losange plein vers `MusicController` est une **composition** : le contrôleur est créé et gardé par le serveur.
- `PageTop10` (dans `public/index.html`) appelle le contrôleur **par HTTP**, pas par un appel de méthode : d'où la dépendance «HTTP».

- `<|..` (pointillé, tête creuse) : **réalisation**. `MusicService` implémente `IMusicService` ; `AppleProvider` et `SpotifyProvider` implémentent `IMusicProvider`.
- `-->` : **association**. Le contrôleur utilise le service à travers son interface, sans connaître `MusicService`.
- `o--` : **agrégation**. Le service garde la liste des fournisseurs (`"apple"`, `"spotify"`) et choisit celui demandé avec `choisirProvider()`. La réponse regroupe de 1 à 50 `Morceau`.
- `..>` : **dépendance** (crée, lance).
- `+` public, `-` privé : seules `getTop10` et `getTop` sont visibles de l'extérieur ; le reste (conversion, extraction, pochettes) est interne à chaque classe.
- Les deux providers renvoient le **même type `Morceau`** : c'est ce qui rend la page indépendante de la source.
- `ErreurProvider` est traduite par le contrôleur en **502** (fournisseur en erreur) ou **504** (trop lent) ; `ProviderInconnuError` en **400** (`?provider=` inconnu).
- **Pas de classe abstraite** : les deux providers n'ont pas de code commun à partager, l'interface suffit.

## 4. Correspondance avec l'exercice 1

| Exercice 1 (`server.js`) | Exercice 2 |
|---|---|
| `app.get('/api/top10', ...)`, `res.status().json()` | `MusicController.getTop10()`, `envoyerErreur()` |
| calcul de `limit` | `MusicService.bornerLimit()` |
| `APPLE_URL`, `fetch` Apple | `AppleProvider.getTop()` |
| `parserTop()` | `AppleProvider.convertir()` |
| `{ recupereLe, morceaux }` | `ReponseTop10` (+ `provider`) |
| — (nouveau) | `SpotifyProvider` |

## 5. Arborescence du code

```
exercice2-providers/
├── server.js                          ← assemblage + démarrage Express
├── public/index.html                  ← PageTop10
├── src/
│   ├── controllers/MusicController.js
│   ├── services/IMusicService.js       (interface, JSDoc)
│   ├── services/MusicService.js
│   ├── providers/IMusicProvider.js     (interface, JSDoc)
│   ├── providers/AppleProvider.js
│   ├── providers/SpotifyProvider.js
│   ├── models/Morceau.js
│   ├── models/ReponseTop10.js
│   ├── errors/ErreurProvider.js
│   └── errors/ProviderInconnuError.js
├── package.json
└── Dockerfile
```
