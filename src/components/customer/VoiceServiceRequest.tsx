"use client";

import { useRef, useState } from "react";
import { CheckCircle2, LoaderCircle, Mic, MicOff, RotateCcw, Send, X } from "lucide-react";
import type { ServiceRequestDTO } from "@/types/platform";

type VoiceIntent =
  | "CALL_WAITER"
  | "TABLE_WATER"
  | "REQUEST_BILL"
  | "SOMMELIER"
  | "CUSTOM"
  | "UNKNOWN";

type VoiceStep =
  | "idle"
  | "explain"
  | "listening"
  | "processing"
  | "confirm"
  | "success"
  | "error";

interface RecognitionResult {
  0: { transcript: string };
  isFinal: boolean;
}

interface RecognitionEvent {
  results: ArrayLike<RecognitionResult>;
}

interface RecognitionErrorEvent {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

interface VoiceApiResult {
  intent: VoiceIntent;
  note?: string;
  transcript?: string;
  serviceRequest?: ServiceRequestDTO;
  alreadyActive?: boolean;
  cooldown?: boolean;
  confirmationChanged?: boolean;
  error?: string;
}

interface VoiceServiceRequestProps {
  tableId: string;
  tableNumber: string;
  enabled: boolean;
  onRequestSent: (request: ServiceRequestDTO, cooldown: boolean) => void;
}

const INTENT_LABELS: Record<Exclude<VoiceIntent, "UNKNOWN">, string> = {
  CALL_WAITER: "Call a waiter",
  TABLE_WATER: "Request water",
  REQUEST_BILL: "Request the bill",
  SOMMELIER: "Ask for a sommelier",
  CUSTOM: "Custom service request",
};

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  const browser = window as Window & {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition ?? null;
}

export function VoiceServiceRequest({
  tableId,
  tableNumber,
  enabled,
  onRequestSent,
}: VoiceServiceRequestProps) {
  const [step, setStep] = useState<VoiceStep>("idle");
  const [language, setLanguage] = useState<"en-IN" | "hi-IN">("en-IN");
  const [transcript, setTranscript] = useState("");
  const [intent, setIntent] = useState<VoiceIntent>("UNKNOWN");
  const [customNote, setCustomNote] = useState("");
  const [typedText, setTypedText] = useState("");
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const transcriptRef = useRef("");
  const sendingRef = useRef(false);
  const languageFallbackRef = useRef(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioPublicIdRef = useRef("");
  const audioFormatRef = useRef("");

  if (!enabled) return null;

  const classify = async (text: string, selectedLanguage: "en-IN" | "hi-IN") => {
    const cleanText = text.trim().slice(0, 200);
    if (!cleanText) {
      setStep("error");
      setMessage("Please say or type a service request.");
      return;
    }

    setStep("processing");
    setMessage("");
    try {
      const response = await fetch("/api/service-requests/voice", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-dineplus-table-id": tableId,
        },
        body: JSON.stringify({ transcript: cleanText, language: selectedLanguage }),
      });
      const data = (await response.json()) as VoiceApiResult;
      if (!response.ok) {
        setStep("error");
        setMessage(data.error || "We couldn't understand that. Please try again.");
        setTypedText(cleanText);
        return;
      }
      if (data.intent === "UNKNOWN") {
        setStep("error");
        setMessage("We couldn't match that request. Please rephrase or use a request button.");
        setTypedText(cleanText);
        return;
      }
      setTranscript(cleanText);
      setTypedText(cleanText);
      setIntent(data.intent);
      setCustomNote(data.note || "");
      setEditing(false);
      setStep("confirm");
    } catch {
      setStep("error");
      setMessage("Connection problem. Please try again or use a request button.");
      setTypedText(cleanText);
    }
  };

