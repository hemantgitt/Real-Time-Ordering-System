import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isStaffEmail } from "@/lib/staff";

// Keeps the staff session fresh and keeps everyone else out of /dashboard.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const { data } = await supabase.auth.getUser();
  const staff = isStaffEmail(data.user?.email);
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/dashboard") && !staff) return NextResponse.redirect(new URL("/login", request.url));
  if ((pathname === "/login" || pathname === "/signup") && staff) return NextResponse.redirect(new URL("/dashboard", request.url));
  return response;
}

export const config = { matcher: ["/dashboard/:path*", "/login", "/signup"] };
