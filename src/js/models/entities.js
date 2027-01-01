/**
 * Module entities.js
 * Définit les classes ES6+ métier et la configuration déclarative
 * des 5 entités CRUD (motos, accessoires, clients, commandes, employés).
 */

export class BaseEntity {
  constructor(data = {}) {
    this.id = data.id || '';
  }

  toJSON() {
    return { ...this };
  }
}

export class Moto extends BaseEntity {
  constructor(data = {}) {
    super(data);
    this.marque = data.marque || '';
    this.modele = data.modele || '';
    this.categorie = data.categorie || 'Roadster';
    this.cylindree = Number(data.cylindree) || 0;
    this.puissance = Number(data.puissance) || 0;
    this.annee = Number(data.annee) || new Date().getFullYear();
    this.prix = Number(data.prix) || 0;
    this.stock = Number(data.stock) || 0;
    this.statut = data.statut || this.computeStatus();
    this.couleur = data.couleur || '';
    this.image = data.image || Moto.defaultImageFor(this.categorie);
  }

  computeStatus() {
    if (this.stock <= 0) return 'Rupture';
    if (this.stock <= 3) return 'Stock faible';
    return 'Disponible';
  }

  static defaultImageFor(categorie) {
    if (categorie === 'Sport') return '/src/assets/images/moto_sport_card_1798822806333.jpg';
    if (categorie === 'Trail') return '/src/assets/images/moto_trail_card_1798822805945.jpg';
    return '/src/assets/images/moto_roadster_card_1798822806567.jpg';
  }
}

export class Accessoire extends BaseEntity {
  constructor(data = {}) {
    super(data);
    this.nom = data.nom || '';
    this.marque = data.marque || '';
    this.categorie = data.categorie || 'Protection';
    this.prix = Number(data.prix) || 0;
    this.stock = Number(data.stock) || 0;
    this.statut = data.statut || (Number(data.stock) <= 0 ? 'Rupture' : Number(data.stock) <= 3 ? 'Stock faible' : 'Disponible');
    this.compatibilite = data.compatibilite || 'Universel';
    this.image = data.image || Accessoire.defaultImageFor(this.categorie);
  }

  static defaultImageFor(categorie) {
    const map = {
      Protection: '/src/assets/images/acc_protection_helmet_1798823684542.jpg',
      'Équipement': '/src/assets/images/acc_equipement_jacket_1798823682766.jpg',
      Performance: '/src/assets/images/acc_performance_exhaust_1798823682046.jpg',
      Bagagerie: '/src/assets/images/acc_bagagerie_topcase_1798823684980.jpg',
      'Électronique': '/src/assets/images/acc_electronique_gps_1798823683194.jpg',
      'Sécurité': '/src/assets/images/acc_securite_lock_1798823683732.jpg',
    };
    return map[categorie] || '/src/assets/images/acc_protection_helmet_1798823684542.jpg';
  }
}

export class Client extends BaseEntity {
  constructor(data = {}) {
    super(data);
    this.nom = data.nom || '';
    this.email = data.email || '';
    this.telephone = data.telephone || '';
    this.ville = data.ville || '';
    this.type = data.type || 'Particulier';
    this.statut = data.statut || 'Actif';
    this.totalAchats = Number(data.totalAchats) || 0;
    this.dateInscription = data.dateInscription || new Date().toISOString().slice(0, 10);
  }
}

export class Commande extends BaseEntity {
  constructor(data = {}) {
    super(data);
    this.client = data.client || '';
    this.article = data.article || '';
    this.categorie = data.categorie || 'Motos';
    this.quantite = Number(data.quantite) || 1;
    this.montant = Number(data.montant) || 0;
    this.statut = data.statut || 'En cours';
    this.date = data.date || new Date().toISOString().slice(0, 10);
    this.paiement = data.paiement || 'Carte';
  }
}

