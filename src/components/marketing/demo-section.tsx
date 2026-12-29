import { InboxDemo } from "./inbox-demo";
import { SectionHead } from "./infographics";

export function DemoSection() {
  return (
    <section id="demo" aria-labelledby="demo-title" className="wrap scroll-mt-24 py-16 sm:py-24">
      <SectionHead id="demo-title" title="Watch an email become a booking" />
      <div className="mt-8">
        <InboxDemo />
      </div>
    </section>
  );
}
