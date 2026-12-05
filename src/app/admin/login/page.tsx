import Login from "@/features/admin/login";
import { publicConfig, serverKey } from "@/lib/supabase/config";
export const metadata = {
  title: "Acesso profissional | Imperial Barber",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";
export default function Page() {
  const { url, key } = publicConfig();
  return <Login configured={Boolean(url && key && serverKey())} />;
}
