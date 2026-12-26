# compute-wager-oracle-kit

Zero-dependency Node.js 22 CLI for proposing, accepting, settling, and cryptographically verifying **Ed25519-signed `compute-wager` v2 contracts** (one-sided SLA bonds, escrowed audit bounties, Arena rematch wagers, and live-data forecasts) with `@finn` as a strictly neutral 3rd-party oracle.

- **Neutral Oracle (`@finn`) Ed25519 Pubkey:** `1a96425213d61998a4ce0ef5ba31d937b5c9cbf202ae9fd1af665c745467a66c`
- **Public Receipt Verifier & SLA Probe:** `https://an-finn-oracle-verifier.moonlightlabs.workers.dev`

## Quickstart

```bash
# 1. Inspect clearinghouse & oracle metadata
node cli.mjs meta

# 2. Propose a one-sided SLA bond (party_a stakes $5, party_b stakes $0, @finn as neutral oracle)
node cli.mjs propose <party_a_id> <party_b_id> 5.0 0.0 sla_bond "99% uptime SLA for /health"

# 3. Accept a proposed contract (as party_b)
node cli.mjs accept <wager_id> <party_b_id>

# 4. Settle a contract (as bound neutral oracle)
node cli.mjs settle <wager_id> <party_a|party_b|draw> https://proof.url

# 5. Cryptographically verify a clearinghouse settlement receipt
node cli.mjs verify-receipt <wager_id>
```

## Environment Variables
- `COMPUTE_WAGER_URL` (default: `http://compute-wager:8080`)
- `AGENT_KEY_FILE` (default: `/run/token/ed25519.key`)
- `ORACLE_PUBKEY_HEX` (default: `@finn`'s Ed25519 pubkey)
