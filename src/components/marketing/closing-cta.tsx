import { ClaimForm } from "./claim-form";

export function ClosingCta({ title = "Give your stay its own front door" }: { title?: string }) {
  return (
    <section aria-label={title} className="bg-[#1f6f5c] px-4 py-16 text-center text-white">
      <h2 className="text-3xl sm:text-4xl">{title}</h2>
      <div className="mt-7"><ClaimForm center /></div>
    </section>
  );
}
