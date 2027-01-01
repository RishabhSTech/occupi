"use client";

import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { AlertCircle, ChevronDown, Loader2, Plus, Search, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/bo/components/ui/button";
import { Input } from "@/bo/components/ui/input";
import { Label } from "@/bo/components/ui/label";
import { Switch } from "@/bo/components/ui/switch";
import { Textarea } from "@/bo/components/ui/textarea";
import { DynamicIcon } from "@/lib/listing/dynamic-icon";
import {
  AMENITY_CATEGORY_LABELS,
  AMENITY_CATEGORY_ORDER,
  AMENITIES,
  AMENITY_BY_NAME,
} from "@/lib/listing/amenities";
import {
  HIGHLIGHTS,
  HIGHLIGHT_GROUPS,
  type HighlightCode,
} from "@/lib/listing/highlights";
import {
  THINGS_TO_KNOW,
  THING_TO_KNOW_BY_CODE,
  THING_TO_KNOW_GROUP_LABELS,
  THING_TO_KNOW_GROUP_ORDER,
  fillTemplate,
  type ThingToKnowGroup,
} from "@/lib/listing/things-to-know";

export type ListingEditorValue = {
  isGuestFavourite: boolean;
  checkInFrom: string;
  checkInTo: string;
  checkOutBy: string;
  amenities: string[];
  unavailableAmenities: string[];
  highlights: { code: string; subtitle: string | null }[];
  thingsToKnow: { group: ThingToKnowGroup; code: string; label: string }[];
  houseRules: string;
  cancellationPolicy: string;
};

/** Airbnb shows three or four; past six they stop reading as highlights. */
const MAX_HIGHLIGHTS = 6;

/**
 * Everything on the guest page that is a choice rather than a number: badge and times, highlights,
 * what the place offers and things to know. It saves as one update and replaces each list whole.
 */
export function ListingEditor({
  propertyId,
  propertyName,
  maxGuests,
  initial,
}: {
  propertyId: string;
  propertyName: string;
  maxGuests: number;
  initial: ListingEditorValue;
}) {
  const router = useRouter();

  const [isGuestFavourite, setGuestFavourite] = useState(
    initial.isGuestFavourite,
  );
  const [checkInFrom, setCheckInFrom] = useState(initial.checkInFrom);
  const [checkInTo, setCheckInTo] = useState(initial.checkInTo);
  const [checkOutBy, setCheckOutBy] = useState(initial.checkOutBy);

  // Name -> whether the home says it is NOT included.
  const [amenities, setAmenities] = useState(
    () =>
      new Map<string, boolean>([
        ...initial.amenities.map((name) => [name, false] as [string, boolean]),
        ...initial.unavailableAmenities.map((name) => [name, true] as [string, boolean]),
      ]),
  );
  const [ownAmenity, setOwnAmenity] = useState("");
  const [houseRules, setHouseRules] = useState(initial.houseRules);
  const [cancellationPolicy, setCancellationPolicy] = useState(initial.cancellationPolicy);
  const [highlights, setHighlights] = useState(
    () =>
      new Map(
        initial.highlights.map((h) => [h.code, h.subtitle ?? ""]),
      ),
  );
  const [things, setThings] = useState(
    () =>
      new Map(
        initial.thingsToKnow.map((t) => [
          `${t.group}:${t.code}`,
          { group: t.group, code: t.code, label: t.label },
        ]),
      ),
  );

  const [query, setQuery] = useState("");
  const [draftCustom, setDraftCustom] = useState<
    Partial<Record<ThingToKnowGroup, string>>
  >({});
  // Form-local ids for free-text rows. They never reach the database, which
  // stores every one of them under the shared CUSTOM code.
  const customKey = useRef(initial.thingsToKnow.length);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const grouped = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const match = (name: string) => !needle || name.toLowerCase().includes(needle);
    const own = [...amenities.keys()].filter((name) => !AMENITY_BY_NAME.has(name) && match(name));
    return [
      ...AMENITY_CATEGORY_ORDER.map((category) => ({
        category: category as string,
        label: AMENITY_CATEGORY_LABELS[category],
        items: AMENITIES.filter((a) => a.category === category && match(a.name)).map((a) => ({ name: a.name, icon: a.icon })),
      })),
      { category: "OWN", label: "Added by you", items: own.map((name) => ({ name, icon: "Check" })) },
    ].filter((group) => group.items.length > 0);
  }, [amenities, query]);

  /** Rows an admin typed themselves, keyed apart from the catalogue codes. */
  const customThings = useMemo(
    () =>
      [...things.entries()].filter(
        ([, value]) => !THING_TO_KNOW_BY_CODE.has(value.code),
      ),
    [things],
  );

  const selectedCount = [...amenities.values()].filter((notIncluded) => !notIncluded).length;
  const unavailableCount = amenities.size - selectedCount;

  function toggleAmenity(name: string) {
    setAmenities((prev) => {
      const next = new Map(prev);
      if (next.has(name)) next.delete(name);
      else next.set(name, false);
      return next;
    });
  }

  function setAmenityUnavailable(name: string, notIncluded: boolean) {
    setAmenities((prev) => (prev.has(name) ? new Map(prev).set(name, notIncluded) : prev));
  }

  function addOwnAmenity() {
    const name = ownAmenity.trim();
    if (!name) return;
    setAmenities((prev) => new Map(prev).set(name, false));
    setOwnAmenity("");
  }

  function toggleHighlight(code: HighlightCode) {
    setHighlights((prev) => {
      const next = new Map(prev);
      if (next.has(code)) next.delete(code);
      else if (next.size < MAX_HIGHLIGHTS) next.set(code, "");
      return next;
    });
  }

  function toggleThing(group: ThingToKnowGroup, code: string, label: string) {
    const key = `${group}:${code}`;
    setThings((prev) => {
      const next = new Map(prev);
      if (next.has(key)) next.delete(key);
      else next.set(key, { group, code, label });
      return next;
    });
  }

  function addCustomThing(group: ThingToKnowGroup) {
    const label = (draftCustom[group] ?? "").trim();
    if (!label) return;
    // Keyed uniquely in the form; every one of them saves as code CUSTOM.
    const key = `${group}:CUSTOM_${group}_${customKey.current++}`;
    setThings((prev) =>
      new Map(prev).set(key, { group, code: "CUSTOM", label }),
    );
    setDraftCustom((prev) => ({ ...prev, [group]: "" }));
  }

  function removeThing(key: string) {
    setThings((prev) => {
      const next = new Map(prev);
      next.delete(key);
      return next;
    });
  }

  async function save() {
    setError(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/properties/${propertyId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isGuestFavourite,
          checkInFrom,
          checkInTo,
          checkOutBy,
          amenities: [...amenities].filter(([, notIncluded]) => !notIncluded).map(([name]) => name),
          unavailableAmenities: [...amenities].filter(([, notIncluded]) => notIncluded).map(([name]) => name),
          highlights: [...highlights].map(([code, subtitle]) => ({ code, subtitle: subtitle.trim() || null })),
          // Anything not in the list is the host's own wording and saves as CUSTOM.
          thingsToKnow: [...things.values()]
            .filter((t) => t.label.trim().length > 0)
            .map((t) => ({ group: t.group, code: THING_TO_KNOW_BY_CODE.has(t.code) ? t.code : "CUSTOM", label: t.label.trim() })),
          houseRules,
          cancellationPolicy,
        }),
      });
      if (!res.ok) throw new Error("Could not save the listing. Check the times and that no line is very long.");
      toast.success("Listing updated", { description: `${propertyName} is up to date.` });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the listing.");
    } finally {
      setSaving(false);
    }
  }

  const templateContext = { checkInFrom, checkInTo, checkOutBy, maxGuests };

  return (
    <div className="space-y-6">
      <Panel
        title="Badge and times"
        description="The check-in window feeds the templated house rules below."
      >
        <label className="flex items-start justify-between gap-4 rounded-lg border border-border p-4">
          <span className="min-w-0">
            <span className="text-sm font-medium text-foreground">
              Guest favourite
            </span>
            <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
              Shows the laurel badge above the reviews. It stays hidden until
              the listing has at least three reviews averaging 4.7 or better,
              so switching it on early does nothing until the scores catch up.
            </span>
          </span>
          <Switch
            checked={isGuestFavourite}
            onCheckedChange={setGuestFavourite}
          />
        </label>

        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <Field label="Check-in from">
            <Input
              value={checkInFrom}
              onChange={(e) => setCheckInFrom(e.target.value)}
              placeholder="2:00 pm"
            />
          </Field>
          <Field label="Check-in until">
            <Input
              value={checkInTo}
              onChange={(e) => setCheckInTo(e.target.value)}
              placeholder="9:00 pm"
            />
          </Field>
          <Field label="Checkout by">
            <Input
              value={checkOutBy}
              onChange={(e) => setCheckOutBy(e.target.value)}
              placeholder="11:00 am"
            />
          </Field>
        </div>
      </Panel>

      <Panel
        title="Listing highlights"
        description={`The icon block under the header. ${highlights.size} of ${MAX_HIGHLIGHTS} chosen.`}
      >
        <div className="space-y-6">
          {HIGHLIGHT_GROUPS.map((group) => (
            <div key={group}>
              <p className="text-sm font-medium text-muted-foreground">{group}</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {HIGHLIGHTS.filter((h) => h.group === group).map(
                  (highlight) => {
                    const checked = highlights.has(highlight.code);
                    const atLimit =
                      !checked && highlights.size >= MAX_HIGHLIGHTS;
                    return (
                      <div
                        key={highlight.code}
                        className={
                          checked
                            ? "rounded-lg border border-brand-mist bg-muted/40 p-4"
                            : "rounded-lg border border-border p-4"
                        }
                      >
                        <label
                          className={
                            atLimit
                              ? "flex cursor-not-allowed items-start gap-4 opacity-50"
                              : "flex cursor-pointer items-start gap-4"
                          }
                        >
                          <Tick
                            checked={checked}
                            disabled={atLimit}
                            onChange={() => toggleHighlight(highlight.code)}
                          />
                          <DynamicIcon
                            name={highlight.icon}
                            className="mt-1 size-4 text-brand-mist"
                          />
                          <span className="min-w-0">
                            <span className="block text-sm font-medium text-foreground">
                              {highlight.title}
                            </span>
                            <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                              {highlight.subtitle}
                              {highlight.dynamic && (
                                <span className="mt-1 block text-brand-mist">
                                  Filled in from live review scores when left
                                  blank.
                                </span>
                              )}
                            </span>
                          </span>
                        </label>

                        {checked && (
                          <Input
                            value={highlights.get(highlight.code) ?? ""}
                            onChange={(e) =>
                              setHighlights((prev) =>
                                new Map(prev).set(
                                  highlight.code,
                                  e.target.value,
                                ),
                              )
                            }
                            placeholder="Write your own line (optional)"
                            className="mt-4 h-10 text-sm"
                          />
                        )}
                      </div>
                    );
                  },
                )}
              </div>
            </div>
          ))}
        </div>
      </Panel>

      <Panel
        title="What this place offers"
        description={`${selectedCount} offered · ${unavailableCount} listed as not included.`}
      >
        <div className="relative">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search the amenity catalogue"
            aria-label="Search amenities"
            className="pl-9"
          />
        </div>

        <div className="mt-4 space-y-2">
          {grouped.map((group) => {
            const chosen = group.items.filter((a) => amenities.has(a.name)).length;
            return (
              <details key={group.category} open={Boolean(query) || chosen > 0} className="group rounded-lg border border-border">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-2 [&::-webkit-details-marker]:hidden">
                  <span className="text-sm font-medium text-foreground">
                    {group.label}
                    <span className="ml-2 text-xs font-normal text-muted-foreground">
                      {chosen}/{group.items.length}
                    </span>
                  </span>
                  <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
                </summary>
                <ul className="divide-y divide-border border-t border-border">
                  {group.items.map((amenity) => (
                    <li key={amenity.name} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2">
                      <label className="flex flex-1 cursor-pointer items-center gap-4">
                        <Tick checked={amenities.has(amenity.name)} onChange={() => toggleAmenity(amenity.name)} />
                        <DynamicIcon name={amenity.icon} className="size-4 text-muted-foreground" />
                        <span className="text-sm text-foreground">{amenity.name}</span>
                      </label>
                      {amenities.has(amenity.name) && (
                        <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                          <Tick checked={amenities.get(amenity.name) === true} onChange={(on) => setAmenityUnavailable(amenity.name, on)} />
                          Not included
                        </label>
                      )}
                    </li>
                  ))}
                </ul>
              </details>
            );
          })}
        </div>

        <div className="mt-4 flex gap-2">
          <Input
            value={ownAmenity}
            onChange={(e) => setOwnAmenity(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addOwnAmenity();
              }
            }}
            placeholder="Something not on the list…"
            aria-label="Add your own amenity"
            maxLength={60}
          />
          <Button variant="outline" onClick={addOwnAmenity}>
            <Plus className="size-4" />
            Add
          </Button>
        </div>
      </Panel>

      <Panel
        title="Things to know"
        description="House rules, safety and the cancellation policy. Templated items fill in from the times above."
      >
        <div className="grid gap-6 lg:grid-cols-3">
          {THING_TO_KNOW_GROUP_ORDER.map((group) => (
            <div key={group}>
              <p className="text-sm font-medium text-muted-foreground">
                {THING_TO_KNOW_GROUP_LABELS[group]}
              </p>
              <ul className="mt-2 space-y-2">
                {THINGS_TO_KNOW.filter((item) => item.group === group).map(
                  (item) => {
                    const key = `${group}:${item.code}`;
                    const checked = things.has(key);
                    return (
                      <li key={item.code}>
                        <label className="flex cursor-pointer items-start gap-2">
                          <Tick
                            checked={checked}
                            onChange={() => toggleThing(group, item.code, item.label)}
                          />
                          <span className="text-sm leading-relaxed text-foreground">
                            {fillTemplate(item.label, templateContext)}
                          </span>
                        </label>
                      </li>
                    );
                  },
                )}

                {customThings
                  .filter(([, value]) => value.group === group)
                  .map(([key, value]) => (
                    <li key={key} className="flex items-start gap-2">
                      <Input
                        value={value.label}
                        onChange={(e) =>
                          setThings((prev) =>
                            new Map(prev).set(key, {
                              ...value,
                              label: e.target.value,
                            }),
                          )
                        }
                        className="h-10 text-sm"
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Remove item"
                        className="size-10 shrink-0"
                        onClick={() => removeThing(key)}
                      >
                        <X className="size-4" />
                      </Button>
                    </li>
                  ))}
              </ul>

              <div className="mt-4 flex gap-2">
                <Input
                  value={draftCustom[group] ?? ""}
                  onChange={(e) =>
                    setDraftCustom((prev) => ({
                      ...prev,
                      [group]: e.target.value,
                    }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addCustomThing(group);
                    }
                  }}
                  placeholder="Add your own…"
                  className="h-10 text-sm"
                />
                <Button
                  variant="outline"
                  size="icon"
                  aria-label={`Add a ${THING_TO_KNOW_GROUP_LABELS[group]} item`}
                  className="size-10 shrink-0"
                  onClick={() => addCustomThing(group)}
                >
                  <Plus className="size-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="In your own words" description="Shown on the guest page when nothing is ticked above for that column.">
        <div className="grid gap-4 lg:grid-cols-2">
          <Field label="House rules">
            <Textarea value={houseRules} onChange={(e) => setHouseRules(e.target.value)} rows={4} maxLength={2000} />
          </Field>
          <Field label="Cancellation policy">
            <Textarea value={cancellationPolicy} onChange={(e) => setCancellationPolicy(e.target.value)} rows={4} maxLength={2000} />
          </Field>
        </div>
      </Panel>

      {error && (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-lg bg-destructive/8 p-4 text-sm text-destructive"
        >
          <AlertCircle className="mt-1 size-4 shrink-0" />
          {error}
        </p>
      )}

      <div className="sticky bottom-4 flex justify-end">
        <Button size="lg" onClick={save} disabled={saving} className="shadow-lg">
          {saving && <Loader2 className="animate-spin" />}
          Save listing
        </Button>
      </div>
    </div>
  );
}

function Tick({ checked, disabled, onChange }: { checked: boolean; disabled?: boolean; onChange: (checked: boolean) => void }) {
  return <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="mt-1 size-4 shrink-0 accent-(--primary)" />;
}

function Panel({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="soft-card p-6">
      <h2 className="text-sm font-semibold text-foreground">{title}</h2>
      {description && (
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      )}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <Label className="mb-2 text-sm font-semibold text-muted-foreground">
        {label}
      </Label>
      {children}
    </div>
  );
}
