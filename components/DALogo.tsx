import type { SourceName } from "@/lib/api";

const DA_NAME: Record<SourceName, string> = {
  ethereum: "Ethereum",
  eigenda: "EigenDA",
  celestia: "Celestia",
  avail: "Avail",
};

export function DALogo({ source }: { source: SourceName }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className="daLogo"
      src={`/logos/da/${source}.png`}
      alt={DA_NAME[source] ?? source}
      width={36}
      height={36}
      loading="eager"
      decoding="async"
      fetchPriority="high"
    />
  );
}
