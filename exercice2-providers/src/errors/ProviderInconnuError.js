// Le paramètre ?provider= ne correspond à aucun fournisseur enregistré : c'est une erreur du client (400).
export class ProviderInconnuError extends Error {
  /**
   * @param {string} nom le nom demandé
   * @param {string[]} disponibles les noms acceptés
   */
  constructor(nom, disponibles) {
    super(`Fournisseur inconnu : "${nom}". Valeurs possibles : ${disponibles.join(', ')}.`);
    this.name = 'ProviderInconnuError';
    this.nom = nom;
    this.codeHttp = 400;
  }
}
