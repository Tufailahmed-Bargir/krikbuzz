"use client";
import { Voice, ReadAloud } from "./voice";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Sparkles } from "lucide-react";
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
  return (
    <section className="panel">
      <h2>
        <Sparkles size={20} />
        Ask the match
      </h2>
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
        <input
          {...register("question")}
          placeholder="Who is the top scorer?"
          maxLength={240}
          aria-label="Match question"
          className="min-w-0 flex-1 rounded-xl bg-black/20 p-3"
        />
        <Voice
          onText={(t) => setValue("question", t, { shouldValidate: true })}
        />
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Checking…" : "Ask"}
        </Button>
      </form>
      <p role="status">
        {errors.question?.message ?? errors.root?.message ?? reply}
      </p>
      {reply && <ReadAloud text={reply} />}
    </section>
  );
}
