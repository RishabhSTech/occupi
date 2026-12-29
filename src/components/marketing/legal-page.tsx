import { PageIntro } from "./page-intro";

export function LegalPage({ title, lead, sections }: { title: string; lead: string; sections: [string, string[]][] }) {
  return (
    <>
      <PageIntro title={title} lead={lead} />
      <div className="mx-auto max-w-3xl px-4 py-10">
        <p className="rounded-xl border border-border bg-muted p-4 text-sm">This is a draft written from how the product works. It still needs legal review.</p>
        {sections.map(([heading, lines]) => (
          <section key={heading} className="border-b border-border py-6">
            <h2 className="text-2xl">{heading}</h2>
            <ul className="mt-2">{lines.map((l) => <li key={l} className="py-1">{l}</li>)}</ul>
          </section>
        ))}
      </div>
    </>
  );
}
