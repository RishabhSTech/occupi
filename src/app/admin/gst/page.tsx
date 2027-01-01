import { Card, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { requireMembership } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { getGstSettings } from "@/lib/billing/guest-invoice";
import { AskForGst } from "./ask-for-gst";
import { GstForm } from "./gst-form";

export default async function GstPage() {
  const m = await requireMembership();
  if (!can(m.role, "members:write")) {
    return <PageHeader title="GST" description="Only the owner of the business can change GST settings." />;
  }
  const settings = await getGstSettings({ userId: m.userId, organizationId: m.organizationId, role: m.role });
  return (
    <div className="columns">
      <PageHeader title="GST" description="An add-on for businesses registered for GST. Without it, no GST is added to your prices." />
      <Card>
        {settings.addon ? (
          <>
            <CardTitle>Your GST details</CardTitle>
            <p className="mt-1 text-muted-foreground">Once your GSTIN is saved, GST is added on top of your prices: 5% up to ₹7,500 a night, 18% above that. You can then make a GST invoice from any confirmed direct booking. Please confirm the rates with your accountant.</p>
            <GstForm initial={settings} />
          </>
        ) : (
          <>
            <CardTitle>You don&apos;t need GST to use Occupi</CardTitle>
            <p className="mt-1 text-muted-foreground">If your business is registered for GST, the add-on puts GST on guest prices and makes GST invoices for your guests.</p>
            <AskForGst />
          </>
        )}
      </Card>
    </div>
  );
}
