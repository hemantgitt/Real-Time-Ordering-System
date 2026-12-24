import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { isStaffEmail } from "@/lib/staff";

export async function supabaseServer() {
  const store = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          /* called from a Server Component: the proxy refreshes the session instead */
        }
      },
    },
  });
}

/** The signed-in staff member, or null. Verified with Supabase, not just read from the cookie. */
export async function getStaff() {
  const sb = await supabaseServer();
  const { data } = await sb.auth.getUser();
  return isStaffEmail(data.user?.email) ? data.user : null;
}
