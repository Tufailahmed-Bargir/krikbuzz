"use client";
import { useQuery } from "@tanstack/react-query";
import { Radio } from "lucide-react";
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
export function Feed() {
  const { data, isError, refetch } = useQuery({
    queryKey: ["commentary"],
    queryFn: () => api<Feed>("commentary"),
    refetchInterval: 2500,
  });
  const latestCycle = data?.deliveries[0]?.cycle;
  return (
    <section className="panel">
      <h2>
        <Radio size={20} />
        Ball by ball
      </h2>
      {isError ? (
        <button onClick={() => void refetch()}>Retry commentary</button>
      ) : !data ? (
        <div className="skeleton" />
      ) : !data.deliveries.length ? (
        <p>Waiting for play.</p>
      ) : (
        <ol className="max-h-96 divide-y divide-white/10 overflow-auto">
          {data.deliveries.map((b) => (
            <li key={b.seq} className="flex items-center gap-3 py-3 text-sm">
              <small className="w-16 shrink-0 text-slate-300">
                {b.cycle !== latestCycle && <>M{b.cycle} · </>}
                {b.innings === 1 ? "MUM" : "CHE"} {b.overs}
              </small>
              <b className="w-6 text-lime-200">{b.outcome}</b>
              {b.text}
              {b.ai && <small className="ml-auto text-teal-200">AI</small>}
            </li>
          ))}
        </ol>
      )}
      {data?.report && (
        <div className="border-t border-white/15 pt-4">
          <h3 className="text-lime-200">
            Match {data.report.cycle} · Innings highlights
          </h3>
          <p>{data.report.headline}</p>
          <ul>
            {data.report.highlights.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
