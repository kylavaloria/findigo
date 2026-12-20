<p align="center">
  <a href="https://findigo-eight.vercel.app"><img src="docs/readme/banner.png" alt="Findigo: Find Stellar apps. Use them right here." width="100%" /></a>
</p>

<p align="center">
  🌐 <a href="https://findigo-eight.vercel.app"><b>findigo-eight.vercel.app</b></a>
</p>

<p align="center">
  <img alt="Stellar testnet" src="https://img.shields.io/badge/Stellar-testnet-4b3fd8?style=flat-square" />
  <img alt="Reflector" src="https://img.shields.io/badge/Reflector-oracle-17144d?style=flat-square" />
  <img alt="Trustless Work" src="https://img.shields.io/badge/Trustless%20Work-escrow-17144d?style=flat-square" />
  <img alt="Cavos" src="https://img.shields.io/badge/Cavos-embedded%20wallet-17144d?style=flat-square" />
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-4b3fd8?style=flat-square" />
  <img alt="Supabase" src="https://img.shields.io/badge/Supabase-Postgres-1f9d61?style=flat-square" />
  <img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-ffb547?style=flat-square" />
</p>

<p align="center">Built for <b>Build Your Bridge</b> (Stellar Chile × Stellar Türkiye × Rise In)</p>

<br />

<table>
<tr>
<td width="50%" valign="top">

### ⚠️ The problem

With so many apps built on Stellar, people curious about web3 find it hard to know where to begin. Every app has its own sign-up, its own wallet flow and its own way of showing what you paid for, and there's no one place to compare them or tell which ones to trust.

Builders have the opposite problem. They ship real products and services, but they have to build their own checkout and find their own users.

</td>
<td width="50%" valign="top">

### 💡 The objective

One place where people find Stellar apps by what they want to do, and buy from them with one account, one wallet and a receipt anyone can check.

- Browse by need (learn, book, shop, get help), not by crypto terms
- Sign in with Google or email, or bring your own wallet
- Pay the app directly, see prices in dollars too, and hold service payments in escrow
- Builders get a storefront, orders and stats without building a marketplace

</td>
</tr>
</table>

<br />

<h2 align="center">📂 Contents</h2>

<div align="center">
<table>
<tr>
<td width="260" valign="top">
<b>Product</b><br />
<a href="#how-it-works">📘 How it works</a><br />
<a href="#features">✨ Features</a><br />
<a href="#security-and-trust">🔒 Security and trust</a><br /><br />
<b>Technical</b><br />
<a href="#how-it-uses-stellar">🔷 How it uses Stellar</a><br />
<a href="#architecture">💠 Architecture</a><br />
<a href="#tech-stack">💎 Tech stack</a><br />
<a href="#repo-layout">📁 Repo layout</a>
</td>
<td width="260" valign="top">
<b>Develop</b><br />
<a href="#run-it-locally">⚡ Run it locally</a><br />
<a href="#testing">🔹 Testing</a><br />
<a href="#for-app-builders">🧩 For app builders</a><br /><br />
<b>More</b><br />
<a href="#limitations">🚧 Limitations</a><br />
<a href="#about-the-builder">🏆 About the builder</a><br />
<a href="#license">📒 License</a>
</td>
</tr>
</table>
</div>

<br />

<a id="how-it-works"></a>

## 📘 How it works

Nicole is curious about web3 but doesn't know where to start. Here's her first purchase on Findigo, then what the app that sold it sees.

<table>
<tr>
<td width="38%" valign="top">

#### 1 · Start with what you want to do

The home page groups apps by need: Shop, Book & reserve, Get help, Learn, Create & collect, Send & pay, Save & earn and Play. There's also search, curated collections and Trending, which is ranked only by purchases recorded on Stellar in the last 7 days.

</td>
<td><img src="docs/readme/step-1-discover.gif" alt="Browsing apps by category" /></td>
</tr>
<tr>
<td valign="top">

#### 2 · Sign in with Google or email

Cavos creates a Stellar wallet behind the sign-in, so there's no seed phrase to write down and no app to install. People who already have a wallet can use Varial instead.

</td>
<td><img src="docs/readme/step-2-sign-in.gif" alt="Signing in with Google" /></td>
</tr>
<tr>
<td valign="top">

#### 3 · See a price you understand

Prices are in XLM, with a dollar estimate from the Reflector price oracle on Stellar.

</td>
<td><img src="docs/readme/step-3-price.gif" alt="A listing with its XLM price and dollar estimate" /></td>
</tr>
<tr>
<td valign="top">

#### 4 · Pay the app directly

Findigo builds the payment, Nicole approves it in her wallet, and the XLM goes straight to the app. The receipt links to the transaction on Stellar Expert, so anyone can check it.

