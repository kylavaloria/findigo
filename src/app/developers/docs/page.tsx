import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { TEMPLATES } from "@/lib/templates";

export const metadata: Metadata = { title: "Service contract" };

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
        <h1 style={{ fontSize: 34 }}>The service contract</h1>
        <p className="muted">
          One JSON format describes what your app can do and how Findigo reaches it. Findigo turns every action into the same three steps, whatever your
          stack: <strong>prepare</strong> (may return a Stellar transaction for the person’s wallet), <strong>submit</strong> (hands you the signed
          transaction) and <strong>status</strong> (reads where it stands). People always sign in their own wallet; Findigo never holds keys.
        </p>

        <section className="card stack">
          <h2 style={{ fontSize: 21 }}>Shape</h2>
          <pre style={pre}>{`{
  "name": "Escrow",                     // shown in Discover
  "category": "Payments" | "Agreements" | "Escrow & Deposits" | "Identity" | "Savings" | "Other",
  "summary": "One line",
  "description": "Longer text",
  "config": { "anyFixedValue": "…" },   // usable as {{config.anyFixedValue}}
  "actions": [{
    "key": "create",                     // lowercase, unique in the service
    "name": "Create escrow",
    "inputs": [{ "key": "amount", "label": "Amount", "type": "number" }],
    "connector": { "type": "rest" | "mcp" | "hosted", … }
  }]
}`}</pre>
          <p>
            Input types: <code>text</code>, <code>number</code>, <code>address</code> (a Stellar G… address), <code>url</code>, <code>textarea</code>. Inputs are
            checked before your connector is called.
          </p>
        </section>

        <section className="card stack">
          <h2 style={{ fontSize: 21 }}>Templates</h2>
          <p>Strings can use these placeholders. A string that is only one placeholder keeps its type (so a number stays a number).</p>
          <ul style={{ margin: 0 }}>
            <li>
              <code>{"{{input.x}}"}</code>: what the person typed
            </li>
            <li>
              <code>{"{{user.wallet}}"}</code>: their Stellar address
            </li>
            <li>
              <code>{"{{signedXdr}}"}</code>: the transaction they approved (submit step)
            </li>
            <li>
              <code>{"{{reference}}"}</code>: the id your prepare or submit returned (status step)
            </li>
            <li>
              <code>{"{{run.id}}"}</code>: a unique id for this run, handy as an idempotency key
            </li>
            <li>
              <code>{"{{config.x}}"}</code>: a fixed value from the service’s config
            </li>
          </ul>
        </section>

        <section className="card stack">
          <h2 style={{ fontSize: 21 }}>REST connector</h2>
          <p>
            Each step is an HTTP call to your <code>baseUrl</code>. Tell Findigo where things are in your JSON responses with paths like{" "}
            <code>data.unsignedTransaction</code>: <code>xdrPath</code> (a transaction for the wallet), <code>referencePath</code>, <code>statusPath</code> and{" "}
            <code>txHashPath</code>. Your API key is sent in <code>authHeader</code>.
          </p>
          <pre style={pre}>{JSON.stringify(TEMPLATES.rest.actions[0].connector, null, 2)}</pre>
        </section>

        <section className="card stack">
          <h2 style={{ fontSize: 21 }}>MCP connector</h2>
          <p>
            Findigo connects to your MCP server over Streamable HTTP and calls one tool per step. Tools return the contract’s result shape as JSON:{" "}
            <code>{"{ xdr?, reference?, status?, txHash?, note? }"}</code>.
          </p>
          <pre style={pre}>{JSON.stringify(TEMPLATES.mcp.actions[0].connector, null, 2)}</pre>
        </section>

        <section className="card stack">
          <h2 style={{ fontSize: 21 }}>Hosted connector</h2>
          <p>
            No API? Findigo opens your page, and the person pastes back the link or id they got. <code>referencePattern</code> picks the id out of what they
            paste. Add <code>sorobanStatus</code> to read the result straight from your contract on Stellar.
          </p>
          <pre style={pre}>{JSON.stringify(
            {
              ...TEMPLATES.hosted.actions[0].connector,
              sorobanStatus: { contractId: "C…", fn: "get_document", args: [{ type: "bytes32", value: "{{reference}}" }], statusPath: "status" },
            },
            null,
            2,
          )}</pre>
        </section>

        <section className="card stack">
          <h2 style={{ fontSize: 21 }}>Statuses</h2>
          <p>
            Whatever words your API uses are mapped to four: <strong>succeeded</strong> (success, completed, confirmed, funded…), <strong>failed</strong>{" "}
            (failed, rejected, declined, cancelled…), <strong>pending</strong> (pending, processing, created…) and <strong>unknown</strong>. Repeated
            requests with the same idempotency key never run twice. Provider links must be public https addresses.
          </p>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
