// Le fournisseur (Apple, Spotify) est en panne, trop lent ou a changé son format.
// codeHttp : 504 si trop lent, 502 sinon. Le contrôleur le renvoie tel quel au navigateur.
export class ErreurProvider extends Error {
  /**
   * @param {string} provider
   * @param {number} codeHttp
   * @param {string} message
   */
  constructor(provider, codeHttp, message) {
    super(message);
    this.name = 'ErreurProvider';
    this.provider = provider;
    this.codeHttp = codeHttp;
  }
}
