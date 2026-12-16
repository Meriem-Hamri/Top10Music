# Exercice 1 : Top 10 Apple Music (dynamique)

Chaque ouverture / clic sur « Actualiser » rappelle Apple : les 10 morceaux ne sont jamais écrits en dur.

## Lancer

```powershell
npm install
npm start            # http://localhost:8000      (API : /api/top10)

# ou avec Docker
docker build -t top10 .
docker run -d --name top10 -p 127.0.0.1:8081:8000 top10   # http://localhost:8081
```

## XML ou JSON ? Parser ?

Provider 1 = **JSON** (`.../topsongs/limit=10/json`). Le flux XML (`/xml`) donne les mêmes données mais demande un parser XML externe. Avec JSON, `await reponse.json()` est le parser : il convertit le texte en objet JavaScript. Ensuite `parserTop()` ([server.js](server.js)) réduit la structure imbriquée d'Apple (`e['im:name'].label`…) en objets plats `{rang, titre, artiste, album, image, lien}`.

## Réponses aux questions « Network »

**1. Rôle de `app.get()`** : déclare une *route* Express. `app.get('/api/top10', handler)` signifie : « quand le serveur reçoit une requête HTTP GET sur `/api/top10`, exécuter `handler(req, res)` ». `req` = la requête (paramètres `req.query.limit`…), `res` = la réponse à construire. Sans route correspondante, Express renvoie 404.

**2. `async` / `await`** : `fetch` et `.json()` sont asynchrones (réseau). `async` marque une fonction qui retourne toujours une Promise ; `await` suspend *cette fonction* jusqu'à ce que la Promise soit résolue, sans bloquer le serveur (il traite d'autres requêtes pendant l'attente). Les erreurs (Apple injoignable) sont attrapées avec `try/catch` au lieu de `.catch()`.

**3. `reponse.json()` vs `res.json()`** (deux choses différentes)
- `reponse.json()` : côté *client* de `fetch`. L'objet `Response` a deux méthodes de lecture du corps : `.json()` (parse le texte en objet) et `.text()` (texte brut, pour les réponses qui ne sont pas du JSON). Pour une image on utilise `.blob()`. Les deux retournent une **Promise** : il faut `await`.
- `res.json(obj)` : côté *serveur* Express. Sérialise `obj` en JSON, met `Content-Type: application/json` et envoie la réponse. Synchrone, pas de `await`.

**`fetch` est une promesse** : `fetch(url)` retourne une `Promise<Response>` résolue dès que les en-têtes arrivent ; le corps se lit ensuite avec une 2ᵉ promesse (`.json()`). Elle n'est rejetée que pour une erreur réseau ; un 404/500 n'est *pas* un rejet, d'où le test `reponse.ok`.

## Architecture (un seul conteneur)

```mermaid
flowchart LR
    B["Navigateur<br/>index.html + JS"] -- "1. GET /  (page)" --> C
    B -- "2. fetch GET /api/top10" --> C
    subgraph D["Docker : conteneur top10 (port 8000)"]
      C["Express server.js<br/>app.get + parserTop()"]
    end
    C -- "3. fetch HTTP (JSON)" --> A[("Apple iTunes RSS<br/>topsongs/limit=10/json")]
    A -- "4. JSON brut" --> C
    C -- "5. JSON simplifié" --> B
```

Port : `-p 127.0.0.1:8081:8000` relie le port 8081 de l'hôte au port 8000 du conteneur ; le serveur écoute sur `0.0.0.0` pour accepter le trafic venant de Docker.

> Les diagrammes ci-dessous sont au niveau analyse. Les versions **de conception** (classes typées avec stéréotypes, séquence détaillée avec tous les cas d'erreur) sont dans [CONCEPTION.md](CONCEPTION.md).

## Diagramme de séquence : cycle d'une requête

```mermaid
sequenceDiagram
    actor U as Utilisateur
    participant B as Navigateur
    participant S as Express (conteneur)
    participant A as Apple RSS
    U->>B: ouvre http://localhost:8081
    B->>S: GET /
    S-->>B: index.html
    B->>S: fetch('/api/top10')
    S->>A: fetch(topsongs/limit=10/json)
    A-->>S: 200 + JSON
    S->>S: await response.json() puis parserTop()
    S-->>B: res.json({ recupereLe, morceaux })
    B->>B: await reponse.json() puis affichage de la liste
    U->>B: clic « Actualiser »
    B->>S: nouveau fetch (Apple est rappelé)
```

## Diagramme de classes (modèle de données)

```mermaid
classDiagram
    class EntreeApple {
      +im:name label
      +im:artist label
      +im:collection
      +im:image[] label
      +im:price label
      +link attributes.href
    }
    class Morceau {
      +int rang
      +string titre
      +string artiste
      +string album
      +string image
      +string prix
      +string lien
    }
    class ReponseTop10 {
      +string recupereLe
      +Morceau[] morceaux
    }
    class Serveur {
      +app.get(/api/top10)
      +parserTop(json) Morceau[]
    }
    class Interface {
      +charger()
      +esc(texte)
    }
    Serveur ..> EntreeApple : lit (JSON Apple)
    Serveur --> ReponseTop10 : produit
    ReponseTop10 "1" o-- "10" Morceau
    Interface ..> ReponseTop10 : consomme
```

## Cycle de vie de l'application

```mermaid
flowchart TD
    I["docker build : image node:22-alpine + npm install"] --> R["docker run : création du conteneur"]
    R --> L["node server.js : écoute sur 0.0.0.0:8000"]
    L --> W{{"attente de requêtes"}}
    W -- "GET /" --> P["envoie index.html"] --> W
    W -- "GET /api/top10" --> F["fetch Apple, parse, res.json"] --> W
    F -- "Apple injoignable" --> E["502 + message d'erreur"] --> W
    W -- "docker stop" --> X["arrêt du conteneur"]
    X -- "docker start" --> L
    X -- "docker rm" --> Z["supprimé"]
```

## Interface

Liste de 10 lignes : rang, pochette, titre (lien Apple Music), artiste — album ; bouton **Actualiser** et date de récupération. Message rouge si Apple est injoignable.

## Raffinement / pistes

- Paramètre `?limit=` (1 à 50) déjà pris en charge par l'API.
- Évolution possible : un 2ᵉ provider (flux XML) derrière la même route, ou un cache de quelques minutes pour ne pas solliciter Apple à chaque clic.
