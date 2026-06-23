/**
 * Reverse mapping: SID → DFD node(s).
 *
 * The DFD data files export `L1_NODE_THREATS` as `Record<nodeId, NodeThreatInfo[]>`.
 * We invert that to `Record<SID, { nodeId, nodeLabel }[]>` so each ThreatCard
 * can show which DFD entity it maps to.
 */

import type { NodeThreatInfo, DfdSchema } from "@/lib/eigenda-dfd-data";
import { L1_NODE_THREATS, EIGENDA_DFD } from "@/lib/eigenda-dfd-data";
import { ETHEREUM_L1_NODE_THREATS, ETHEREUM_DFD } from "@/lib/ethereum-dfd-data";

export type DfdNodeRef = { nodeId: string; nodeLabel: string };

/**
 * Build a label lookup from the L1 diagram's nodes: nodeId → sublabel.
 */
function buildNodeLabels(dfd: DfdSchema): Record<string, string> {
  const labels: Record<string, string> = {};
  const l1 = dfd.diagrams.find((d) => d.level === "L1");
  if (!l1) return labels;
  for (const node of l1.nodes) {
    labels[node.id] = node.sublabel ?? node.label;
  }
  return labels;
}

/**
 * Invert a nodeId→threats[] map into SID→DfdNodeRef[].
 */
function invertNodeThreats(
  nodeThreats: Record<string, NodeThreatInfo[]>,
  nodeLabels: Record<string, string>,
): Record<string, DfdNodeRef[]> {
  const out: Record<string, DfdNodeRef[]> = {};
  for (const [nodeId, threats] of Object.entries(nodeThreats)) {
    for (const t of threats) {
      const sid = t.id;
      if (!out[sid]) out[sid] = [];
      out[sid].push({
        nodeId,
        nodeLabel: nodeLabels[nodeId] ?? nodeId,
      });
    }
  }
  return out;
}

// Pre-compute per DA
const EIGENDA_LABELS = buildNodeLabels(EIGENDA_DFD);
const ETHEREUM_LABELS = buildNodeLabels(ETHEREUM_DFD);

const EIGENDA_SID_NODES = invertNodeThreats(L1_NODE_THREATS, EIGENDA_LABELS);
const ETHEREUM_SID_NODES = invertNodeThreats(ETHEREUM_L1_NODE_THREATS, ETHEREUM_LABELS);

/**
 * Get the DFD node references for a given DA + SID.
 * Returns an empty array if the DA has no node-threat mapping or the SID isn't mapped.
 */
export function sidToNodes(da: string, sid: string): DfdNodeRef[] {
  if (da === "eigenda") return EIGENDA_SID_NODES[sid] ?? [];
  if (da === "ethereum") return ETHEREUM_SID_NODES[sid] ?? [];
  return [];
}

/**
 * Get the full SID→nodes map for a DA.
 * Useful when the caller needs to iterate all mappings at once.
 */
export function sidNodeMap(da: string): Record<string, DfdNodeRef[]> {
  if (da === "eigenda") return EIGENDA_SID_NODES;
  if (da === "ethereum") return ETHEREUM_SID_NODES;
  return {};
}
