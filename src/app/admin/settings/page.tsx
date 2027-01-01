import Link from "next/link";
import { ChevronRight, CircleHelp, CreditCard, Globe, Plug, ReceiptText, Share2, UserCog } from "lucide-react";
import { AdminPage, PageHeader } from "@/bo/components/admin/page-header";
import { requireAdminRole } from "@/bo/lib/auth/current-user";
import { SETTINGS_ROLES } from "@/bo/lib/auth/roles";
import { testLabelsHidden } from "@/lib/onboarding/demo-labels";

export const dynamic = "force-dynamic";

const SETTINGS = [
  { href: "/admin/site", icon: Globe, title: "Business and website", text: "Name, colour, phone, WhatsApp and guest requests." },
  { href: "/admin/gst", icon: ReceiptText, title: "GST (add-on)", text: "GST on your prices and GST invoices for guests.", ownerOnly: true },
  { href: "/admin/integrations", icon: Plug, title: "Booking sites and inbox", text: "Calendar links for Airbnb and others, and the mailbox that receives booking emails." },
  { href: "/admin/users", icon: UserCog, title: "Team", text: "Who can sign in, and what they can do.", ownerOnly: true },
  { href: "/admin/share", icon: Share2, title: "Share your website", text: "Your booking link and QR code." },
  { href: "/admin/billing", icon: CreditCard, title: "Billing", text: "Your Occupi plan and invoices.", ownerOnly: true },
  { href: "/admin/help", icon: CircleHelp, title: "How to use", text: "Step by step, and test data to practise with." },
];

export default async function SettingsPage() {
  const { user } = await requireAdminRole(SETTINGS_ROLES);
  const quiet = await testLabelsHidden();
  return (
    <AdminPage>
      <PageHeader title="Settings" description="Your business and everything it is connected to." />
      <ul className="mt-6 grid gap-4 md:grid-cols-2">
        {SETTINGS.filter((s) => !s.ownerOnly || user.role === "SUPER_ADMIN").map((s) => (
          <li key={s.href}>
            <Link href={s.href} className="soft-card flex items-center gap-4 p-4 transition-colors hover:border-brand-mist">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
                <s.icon className="size-6" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-foreground">{s.title}</span>
                <span className="block text-xs text-muted-foreground">{quiet && s.href === "/admin/help" ? "Step by step, from your first home." : s.text}</span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>
    </AdminPage>
  );
}
