"use client";
import { useState, useRef, useEffect } from "react";
import { Mic, Square, Volume2 } from "lucide-react";
import { toast } from "sonner";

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
    <button
      aria-pressed={active}
      type="button"
      className="min-w-10 grid place-items-center"
      onClick={listen}
      aria-label={active ? "Stop listening" : "Dictate a question"}
    >
      {active ? <Square /> : <Mic />}
    </button>
  );
}
export function ReadAloud({ text }: { text: string }) {
  return (
    <button
      type="button"
      className="inline-flex gap-2 items-center text-sm text-lime-200"
      onClick={() => {
        if (!("speechSynthesis" in window))
          return toast.info("Audio playback unavailable.");
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
      }}
    >
      <Volume2 size={16} />
      Read aloud
    </button>
  );
}
