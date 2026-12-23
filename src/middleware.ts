import { defineMiddleware } from "astro:middleware";
import { createClient } from "@/lib/supabase";

const PROTECTED_ROUTES = ["/sets"];
/** Pages with nothing to offer a signed-in learner; they lead to the sets instead. */
const GUEST_ROUTES = ["/", "/auth/signin", "/auth/signup", "/auth/confirm-email"];

export const onRequest = defineMiddleware(async (context, next) => {
  const supabase = createClient(context.request.headers, context.cookies);

  if (supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    context.locals.user = user ?? null;
  } else {
    context.locals.user = null;
  }

  // Match the route itself or anything below it, so "/sets" does not also catch e.g. "/settings".
  const { pathname } = context.url;
  if (PROTECTED_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`))) {
    if (!context.locals.user) {
      return context.redirect("/auth/signin");
    }
    const response = await next();
    // Without this the "back" button shows the learner's sets after signing out. Only for pages opened by address:
    // going back to the result of a form would otherwise end in the browser's "document expired" page.
    if (context.request.method === "GET") {
      response.headers.set("Cache-Control", "private, no-store");
    }
    return response;
  }

  if (context.locals.user && GUEST_ROUTES.includes(pathname.replace(/(.)\/$/, "$1"))) {
    return context.redirect("/sets");
  }

  return next();
});