</td>
<td><img src="docs/readme/step-4-pay.gif" alt="Checkout, receipt and the transaction on Stellar Expert" /></td>
</tr>
<tr>
<td valign="top">

#### 5 · Services wait in escrow

For a service like tutoring, the payment goes into a Trustless Work escrow in USDC. The app is paid when Nicole confirms the job is done. If something goes wrong, Findigo settles the dispute.

</td>
<td><img src="docs/readme/step-5-escrow.gif" alt="How an escrow payment moves from buyer to app" /></td>
</tr>
<tr>
<td valign="top">

#### 6 · Everything in one place

Every purchase from every app lands in My Profile, with its receipt and delivery messages. Only buyers can leave a review.

</td>
<td><img src="docs/readme/step-6-profile.gif" alt="My Profile with purchases" /></td>
</tr>
<tr>
<td valign="top">

#### 7 · Builders get a storefront

The app's developer sees the order, sends a delivery message, and tracks views, purchases, conversion, earnings and ratings.

</td>
<td><img src="docs/readme/step-7-developers.gif" alt="The developer dashboard with insights and orders" /></td>
</tr>
</table>

<br />

<a id="features"></a>

## ✨ Features

<table>
<tr>
<td width="50%" valign="top">
<img src="docs/readme/home.jpg" alt="Home page" />
<p><b>Find apps by need.</b> Categories, search, collections, Trending from on-chain purchases, and "Try it for 5 XLM or less".</p>
</td>
<td width="50%" valign="top">
<img src="docs/readme/receipt.jpg" alt="Receipt page" />
<p><b>Receipts anyone can check.</b> Every receipt checks its payment on Horizon and links to the transaction.</p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="docs/readme/insights.jpg" alt="Developer insights" />
<p><b>Stats for builders.</b> Views, purchases, conversion, earnings and ratings for each app.</p>
</td>
<td width="50%" valign="top">
<img src="docs/readme/orders.jpg" alt="Developer orders" />
<p><b>Orders in one list.</b> Mark an order delivered with a message the buyer sees in their profile.</p>
</td>
</tr>
</table>

### For people using apps

| Feature | What it does |
|---|---|
| **Sign-in** | Google or email through Cavos (no seed phrase), or your own Varial wallet in the browser or on your phone through WalletConnect |
| **Profile** | Name and username on first sign-in, then purchases, followed apps and profile settings in My Profile |
| **Plain prices** | XLM with a USD estimate from Reflector (and PHP when the oracle has a quote) |
| **Direct payment** | XLM goes from your wallet to the app's payout wallet. Findigo never holds it |
| **Escrow** | For services the app turns it on for: USDC is held until you confirm, and disputes go to Findigo |
| **Receipts** | Public receipt page per order, checked against Horizon, with a Stellar Expert link |
| **Reviews** | Only buyers with a paid order can rate and review |
| **New to web3?** | A step-by-step start page and a "Get free test XLM" button |

### For app builders

