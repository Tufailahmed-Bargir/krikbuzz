"use client";
import { useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { buckets } from "./rules";
import { api } from "@/lib/api";

type TargetOver = { cycle: number; innings: number; over: number };
type Board = {
  target: TargetOver | null;
  canPlay: boolean;
  viewerId: string | null;
  picks: {
    innings: number;
    over: number;
    bucket: string;
    points: number | null;
    runs: number | null;
  }[];
};
export function Picks({ userId }: { userId?: string }) {
  const cache = useQueryClient();
  const { data, isError, refetch } = useQuery({
    queryKey: ["predictions", userId],
    queryFn: () => api<Board>("predictions"),
    refetchInterval: 5000,
  });
  useEffect(() => {
    if (data && data.viewerId !== (userId ?? null)) window.location.reload();
  }, [data, userId]);
  const submit = useMutation({
    mutationFn: (body: TargetOver & { bucket: string }) =>
      api("predictions", body),
    onSuccess: () => {
      toast.success("Prediction locked");
      void cache.invalidateQueries({ queryKey: ["leaderboard"] });
    },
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
    <section id="predict" className="card scroll-mt-6">
      <h2>Predict the over</h2>
      {isError ? (
        <>
          <p className="text-muted">Predictions did not load.</p>
          <Button variant="outline" onClick={() => void refetch()}>
            Reload predictions
          </Button>
        </>
      ) : !data ? (
        <div className="skeleton" />
      ) : !target ? (
        <p>Predictions reopen next match.</p>
      ) : (
        <>
          <p className="text-muted">
            How many runs will {target.innings === 1 ? "Mumbai" : "Chennai"}{" "}
            score in over {target.over}?
          </p>
          <div className="grid grid-cols-3 gap-2">
            {buckets.map((bucket) => (
              <Button
                key={bucket}
                disabled={!data.canPlay || !!saved || submit.isPending}
                aria-pressed={saved?.bucket === bucket}
                variant={saved?.bucket === bucket ? "accent" : "outline"}
                className="min-h-18 rounded-2xl! border-[#958a81]! px-2! text-lg! aria-pressed:border-accent! aria-pressed:opacity-100!"
                onClick={() => submit.mutate({ ...target, bucket })}
              >
                {bucket}
              </Button>
            ))}
          </div>
          <p className="text-sm text-muted">
            {saved
              ? "Pick locked. You picked " + saved.bucket + "."
              : !data.canPlay
                ? data.viewerId
                  ? "Only fan accounts can predict."
                  : "Sign in as a fan to play."
                : "One pick per over. An exact pick earns 10 points, the next range 3."}
          </p>
        </>
      )}
      {previous && (
        <p
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 text-sm"
        >
          <span>
            Over {previous.over} of innings {previous.innings} went for{" "}
            {previous.runs} {previous.runs === 1 ? "run" : "runs"}
          </span>
          <strong
            className={
              "rounded-full px-3 py-1 font-semibold " +
              (previous.points
                ? "bg-tint text-accent-deep"
                : "bg-canvas text-muted")
            }
          >
            +{previous.points} points
          </strong>
        </p>
      )}
    </section>
  );
}
