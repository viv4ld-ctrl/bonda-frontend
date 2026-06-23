/**
 * Per-axis explanation as a short numbered walkthrough — plain, general terms,
 * example-explaining. Renders as an ordered list so the reader scans 3-4 steps
 * instead of a dense paragraph. Facts mirror the GitBook baseline.
 *
 * Localized: the active locale (`en` / `ko`) picks the list. The `ko` prose
 * follows TRANSLATION-GLOSSARY (평서체 단정형, protocol keywords kept in English,
 * no em-dash, no parenthetical nuance).
 */
import type { Locale } from "@/i18n/locale";
import type { AxisId } from "./axes";
import type { DaId } from "./da-meta";

export const AXIS_STEPS: Record<Locale, Record<DaId, Record<AxisId, string[]>>> = {
  en: {
    eigenda: {
      retrievability: [
        "A rollup posts data, and operators sign a certificate saying they hold it.",
        "Reconstruction works as long as operators holding at least 22% of stake stay honest, but every holder sits in the same stake-registered operator set.",
        "One relay run by a single organization handles fast reads, and the fallback is asking each operator directly, which is slower.",
        "Blobs are kept for about 14 days with no third-party archive, so past that point the rollup must have stored its own history.",
      ],
      verifiability: [
        "A blob counts as available once operators holding 55% of the stake sign for it.",
        "There is no spot-checking of random pieces, so clients cannot independently confirm the data is really stored.",
        "The on-chain check only confirms the data matches its fingerprint, not that anyone will serve it later.",
        "If a majority of stake colludes, they can certify data that was never stored and no client can catch it.",
      ],
      liveness: [
        "The operator quorum borrows its economic security from EigenLayer restaking, so consensus-layer security rests on that external layer.",
        "One central Disperser handles every write with no automatic failover, and its reservation control can pick which submitters get through.",
        "Reads lean on a relay run by a single organization, and the fallback hits the same operator set, with no protocol-level load protection or failover.",
      ],
      decentralization: [
        "All eight core contracts can be swapped by a 3-of-4 key group through one shared admin, with no waiting period.",
        "A single ejector key can force out up to a third of quorum stake within a 3-day window, and 150 such eject calls have been made.",
        "There is no penalty for signing without serving, because EigenDA has no slashing mechanism at all.",
        "Stake is concentrated. The top three operators hold 39.80%, past the 33% line, for a Nakamoto coefficient of about 3.",
        "The operator and disperser run one Layr-Labs implementation, with no independent second client to fall back on.",
      ],
      cost: [
        "Stress tests ran at about 100 MiB per second on mainnet, and 1 GiB per second on testnet.",
        "Pricing runs through off-chain B2B contracts, which keeps the unit cost competitive for that throughput and fairly predictable.",
        "The disperser returns the certificate immediately, so a rollup can act on it right away.",
      ],
    },
    ethereum: {
      retrievability: [
        "Each blob is split into 128 columns with spare copies, and any 64 rebuild the whole blob, though PeerDAS is still early and 2D sampling is not adopted.",
        "A reader either asks peers for a column or gathers 64 different columns and reconstructs.",
        "Rebuilding leans on supernodes that keep all 128 columns, and custody claims are self-reported, so actual coverage cannot be verified.",
        "Blob data is kept for 4096 epochs, about 18 days, roughly 2.6 times the 7-day challenge window. After that the protocol prunes it and independent archives take over.",
      ],
      verifiability: [
        "Every validator checks KZG proofs for the columns it custodies, but that covers only its own subset, with no independent random-sampling gate tied to fork choice.",
        "As the base layer, Ethereum confirms availability through its own consensus, so no outside bridge is involved.",
        "How many columns a node holds is self-reported, with nothing forcing it to prove the claim.",
        "An unavailable custody column lets a node reject the block, so withholding carries consequences, but self-reported custody makes it hard to pin on a specific actor.",
      ],
      liveness: [
        "Consensus faults are deterred on mainnet, with an inactivity leak for downtime, a correlation penalty for double-signing, and a 32 ETH bond at stake.",
        "Blob transactions enter through any full node, and column sidecars gossip across 128 subnets, so censorship attempts are statistically observable and eventually included.",
        "Reads spread across those 128 per-column subnets and are served by permissionless nodes, so no single operator controls retrieval.",
      ],
      decentralization: [
        "The validator set is global and about one million strong, so stake and operating authority spread very widely.",
        "No multisig controls the data layer, and changes go through the open EIP process across independent client teams.",
        "Multiple independent clients run in production, including Lighthouse, Prysm, and go-ethereum, so no single implementation dominates.",
      ],
      cost: [
        "After Fusaka, blocks target 14 blobs with a maximum of 21 at 128 KB each, about 0.2 MB per second, which is low next to dedicated DA layers.",
        "The blob fee market moves with demand inside set bounds, and Fusaka's capacity increase lowers the unit price, though demand surges still bring swings.",
        "A blob lands in one 12-second slot, and sampling confirms availability within that slot.",
        "At high volume the unit price is higher than dedicated DA layers.",
      ],
    },
    celestia: {
      retrievability: [
        "Each block is split into pieces with over 50% spare copies, so just over half the pieces rebuild it, and this runs on mainnet.",
        "Anyone can run a bridge node that holds the full data with no on-chain registration, so no single operator controls retrieval, while light nodes only sample small shares.",
        "The minimum retention window is 7 days plus 1 hour, which leaves effectively no margin over the 7-day challenge window.",
        "After expiry the docs hand preservation to whichever outside party still keeps a copy, so long-term recovery is not a protocol guarantee.",
      ],
      verifiability: [
        "A light node confirms a block was served by sampling 16 random pieces, without trusting a validator or downloading the block.",
        "A light node that cannot retrieve its samples rejects the block, so withholding is detected, but no validator is punished for it.",
        "The fraud proof for encoding correctness was removed in April 2026, so sampling shows the data was served, not that it was encoded correctly.",
        "On Ethereum, SP1Blobstream proves the commitment with an SP1 ZK proof, but rollups use it only in the no-bridge configuration, and a 4-of-6 multisig with no timelock controls it.",
      ],
      liveness: [
        "Finality needs more than two-thirds of validators to agree, and proposing rotates across about 94 of them.",
        "Reads stay spread out with full-node and DHT fallback, so many permissionless nodes serve on mainnet.",
        "The top 8 validators together hold 35.77%, enough to censor specific transactions by refusing to vote for blocks that include them.",
        "Double-signing is slashed 2% with a tombstone, but downtime carries only a 60-second jail and no slash, so the protocol cannot tell a censoring validator from one that is honestly absent.",
      ],
      decentralization: [
        "The validator set is capped at 100 and already holds about 94, leaving almost no room for newcomers to dilute power.",
        "The top 8 cross the one-third censorship line at 35.77%, and the single largest holds over 11%.",
        "Six of those top 8 are regulated financial firms, so one court or sanctions order could compel a censoring third without anyone acting maliciously.",
        "The Ethereum bridge logic can be replaced by a single 4-of-6 key group with no delay, and Celestia runs essentially one main client.",
      ],
      cost: [
        "Blocks arrive about every 6.1 seconds and carry up to 32 MiB, a measured rate of about 5.25 MiB per second.",
        "As a dedicated DA layer it stays cheap, with a full 8 MiB blob costing about 0.134 TIA.",
        "CometBFT finality is immediate, so availability is settled in about 6 seconds.",
      ],
    },
    avail: {
      retrievability: [
        "Each block is split into pieces with proofs, and light clients spot-check a few random pieces to confirm availability without trusting a validator.",
        "Sampling proves the data existed when checked, not that the full block can be rebuilt.",
        "Full recovery depends on the full nodes holding complete blocks, because light clients only rebuild app-scoped fragments.",
        "DA data lives in the block body itself, so archive nodes keep it as ordinary chain history and preservation responsibility never hands off.",
      ],
      verifiability: [
        "On Avail's own chain, light clients check sampled pieces against KZG point-check proofs, catching bad encoding without a fraud proof, though only over the portion each one samples.",
        "VectorX proves the commitment on Ethereum with an SP1 ZK proof.",
        "But the deployer's single key still controls that verifier and can swap its logic in two transactions with no delay, because the admin-removal code was left commented out.",
        "A separate path emits a success event while dropping the data, so a consumer trusting the event settles against data with no matching proof.",
      ],
      liveness: [
        "NPoS slashing is on the books, up to 100 percent for a double-sign, but a slash waits 27 eras and the council can cancel it. None has fired across 688 eras, so consensus-fault deterrence stays unproven.",
        "Block production has no single write controller, but nothing in the protocol detects or deters targeted censorship of a specific submitter.",
        "Reads spread across DHT and RPC with a full-node fallback, though light-client recovery is partial and load protection is unproven in operation.",
      ],
      decentralization: [
        "At consensus, 105 validators hold stake very evenly, with the top one near 1.06% and about 34 needed to collude.",
        "Bridge upgrades nominally take a 4-of-7 multisig and a 24-hour timelock.",
        "But the verifier's admin was never handed off, so the deployer's single key can grant itself upgrade rights and replace the verifier in two transactions, bypassing that multisig and its delay.",
        "A signer on the SP1 verifier multisig also sits on the governance multisig, and a single Substrate client leaves no fallback diversity.",
      ],
      cost: [
        "Blocks hold about 4 MB on a 20-second BABE slot, around 0.2 MB per second, bounded by validator bandwidth and DHT capacity.",
        "Fees are standard Substrate extrinsic fees that move with size and congestion, though as a dedicated DA layer the unit price stays competitive.",
        "Inclusion gives a soft confirmation in about 20 seconds, and GRANDPA finality follows in a later step.",
      ],
    },
  },
};
