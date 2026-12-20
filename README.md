# Findigo

**Find Stellar apps. Use them right here.**

Web3 apps are hard to find and harder to trust if you're new. Each one has its own sign-up, its own wallet flow and its own way of showing what you paid for. Findigo is a marketplace where regular people discover apps built on Stellar and buy their products and services in one place, with one account, one wallet and a receipt for everything that anyone can check on-chain.

For developers, Findigo is a storefront: list what your app sells, get paid straight to your wallet, and get found, without building a marketplace or checkout yourself.

Built for **Build Your Bridge** (Stellar Chile × Stellar Türkiye × Rise In).

## For people using apps

- **Discover** apps by what you need (Shop, Book & reserve, Get help, Learn, Create & collect, Send & pay, Save & earn, Play), search, curated collections, and **Trending**, which is ranked only by purchases recorded on Stellar in the last 7 days.
- **Plain-language pages** for every app and listing, with prices in XLM plus a USD and PHP estimate from the Reflector oracle.
- **Try it** for 5 XLM or less, and a **New to web3?** page that walks you from wallet to first purchase, with free test XLM.
- **Sign in with Google or email** (Cavos embedded wallet): a Stellar wallet with no seed phrase and no app to install. Varial works too.
- **Buy in one flow**: Findigo builds the payment, you approve it in your own wallet, and you get a receipt page with the Stellar transaction.
- **Escrow for services** (Trustless Work): the payment sits in an escrow contract in USDC until you confirm the job is done. If something goes wrong, Findigo settles it.
- **Track purchases** and delivery messages in one place, **follow** apps, and **review** only what you actually bought.

## For developers

- Register your app, add products or services with photos, and preview them while Findigo reviews the app.
- Buyers pay your **payout wallet** directly. Findigo never holds keys or funds.
- See orders, mark them delivered with a message to the buyer, and watch views, purchases, conversion, earnings and ratings.
- Turn on **escrow** for a service so buyers feel safe paying up front.
- Optional **webhook** (`order.paid`, signed with HMAC-SHA256) to deliver automatically. Docs at `/developers/docs`.

## How a purchase works

1. The buyer presses Buy. Findigo creates an order (with an idempotency key) and builds an XLM payment from the buyer to the app's payout wallet, memo `Findigo <order id prefix>`.
2. The buyer signs it in their wallet. Findigo checks the signed transaction has the exact hash it built, then submits it to Horizon.
3. The order is marked paid, the app is notified, and the public receipt checks the payment on Horizon.

## Stellar tools used

- **Reflector** oracle (Soroban): XLM price in USD and PHP, and the XLM → USDC amount locked into an escrow at checkout
- **Trustless Work**: single-release escrows for services (buyer approves and releases, Findigo resolves disputes)
- **Cavos**: embedded `G…` wallets from a Google or email sign-in, with sponsored account creation and USDC trustlines
- **Horizon**: XLM payments and payment status
- **Varial** wallet (extension, and the mobile app via WalletConnect) for people who bring their own wallet
- **Friendbot** for free test XLM

## Run it

```bash
npm install
cp .env.example .env.local   # fill in the values
npm run dev
```

Database: apply `supabase/migrations/*.sql` to a Supabase project. Set `ADMIN_WALLETS` to your wallet to review apps and curate collections (the first one also settles escrow disputes, or set `PLATFORM_WALLET`). Set `NEXT_PUBLIC_CAVOS_APP_ID` for Google/email sign-in and `TRUSTLESS_WORK_API_KEY` for escrow.

```bash
npm test
npm run lint
npm run build
```

## Stack

Next.js 16 · React 19 · TypeScript · Supabase (Postgres + Storage, RLS on, server-only access) · Stellar SDK · Zod

## License

MIT