  const startRecognition = (selectedLanguage: "en-IN" | "hi-IN") => {
    const Constructor = getSpeechRecognitionConstructor();
    if (!Constructor) {
      setStep("error");
      setMessage("Voice input isn't supported in this browser. You can type a request or use the service buttons.");
      return;
    }

    const recognition = new Constructor();
    recognition.lang = selectedLanguage;
    recognition.interimResults = true;
    recognition.continuous = false;
    recognitionRef.current = recognition;
    transcriptRef.current = "";
    setTranscript("");
    setStep("listening");
    setMessage("");
    void startAudioRecording();

    recognition.onresult = (event) => {
      const text = Array.from(event.results)
        .map((result) => result[0]?.transcript ?? "")
        .join(" ")
        .trim()
        .slice(0, 200);
      transcriptRef.current = text;
      setTranscript(text);
    };
    recognition.onerror = (event) => {
      recognitionRef.current = null;
      if (
        event.error === "language-not-supported" &&
        selectedLanguage === "hi-IN" &&
        !languageFallbackRef.current
      ) {
        languageFallbackRef.current = true;
        setLanguage("en-IN");
        startRecognition("en-IN");
        return;
      }
      setStep("error");
      setTypedText(transcriptRef.current);
      setMessage(
        event.error === "not-allowed" || event.error === "service-not-allowed"
          ? "Microphone permission was denied. Type your request or use the service buttons."
          : "Voice input stopped. Please try again or type your request."
      );
    };
    recognition.onend = () => {
      if (recognitionRef.current !== recognition) return;
      recognitionRef.current = null;
      stopAudioRecording();
      const recognized = transcriptRef.current.trim();
      if (recognized) {
        void classify(recognized, selectedLanguage);
      } else {
        setStep("error");
        setMessage("We didn't catch that. Please try again or type your request.");
      }
    };
    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setStep("error");
      setMessage("Microphone access isn't available. Type your request or use the service buttons.");
    }
  };

  const sendRequest = async () => {
    if (sendingRef.current) return;
    sendingRef.current = true;
    setStep("processing");
    setMessage("");
    try {
      const response = await fetch("/api/service-requests/voice", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-dineplus-table-id": tableId,
          "x-dineplus-voice-action": "send",
          "x-dineplus-confirmed-intent": intent,
        },
        body: JSON.stringify({
          transcript,
          language,
          ...(audioPublicIdRef.current ? { audioPublicId: audioPublicIdRef.current } : {}),
          ...(audioFormatRef.current ? { audioFormat: audioFormatRef.current } : {}),
        }),
      });
      const data = (await response.json()) as VoiceApiResult;
      if (response.ok && data.intent === "UNKNOWN") {
        setStep("error");
        setMessage("That request needs a little more detail. Please rephrase it.");
        return;
      }
      if (response.ok && data.confirmationChanged && data.intent !== "UNKNOWN") {
        setIntent(data.intent);
        setCustomNote(data.note || "");
        setMessage("The detected request changed. Please review it before sending.");
        setStep("confirm");
        return;
      }
      if (!response.ok || !data.serviceRequest) {
        setStep("error");
        setMessage(data.error || "We couldn't send that request. Please try again.");
        return;
      }
      onRequestSent(data.serviceRequest, Boolean(data.cooldown));
      setStep("success");
    } catch {
      setStep("error");
      setMessage("Connection problem sending your request. Please try again.");
    } finally {
      sendingRef.current = false;
    }
  };

  const reset = () => {
    recognitionRef.current?.abort();
    recognitionRef.current = null;
    transcriptRef.current = "";
    setTranscript("");
    setTypedText("");
    setCustomNote("");
    setIntent("UNKNOWN");
    setEditing(false);
    setMessage("");
    setStep("idle");
  };

  const stopAudioRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
  };

  const uploadAudioRecording = async (blob: Blob) => {
    if (!blob.size) return;
    const form = new FormData();
    form.set("audio", blob, `voice.${blob.type.includes("mp4") ? "mp4" : blob.type.includes("ogg") ? "ogg" : "webm"}`);
    const response = await fetch("/api/service-requests/voice/audio", {
      method: "POST",
      headers: { "x-dineplus-table-id": tableId },
      body: form,
    });
    const data = await response.json() as { publicId?: string; format?: string; error?: string };
    if (!response.ok || !data.publicId) {
      throw new Error(data.error || "Voice recording upload failed.");
    }
    audioPublicIdRef.current = data.publicId;
    audioFormatRef.current = data.format || "webm";
  };

  const startAudioRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      mediaStreamRef.current = stream;
      const mimeType = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4"]
        .find((candidate) => MediaRecorder.isTypeSupported(candidate));
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size) audioChunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || "audio/webm" });
        mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
        if (blob.size) void uploadAudioRecording(blob).catch((error) => {
          setMessage(error instanceof Error ? error.message : "Voice recording upload failed.");
        });
      };
      recorder.start(250);
    } catch {
      setMessage("Microphone permission was denied or recording is unavailable. Text transcription can still be sent.");
    }
  };

  return (
    <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-space-md text-on-surface shadow-sm">
      {step === "idle" && (
        <button
          type="button"
          onClick={() => setStep("explain")}
          className="flex w-full items-center justify-between gap-3 text-left"
        >
          <span className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-fixed text-primary">
              <Mic className="h-5 w-5" />
            </span>
            <span>
              <span className="block font-label-lg font-semibold">Speak to call staff</span>
              <span className="block font-body-sm text-on-surface-variant">
                Make a service request by voice
              </span>
            </span>
          </span>
          <span className="rounded-full bg-primary px-4 py-2 font-label-md text-on-primary">
            Speak
          </span>
        </button>
      )}

      {step === "explain" && (
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-label-lg font-semibold">Before using your microphone</p>
              <p className="mt-1 font-body-sm text-on-surface-variant">
                Your browser handles microphone access and turns speech into text. DinePlus does
                not receive or store audio. Only the text is sent to identify your request; staff
                are notified only after you confirm.
              </p>
            </div>
            <button type="button" onClick={reset} aria-label="Close voice request">
              <X className="h-4 w-4" />
            </button>
          </div>
          <label className="flex items-center gap-2 font-label-sm text-on-surface-variant">
            Language
            <select
              value={language}
              onChange={(event) => setLanguage(event.target.value as "en-IN" | "hi-IN")}
              className="rounded-lg border border-outline-variant bg-surface-container px-2 py-1 text-on-surface"
            >
              <option value="en-IN">English (India)</option>
              <option value="hi-IN">Hindi</option>
            </select>
          </label>
          <button
            type="button"
            onClick={() => {
              languageFallbackRef.current = false;
              startRecognition(language);
            }}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 font-label-md text-on-primary"
          >
            <Mic className="h-4 w-4" />
            Continue and allow microphone
          </button>
        </div>
      )}

      {step === "listening" && (
        <div aria-live="polite">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-fixed text-primary">
              <Mic className="h-5 w-5 animate-pulse" />
            </span>
            <div>
              <p className="font-label-lg font-semibold">Listening at Table {tableNumber}</p>
              <p className="font-body-sm text-on-surface-variant">Speak your request clearly.</p>
            </div>
            <span className="ml-auto flex h-8 items-center gap-1" aria-label="Listening waveform">
              {[0, 1, 2, 3, 4].map((bar) => (
                <span
                  key={bar}
                  className="w-1 rounded-full bg-primary animate-pulse"
                  style={{ height: `${10 + ((bar * 7) % 18)}px`, animationDelay: `${bar * 90}ms` }}
                />
              ))}
            </span>
          </div>
          <p className="mt-3 min-h-6 rounded-lg bg-surface-container p-2 font-body-md text-on-surface">
            {transcript || "Your words will appear here…"}
          </p>
          <button
            type="button"
            onClick={() => {
              recognitionRef.current?.stop();
              stopAudioRecording();
            }}
            className="mt-3 rounded-full border border-outline-variant px-4 py-2 font-label-sm"
          >
            Stop listening
          </button>
        </div>
      )}

      {step === "processing" && (
        <div className="flex items-center gap-3" aria-live="polite">
          <LoaderCircle className="h-5 w-5 animate-spin text-primary" />
          <span className="font-label-md">Understanding your request…</span>
        </div>
      )}

      {step === "confirm" && (
        <div className="space-y-3">
          {message && (
            <p className="rounded-lg bg-secondary-container p-2 font-body-sm text-on-secondary-container">
              {message}
            </p>
          )}
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-label-lg font-semibold">Confirm your request</p>
              <p className="font-body-sm text-on-surface-variant">Table {tableNumber}</p>
            </div>
            <span className="rounded-full bg-primary-fixed px-3 py-1 font-label-sm text-primary">
              {INTENT_LABELS[intent as Exclude<VoiceIntent, "UNKNOWN">]}
            </span>
          </div>
          {editing ? (
            <div className="space-y-2">
              <textarea
                value={typedText}
                onChange={(event) => setTypedText(event.target.value.slice(0, 200))}
                maxLength={200}
                rows={3}
                aria-label="Edit your spoken request"
                className="w-full rounded-xl border border-outline-variant bg-surface-container p-3 font-body-md text-on-surface"
              />
              <button
                type="button"
                onClick={() => void classify(typedText, language)}
                className="rounded-full border border-outline-variant px-4 py-2 font-label-sm"
              >
                Update request
              </button>
            </div>
          ) : (
            <div className="rounded-xl bg-surface-container p-3">
              <p className="font-body-md">{intent === "CUSTOM" ? customNote || transcript : transcript}</p>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void sendRequest()}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 font-label-md text-on-primary"
            >
              <Send className="h-4 w-4" />
              Send to staff
            </button>
            <button
              type="button"
              onClick={() => setEditing((current) => !current)}
              className="min-h-11 rounded-full border border-outline-variant px-4 font-label-md"
            >
              {editing ? "Cancel edit" : "Edit text"}
            </button>
            <button
              type="button"
              onClick={reset}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-outline-variant px-4 font-label-md"
            >
              <RotateCcw className="h-4 w-4" />
              Try again
            </button>
          </div>
        </div>
      )}

      {step === "success" && (
        <div className="flex items-center justify-between gap-3" aria-live="polite">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-6 w-6 text-secondary" />
            <div>
              <p className="font-label-lg font-semibold">Request sent to staff</p>
              <p className="font-body-sm text-on-surface-variant">
                We’ll update you here when staff respond.
              </p>
            </div>
          </div>
          <button type="button" onClick={reset} className="font-label-sm text-primary">
            Done
          </button>
        </div>
      )}

      {step === "error" && (
        <div className="space-y-3">
          <div className="flex items-start gap-2">
            <MicOff className="mt-0.5 h-5 w-5 shrink-0 text-error" />
            <div>
              <p className="font-label-md font-semibold">Voice request unavailable</p>
              <p className="font-body-sm text-on-surface-variant">{message}</p>
            </div>
          </div>
          <textarea
            value={typedText}
            onChange={(event) => setTypedText(event.target.value.slice(0, 200))}
            maxLength={200}
            rows={2}
            aria-label="Type your service request"
            placeholder="Type a request, e.g. extra plates please"
            className="w-full rounded-xl border border-outline-variant bg-surface-container p-3 font-body-md text-on-surface"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void classify(typedText, language)}
              className="rounded-full bg-primary px-4 py-2 font-label-md text-on-primary"
            >
              Classify text
            </button>
            <button
              type="button"
              onClick={() => setStep("explain")}
              className="rounded-full border border-outline-variant px-4 py-2 font-label-md"
            >
              Try voice again
            </button>
            <button
              type="button"
              onClick={reset}
              className="rounded-full border border-outline-variant px-4 py-2 font-label-md"
            >
              Use request buttons
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
