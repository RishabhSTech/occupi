"use client";

import { useState } from "react";
import { EmailFrame } from "@/bo/components/admin/guest-email";
import { Field, NativeSelect } from "@/bo/components/admin/form-fields";

/** Every guest email, to look through. Sending happens from a booking. */
export function EmailTemplates({ templates }: { templates: { key: string; label: string; subject: string; html: string }[] }) {
  const [key, setKey] = useState(templates[0]?.key ?? "");
  const shown = templates.find((t) => t.key === key) ?? templates[0];
  if (!shown) return null;
  return (
    <div className="max-w-2xl space-y-4">
      <Field label="Template">
        <NativeSelect value={shown.key} onChange={(e) => setKey(e.target.value)}>
          {templates.map((t) => (
            <option key={t.key} value={t.key}>
              {t.label}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <EmailFrame subject={shown.subject} html={shown.html} />
    </div>
  );
}
