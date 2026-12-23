# Bina (בינה) – how the code is written

An AI assistant for managers; its main chat bot is Binbot (בינבוט): Vite + React 18 in `src/`, Express in `server/`, types shared by both in `shared/`.
Run with `npm run dev` (web on 5173, server on `API_PORT`, default 3001).

## Checks before calling a change done

- `npm run typecheck` (`tsc -p .`) passes.
- `npm run format:check` passes (`npm run format` fixes it). Prettier is the only formatter: no hand formatting rules.
- `npx vite build` passes.
- `npm test` passes. A new or changed rule on the server gets a test next to it (`work.ts` → `work.test.ts`).
- A change to what a screen shows is checked in the browser, not only by the compiler.

## Where code goes

```
src/
├── App.tsx, main.tsx   # providers; the setup screen, or the menu + Router + chat
├── router/             # the route table (routes.tsx), matching, Router; a new screen is one line in ROUTES
├── pages/{area}/{Page}/ # one folder per page
├── components/{area}/  # used by several pages of one area (projects, people, agents, …)
├── components/ui/      # generic UI used anywhere (Card, BackLink, ConfirmButton, fields, …)
├── charts/             # graphs; each big one in its own folder
├── chat/               # the chat: provider, messages, composer, agent chat
├── lib/                # hooks and helpers with no UI (api, hooks, format, …)
└── styles/             # global CSS
server/
├── index.ts            # the security checks, mounting the routes, the start
├── testing.ts          # for the tests: startClean(), expectRefusal() (testing.setup.ts runs before each test file)
├── routes/             # one file per area of the API; the only place that knows Express
├── core/               # what every area uses: errors.ts, http.ts (route), data.ts, files.ts, llm.ts, structured.ts
├── connectors/         # Jira, GitHub, Outlook: fetching, syncing, and the writes to Jira
├── people/, projects/, worlds/, initiatives/  # the rules and the saved data of each area
├── agents/             # everything that asks the model, and the scheduler
└── data/               # the mock data, and the user's own saved files (git-ignored)
shared/types.ts         # every type the server sends and the client reads
```

A page folder holds everything only that page uses:

```
pages/{area}/{Page}/
├── {Page}.tsx          # the page: hooks, derived values, JSX
├── {Part}.tsx          # its sub-components, flat, one per file
├── {Page}.store.ts     # constants: labels, column headings, steps, empty values, local types
├── {Page}.utils.ts     # pure logic, no React
├── use{Something}.ts   # the page's logic when it is more than a few lines
└── {Page}.module.css   # styles only this page uses
```

- Code needed by a second page moves out of the page folder, to `components/{area}/`, `components/ui/` or `lib/`.
  Never import from another page's folder.
- A folder with many parts may group them in a sub-folder (`IdeaPage/steps/`).
- Classes shared by many screens stay global in `styles/`; the rest goes in a `.module.css` next to its component.
- Imports use the aliases `@/` (src), `@shared/` and `@server/`, with the file extension (`.ts`/`.tsx`).
  Type-only imports use `import type`.

## Components

- One component per file, exported as `default`, named like the file (PascalCase).
  Small helpers used only inside that file stay in it, unexported.
- The body of a component holds only hook calls, values derived from them, and JSX.
  Logic longer than a few lines goes to a hook (`useIdeaWizard`, `useTeamDocument`) or to a `.utils.ts` function.
- Event handlers are named functions: `handleSave`, `handleDelete`, not long inline arrows.
- Props have a named type (`type XProps = {…}`), with a short comment on any prop whose meaning is not obvious.
- Reuse the shared pieces before writing new ones:
  - `PageStatus` / `PageMessage` – loading and error of a page.
  - `Card`, `Stat`, `BackLink`, `ConfirmButton`, `CreateByName`, `NameDescriptionForm`.
  - `TextField`, `TextAreaField`, `SelectField` – a labelled form field.
  - `TaskLink` / `linkTasks`, `StatusBadge`, `HealthBadge`, `ProgressBar`, `AgentHeader`, `TeamSelect`.
