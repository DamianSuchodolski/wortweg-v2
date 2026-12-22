// Smoke test: proves the built app, the Cloudflare adapter, the Supabase auth flow and per-learner data isolation
// still work together. Zero dependencies on purpose.
// Run against a live server: BASE_URL=http://localhost:4321 node scripts/smoke.mjs

const BASE_URL = process.env.BASE_URL ?? "http://localhost:4321";
const run = Date.now();
const password = "Smoke-Test-Passw0rd!";
const accountA = { email: `smoke-${run}-a@example.com`, setName: `Smoke set A ${run}` };
const accountB = { email: `smoke-${run}-b@example.com`, setName: `Smoke set B ${run}` };
const jar = new Map();

function cookieHeader() {
  return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
}

function storeCookies(response) {
  for (const raw of response.headers.getSetCookie()) {
    const [pair, ...attrs] = raw.split(";");
    const [name, ...rest] = pair.split("=");
    const expired = attrs.some((a) => /max-age=0/i.test(a.trim()));
    if (expired) jar.delete(name.trim());
    else jar.set(name.trim(), rest.join("="));
  }
}

async function request(path, { method = "GET", form } = {}) {
  const response = await fetch(BASE_URL + path, {
    method,
    redirect: "manual",
    headers: {
      Cookie: cookieHeader(),
      Origin: BASE_URL,
      ...(form ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
    },
    body: form ? new URLSearchParams(form).toString() : undefined,
  });
  storeCookies(response);
  return {
    status: response.status,
    location: response.headers.get("location") ?? "",
    body: await response.text(),
  };
}

const signUp = (account) => request("/api/auth/signup", { method: "POST", form: { email: account.email, password } });
const signIn = (account, pass = password) =>
  request("/api/auth/signin", { method: "POST", form: { email: account.email, password: pass } });
const createSet = (name) => request("/api/sets", { method: "POST", form: { name } });

// Expectations: `location` matches by prefix, `locationIs` must match exactly (a failed form post redirects to
// "/sets?error=...", which a prefix match on "/sets" would wrongly accept), `includes` / `excludes` check the body.
const steps = [
  ["home renders", () => request("/"), { status: 200 }],
  ["dashboard redirects anonymous user", () => request("/dashboard"), { status: 302, location: "/auth/signin" }],
  ["sets redirects anonymous user", () => request("/sets"), { status: 302, location: "/auth/signin" }],
  ["create set rejects anonymous user", () => createSet("anonymous"), { status: 302, location: "/auth/signin" }],
  ["signup creates account A", () => signUp(accountA), { status: 302, location: "/auth/confirm-email" }],
  ["signin rejects wrong password", () => signIn(accountA, "wrong"), { status: 302, location: "/auth/signin?error=" }],
  ["signin accepts correct password", () => signIn(accountA), { status: 302, locationIs: "/" }],
  ["dashboard renders for signed-in user", () => request("/dashboard"), { status: 200 }],
  ["account A creates a set", () => createSet(accountA.setName), { status: 302, locationIs: "/sets" }],
  ["account A sees its set", () => request("/sets"), { status: 200, includes: [accountA.setName] }],
  ["create set rejects empty name", () => createSet("   "), { status: 302, location: "/sets?error=" }],
  ["signout clears session", () => request("/api/auth/signout", { method: "POST" }), { status: 302, locationIs: "/" }],
  ["dashboard redirects after signout", () => request("/dashboard"), { status: 302, location: "/auth/signin" }],
  ["signup creates account B", () => signUp(accountB), { status: 302, location: "/auth/confirm-email" }],
  ["signin accepts account B", () => signIn(accountB), { status: 302, locationIs: "/" }],
  ["account B creates a set", () => createSet(accountB.setName), { status: 302, locationIs: "/sets" }],
  [
    // Account B must see its own set (the list works) and must not see account A's set (row level security works).
    "account B sees only its own set",
    () => request("/sets"),
    { status: 200, includes: [accountB.setName], excludes: [accountA.setName] },
  ],
  ["signout clears session of account B", () => request("/api/auth/signout", { method: "POST" }), { status: 302 }],
];

function check(actual, expected) {
  const problems = [];
  if (actual.status !== expected.status) problems.push(`status ${expected.status}`);
  if (expected.location !== undefined && !actual.location.startsWith(expected.location)) {
    problems.push(`location starting with ${expected.location}`);
  }
  if (expected.locationIs !== undefined && actual.location !== expected.locationIs) {
    problems.push(`location exactly ${expected.locationIs}`);
  }
  for (const text of expected.includes ?? []) {
    if (!actual.body.includes(text)) problems.push(`body containing "${text}"`);
  }
  for (const text of expected.excludes ?? []) {
    if (actual.body.includes(text)) problems.push(`body without "${text}"`);
  }
  return problems;
}

let failed = 0;
for (const [name, runStep, expected] of steps) {
  const actual = await runStep();
  const problems = check(actual, expected);
  console.log(`${problems.length ? "FAIL" : "PASS"}  ${name}  -> ${actual.status} ${actual.location}`);
  if (problems.length) {
    failed++;
    console.log(`      expected ${problems.join(", ")}`);
  }
}

console.log(failed ? `\n${failed} step(s) failed` : "\nAll smoke steps passed");
process.exit(failed ? 1 : 0);
