# Conception : diagramme de classes et diagramme de séquence

Les diagrammes de [README.md](README.md) décrivent l'application au niveau **analyse** (quelles données, quels échanges). Ici on descend au niveau **conception** : les éléments réels du code ([server.js](server.js) et [public/index.html](public/index.html)), leurs attributs et méthodes typés, leur rôle (stéréotypes *boundary / control / entity*) et tous les cas d'erreur prévus par le code.

## 1. Diagramme de classes de conception

JavaScript n'a pas de classes ici : `server.js` et `index.html` sont des modules qui contiennent des fonctions. En conception, on regroupe chaque responsabilité dans une « classe » (un module logique). Le tableau qui suit le diagramme indique où chacune se trouve dans le code.

```mermaid
classDiagram
    direction TB

    %% ---------- Couche présentation (navigateur) ----------
    class PageTop10 {
      <<boundary>>
      -liste : HTMLOListElement
      -meta : HTMLDivElement
      -btn : HTMLButtonElement
      +charger() Promise~void~
      -esc(s : any) string
    }

    %% ---------- Couche serveur (conteneur Docker) ----------
    class ServeurExpress {
      <<control>>
      -app : Express
      -PORT : number = 8000
      +listen(port, "0.0.0.0") void
      +static("public") Middleware
    }

    class ControleurTop10 {
      <<control>>
      +getTop10(req : Request, res : Response) Promise~void~
      -calculerLimit(query.limit : string) int
    }

    class ProviderApple {
      <<control>>
      -TIMEOUT_MS : number = 10000
      +APPLE_URL(limit : int) string
      +recupererFlux(limit : int) Promise~FluxApple~
    }

    class ParserTop {
      <<control>>
      +parserTop(json : FluxApple) Morceau[]
    }

    %% ---------- Données (entités) ----------
    class FluxApple {
      <<entity>>
      +feed.entry : EntreeApple[]
    }

    class EntreeApple {
      <<entity>>
      +im:name.label : string
      +im:artist.label : string
      +im:collection.im:name.label : string
      +im:image : Image[]
      +im:price.label : string
      +link.attributes.href : string
    }

    class Morceau {
      <<entity>>
      +rang : int
      +titre : string
      +artiste : string
      +album : string
      +image : string
      +prix : string
      +lien : string
    }

    class ReponseTop10 {
      <<entity>>
      +recupereLe : string ISO-8601
      +morceaux : Morceau[]
    }

    class ReponseErreur {
      <<entity>>
      +erreur : string
    }

    %% ---------- Système externe ----------
    class AppleITunesRSS {
      <<external>>
      +GET /us/rss/topsongs/limit=n/json
    }

    %% ---------- Relations ----------
    PageTop10 ..> ServeurExpress : HTTP GET / et /api/top10
    PageTop10 ..> ReponseTop10 : consomme
    PageTop10 ..> ReponseErreur : affiche en rouge
    ServeurExpress "1" *-- "1" ControleurTop10 : route /api/top10
    ControleurTop10 --> ProviderApple : utilise
    ControleurTop10 --> ParserTop : utilise
    ControleurTop10 ..> ReponseTop10 : crée (200)
    ControleurTop10 ..> ReponseErreur : crée (502 / 504)
    ProviderApple ..> AppleITunesRSS : fetch HTTP
    ProviderApple ..> FluxApple : retourne
    ParserTop ..> FluxApple : lit
    ParserTop ..> Morceau : crée
    FluxApple "1" *-- "1..50" EntreeApple
    ReponseTop10 "1" o-- "1..50" Morceau
    EntreeApple ..> Morceau : transformée en
```

### Correspondance avec le code

| Classe de conception | Où dans le code | Rôle |
|---|---|---|
| `PageTop10` | `public/index.html` (balise `<script>`) | Interface : bouton, liste, appel `fetch('/api/top10')`, échappement HTML avec `esc()` |
| `ServeurExpress` | `server.js` : `const app = express()`, `app.use(express.static(...))`, `app.listen(PORT, '0.0.0.0')` | Démarre le serveur, sert les fichiers statiques |
| `ControleurTop10` | `server.js` : `app.get('/api/top10', async (req, res) => {...})` | Calcule `limit` (borné entre 1 et 50, 10 par défaut), orchestre l'appel et gère les erreurs |
| `ProviderApple` | `server.js` : `APPLE_URL(limit)` + `fetch(..., { signal: AbortSignal.timeout(10000) })` | Récupère le flux JSON chez Apple |
| `ParserTop` | `server.js` : `function parserTop(json)` | Transforme le JSON imbriqué d'Apple en tableau de `Morceau` |
| `ReponseTop10` / `ReponseErreur` | objets passés à `res.json(...)` | Contrat de l'API vu par le navigateur |

