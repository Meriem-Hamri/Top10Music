# Exercice 2 : Top 10 multi-fournisseurs (Apple + Spotify)

Même principe que l'exercice 1, mais avec deux sources au choix et une architecture en couches : `MusicController` → `MusicService` → `IMusicProvider` (Apple, Spotify), avec un **cache Redis** devant les fournisseurs. La conception et les diagrammes sont dans [CONCEPTION.md](CONCEPTION.md).

## Lancer

Avec Docker Compose (application + Redis) :

```powershell
docker compose up -d --build     # http://localhost:8083
```

Sans Docker Compose (sans Redis, l'application fonctionne aussi, mais sans cache) :

```powershell
npm install
npm start            # http://localhost:8000
```

## Cache Redis

| Variable | Rôle | Défaut |
|---|---|---|
| `REDIS_URL` | Adresse de Redis | `redis://localhost:6379` |
| `CACHE_TTL` | Durée de vie d'un classement, en secondes | `300` |

- Clé : `top10:<provider>:<limit>`, par exemple `top10:spotify:10`.
- `recupereLe` est la date du véritable appel au fournisseur, pas celle de la réponse.
- Les erreurs (502, 504) ne sont jamais mises en cache.
- Si Redis est arrêté ou ne répond pas en 500 ms, le fournisseur est appelé directement.

Observer le cache :

```powershell
docker compose logs -f app
```

```powershell
docker compose exec redis redis-cli --scan
```

```powershell
docker compose exec redis redis-cli ttl top10:spotify:10
```

## API

`GET /api/top10?provider=apple|spotify&limit=1..50` (par défaut : `apple`, `10`)

| Cas | Code | Corps |
|---|---|---|
| Succès | 200 | `{ provider, recupereLe, morceaux: [{ rang, titre, artiste, album, image, duree, lien }] }` |
| `provider` inconnu | 400 | `{ erreur }` |
| Fournisseur en erreur ou format inattendu | 502 | `{ erreur }` |
| Fournisseur trop lent (10 s) | 504 | `{ erreur }` |

## Ajouter un fournisseur

1. Créer `src/providers/XxxProvider.js` avec un `nom` et une méthode `async getTop(limit)` qui renvoie des `Morceau`.
2. L'ajouter dans la liste passée à `new MusicService([...])` dans `server.js`.
3. Ajouter l'option dans le `<select>` de `public/index.html`.

Rien d'autre ne change.
