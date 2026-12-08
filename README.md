# Alpanoes store

Customer website for Alpanoes, a seller of tested second-hand computer and laptop parts.
Customers browse stock, sign in with Google, order with UPI or Cash on Delivery, send the
order to the shop on WhatsApp, and track delivery. A separate admin site manages the same
products and orders.

Built with Next.js 16, Clerk (Sign in with Google) and Upstash Redis.

## Deploy on Vercel

1. Import this repository in Vercel and deploy. The store works straight away with the
   sample catalogue, but ordering and sign-in stay off until steps 2 and 3 are done.
2. **Sign in with Google:** in the project, open **Integrations → Browse Marketplace → Clerk**,
   install it and connect it to this project. Clerk's development keys include Google sign-in,
   with no Google Cloud setup needed.
3. **Database:** open **Storage → Create Database → Upstash (Redis)** and connect it to this
   project. Connect the same database to the admin project so both sites share orders.
4. Redeploy. The sample catalogue loads into the empty database on first visit.

## Run locally

```bash
npm install
npm run dev
```

Without any keys, `npm run dev` keeps products and orders in memory and sign-in is off.
To use the real services, run `vercel env pull .env.local` after linking the project,
or copy `.env.example` to `.env.local` and fill it in.

## Where things are

| Path | What it does |
|---|---|
| `components/StoreApp.tsx` | Catalogue, cart, checkout, order tracking and My orders |
| `components/auth.tsx` | Sign-in button and signed-in state (Clerk) |
| `lib/db.ts` | Products, stock and orders in Redis. Key names are shared with the admin site. |
| `lib/catalog.ts` | Categories, grades, sample products, price helpers, WhatsApp number |
| `app/api/*` | Products, place order, my orders, track order |
| `proxy.ts` | Runs Clerk on each request once its keys are set |

Products and prices in the sample catalogue are examples.
