# 1. Image de base : Node.js et Linux Alpine.
FROM node:22-alpine

# 2. Dossier de travail dans le conteneur.
WORKDIR /app

# 3. Copier uniquement les fichiers nécessaires à l'application.
COPY package.json server.js index.html ./

# 4. Exécuter l'application avec un utilisateur sans privilèges root.
USER node

# 5. Documenter le port écouté par le serveur (ne le publie pas).
EXPOSE 8000

# 6. Commande exécutée au démarrage du conteneur.
CMD ["node", "server.js"]
