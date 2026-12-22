"use client";
import { useState, useRef, useEffect } from "react";
import { Mic, Square, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

interface Recognition {
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: (event: { results: { 0: { 0: { transcript: string } } } }) => void;
  onerror: (event: { error: string }) => void;
  onend: () => void;
}
type SpeechWindow = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};

export function Voice({ onText }: { onText: (value: string) => void }) {
  const [active, setActive] = useState(false);
  const recognition = useRef<Recognition | null>(null);
  useEffect(
    () => () => {
      recognition.current?.abort();
    },
    [],
  );
  function listen() {
    if (active) {
      recognition.current?.stop();
      return;
    }
    const w = window as SpeechWindow;
    const Speech = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Speech) {
      toast.info(
        "Voice input is unavailable here. Type your question instead.",
      );
      return;
    }
    try {
      const recognizer = new Speech();
      recognition.current = recognizer;
      recognizer.lang = "en-IN";
      recognizer.onresult = (e) =>
        onText(e.results[0][0].transcript.slice(0, 240));
      recognizer.onerror = (e) =>
        toast.error(
          e.error === "not-allowed"
            ? "Microphone permission was denied."
            : "Could not hear a question. Try typing it.",
        );
      recognizer.onend = () => setActive(false);
      recognizer.start();
      setActive(true);
    } catch {
      toast.error("Voice input could not start.");
    }
  }
  return (
    <Button
      variant="ghost"
      aria-pressed={active}
      className="absolute inset-y-0 right-0 w-11 px-0! text-muted aria-pressed:bg-tint aria-pressed:text-accent-deep"
      onClick={listen}
      aria-label={active ? "Stop listening" : "Dictate a question"}
    >
      {active ? <Square size={20} /> : <Mic size={20} />}
    </Button>
  );
}
export function ReadAloud({ text }: { text: string }) {
  return (
    <Button
      variant="outline"
      className="justify-self-start"
      onClick={() => {
        if (!("speechSynthesis" in window))
          return toast.info("Audio playback unavailable.");
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
      }}
    >
      <Volume2 size={16} />
      Read aloud
    </Button>
  );
}
