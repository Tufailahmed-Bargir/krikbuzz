"use client";
import { useQuery, useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { buckets } from "./rules";
import { api } from "@/lib/api";

type TargetOver = { cycle: number; innings: number; over: number };
type Board = {
  target: TargetOver | null;
  canPlay: boolean;
  picks: {
    innings: number;
    over: number;
    bucket: string;
    points: number | null;
    runs: number | null;
  }[];
};
export function Picks() {
  const { data, isError, refetch } = useQuery({
    queryKey: ["predictions"],
    queryFn: () => api<Board>("predictions"),
    refetchInterval: 5000,
  });
  const submit = useMutation({
    mutationFn: (body: TargetOver & { bucket: string }) =>
      api("predictions", body),
    onSuccess: () => toast.success("Prediction locked"),
    onError: (e) => toast.error(e.message),
    onSettled: () => {
      void refetch();
    },
  });
  const target = data?.target;
  const saved = data?.picks.find(
    (p) => p.innings === target?.innings && p.over === target?.over,
  );
  const previous = data?.picks.find((p) => p.points !== null);
  return (
    <section className="panel">
      <h2>
        <Target size={20} />
        Predict the over
      </h2>
      {isError ? (
        <button onClick={() => void refetch()}>Reload predictions</button>
      ) : !data ? (
        <div className="skeleton" />
      ) : !target ? (
        <p>Predictions reopen next match.</p>
      ) : (
        <>
          <p>
            Innings {target.innings} · Over {target.over} ·{" "}
            {saved ? "Pick locked" : "How many runs?"}
          </p>
          <div className="grid grid-cols-3 gap-2">
            {buckets.map((bucket) => (
              <Button
                key={bucket}
                disabled={!data.canPlay || !!saved || submit.isPending}
                className={saved?.bucket === bucket ? "ring-2 ring-white" : ""}
                onClick={() => submit.mutate({ ...target, bucket })}
              >
                {bucket}
              </Button>
            ))}
          </div>
          <p className="text-sm text-slate-300">
            {saved
              ? "You picked " + saved.bucket
              : !data.canPlay
                ? "Sign in as a fan to play."
                : "One pick per over. Exact +10 · Adjacent +3"}
          </p>
        </>
      )}
      {previous && (
        <p role="status">
          Over {previous.over} · {previous.runs} runs · +{previous.points} pts
        </p>
      )}
    </section>
  );
}
