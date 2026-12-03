import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Screen } from "@/components/screens";
export const dynamic = "force-dynamic";
export default async function Page({
  params,
}: {
  params: Promise<{ path?: string[] }>;
}) {
  const parts = (await params).path || [],
    [name, sub] = parts;
  const valid =
    !name ||
    ["login", "register", "sell", "dashboard", "saved", "statistics", "settings"].includes(
      name,
    )
      ? !sub
      : name === "browse"
        ? !sub || ["hostels", "categories"].includes(sub)
        : name === "requests"
          ? !sub || sub === "new"
          : name === "listings"
            ? Boolean(sub)
            : name === "messages";
  if (!valid || parts.length > 2) notFound();
  return (
    <Suspense fallback={<p>Opening the marketplace…</p>}>
      <Screen parts={parts} />
    </Suspense>
  );
}