Stéréotypes : **boundary** = ce qui touche l'utilisateur, **control** = la logique, **entity** = les données échangées, **external** = système qu'on ne contrôle pas.

## 2. Diagramme de séquence de conception : « afficher le Top 10 »

Ce diagramme suit les appels réels, dans l'ordre, avec les fragments `alt` pour chaque branche d'erreur du code (`try/catch` côté serveur et côté navigateur).

```mermaid
sequenceDiagram
    autonumber
    actor U as Utilisateur
    participant P as PageTop10<br/>(index.html)
    participant S as ServeurExpress<br/>(app)
    participant C as ControleurTop10<br/>(app.get handler)
    participant PA as ProviderApple<br/>(fetch)
    participant PT as ParserTop<br/>(parserTop)
    participant A as Apple iTunes RSS

    U->>P: ouvre la page ou clic « Actualiser »
    activate P
    P->>P: meta = "Chargement…", btn.disabled = true

    P->>S: fetch("/api/top10")
    activate S
    S->>C: getTop10(req, res)
    activate C
    C->>C: limit = min(max(parseInt(req.query.limit) ou 10, 1), 50)

    C->>PA: fetch(APPLE_URL(limit), timeout 10 s)
    activate PA
    PA->>A: GET /us/rss/topsongs/limit=10/json
    activate A

    alt Apple ne répond pas en 10 s
        A--xPA: (aucune réponse)
        PA-->>C: rejet TimeoutError
        C-->>S: res.status(504).json(ReponseErreur)
    else Apple répond avec un code d'erreur (reponse.ok faux)
        A-->>PA: HTTP 4xx / 5xx
        deactivate A
        PA-->>C: Response (ok = false)
        C->>C: throw Error("Apple a répondu ...")
        C-->>S: res.status(502).json(ReponseErreur)
    else Apple répond 200
        A-->>PA: HTTP 200 + JSON brut
        PA-->>C: Response
        deactivate PA
        C->>C: json = await reponse.json()
        C->>PT: parserTop(json)
        activate PT
        alt feed.entry absent ou vide
            PT-->>C: throw Error("Format de réponse Apple inattendu")
            C-->>S: res.status(502).json(ReponseErreur)
        else feed.entry valide
            loop pour chaque EntreeApple (i = 0 .. limit-1)
                PT->>PT: créer Morceau(rang = i+1, titre, artiste, album, image, prix, lien)
            end
            PT-->>C: Morceau[]
            deactivate PT
            C->>C: res.set("Cache-Control", "no-store")
            C-->>S: res.json(ReponseTop10 { recupereLe, morceaux })
        end
    end
    deactivate C
    S-->>P: réponse HTTP (JSON)
    deactivate S

    alt serveur injoignable (fetch rejeté)
        P->>P: Error("Serveur injoignable")
    else corps non JSON
        P->>P: Error("Réponse invalide du serveur")
    else reponse.ok faux (502 / 504)
        P->>P: Error(data.erreur)
    else succès
        loop pour chaque Morceau
            P->>P: créer li (rang, pochette, titre en lien, artiste — album) avec esc()
        end
        P->>P: liste.replaceChildren(...), meta = "Récupéré chez Apple le ..."
    end

    opt une erreur a été levée (catch)
        P->>P: vider la liste, afficher le message en rouge
    end
    P->>P: finally : btn.disabled = false
    P-->>U: liste du Top 10 ou message d'erreur
    deactivate P
```

### Lecture du diagramme

1. **Étapes 1 à 3** : `charger()` prépare l'interface puis lance `fetch('/api/top10')`. Rien n'est écrit en dur : chaque appel repasse par le serveur.
2. **Étapes 4 à 7** : Express route la requête vers le contrôleur, qui borne `limit` et interroge Apple avec un délai maximal de 10 s.
3. **Fragment `alt` serveur** : trois issues possibles. Timeout → **504**, code HTTP d'erreur ou format inattendu → **502**, sinon `parserTop()` construit les `Morceau` et le serveur renvoie **200** avec `Cache-Control: no-store`.
4. **Fragment `alt` navigateur** : `charger()` distingue serveur injoignable, réponse non JSON, erreur renvoyée par l'API et succès. En cas de succès, chaque `Morceau` devient un `<li>` dont les textes passent par `esc()` (protection contre l'injection HTML).
5. **`finally`** : le bouton est toujours réactivé, quelle que soit l'issue.