export class Employe extends BaseEntity {
  constructor(data = {}) {
    super(data);
    this.nom = data.nom || '';
    this.poste = data.poste || '';
    this.departement = data.departement || 'Ventes';
    this.email = data.email || '';
    this.telephone = data.telephone || '';
    this.salaire = Number(data.salaire) || 0;
    this.statut = data.statut || 'Actif';
    this.dateEmbauche = data.dateEmbauche || new Date().toISOString().slice(0, 10);
  }
}

/**
 * Configuration déclarative du moteur CRUD pour les 5 entités.
 * Permet un seul ensemble de composants réutilisables (principe DRY).
 */
export const ENTITY_CONFIGS = {
  motos: {
    key: 'motos',
    prefix: 'MOT',
    model: Moto,
    titleKey: 'nav.motos',
    singularKey: 'entity.moto',
    displayField: (item) => `${item.marque} ${item.modele}`,
    subtitleField: (item) => `${item.categorie} · ${item.annee} · ${item.cylindree} cc`,
    searchFields: ['id', 'marque', 'modele', 'categorie', 'couleur', 'statut'],
    hasImage: true,
    filters: [
      { key: 'categorie', labelKey: 'fields.categorie', options: ['Sport', 'Roadster', 'Trail', 'Custom', 'Scooter'] },
      { key: 'statut', labelKey: 'fields.statut', options: ['Disponible', 'Stock faible', 'Rupture'] },
    ],
    columns: [
      { key: 'id', labelKey: 'fields.id', type: 'mono' },
      { key: 'marque', labelKey: 'fields.marque', type: 'text' },
      { key: 'modele', labelKey: 'fields.modele', type: 'strong' },
      { key: 'categorie', labelKey: 'fields.categorie', type: 'text' },
      { key: 'annee', labelKey: 'fields.annee', type: 'num' },
      { key: 'prix', labelKey: 'fields.prix', type: 'currency' },
      { key: 'stock', labelKey: 'fields.stock', type: 'num' },
      { key: 'statut', labelKey: 'fields.statut', type: 'status' },
    ],
    fields: [
      { name: 'marque', labelKey: 'fields.marque', type: 'text', required: true, minLength: 2 },
      { name: 'modele', labelKey: 'fields.modele', type: 'text', required: true, minLength: 2 },
      { name: 'categorie', labelKey: 'fields.categorie', type: 'select', required: true, options: ['Sport', 'Roadster', 'Trail', 'Custom', 'Scooter'] },
      { name: 'cylindree', labelKey: 'fields.cylindree', type: 'number', required: true, min: 50, max: 2500 },
      { name: 'puissance', labelKey: 'fields.puissance', type: 'number', required: true, min: 5, max: 350 },
      { name: 'annee', labelKey: 'fields.annee', type: 'number', required: true, min: 1990, max: 2030 },
      { name: 'prix', labelKey: 'fields.prix', type: 'number', required: true, min: 500, step: 10 },
      { name: 'stock', labelKey: 'fields.stock', type: 'number', required: true, min: 0, max: 500 },
      { name: 'statut', labelKey: 'fields.statut', type: 'select', required: true, options: ['Disponible', 'Stock faible', 'Rupture'] },
      { name: 'couleur', labelKey: 'fields.couleur', type: 'text', required: true, minLength: 2 },
      { name: 'image', labelKey: 'fields.image', type: 'image', required: false },
    ],
  },

  accessoires: {
    key: 'accessoires',
    prefix: 'ACC',
    model: Accessoire,
    titleKey: 'nav.accessoires',
    singularKey: 'entity.accessoire',
    displayField: (item) => item.nom,
    subtitleField: (item) => `${item.marque} · ${item.categorie}`,
    searchFields: ['id', 'nom', 'marque', 'categorie', 'compatibilite', 'statut'],
    hasImage: true,
    filters: [
      { key: 'categorie', labelKey: 'fields.categorie', options: ['Protection', 'Équipement', 'Performance', 'Bagagerie', 'Électronique', 'Sécurité'] },
      { key: 'statut', labelKey: 'fields.statut', options: ['Disponible', 'Stock faible', 'Rupture'] },
    ],
    columns: [
      { key: 'id', labelKey: 'fields.id', type: 'mono' },
      { key: 'nom', labelKey: 'fields.nom', type: 'strong' },
      { key: 'marque', labelKey: 'fields.marque', type: 'text' },
      { key: 'categorie', labelKey: 'fields.categorie', type: 'text' },
      { key: 'prix', labelKey: 'fields.prix', type: 'currency' },
      { key: 'stock', labelKey: 'fields.stock', type: 'num' },
      { key: 'statut', labelKey: 'fields.statut', type: 'status' },
    ],
    fields: [
      { name: 'nom', labelKey: 'fields.nom', type: 'text', required: true, minLength: 3 },
      { name: 'marque', labelKey: 'fields.marque', type: 'text', required: true, minLength: 2 },
      { name: 'categorie', labelKey: 'fields.categorie', type: 'select', required: true, options: ['Protection', 'Équipement', 'Performance', 'Bagagerie', 'Électronique', 'Sécurité'] },
      { name: 'prix', labelKey: 'fields.prix', type: 'number', required: true, min: 5, step: 1 },
      { name: 'stock', labelKey: 'fields.stock', type: 'number', required: true, min: 0, max: 1000 },
      { name: 'statut', labelKey: 'fields.statut', type: 'select', required: true, options: ['Disponible', 'Stock faible', 'Rupture'] },
      { name: 'compatibilite', labelKey: 'fields.compatibilite', type: 'text', required: true, minLength: 2 },
      { name: 'image', labelKey: 'fields.image', type: 'image', required: false },
    ],
  },

  clients: {
    key: 'clients',
    prefix: 'CLI',
    model: Client,
    titleKey: 'nav.clients',
    singularKey: 'entity.client',
    displayField: (item) => item.nom,
    subtitleField: (item) => `${item.type} · ${item.ville}`,
    searchFields: ['id', 'nom', 'email', 'ville', 'type', 'statut'],
    hasImage: false,
    filters: [
      { key: 'type', labelKey: 'fields.type', options: ['Particulier', 'Professionnel'] },
      { key: 'statut', labelKey: 'fields.statut', options: ['VIP', 'Actif', 'Prospect'] },
    ],
    columns: [
      { key: 'id', labelKey: 'fields.id', type: 'mono' },
      { key: 'nom', labelKey: 'fields.nom', type: 'strong' },
      { key: 'email', labelKey: 'fields.email', type: 'text' },
      { key: 'ville', labelKey: 'fields.ville', type: 'text' },
      { key: 'type', labelKey: 'fields.type', type: 'text' },
      { key: 'totalAchats', labelKey: 'fields.totalAchats', type: 'currency' },
      { key: 'statut', labelKey: 'fields.statut', type: 'status' },
    ],
    fields: [
      { name: 'nom', labelKey: 'fields.nom', type: 'text', required: true, minLength: 2 },
      { name: 'email', labelKey: 'fields.email', type: 'email', required: true },
      { name: 'telephone', labelKey: 'fields.telephone', type: 'tel', required: true, minLength: 8 },
      { name: 'ville', labelKey: 'fields.ville', type: 'text', required: true, minLength: 2 },
      { name: 'type', labelKey: 'fields.type', type: 'select', required: true, options: ['Particulier', 'Professionnel'] },
      { name: 'statut', labelKey: 'fields.statut', type: 'select', required: true, options: ['VIP', 'Actif', 'Prospect'] },
      { name: 'totalAchats', labelKey: 'fields.totalAchats', type: 'number', required: true, min: 0 },
      { name: 'dateInscription', labelKey: 'fields.dateInscription', type: 'date', required: true },
    ],
  },

  commandes: {
    key: 'commandes',
    prefix: 'CMD',
    model: Commande,
    titleKey: 'nav.commandes',
    singularKey: 'entity.commande',
    displayField: (item) => `${item.id} — ${item.client}`,
    subtitleField: (item) => `${item.article} · ${item.date}`,
    searchFields: ['id', 'client', 'article', 'categorie', 'paiement', 'statut'],
    hasImage: false,
    filters: [
      { key: 'categorie', labelKey: 'fields.categorie', options: ['Motos', 'Accessoires'] },
      { key: 'statut', labelKey: 'fields.statut', options: ['Livrée', 'Payée', 'En cours', 'Annulée'] },
    ],
    columns: [
      { key: 'id', labelKey: 'fields.id', type: 'mono' },
      { key: 'client', labelKey: 'fields.client', type: 'strong' },
      { key: 'article', labelKey: 'fields.article', type: 'text' },
      { key: 'categorie', labelKey: 'fields.categorie', type: 'text' },
      { key: 'quantite', labelKey: 'fields.quantite', type: 'num' },
      { key: 'montant', labelKey: 'fields.montant', type: 'currency' },
      { key: 'date', labelKey: 'fields.date', type: 'mono' },
      { key: 'statut', labelKey: 'fields.statut', type: 'status' },
    ],
    fields: [
      { name: 'client', labelKey: 'fields.client', type: 'text', required: true, minLength: 2 },
      { name: 'article', labelKey: 'fields.article', type: 'text', required: true, minLength: 2 },
      { name: 'categorie', labelKey: 'fields.categorie', type: 'select', required: true, options: ['Motos', 'Accessoires'] },
      { name: 'quantite', labelKey: 'fields.quantite', type: 'number', required: true, min: 1, max: 100 },
      { name: 'montant', labelKey: 'fields.montant', type: 'number', required: true, min: 10 },
      { name: 'paiement', labelKey: 'fields.paiement', type: 'select', required: true, options: ['Paiement à la livraison', 'Carte', 'Virement', 'Financement', 'Espèces'] },
      { name: 'statut', labelKey: 'fields.statut', type: 'select', required: true, options: ['En cours', 'Payée', 'Livrée', 'Annulée'] },
      { name: 'date', labelKey: 'fields.date', type: 'date', required: true },
    ],
  },

  employes: {
    key: 'employes',
    prefix: 'EMP',
    model: Employe,
    titleKey: 'nav.employes',
    singularKey: 'entity.employe',
    displayField: (item) => item.nom,
    subtitleField: (item) => `${item.poste} · ${item.departement}`,
    searchFields: ['id', 'nom', 'poste', 'departement', 'email', 'statut'],
    hasImage: false,
    filters: [
      { key: 'departement', labelKey: 'fields.departement', options: ['Direction', 'Ventes', 'Atelier', 'Logistique'] },
      { key: 'statut', labelKey: 'fields.statut', options: ['Actif', 'En congé'] },
    ],
    columns: [
      { key: 'id', labelKey: 'fields.id', type: 'mono' },
      { key: 'nom', labelKey: 'fields.nom', type: 'strong' },
      { key: 'poste', labelKey: 'fields.poste', type: 'text' },
      { key: 'departement', labelKey: 'fields.departement', type: 'text' },
      { key: 'email', labelKey: 'fields.email', type: 'text' },
      { key: 'salaire', labelKey: 'fields.salaire', type: 'currency' },
      { key: 'statut', labelKey: 'fields.statut', type: 'status' },
    ],
    fields: [
      { name: 'nom', labelKey: 'fields.nom', type: 'text', required: true, minLength: 2 },
      { name: 'poste', labelKey: 'fields.poste', type: 'text', required: true, minLength: 2 },
      { name: 'departement', labelKey: 'fields.departement', type: 'select', required: true, options: ['Direction', 'Ventes', 'Atelier', 'Logistique'] },
      { name: 'email', labelKey: 'fields.email', type: 'email', required: true },
      { name: 'telephone', labelKey: 'fields.telephone', type: 'tel', required: true, minLength: 8 },
      { name: 'salaire', labelKey: 'fields.salaire', type: 'number', required: true, min: 1000, max: 30000 },
      { name: 'statut', labelKey: 'fields.statut', type: 'select', required: true, options: ['Actif', 'En congé'] },
      { name: 'dateEmbauche', labelKey: 'fields.dateEmbauche', type: 'date', required: true },
    ],
  },
};
