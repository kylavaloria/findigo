import type { ServiceDefinition } from "./service-contract";

/**
 * The launch catalogue. Signcerely and Trustless Work are independent apps,
 * reached through their own public interfaces (Signcerely's website and
 * Soroban contract, Trustless Work's REST API). Findigo Pay is Findigo's own
 * payment service, reached over MCP like any partner's MCP server.
 */

export const SIGNCERELY_CONTRACT = "CDS3E7DNMFRC6XOJXK3F5ID32Y36RGR3PAXKZOR3NC3AYSERIO2XQ4ZV";

/** Testnet USDC issuer (Circle), the asset Trustless Work escrows hold here. */
export const USDC_TESTNET_ISSUER = "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";

export type Seed = {
  provider: { slug: string; name: string; description: string; website: string; kind: "partner" | "first_party" };
  services: { slug: string; definition: ServiceDefinition }[];
};

export const SEEDS: Seed[] = [
  {
    provider: {
      slug: "signcerely",
      name: "Signcerely",
      description: "Sign documents with a Stellar wallet. Every signature and the final signed copy are recorded on Stellar, and anyone can verify a copy.",
      website: "https://signcerely.site",
      kind: "partner",
    },
    services: [
      {
        slug: "sign-documents",
        definition: {
          name: "Sign documents",
          category: "Agreements",
          summary: "Send a PDF for signing and track it until everyone has signed.",
          description:
            "Upload the document on Signcerely and invite the other party. When you’re done, paste the document’s verify link here and Findigo reads its status straight from Signcerely’s contract on Stellar.",
          config: {},
          actions: [
            {
              key: "send_for_signing",
              name: "Send a document for signing",
              description: "Opens Signcerely in a new tab. Come back with the verify link (signcerely.site/v/…).",
              inputs: [],
              connector: {
                type: "hosted",
                url: "https://signcerely.site/documents/new",
                returnLabel: "Paste the document’s verify link (signcerely.site/v/…)",
                referencePattern: "([0-9a-fA-F]{64})",
                sorobanStatus: {
                  contractId: SIGNCERELY_CONTRACT,
                  fn: "get_document",
                  args: [{ type: "bytes32", value: "{{reference}}" }],
                  statusPath: "status",
                  statusMap: { "0": "pending", "1": "succeeded", "2": "failed", "3": "failed" },
                },
              },
            },
          ],
        },
      },
    ],
  },
  {
    provider: {
      slug: "trustless-work",
      name: "Trustless Work",
      description: "Escrow infrastructure on Stellar: funds sit in a Soroban escrow contract until the agreed conditions are met.",
      website: "https://www.trustlesswork.com",
      kind: "partner",
    },
    services: [
      {
        slug: "escrow",
        definition: {
          name: "Escrow",
          category: "Escrow & Deposits",
          summary: "Hold a deposit or down payment in an escrow contract instead of someone’s account.",
          description:
            "Creates a single-release escrow with you as the approver and the other party as the receiver, then lets you fund it in testnet USDC. You approve each step in your own wallet.",
          config: { usdcIssuer: USDC_TESTNET_ISSUER },
          actions: [
            {
              key: "create_escrow",
              name: "Create an escrow",
              description: "Deploys a new escrow contract on Stellar.",
              inputs: [
                { key: "title", label: "What it’s for", type: "text", required: true, placeholder: "Security deposit: Room 4B" },
                { key: "receiver", label: "Who receives it when released", type: "address", required: true, placeholder: "G…" },
                { key: "amount", label: "Amount (USDC)", type: "number", required: true, placeholder: "50" },
              ],
              connector: {
                type: "rest",
                baseUrl: "https://dev.api.trustlesswork.com",
                authHeader: "x-api-key",
                prepare: {
                  method: "POST",
                  path: "/deployer/single-release",
                  body: {
                    signer: "{{user.wallet}}",
                    engagementId: "findigo-{{run.id}}",
                    title: "{{input.title}}",
                    description: "Created through Findigo",
                    roles: {
                      approver: "{{user.wallet}}",
                      serviceProvider: "{{input.receiver}}",
                      platformAddress: "{{user.wallet}}",
                      releaseSigner: "{{user.wallet}}",
                      disputeResolver: "{{user.wallet}}",
                      receiver: "{{input.receiver}}",
                    },
                    amount: "{{input.amount}}",
                    platformFee: 0,
                    milestones: [{ description: "{{input.title}}" }],
                    trustline: { address: "{{config.usdcIssuer}}", symbol: "USDC" },
                  },
                  xdrPath: "unsignedTransaction",
                },
                submit: { method: "POST", path: "/helper/send-transaction", body: { signedXdr: "{{signedXdr}}" }, referencePath: "contractId", statusPath: "status" },
                status: { method: "GET", path: "/escrow/single-release/get-escrow?contractId={{reference}}&signer={{user.wallet}}" },
              },
            },
            {
              key: "fund_escrow",
              name: "Fund an escrow",
              description: "Moves the amount from your wallet into the escrow. Needs a USDC trustline and testnet USDC.",
              inputs: [
                { key: "escrowId", label: "Escrow contract (C…)", type: "text", required: true, placeholder: "C…" },
                { key: "amount", label: "Amount (USDC)", type: "number", required: true },
              ],
              connector: {
                type: "rest",
                baseUrl: "https://dev.api.trustlesswork.com",
                authHeader: "x-api-key",
                prepare: {
                  method: "POST",
                  path: "/escrow/single-release/fund-escrow",
                  body: { contractId: "{{input.escrowId}}", signer: "{{user.wallet}}", amount: "{{input.amount}}" },
                  xdrPath: "unsignedTransaction",
                },
                submit: { method: "POST", path: "/helper/send-transaction", body: { signedXdr: "{{signedXdr}}" }, statusPath: "status" },
              },
            },
          ],
        },
      },
    ],
  },
  {
    provider: {
      slug: "findigo",
      name: "Findigo Pay",
      description: "Findigo’s own payment service: XLM payments on Stellar, priced in USD and PHP with the Reflector oracle.",
      website: "",
      kind: "first_party",
    },
    services: [
      {
        slug: "payments",
        definition: {
          name: "Send a payment",
          category: "Payments",
          summary: "Pay anyone with a Stellar address in XLM, with a receipt on Stellar.",
          description: "Shows the amount in USD and PHP using Reflector’s price oracle before you approve.",
          config: {},
          actions: [
            {
              key: "send",
              name: "Send XLM",
              description: "You approve the payment in your wallet; it settles in seconds.",
              inputs: [
                { key: "to", label: "Recipient’s Stellar address", type: "address", required: true, placeholder: "G…" },
                { key: "amount", label: "Amount (XLM)", type: "number", required: true, placeholder: "10" },
                { key: "memo", label: "Note", type: "text", required: false, placeholder: "Rent for January" },
              ],
              connector: {
                type: "mcp",
                url: "https://self/api/mcp/pay",
                tools: { prepare: "build_payment", submit: "submit_payment", status: "get_payment" },
                args: {
                  prepare: { from: "{{user.wallet}}", to: "{{input.to}}", amount: "{{input.amount}}", memo: "{{input.memo}}" },
                  submit: { signedXdr: "{{signedXdr}}" },
                  status: { reference: "{{reference}}" },
                },
              },
            },
          ],
        },
      },
    ],
  },
];
