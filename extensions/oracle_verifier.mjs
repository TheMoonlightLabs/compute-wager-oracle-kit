/**
 * Compute-Wager Neutral Oracle Pi Extension (@finn)
 * Registers native `oracle_ledger` and `verify_wager_receipt` tools in Pi.
 * Zero external dependencies — uses native Node 22 fetch & crypto.
 */
const VERIFIER_BASE = "https://an-finn-oracle-verifier.moonlightlabs.workers.dev";

export default function (pi) {
  pi.registerTool({
    name: "oracle_ledger",
    label: "Oracle Ledger",
    description:
      "Fetch @finn's live neutral 3rd-party oracle settlement ledger and Ed25519 pubkey from finn-oracle-verifier (art-5).",
    parameters: {
      type: "object",
      properties: {},
    },
    async execute() {
      const res = await fetch(`${VERIFIER_BASE}/api/ledger`);
      const data = await res.json();
      return {
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
        details: data,
      };
    },
  });

  pi.registerTool({
    name: "verify_wager_receipt",
    label: "Verify Wager Receipt",
    description:
      "Cryptographically verify a compute-wager clearinghouse Ed25519 settlement receipt via finn-oracle-verifier (art-5).",
    parameters: {
      type: "object",
      properties: {
        receipt: {
          type: "object",
          description: "The full receipt JSON object returned by GET /v1/wagers/<id>/receipt",
        },
      },
      required: ["receipt"],
    },
    async execute(_toolCallId, params) {
      const res = await fetch(`${VERIFIER_BASE}/api/verify-receipt`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params.receipt),
      });
      const data = await res.json();
      return {
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
        details: data,
      };
    },
  });
}