| Feature | What it does |
|---|---|
| **App page** | Register your app, describe it in plain words and add products or services with photos |
| **Review** | Admins review each app before it goes live; you can preview your listings meanwhile |
| **Payout wallet** | Buyers pay this wallet directly |
| **Orders** | See who bought what, mark orders delivered and message the buyer |
| **Insights** | Views, purchases, conversion, earnings and ratings |
| **Webhook** | Optional `order.paid` event, signed with HMAC-SHA256, to deliver automatically ([docs](https://findigo-eight.vercel.app/developers/docs)) |

<br />

<a id="security-and-trust"></a>

## 🔒 Security and trust

- **No custody.** Findigo never holds anyone's keys or funds. Payments go from the buyer's wallet to the app's wallet, and escrow funds sit in a Trustless Work contract.
- **The payment you sign is the payment we built.** The server keeps the hash of the transaction it built and only submits a signed transaction with that exact hash.
- **Sign-in proves the wallet.** Wallet users sign a one-time message (SEP-53). Because a signature only proves control of a key, the server also checks on Horizon that the key is a signer on the account.
- **Server-only data access.** The database is behind row-level security and only the server holds the Supabase secret key. Builders' API keys are encrypted at rest.
- **Reviews from buyers only.** You can only review an app you paid, and Trending counts only purchases recorded on Stellar.

<br />

<a id="how-it-uses-stellar"></a>

## 🔷 How it uses Stellar

| Part | What Findigo does with it |
|---|---|
| **Payments** (Horizon) | A classic `payment` in XLM from buyer to the app's payout account, with a `MEMO_TEXT` of `Findigo <order id prefix>` (within the 28-byte limit) and a 10-minute time bound |
| **Receipts** (Horizon) | Each receipt reads the transaction result from Horizon and links to Stellar Expert |
| **Sign-in** (SEP-53) | Wallet users sign a one-time challenge; the server checks the signer is a weighted signer on the account |
| **Cavos** | Creates a `G…` account from a Google or email sign-in, with sponsored account creation and a USDC trustline |
| **Reflector** (Soroban) | Reads `lastprice` and `decimals` from Reflector's oracle contracts through RPC simulation for the XLM/USD price |
| **Trustless Work** (Soroban) | Single-release escrow in testnet USDC. Buyer = approver and release signer, app = service provider and receiver, Findigo = platform and dispute resolver |
| **Friendbot** | Funds new testnet accounts. For accounts that already exist, Findigo funds a throwaway account through Friendbot and pays from it |

<br />

<a id="architecture"></a>

## 💠 Architecture

The browser talks to the Next.js server, which builds and submits transactions, reads Horizon and Soroban RPC, and is the only part that reaches the database. Wallets sign in the browser.

```mermaid
%%{init: {"theme":"base","themeVariables":{"primaryColor":"#eeedfc","primaryTextColor":"#17144d","primaryBorderColor":"#4b3fd8","lineColor":"#4b3fd8","textColor":"#17144d","edgeLabelBackground":"#ffffff","clusterBkg":"#f7f7fd","clusterBorder":"#4b3fd8","titleColor":"#17144d"}}}%%
flowchart LR
  subgraph browser["Browser"]
    web["Findigo web app"]
    cavos["Cavos wallet<br/>Google or email"]
    varial["Varial wallet<br/>extension or phone"]
  end
  subgraph server["Next.js on Vercel"]
    api["Server actions and API routes"]
  end
  subgraph stellar["Stellar testnet"]
    horizon["Horizon<br/>payments, receipts"]
    rpc["Soroban RPC"]
    reflector["Reflector oracle"]
    tw["Trustless Work escrow"]
  end
  db[("Supabase<br/>Postgres + Storage")]
  twapi["Trustless Work API"]
  apps["App webhooks"]

  web --> api
  web -. sign .-> cavos & varial
  api --> db
  api --> horizon
  api --> rpc --> reflector
  api --> twapi --> tw
  api --> apps

  classDef indigo fill:#4b3fd8,stroke:#17144d,color:#ffffff
  classDef amber fill:#ffb547,stroke:#c98a1f,color:#17144d
  class web,api indigo
  class reflector,tw amber
```

### A purchase

```mermaid
%%{init: {"theme":"base","themeVariables":{"primaryColor":"#eeedfc","primaryTextColor":"#17144d","primaryBorderColor":"#4b3fd8","lineColor":"#4b3fd8","textColor":"#17144d","actorBkg":"#4b3fd8","actorBorder":"#17144d","actorTextColor":"#ffffff","actorLineColor":"#4b3fd8","signalColor":"#4b3fd8","signalTextColor":"#17144d","noteBkgColor":"#ffb547","noteBorderColor":"#c98a1f","noteTextColor":"#17144d","sequenceNumberColor":"#ffffff"}}}%%
sequenceDiagram
  autonumber
  participant Buyer
  participant App as Findigo
  participant Horizon
  participant Seller as App's wallet and webhook

  Buyer->>App: Buy
  App->>App: Create order (idempotency key)
  App->>Horizon: Load buyer account
  App->>Buyer: Payment to the app's wallet, memo "Findigo <order>"
  Buyer->>App: Signed in their wallet
  Note over App: Signed hash must match the one built
  App->>Horizon: Submit
  Horizon-->>Seller: XLM arrives
  App->>Seller: order.paid (HMAC signed)
  App->>Buyer: Receipt, checked on Horizon
```

### An escrow order

```mermaid
%%{init: {"theme":"base","themeVariables":{"primaryColor":"#eeedfc","primaryTextColor":"#17144d","primaryBorderColor":"#4b3fd8","lineColor":"#4b3fd8","textColor":"#17144d","actorBkg":"#4b3fd8","actorBorder":"#17144d","actorTextColor":"#ffffff","actorLineColor":"#4b3fd8","signalColor":"#4b3fd8","signalTextColor":"#17144d","noteBkgColor":"#ffb547","noteBorderColor":"#c98a1f","noteTextColor":"#17144d","sequenceNumberColor":"#ffffff"}}}%%
sequenceDiagram
  autonumber
  participant Buyer
  participant App as Findigo
  participant TW as Trustless Work
  participant Seller as App

  App->>App: Price in USDC from Reflector (XLM to USD)
  App->>TW: Deploy single-release escrow
  Buyer->>TW: Fund with USDC (signed in wallet)
  Seller->>App: Mark delivered
  Buyer->>TW: Approve milestone and release
  TW-->>Seller: USDC released
  Note over Buyer,Seller: Something wrong? The buyer opens a dispute,<br/>the money stays in escrow, and Findigo resolves it
```

<br />

<a id="tech-stack"></a>

## 💎 Tech stack

<table>
<tr><td><b>Web app</b></td><td>Next.js 16 (App Router, server actions), React 19, TypeScript, Zod</td></tr>
<tr><td><b>Stellar</b></td><td><code>@stellar/stellar-sdk</code> (Horizon and Soroban RPC), Reflector, Trustless Work</td></tr>
<tr><td><b>Wallets</b></td><td>Cavos (<code>@cavos/kit</code>), Varial (<code>@stellar/varial-sdk</code>), WalletConnect for phones</td></tr>
<tr><td><b>Database and files</b></td><td>Supabase (Postgres + Storage), row-level security, server-side access only</td></tr>
<tr><td><b>Sessions</b></td><td>Signed cookies (<code>jose</code>)</td></tr>
<tr><td><b>Hosting</b></td><td>Vercel</td></tr>
<tr><td><b>Tests</b></td><td>Vitest</td></tr>
</table>

<br />

<a id="repo-layout"></a>

## 📁 Repo layout

| Path | What it is |
|---|---|
| `src/app/` | Pages and server actions: home, categories, apps, listings, checkout, receipts, My Profile, developers, admin |
| `src/app/developers/` | Builder dashboard and webhook docs |
| `src/components/` | UI, wallet sign-in, checkout and escrow controls |
| `src/lib/` | Stellar (payments, Reflector, Friendbot), escrow, sign-in, sessions, orders, profiles |
| `supabase/migrations/` | Database schema |
| `docs/readme/` | Images for this README |

<br />

<a id="run-it-locally"></a>

## ⚡ Run it locally

Node 22:

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev                  # http://localhost:3000
```

You'll need:

- A Supabase project with the SQL in `supabase/migrations` applied
- `SESSION_SECRET` and `SECRETS_KEY`, random strings of 32+ characters
- `ADMIN_WALLETS`, your wallet, to review apps and curate collections. The first one also settles escrow disputes, or set `PLATFORM_WALLET`
- `NEXT_PUBLIC_CAVOS_APP_ID` for Google and email sign-in
- `TRUSTLESS_WORK_API_KEY` for escrow
- `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` (optional) to sign with Varial on your phone

<br />

<a id="testing"></a>

## 🔹 Testing

| Command | What it checks |
|---|---|
| `npm test` | Unit tests (Vitest): sign-in messages, escrow amounts, media paths, profile rules |
| `npm run lint` | ESLint |
| `npm run build` | Type check and production build |

<br />

<a id="for-app-builders"></a>

## 🧩 For app builders

1. Sign in and click **List your app** in the header.
2. Describe your app, set your payout wallet and add your products or services.
3. Turn on escrow for services if you want buyers to pay safely up front. Your payout wallet needs a USDC trustline for this (Profile tab of your app).
4. Once your app is approved, it shows up in its categories and in search.
5. Optional: add a webhook URL to get `order.paid` events. See the [developer docs](https://findigo-eight.vercel.app/developers/docs).

<br />

<a id="limitations"></a>

## 🚧 Limitations

- Findigo runs on Stellar **testnet**. Payments use test XLM and escrows use testnet USDC.
- Escrow is off unless `TRUSTLESS_WORK_API_KEY` is set.
- The PHP estimate only shows when Reflector's testnet fiat oracle has a PHP quote. The USD estimate always shows.
- Apps are reviewed by hand before they're listed, and escrow disputes are settled by the platform wallet.
- The apps on the live site are fictional samples made for the demo.

<br />

<a id="about-the-builder"></a>

## 🏆 About the builder

Findigo is built by Kyla Mae Valoria, from the Polytechnic University of the Philippines, and an active builder in the Stellar Philippines community.

| Milestone | Proof |
|---|---|
| Winner of the Rise In × Stellar "Journey to Mastery" Monthly Builder Challenge for **Paluwagan Go**, a Soroban contract for rotating savings groups. Featured by Stellar Philippines (June 2026). | [Announcement](https://x.com/PHI_Stellar/status/2063946202224427334) · [Repo](https://github.com/kylavaloria/paluwagan-go) · [Live app](https://paluwagan-go.vercel.app/) |
| **Findigo**: a live marketplace on Stellar testnet using Reflector, Trustless Work and Cavos. | [findigo-eight.vercel.app](https://findigo-eight.vercel.app) · [How it uses Stellar](#how-it-uses-stellar) |

<br />

<a id="license"></a>

## 📒 License

[MIT](LICENSE)
