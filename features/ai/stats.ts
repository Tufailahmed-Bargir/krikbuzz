import type { Delivery } from "@/features/match/scoring";
export const intents = [
  "score",
  "top",
  "target",
  "wickets",
  "rate",
  "last",
  "sixes",
  "fours",
  "unknown",
] as const;
type Intent = (typeof intents)[number];
export const refusal = "I can’t answer that from the recorded deliveries.";
const vocabulary = new Set(
  "a an the is are has have been was how what what's who who's which show tell give me please now right today currently update can you current live in this match game innings batting side team so far at moment on latest delivery last ball happened scored off for of and total score runs many run rate scoring wickets lost fallen taken hit six sixes fours target chase leading highest most top batter batsman scorer runscorer player batsmen batters chasing there needed need to reach".split(
    " ",
  ),
);
export function classify(question: string): Intent {
  const q = question
    .toLowerCase()
    .trim()
    .replace(/[?.!]+$/, "")
    .replace(/\s+/g, " ");
  // Only aggregate, current-match questions are supported. Don't silently
  // substitute team totals for a question about a specific player or match.
  if (
    !/^(?:[a-z' ]+)$/.test(q) ||
    q.split(" ").some((word) => !vocabulary.has(word))
  )
    return "unknown";
  if (
    /\b(and|needed|need|reach)\b/.test(q) ||
    (/\b(who|which|player|batter|batsman)\b/.test(q) &&
      !/top |highest |most runs|leading /.test(q))
  )
    return "unknown";
  if (
    /top (run|scor|batt)|highest (run|scor)|most runs|leading (run|scor)/.test(
      q,
    )
  )
    return "top";
  if (/last (ball|delivery)|latest delivery/.test(q)) return "last";
  if (/\bsixes\b/.test(q)) return "sixes";
  if (/fours\b/.test(q)) return "fours";
  if (/wickets/.test(q)) return "wickets";
  if (/run rate|scoring rate/.test(q)) return "rate";
  if (/target/.test(q)) return "target";
  if (
    /\b(score|total)\b|how many runs/.test(q) &&
    !/\b(who|which|player|batter|batsman)\b/.test(q)
  )
    return "score";
  return "unknown";
}
export function answer(intent: Intent, balls: Delivery[]) {
  const last = balls.at(-1);
  if (!last) return refusal;
  const current = balls.filter((b) => b.innings === last.innings);
  const side = last.innings === 1 ? "Mumbai" : "Chennai";
  switch (intent) {
    case "score":
      return (
        side +
        " are " +
        last.score.total +
        "/" +
        last.score.wickets +
        " after " +
        last.overs +
        " overs."
      );
    case "rate":
      return side + "’s run rate is " + last.runRate.toFixed(2) + ".";
    case "target":
      return last.score.target === null
        ? "The target is not set yet."
        : "Chennai’s target is " + last.score.target + ".";
    case "wickets":
      return side + " have lost " + last.score.wickets + " wickets.";
    case "sixes":
    case "fours":
      return (
        side +
        " have hit " +
        current.filter((b) => b.runs === (intent === "sixes" ? 6 : 4)).length +
        " " +
        intent +
        "."
      );
    case "last":
      return (
        "Delivery " +
        last.seq +
        " · " +
        (last.wicket ? "Wicket" : last.runs + " runs (" + last.outcome + ")")
      );
    case "top": {
      const totals = new Map<string, number>();
      for (const b of balls) {
        const key = (b.innings === 1 ? "Mumbai" : "Chennai") + " #" + b.batter;
        totals.set(key, (totals.get(key) ?? 0) + (b.legal ? b.runs : 0));
      }
      const top = Math.max(...totals.values());
      return (
        [...totals]
          .filter(([, runs]) => runs === top)
          .map(([name]) => name)
          .join(", ") +
        " · " +
        top +
        " runs in this match."
      );
    }
    default:
      return refusal;
  }
}