- Every list shows something when it is empty (`<p className="muted">…</p>`), and every action shows its error.

## Data from the server

- Reading: `useApi<T>(url)` from `lib/hooks.ts` (loading, error, `setData`, `reload`).
- Changing: `useAction()` (`busy`, `error`, `run`) with `api<T>(method, url, body)` from `lib/api.ts`.
- `fetch` directly only where `api()` cannot do it: a streamed answer (chat, building a graph) or a file upload.
- Keep one source for each piece of data: derive values instead of copying them into more state.

## Server

- A route only reads the request and calls one function: `route((req) => updateWorld(req.params.id, req.body ?? {}))`.
  `route` (`core/http.ts`) answers with the result as JSON and turns errors into answers, so no `try/catch` in a route.
  Only a streamed answer or a file download is written by hand, with `sendError` / `messageOf`.
- Rules live in the area's own files, never in a route and never only on the screen.
- A broken rule is `need(condition, 'הודעה בעברית')` (`core/errors.ts`), with `404` as a third argument when something
  was not found. There is one error type for the user, `AppError`; do not add error classes per module.
- The text of any other error never reaches the screen: it is logged, and the user gets a general message. So an error
  worth showing (Jira refused, the calendar link is wrong) must be an `AppError`, or an `UpstreamError` when another
  service answered with an error status.
- Every call to the model goes through `core/llm.ts`, which checks the API key and makes its errors readable.
  Call `requireLlm()` only to fail before other work starts.
- Areas and agents may import from `core/`; `core/` never imports from an area, an agent or a route.
  The one exception is `data.ts`, which builds the live data with `connectors/build.ts` and `connectors/util.ts`.
- Files are saved only with `writeFileSafe`. Each saved file has a variable in `process.env` that moves it
  (`WORK_FILE`, `WORLDS_DIR`, …): test on a copy, never on the files in `server/data`, which hold the user's records.
  A new one is also added to `testing.setup.ts`, which moves them all to a temporary folder for the tests.
- Tests call the area's functions on the mock data (its "today" is 2026-12-02), and never the model or a real service.
- What the model proposes changes nothing until the user approves it.
- The server listens on 127.0.0.1 only and refuses other hosts and origins.
- New and touched server code gets types for its parameters, although `noImplicitAny` is still off.

## Effects and state

- Avoid `useEffect`. Prefer event handlers, derived values, `key` to reset a component, `useApi`, `useInterval`.
  An effect is for syncing with something outside React (localStorage, a subscription, scrolling, focus),
  with a comment saying so.
- Keep state as low in the tree as it can be.
- `localStorage` is used on purpose for what belongs to this browser (chats, the idea draft, preferences),
  always through small read/save helpers that survive a missing or full storage.
- No `useMemo` / `useCallback` / `React.memo` unless a measured slowness needs it.

## Types

- No `any`. Use a type from `shared/types.ts`, a local type, `unknown`, or a generic.
- A shape the server sends is an `interface` in `shared/types.ts`, and the server function that builds it is
  annotated with it, so both sides break together.
- Exported functions and hooks declare their return type. Local variables rely on inference.
- `strict` is off for now; new code is written as if `strictNullChecks` were on.

## Naming and comments

- Full, descriptive names for variables and functions (`selectedTasks`, `calculateLoad`). One-letter names only
  as the parameter of a one-line arrow (`tasks.filter((t) => t.done)`).
- Constants that are fixed for the app: `SCREAMING_SNAKE_CASE` (`MAX_CHATS`, `STEPS`).
- Hooks start with `use`. Types and interfaces: PascalCase, no prefix.
- Text the user sees is Hebrew. Code, names and comments are English.
- A comment says why, or what a block is for, not what the next line does. Every file and every exported
  function or component starts with a one-line comment on what it is for.
- Dates are shown only through `lib/format.ts` (`shortDate`, `longDate`, `dateTime`, …). Dates are `YYYY-MM-DD`
  strings, read at noon so no time zone moves them.
