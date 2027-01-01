"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { Field, NativeSelect } from "@/bo/components/admin/form-fields";
import { Button } from "@/bo/components/ui/button";

type Preview = {
  to: string;
  template: string | null;
  templates: { key: string; label: string }[];
  subject: string;
  html: string;
  blocked: string | null;
};

/** The email as the guest will see it. Sandboxed with nothing allowed: no scripts, and links do nothing. */
export function EmailFrame({ subject, html }: { subject: string; html: string }) {
  return (
    <div className="overflow-hidden rounded-lg border border-border bg-white">
      <p className="border-b border-border bg-muted/40 px-4 py-2 text-xs text-muted-foreground">
        Subject: <span className="font-medium text-foreground">{subject}</span>
      </p>
      <iframe title="Email preview" sandbox="" srcDoc={html} className="block h-[28rem] w-full" />
    </div>
  );
}

/** Pick, look, send: one of the guest emails for one booking. */
export function GuestEmail({ reservationId }: { reservationId: string }) {
  const router = useRouter();
  const [choice, setChoice] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const abort = new AbortController();
    fetch(`/api/admin/reservations/${reservationId}/email?template=${encodeURIComponent(choice)}`, { signal: abort.signal })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error ?? "Couldn't load the email.");
        setPreview(data as Preview);
        setError(null);
      })
      .catch((err) => {
        if (!abort.signal.aborted) setError(err instanceof Error ? err.message : "Couldn't load the email.");
      });
    return () => abort.abort();
  }, [reservationId, choice]);

  async function send(current: Preview, label: string) {
    if (!window.confirm(`Send "${label}" to ${current.to}?`)) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/reservations/${reservationId}/email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ template: current.template }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Couldn't send the email.");
      toast.success("Email sent", { description: `${label} to ${data.to}` });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't send the email.");
    } finally {
      setSending(false);
      router.refresh();
    }
  }

  const alert = error && (
    <p className="rounded-lg bg-destructive/8 px-4 py-2 text-sm text-destructive" role="alert">
      {error}
    </p>
  );
  if (!preview) return alert || <p className="text-sm text-muted-foreground">Loading the email…</p>;
  if (!preview.template) return <p className="text-sm text-muted-foreground">{preview.blocked}</p>;
  const label = preview.templates.find((t) => t.key === preview.template)?.label ?? "Email";
  // The preview on screen can lag behind the picker for a moment; never send what isn't shown.
  const stale = choice !== "" && choice !== preview.template;

  return (
    <div className="space-y-4">
      <Field label="Email to send">
        <NativeSelect value={choice || preview.template} onChange={(e) => setChoice(e.target.value)}>
          {preview.templates.map((t) => (
            <option key={t.key} value={t.key}>
              {t.label}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <EmailFrame subject={preview.subject} html={preview.html} />
      {alert}
      {preview.blocked ? (
        <p className="text-sm text-muted-foreground">{preview.blocked}</p>
      ) : (
        <Button size="lg" className="w-full lg:h-10" disabled={sending || stale} onClick={() => send(preview, label)}>
          {sending ? <Loader2 className="animate-spin" /> : <Send />}
          Send to {preview.to}
        </Button>
      )}
    </div>
  );
}
