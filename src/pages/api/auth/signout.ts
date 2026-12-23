import type { APIRoute } from "astro";
import { createClient } from "@/lib/supabase";

export const POST: APIRoute = async (context) => {
  const supabase = createClient(context.request.headers, context.cookies);
  if (supabase) {
    const { error } = await supabase.auth.signOut();
    if (error) {
      // The session is still valid, so the middleware will send the learner from "/" back to the sets.
      // eslint-disable-next-line no-console
      console.error("sign-out failed", { code: error.code, status: error.status });
    }
  }
  return context.redirect("/");
};
