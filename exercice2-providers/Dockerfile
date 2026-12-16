FROM node:22-alpine
WORKDIR /app
# Copier d'abord package.json : la couche npm install est mise en cache tant que les dépendances ne changent pas.
COPY package.json ./
RUN npm install --omit=dev
COPY server.js ./
COPY src ./src
COPY public ./public
USER node
EXPOSE 8000
CMD ["node", "server.js"]
