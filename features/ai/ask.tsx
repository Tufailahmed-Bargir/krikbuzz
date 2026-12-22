"use client";
import { Voice, ReadAloud } from "./voice";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
const schema = z.object({
  question: z.string().trim().min(1, "Enter a question.").max(240),
});
export function Ask() {
  const [reply, setReply] = useState("");
  const {
    register,
    setValue,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) });
  const error = errors.question?.message ?? errors.root?.message;
  return (
    <section id="ask" className="card scroll-mt-6">
      <h2>Ask the match</h2>
      <form
        className="flex gap-2"
        onSubmit={handleSubmit(async (body) => {
          setReply("");
          try {
            const result = await api<{ answer: string }>("ask", body);
            setReply(result.answer);
          } catch (e) {
            setError("root", { message: (e as Error).message });
          }
        })}
      >
        <div className="relative min-w-0 flex-1">
          <input
            {...register("question")}
            placeholder="Who is the top scorer?"
            maxLength={240}
            aria-label="Match question"
            className="field pr-12"
          />
          <Voice
            onText={(t) => setValue("question", t, { shouldValidate: true })}
          />
        </div>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Checking…" : "Ask"}
        </Button>
      </form>
      <div
        role="status"
        className="grid gap-3 rounded-2xl bg-canvas p-4 empty:p-0"
      >
        {error ? (
          <p className="text-danger">{error}</p>
        ) : (
          reply && (
            <>
              <p>{reply}</p>
              <ReadAloud text={reply} />
            </>
          )
        )}
      </div>
    </section>
  );
}
