import { Home, Users, Wrench } from "lucide-react";
import Link from "next/link";
import { FlowStrip, SectionHead } from "./infographics";

export function Story() {
  return (
    <section aria-labelledby="story-title" className="bg-mist">
      <div className="wrap py-16 sm:py-20">
        <SectionHead id="story-title" title="Built for running real homes" />
        <FlowStrip
          className="mx-auto mt-10 max-w-3xl"
          label="How Occupi started"
          nodes={[
            { label: "A homestay in Indore", sub: "Bookings in too many places", icon: Home, tone: "sun" },
            { label: "Built its own tool", sub: "Calendar, emails, booking site", icon: Wrench, tone: "direct" },
            { label: "Open to every host", sub: "Each host's data kept apart", icon: Users, tone: "deep" },
          ]}
        />
        <p className="mt-8 text-center"><Link href="/about" className="link">Read about Occupi</Link></p>
      </div>
    </section>
  );
}
