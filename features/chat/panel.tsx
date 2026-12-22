"use client";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { Send } from "lucide-react";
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
    <section id="chat" className="card scroll-mt-6">
      <h2>Fan chat</h2>
      {isError ? (
        <>
          <p className="text-muted">Chat did not load.</p>
          <Button variant="outline" onClick={() => void refetch()}>
            Retry chat
          </Button>
        </>
      ) : !data ? (
        <div className="skeleton" />
      ) : data.messages.length ? (
        <ol
          aria-live="polite"
          className="flex max-h-80 flex-col-reverse gap-3 overflow-auto"
        >
          {data.messages
            .slice()
            .reverse()
            .map((m) => (
              <li
                className="shrink-0 [overflow-wrap:anywhere] text-sm"
                key={m.id}
              >
                <strong className="mr-2 font-semibold">{m.user.name}</strong>
                {m.text}
              </li>
            ))}
        </ol>
      ) : (
        <p className="text-muted">Be first to call the next big moment.</p>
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
              className="field flex-1"
            />
            <Button
              type="submit"
              disabled={isSubmitting}
              aria-label="Send message"
            >
              {isSubmitting ? "Checking…" : <Send size={18} />}
            </Button>
          </div>
          <small role="alert" className="text-danger">
            {errors.text?.message}
          </small>
        </form>
      ) : (
        <p className="text-sm text-muted">Sign in to chat.</p>
      )}
    </section>
  );
}
