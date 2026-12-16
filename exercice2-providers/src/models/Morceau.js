// Une chanson du classement. C'est le format commun : Apple et Spotify
// renvoient tous les deux des Morceau, donc la page n'a pas à savoir d'où ils viennent.
export class Morceau {
  constructor({ rang, titre, artiste, album = '', image = '', duree = '', lien = '#' }) {
    this.rang = rang;
    this.titre = titre;
    this.artiste = artiste;
    this.album = album;
    this.image = image;
    this.duree = duree;
    this.lien = lien;
  }
}
