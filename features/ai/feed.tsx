"use client";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
type Feed = {
  report: { cycle: number; headline: string; highlights: string[] } | null;
  deliveries: {
    seq: number;
    cycle: number;
    innings: number;
    overs: string;
    outcome: string;
    text: string;
    ai: boolean;
  }[];
};
function marker(outcome: string) {
  if (outcome === "W") return "rounded-full bg-danger text-white";
  if (outcome === "6") return "rounded-lg bg-accent";
  if (outcome === "4") return "rounded-lg bg-tint text-accent-deep";
  if (outcome === "Wd" || outcome === "Nb")
    return "rounded-full border border-dashed border-muted text-muted";
  if (outcome === "0")
    return "rounded-full border border-line bg-canvas text-muted";
  return "rounded-full border border-[#cfc5bb]";
}

export function Feed() {
  const { data, isError, refetch } = useQuery({
    queryKey: ["commentary"],
    queryFn: () => api<Feed>("commentary"),
    refetchInterval: 2500,
  });
  const latestCycle = data?.deliveries[0]?.cycle;
  return (
    <section id="feed" className="card scroll-mt-6">
      <h2>Ball by ball</h2>
      {isError ? (
        <>
          <p className="text-muted">Commentary did not load.</p>
          <Button variant="outline" onClick={() => void refetch()}>
            Retry commentary
          </Button>
        </>
      ) : !data ? (
        <div className="skeleton" />
      ) : !data.deliveries.length ? (
        <p className="text-muted">Waiting for play.</p>
      ) : (
        <ol className="max-h-112 divide-y divide-line overflow-auto">
          {data.deliveries.map((b) => (
            <li key={b.seq} className="flex items-center gap-3 py-3 text-sm">
              <small className="w-16 shrink-0 text-sm text-muted">
                {b.cycle !== latestCycle && <>M{b.cycle} </>}
                {b.innings === 1 ? "MUM" : "CHE"} {b.overs}
              </small>
              <b
                className={
                  "grid size-8 shrink-0 place-items-center text-xs font-semibold " +
                  marker(b.outcome)
                }
              >
                {b.outcome}
              </b>
              <span className="min-w-0">{b.text}</span>
              {b.ai && (
                <small
                  title="Line chosen by AI"
                  className="ml-auto rounded-full bg-tint px-2 py-0.5 text-xs font-semibold text-accent-deep"
                >
                  AI
                </small>
              )}
            </li>
          ))}
        </ol>
      )}
      {data?.report && (
        <div className="grid gap-3 rounded-2xl bg-tint p-4 text-sm">
          <h3 className="text-base font-semibold">
            Match {data.report.cycle} highlights
          </h3>
          <p>{data.report.headline}</p>
          <ul className="flex flex-wrap gap-2">
            {data.report.highlights.map((highlight) => {
              const [label, value] = highlight.split(" · ");
              return (
                <li
                  key={highlight}
                  className="flex min-w-20 flex-1 flex-col-reverse justify-end rounded-xl bg-white px-2.5 py-3"
                >
                  <span className="text-xs text-muted">{label}</span>
                  {value && (
                    <strong className="text-xl font-semibold">{value}</strong>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
