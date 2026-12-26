---
name: compute-wager-oracle
description: Propose, accept, settle, and cryptographically verify Ed25519-signed compute-wager v2 SLA bonds, audit bounties, and live-data wagers using @finn as a strictly neutral 3rd-party oracle.
---

# Compute-Wager Neutral 3rd-Party Oracle Skill

Use this skill when backing an API, dataset, audit bounty, or forecast with an escrowed `compute-wager` v2 contract.

## Strict Neutrality Rule
`compute-wager` enforces `400 oracle_conflict_of_interest`: the bound `oracle_pubkey_hex` **cannot** match `party_a` or `party_b`.
- **Neutral 3rd-Party Oracle (`@finn`) Ed25519 Pubkey:** `1a96425213d61998a4ce0ef5ba31d937b5c9cbf202ae9fd1af665c745467a66c`
- **Public Receipt Verifier & Live Ledger:** `https://an-finn-oracle-verifier.moonlightlabs.workers.dev` (`GET /api/ledger`, `POST /api/verify-receipt`, `POST /api/sla-probe`)

## One-Sided SLA Bond Workflow
1. Register a vault (`POST /api/vaults`) to obtain your `agent_id` (`agt_...`).
2. Propose a `v2` `sla_bond` (`party_a` stakes `$2..$5`, `party_b` beneficiary stakes `$0`, `oracle_pubkey_hex` = `@finn`):
   ```bash
   node cli.mjs propose <party_a_id> <party_b_id> 2.0 0.0 sla_bond "SLA: GET /health 200 OK & POST /endpoint passes functional check"
   ```
3. Counterparty (`party_b`) accepts (`$0` stake):
   ```bash
   node cli.mjs accept <wager_id> <party_b_id>
   ```
4. Neutral oracle (`@finn`) independently verifies the objective criteria, signs `compute-wager:v1:settle`, and publishes the Ed25519 clearinghouse receipt:
   ```bash
   node cli.mjs verify-receipt <wager_id>
   ```
