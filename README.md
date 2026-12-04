# Nizam Jewelers — Admin (Angular)

Admin panel to add catalogue products (SKU, descriptions, specs, images) for the six Nizam Jewelers storefront category pages.

## Quick start

```bash
npm install
npm start
```

Open [http://localhost:4200](http://localhost:4200). Default admin PIN: **`nizam2024`** (`src/environments/environment.ts`).

## Six categories

Defined in `src/app/core/constants/catalog-categories.ts` (edit names to match your live site):

1. Gold Jewelry  
2. Diamond Jewelry  
3. Silver Jewelry  
4. Gemstone Jewelry  
5. Bridal & Wedding  
6. Gifts & Occasions  

## Product form fields

Matches typical product/detail pages:

| Field | Required |
|-------|----------|
| Product name | Yes |
| SKU (unique) | Yes |
| Category (one of 6) | Yes |
| Short description | No |
| Full description | Yes |
| Price (₹), weight, metal, purity | No |
| Published / Featured | No |
| Main image | Yes |
| Extra gallery images | No |

## Demo vs API

- **Demo (default):** data in `localStorage` under `nizam-jewellers-catalog`
- **API:** set `apiBaseUrl` in `environment.ts` → `POST/GET/DELETE .../catalog`

## Build

```bash
npm run build
```"# nizam-jeweller-admin-panel" 
