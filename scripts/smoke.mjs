// Smoke test: walks the whole learner flow over HTTP, from sign-up to the progress of a set, and checks that two
// accounts cannot reach each other's data. Zero dependencies on purpose.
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
    cacheControl: response.headers.get("cache-control") ?? "",
    body: await response.text(),
  };
}

const signUp = (account, pass = password, confirmPassword = pass) =>
  request("/api/auth/signup", { method: "POST", form: { email: account.email, password: pass, confirmPassword } });
const signOut = () => request("/api/auth/signout", { method: "POST" });
const authError = (page, message) => `/auth/${page}?error=${encodeURIComponent(message)}`;
const signIn = (account, pass = password) =>
  request("/api/auth/signin", { method: "POST", form: { email: account.email, password: pass } });
const createSet = (name) => request("/api/sets", { method: "POST", form: { name } });
const renameSet = (setId, name) => request(`/api/sets/${setId}/rename`, { method: "POST", form: { name } });
const deleteSet = (setId) => request(`/api/sets/${setId}/delete`, { method: "POST" });
const pasteWords = (setId, intent, text) => request(`/sets/${setId}`, { method: "POST", form: { intent, text } });

// Steps run in order but do not pass values to each other: the id of account A's set is read from its /sets page
// and kept here. The pattern requires a UUID because the top bar also links to "/sets".
let setIdA = "";
const SET_LINK = /href="\/sets\/([0-9a-f-]{36})"/;
const renamedSetA = `Renamed set A ${run}`;
const missingSetId = "00000000-0000-4000-8000-000000000000";
const pastedList = [
  "der Hund ; pies",
  "",
  "die Katze ; kot",
  "ohne Semikolon",
  "der See ; jezioro ; die See",
  "Der  Hund ; Pies",
].join("\n");
const raceList = "das Fenster ; okno\nder Tisch ; stół";

// The word that account A corrects and later deletes. Its first answer was wrong, so without it "start" is 3 of 3.
let wordIdA = "";
const KATZE_LINK = /die Katze<\/span>.*?\/words\/([0-9a-f-]{36})"/s;
const wordPage = (form) =>
  request(`/sets/${setIdA}/words/${wordIdA}`, form ? { method: "POST", form } : { method: "GET" });

async function openWordA() {
  const set = await request(`/sets/${setIdA}`);
  wordIdA = KATZE_LINK.exec(set.body)?.[1] ?? "";
  return wordPage();
}

// Expectations are written before the ids are known, so they are replaced in the response.
const withoutSetId = (response) => ({
  ...response,
  location: response.location.replaceAll(setIdA, "ID"),
  body: response.body.replaceAll(setIdA, "ID"),
});

async function readSetIdA() {
  const response = await request("/sets");
  setIdA = SET_LINK.exec(response.body)?.[1] ?? "";
  return response;
}

// Two saves of the same new list at the same moment, then the set page: only the unique index can stop the second
// save from storing the pair again, because neither request sees the other's rows.
async function saveTwiceAtOnce() {
  await Promise.all([pasteWords(setIdA, "save", raceList), pasteWords(setIdA, "save", raceList)]);
  return request(`/sets/${setIdA}`);
}

// The session page carries the question in hidden fields; the current one is read from the page and kept here,
// and the right answer is looked up by the Polish meaning shown, so the steps do not depend on the order of words
// saved at the same moment.
const SESSION_WORD = /name="word_id" value="([0-9a-f-]{36})"/;
const SESSION_COUNT = /name="answer_count" value="(\d+)"/;
const germanFor = { pies: "der Hund", kot: "die Katze", okno: "das Fenster", stół: "der Tisch" };
let question = { wordId: "", answerCount: "", polish: "" };
let setIdB = "";

// Account A answers four words, one of them wrong, so "start" and "teraz" are both 3 of 4: the value occurs twice.
const PROGRESS_HINT = "Postęp pojawi się po pierwszej odpowiedzi w sesji.";
const PROGRESS_VALUE = "75% (3 z 4)";
const ANSWERED_ALL = "Odpowiedziano na 4 z 4 słówek.";

