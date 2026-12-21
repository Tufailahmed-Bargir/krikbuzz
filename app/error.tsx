"use client";
import { Button } from "@/components/ui/button";
export default function ErrorView({ reset }: { reset: () => void }) {
  return (
    <main role="alert" className="mx-auto max-w-md p-8">
      <h1 className="mb-4 text-xl">The match centre is unavailable.</h1>
      <Button onClick={reset}>Try again</Button>
    </main>
  );
}
