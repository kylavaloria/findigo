import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = { title: "Developer docs" };

const pre: React.CSSProperties = {
  background: "var(--indigo-night)",
  color: "#e6e4ff",
  padding: 16,
  borderRadius: 12,
  overflowX: "auto",
  fontSize: 13,
  fontFamily: "var(--font-mono)",
  margin: 0,
};

export default function DocsPage() {
  return (
    <>
      <SiteHeader current="developers" />
      <main className="wrap stack" style={{ padding: "36px 20px 60px", maxWidth: 860, "--gap": "22px" } as React.CSSProperties}>
        <Link href="/developers">← For developers</Link>
        <h1 style={{ fontSize: 34 }}>Developer docs</h1>

        <section className="card stack">
          <h2 style={{ fontSize: 21 }}>How payments work</h2>
          <ol style={{ margin: 0, paddingLeft: 20 }} className="stack">
            <li>A buyer presses Buy. Findigo creates an order and builds an XLM payment from the buyer to your app’s <strong>payout wallet</strong>.</li>
            <li>The buyer approves it in their own wallet (Varial). Findigo never holds keys or funds.</li>
            <li>Findigo submits only the exact transaction it built (it checks the transaction hash), then marks the order paid.</li>
            <li>You get the order in your dashboard and, if you set one, by webhook. Deliver, then mark it delivered with a message to the buyer.</li>
          </ol>
          <p>
            Every payment carries the memo <code>Findigo &lt;first 8 characters of the order id&gt;</code>, so you can match it in any wallet or explorer.
          </p>
        </section>

        <section className="card stack">
          <h2 style={{ fontSize: 21 }}>Escrow for services</h2>
          <p>
            Turn on <strong>Hold payment in escrow</strong> on a service listing. At checkout Findigo converts the XLM price to USDC at Reflector’s price and the buyer pays it
            into a Trustless Work single-release escrow. You’re the service provider and receiver; the buyer approves and releases; Findigo resolves disputes.
          </p>
          <ul style={{ margin: 0, paddingLeft: 20 }}>
            <li>Set up USDC on your payout wallet first (Profile tab), or the release can’t reach you.</li>
            <li>Deliver and mark the order delivered as usual. The buyer then releases the payment to you.</li>
            <li>Paid-order webhooks for escrow orders include <code>escrow.contractId</code>, <code>escrow.amountUsdc</code> and <code>escrow.status</code>.</li>
          </ul>
        </section>

        <section className="card stack">
          <h2 style={{ fontSize: 21 }}>Webhook</h2>
          <p>Set a URL in your app’s Integration tab. For each paid order Findigo sends:</p>
          <pre style={pre}>{`POST <your url>
content-type: application/json
x-findigo-signature: <hex HMAC-SHA256 of the raw body, keyed with your signing secret>

{ "type": "order.paid",
  "order": { "id", "listingId", "listingTitle", "buyer", "amountXlm", "note", "txHash", "paidAt" } }`}</pre>
          <p>Verify the signature before trusting the body:</p>
          <pre style={pre}>{`import { createHmac, timingSafeEqual } from "node:crypto";

function isFromFindigo(rawBody: string, signature: string, secret: string) {
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  return signature.length === expected.length &&
    timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}`}</pre>
          <p>
            For extra certainty, look up <code>txHash</code> on Horizon and check it’s a successful payment of <code>amountXlm</code> XLM to your payout wallet.
            Return any 2xx status; the delivery result shows on the order in your dashboard.
          </p>
        </section>

        <section className="card stack">
          <h2 style={{ fontSize: 21 }}>Getting listed</h2>
          <ul style={{ margin: 0, paddingLeft: 20 }}>
            <li>New apps are reviewed by Findigo before they appear. You can preview your app page and listings meanwhile.</li>
            <li>Write for people who are new to web3: plain words, what they get, how and when you deliver.</li>
            <li>Prices are in XLM. Buyers also see an estimate in USD and PHP from the Reflector price oracle.</li>
            <li>Trending is based only on purchases recorded on Stellar in the last 7 days. It can’t be bought.</li>
            <li>Only buyers with a paid order can review, once per order.</li>
          </ul>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
