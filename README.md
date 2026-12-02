# Silent Stock

Gestion du stock de **Silent Flame** : matières premières, scan de codes-barres, recettes des bougies, commandes Shopify et inventaire de fin de mois.

## Comment ça marche

- **Commande reçue sur Shopify** : les matières de la recette sont **réservées** (stock prévisionnel), rien n'est encore retiré.
- **Commande marquée « Traitée »** : les matières sont **déduites** du stock réel (cire, parfum de la déclinaison, colorant de la couleur, mèche, contenant).
- **Inventaire** : on compte, l'appli calcule les écarts, corrige le stock et donne un récap CSV (Excel).

## Variables d'environnement (Vercel)

| Variable | Rôle |
|---|---|
| `DATABASE_URL` | Base Postgres Neon (ajoutée par Vercel > Storage) |
| `APP_PASSWORD` | Mot de passe pour entrer dans l'appli |
| `SHOPIFY_STORE_DOMAIN` | ex. `ma-boutique.myshopify.com` |
| `SHOPIFY_CLIENT_ID` + `SHOPIFY_CLIENT_SECRET` | Appli Shopify (Dev Dashboard), droits `read_products`, `read_orders` |
| `SHOPIFY_ADMIN_TOKEN` | (au choix) jeton Admin API `shpat_…` à la place de l'identifiant + secret |

Les tables de la base sont créées automatiquement au premier lancement.

## Développement

```bash
npm install
npm run dev
```
