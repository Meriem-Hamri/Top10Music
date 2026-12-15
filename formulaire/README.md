# Docker : formulaire en JavaScript

## 1. Comprendre le Dockerfile

Le **Dockerfile** est la recette de construction d'une **image**. Un **conteneur** est une instance en cours d'exécution de cette image.

| Instruction | Explication |
| --- | --- |
| `FROM node:22-alpine` | Fournit Node.js 22 sur Linux Alpine. Node.js exécute le JavaScript côté serveur. |
| `WORKDIR /app` | Crée et sélectionne le dossier de travail dans le conteneur. |
| `COPY package.json server.js index.html ./` | Copie la configuration, le serveur et la page HTML dans l'image. |
| `USER node` | Lance le serveur avec l'utilisateur non administrateur fourni par l'image Node.js. |
| `EXPOSE 8000` | Documente le port écouté par le serveur ; cette ligne ne publie pas le port. |
| `CMD ["node", "server.js"]` | Démarre le serveur JavaScript au lancement du conteneur. |

Aucun `RUN npm install` n'est nécessaire : seuls les modules intégrés de Node.js sont utilisés. `package.json` active les modules ES avec `"type": "module"` et fournit la commande `npm start`. `.dockerignore` limite les fichiers transmis à Docker.

## 2. Construire et déployer localement

Démarrer Docker Desktop, puis exécuter dans le dossier du projet :

```powershell
docker build -t 10music-formulaire .
docker run -d --name 10music-formulaire -p 127.0.0.1:8080:8000 10music-formulaire
```

Ouvrir [le formulaire](http://localhost:8080).

- `-t` nomme l'image ; `.` indique le contexte de construction.
- `-d` lance le conteneur en arrière-plan.
- `--name` nomme le conteneur.
- `-p 127.0.0.1:8080:8000` relie le port 8080 de cet ordinateur au port 8000 du conteneur, avec accès local uniquement.

Le serveur écoute sur `0.0.0.0` dans le conteneur pour recevoir les connexions transmises par Docker. Ce déploiement reste local.

## 3. Fonctionnement simple

- `index.html` contient le formulaire et son style, sans JavaScript.
- `server.js` lit la page et traite les requêtes avec Node.js.
- `GET /` affiche le formulaire.
- `<form method="post" action="/api/choix">` demande au navigateur d'envoyer les champs au serveur.
- Le navigateur encode les champs, par exemple `nom=Yasmine&album=Discovery`.
- Le serveur lit le corps et utilise `URLSearchParams` pour retrouver `nom` et `album`.
- La réponse est affichée sur une nouvelle page, en texte simple. Utiliser le bouton Retour du navigateur pour retrouver le formulaire.

Il n'y a plus de script navigateur, de `fetch`, de JSON, de `Map` ou de `Promise.all`. `readFile` utilise encore une Promise avec `await`. Les choix ne sont pas enregistrés.

## 4. Gérer le conteneur

```powershell
docker ps
docker logs 10music-formulaire
docker stop 10music-formulaire
docker start 10music-formulaire
```

Si le conteneur existe déjà, après une modification, reconstruire l'image puis remplacer uniquement le conteneur de cet exercice :

```powershell
docker build -t 10music-formulaire .
docker stop 10music-formulaire
docker rm 10music-formulaire
docker run -d --name 10music-formulaire -p 127.0.0.1:8080:8000 10music-formulaire
```

Sans Docker, avec Node.js installé : exécuter `npm start`, puis ouvrir http://localhost:8000.

