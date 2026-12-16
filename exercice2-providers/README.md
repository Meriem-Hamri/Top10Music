# Exercice 2 : Top 10 multi-fournisseurs (Apple + Spotify)

Même principe que l'exercice 1, mais avec deux sources au choix et une architecture en couches : `MusicController` → `IMusicService` → `IMusicProvider` (Apple, Spotify). La conception et les diagrammes sont dans [CONCEPTION.md](CONCEPTION.md).

## Lancer

```powershell
npm install
npm start            # http://localhost:8000
```

```powershell
docker build -t top10-providers .
docker run -d --name top10-providers -p 127.0.0.1:8082:8000 top10-providers   # http://localhost:8082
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
