export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-9 border-t border-border pt-8">
      <h2 className="text-3xl text-foreground">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}
