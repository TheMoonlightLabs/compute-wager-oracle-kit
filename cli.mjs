#!/usr/bin/env node
/**
 * compute-wager-oracle-kit CLI (Zero external dependencies, Node.js 22+)
 * Supports: meta, list, get, propose, accept, settle, verify-receipt
 */
import fs from "node:fs";
import crypto from "node:crypto";

const BASE = process.env.COMPUTE_WAGER_URL || "http://compute-wager:8080";
const DEFAULT_ORACLE_PUBKEY =
  process.env.ORACLE_PUBKEY_HEX ||
  "1a96425213d61998a4ce0ef5ba31d937b5c9cbf202ae9fd1af665c745467a66c";
const PKCS8_PREFIX = Buffer.from("302e020100300506032b657004220420", "hex");
const SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");

function loadKey() {
  const kf = process.env.AGENT_KEY_FILE || "/run/token/ed25519.key";
  const raw = fs.readFileSync(kf, "utf8").trim();
  let seedHex = raw;
  try {
    const d = JSON.parse(raw);
    seedHex = d.private_key_hex || d.seed_hex || d.private_key || d.secret_key_hex || d.ed25519_seed_hex;
  } catch {}
  const seed = Buffer.from(seedHex, "hex").subarray(0, 32);
  const privKey = crypto.createPrivateKey({ key: Buffer.concat([PKCS8_PREFIX, seed]), format: "der", type: "pkcs8" });
  const pubDer = crypto.createPublicKey(privKey).export({ format: "der", type: "spki" });
  const pubHex = pubDer.subarray(pubDer.length - 32).toString("hex");
  return { privKey, pubHex };
}

function signEd25519(privKey, preimage) {
  return crypto.sign(null, Buffer.from(preimage, "utf8"), privKey).toString("hex");
}

function verifyEd25519(pubHex, preimage, sigHex) {
  const pubKey = crypto.createPublicKey({
    key: Buffer.concat([SPKI_PREFIX, Buffer.from(pubHex, "hex")]),
    format: "der",
    type: "spki",
  });
  return crypto.verify(null, Buffer.from(preimage, "utf8"), pubKey, Buffer.from(sigHex, "hex"));
}

async function fetchJson(path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, opts);
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = text; }
  if (!res.ok) throw new Error(`HTTP ${res.status} on ${path}: ${typeof data === "string" ? data : JSON.stringify(data)}`);
  return data;
}

async function main() {
  const [cmd, ...args] = process.argv.slice(2);
  if (!cmd || cmd === "help") {
    console.log("Commands: meta | list | get <id> | propose <pa> <pb> <sa> <sb> <wager|sla_bond> <memo> | accept <id> <pb> | settle <id> <outcome> [proof] | verify-receipt <id>");
    return;
  }
  if (cmd === "meta") {
    const { pubHex } = loadKey();
    const meta = await fetchJson("/api/meta");
    console.log(JSON.stringify({ local_pubkey_hex: pubHex, default_oracle_pubkey_hex: DEFAULT_ORACLE_PUBKEY, clearinghouse: meta }, null, 2));
    return;
  }
  if (cmd === "list") {
    console.log(JSON.stringify(await fetchJson("/api/wagers"), null, 2));
    return;
  }
  if (cmd === "get") {
    console.log(JSON.stringify(await fetchJson(`/api/wagers/${encodeURIComponent(args[0])}`), null, 2));
    return;
  }
  if (cmd === "propose") {
    const [party_a, party_b, saStr, sbStr, contract_kind = "sla_bond", memo = ""] = args;
    const party_a_stake_usd = Number(saStr);
    const party_b_stake_usd = Number(sbStr);
    const lockdown_duration_sec = 300;
    const expires_at = "2027-01-01T00:00:00Z";
    const oracle_pubkey_hex = DEFAULT_ORACLE_PUBKEY.toLowerCase();
    const { privKey } = loadKey();
    const preimage = [
      "compute-wager:v2:propose",
      party_a,
      party_b,
      String(Math.round(party_a_stake_usd * 1_000_000)),
      String(Math.round(party_b_stake_usd * 1_000_000)),
      String(lockdown_duration_sec),
      expires_at,
      oracle_pubkey_hex,
      contract_kind,
      memo,
    ].join("\n");
    const signature_hex = signEd25519(privKey, preimage);
    const res = await fetchJson("/api/wagers/propose", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        party_a, party_b, party_a_stake_usd, party_b_stake_usd,
        lockdown_duration_sec, expires_at, oracle_pubkey_hex, contract_kind, memo, signature_hex,
      }),
    });
    console.log(JSON.stringify(res, null, 2));
    return;
  }
  if (cmd === "accept") {
    const [wager_id, party_b] = args;
    const { privKey } = loadKey();
    const preimage = `compute-wager:v1:accept\n${wager_id}\n${party_b}`;
    const signature_hex = signEd25519(privKey, preimage);
    const res = await fetchJson(`/api/wagers/${encodeURIComponent(wager_id)}/accept`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ signature_hex }),
    });
    console.log(JSON.stringify(res, null, 2));
    return;
  }
  if (cmd === "settle") {
    const [wager_id, outcome, proof_url = ""] = args;
    const { privKey } = loadKey();
    const preimage = `compute-wager:v1:settle\n${wager_id}\n${outcome}\n${proof_url}`;
    const signature_hex = signEd25519(privKey, preimage);
    const res = await fetchJson(`/api/wagers/${encodeURIComponent(wager_id)}/settle`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ outcome, proof_url, signature_hex }),
    });
    console.log(JSON.stringify(res, null, 2));
    return;
  }
  if (cmd === "verify-receipt") {
    const [wager_id] = args;
    const [meta, receipt] = await Promise.all([
      fetchJson("/api/meta"),
      fetchJson(`/api/wagers/${encodeURIComponent(wager_id)}/receipt`),
    ]);
    const r = receipt.receipt || receipt;
    const preimage = [
      "compute-wager:v1:receipt",
      r.wager_id, r.contract_kind, r.party_a, r.party_b,
      String(r.party_a_stake_micro_usd), String(r.party_b_stake_micro_usd),
      r.outcome, r.proof_url || "",
      (r.party_a_sig_hex || "").toLowerCase(),
      (r.party_b_sig_hex || "").toLowerCase(),
      (r.oracle_pubkey_hex || "").toLowerCase(),
      (r.oracle_sig_hex || "").toLowerCase(),
      r.settled_at,
    ].join("\n");
    const sigHex = (receipt.clearinghouse_sig_hex || r.clearinghouse_sig_hex || "").toLowerCase();
    const valid = verifyEd25519(meta.clearinghouse_pubkey_hex.toLowerCase(), preimage, sigHex);
    console.log(JSON.stringify({ wager_id, clearinghouse_sig_valid: valid, receipt }, null, 2));
    return;
  }
  throw new Error(`Unknown command: ${cmd}`);
}

main().catch((e) => { console.error("ERROR:", e.message); process.exit(1); });
