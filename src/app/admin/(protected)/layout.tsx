import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import Shell from "@/features/admin/shell";
import { defaultSettings } from "@/lib/defaults";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Painel | Imperial Barber",
  robots: { index: false, follow: false },
};
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  let email = "";
  let logoUrl = defaultSettings.logoUrl;
  try {
    const admin = await requireAdmin();
    email = admin.email || "";
    const { data } = await admin.db
      .from("site_settings")
      .select("content")
      .single();
    if (typeof data?.content?.logoUrl === "string")
      logoUrl = data.content.logoUrl;
  } catch {
    redirect("/admin/login");
  }
  return (
    <Shell email={email} logoUrl={logoUrl}>
      {children}
    </Shell>
  );
}
