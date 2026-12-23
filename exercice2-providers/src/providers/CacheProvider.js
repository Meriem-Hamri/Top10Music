const DELAI_REDIS_MS = 500;

// Cache Redis autour d'un autre provider (patron Décorateur) : il respecte IMusicProvider,
// donc le service ne voit aucune différence.
// Le cache n'est qu'un bonus : si Redis est arrêté ou lent, on appelle directement le fournisseur.
export class CacheProvider {
  #provider;
  #redis;
  #ttl;

  constructor(provider, redis, ttlSecondes) {
    this.#provider = provider;
    this.#redis = redis;
    this.#ttl = ttlSecondes;
  }

  get nom() {
    return this.#provider.nom;
  }

  // Le tableau renvoyé porte en plus `recupereLe` : la date du véritable appel au fournisseur.
  async getTop(limit) {
    const cle = `top10:${this.nom}:${limit}`;

    const enCache = await this.#lire(cle);
    if (enCache) {
      console.log(`Cache HIT  ${cle}`);
      return Object.assign(enCache.morceaux, { recupereLe: enCache.recupereLe });
    }

    console.log(`Cache MISS ${cle}`);
    const morceaux = await this.#provider.getTop(limit);   // une erreur remonte ici et n'est pas mise en cache
    const recupereLe = new Date().toISOString();
    await this.#ecrire(cle, { recupereLe, morceaux });
    return Object.assign(morceaux, { recupereLe });
  }

  async #lire(cle) {
    if (!this.#redis.isReady) return null;
    try {
      return JSON.parse(await this.#avecDelai(this.#redis.get(cle)));
    } catch (err) {
      console.warn('Cache illisible :', err.message);
      return null;
    }
  }

  async #ecrire(cle, valeur) {
    if (!this.#redis.isReady) return;
    try {
      // EX : Redis supprime lui-même la clé après `ttl` secondes
      await this.#avecDelai(this.#redis.set(cle, JSON.stringify(valeur), { EX: this.#ttl }));
    } catch (err) {
      console.warn('Cache non écrit :', err.message);
    }
  }

  // Abandonne une commande Redis qui ne répond pas.
  async #avecDelai(promesse) {
    let minuteur;
    const delai = new Promise((_, rejeter) => {
      minuteur = setTimeout(() => rejeter(new Error('Redis trop lent')), DELAI_REDIS_MS);
    });
    try {
      return await Promise.race([promesse, delai]);
    } finally {
      clearTimeout(minuteur);
    }
  }
}
