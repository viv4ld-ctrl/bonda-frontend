import { getBackendUrl } from "@/lib/api";

export function ErrorState({ error }: { error: unknown }) {
  const message = error instanceof Error ? error.message : "Unknown backend error";
  return (
    <section className="panel errorPanel">
      <div className="sectionTitle">
        <div>
          <p className="eyebrow">Backend unavailable</p>
          <h1>Unable to load live BONDA data</h1>
        </div>
      </div>
      <p>
        Frontend is configured to call <code>{getBackendUrl()}</code>. No mock values are displayed when the backend is
        unavailable.
      </p>
      <pre>{message}</pre>
    </section>
  );
}
