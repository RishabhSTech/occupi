import { redirect } from "next/navigation";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  redirect(`/admin/reservations?id=${encodeURIComponent((await params).id)}`);
}