async function readQuestion() {
  const response = await request(`/sets/${setIdA}/session`);
  question = {
    wordId: SESSION_WORD.exec(response.body)?.[1] ?? "",
    answerCount: SESSION_COUNT.exec(response.body)?.[1] ?? "",
    polish: Object.keys(germanFor).find((polish) => response.body.includes(`>${polish}<`)) ?? "",
  };
  return response;
}

const answer = (setId, text, answerCount = question.answerCount) =>
  request(`/sets/${setId}/session`, {
    method: "POST",
    form: { word_id: question.wordId, answer_count: answerCount, answer: text },
  });

async function answerNextCorrectly() {
  await readQuestion();
  return answer(setIdA, germanFor[question.polish] ?? "unknown");
}

// A mistake on the last word, answered correctly before: "teraz" drops and "start" stays, so the two values differ.
async function failLastWord() {
  await answer(setIdA, "falsch", "1");
  return request(`/sets/${setIdA}`);
}

// Account B gets two words more than the daily pool. Pairs are numbered, so the answer follows from the question.
const poolList = Array.from({ length: 12 }, (_, i) => `Wort ${i + 1} ; słowo ${i + 1}`).join("\n");

async function usePoolOfB() {
  let last;
  for (let i = 0; i < 10; i++) {
    const { body } = await request(`/sets/${setIdB}/session`);
    const form = {
      word_id: SESSION_WORD.exec(body)?.[1] ?? "",
      answer_count: SESSION_COUNT.exec(body)?.[1] ?? "",
      answer: `Wort ${/>słowo (\d+)</.exec(body)?.[1]}`,
    };
    last = await request(`/sets/${setIdB}/session`, { method: "POST", form });
  }
  return last;
}

async function readSetIdB() {
  const response = await request("/sets");
  setIdB = SET_LINK.exec(response.body)?.[1] ?? "";
  return response;
}

