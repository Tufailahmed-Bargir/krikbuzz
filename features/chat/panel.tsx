"use client";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { MessageCircle, Send } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { message, type ChatRow } from "./schema";

export function Chat({ signedIn }: { signedIn: boolean }) {
  const { data, isError, refetch } = useQuery({
    queryKey: ["chat"],
    queryFn: () => api<{ messages: ChatRow[] }>("chat"),
    refetchInterval: 4000,
  });
  const {
    register,
    reset,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(message) });
  return (
    <section className="panel">
      <h2>
        <MessageCircle size={20} />
        Fan chat
      </h2>
      {isError ? (
        <button onClick={() => void refetch()}>Retry chat</button>
      ) : !data ? (
        <div className="skeleton" />
      ) : data.messages.length ? (
        <ol
          aria-live="polite"
          className="flex max-h-64 flex-col-reverse gap-3 overflow-auto"
        >
          {data.messages
            .slice()
            .reverse()
            .map((m) => (
              <li
                className="shrink-0 [overflow-wrap:anywhere] text-sm"
                key={m.id}
              >
                <strong className="mr-2 text-lime-200">{m.user.name}</strong>
                {m.text}
              </li>
            ))}
        </ol>
      ) : (
        <p>Be first to call the next big moment.</p>
      )}
      {signedIn ? (
        <form
          onSubmit={handleSubmit(async (body) => {
            try {
              await api("chat", body);
              reset({ text: "" });
              await refetch();
              toast.success("Message sent");
            } catch (e) {
              toast.error((e as Error).message);
            }
          })}
        >
          <div className="flex gap-2">
            <input
              {...register("text")}
              readOnly={isSubmitting}
              aria-label="Chat message"
              maxLength={300}
              placeholder="Join the conversation"
              className="min-w-0 flex-1 rounded-xl bg-black/20 p-3"
            />
            <Button
              type="submit"
              disabled={isSubmitting}
              aria-label="Send message"
            >
              {isSubmitting ? "Checking…" : <Send size={18} />}
            </Button>
          </div>
          <small role="alert">{errors.text?.message}</small>
        </form>
      ) : (
        <p className="text-sm text-slate-300">Sign in to chat.</p>
      )}
    </section>
  );
}
