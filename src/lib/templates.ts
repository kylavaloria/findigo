import type { ServiceDefinition } from "./service-contract";

/** Starting points for the developer portal's service editor, one per connector type. */
export const TEMPLATES: Record<"rest" | "mcp" | "hosted", ServiceDefinition> = {
  rest: {
    name: "My service",
    category: "Payments",
    summary: "One line about what people can do.",
    description: "",
    config: {},
    actions: [
      {
        key: "create",
        name: "Create",
        description: "What this action does.",
        inputs: [{ key: "amount", label: "Amount", type: "number", required: true }],
        connector: {
          type: "rest",
          baseUrl: "https://api.example.com",
          authHeader: "x-api-key",
          prepare: { method: "POST", path: "/things", body: { signer: "{{user.wallet}}", amount: "{{input.amount}}" }, xdrPath: "unsignedTransaction" },
          submit: { method: "POST", path: "/send", body: { signedXdr: "{{signedXdr}}" }, referencePath: "id", statusPath: "status", txHashPath: "hash" },
          status: { method: "GET", path: "/things/{{reference}}", statusPath: "status" },
        },
      },
    ],
  },
  mcp: {
    name: "My service",
    category: "Other",
    summary: "One line about what people can do.",
    description: "",
    config: {},
    actions: [
      {
        key: "run",
        name: "Run",
        description: "Tools return { xdr?, reference?, status?, txHash?, note? }.",
        inputs: [{ key: "note", label: "Note", type: "text", required: false }],
        connector: {
          type: "mcp",
          url: "https://example.com/mcp",
          tools: { prepare: "build", submit: "submit", status: "status" },
          args: { prepare: { from: "{{user.wallet}}", note: "{{input.note}}" }, submit: { signedXdr: "{{signedXdr}}" }, status: { reference: "{{reference}}" } },
        },
      },
    ],
  },
  hosted: {
    name: "My service",
    category: "Agreements",
    summary: "One line about what people can do.",
    description: "",
    config: {},
    actions: [
      {
        key: "open",
        name: "Open",
        description: "People finish on your site, then paste back the link or id they got.",
        inputs: [],
        connector: { type: "hosted", url: "https://example.com/start", returnLabel: "Paste the link you got", referencePattern: "([0-9a-f]{64})" },
      },
    ],
  },
};
