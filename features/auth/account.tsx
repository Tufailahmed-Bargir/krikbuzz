"use client";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signIn, signOut } from "next-auth/react";
import { LogOut, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { signup } from "./validation";

export function Account({ name }: { name?: string | null }) {
  const modal = useRef<HTMLDialogElement>(null);
  const [join, setJoin] = useState(false);
  const {
    register,
    reset,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(signup.partial({ name: true })),
    shouldUnregister: true,
  });
  if (name)
    return (
      <button
        className="flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-medium transition-colors hover:bg-ink/5"
        onClick={() => void signOut({ redirectTo: "/" })}
      >
        <span className="max-w-28 truncate">{name}</span>
        <LogOut size={17} />
        <span className="sr-only">Sign out</span>
      </button>
    );
  const submit = handleSubmit(async (values) => {
    try {
      if (join) {
        const response = await fetch("/api/auth/signup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(values),
        });
        if (!response.ok) {
          setError("root", { message: (await response.json()).error });
          return;
        }
      }
      const result = await signIn("credentials", {
        email: values.email,
        password: values.password,
        redirect: false,
      });
      if (!result?.ok || result.error) {
        setError("root", {
          message: "Check your email and password or try again in a minute.",
        });
        return;
      }
      toast.success("Signed in");

      window.location.reload();
    } catch {
      setError("root", { message: "Unable to connect. Try again." });
    }
  });
  return (
    <>
      <Button onClick={() => modal.current?.showModal()}>Sign in</Button>
      <dialog
        ref={modal}
        onClose={() => reset()}
        aria-labelledby="account-title"
        className="m-auto w-[min(92vw,25rem)] rounded-3xl bg-white p-6 text-ink shadow-2xl backdrop:bg-ember/60 sm:p-8"
      >
        <div className="flex items-center justify-between">
          <h2
            className="text-2xl font-semibold tracking-tight"
            id="account-title"
          >
            {join ? "Create your account" : "Sign in"}
          </h2>
          <button
            aria-label="Close"
            className="-mr-2 grid size-11 place-items-center rounded-full hover:bg-ink/5"
            onClick={() => modal.current?.close()}
          >
            <X />
          </button>
        </div>
        <form className="my-5 grid gap-4" onSubmit={submit} noValidate>
          {(["name", "email", "password"] as const)
            .filter((key) => join || key !== "name")
            .map((key) => (
              <label className="grid gap-1.5 text-sm font-medium" key={key}>
                {key === "name"
                  ? "Display name"
                  : key === "email"
                    ? "Email"
                    : "Password"}
                <input
                  className="field font-normal"
                  type={key === "name" ? "text" : key}
                  autoComplete={
                    key === "password"
                      ? join
                        ? "new-password"
                        : "current-password"
                      : key
                  }
                  {...register(key)}
                />
                <span role="alert" className="font-normal text-danger">
                  {errors[key]?.message}
                </span>
              </label>
            ))}
          {errors.root && (
            <p role="alert" className="text-sm text-danger">
              {errors.root.message}
            </p>
          )}
          <Button disabled={isSubmitting} type="submit">
            {isSubmitting
              ? "Please wait…"
              : join
                ? "Create account"
                : "Sign in"}
          </Button>
        </form>
        <button
          disabled={isSubmitting}
          className="min-h-11 text-sm font-medium text-accent-deep hover:underline"
          onClick={() => {
            reset();
            setJoin(!join);
          }}
        >
          {join ? "Already registered? Sign in" : "New here? Create an account"}
        </button>
      </dialog>
    </>
  );
}
