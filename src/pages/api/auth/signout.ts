import type { APIRoute } from "astro";
import { createClient } from "@/lib/supabase";

export const POST: APIRoute = async (context) => {
  const supabase = createClient(context.request.headers, context.cookies);
  if (supabase) {
    const { error } = await supabase.auth.signOut();
    if (error) {
      // The cookies are cleared anyway; what may stay valid until it expires is the session on the Supabase side.
      // eslint-disable-next-line no-console
      console.error("sign-out failed", { code: error.code, status: error.status });
    }
  }
  const response = context.redirect("/");
  // The "back" button would still show pages that came from a form (a pasted list, a verdict); the pages opened by
  // address are covered by no-store in the middleware.
  response.headers.set("Clear-Site-Data", '"cache"');
  return response;
};
