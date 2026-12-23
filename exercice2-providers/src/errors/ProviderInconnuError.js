// Le paramètre ?provider= ne correspond à aucun fournisseur : erreur du client (400).
export class ProviderInconnuError extends Error {
  constructor(nom, disponibles) {
    super(`Fournisseur inconnu : "${nom}". Valeurs possibles : ${disponibles.join(', ')}.`);
    this.name = 'ProviderInconnuError';
    this.nom = nom;
    this.codeHttp = 400;
  }
}
