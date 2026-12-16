// Interface IMusicService : ce que le contrôleur attend de la couche métier.
// Le contrôleur ne connaît que ce contrat, pas la classe MusicService.

/**
 * @interface
 * @typedef {Object} IMusicService
 * @property {(provider: string | undefined, limit: any) => Promise<import('../models/ReponseTop10.js').ReponseTop10>} getTop10
 *           renvoie le Top du fournisseur demandé (ou du fournisseur par défaut)
 */

export {};
