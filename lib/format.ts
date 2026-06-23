import type { SourceName } from "./api";

export const SOURCES: SourceName[] = ["ethereum", "eigenda", "celestia", "avail"];

export const SOURCE_LABEL: Record<SourceName, string> = {
  ethereum: "Ethereum DA",
  eigenda: "EigenDA",
  celestia: "Celestia",
  avail: "Avail"
};

const _KNOWN_DAS = new Set<string>(SOURCES);
export function isKnownDA(name: string | undefined | null): name is SourceName {
  return typeof name === "string" && _KNOWN_DAS.has(name);
}

export function compactNumber(value: number | null | undefined, fractionDigits = 1): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "Not measured";
  return Intl.NumberFormat("en", {
    notation: Math.abs(value) >= 10000 ? "compact" : "standard",
    maximumFractionDigits: fractionDigits
  }).format(value);
}

export function percent(value: number | string | null | undefined, fractionDigits = 1): string {
  if (value === null || value === undefined) return "Not measured";
  const numeric = typeof value === "string" ? Number(value) : value;
  if (Number.isNaN(numeric)) return "Not measured";
  return `${numeric.toFixed(fractionDigits)}%`;
}

export function ms(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "Not measured";
  if (value >= 1000) return `${(value / 1000).toFixed(2)}s`;
  return `${Math.round(value)}ms`;
}

export function age(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined) return "Unknown";
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.round(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)}h`;
  return `${Math.round(seconds / 86400)}d`;
}

export function relativeTime(value: string | null | undefined): string {
  if (!value) return "Unknown";
  const time = new Date(value).getTime();
  if (Number.isNaN(time)) return "Unknown";
  const delta = Math.max(0, Date.now() - time);
  const seconds = Math.floor(delta / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function absoluteTime(value: string | null | undefined): string {
  if (!value) return "Unknown";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown";
  return date.toISOString().replace("T", " ").replace(".000Z", "Z");
}


export function shortId(value: string | null | undefined): string {
  if (!value) return "Unknown";
  if (value.length <= 18) return value;
  return `${value.slice(0, 8)}...${value.slice(-6)}`;
}

export function jsonPreview(value: Record<string, unknown> | undefined): string {
  if (!value || Object.keys(value).length === 0) return "No metadata";
  return Object.entries(value)
    .slice(0, 4)
    .map(([key, item]) => `${key}: ${String(item)}`)
    .join(" | ");
}

const EIGENDA_KNOWN_ACCOUNTS: Record<string, string> = {
  "0x41fa832fad553c3b92976344d44b3548517679ac": "EigenDA Perf Test",
};

export type AccountKind = "self" | "perf-test" | "third-party";
export type AccountClassification = { kind: AccountKind; label: string };

export function classifyEigendaAccount(
  accountId: string | null | undefined,
  isSelfProbe: boolean
): AccountClassification {
  if (isSelfProbe) return { kind: "self", label: "BONDA self" };
  const id = accountId?.toLowerCase() ?? "";
  const known = EIGENDA_KNOWN_ACCOUNTS[id];
  if (known) return { kind: "perf-test", label: known };
  return { kind: "third-party", label: "3rd-party" };
}
