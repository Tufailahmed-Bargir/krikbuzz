"use client";
import { Button } from "@/components/ui/button";
export default function ErrorView({ reset }: { reset: () => void }) {
  return (
    <main
      role="alert"
      className="mx-auto grid min-h-dvh max-w-md place-content-center justify-items-center gap-6 p-6 text-center"
    >
      <h1 className="text-3xl font-semibold tracking-tight text-balance">
        The match centre is unavailable
      </h1>
      <Button onClick={reset}>Try again</Button>
    </main>
  );
}
