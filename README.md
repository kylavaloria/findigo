# Findigo

**Everyday services from Stellar apps, in one place.**

Stellar has great apps that each do one thing well: sign a document, hold money in escrow, send a payment. But real tasks need several of them, and people have to find each app, learn it and jump between them. Findigo is a consumer marketplace that connects independent Stellar apps through one **service contract**, so people can discover services by what they need and finish multi-app tasks in one flow, while every app stays independent and every approval happens in the user's own wallet.

Built for **Build Your Bridge** (Stellar Chile × Stellar Türkiye × Rise In), Open / Builder Tools track.

## What you can do

- **Discover** services by need or category, from approved apps.
- **Use a service** right away: Findigo prepares the Stellar transaction, you approve it in Varial, and it's submitted for you.
- **Run multi-app tasks**, e.g. *Rent a room*: sign the lease (Signcerely) → create the deposit escrow (Trustless Work) → fund it → pay the first month (Findigo Pay). Each step unlocks when the one before it is done, and results flow into the next step (the escrow created in step 2 is funded in step 3).
- **Track everything** across apps on one Activity page, with Stellar transaction links.
- **List your app** (developer portal): register, describe services in JSON, connect via REST, MCP or a hosted page, save an API key (encrypted), test before approval, and watch every connector call.
- **Admin**: approve, reject or suspend providers, see connector health and errors.

## How apps connect: the service contract

Every action, whatever the provider's stack, runs the same lifecycle: **prepare** (may return a transaction for the user's wallet) → **submit** (gets the signed transaction) → **status**. Three connector types:

| Connector | For | Used by |
|---|---|---|
| **REST** | Apps with an HTTP API. Templates fill request bodies; JSON paths read the transaction, reference and status. | Trustless Work (`dev.api.trustlesswork.com`) |
| **MCP** | Apps exposing an MCP server (Streamable HTTP). One tool per step. | Findigo Pay (`/api/mcp/pay`) |
| **Hosted** | Apps without an API. Findigo opens their page, the user pastes back a link, and status is read **directly from the app's Soroban contract**. | Signcerely (`get_document` on its contract) |

Results are normalized to `succeeded / failed / pending / unknown`. Requests carry idempotency keys so they never run twice. Full docs: `/developers/docs`.

## Stellar tools used

- **Soroban RPC**: read-only contract calls (Signcerely status, Reflector prices)
- **Reflector** oracle: XLM price in USD and PHP shown before payments
- **Trustless Work**: escrow deploy and funding through its REST API
- **Horizon**: XLM payments and transaction status
- **Varial** wallet (extension, and the Varial app on phones via WalletConnect) for sign-in (SEP-53) and every approval

## Run it

```bash
npm install
cp .env.example .env.local   # fill in the values
npm run dev
```

Database: apply `supabase/migrations/*.sql`, then `supabase/seed.sql` (regenerate it with `node --experimental-strip-types scripts/seed-sql.mts`). Set `ADMIN_WALLETS` to your wallet to review providers, and save Trustless Work's API key on its provider page.

```bash
npm test        # service contract, templates, workflows, catalogue
npm run lint
npm run build
```

## Stack

Next.js 16 · React 19 · TypeScript · Supabase (Postgres, RLS on, server-only access) · Stellar SDK · MCP TypeScript SDK · Zod

## License

MIT
