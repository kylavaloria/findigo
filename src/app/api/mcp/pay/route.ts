import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";
import { buildPayment, explorerTx, paymentStatus, submitSigned, xlmPrice } from "@/lib/stellar";

/**
 * Findigo Pay: a first-party provider reached over MCP, like any partner's MCP
 * server would be. Its tools return the service contract's result shape:
 * { xdr?, reference?, status?, txHash?, note? }.
 */

const address = z.string().regex(/^G[A-Z2-7]{55}$/, "A Stellar address starts with G and has 56 characters.");

function result(value: Record<string, unknown>) {
  return { content: [{ type: "text" as const, text: JSON.stringify(value) }], structuredContent: value };
}

function failure(message: string) {
  return { content: [{ type: "text" as const, text: message }], isError: true };
}

function server() {
  const s = new McpServer({ name: "findigo-pay", version: "0.1.0" });

  s.registerTool(
    "build_payment",
    {
      title: "Build an XLM payment",
      description: "Builds an unsigned XLM payment for the sender's wallet to approve.",
      inputSchema: { from: address, to: address, amount: z.coerce.number().positive().max(1_000_000), memo: z.string().max(28).optional() },
    },
    async ({ from, to, amount, memo }) => {
      if (from === to) return failure("You can’t pay yourself.");
      try {
        const price = await xlmPrice();
        const xdr = await buildPayment({ from, to, amount, memo });
        const worth = price ? ` (about $${(amount * price.usd).toFixed(2)}${price.php ? ` / ₱${(amount * price.php).toFixed(2)}` : ""} at Reflector’s price)` : "";
        return result({ xdr, note: `Pay ${amount} XLM${worth}.` });
      } catch (e) {
        const msg = e instanceof Error ? e.message : "";
        return failure(/Not Found|404/i.test(msg) ? "Your wallet isn’t on the network yet. Add free test XLM first." : "Couldn’t build the payment.");
      }
    },
  );

  s.registerTool(
    "submit_payment",
    {
      title: "Send a signed payment",
      description: "Submits the wallet-signed payment to Stellar.",
      inputSchema: { signedXdr: z.string().min(20).max(20_000) },
    },
    async ({ signedXdr }) => {
      try {
        const { hash } = await submitSigned(signedXdr);
        return result({ status: "succeeded", reference: hash, txHash: hash, note: explorerTx(hash) });
      } catch (e) {
        return failure(e instanceof Error ? e.message : "Stellar rejected the payment.");
      }
    },
  );

  s.registerTool(
    "get_payment",
    {
      title: "Payment status",
      description: "Looks up a payment by its transaction hash.",
      inputSchema: { reference: z.string().regex(/^[0-9a-f]{64}$/) },
    },
    async ({ reference }) => result({ status: await paymentStatus(reference), reference, txHash: reference }),
  );

  s.registerTool(
    "xlm_price",
    { title: "XLM price", description: "XLM in USD and PHP from the Reflector oracle.", inputSchema: {} },
    async () => {
      const p = await xlmPrice();
      return p ? result({ status: "succeeded", ...p }) : failure("The price oracle didn’t answer.");
    },
  );

  return s;
}

async function handle(request: Request): Promise<Response> {
  // Stateless: a fresh server per request, so it works on serverless hosting.
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server().connect(transport);
  return transport.handleRequest(request);
}

export const POST = handle;
export const GET = handle;
export const DELETE = handle;