// Expectations: `location` matches by prefix, `locationIs` must match exactly (a failed form post redirects to
// "/sets?error=...", which a prefix match on "/sets" would wrongly accept), `cacheControl` is that header, `includes` / `excludes` check the body,
// `matches` checks it against regular expressions, `count: [[text, n], ...]` requires each text to occur exactly n
// times in it.
const steps = [
  [
    "home introduces the app and leads to sign-up",
    () => request("/"),
    { status: 200, includes: ["Wortweg", 'lang="pl"', 'href="/auth/signup"'], excludes: ["Astro Starter"] },
  ],
  [
    "the sign-in page has a form for the sign-in endpoint",
    () => request("/auth/signin"),
    { status: 200, includes: ['action="/api/auth/signin" method="POST"', 'name="email"', 'name="password"'] },
  ],
  [
    "the sign-up page has a form for the sign-up endpoint",
    () => request("/auth/signup"),
    {
      status: 200,
      includes: [
        'action="/api/auth/signup" method="POST"',
        'name="email"',
        'name="password"',
        'name="confirmPassword"',
      ],
    },
  ],
  ["the dashboard of the starter is gone", () => request("/dashboard"), { status: 404 }],
  ["sets redirects anonymous user", () => request("/sets"), { status: 302, location: "/auth/signin" }],
  ["create set rejects anonymous user", () => createSet("anonymous"), { status: 302, location: "/auth/signin" }],
  [
    "set page redirects anonymous user",
    () => request(`/sets/${missingSetId}`),
    { status: 302, location: "/auth/signin" },
  ],
  [
    "session page redirects anonymous user",
    () => request(`/sets/${missingSetId}/session`),
    { status: 302, location: "/auth/signin" },
  ],
  [
    "word page redirects anonymous user",
    () => request(`/sets/${missingSetId}/words/${missingSetId}`),
    { status: 302, location: "/auth/signin" },
  ],
  [
    "renaming a set rejects anonymous user",
    () => renameSet(missingSetId, "anonymous"),
    { status: 302, location: "/auth/signin" },
  ],
  ["deleting a set rejects anonymous user", () => deleteSet(missingSetId), { status: 302, location: "/auth/signin" }],
  [
    "signup rejects a short password",
    () => signUp(accountA, "abc"),
    { status: 302, locationIs: authError("signup", "Hasło musi mieć co najmniej 6 znaków.") },
  ],
  [
    "signup rejects two different passwords",
    () => signUp(accountA, password, "different"),
    { status: 302, locationIs: authError("signup", "Hasła nie są takie same.") },
  ],
  [
    "signup without a form is an ordinary error",
    () => request("/api/auth/signup", { method: "POST" }),
    { status: 302, locationIs: authError("signup", "Podaj adres e-mail.") },
  ],
  [
    "signup explains an address that Supabase refuses",
    () => signUp({ email: `smoke-${run}@example..com` }),
    { status: 302, locationIs: authError("signup", "Podaj poprawny adres e-mail.") },
  ],
  ["signup creates account A and opens its sets", () => signUp(accountA), { status: 302, locationIs: "/sets" }],
  [
    "account A is signed in right after signup",
    () => request("/sets"),
    { status: 200, includes: ["Nie masz jeszcze żadnego zestawu.", accountA.email] },
  ],
  ["home sends a signed-in user to the sets", () => request("/"), { status: 302, locationIs: "/sets" }],
  [
    "the sign-in page sends a signed-in user to the sets",
    () => request("/auth/signin"),
    { status: 302, locationIs: "/sets" },
  ],
  [
    "the sign-up page sends a signed-in user to the sets",
    () => request("/auth/signup"),
    { status: 302, locationIs: "/sets" },
  ],
  ["account A signs out", signOut, { status: 302, locationIs: "/" }],
  [
    "signup rejects an address already taken",
    () => signUp(accountA),
    { status: 302, locationIs: authError("signup", "Konto z tym adresem już istnieje. Zaloguj się.") },
  ],
  [
    "signin rejects wrong password",
    () => signIn(accountA, "wrong"),
    { status: 302, locationIs: authError("signin", "Nieprawidłowy e-mail lub hasło.") },
  ],
  [
    "the sign-in page shows the error",
    () => request(authError("signin", "Nieprawidłowy e-mail lub hasło.")),
    { status: 200, includes: ['role="alert"', "Nieprawidłowy e-mail lub hasło."] },
  ],
  ["signin opens the sets", () => signIn(accountA), { status: 302, locationIs: "/sets" }],
  ["account A creates a set", () => createSet(accountA.setName), { status: 302, locationIs: "/sets" }],
  [
    // Without no-store the browser's "back" button shows the sets after signing out.
    "account A sees its set, not kept by the browser",
    readSetIdA,
    { status: 200, cacheControl: "private, no-store", includes: [accountA.setName, `href="/sets/`] },
  ],
  [
    "account A previews a pasted list",
    () => pasteWords(setIdA, "preview", pastedList),
    {
      status: 200,
      includes: [
        "der Hund",
        "die Katze",
        "brak średnika",
        "za dużo średników",
        "powtórzone na liście",
        "Zapisz rozpoznane (2)",
      ],
    },
  ],
  [
    "account A saves the list",
    () => pasteWords(setIdA, "save", pastedList),
    { status: 200, includes: ["Zapisane słówka: 2"] },
  ],
  [
    "account A sees the saved words",
    () => request(`/sets/${setIdA}`),
    // The text field's placeholder also contains these words, so only the word list markup proves they were saved.
    { status: 200, includes: ['<span lang="de">der Hund</span>', '<span lang="de">die Katze</span>'] },
  ],
  [
    "saving the same list again adds nothing",
    () => pasteWords(setIdA, "save", pastedList),
    { status: 200, includes: ["Zapisane słówka: 0", "już jest w zestawie"] },
  ],
  [
    "two simultaneous saves store each word once",
    saveTwiceAtOnce,
    {
      status: 200,
      count: [
        ['<span lang="de">das Fenster</span>', 1],
        ['<span lang="de">der Tisch</span>', 1],
      ],
    },
  ],
  [
    "the set shows no progress before the first answer",
    () => request(`/sets/${setIdA}`),
    { status: 200, includes: [PROGRESS_HINT], excludes: ["Odpowiedziano na"] },
  ],
  [
    // The question shows only the Polish meaning: the German answer must not be anywhere in the page.
    "account A starts a review session",
    readQuestion,
    { status: 200, includes: [">pies<", "Nowe na dziś: 4"], excludes: ["Hund"] },
  ],
  [
    "an answer with capitals and extra spaces is correct",
    () => answer(setIdA, "Der  Hund"),
    { status: 200, includes: ["Poprawnie", '<span lang="de">der Hund</span>', "(jutro)"] },
  ],
  [
    "sending the same answer again changes nothing",
    () => answer(setIdA, "Der  Hund"),
    // A repeat shows the verdict saved first; the database check below proves nothing was saved twice.
    { status: 200, includes: ["Ta odpowiedź została już zapisana.", "Poprawnie"], excludes: ["Twoja odpowiedź:"] },
  ],
  ["the session moves on to the next word", readQuestion, { status: 200, includes: [">kot<", "Nowe na dziś: 3"] }],
  [
    "a wrong answer shows the correct form",
    () => answer(setIdA, "der Kater"),
    { status: 200, includes: ["Błąd", '<span lang="de">die Katze</span>', "(jutro)"] },
  ],
  ["account A answers the third word", answerNextCorrectly, { status: 200, includes: ["Poprawnie"] }],
  ["account A answers the fourth word", answerNextCorrectly, { status: 200, includes: ["Poprawnie"] }],
  [
    "the session ends with the progress of the set",
    () => request(`/sets/${setIdA}/session`),
    { status: 200, includes: ["Na dziś koniec.", ANSWERED_ALL], count: [[PROGRESS_VALUE, 2]] },
  ],
  [
    "the set page shows the same progress",
    () => request(`/sets/${setIdA}`),
    { status: 200, includes: [ANSWERED_ALL], excludes: [PROGRESS_HINT], count: [[PROGRESS_VALUE, 2]] },
  ],
  [
    "a later mistake lowers teraz but not start",
    failLastWord,
    { status: 200, matches: [/>Start<.*75% \(3 z 4\).*>Teraz<.*50% \(2 z 4\)/s] },
  ],
  ["create set rejects empty name", () => createSet("   "), { status: 302, location: "/sets?error=" }],
  [
    "the word page shows the word in two separate forms",
    openWordA,
    {
      status: 200,
      includes: ['value="die Katze"', 'value="kot"', 'name="intent" value="save"', 'name="intent" value="delete"'],
      matches: [/<form method="POST"[^>]*>.*value="save".*<\/form>.*<form method="POST"[^>]*>.*value="delete"/s],
    },
  ],
  [
    "correcting a word rejects an empty side and keeps the typed text",
    () => wordPage({ intent: "save", german: "  ", polish: "kotek" }),
    { status: 200, includes: ["Podaj słówko niemieckie.", 'value="kotek"'] },
  ],
  [
    "correcting a word rejects a pair already in the set",
    () => wordPage({ intent: "save", german: "Der  HUND", polish: "Pies" }),
    {
      status: 200,
      includes: ["Ta para już jest w zestawie."],
      count: [['aria-describedby="form-error"', 2]],
    },
  ],
  [
    "account A corrects a word",
    async () => withoutSetId(await wordPage({ intent: "save", german: " die  Hauskatze ", polish: "kot" })),
    { status: 302, locationIs: "/sets/ID?word=saved" },
  ],
  [
    "the set shows the corrected word and the same progress",
    () => request(`/sets/${setIdA}?word=saved`),
    {
      status: 200,
      includes: ["Słówko zapisane.", '<span lang="de">die Hauskatze</span>', "Słówka (4)"],
      excludes: ["die Katze</span>"],
      matches: [/>Start<.*75% \(3 z 4\).*>Teraz<.*50% \(2 z 4\)/s],
    },
  ],
  [
    // Names every JavaScript object inherits: a message looked up in a plain object would be a function.
    "an unknown message in the address changes nothing on the set page",
    () => request(`/sets/${setIdA}?word=valueOf`),
    { status: 200, includes: ["Słówka (4)", "Ustawienia zestawu"], excludes: ['role="status"'] },
  ],
  [
    "an unknown message in the address changes nothing on the list",
    () => request("/sets?deleted=valueOf"),
    { status: 200, includes: [accountA.setName], excludes: ['role="status"'] },
  ],
  [
    "the set page has the rename form and the delete link",
    async () => withoutSetId(await request(`/sets/${setIdA}`)),
    { status: 200, includes: ['<form method="POST" action="/api/sets/ID/rename"', 'href="/sets/ID/delete"'] },
  ],
  [
    "renaming a set rejects an empty name",
    async () => withoutSetId(await renameSet(setIdA, "   ")),
    { status: 302, location: "/sets/ID?error=" },
  ],
  [
    "account A renames its set",
    async () => withoutSetId(await renameSet(setIdA, renamedSetA)),
    { status: 302, locationIs: "/sets/ID?renamed=1" },
  ],
  [
    "the set page shows the new name",
    () => request(`/sets/${setIdA}?renamed=1`),
    { status: 200, includes: [renamedSetA, "Nazwa zapisana."], excludes: [accountA.setName] },
  ],
  ["signout clears session", signOut, { status: 302, locationIs: "/" }],
  ["the sets are closed after signout", () => request("/sets"), { status: 302, location: "/auth/signin" }],
  ["signup creates account B", () => signUp(accountB), { status: 302, locationIs: "/sets" }],
  ["account B creates a set", () => createSet(accountB.setName), { status: 302, locationIs: "/sets" }],
  [
    // Account B must see its own set (the list works) and must not see account A's set (row level security works).
    "account B sees only its own set",
    readSetIdB,
    { status: 200, includes: [accountB.setName], excludes: [accountA.setName, renamedSetA] },
  ],
  [
    "account B cannot open the set of account A",
    () => request(`/sets/${setIdA}`),
    { status: 404, excludes: ["der Hund", "Odpowiedziano na"] },
  ],
  [
    "account B cannot add words to the set of account A",
    () => pasteWords(setIdA, "save", "das Auto ; samochód"),
    { status: 404, excludes: ["Zapisane słówka"] },
  ],
  [
    "account B cannot open the session of account A",
    () => request(`/sets/${setIdA}/session`),
    { status: 404, excludes: ["Powtórki na dziś", "Odpowiedziano na"] },
  ],
  [
    "account B cannot answer in the session of account A",
    () => answer(setIdA, "der Tisch"),
    { status: 404, excludes: ["Poprawnie", "Błąd"] },
  ],
  [
    // Through its own set B reaches answer_word with A's word id: the database must refuse it.
    "account B cannot answer a word of account A through its own set",
    () => answer(setIdB, "der Tisch"),
    { status: 404, includes: ["Nie znaleziono słówka."] },
  ],
  [
    "account B cannot open the delete page of account A",
    () => request(`/sets/${setIdA}/delete`),
    { status: 404, excludes: [renamedSetA, "Usuń na stałe"] },
  ],
  ["account B cannot open a word of account A", () => wordPage(), { status: 404, excludes: ["Hauskatze"] }],
  [
    "account B cannot correct a word of account A",
    () => wordPage({ intent: "save", german: "x", polish: "x" }),
    { status: 404, excludes: ["Hauskatze"] },
  ],
  ["account B cannot delete a word of account A", () => wordPage({ intent: "delete" }), { status: 404 }],
  [
    // Its own set, but the word of account A: the address alone must not reach the word.
    "account B cannot open a word of account A through its own set",
    () => request(`/sets/${setIdB}/words/${wordIdA}`),
    { status: 404, includes: ["Nie znaleziono słówka."], excludes: ["Hauskatze"] },
  ],
  [
    "account B saves more words than the daily pool",
    () => pasteWords(setIdB, "save", poolList),
    { status: 200, includes: ["Zapisane słówka: 12"] },
  ],
  [
    "the session offers 10 of the 12 new words",
    () => request(`/sets/${setIdB}/session`),
    { status: 200, includes: [">słowo 1<", "Powtórki na dziś: 0 · Nowe na dziś: 10"] },
  ],
  ["account B answers the whole pool", usePoolOfB, { status: 200, includes: ["Poprawnie", ">Wort 10</span>"] }],
  [
    "the session ends and says how many new words wait for tomorrow",
    () => request(`/sets/${setIdB}/session`),
    {
      status: 200,
      includes: ["Na dziś koniec.", "Jutro czekają kolejne (zostało: 2).", "Odpowiedziano na 10 z 12 słówek."],
      excludes: ['name="word_id"'],
    },
  ],
  // The steps above stop at the page: account B does not even see the set. The policies on words themselves are
  // checked without the page in supabase/tests/word_management.test.sql.
  // What these attempts did to the set is checked below, when account A opens it again.
  [
    "account B cannot rename the set of account A",
    async () => withoutSetId(await renameSet(setIdA, "Taken over")),
    { status: 302, locationIs: "/sets/ID" },
  ],
  [
    "account B cannot delete the set of account A",
    () => deleteSet(setIdA),
    { status: 302, locationIs: "/sets?deleted=gone" },
  ],
  ["signout clears session of account B", signOut, { status: 302, locationIs: "/" }],
  ["account A signs in again", () => signIn(accountA), { status: 302, locationIs: "/sets" }],
  [
    "the set of account A kept its name, words and progress",
    () => request(`/sets/${setIdA}`),
    { status: 200, includes: [renamedSetA, "Słówka (4)", "50% (2 z 4)", ">die Hauskatze</span> — kot"] },
  ],
  [
    "account A deletes a word",
    async () => withoutSetId(await wordPage({ intent: "delete" })),
    { status: 302, locationIs: "/sets/ID?word=deleted" },
  ],
  [
    "the set no longer shows or counts the deleted word",
    () => request(`/sets/${setIdA}?word=deleted`),
    {
      status: 200,
      includes: ["Słówko usunięte.", "Słówka (3)"],
      excludes: ["Hauskatze"],
      matches: [/>Start<.*100% \(3 z 3\).*>Teraz<.*67% \(2 z 3\)/s],
    },
  ],
  [
    "deleting the word again finds nothing",
    async () => withoutSetId(await wordPage({ intent: "delete" })),
    { status: 302, locationIs: "/sets/ID?word=gone" },
  ],
  ["the deleted word has no page", () => wordPage(), { status: 404, includes: ["Nie znaleziono słówka."] }],
  [
    "the delete page names the set and its words",
    async () => withoutSetId(await request(`/sets/${setIdA}/delete`)),
    {
      status: 200,
      includes: [
        renamedSetA,
        "Słówka w zestawie: 3",
        "Usuń na stałe",
        '<form method="POST" action="/api/sets/ID/delete"',
      ],
    },
  ],
  [
    "opening the delete page deletes nothing",
    () => request(`/sets/${setIdA}`),
    { status: 200, includes: ["Słówka (3)"] },
  ],
  ["account A deletes its set", () => deleteSet(setIdA), { status: 302, locationIs: "/sets?deleted=1" }],
  [
    "the deleted set is gone from the list",
    () => request("/sets?deleted=1"),
    { status: 200, includes: ["Zestaw usunięty."], excludes: [renamedSetA] },
  ],
  ["the deleted set has no page", () => request(`/sets/${setIdA}`), { status: 404, excludes: [renamedSetA] }],
  ["deleting the set again finds nothing", () => deleteSet(setIdA), { status: 302, locationIs: "/sets?deleted=gone" }],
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
  if (expected.cacheControl !== undefined && actual.cacheControl !== expected.cacheControl) {
    problems.push(`Cache-Control: ${expected.cacheControl}`);
  }
  for (const text of expected.includes ?? []) {
    if (!actual.body.includes(text)) problems.push(`body containing "${text}"`);
  }
  for (const text of expected.excludes ?? []) {
    if (actual.body.includes(text)) problems.push(`body without "${text}"`);
  }
  for (const pattern of expected.matches ?? []) {
    if (!pattern.test(actual.body)) problems.push(`body matching ${pattern}`);
  }
  for (const [text, times] of expected.count ?? []) {
    const found = actual.body.split(text).length - 1;
    if (found !== times) problems.push(`"${text}" exactly ${times} time(s), found ${found}`);
  }
  return problems;
}

let failed = 0;
for (const [name, runStep, expected] of steps) {
  const started = Date.now();
  const actual = await runStep();
  const ms = Date.now() - started;
  const problems = check(actual, expected);
  console.log(`${problems.length ? "FAIL" : "PASS"}  ${name}  -> ${actual.status} ${actual.location} (${ms} ms)`);
  if (problems.length) {
    failed++;
    console.log(`      expected ${problems.join(", ")}`);
  }
}

console.log(failed ? `\n${failed} step(s) failed` : "\nAll smoke steps passed");
process.exit(failed ? 1 : 0);
