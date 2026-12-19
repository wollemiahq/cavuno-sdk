# Changelog

This changelog records changes that affect Board API compatibility, exported
types, runtime behavior, or supported integration patterns.

## 4.90.1 — 2026-12-19

- Reduced per-request allocations and CPU overhead across hot SDK paths:
  lazy namespace initialization on `createBoard()`, single-pass cookie parsing
  and sitemap XML escaping, ASCII fast paths for path encoding and slug
  normalization, single URL parsing in redirect/analytics/well-known handlers,
  precomputed hex encoding tables for PKCE/SSO helpers, and leaner JSON-LD
  pruning and custom-field resolution.

## 4.90.0 — 2026-12-18

- Public photo gallery and document custom fields on job postings.
  `board.jobPosting.uploadFieldFile(fieldKey, file)` uploads one file to
  `POST /v1/boards/{identifier}/job-postings/field-files` and returns
  `JobFieldFileResult`. `resolveCustomFieldDisplay()` now emits `file` and
  `image_gallery` display entries for validated HTTP(S) media URLs.
- `robotsBody()` now disallows parameterized auth URLs (`/auth/*?`,
  `/*/auth/*?`) and single-use auth endpoints (`/auth/reset-password`,
  `/auth/magic-link`, `/auth/verify-email`, `/auth/oauth-complete`) while
  keeping bare sign-in and sign-up routes crawlable.
- Reduced CPU and allocation overhead across hot-path formatters and SSR
  helpers: bounded caches for locale normalization, salary range formatting,
  relative dates, distance formatting, country options, and word segmentation,
  plus faster worldwide-remote JSON-LD pruning and `BoardClient.fetch`.

## 4.89.0 — 2026-12-15

- Filter embedded job listings by payment per posting.

## 4.88.0 — 2026-12-12

- `board.context()` can now return `jobLocationScope`. Use `isJobLocationInScope`
  from `@cavuno/board/paths` to decide which job locations to link to and
  index. When the field is absent, all locations remain in scope. Search and
  job eligibility are unchanged.
- On scoped boards, the fallback job location sitemap uses job inventory and
  counts Remote separately, including jobs behind a paywall.
- Candidate profiles expose `profileComplete` and `missingRequiredFields` so
  forms can show which required fields still need values.
- `fetchConditional` returns response headers and the ETag and handles
  `304 Not Modified` without throwing. The analytics script handler serves
  JavaScript directly and redirects to the upstream script if fetching fails.

## 4.87.0 — 2026-12-08

- Recruitment agencies. When `board.context().features.recruitmentAgenciesEnabled`
  is `true`, an employer user can create an agency with
  `board.me.companies.create({ ..., accountType: 'recruitment_agency' })`.
  An agency posts jobs for its client companies from its own workspace and
  balance: pass `hiringCompanyId` (or `newHiringCompany` when the agency's
  `agencyClientPolicy` is `any_client`) to `board.me.companies.jobs.create`,
  and filter its jobs with `clientCompanyId`.
- Client access. `board.me.companies.clients` lists, searches, requests and
  cancels the client companies an agency may post for, and uploads a logo for
  a new client.
- Client contact confirmation. `board.clientRequests.preview({ token })` and
  `board.clientRequests.answer({ token, answer })` render and answer the page a
  client's contact opens from the confirmation email. No sign-in is needed.
- Confidential job postings. `board.context().features.confidentialPostingPolicy`
  is `'off'`, `'agencies_only'` or `'all'`. A confidential job has
  `isConfidential: true`, `company: null` and a `detailCompanySlug` for its
  URL. Build links with `resolveJobDetailPath(job, language)` or
  `links.public`, and show no company profile, logo or card. `@cavuno/board/paths`
  adds `confidentialCompanySlug()`, `isConfidentialCompanySlug()` and
  `CONFIDENTIAL_COMPANY_SLUG`; answer `/companies/:companySlug` with a 404 when
  the slug is a confidential one. JSON-LD, listing structured data, sitemaps
  and `/go` job redirects handle confidential jobs.
- New error codes: `recruitment_agencies_disabled`, `client_access_required`,
  `confidential_posting_disabled`, `confidential_posting_agencies_only`,
  `company_posting_banned`, `agency_client_access_not_found` and
  `client_request_not_found`.

## 4.86.0 — 2026-12-07

- One confirmation page for sign-ups. `BOARD_PATHS.subscribeConfirm`
  (`/subscribe/confirm`) is the page a person lands on from the confirmation
  email of a job alert or a newsletter sign-up. It completes the sign-up with
  `jobAlerts.confirm({ token })`
  (`POST /v1/boards/{identifier}/job-alerts/confirm`) and words the outcome by
  the response's `subscription`: `job_alerts`, or `marketing` for a newsletter
  sign-up, which never turns job alerts on. `BOARD_PATHS.alertsConfirm`
  (`/alerts/confirm`) is deprecated. Keep serving `/alerts/confirm` if your
  site already did, because emails already sent link there.
- `createGoHandler()` and `resolveGoRedirect()` take `subscribeConfirmPath`.
  Confirmation emails link to `/go/alerts-confirm?token=…`, which now forwards
  to that path with the query kept. Without it, the link still lands on
  `/alerts/confirm`, so pass `BOARD_PATHS.subscribeConfirm` once your site
  serves the page.
- A confirmation link opened a second time answers `already_confirmed` while
  the person is still subscribed, or `waitlisted` while the board can't send
  to them yet, instead of `not_found`.

## 4.85.0 — 2026-12-02

- Checkout amount for analytics. `jobPosting.getCheckout()`
  (`GET /v1/boards/{identifier}/job-postings/checkout/{sessionId}`) returns
  `amountCents` and `currency`. `amountCents` is in the currency's smallest
  Stripe unit: cents for USD, whole yen for JPY, thousandths for KWD. Once
  `status` is `paid` it is what the poster paid after any promotion code;
  before that it is the plan's list price. `currency` is a lowercase ISO 4217
  code such as `usd`. Both are `null` only on old orders recorded without
  them. Convert to a decimal value per currency before you send it to an
  analytics tool, for example as a GA4 `purchase` event's `value`, and use the
  session ID as `transaction_id` so a page refresh does not count the sale
  twice.
- Without a `successUrl`, job posting checkout now returns the buyer to the
  board's employer jobs page with `checkout_success=1`, `job_id` and
  `session_id`, so that page can read the outcome.
- Offline boards. A board whose owner's subscription is paused or has lapsed
  is offline: the board context reports `features.offline: true`, and content
  reads return 402 with the new `board_offline` error code. No password grant
  opens an offline board. Render one "this board is offline" page from the
  context, served with a 503 so search engines keep the board's URLs. Email
  opt-out links keep working while a board is offline.
- Content version. The board context returns `contentVersion`, an opaque
  value that changes once new jobs, companies, taxonomy, salaries, plans, blog
  posts or settings are readable. Send it as the `v` query parameter on the
  board's GET reads, which ignore it, so a cache keyed by URL misses after
  content changes. A content read whose `Cache-Control` has `s-maxage`, other
  than a sitemap, can then be kept until the version changes. When it is
  `null`, cache content reads briefly.
- Boards served from a folder. `createWellKnownHandler()` and
  `emitWellKnownManifest()` take `basePath`, such as `/careers` for a board at
  `example.com/careers`. Give `routes` as the router sees them, without the
  folder; the manifest names every role under it and carries it as
  `basePath`. An invalid folder throws when the handler is created.
- Clearer errors. When a failed response has no error envelope,
  `BoardApiError.message` is `HTTP <status>` with the page title or a short
  body excerpt, instead of an empty or `<none>` status text. `requestId`
  falls back to the response's `x-request-id` header.
- The analytics collect proxy gives up on the upstream request after 10
  seconds, and stops when the incoming request is aborted.

## 4.84.0 — 2026-11-25

- Changing a company's website to a new domain is now a request, not an
  edit. `me.companies.update()` (`PATCH /v1/boards/{identifier}/me/companies/{slug}`)
  takes `websiteChange`: pass `{ verificationEmail }` with an address on the
  new domain to email it a link that applies the change, or `{}` to send the
  change to the board for review. The website keeps its old value until then,
  and the company read returns the open request as `pendingWebsiteChange`
  (`null` when there is none). Edits that keep the same domain save directly,
  as before, and the website can change but not be removed.
- A website on a domain another company on the board already uses is refused
  with a 400 `validation_bad_request` on `website`, before any email is sent.
  It was a 409 `employer_company_name_taken` before.
- `auth.verifyWorkEmail()` (`POST /v1/boards/{identifier}/auth/verify-work-email`)
  and the deprecated `me.companies.workEmail.confirm()` return the new
  `WorkEmailVerification` type: the company membership plus `websiteChange`,
  which is `null` for a membership claim. For a website change it carries
  `outcome` (`changed`, `pending_review`, or `conflict` when another company
  took the domain after the request) and `websiteDomain`.

## 4.83.0 — 2026-11-25

- Route manifests can say a site has Cavuno Analytics turned off.
  `ManifestV1` gains an optional `cavunoAnalytics: false`, and
  `validateManifest()` keeps it. Any other value is dropped without failing
  validation, and a manifest without it means the site runs Cavuno Analytics.
- Help search. `board.help.search({ q })`
  (`GET /v1/boards/{identifier}/help/search`) returns the published articles
  that match `q` by title, summary or body, by meaning as well as by word,
  best match first, as summaries: one page of up to 10 by default and 50 at
  most, with no cursor. An article is searchable a few minutes after it is
  published. A `search_unavailable` error (503) means the index cannot
  answer, so fall back to matching the article list yourself.
- Related help articles. `board.help.articles.similar(slug)`
  (`GET /v1/boards/{identifier}/help/articles/{slug}/similar`) returns the
  published articles nearest in meaning to one article, from every category,
  nearest first: up to 6 by default and 20 at most. The list is empty until
  the article is in the search index, and a `search_unavailable` error (503)
  means the index cannot answer; show the category's other articles in both
  cases.
- Help category icons. A help category gains `icon`: `null`, or one of
  `{ type: 'emoji', value }`, `{ type: 'icon', svg }` (SVG markup drawn in
  `currentColor`) and `{ type: 'image', url }`. Treat a `type` you don't
  recognise as no icon. The new `helpCategoryIcons` route feature says a
  site's help pages show that icon; the dashboard offers the icon field only
  to boards whose site declares it.

## 4.82.0 — 2026-11-24

- A candidate's interested roles. `me.profile.retrieve()`
  (`GET /v1/boards/{identifier}/me/profile`) returns `interestedRoles`, and
  `me.profile.update()` (`PATCH`) takes `interestedRoles` to replace the list:
  up to 50 roles of up to 100 characters, trimmed, with a role repeated in
  different capitalisation kept once. Job matches rank on skills and
  interested roles, so a profile with either can be matched.
- Doctor: `read.localizedUrls` accepts a job matches page that sends a
  signed-out visitor to sign in, or answers 404 because job recommendations
  are off.
- The talent form (`board.context().forms.talent`) adds an `interestedRoles`
  built-in: the operator can hide it, require it or move it like `skills`. A
  board that hasn't arranged its talent form lists it right after `bio`; on a
  board that has, it sits just before `experience`. Render it from
  `me.profile.retrieve().interestedRoles`. As with every form, skip built-in
  keys you don't recognise.

## 4.81.0 — 2026-11-24

- The board context (`board.context()`, `GET /v1/boards/{identifier}`) adds
  an optional `jobLandingConsolidation` field: the board's
  `JobLandingConsolidationMap`, ready to pass to `resolveJobLandingPage`. Its
  `places` is empty when no place page duplicates another.
- Personal agents on self-hosted sites. `createMcpHandler` from
  `@cavuno/board/mcp` also answers `/.well-known/poppy.json`, the Personal
  Agent Protocol discovery document, so a person's own agent can find the
  board and sign them in. Mount the handler there too; it stays at the
  domain root under a `basePath`. The document lists the board's MCP server
  and the scopes it offers, and answers 404 while the board doesn't take
  personal agents.
- Route feature `assistantConsentScopes`. Declare it with
  `export const cavunoFeatures = ['assistantConsentScopes'] as const` in the
  file that marks the assistant consent page
  (`export const cavunoPage = 'assistantConsent'`) once that page lists the
  consent step's `requestedScopes` as checkboxes and sends the ticked ones
  back as `approvedScopes`. Sign-ins that ask for fine scopes
  (`profile.read`, `jobs.publish` and the like) then reach the site's own
  page. Declared in any other file, the feature is ignored with a compile
  warning.

## 4.80.0 — 2026-11-24

- `createMcpHandler` from `@cavuno/board/mcp` also answers
  `/.well-known/ard.json`, the Agentic Resource Discovery (ARD) manifest
  that replaces the AI Catalog. Mount the handler there too;
  `/.well-known/ai-catalog.json` keeps answering the same manifest. Its
  entry (`BoardAiCatalog`) now carries `displayName`, `description` and
  `representativeQueries`, which ARD consumers and Lighthouse's ARD audit
  read.
- `board.auth.requestMagicLink` and `board.auth.forgotPassword` now refuse
  an address whose domain has no mail server (no MX, A or AAAA record) with
  `email_domain_undeliverable` (422), as `board.auth.register` does, and
  send nothing. It is judged on the domain alone, so `forgotPassword` still
  never reveals whether an address is registered. A lookup that fails or
  times out never refuses.
- Offers after a purchase. A purchase (`board.purchases.get`)
  has a new `offer`: another product of the board the buyer doesn't own,
  with `name`, `summary`, `coverImageUrl`, `priceCents`, `fullPriceCents`,
  `currency`, `discountPercent` and `discountEndsAt`, or `null`. Send its
  `token` as `offerToken` with that product's checkout to charge the offer
  price; checkout answers `product_offer_invalid` (409) for another buyer,
  another product, or a token already used. The `cavuno-board-products`
  skill shows the download-page card.
- `@cavuno/board/paths` adds `resolveJobLandingPage(page, map)`. Pass a
  place job landing page (a place slug, with an optional category or skill
  slug) and a board's `JobLandingConsolidationMap`; it returns the page whose
  results this page duplicates, following the map to the end, as
  `{ placeSlug, path }`. `placeSlug` is `null` when the page resolves to the same page with
  no place. With no map, or no entry for the place, the page resolves to its
  own path. New types: `JobLandingConsolidationMap`, `JobLandingPageInput` and
  `ResolvedJobLandingPage`.

## 4.79.0 — 2026-11-23

- Sign-in from AI assistants on a self-hosted board's own domain.
  `createMcpHandler` from `@cavuno/board/mcp` takes a new `consentPath`
  option, such as `/authorize`. With it, the handler serves the OAuth
  discovery documents and `/oauth/register`, `/oauth/token` and
  `/oauth/revoke`, sends `/oauth/authorize` to your consent page with the
  query unchanged, and forwards the assistant's access token, so job seekers
  and employers can use their own account from Claude, ChatGPT and other
  assistants. Sign-in works on the publishable key's registered origin and
  the board's development origins, and needs the publishable key (`pk_…`) as
  `board`. `siteOrigin` sets the site's origin behind a proxy, and the new
  `MCP_SITE_HEADER` export names the header your consent page sends with
  `board.mcpConsent.get` and `submit`. Without `consentPath`, the handler
  works as before.
- `board.me.assistants.list()`, `retrieve(assistantId)` and
  `revoke(assistantId)`: the AI assistants a person has connected to their
  account through the board's MCP server, with name, website, scopes, and
  when each was connected and last used. `revoke` disconnects one at once.
  An unknown, someone else's or already disconnected assistant is
  `assistant_not_found` (404).
- Job listing pages that repeat another page's results carry
  `canonicalPath` on `JobCardListEnvelope`: the board-relative path to use as
  the page's canonical URL. Absent means the page is its own canonical.

## 4.78.0 — 2026-11-19

- `board.auth.register`, `board.auth.consumeMagicLink`, `board.jobAlerts.subscribe`
  and `board.subscribe` accept an optional `locale`: the language of the page
  the person signed up from. It is stored the first time one arrives, only
  when it is one of the board's languages; any other value is ignored and
  never fails the sign-up. Pass the page's locale from your server; the SDK
  never fills it in.

## 4.77.0 — 2026-11-18

- New `@cavuno/board/email` entry with `suggestEmailAddress(email)`: the
  corrected address when the domain looks like a typo of a common mailbox
  provider (`jane@gmial.com` → `jane@gmail.com`), or `null`. It changes only
  the domain and needs no network, so call it on blur to offer a one-tap
  fix under an email field.
- `board.auth.register`, `board.jobAlerts.subscribe` and `board.subscribe`
  now refuse an address whose domain has no mail server (no MX, A or AAAA
  record) with `email_domain_undeliverable` (422), before anything is
  created or emailed. `details.domain` names the domain, and
  `details.suggestion` is the corrected address when there is one.
- A site can show the assistant (MCP) consent step on its own page. Declare
  an `assistantConsent` page in the route manifest (canonical path
  `/authorize`), and `/oauth/authorize` sends the browser there with the
  query unchanged; the standalone page stands in when the site has no such
  page or it fails. `board.mcpConsent.get(search)` reads the step and
  `board.mcpConsent.submit(body)` answers Allow or Cancel as the signed-in
  visitor. The step carries `trustLevel`, `publisherHost`, `redirectHost` and
  `access`, and every error a `code` (with `accountScopes` for
  `no_account`), so the page can word it in the board's own language.
- `board.emailPreferences.update` with `jobAlerts: true` now fails with
  `job_alert_not_found` (404), changing nothing, when alerts wait for a
  confirmation link the board can't send. It used to succeed and leave those
  alerts waiting with no link to click.

## 4.76.0 — 2026-11-17

- `board.emailPreferences.update` returns `confirmationEmailQueued`: true
  when the change emailed the person a fresh confirmation link, which
  happens when job alerts come back on with alerts that wait for one. Show
  "check your inbox" only when it is true, instead of inferring it from
  `awaitingConfirmation`. New type: `EmailPreferencesUpdateResult`.
- An alert's `awaitingConfirmation` now stays true while job alerts are
  off, for an alert that will not send until a confirmation link is
  clicked (an unpaused alert of an address that never confirmed, or one
  whose own link was never clicked). It used to read false while job alerts were off,
  although such an alert can't be paused. Offer it Delete only.
- A site's route manifest can declare `features`: behaviours the site
  supports across its pages, so Cavuno offers the matching board setting
  only where the site handles it. On a site Cavuno builds from source,
  declare one by exporting `cavunoFeatures` from a code file, such as
  `export const cavunoFeatures = ['talentFreeTrial'] as const`; a site that
  serves its own `/.well-known/cavuno.json` can pass `features` to
  `createWellKnownHandler`, `emitWellKnownManifest` or `compileManifest`.
  `talentFreeTrial` means the talent pages let an employer spend free
  profile unlocks and free conversations before they hold a plan; declare
  it once they gate on `unlockCreditsRemaining` and
  `messageCreditsRemaining` rather than `hasTalentAccess`.
  `validateManifest` keeps `features` and drops a name it does not know
  rather than refusing the manifest, so a site built on a newer version
  still loads its roles. New exports: `RouteFeature`, `ALL_FEATURES`,
  `isRouteFeature` and `extractCavunoFeaturesMarker`.
- On paid messaging boards, `board.me.conversations.start` starts a
  conversation with a candidate the employer can see, spending a message
  credit (paid or free), without unlocking them first. It used to refuse
  with `messaging_talent_access_required` unless the candidate had been
  unlocked. A candidate whose profile the employer cannot see is refused
  with `messaging_recipient_not_open`. Boards that charge for profile
  unlocks still need the candidate unlocked before a cold start.

## 4.75.0 — 2026-11-17

- The account and job alert skills, and the docs for
  `board.me.notificationPreferences.unsubscribeWithToken` and
  `board.jobAlerts.unsubscribe`, now show an email's Unsubscribe link
  opening a page that changes nothing: mail scanners and link checkers open
  every link in a message. Read the link's parameters when the page loads,
  show an Unsubscribe button, and call the method only from that button.
  The methods themselves are unchanged.
- The descriptions of `POST /boards/{identifier}/me/notification-preferences/unsubscribe`
  and of the email preferences `jobAlerts` fields say the same: the call
  runs when the person taps Unsubscribe, not when the link's page loads.
- Missing from the 4.74.0 notes: the email preferences page can turn job
  alerts off and on, all of them or one at a time.
  - `board.emailPreferences.update` takes `jobAlerts: false` to turn every
    alert off, and `jobAlerts: true` to bring back the alerts that were on
    before. An alert the person paused by
    itself stays paused. Alerts still waiting for a confirmation link are
    emailed a fresh one. When that email can't go out, nothing changes and
    the request fails: `429 rate_limited` with `Retry-After` when one was
    sent in the last two minutes, `409 job_alert_email_suppressed` when the
    address can't receive email.
  - It also takes `alerts: [{ id, paused }]` to pause or resume one alert.
    A paused alert keeps its filters. Resuming one that waits for its
    confirmation link, or for room on the board's plan, leaves it waiting.
  - `EmailPreferences` adds `jobAlerts.waitlisted` (on, but waiting for room
    on the board's plan before digests start) and each alert's `paused`.
    Show neither a paused nor a waitlisted alert as sending.
  - The `cavuno-board-email-preferences` skill covers the Job alerts switch
    and the switch for each alert.
- On the operator API, `DELETE /contacts/{id}` permanently erases a contact
  for a deletion request: their record, every subscription, and their
  sign-up and consent evidence. Their purchases are kept for tax and
  refunds but no longer make them a contact; a purchase they make afterwards
  does. A contact with a candidate or employer account returns
  `409 contacts_has_account`: delete them with `DELETE /candidates/{id}` or
  `DELETE /employers/{id}`. It always runs asynchronously, returning `202`
  with a `contacts.remove` operation (target type `contact`) to poll;
  afterwards `GET /contacts/{id}` returns `404`. Requires `alerts.manage`.
- On the operator API, a `translations` entry's `status` in
  `GET /page-content` can be `translating`: a machine translation into that
  locale is running now, usually for a few seconds after the page is saved.
  Read again for the result.

## 4.74.0 — 2026-11-17

- Every salary row that links a salary page carries `indexable` for the
  page it links to, as the hub and place rows already do: the company,
  title, skill and location rows of the title, skill, location,
  title-by-location and skill-by-location pages, and the category,
  location and competitor rows of the company salary pages and summary.
  On a location page, `topCategories` rows link the title-by-location page
  on a city (`adminLevel` `city` or `locality`) and the title page
  elsewhere. Link a salary page only from rows where `indexable` is `true`.
- Salary `indexable` flags, on rows and on pages, are `false` for a title the
  board has excluded from search indexing: its title, title-by-location and
  company-by-title pages render `noindex, follow`, whatever their job count.
- Market rows (`board.companies.markets`), market resolutions
  (`board.companies.markets.resolve`) and a company's `markets` chips
  (`board.companies.retrieve`) carry `indexable` for the market's page:
  `true` when enough of the board's companies carry the market and the
  board has not excluded the market from search indexing. Link a market page only where it is `true`, and render a resolved
  market's page with `noindex, follow` when it is `false`.
- One form submission sends one confirmation email. A free product claim
  that ticks both `jobAlertOptIn` and the marketing checkbox now gets the
  job alert's confirmation email, whose click confirms the alert and the
  marketing email together, instead of two emails.
- `marketingConsent` on `board.jobAlerts.subscribe`, `board.products.checkout`,
  `board.tipJar.checkout` and `board.jobPosting.create` takes optional
  `topics`: keys of the board's marketing topics, up to 20, as on
  `board.subscribe`. One checkbox can stand for several topics, or a form can
  show one checkbox per topic. The topics wait for the same confirmation
  click as the marketing email, except for someone who already gets the
  board's marketing, who gets them at once. Without `topics`, the person
  gets the topics the board adds to new marketing sign-ups. An unknown key
  is refused with `subscribe_unknown_topic` (400), naming the key in
  `details.key`, before anything is recorded.
- Boards can give employers a free trial of talent access: a few free
  profile unlocks and free conversations before they buy a plan.
  `board.me.talentAccess.retrieve()` and `retrieveCandidate()` include the
  free credits in `unlockCreditsRemaining` and `messageCreditsRemaining`.
  `unlock` and `conversations.start` spend them after any paid credits; as
  with paid message credits, a cold start needs the candidate unlocked
  first. `hasTalentAccess` stays `false` for an employer on the trial until
  they hold a plan, so decide what an employer can do from the remaining
  credits. On the operator API, the settings endpoint takes
  `talentFreeUnlockCount`, `talentFreeMessageCount` (0 to 100 each) and
  `talentFreeAllowanceScope` (`company` or `recruiter`).
- On the operator API, every paid digital product buyer is a contact. A
  buyer with no subscription, such as one who did not tick the marketing
  checkbox, has the new contact status `not_subscribed` (also a `status`
  filter on `GET /contacts`) and gets no job alert, job match or marketing
  email.

## 4.73.0 — 2026-11-17

- The `cavuno-board-collections` skill covers profile item verification:
  reuse the starter's verification UI, read a worker's statuses from
  `board.me.profile.listVerifications()`, show a verified badge only from
  the `verification` field on public profile data, and never add a
  verification or status field of your own.
- A board's MCP server lets employers sign in and read the companies they
  manage: `list_my_companies`, `get_company_profile`, `list_company_jobs`,
  `get_company_job` and `list_applicants`, under a new `employer` scope
  beside `candidate`. One sign-in covers someone who is both.
- `jobAlertOptIn` on `board.products.checkout` is an option to offer only
  when the board's operator asks for it: on a free product it subscribes the
  person to job alerts for every new job on the board, with no filters.
  Show it as an unticked checkbox and send `true` only when the person
  ticks it. The `cavuno-board-products` skill's checkout example leaves it
  out.
- On the operator API, a contact's `isBuyer` and the `buyer` filter on
  `GET /contacts` count paid digital product purchases only. Leaving a tip
  no longer makes someone a buyer; a tip's marketing checkbox still records
  the sign-up as before.
## 4.72.0 — 2026-11-16

- `board.emailPreferences` builds the page that the board's job alert, job
  match and sign-up confirmation emails link to. Their footer link carries
  a `token` query parameter that names the person on this board, so the
  page needs no sign-in. Pass the token to
  `get(token)`, `update(token, changes)` or `unsubscribeAll(token)`; the SDK
  sends it in the `X-Email-Preferences-Token` header, never in an API URL.
  All three resolve `EmailPreferences`: `email`, `jobAlerts` (`confirmed`,
  `unsubscribed` and `alerts`, where each alert has `awaitingConfirmation`
  while it waits for its confirmation link), `jobMatches` (`subscribed` and
  `waitlisted`, or `null` when the board sends this person none),
  `marketing.subscribed`, and `topics`, every live marketing topic with
  `key`, `name` and `subscribed`. Reading changes nothing, so a mail scanner
  opening the link does no harm. The methods work on every plan and behind
  a board password. `EmailPreferences` and `EmailPreferencesUpdate` are
  exported.
- `board.emailPreferences.update` applies its changes together, as the
  person: `alerts` (up to 10, `{ id, delete: true }` or
  `{ id, frequency: 'weekly' }`),
  `jobMatches`, `marketing` and `topics` (up to 20 `{ key, subscribed }`).
  Turning marketing or a topic on needs `consentText`, the wording shown
  next to the switch, which must name the board (400
  `validation_bad_request` otherwise); it is recorded as the person's
  consent and confirmed at once. Optional `source` and `pageUrl`
  are kept with it. Turning marketing on again brings back the topics that
  went off with it; someone who has never had a topic gets the topics the
  board adds to new sign-ups instead. Topics the person or the board's team
  removed one by one stay off. A token that is missing, changed or from
  another board fails with 403 `email_preferences_token_invalid`, a topic
  turned on while marketing is off with 409
  `email_preferences_marketing_required`, an alert that is not the
  person's with 404 `job_alert_not_found`, job matches turned on for
  someone with no job seeker account on the board (an email-only
  subscriber or an employer) with 422
  `candidate_notification_preference_paused`, and an unknown topic key with
  400 `subscribe_unknown_topic`. `email_preferences_token_invalid` and
  `email_preferences_marketing_required` are new in
  `BOARD_API_ERROR_CODES`.
- The `cavuno-board-email-preferences` skill teaches the email preferences
  page: the route role, the token, what to show and how to save a change.
- `board.emailPreferences.unsubscribeAll(token)` turns off job alerts, job
  matches, marketing and every topic at once. Only what the person has is
  changed, so a repeat changes nothing, and the address can still sign up
  again later.
- The new optional `emailPreferences` route role, and
  `BOARD_PATHS.emailPreferences` (`/email-preferences`) and
  `goEmailPreferencesPath()` in `@cavuno/board/paths`. Declare the role so
  the board's emails link to your page; a board that does not declare it
  gets a page Cavuno hosts. `createGoHandler` answers `/go/email-preferences`
  with a 302 that keeps only the `token` query parameter, sent with
  `Referrer-Policy: no-referrer`: to the new optional
  `emailPreferencesPath`, such as `/email-preferences`, when set, otherwise
  to the Cavuno-hosted page at `https://cavuno.com/email/preferences`.
  `resolveGoRedirect` in `@cavuno/board/go` takes the same optional
  `{ emailPreferencesPath }`. `RouteRole`
  lists the new role, so an exhaustive `Record<RouteRole, …>` needs the new
  key.
- `board.marketingTopics.list()` returns the board's marketing topics, such
  as a weekly newsletter, oldest first: at most 20, never paginated, and
  empty when the board has a single list. Each `MarketingTopic` has `key`
  and `name`. `MarketingTopic` and `MarketingTopicListEnvelope` are
  exported.
- `board.subscribe(...)` takes optional `topics` and `tags`. `topics` is up
  to 20 keys from `board.marketingTopics.list()`, the ones the person
  ticked; they get only those. Without it they get every topic the board
  adds to new sign-ups. A key that names no live topic fails with 400
  `subscribe_unknown_topic`, with the key in `details.key`; the code is in
  `BOARD_API_ERROR_CODES`. `tags` is up to 10 labels such as
  `audience:employer` (lowercase letters, digits, `_` and `-`, with one
  optional `namespace:` part, each part up to 32 characters); an unknown tag
  is created. Topics and tags are added with the confirmation click, or at
  once for someone who already gets the board's marketing email. A board
  holds 500 tags and a person 50; a tag past either limit is skipped and
  the sign-up still goes through. `SubscriptionRequest` gains `tagsSkipped`,
  the requested tags left out because the board already holds 500.
- `board.jobAlerts.subscribe(...)`, `board.products.checkout(...)`,
  `board.tipJar.checkout(...)` and `board.jobPosting.create(...)` take an
  optional `marketingConsent: { granted: true, text }` for a form's
  marketing checkbox. Offer the checkbox only when the board's operator asks
  for one, leave it unticked, and send the object only when the person
  ticks it, with the exact wording in `text` (10 to 1,000 characters). The
  wording must contain the board's name, such as
  `Send me news and offers from Acme Jobs.`, or the request fails with 400
  `validation_bad_request`. Nothing is granted until the person clicks a
  confirmation email, and the response is the same either way.
  `JobAlertSubscribeInput['marketingConsent']` is typed.
- When marketing consent is recorded: on a job alert form, an address that
  still has to confirm its alert gets one email that confirms both, and any
  other address gets a separate confirmation for the marketing email. At
  checkout it is recorded once the purchase completes: a free claim at once,
  a paid one when its payment arrives, and a tip at the address Stripe
  collected. On a job post it is recorded at `submission.contactEmail` when
  the post is submitted, including one held for approval or invoiced, and
  for a paid post when its payment arrives.
- Salary responses carry an optional `payType`: `salaried` (the figures
  count salaried jobs only; internships and hourly-paid jobs are left out)
  or `internship` (the board has no salaried jobs, so every figure is
  internship pay; label it as such). It is the same on every salary page of
  a board, and absent means `salaried`. It is on `TitleSalaryDetail`,
  `SkillSalaryDetail`, `LocationSalaryDetail`, `TitleLocationSalary`,
  `SkillLocationSalary`, `CompanySalary`, `CompanySalarySummary` and
  `CompanyCategorySalary`.
- The board's MCP server offers job seeker account tools while job seekers
  can sign in to the board, and only on the board's own domains, where the
  person signs in to use them. New tools: `get_saved_jobs`, `save_job`,
  `remove_saved_job`, `list_job_alerts`, `create_job_alert`,
  `delete_job_alert`, `list_my_applications`, `withdraw_application`,
  `get_recommended_jobs`, `get_apply_link`, `get_my_access`,
  `get_job_access_link`, `get_billing_portal_link`, `update_profile`,
  `add_experience`, `add_education` and `update_skills`. The three alert
  tools also need job alerts on, `list_my_applications` and
  `withdraw_application` applications on the board, `get_recommended_jobs`
  job recommendations, `get_billing_portal_link` a public job seeker plan,
  and `get_my_access` and `get_job_access_link` a job access paywall that
  sells access to job listings. Operators leave any of them out with
  `mcpDisabledTools` on `PATCH /settings`, which now takes up to 29 names.
- New operator operations for email templates: `GET /email-layouts` and
  `POST /email-layouts` list and create templates (a copy of `system` or
  another template, up to 50), `GET`, `PATCH` and `DELETE
  /email-layouts/{id}` read, rename and delete one (`system` names the
  board's System template, which can't be deleted), and `POST
  /email-layouts/{id}/duplicate` copies one. `PUT /email-layouts/{id}/draft`
  replaces the draft's React Email source files (at most 10 files and 64 KB,
  with `baseRevision`) and starts an `email_layouts.compile` operation; `POST
  /email-layouts/{id}/publish` starts an `email_layouts.publish` operation,
  which publishes only when every email that can use the template renders,
  keeps its footer and required links, and stays under 100 KB, and otherwise
  fails with `email_layouts_publish_refused`. `GET
  /email-layouts/{id}/versions`, `GET .../versions/{versionId}` and `POST
  .../versions/{versionId}/restore` read and restore published versions
  (the newest 50 are kept), and `POST /email-layouts/{id}/test` sends one
  test email to the requesting member, 20 an hour per board. Operations
  gain the `email_layout` resource type.
- `GET /campaign-readiness` says what a board needs before it can send email
  campaigns: `ready`, `blocking_item` (the first item left, or `null`) and
  `items` in setup order, `plan`, `sending_domain`, `bulk_domain` and
  `mailing_address`, each with a `status` of `complete`, `pending`, `failed`
  or `missing`.
- `GET`, `POST` and `DELETE /email-domains/bulk` and `POST
  /email-domains/bulk/verify` manage the board's bulk sending domain, a
  subdomain of its verified sending domain (`updates.<domain>` by default)
  that marketing email sends from. Once it is verified, job alert digests,
  job match emails and import confirmations send from
  `alerts@<bulk domain>`, a growing share each day while the domain warms
  up and the rest from the board's usual sender. `BulkEmailDomain` carries
  `status`
  (`pending`, `verified` or `failed`), `nextStep` (`dns`, `dmarc` or
  `domain_test`), `senderAddress`, `dnsRecords`, `dmarcFound` and
  `domainTest`. A DMARC record is required on a bulk sending domain. Adding
  one needs a verified sending domain (409
  `email_domains_sending_domain_required`) and a plan that includes custom
  sender domains (403 `email_domains_plan_required`).
- Contacts carry `tags` and `isBuyer` (the person paid for a product or
  tipped on the board, recorded only from checkouts completed after the
  field shipped: for the signed-in buyer, or for the checkout address when
  that person was already on the board or ticked the marketing checkbox).
  `GET /contacts` takes `buyer=true|false`, and `source.kind` can be
  `checkout`. A contact's `marketing` subscription
  lists its `topics`, each with `key`, `name`, `status` (`subscribed`,
  `pending` or `unsubscribed`), `since`, `consentText` and `source`
  (`signup`, `preference_page` or `operator`).
- `POST /contacts/{id}/topics` with `{ key }` puts a contact on a marketing
  topic without a new confirmation, `GET /contacts/{id}/topics/{key}` reads
  one back, and `DELETE /contacts/{id}/topics/{key}` takes the contact off
  it. Adding fails with 409 `contacts_topic_consent_required` unless the
  contact's marketing consent is granted and confirmed, and with 409
  `contacts_topic_removed_by_person` for a topic the contact removed
  themselves.
- Marketing topics carry `addNewSignups`: a sign-up that names no topic
  also gets the topic. It defaults to `true` on `POST /marketing-topics`,
  reads as off on topics created before it existed, and `PATCH
  /marketing-topics/{key}` changes it or the name, each unchanged when
  omitted.
- `GET /taxonomies/{categories,skills,markets}/{id}/translations` lists a
  term's name and slug in each board language other than its own, and
  `GET`, `PUT` and `DELETE
  .../translations/{locale}` read, edit and reset one. An edit is marked
  `source: edited` and kept when the board is translated again; a changed
  slug keeps the old one redirecting, for the 10 most recently replaced
  slugs per language, and a slug used by another term fails with 409.
  Reset brings back the machine translation, and the edited slug keeps
  redirecting.
- `GET /taxonomies/rules/{id}?kind=` reads back one taxonomy rule, as `GET
  /taxonomies/rules` lists it.
- `GET /companies/count` returns `{ object: 'company_count', companies }`,
  or `companies: null` while the count is still being built. Company list
  rows from `GET /companies` carry `jobCount` and `publishedJobCount`.
- JSON exports (`format=json`) of jobs, companies, employers, candidates,
  blog posts, blog authors and blog tags take `limit` (1 to 1,000; job pages
  hold at most 50 rows) and `cursor`, and return one page with `hasMore` and
  `nextCursor`. The job export also takes `status` and `updatedSince` in
  both formats.
- Job list items from `GET /jobs` and `POST /jobs/search` carry
  `applicationUrl`.
- Promotion codes carry `restrictions`: `firstTimeTransaction`,
  `minimumAmount` (in the currency's major unit) and
  `minimumAmountCurrency`, the last two `null` when there is no minimum.
- `POST /oauth/token` and `POST /oauth/revoke` accept `private_key_jwt`
  client authentication (RFC 7523) through `client_assertion_type` and
  `client_assertion`, a JWT signed with ES256 or PS384 by a key at the
  client's `jwks_uri`, so Personal Agent Protocol agents can use the
  operator API. `client_id` may then be omitted.
- The API reference's Retrying section says which failed calls are safe to
  repeat with the same `Idempotency-Key` after `details.retryAfterSeconds`:
  429 `rate_limited`, 409 `concurrency_conflict` and 503
  `backfill_upstream_error`. `backfill_upstream_error` is now 503 (was
  502), a write conflict now returns 409 `concurrency_conflict` (was 500
  `internal_error`), and 409 `concurrency_conflict`,
  `company_removal_in_progress` and `inbox_not_ready` free the
  `Idempotency-Key` instead of being replayed, so they can be retried with
  the same key. A free-form job location with no
  high-confidence match fails with 400 `jobs_unresolvable_location`. The
  failed lookup is cached, so the same string fails the same way again;
  resend the location as `{ city, region, country }`.
- `board.jobAlerts.subscribe` and `board.jobAlerts.resendConfirmation` never
  email a suppressed address (after a hard bounce, a spam report or a
  refused send). The response is still `status: submitted`.
- `POST /subscribers/{id}/resend-confirmation` sends nothing to a suppressed
  address and fails with 409 `subscribers_email_suppressed`, and `POST
  /subscribers/import` with `sendConfirmation` skips suppressed addresses.
- `POST /backfill/rules` with conditions and filters identical to an
  existing rule returns that rule unchanged, with its own `jobLimit`. Change
  the limit with `PATCH /backfill/rules/{id}`.
- Operator API `WWW-Authenticate` challenges follow RFC 6750: a request
  without credentials gets no error code (and the scope, on routes that
  take OAuth tokens), a rejected OAuth
  access token gets `invalid_token` (a rejected API key gets a challenge
  with no error code), and a token without the scope gets a 403
  `insufficient_scope` challenge. JSON error codes are unchanged. `POST
  /oauth/token` and the authorize endpoint answer an unsupported `resource`
  with `invalid_target` (RFC 8707).
- `rich_text` custom field answers on jobs from the operator and employer
  APIs are sanitized HTML, as on the Board API; an answer with nothing left
  after sanitizing is left out.
- `/v1/openapi.json` is served compacted: parameters and responses shared
  by several operations are `$ref`s to `components`. It describes the same
  API.

## 4.71.0 — 2026-11-12

- `board.jobAlerts.confirm({ token })` can resolve two more statuses,
  which the API already returned: `waitlisted` (the alert is confirmed and
  starts once the board can send to more people) and `unsubscribed` (the
  link was sent before the person's alerts were turned off, so it does not
  turn them back on; they resume them from a manage link with
  `board.jobAlerts.resubscribe`). `JobAlertConfirmation['status']` lists
  both, so an exhaustive `switch` over it needs the two new cases.
- `JobAlertConfirmation['subscription']` is also present when a link is
  refused (`expired`, `not_found` or `unsubscribed`): `marketing` for a
  link from `board.subscribe`, `job_alerts` for a job alert link. Word the
  refusal by it. It is still absent for an unknown token.
- `board.subscribe(...)` records the visitor's IP address and user agent
  as consent evidence only when the request comes through a board built
  with Cavuno's AI Builder. A frontend that calls the API from the browser
  or its own server records neither, since the address and user agent the
  API sees are not the visitor's.
- `board.subscribe(...)`, `board.jobAlerts.subscribe(...)`,
  `board.auth.register(...)` and `board.auth.consumeMagicLink(...)` take an
  optional `timeZone`: the person's IANA time zone from their browser
  (`Intl.DateTimeFormat().resolvedOptions().timeZone`), such as
  `Europe/Berlin`. Read it in the browser and pass it through; on a server
  it is the server's zone. It is stored the first time only, and an invalid
  value is ignored rather than failing the request.
- `board.jobAlerts.resubscribe(...)` returns a `status`, typed as
  `JobAlertResubscribeResult`: `resubscribed`, or `confirmation_sent` when
  the address never confirmed. In that case a confirmation email is sent
  and the alerts start once it is clicked. It fails with 404 when the
  subscription is gone, 429 `rate_limited` when a confirmation email was
  requested in the last two minutes, 409 `job_alert_email_suppressed` when
  the address never confirmed and can't receive email, and 502
  `job_alert_confirmation_send_failed` when the email could not be sent.
  Nothing is sent in the 404, 429 and 409 cases. Both new codes are in
  `BOARD_API_ERROR_CODES`.
- `board.jobAlerts.subscribe(...)` with an address that unsubscribed now
  emails a fresh confirmation link, at most once every 12 hours, and never
  to an address that can't receive email or that the board's team
  unsubscribed. Clicking it turns the alerts back on. The response is still
  `status: submitted` either way.
- The place rows of the title-by-location and skill-by-location salary
  pages (`childLocations`, `childLocationsByRegion[].cities` and
  `otherLocations`) carry `indexable` for the page each row links to, as
  the other salary list items already do. Link only rows where it is
  `true` from an indexable page. Skill-by-location rows are never
  indexable.
- `robotsBody()` and `robotsResponse()` from `@cavuno/board/seo-files`
  add `Content-Signal: search=yes, ai-input=yes, ai-train=yes` under
  `User-Agent: *`, so the board says how its content may be used by search
  and AI. Sandbox boards, which are not indexed, leave it out.

## 4.70.0 — 2026-11-12

- Company members can add gallery images and files to their company's
  custom fields. `board.me.companies.uploadCustomFieldFile(slug, fieldKey,
  file)` uploads one file (up to 10 MB; galleries take JPEG, PNG, WebP or
  GIF) and returns a `ProfileFieldMedia` draft. Save its `id` with
  `board.me.companies.updateCustomFields` to attach it. The caller must be
  an approved member of the company. A key that is not an upload field is
  refused with `company_custom_field_not_found`, and a field company
  members cannot edit with `company_custom_field_not_editable`.
- `board.me.companies.retrieveCustomFields(slug)` and `updateCustomFields`
  are typed `MyCompanyProfileFieldValues`, which adds `customFieldMedia`:
  the saved files of upload fields, keyed by field, with links that also
  load drafts for the company's members. `MyCompanyProfileFieldValues` is
  exported.
- `board.subscribe({ email, consent, consentText, source })` signs an
  address up for the board's email from a newsletter form. The person gets
  a confirmation email and nothing is granted until they click it. It
  always resolves `{ status: 'submitted', sendingPaused }`.
  `BoardSubscribeInput` and `SubscriptionRequest` are exported.
- `board.auth.register(...)` and `board.auth.resendVerification()` answer
  422 `board_auth_email_undeliverable` when the address cannot receive
  email, such as a temporary or disposable inbox. On register nothing is
  created, so ask for a different address.

## 4.69.0 — 2026-11-12

- Members-only boards: on a board whose context has
  `posting.requiresMembership`, `board.plans.list()` leaves out job-posting
  plans, except those priced by quote, because visitors cannot buy them.
  `board.jobPosting.plans()` still returns them for members. An anonymous
  `board.jobPosting.create(...)` on such a board is refused with
  `membership_required`, whatever company website it names.
- `board.jobPosting.plans()` returns each feature's `name`, `dataType` and
  `displayOrder`, as `board.plans.list()` does, so a posting form can label a
  plan's custom attributes from that one read.
- `board.me.companies.billingOptions.list(slug)` is typed as
  `EmployerBillingOptionsList`, which includes the `capabilities` the
  endpoint returns: `canPost`, the `reason` when posting is refused, and the
  membership allowance. `EmployerPostingCapabilities` is exported. Read
  `canPost` to show a membership offer before the employer writes a job.
- `board.me.companies.startMembershipCheckout(slug, body)` takes an optional
  `redirectOnCompletion`: `'always'` (the default, unchanged) or
  `'if_required'`, which keeps a card payment on the embedding page and fires
  Stripe.js `onComplete`. Payment methods that need a redirect still return
  to `returnPath`.
- The board context carries `features.tipJar` (the board has an active tip
  jar) and `features.products` (it lists at least one product), so a frontend
  can show those links without probing `/tip-jar` and `/products`.
- `auth.refresh()` and `auth.logout()` are rate limited per refresh token (10
  a minute) instead of per client IP, with a ceiling of 1,000 a minute per IP.
  A server-rendered frontend refreshing many visitors' sessions from one IP no
  longer gets `rate_limited`.

## 4.68.0 — 2026-11-11

- Company market resolutions return `companyCount`: the number of companies
  tagged with the market. Use it to tell whether a market page has enough
  companies to index. The hosted sitemap lists a market page once at least
  5 companies carry it.
- Work arrangement pages: the place slugs `remote`, `hybrid` and `on-site`
  name a work arrangement. Job list filters return that arrangement's jobs,
  and place resolve returns its board-language label with `geo: null`. The
  `jobs-locations` sitemap bucket lists the Remote page once the board has
  enough remote jobs.

## 4.67.0 — 2026-11-11

- Job seekers can fill their own image gallery and file profile fields: new
  `board.me.profile.uploadCustomFieldFile(fieldKey, file)` uploads one file
  (up to 10 MB; galleries take JPEG, PNG, WebP or GIF) to a field the profile
  owner can edit and returns it as a draft. Save its `id` with
  `board.me.profile.updateCustomFields` to attach it; drafts never saved are
  deleted after 24 hours. New error codes `candidate_custom_field_not_found`
  (404) and `candidate_custom_field_not_editable` (403).
- Talent profile and directory reads, and the job seeker's own custom-field
  reads, return `customFieldMedia`: the files of public image gallery and file
  fields with signed links that expire after at least 24 hours. Redacted
  previews return none.
- New `board.collections.entries(key)` lists the active entries of a
  collection the operator made public, with only its public fields. A
  collection that is not public returns `collections_not_found`.

## 4.66.0 — 2026-11-11

- Embedded checkout for paid job postings: send `checkoutUiMode:
  'embedded_page'` to `board.jobPosting.submit` and a paid plan returns
  `status: 'embedded_checkout'` with the `clientSecret`, publishable key and
  connected account to mount Stripe Embedded Checkout. `hosted_page` stays
  the default.
- New `board.jobPosting.getCheckout(sessionId)` reads a posting's checkout
  outcome: `awaiting_payment`, `processing`, `paid`, `payment_failed` or
  `canceled`, with `jobStatus` and, once live, `jobUrl`. It answers
  `GET /boards/{identifier}/job-postings/checkout/{sessionId}`, and an unknown
  session returns `job_posting_checkout_not_found`.
- Categories carry `totalJobCount`, the published jobs on the category or any
  subcategory, each job once. `board.taxonomy.categories.list` accepts
  `sort: 'totalJobCount'`, which also lists a parent with no jobs of its own.
  A parent category is listed while any subcategory has published jobs.
- `GET`, `PUT` and `DELETE /sdk-frontend` register the URL your own frontend
  serves the board on, so board links, auth emails, OAuth completion and
  checkout returns point at it.
- `GET /contacts`, `GET /contacts/{id}`, `GET /contacts/{id}/emails` and
  `GET /contacts/{id}/activity` read the board's contacts, their emails and
  their activity.
- `GET /domains/{id}/dns` checks a domain's live DNS records.
- `GET /settings` and `PATCH /settings` take `mcpEnabled` and
  `mcpDisabledTools`, to switch the board's MCP server off or leave out
  individual tools.
- `GET /taxonomies/retag` and `POST /taxonomies/retag` re-tag live jobs (or,
  for markets, companies with live jobs) against a list the board manages,
  once every 24 hours per list. `/taxonomies/settings` takes
  `listDescription`, one sentence on what each list means.

## 4.65.0 — 2026-11-09

- Board MCP server: every board on a plan with API access serves a public,
  read-only MCP server that AI assistants can use to search its jobs and
  companies. The Board API answers it at `POST /boards/{identifier}/mcp`,
  with a setup page at `GET /boards/{identifier}/mcp/docs`, an MCP Server
  Card at `GET /boards/{identifier}/mcp/server-card` and an AI Catalog at
  `GET /boards/{identifier}/mcp/ai-catalog`.
- New entry point `@cavuno/board/mcp` with `createMcpHandler({ board })`,
  which serves the board's MCP server on your own domain. Mount it at
  `/mcp`, `/mcp/*` and `/.well-known/ai-catalog.json`; any other path
  below `/mcp` answers 404.
- `board.context()` returns `features.mcp`, true when the board serves its
  MCP server, so a frontend can link to its setup page.
- `GET /subscribers/count` returns `subscribers`, the count shown on the
  dashboard: unique people who currently receive job alerts, job matches
  or both.
- A marketing suppression's `reason` can be `spam_report`.
- `GET /boards/{identifier}/blog/posts` returns `count`, the total published
  posts in the list across every page, for the whole blog, one tag or one
  author. Pass it as `totalPosts` to `createAuthorProfileJsonLd`.
- `createBlogArticleJsonLd` takes `authorProfileUrl`, the first author's
  profile page URL. The Article `author` then carries the same `@id` and
  `url` as the `Person` that `createAuthorProfileJsonLd` declares on that
  page.

## 4.64.0 — 2026-11-05

- Tip jar: tippers can cover the card fee. `board.tipJar.get` returns
  `coverFee` (the card rate) or null when the board doesn't offer it,
  `board.tipJar.checkout` takes `coverFee: true` to add the fee as a
  separate line, and the checkout status reports `coverFeeCents`.
- New exported helper `tipCoverFeeCents(amountCents, tipJar.coverFee)`
  returns the same fee the checkout charges.
- New error code: `tip_fee_cover_not_allowed`.

## 4.63.0 — 2026-11-05

- `board.me.profile.listVerifications` returns a row for every item on the
  profile that can be verified, including unchecked ones, typed as the new
  exported `MyItemVerification`. Each row's `nextStep` (`email`, `team` or
  `none`) says which check the item allows now, and `emailCheck` is set
  while an emailed code is waiting. A rejected item reopens only after its
  checked details change.
- New operator operations: `batchPlans` (`POST /plans/batch`, up to 10
  complete plans with their prices per call) and `listTodos`
  (`GET /todos`, the board's setup to-dos as they read on Home).
- Domains returned by the operator domain operations carry `dnsRecords`,
  the routing records to add at the DNS provider.
- `PATCH /jobs/{id}` clears `experienceMonths` and in-office attendance
  when they are sent as `null`.

## 4.62.0 — 2026-11-04

- Tip jar. `board.tipJar.get` reads the board's tip page settings,
  `board.tipJar.checkout` starts a tip with an embedded Stripe Checkout, and
  `board.tipJar.getCheckout` reads the tip back after Stripe returns the
  tipper. New exported types: `TipJar`, `TipJarCheckout`,
  `TipJarCheckoutBody` and `TipJarCheckoutStatus`.
- `BOARD_PATHS.tip` (`/tip`) and the `tip` route role. A board without a tip
  jar may leave the page unpublished.
- New error codes: `tip_jar_not_found`, `tip_checkout_not_found`,
  `tip_amount_below_minimum`, `tip_amount_invalid`, `tip_note_not_allowed`
  and `tip_note_too_long`.
- New operator operations and events: plan purpose `tip_jar` with a `tipJar`
  object on the plans operations, `listPlanTips`, and the `tip.received` and
  `tip.refunded` webhooks.

## 4.61.0 — 2026-11-04

- `board.context()` carries `verification.experience` and
  `verification.education`: whether workers can get those profile items
  verified on the board.
- Email-domain verification of profile items:
  `board.me.profile.submitEmailDomainVerification` emails a code and a link
  to an address at the item's domain, and
  `board.me.profile.confirmEmailDomainVerification` (code) or
  `board.auth.verifyItemEmail` (link token) confirms it. New exported types:
  `ItemEmailDomainVerification`, `SubmitItemEmailDomainVerificationBody`,
  `ConfirmItemEmailDomainVerificationBody` and
  `ConfirmItemEmailDomainVerificationLinkBody`.
- `board.me.profile.listVerifications` and
  `board.me.companies.listVerifications` no longer list items whose type the
  board has switched verification off for.
- Job alert digests on your own site: `board.jobAlerts.recordClick` records a
  visitor opening a job from a digest email, using the params
  `parseJobAlertClickParams(url)` reads from the job link. Spread
  `parseJobAlertUnsubscribeParams(url)` into `board.jobAlerts.unsubscribe` to
  record which digest the subscriber unsubscribed from.

## 4.60.0 — 2026-11-03

- Profile item verification. `board.me.profile.listVerifications` and
  `submitVerification` list the verification status of the items on my
  profile and ask for one to be checked; `board.me.companies` has the same
  pair for a company I manage.
- Public talent and company profiles carry an optional `verification` badge
  on items the board has verified.
- New operator operations for item verification (list, read, the review
  queue and decisions), company routing rules (create, read, update,
  delete, reorder and preview), `deleteCustomObjectRecord` and
  `startJobFormCustomFieldAiFill`.

## 4.59.1 — 2026-11-02

- The board context's `contact` carries `tiktokUrl` and `youtubeUrl` next to
  the other social links: a normalized profile URL, or `null`.
- Operator settings take `companyTiktokUrl` and `companyYoutubeUrl`, a handle
  or profile URL stored as the canonical profile URL.
- Digital products: `isPublic: true` on a product with no ready file or link
  is kept as a request. The product reports `digitalProduct.listingPending`
  and is listed automatically once its first file or link is ready.
- On a board whose talent directory is for employers only, a profile shown to
  signed-in members only is returned to approved employers and its owner, not
  to every signed-in user.
- `talent.retrieve` returns the experience, education, skills and languages of a
  members-only profile to viewers allowed to see it.

## 4.59.0 — 2026-11-01

- Security and reliability improvements.
- `getOAuthAuthorizationUrl` accepts `browserBindingHash` and `exchangeOAuth`
  accepts `browserBinding` for Google and LinkedIn sign-in. Browsers get this
  automatically; server callers pass the SHA-256 hex of a secret they keep in
  an HttpOnly cookie, then the secret itself. Optional today, required later.
- `resolveCustomFieldDisplay` returns `kind: 'rich_text'` for rich text
  fields, with sanitized HTML as `value`.
- New operator operations: `getApplication`, `listJobApplications`,
  `deleteApplication`, `deleteCustomObjectType` and `deleteInboxTicket`.

## 4.58.0 — 2026-10-30

- `features.impressum` on the board context is deprecated. Publish your
  Impressum page when your site has Impressum content of its own instead of
  reading this flag. The operator setting behind it, `impressumEnabled`, is
  deprecated too; both keep working until a future major version.
- `buildBucketUrls` and `buildBucketEntries` take an optional fourth argument,
  `{ impressum }`. When set, the marketing bucket lists `/impressum` exactly
  when it is `true`, on both the board-published sitemap and the fallback
  walk. Leave it unset to keep following the board.

## 4.57.0 — 2026-10-28

- Digital products. `board.products` lists a board's products (`list`, with
  `q`, `price`, `sort` and cursor pages), reads a product page (`get`) and its
  reviews (`reviews`), and starts a purchase (`checkout`): a free product
  returns `status: 'complete'` with the download page path, a paid one an
  embedded Stripe Checkout mount kit (`status: 'open'`) that lasts 30 minutes;
  read it back after Stripe returns the buyer with `getCheckout`.
- A product page carries `descriptionHtml`, the seller's formatted
  description as sanitized HTML (headings, lists, quotes, dividers, links and
  the board's own images), with `description` as its plain text; and
  `salesCount`, set only when the seller shows the number of sales. Each row
  of `details` (`ProductDetailRow`) names its `kind`: `text` rows carry
  `value`; `check` rows are yes/no facts with `checked`, to show as a tick
  or a cross.
- `board.purchases` serves the download page by purchase token: `get`,
  `confirmEmail` (shared links), `download` (a signed link per file),
  `downloadAll` (one ZIP), `review`, `resend` ("email me this link again",
  always accepted) and `mine` (the signed-in user's library). Responses that
  pass the shared-link check return `confirmationToken`; pass it back as the
  `confirmationToken` option (the `X-Cavuno-Purchase-Confirmation` header,
  exported as `PURCHASE_CONFIRMATION_HEADER`). The page's
  `downloadAllAvailable` says whether to offer Download all: the ready files
  must total at most 500 MB, and above that `downloadAll` is refused with
  `409 purchase_download_all_unavailable` and nothing counted.
- Paths and route roles: `productPath(slug)`, `purchasePath(token)`,
  `BOARD_PATHS.products` (`/products`) and `BOARD_PATHS.mePurchases`
  (`/me/purchases`), with the route manifest roles `product`, `purchase`,
  `products` and `mePurchases`.
- New error codes for products and purchases, listed in
  `BOARD_API_ERROR_CODES`: `products_not_found`,
  `product_checkout_not_found`, `product_reviews_disabled`,
  `product_sold_out`, `product_email_invalid`, `product_email_blocked`,
  `product_amount_below_minimum`, `product_amount_invalid`,
  `product_answers_invalid`, `purchases_not_found`,
  `purchase_file_not_found`, `purchase_unavailable`,
  `purchase_access_removed`, `purchase_awaiting_payment`,
  `purchase_refunded`, `purchase_email_confirmation_required`,
  `purchase_email_mismatch`, `purchase_file_preparing`,
  `purchase_download_limit_reached`, `purchase_review_invalid` and
  `purchase_download_all_unavailable`. A file out of downloads is
  `409 purchase_download_limit_reached`, a permanent limit rather than a rate
  limit, so `isRateLimited` is false for it and `isConflict` is true.

## 4.56.2 — 2026-10-28

- No changes to Board API types or runtime behavior.

## 4.56.1 — 2026-10-28

- Market suggestions from `search.suggest` carry `displayName` and
  `canonicalSlug` and match the board-language name.
- `suggestionPath` routes a market suggestion to its board-language page
  (`canonicalSlug`) when present.

## 4.56.0 — 2026-10-27

- `companies.markets` entries carry `displayName` and `canonicalSlug`, the
  market's name and slug in the board's language (equal to `name` and `slug`
  when untranslated). Link market pages with `canonicalSlug`.
- `companies.salaries(slug, { locale })` returns the top locations' place
  names and slugs, and the category names and slugs, in that language, like
  the other salary reads. Without `locale` the response is unchanged.
  Passing fetch options as the second argument still works but is
  deprecated; pass them third.
- The sitemap lists market, category and skill pages at their
  board-language slugs (`canonicalSlug`) instead of English slugs that
  redirect.
- `companies.markets({ search })` also matches market names in the board's
  language.

## 4.55.0 — 2026-10-27

- Names now come in the board's language as well as English, so a starter
  on a translated board can show and link them without its own lookups.
  The English `name`/`term` and `slug` are unchanged, so filters keep working.
  - Job `skills` and `categories` (on every job card and on job detail) and
    company `markets` carry `displayName` and `canonicalSlug`.
  - `relatedSearches` entries on the jobs and companies lists carry
    `displayName` and `canonicalSlug`.
  - Link with `canonicalSlug`; it equals `slug` when a term has no
    translation.
- `remoteTimezones` entries on job detail carry `label`, the area or time
  zone named in the board's language.
- `officeLocations[].displayName` names the city and region in the board's
  language as well as the country (for example
  "Krefeld, Nordrhein-Westfalen, Deutschland").
- Job cards carry `remotePermits`, the same `{ type, value }` remote scopes
  as job detail. Continent, region and subregion entries (on cards and job
  detail) carry an optional `code`, a UN M.49 area code that
  `Intl.DisplayNames` with `type: 'region'` accepts (`150` for Europe), so a
  client can name the area in any language. Build the card's remote label
  from these and fall back to `remoteLocationLabel`.
- `listingJsonLd` links each job by its `links.public` URL when present, so
  boards with translated URLs publish the URL a job lives at rather than a
  redirect.

## 4.54.0 — 2026-10-27

- Jobs can be ordered nearest-first. `jobs.list`, `jobs.search`,
  `companies.listJobs` and `embed.jobs` accept `sort: 'distance'` alongside a
  `location` (and optional `radius`); jobs without a map point come last.
  `sort: 'distance'` without a location that resolves to coordinates returns
  400 `sort_distance_requires_location`. `JOB_SORTS` includes `'distance'`.
- Job cards carry `distanceKm`: kilometres from the search location, or
  `null` when the request has no location or the job has no map point.
  It is present on every sort, not only `distance`.
- `talent.list` and talent-list member queries accept `sort: 'distance'`
  with a `place`.
- Candidates can share their stored resume with employers.
  `board.me.resume.update({ shareWithEmployers })` turns it on or off at any
  time without re-uploading, and `me.resume.upload` takes the same option
  (applied only with `keepResumeOnFile: true`). `me.resume.retrieve` returns
  the current `shareWithEmployers`.
- `talent.retrieve` returns `resumeUrl`, an expiring signed download URL, to
  a signed-in approved employer on the board when the candidate shares their
  resume and has one on file; `null` otherwise. Turning sharing off stops new
  URLs; one already issued works until it expires. Directory cards never
  include it.
- The jobs `location` filter can name a country or region that the board's
  remote jobs are open to, and location search suggests those places.
- Category and location page responses include the board's own `metaTitle`
  and `metaDescription` when it has set them, for page 1 with no filters.

## 4.53.0 — 2026-10-21

- Sponsored jobs (`isSponsored: true`) are being restricted to callers that
  send the `apply-gateway-v1` capability, the opt-in for starters that send
  candidates through the Apply gateway; send it on every job read now.
  Without it, the job lists
  (`jobs.list`, `jobs.similar`, `jobs.search`, `companies.listJobs`,
  `embed.jobs` and `me.recommendedJobs.list`) leave Sponsored jobs out, with
  `count` and pagination covering only the jobs returned, and
  `jobs.retrieve` returns 404 `jobs_not_found` for a Sponsored job.
- `JobsListQuery`, `JobsSimilarQuery`, `CompanyJobsListQuery` and
  `EmbedJobsQuery` accept `capabilities: ['apply-gateway-v1']`, sent as the
  `capabilities` query parameter so the response stays shared-cacheable
  (prefer it to the header on these reads: a shared cache keys by URL).
  `jobs.search` and `me.recommendedJobs.list` take the
  `x-cavuno-board-capabilities: apply-gateway-v1` header in
  `options.headers`.
- A place resolution (`board.taxonomy.places.resolve()`) has an optional
  `defaultRadiusKm`: the distance the jobs search applies around the place
  when no `radius` is passed (with `defaultRadius: true` for the board's own
  places; always for a suggested place). It is absent for regions, countries
  and places without coordinates. Show it as the selected distance when the
  visitor has not picked one.

## 4.52.0 — 2026-10-20

- Every salary page response has an `indexable` boolean: title, skill and
  location details, title and skill by location, the four by-location and
  by-place lists, and company and company-by-title salaries. When it is
  `false`, render `<meta name="robots" content="noindex, follow">`; the page
  still renders and its links stay followable. The board sitemap lists only
  indexable salary pages.
- Items in the salary lists (`SalaryCompany`, `SalaryTitle`, `SalarySkill`,
  `SalaryLocation`, and the rows of the by-location and by-place lists) carry
  `indexable` for the page they link to. Index a salary hub such as
  `/salaries/titles` when at least one item it lists is indexable.
- The generated API types include the company plan operations
  (`/v1/companies/{id}/plan-assignments` and
  `/v1/companies/{id}/plan-invoices`): list, create and revoke a company's
  plan assignments, and list, create and cancel its plan invoices.
- Operator API errors caused by the board's plan can carry an `upgrade` object
  (`PlanUpgradeHint`) naming the blocking capability, the cheapest plan that
  unlocks it, and the hosted checkout and plan-change endpoints. Board API
  errors never carry it.
- `GET` and `PATCH /v1/settings` carry the board's analytics tracking IDs
  (`ga4MeasurementId`, `gtmContainerId`, `metaPixelId`, `linkedinPartnerId`
  and the LinkedIn conversion IDs); `null` or an empty string clears one.
- Board checkout status (job seeker access, talent access and membership)
  can return `paymentStatus`, `'paid'` or `'processing'`, on a complete
  session. On `'processing'` (a bank debit or transfer still clearing), stop
  polling for access and tell the visitor their payment is processing.
- The employer job read (`GET /me/companies/:slug/jobs/:id`) can return
  `paymentProcessing: true` while a draft's delayed payment is still clearing.
- The generated API types include the `/v1/job-feeds` operations
  (`listJobFeeds`, `createJobFeed`, `getJobFeed`, `updateJobFeed`,
  `deleteJobFeed`, `redetectJobFeedMapping`, `listJobFeedRuns`) to connect and
  manage recurring XML job feeds.
- A place slug that resolves to a suggested place
  (`board.taxonomy.places.suggest()`) returns `suggested: true` and
  `ancestors` (`PublicPlaceAncestor[]`: country, region and, for a
  neighbourhood, city). Render them as the breadcrumb, linking an ancestor only
  when its `canonicalSlug` is not `null`. Index a suggested place's page only
  when it lists at least 5 on-site or hybrid jobs: read `count` from
  `GET /jobs?location={slug}&remoteOption=on_site&remoteOption=hybrid&limit=1`.
- Place suggestions come only from countries where the board has published
  on-site or hybrid jobs, and each one's `regionCode` is its ISO 3166-2 region
  code when it has one.
- `createBreadcrumbJsonLd` leaves out an earlier crumb with no `href`,
  since schema.org needs an `item` URL on every crumb but the last.

## 4.51.0 — 2026-10-19

- A category or location page can carry its own intro. Taxonomy resolutions
  (`board.taxonomy.categories.resolve()`, `board.taxonomy.places.resolve()`)
  return it as `introHtml`, sanitized HTML, absent when the page has none.
  Show it on page 1 with no filters.
- The generated API types include `getPageContent`, `updatePageContent` and
  `deletePageContent` (`/v1/page-content`): read, set or remove the intro of
  one page, addressed by exactly one of `category` or `place` slug. The intro
  is markdown, up to 4,000 characters.
- The generated API types include the `/v1/email-domains` operations, to add,
  verify and remove the domains a board sends email from, and
  `createBillingConnectOnboardingLink`
  (`POST /v1/billing/connect/onboarding-link`).

## 4.50.0 — 2026-10-19

- New `board.taxonomy.places.suggest({ q, near, limit })`
  (`GET /places/suggest`): suggests any town, city or neighbourhood by name,
  not only places the board's jobs use, on boards where place search is on.
  Pass `near` (`{ lat, lng }`, the visitor's approximate location) to rank
  nearby places first. Each result is a `PublicPlace` with `jobCount` 0. Its
  `slug` resolves with `board.taxonomy.places.resolve()` and works as the jobs
  `location` filter, which then searches a radius around the place; without
  `radius` that is 15 km for a neighbourhood, 25 km for a town and 50 km for a
  city. A suggested place's `id` is not a `locationId` for job posting or
  profiles. Where place search is off, `suggest` returns an empty list.
- The board context has `features.placeSuggestions`: `true` where suggestions
  are on. Check it before calling `suggest`.
- A jobs, search or talent request whose `location` is a suggested place
  returns 503 `locations_unavailable` when the place cannot be looked up
  right now.
- Removing an employer pipeline stage that still holds applicants returns 422
  `employer_ats_unprocessable`; move the applicants to another stage first.

## 4.49.0 — 2026-10-17

- The generated API types include `submitAgentFeedback` (`POST /v1/feedback`):
  coding agents can report anything in the Board API or SDK that got in their
  way, as an Agent Feedback Protocol v0.1 report. No credentials are needed;
  the discovery document is at
  `https://api.cavuno.com/.well-known/agent-feedback`.
- The README and the `cavuno-board-setup` skill explain how to report a
  problem.

## 4.48.0 — 2026-10-15

- Each `placeHierarchy` entry on `board.jobs.retrieve()` has a
  `canonicalSlug`: the slug the place's location page lives at, in the
  board's language where that language has unique place slugs, otherwise the
  English `slug`. `slug` and `name` are unchanged. Link breadcrumbs with
  `canonicalSlug`; both slugs work as the jobs `location` filter.
- `buildJobBreadcrumbs` links place crumbs, and the category crumb nested
  under a place, by `canonicalSlug`, so they no longer redirect on a
  translated board.
- New `talentLocationPath(placeSlug)` and `BOARD_PATHS.talentLocations`
  (`/talent/locations`) in `@cavuno/board/paths`, for talent location pages.
  Link them with a talent place's `canonicalSlug`.
- Job alerts: writes accept an optional `query` (search keywords, trimmed, at
  most 200 characters). Reads add read-only `kind` (`similar_job`, `search`
  or `filters`) and `anchorJob` (`{ id, slug, title }` or `null`), and echo
  `filters.query`. A similar-job alert takes no keywords: setting `query` on
  it is a 400.
- Talent profiles add `lastActive`: roughly when the candidate was last
  active on the board (`today`, `this_week`, `this_month`, `last_3_months` or
  `over_3_months`). It is returned only to a signed-in employer on the board,
  and only for candidates who are actively looking or open to offers;
  otherwise it is `null`. The exact time is never exposed.

## 4.47.0 — 2026-10-14

- `board.taxonomy.places.list()` and `board.talent.places.list()` return each
  place's board-language name and URL slug as `displayName` and
  `canonicalSlug`. `name` and `slug` stay English. On an English board, or
  for a place not yet translated, `displayName` is `name` and `canonicalSlug`
  is `slug`. Link to location pages with a job place's `canonicalSlug`; pass a
  talent place's `canonicalSlug` (or `slug`) only to `board.talent.list`'s
  `place` filter.
- With `q`, both lists also match the board-language name and slug, so
  "Londres" finds London on a French board.
- Deleting a company takes an optional `block=true`: the company is removed
  and stays on the blocklist, so sourcing cannot add it back until it is
  unblocked.
- Job alerts: `jobFunctions` are category and skill slugs. Display names are
  still accepted and slugified when the alert is saved, and alerts read back
  carry slugs.

## 4.46.0 — 2026-10-14

- New `board.talent.places.list({ q, limit })`: the places a board's
  directory candidates live in, each with `candidateCount`, the number of
  candidates the viewer can see there. A candidate counts in their home place
  and every place above it, so a country counts every candidate in its
  cities. Signed-out viewers count public profiles; a signed-in board user
  also counts profiles visible to signed-in users. Busiest first, up to
  `limit` (1 to 500, default 100). With `q` (2 or more characters after
  removing accents), it returns the best name and slug matches for a location
  search field, at most 50. Pass a place's `slug` as `board.talent.list`'s
  `place` filter. The list follows the directory's access rules.
- New exported types: `TalentPlace`, `TalentPlacesListEnvelope`, `TalentPlacesQuery`.
- Saved searches: a list has no size limit, so `talent_list_full` is no longer
  raised. On a list linked to a job, `members.add` is how a sourced candidate
  is shortlisted onto that job, and `members.remove` also takes them off the
  job while they are still at Shortlisted. Linking a list shortlists everyone
  saved to it and saves the job's sourced people to it; a job has at most one
  list.
- Deprecated: `me.companies.sourcedCandidates`. Use `talentLists.members` on the
  job's linked list; `add` and `remove` on the old namespace forward to it.

## 4.45.0 — 2026-10-13

- `robotsBody()` and `robotsResponse()` from `@cavuno/board/seo-files` take
  `listingPaths: { jobs, companies, talent }` for boards that rename or
  translate their listing pages (for example `/vacatures` in place of
  `/jobs`). The pagination `Disallow` rules then use those roots. A missing,
  root (`/`) or unsafe value keeps the default root for that group, and
  without the option the body is unchanged.
- They also take `localeListingPaths`, a list of the same shape, for
  secondary interface languages served under a prefix (for example
  `/fr/emplois`). Each root gets the same pagination rules after the
  base-language rules, and roots already listed are skipped.
- New exported type: `RobotsListingPaths`.
- Doctor: a new `read.localizedUrls` check. On a board whose route manifest
  uses translated words, each translated page's English path must answer a
  308 to the board's own path on the same origin, and that path must load.
  English boards skip it with no extra requests.
- The `cavuno-board-i18n` skill explains how a renamed URL word keeps
  working: list the old word in `src/url-words-previous.json`, and starters
  that read the file redirect it to the current word with one 308.

## 4.44.0 — 2026-10-12

- Saved searches: `me.companies.talentLists.members.list()` takes `stage`, a
  comma-separated list of pipeline stages, on a saved search linked to a job.
  It keeps the saved people whose application on that job is at one of those
  stages, so a stage view can be paged like any other list. Values match
  stored stages exactly: to match a board column, pass every stage the column
  shows (the Applied column is `applied,review`). `count` reflects the stage
  and filters; `total` is still every saved person you can see. Passing
  `stage` for a saved search with no linked job is a 400.

## 4.43.0 — 2026-10-12

- Saved searches can hold people. `me.companies.talentLists.members.list()`,
  `.add()` and `.remove()` manage the people saved to a saved search, and
  `me.companies.talentLists.memberships()` lists the saved searches one
  candidate is on. `members.list()` takes the same filters as `talent.list()`,
  including `radius`, and returns `total` (every saved person you can see)
  next to `count` (those matching the filters). Each saved search reports
  `memberCount`. A saved search holds up to 500 people; adding more returns
  409 `talent_list_full`.
- Saving someone to a saved search that is linked to a job also shortlists
  them on that job, and linking a job later shortlists everyone already
  saved. Removing someone from a saved search never changes their place in a
  job pipeline.
- Messaging: on boards that sell talent access, sending a message about a
  shortlisted candidate who has not applied needs talent access, as a message
  started from the talent directory does. Messages about people who applied
  are unchanged.
- Talent directory: signed-in viewers also see profiles that are visible to
  signed-in users only.
- Job postings: spending an existing credit or subscription through
  `job-postings` requires `billingVerificationToken`, the token you pass to
  `getBillingOptions`. Posts that buy a plan or are free are unaffected.

## 4.42.0 — 2026-10-12

- Talent search: `talent.list()` takes `radius`, in kilometres (1–250,
  decimals allowed). With a city or locality `place`, it also returns
  candidates whose home city or locality is within that distance. Region and
  country places ignore it. `count` and paging include the nearby
  candidates. Build mile choices with `searchRadiusOptions`,
  `defaultSearchRadius` and `distanceUnitForCountry` from
  `@cavuno/board/format`, as for job search.
- Job search: `count` is the full number of matches again. `hasMore` and
  `nextCursor` stop at the deepest reachable result, and the new optional
  `reachableCount` is sent when results are capped below `count`.
- Blog: `blog.posts.list()` takes `sort: 'featured'`, which lists featured posts
  newest first, then the rest newest first, as one list. The default is
  still `newest`.
- Job custom fields can be private to the board team. Private fields and
  their values are left out of public job responses and the public job form.
- Coupons: a coupon `name` longer than 40 characters is rejected with a 400
  that names the field, instead of a payment-provider error.

## 4.41.1 — 2026-10-08

- Analytics: `analytics.track()` now sends the visit's session id (the
  `session-id` cookie the hosted script sets) with each event, so custom
  events such as `job_apply_click` are attributed to the same channel,
  referrer and campaign as the visit's page views. `track` still sets no
  cookie and sends nothing until `install` has run.
- For `job_apply_click`, pass `{ job_id, job_slug, company_slug }` so clicks
  are counted per job and per company.

## 4.41.0 — 2026-10-07

- Categories: `taxonomy.categories.list({ topLevel: true })` lists only
  top-level categories. It combines with `q` and `sort`, so
  `{ topLevel: true, sort: 'jobCount' }` gives the busiest top-level
  categories first.
- Every category and skill from `taxonomy.categories.list()` and
  `taxonomy.skills.list()` carries `parentId`: the parent category's ID, or
  `null` for top-level categories and for skills.

## 4.40.0 — 2026-10-07

- Categories: `topLevel: true` lists only top-level categories, in full pages
  with an exact `hasMore`. `parentId: null` still works as a deprecated alias.
- The board's password gate copy fields are deprecated. The gate now uses the
  board's builder-designed coming-soon page; the fields are still accepted and
  returned.
- Builder status includes the board's daily agent build and screenshot limits,
  and submissions over 100 accepted builds per UTC day return `429
  daily_build_limit`.

## 4.39.0 — 2026-10-06

- Talent search: the `place`, `seniority`, `permitCountry` and
  `interestedRole` filters now narrow results. Before, they were accepted but
  ignored.
- API key permissions are inclusive: a key with `X.manage` can also read, and
  a key with `X.publish` can also manage and read. Existing keys gain the
  lower levels automatically.

## 4.38.0 — 2026-10-06

- Company invites: `board.invites.preview({ token })` looks up a company
  member invite before sign-in, so an invite link can open a "Join
  <company>" page. It returns the invite's `status` (`pending`, `expired`,
  `accepted` or `revoked`), `expiresAt` and the company's `slug`, `name` and
  `logoUrl`. While the invite is pending it also returns the invited `email`
  and `account` (`none`, `employer` or `candidate`), so the page can offer
  sign-up or sign-in. An unknown token is a 404 `employer_invite_not_found`.

- `board.auth.register` accepts an optional `inviteToken`. When an employer
  registers with a pending invite sent to the same email, no verification
  email is sent: accepting the invite with `board.me.acceptInvite` verifies
  the address.

## 4.37.0 — 2026-10-06

- Job search: `radius` on `board.jobs.list`, `board.jobs.search` and the embed
  jobs list now widens a city or locality `location` to nearby jobs within
  that many kilometres (1–250, decimals allowed, e.g. `40.2` for 25 miles).
  Without `radius` a location search returns jobs in the place itself, as
  before. Region and country locations ignore `radius`. If you already send
  `radius`, city and locality searches now include nearby jobs.

- `@cavuno/board/format` adds `searchRadiusOptions(unit)` (5, 10, 25, 50, 100
  in miles or kilometres), `defaultSearchRadius(unit)` (25 mi or 50 km) and
  `formatDistance(value, unit)` for a search distance menu, plus distance
  helpers for a commute field: `distanceUnitForCountry`,
  `defaultCommuteRadiusKm`, `kmToDistanceUnit`, `distanceUnitToKm`,
  `kmToMiles`, `milesToKm`, `MILES_COUNTRIES`, `COMMUTE_RADIUS_MIN_KM` and
  `COMMUTE_RADIUS_MAX_KM`.

- Candidate profile: `board.me.profile.update` accepts `locationId` (an id
  from `board.locations.search`) and `commuteRadiusKm` (1–250, `null` for the
  default). The profile returns `locationPlace`, `commuteRadiusKm` and
  `commuteRadiusDefaultKm`. While a candidate has a home place, their
  `countryCode` is that place's country and a sent `countryCode` is ignored.
  Recommended jobs use the home place and commute distance for on-site and
  hybrid jobs.

## 4.36.0 — 2026-10-06

- `board.get()` returns `ads.googleConsentMessage`. It is `true` when visitors
  in the EEA, UK and Switzerland should get Google's certified consent message
  (published in AdSense Privacy & messaging) instead of the board's own cookie
  banner: AdSense is on with a valid `clientId` and the owner has not turned
  the setting off. Load the AdSense tag on page load when it is `true`, and
  gate other trackers on the visitor's answer to Google's message.

- Creating a job whose `applicationUrl` is already used by another job on the
  account still returns `409 jobs_already_exists`, now with
  `details.matched_on` and, for `application_url` matches,
  `details.matching_jobs` (up to 5 `{ id, title, status }`). If the new job is
  a different role that shares that application destination, retry with the
  new optional `allowSharedApplicationUrl: true`. A matching `externalId` or an
  identical job still cannot be overridden. Always set `externalId`.

- Place names on job surfaces now follow the board language: card
  `locationLabel` (jobs list, search, similar, company jobs, saved jobs),
  job detail `officeLocations[].displayName` and `placeHierarchy[].name`.
  Hierarchy slugs are unchanged.

## 4.35.0 — 2026-10-05

- Boards can define custom employment types, such as "Casual", each with a
  built-in type as its Google equivalent. Jobs gain
  `customEmploymentType: { key, label } | null`; `employmentType` still holds
  the built-in type, which is what Google for Jobs markup and job feeds use.
  Show `customEmploymentType.label` when it is set.

- The board context lists a board's custom types under
  `jobForm.employmentType.customTypes` (`key`, `label`, `employmentType`,
  `offered`) and the full display order under `jobForm.employmentType.order`.
  `allowedOptions` and `customTypes` are returned in that order. Types that
  are not offered stay listed so existing jobs keep their label.

- Job search and listing accept a `customEmploymentType` filter (keys). A
  built-in `employmentType` filter value now matches jobs of that type that
  have no custom type, so "Part-time" does not return "Casual" jobs.

- Job posting and employer job writes accept `customEmploymentType` (a key);
  the matching built-in type is set automatically.

- Links to non-image files in public company custom fields are signed and
  expire after at least 24 hours, so they work on password-protected boards.
  Request fresh company data rather than storing these links.

## 4.34.0 — 2026-10-05

- Added `analytics.recordConsent` to record a visitor's cookie-banner choice
  (accepted, denied, or withdrawn) as proof of consent. It works without
  `install` and sets no cookies.

- The default analytics script URL points at a new tracker version. On boards
  that require cookie consent, load the tracker with `analytics.install()`
  only after the visitor accepts.

- Jobs can have the status `pending_approval`: the job is waiting for an
  operator to approve it and is not public, like a draft. Approve it with
  `POST /v1/jobs/:id/publish` and reject it with `DELETE /v1/jobs/:id`.
  Code that switches on job status should handle the new value.

- Public company responses include `customFieldMedia`, which resolves files
  in public image gallery and file custom fields to
  `{ id, name, contentType, sizeBytes, url }`, keyed by field key. Use `url`
  to render them.

## 4.33.0 — 2026-10-04

- The default analytics script URL now includes a version query, so browsers
  load tracker updates instead of reusing a cached copy for up to a week.
  Boards that pass their own `scriptUrl` are unaffected.

- The analytics tracker reports the visitor's raw browser timezone, a small
  set of automation hints, and one `engagement` event per page view on the
  first click, key press, touch, or scroll. These feed bot filtering in board
  analytics; no new configuration is needed.

## 4.32.0 — 2026-10-02

- Registration accepts an optional `returnTo`, a same-origin path carried
  through the verification email link, so someone who signs up partway
  through a task (for example, applying to a job) lands back where they
  started after verifying. Resending the verification email accepts the same
  field: `auth.resendVerification({ body: { returnTo } })`. Unsafe values are
  ignored.

- Board context includes `features.contactPage`, which matches whether the
  board's public contact form is live, so a frontend can decide whether to
  link to the contact page without a separate request.

- Candidate offers include `entitlements` (`listings`, `matches`,
  `job_alerts`), the candidate permissions each offer grants. Offers without
  configured permissions grant full access.

## 4.31.1 — 2026-10-01

- `createSessionRefresher` no longer shares an in-flight refresh between
  requests. On Cloudflare Workers, a refresh started by a request that was
  then cancelled could stay pending forever, and later requests for that
  session waited on it. Each call now performs its own refresh; the refresh
  endpoint returns the same successor refresh token for a token re-presented
  within a short grace window, so concurrent refreshes converge on one
  session. To avoid duplicate refresh calls, collapse them within a single
  incoming request, never across requests.

- The attribution check counts a footer backlink that React streams in a late
  Suspense segment as visible, matching how browsers and crawlers render it.

## 4.31.0 — 2026-10-01

- Board SSO supports candidate and employer sign-in through OpenID Connect and
  OAuth providers. Frontends can start sign-in, complete a one-time handoff, and
  verify an emailed proof, with completion bound to the browser that started it.
  Board context exposes the available sign-in methods for each role.

- Development origins support local and preview frontends without changing the
  board's public address. Employer accounts can be deactivated and reactivated
  through the Board API.

- Publish XML job feeds on your board's own domain for job aggregators, with
  filters, directly posted or published job selection, and tagged job links.

- PATCH requests can clear author links, canonical URLs, and seniority values.
  External apply intents respect the board's registration wall.

## 4.30.0 — 2026-09-29

- Company profiles and board settings can include an Instagram profile link.
  Company and board responses expose `instagramUrl`, and the board SDK types
  include it in company, employer, settings, and public board context data.
  Instagram handles and profile URLs resolve to a canonical HTTPS link.

## 4.29.1 — 2026-09-29

- `@cavuno/board/well-known` no longer pulls the route-contract role
  registry into browser bundles that walk their route tree. 4.29.0 added
  about 2 KiB to such app shells; this returns them to their 4.28 size.

## 4.29.0 — 2026-09-29

- **Candidate profile route.** `talentProfilePath(handle)` from
  `@cavuno/board/paths` builds the default profile address, `/p/{handle}`.
  The route contract gains an optional `talentProfile` role (param `handle`),
  so a board can serve profiles at another shape with fixed text around the
  handle, such as `/@{handle}`, and mark that route with
  `export const cavunoPage = 'talentProfile'`. A profile address that is only
  the handle (`/{handle}`) is rejected. Route templates may now contain `@`,
  and TanStack route files with a `prefix{$param}` segment (for example
  `@{$handle}.tsx`) are recognised.

## 4.28.0 — 2026-09-25

- **Resolve global location selections.** `board.locations.search` finds places
  beyond a board’s existing jobs. Pass the same session token to
  `board.locations.resolve` when a suggestion is selected, then use its
  canonical location ID when submitting an office. `LocationResolveInput`
  describes the selection request.

- **Custom-field values on job cards.** Every `PublicJobCard` (jobs list,
  search, similar, company jobs, embed, recommended and saved jobs) carries
  `customFieldValues` for the job and `company.customFieldValues` for its
  company, keyed by field key and `{}` when empty. Only `single_select`,
  `multi_select`, `boolean` and `number` values are included; select values
  are option keys. Text values stay on the full job and company, and private
  company fields are never included. Job values are checked against the
  board's current job custom-field definitions, so values of removed fields
  or options are left out. A listing can now render custom-field badges
  without fetching each job.
- **Filter jobs by company custom fields.** `board.jobs.search` accepts
  `filters.companyCustomFields`, matched against the public profile fields
  of each job's company, with the same clauses as `filters.customFields`:
  a field `key` and its accepted `values` (option keys, booleans or
  numbers), AND across clauses and OR within one, up to 10 of each. Keys and
  options come from `board.profileFields.retrieve('company')`. An unknown or
  private key, or an undefined option key, returns `400 invalid_filter`. Job
  and company keys never collide, so both lists may use the same key. When a
  company's values change, its jobs follow in search within seconds. If the
  filter cannot be served yet on a board, the search returns `503
  search_filter_unavailable` with `details.filter: "companyCustomFields"`;
  the same search without it works.
- `JobsSearchBody` is now the spec's search body type as generated; its
  `customFields` and `companyCustomFields` clauses stay identical to
  `CustomFieldFilter`.

## 4.27.0 — 2026-09-23

- **Collections and profile fields.** Company and talent responses carry
  public `customFieldValues` and resolved collection selections in
  `objectReferences`: title, description, logo, slug, the entry's public
  fields and the profile's own details. `board.profileFields.retrieve` and
  `board.profileFields.choices` list the public definitions and active
  choices, and the signed-in owner methods on `board.me` read and update
  editable fields and selections.
- **Collection fields on jobs.** Jobs return `resolvedCollectionFields`, with
  each selected entry's `title` and `description` already resolved for that
  job. `board.jobs.collectionChoices` lists a field's active choices. When a
  field sets `allowOverrides`, operator and employer job writes accept
  `collectionOverrides` to give a selected entry its own plain-text title and
  description; on `PATCH`, an omitted list keeps the stored wording and `[]`
  clears it.
- **Form layouts.** The board context's `forms` lists the job, company and
  talent form fields in the operator's order, with visibility and required
  flags, so a frontend can render forms the way the board is configured.
  Operators read and replace layouts with `GET` and `PUT
  /settings/form-layouts`.
- **Deprecated:** writing `logoUrl` on collection records. Mark an image
  field as the collection's logo with `logoFieldKey` instead. Resolved
  selections, job entries and choices still return `logoUrl`.

- **Custom fields on the employer job surface.** `POST` and `PATCH
  /boards/{identifier}/me/companies/{slug}/jobs` accept `customFieldValues`,
  the board-defined custom fields keyed by field `key`, with the same
  additive write semantics as the operator job endpoints (`null` / `""` /
  `[]` clear a key, omitted keys are preserved, unknown keys are ignored).
  Every employer job read (`EmployerJobSummary`, `EmployerJob`) now carries
  `customFieldValues` (`{}` when empty) so an edit form can prefill them. The
  definitions to render — label, type, option keys, required — are the
  board context's `customFields.job`. Writes are validated against the
  board's Job form configuration: a required custom field left empty, a
  wrong-typed value or an undefined option is rejected with `400
  jobs_constraint_violation`. On employer create, custom fields are checked
  only when the request carries `customFieldValues` (an empty object counts),
  so a client that does not yet send them is not rejected for a custom field
  it cannot supply. Employer creates are now held to the board's built-in Job
  form rules (required salary or seniority, allowed options, allowed
  countries) on the server as well, with the same error.
- **Job updates are checked against the board's Job form rules.** `PATCH
  /jobs/{id}` and the employer job `PATCH` check each field group the request
  sends (salary, seniority, employment type, work arrangement, office
  locations, remote eligibility, custom fields) against the updated job, so
  clearing a required salary or moving a job onto a work arrangement the board
  does not allow is refused with `400 jobs_constraint_violation`. Groups the
  request omits are not re-checked, so a job that predates a rule stays
  editable.
- **The default work arrangement is checked too.** A job saved with an
  office location but no `remoteOption` is stored as `on_site`. Creates and
  updates now check that saved value against the board's allowed work
  arrangements, so on a board that does not allow `on_site` such a write is
  refused with `400 jobs_constraint_violation` instead of saving an on-site
  job. This applies to any edit of an existing job that has an office
  location but no work arrangement, even one that changes only other fields:
  send an allowed `remoteOption` with it.
- **Employer checkout can return `pending_approval`.** When a board requires
  approval of free jobs, a free employer post (and an invoice post that
  publishes on issue) is held as a draft for the operator to publish instead
  of going live, and `POST
  /boards/{identifier}/me/companies/{slug}/jobs/{id}/checkout` answers
  `status: "pending_approval"` with the `jobId`. Treat it as "submitted, not
  live": do not link the job as published. Bundle, subscription and
  member-credit posts still publish immediately (`status: "published"`), as
  does a free post on a board without approval. The board operator now also
  receives the job-submission notification for employer posts, matching the
  public posting form.
- **`jobs_constraint_violation` errors carry structured details.**
  `error.details.violations` lists each broken rule as `{ code, path, params }`
  (for example `{ code: "custom_field_required", path: ["customFieldValues",
  "team"] }`), so a client can show its own localized message.

- **`cavuno-board doctor`**: the new `read.attribution` check uses the board's
  `showCavunoBranding` setting to require a real Cavuno backlink when branding
  is enabled. Marker attributes, scripts, templates and explicitly hidden
  markup do not count. Branding disabled permits the link to be absent;
  unreadable branding settings fail verification. This HTML diagnostic does
  not evaluate external stylesheets or client-side changes.

- **Blocking a company can also remove it from the board.** `POST
  /companies/{id}/block` accepts an optional `remove` flag. Left off, blocking
  behaves as before: the public profile stays up and currently published jobs
  are archived. Set to `true`, the company's jobs and its profile are taken off
  the board — its directory, sitemap, and search entries go with them — while
  the company stays on the blocklist, so automated sourcing cannot bring it
  back. Sending `remove: true` for a company that is already blocked upgrades it
  to that outcome.
- **New fields on the block result**: `removed` reports the resulting state and
  `removal_scheduled` reports whether this call started the removal.
- **New field on the unblock result**: `was_removed` reports whether the company
  had also been taken off the board. Unblocking such a company brings it back as
  an empty profile; its jobs are not restored.
- **Deleting a blocked company no longer unblocks it.** `DELETE
  /companies/{id}` on a company that is on the blocklist keeps the block and
  removes the company from the board instead of purging it. To purge one
  completely, unblock it first and then delete it. Deleting a company that is
  not blocked is unchanged, and the response is still `204`.

## 4.26.0 — 2026-09-07

- **`board.me.talentAccess.claim()`** claims a public free `talent_access`
  plan for an approved company without a Stripe checkout hop. The call is
  idempotent: claiming a plan the company already holds returns the existing
  grant and does not top the credit balance back up. Exports
  `TalentAccessClaimBody` and `TalentAccessClaim`.

## 4.25.0 — 2026-09-06

- **`buyerAnswers` on invoice collection**: the public job-submission invoice
  payload accepts policy-keyed buyer answers (`contactName` plus a `custom`
  map), matching the employer path. The freeform `detailFields` array is
  deprecated in favour of it and is no longer stamped onto invoices.
- **`matchAnalyticsWellKnown`**: the optional first-party
  `/.well-known/cavuno/collect` handlers now forward the incoming query string
  to the central collect endpoint. The hosted metrics script sends its
  publishable key as `?token=pk_…` and sets no `Authorization` header, so
  boards that mounted these handlers had every page view and web vital
  rejected. Custom events sent through `track()` were unaffected.

## 4.24.0 — 2026-09-06

- **`board.context().ads.defaultSlotId`**: exposes a default Google ad unit for
  headless frontends. It prefers the enabled `jobs:list.footer` unit, then the
  first enabled valid unit in alphabetical placement-key order. The value is
  `null` when advertising is disabled, the publisher ID is invalid, or no
  enabled valid unit exists. Frontends still choose each ad's placement and
  may supply another Google-issued slot ID.

## 4.23.0 — 2026-09-06

- **`buildBucketEntries(board, origin, bucket)`** and
  **`listedBucketEntries(board)`** in `@cavuno/board/sitemap`: the same walk as
  `buildBucketUrls` / `listedBuckets`, keeping the `lastModified` the Board API
  publishes per URL and per bucket so `renderUrlset` / `renderSitemapIndex`
  emit `<lastmod>`. New type `ListedSitemapBucket`. The string-returning
  walkers are unchanged.

## 4.22.0 — 2026-09-05

- **`board.me.companies.startMembershipCheckout(slug, body)`** and
  **`board.me.companies.retrieveMembershipCheckout(slug, sessionId)`**: sell a
  public, priced membership (or employer service) plan to a company the signed-in
  employer approved-manages, through the same embedded Stripe Checkout mount
  kit talent-access checkout uses. The plan is granted to the company once the
  session completes. New types `MembershipCheckoutBody`,
  `MembershipCheckoutSession`, `MembershipCheckoutSessionState`; new error
  codes `membership_plan_not_found` (404) and `membership_seat_taken` (409).
- **`cavuno-board doctor`**: a new `read.boardIdentity` check compares the host
  in the served `robots.txt` `Sitemap:` line with the board's `primaryDomain`
  from `GET /v1/boards/{key}`, and warns when a frontend appears to be serving
  a different board than the key it was built with. A mismatch is a warning,
  not a failure, because headless frontends can legitimately differ.

## 4.21.1 — 2026-09-04

- **`BOARD_API_ERROR_CODES`**: adds `employer_free_email_website`, the 422
  returned when creating or updating a company with a free-email provider
  domain (gmail.com, outlook.com, and similar) as the website. Also exports
  `isFreeEmailWebsiteError()` so clients can show a field error instead of a
  generic failure. Ask for a real company website, or omit the website.

## 4.21.0 — 2026-09-03

- **`BOARD_API_ERROR_CODES`**: adds `candidate_paywall_access_required`, the
  403 returned by `board.me.recommendedJobs.list()` and the `board.me.alerts`
  reads and writes when the board's candidate paywall is active, the feature
  is enabled on the board, and the signed-in candidate's job seeker plan does
  not unlock it. Entitlements are per plan and are not published on the wire,
  so make the call and render the paywall (`board.paywall.offers()`) on this
  code instead of pre-gating from the board context.

## 4.20.0 — 2026-09-03

- **Memberships as public identity.** `PublicCompanyMembership` (`planId` +
  display name) is exported, and `board.companies.list({ membershipPlanId })`
  scopes the roster to the companies holding an active membership on that
  published plan. Combines with `marketSlug` by intersection; `count` then
  describes the members.
- **`board.plans.list({ purpose })`** accepts every plan purpose:
  `job_posting`, `talent_access`, `membership`, `job_seeker`,
  `employer_service`, `job_seeker_service`. Plans carry `pricingMode`; a
  `contact` plan is quote-only, so render `priceText` and the CTA fields
  instead of `price`.
- **`board.plans.salesLed()` is deprecated.** Use
  `plans.list({ purpose: 'employer_service' })` and keep the rows whose
  `pricingMode` is `contact`. The helper keeps working as a compatibility
  read.
- **`BOARD_API_ERROR_CODES`**: adds `membership_required`, returned when a
  board requires an approved membership to post and the caller has none.

## 4.19.0 — 2026-09-02

- **`board.sitemap()` / `board.sitemap.entries(bucket, { limit, cursor })`**:
  new namespace over `GET /sitemap` and `GET /sitemap/{bucket}`. The board
  publishes its complete sitemap — every bucket with an entry count, and each
  bucket's board-relative `path` + `lastModified` entries, cursor-paged up to
  1000 per page — so a headless frontend reproduces the hosted sitemap exactly
  (cross-axis salary pages, jobs place × category / skill pages, markets)
  without enumerating the catalog itself.
- **`@cavuno/board/sitemap` walker**: `listedBuckets` and `buildBucketUrls`
  now read the published sitemap first and fall back to the previous
  per-family enumeration only when the API answers 404. A sitemap build drops
  from ~25 catalog reads to a handful of cached reads. All existing exports
  are unchanged.
- **`board.companies.markets({ cursor })`**: the unsearched market list is
  now paginated (`hasMore` / `nextCursor` are real; use `paginate()`). With
  `search` it remains a top-N preview. `CompanyMarketsListQuery` gains `cursor`.

## 4.18.0 — 2026-09-02

- **`board.auth.requestMagicLink({ intent: 'sign_in' })`**: new optional
  `intent` on `POST /auth/magic-link`. Pass `'sign_in'` from a sign-in form so
  an unknown email is refused with 404 `board_auth_account_not_found` instead
  of silently minting a candidate sign-up token. Omit it to keep the previous
  sign-in-or-sign-up behaviour. Any other value is a 400.
- **`BOARD_API_ERROR_CODES`**: adds `board_auth_account_not_found`.

## 4.17.0 — 2026-08-31

- **`EmployerPipelineStage.systemStage`**: a closed set of pipeline literals —
  `shortlisted`, `contacted`, `replied`, `review`, `offer`, `hired`,
  `rejected`, or `null` — instead of an open string. `applied` remains a
  list-query alias for `review`, not a `systemStage` value.

## 4.16.0 — 2026-08-31

- **`@cavuno/board/analytics`**: new subpath with `install({ publishableKey })`
  and `track(action, payload?)`. Uses the board publishable key (`pk_…`) only.
  Default collect URL is Cavuno central collect; pass a first-party
  `/.well-known/cavuno/collect` URL when the board host serves those handlers.
- **Stable analytics tenant**: events are keyed by the immutable public board
  id (`boards_<accountId>`), not the mutable board slug.
- **Doctor**: `npx @cavuno/board doctor` includes an analytics-surface scan that
  flags legacy third-party tracker credentials in app source.

## 4.15.0 — 2026-08-30

- **LinkedIn conversion IDs on `board.context().analytics`**: five nullable
  Campaign Manager conversion IDs for direct Insight Tag installs (without
  GTM): `linkedInConversionSignUpId`, `linkedInConversionLoginId`,
  `linkedInConversionApplyClickId`, `linkedInConversionApplySubmitId`,
  `linkedInConversionJobAlertSubscribeId`. Use with `linkedInPartnerId` to
  fire `lintrk('track', { conversion_id })` for the same moments as the
  hosted board. Leave null when LinkedIn conversions are fired only via GTM.
  Meta still needs only `metaPixelId`; GTM still needs only `gtmId`.

## 4.14.0 — 2026-08-29

- **Talent lists**: `board.me.companies.talentLists` (`list` / `create` /
  `update` / `remove`). Company-owned saved predicates over the talent
  directory. `filters` reuse the frozen `/talent` query (`q`, `skill`,
  `jobSearchStatus`, `languages`, `openToRelocate`, `place`, `sort`,
  `seniority`, `permitCountry`, `interestedRole`). Optional `job` binds a
  list to one company job; pass `job: null` on update to unbind. Approved
  members share the same lists.
- **Sourced candidates**: `board.me.companies.sourcedCandidates` (`list` /
  `add` / `remove` / `convert`). Per-job membership rail. Saving a candidate
  always writes here. `convert` creates a pipeline application with source
  `sourced` (hidden from the candidate until they apply themselves).
  `stage: 'applied'` aliases to `review`. A board without a native pipeline
  raises `sourced_convert_unavailable` (409). `add` is idempotent
  (`created: false` on a second save).
- **Error codes**: `talent_list_not_found`, `sourced_candidate_not_found`,
  and `sourced_convert_unavailable` join `BOARD_API_ERROR_CODES`.
- **`board.auth.verifyWorkEmail({ token })`**: confirm an employer
  work-email token without a session (`POST /auth/verify-work-email`).
  `board.me.companies.workEmail.confirm(slug, { token })` is deprecated —
  `slug` is ignored; the token alone identifies the membership.
- **OAuth employer sign-up**: `getOAuthAuthorizationUrl(provider, { role:
  'employer' })` creates an employer profile for a new user. The role is
  fixed at authorize time and cannot be changed on the callback. Defaults
  to `candidate`.

## 4.13.0 — 2026-08-28

- **`board.context().contact.legalName`**: the operating company's registered
  legal name, or `null` when unset. Use it as the JobPosting
  `hiringOrganization` name when a job has no company of its own, ahead of the
  board name — that is the order the hosted board emits, so a headless board
  produces identical structured data. `buildJobPostingJsonLd` reads it from
  `contact.legalName` automatically; a top-level `legalName` is also accepted.
- **Candidate profile visibility default**: a board can set the visibility new
  candidate profiles start with, rather than every profile defaulting the same
  way.

## 4.12.0 — 2026-08-28

- **`resolveApplyDecision`**: the apply-decision ladder now takes the board's
  `features.registrationWall`. On a walled board an anonymous visitor gets
  `{ kind: 'sign-in' }` on every path, including the external employer
  `applicationUrl` — previously that link was returned to any viewer. Sign-in,
  not email verification, is the bar: a signed-in-but-unverified candidate
  still gets the external link.
- **New `guest` apply action**: with the wall off, `POST /jobs/:jobSlug/apply`
  accepts an unauthenticated caller supplying `name`/`email`, so the ladder can
  return `{ kind: 'guest', jobSlug }` instead of forcing sign-in and losing the
  application. Opt in with `allowGuestApply: true`; a client with no guest form
  keeps receiving `{ kind: 'sign-in' }`.
- **`sign-in` gains an optional `reason`** (`'registration-wall' | 'native-apply'`)
  so a client can tell a wall prompt from a native-ladder one.
- **`resolveApplyAction` is deprecated** in favour of `resolveApplyDecision`. It
  still behaves exactly as before (the wall and guest inputs are pinned off),
  so pinned callers are unaffected.
- **`board.context().jobForm` gains the job-form constraints** the platform
  enforces when a job is created: `salary.required` / `minBound` / `maxBound` /
  `allowedCurrencies`, `seniority.required` / `allowedOptions`,
  `location.allowedCountries`, and `workArrangement` / `employmentType`
  `allowedOptions`. Posting forms can now offer only what the board accepts
  instead of surfacing a 400 after submit. Closed enums arrive fully resolved
  (an unrestricted board gets the complete platform list); the open sets
  (`allowedCurrencies`, `allowedCountries`) use `null` for "no restriction" and
  are never empty. Salary bounds are present only when `salary.required`.

## 4.11.0 — 2026-08-28

- **`BoardAuthSession.isNewUser`**: optional boolean on OAuth exchange and
  magic-link consume. True when the exchange created the board user account
  (candidate or employer); false when it authenticated an existing account.
  Login, register, and refresh omit the field.

## 4.10.0 — 2026-08-28

- **Employer talent-access paywall** (a different buyer from the candidate
  paywall): `board.me.talentAccess` gains `retrieveCandidate`, `checkout`
  (connected-account embedded mount kit, `origin: talent_access`),
  `retrieveCheckout`, `unlock` (idempotent credit spend), and `upgrade`
  (in-place plan swap; never a second checkout). `retrieve()` now also
  returns `accessModel`, `companyId`, `unlockCreditsRemaining`,
  `messageCreditsRemaining`, and `hasUnlimitedMessages`.
- **Company billing portal**: `board.me.companies.billingPortal.create(slug)`
  mints a Stripe Customer Portal session covering every subscription on the
  company's Stripe customer (job posting + talent access).
- **Public talent reads**: `TalentDirectoryEntry` and `TalentProfile` gain
  `id` (the board-user id, the opaque `/p/{id}` route key). When a board
  sells profile unlocks, list and retrieve-by-id responses are redacted for
  viewers without entitlement; retrieve-by-handle stays the named-route
  share bypass.
- **Error codes**: `talent_access_unavailable`, `company_required`,
  `already_on_plan`, `talent_access_required`,
  `messaging_talent_access_required`, and `stripe_not_connected` join
  `BOARD_API_ERROR_CODES`.
- **New skill** `cavuno-board-talent-access` covering the full employer
  flow (CTA gating, checkout, unlock, upgrade, portal, message credits).

## 4.9.0 — 2026-08-27

- **`@cavuno/board/seo-files`**: new dependency-free subpath with
  `robotsResponse`, `adsTxtResponse`, `indexNowResponse`, and
  `googleSiteVerificationMeta`. Headless frontends serve `robots.txt`,
  `ads.txt`, and `indexnow-key.txt` byte-identically to hosted boards from
  `board.seo()`; the robots body now includes `Disallow: /go/` and
  `Disallow: /t/` like hosted boards.
- **Doctor**: `--frontend` probes gained `read.adsTxt`, `read.indexNow`,
  `read.googleVerification`, and `read.oauthCallback`, and `read.robots` now
  checks the `Sitemap:` line and `/go/` disallow. Results gained an additive
  `warn` status (`DoctorSummary.warned`) that never fails the run; a file that
  is served while unconfigured in the dashboard, or a missing OAuth callback
  forward, warns instead of failing. Read probes run serially and retry a
  503 child sitemap once.
- **`board.context()`**: exposes `ads` (`enabled`, `clientId`) and
  `jobForm` visibility, typed as `PublicBoardAds` and `PublicBoardJobForm`.
  Employer companies expose `deletionEnabled`.
- **Taxonomy lists** accept `sort: 'jobCount'` to order collections by live
  job count.
- **Generated types** cover the `candidate.profile.updated` webhook event
  and the operator candidate sync resources (`CandidateSyncSnapshot`,
  `CandidateReconcileResult`, and related bodies).

## 4.8.0 — 2026-08-23

- **Country-gated Apply flows**: compatible starters can use
  `board.jobs.createApplyIntent` for opaque external-apply redirects and
  `board.jobs.prepareApplyApproval` before native Apply. The browser completes
  country approval directly against the Cavuno Apply gateway, then returns the
  opaque receipt through the existing `board.jobs.apply` call. New job payloads
  expose `applyAction`, and native Apply accepts `approvalReceipt` plus the
  matching server-owned `approvalSessionKey`. These additions keep destination
  URLs and client-supplied country or IP values out of the trusted decision.

## 4.7.0 — 2026-08-23

- **`board.me.companies.recommendedTalent.list`**: candidates who fit one of
  your company's jobs, best match first, for a signed-in employer. Pass the
  company `slug` and the required `job`. Each item wraps the same
  `talent_directory_entry` card the public directory returns, so existing
  rendering works unchanged, and `jobSearchStatus` is populated even when the
  candidate scoped it to employers only, because the caller is a verified
  employer. Candidates who already applied to that job are excluded — they
  belong to the job's pipeline, not to sourcing — as are hidden profiles and
  anyone whose job-search status is `not_looking`. The response exposes no
  rank, score, band, or ranker identity, and ranking improves server-side
  without contract changes. The list is a bounded top slice, so expect it to
  be short; an empty `data` is not a relevance signal and can arrive
  mid-pagination, so follow `hasMore` / `nextCursor` rather than stopping at
  the first empty page. Requires an approved `company_membership` for the
  company, and the job must belong to it. A draft job answers
  `409 job_not_published` rather than an empty list — only published jobs
  carry the vectors matching needs. Exported types: `RecommendedTalent`,
  `RecommendedTalentListQuery`.

## 4.6.0 — 2026-08-22

- **`board.me.recommendedJobs.list`**: personalized jobs for the signed-in
  candidate, best match first. Each item wraps the same slim `job_card` the
  jobs list returns. The response never includes scores, weights, or ranker
  identity. Empty list means there is no usable profile signal yet — drive a
  resume-upload CTA from `board.me.profile` / `board.me.resume`. Exported
  types: `RecommendedJob`, `RecommendedJobsListQuery`. Documented in the
  account skill and [How to show job matches](https://cavuno.com/docs/sdk/cookbook/recommended-jobs).

## 4.5.0 — 2026-08-21

- **Board-user account self-service**: signed-in board users manage their own
  account over the API. New `board.me` verbs and `/v1/boards/{identifier}/me/*`
  endpoints: `updatePassword`, `requestEmailChange` / `confirmEmailChange`
  (verify-then-switch), and account deletion. The `board_user` resource now
  exposes `hasPassword` so headless frontends can decide between change-password
  and set-password flows.
- **Company team management**: `board.me.companies` gains members and invites —
  list members, change a member's role (`admin` / `member`), remove a member,
  create / list / revoke email invites (7-day links), accept an invite, and
  `leave(slug)` (`DELETE .../me/companies/{slug}/membership`). A company always
  keeps at least one admin: the API answers `409 last_admin` when an action
  would strand it.
- **Analytics**: apply-clicks and job-visitors reporting can group by
  first-touch channel, and apply-click rows carry `jobSlug`.
- **Company blocklist**: endpoints for blocking a company from automated
  sourcing so imports and aggregation cannot reintroduce it.
- **Fix**: salary formatting falls back cleanly when the runtime lacks
  `Intl.NumberFormat.formatRange`.

## 4.4.1 — 2026-08-10

- **SDK installation documentation**: The npm and GitHub README now presents
  package installation as the recommended TypeScript SDK path, with CDN
  installation as a separate option for static HTML and other no-build sites.
  Links point to the canonical SDK installation guides on cavuno.com.

## 4.4.0 — 2026-08-10

- **Classic-script browser build**: `@cavuno/board` now ships a dependency-free
  ES2020 IIFE at `dist/browser/cavuno-board.global.min.js` for static HTML,
  CMS, and other no-build integrations. It installs `globalThis.CavunoBoard`
  with the complete root client plus the browser-safe `format`, `filters`,
  `suggest`, `seo`, and `paths` namespaces. Existing ESM and CommonJS entries
  are unchanged; use ESM subpaths when tree-shaking matters. Production script
  tags should pin 4.4.0 exactly and use the release SHA-384 integrity value.
- **Automation job lifecycle events**: Zapier exposes separate job-created,
  job-updated, and job-deleted triggers. Created and updated events carry the
  allowlisted job snapshot, including HTML `description` and the public job
  `url`; deleted events carry the minimal tombstone required to remove a
  downstream copy.

## 4.3.1 — 2026-08-07

- **Public blog authors: `location` and `facebookUrl`**: list, retrieve, and
  post-embedded author objects now include optional `location` (free-text
  label, e.g. `"Sydney, Australia"`) and `facebookUrl` (normalized Facebook
  profile URL). Both are `string | null` on the wire; omit empty UI when null.
  Generated OpenAPI types and the `cavuno-board-blog` skill document the
  fields. Operators set them in the Cavuno author form (or v1 author write
  APIs).

## 4.3.0 — 2026-08-07

- **`CompanyPublic.salarySampleCount`**: number of jobs that contribute to a
  company's salary aggregates on the board (`0` when there is no usable
  sample). Prefer this over fetching the full company-salary document just to
  gate a Salaries tab or empty state. Distinct from `publishedJobCount` (open
  roles without pay data stay at 0 here).
- **`GET …/companies/{slug}/salaries/summary`** and
  `board.companies.salaries.summary(slug)`: lightweight profile teaser —
  overall pay numbers, top categories by sample size, `sampleCount`, and
  `currency` as `CompanySalarySummary`. Skips seniority, competitors,
  locations, and logo joins from the full `CompanySalary` document. Format
  currency ranges and multi-locale UI strings in the app.

## 4.2.0 — 2026-08-06

- **Board logo + favicon pack on `board.context()`**: public board context now
  includes `icons` next to `logoUrl` — absolute CDN URLs (or `null`) for
  `ico`, `svg`, `appleTouch`, `icon192`, `icon512`, and `iconMaskable512`.
  Derived from the operator logo (Settings → General upload / logo generator).
  Brand identity, not SEO infra — `board.seo()` stays ads/IndexNow/GSV/
  canonical/manifest.name only. Map `icons` into root-layout favicon `<link>`
  tags. Operators set the logo in Cavuno; the API resolves the pack.
- **Card `summary` on jobs, companies, and talent**: list/card models gain a
  server-derived plain-text `summary: string | null` — HTML stripped, entities
  decoded, cut at a sentence boundary (or word boundary with `…`). The API does
  the data cleaning; consumers decide how much of the string to show.
  - `PublicJobCard.summary` — denormalized at write time on
    `publicJobCardDocs` (backfill migration
    `jobs/migrations:backfillPublicJobCardSummary`). Independent of the
    existing `?fields=+description` opt-in, which keeps working as before.
  - `CompanyPublic.summary` — derived from `description` at serialization for
    list, search, and similar. Detail still ships the full HTML body.
  - `TalentDirectoryEntry.summary` — derived from `bio` at serialization.
- **Deprecations** (still returned; prefer `summary` for card teasers):
  - `CompanyPublic.description` on list/search/similar
  - `TalentDirectoryEntry.bio`

## 4.1.0 — 2026-08-06

- **Salary null-clears on job PATCH** (operator `PATCH /v1/jobs/:id` and
  employer `PATCH /v1/boards/:identifier/me/companies/:slug/jobs/:id`):
  `salaryMin`, `salaryMax`, `salaryCurrency`, and `salaryTimeframe` now
  accept an explicit `null` meaning "clear the stored value" — the same
  tri-state `applicationUrl` and `expiresAt` already document (value sets,
  `null` clears, omitted leaves unchanged). Clearing also drops the derived
  USD figures, so salary filters stop matching a job whose salary was
  withdrawn.
- **Structured remote fields on `PublicJobCard`**: `remoteWorldwide`
  (`boolean | null`) and `remoteWorkPermitCountryCodes` (`string[]`) beside
  the pre-worded `remoteLocationLabel`, so templates can word remote
  regions from their own catalogs instead of matching the board-language
  `"Worldwide"` label string. Derived from the same permit selection the
  label reads — the boolean and the label always agree.
- **Docs**: `Plan.name` and `Plan.description` are documented as authoring
  defaults — the localized public string lives in the board template,
  composed from `featureSummary`, `billingInterval`, and `talent`.
- **Marketing consent**: consent is a property of the board
  user. New `board.me.marketingConsent` namespace — `retrieve()` (the
  consent, or `null` when no decision exists), `grant()`, `withdraw()` —
  plus the `MarketingConsent` type. The API records the decision, never
  the prose: disclosure wording is authored by the board's own frontend.
- **Outbound webhooks**: webhook subscription endpoints and event types
  join the OpenAPI contract and generated types.

## 4.0.0 — 2026-08-03

- **Lossy seams:** Resolution is fine;
  discarding the input is not. After every call the application must
  still be able to produce a different legitimate rendering.
  - `resolveCustomFieldDisplay` multi-select returns
    `{ kind: 'multi_select', values: string[] }` instead of a
    pre-joined `kind: 'text'` sentence. `Intl.ListFormat` (or chips /
    short style / disjunction) moves to the app — same reason numbers
    stay raw. Leading `language` stays for signature stability; the SDK no longer reads it for multi-select.
  - `buildSalaryFaq` average entries carry `avgMin`, `avgMax`, and
    `currency` alongside the compact `range` convenience. FAQ prose can
    reformat with `notation: 'standard'` without re-threading the detail
    object. `label` is still echoed so FAQ mapping is a pure map over
    entries (the SDK never reads it for formatting).
  - `formatSalaryStat` / `formatSalaryStatRange` accept optional
    `notation` with the same magnitude default as `formatSalaryRange`
    (`|value| ≥ 1000` → compact; smaller → standard). `$90K` vs
    `$90,000` is register, not locale.
  - : remove `ListFormat` from "what the SDK keeps"; add the
    mechanical recoverability test and worked table; document Google
    controlled vocabularies (`EDUCATION_TO_CREDENTIAL`,
    `EMPLOYMENT_TYPE_TO_GOOGLE`) as wire values, not copy; correct that
    timeframe units ship as the wire enum, not unit words from `Intl`.

- **Pre-publish blockers (salary format + SEO paths):** Closes the final
  review that blocked publish.
  - `formatSalaryStat` / `formatSalaryStatRange` null-guard currency
    (`currency?.trim()`) so a runtime `null` returns `null` instead of
    `TypeError` — matches `formatSalaryRange` and the skill/changelog
    contract (`string | null`).
  - Non-finite amounts (`NaN`, `±Infinity`) return `null` across
    `formatSalaryStat`, `formatSalaryStatRange`, and `formatSalaryRange`
    (they are `number` at the type level and slip past `== null`).
  - Identical range ends (`min === max`) format as a fixed salary
    (single amount), not ICU's `approximatelySign` form (`~$140K`). A
    posted pin is not a degenerate range.
  - `formatSalaryRange` defaults `notation` by **magnitude**: compact
    only where ICU shortens (`|value| ≥ 1000`); smaller values stay
    `standard` so hourly/day rates keep CLDR minor units (`$22.50`,
    `KWD 22.567`). Explicit `notation` still wins.
  - `listingJsonLd` builds job URLs via `jobDetailPath` / `boardUrl`
    (drops company-less jobs rather than linking `/jobs/{slug}`); omits
    `BreadcrumbList` when the trail has fewer than 2 crumbs. 
    `buildJobBreadcrumbs` uses `paths/` helpers instead of hand-built
    strings.
  - `companySalaryJsonLd` / `locationSalaryJsonLd` accept omitted
    `options` and return `null` (siblings already did; these threw).

- **i18n audit (format / paths / skills):** Closes the specialist audit
  against ICU/CLDR/W3C practice. Architecture (discriminant seams, no
  composition, `Intl`-over-catalogs) stands; defects were concentrated in
  timezone pinning, CLDR width choice, and structure-vs-support locale
  validation.
  - `formatMonthYear` pins `timeZone: 'UTC'` (and date-only inputs as UTC
    midnight) so full ISO timestamps agree with `formatDate` under every
    host zone — no more `"Mai 2023"` / `"Dec 2022"` for June / Jan UTC.
  - `formatPublishedRelativeDate` uses RTF `style: 'short'` (not
    `narrow`). English reads `"5 days ago"`; French / Russian / Romanian
    no longer degrade to signed numbers (`-5 j`).
  - `normalizeLocale` requires `Intl.NumberFormat.supportedLocalesOf` —
    well-formed but unsupported tags (`xx`, `qqq`, `und`, …) return
    `null` instead of silently using the host default. Contract in
    `locale.ts`, `salary-range.ts`, and `skills/cavuno-board-format` is
    now enforced.
  - Currency fraction digits: compact notation keeps a one-digit cap
    (documented); `notation: 'standard'` (optional override on
    `formatSalaryRange`) lets each currency's CLDR minor units win.
    Default notation is magnitude-selected (see pre-publish blockers
    above), not unconditional compact.
  - `resolveCustomFieldDisplay` emits `kind: 'number'` with the raw
    value (not pre-stringified `kind: 'text'`), so the app formats with
    `Intl.NumberFormat`.
  - Path helpers percent-encode dynamic segments (non-ASCII board-language
    slugs become URIs for sitemap `<loc>`, canonical, email). `:` is kept
    for route-contract templates; already-encoded input is not
    double-encoded.
  - Filter / suggest Set keys NFC-normalize; suggest `minChars` counts
    graphemes (`Intl.Segmenter`), so a single CJK character qualifies.
  - `skills/cavuno-board-i18n` carries the five  obligations
    (plural selection, gender, bidi isolation with FSI/PDI, grapheme
    truncation, locale-aware case) and extends the completion gate.
    Salary-range / format skills document bidi isolation at the join
    site rather than returning `{ value, dir }`.

- **Rule (word order):** The SDK never decides what goes next to what.
  "No hardcoded strings" is the easy half. Word order is the half that
  survives a grep, because every operand is data and only the
  *arrangement* is English. A template with two data holes and a space
  (or `|`, or `/`) between them is an English sentence with the words
  removed. The SDK formats with `Intl`, returns structure, and leaves
  composition — counters, particles, separators, prefix vs postfix — to
  the application. Invalid locales prefer `null` over English-arranged
  fallbacks; underscore tags (`ja_JP`) normalize to BCP-47 (`ja-JP`) so
  one typo does not drop every formatter into English at once.

- **Breaking:** `listingHead` requires a caller-supplied `title` (same
  ownership as `description`). Removed `heading`, `boardName`, `count`,
  and `language` from `ListingHeadOptions` — the SDK no longer composes
  `` `${count} ${heading} | ${boardName}` `` (Japanese wants
  `1,225件の求人`, not `1,225 求人 | …`). Pass the finished title from
  the board's message catalog. Also removes the only unguarded
  `Intl.NumberFormat` construction in the SDK (a malformed board
  language no longer crashes the listing page).

- **Breaking:** `formatSalaryRange` returns
  `{ text, timeframe, bound } | null`. `text` is the `Intl`-formatted
  amount/range only; `timeframe` is the **wire enum** (`per_year`,
  `per_hour`, …) — never a unit word from `Intl` and never an owner
  override. Applications map the enum through their own catalog and
  compose amount↔timeframe order (`$90K / year` vs `年収900万〜1200万円`).
  Missing currency, invalid locale, or rejected currency format →
  `null` (no bare number, no English `M`/`k`/`$`).

- **Breaking:** Removed `SalaryTimeframeOverrides` from
  `@cavuno/board/format`. Owner-edited unit labels are application-side
  copy keyed off the wire `timeframe` enum the helper returns; the SDK
  no longer accepts an override map.

- **Breaking:** `GET/POST …/me/saved-jobs` embeds a slim `job_card` (the
  same shape as jobs list/search), not a full `public_job` with HTML
  `description`. Fetch the job detail by slug when the full body is
  needed. `remoteLocationLabel` is resolved server-side from
  `remoteRules`, so region-limited remote jobs keep their real region
  label instead of a client-side lossy guess.

- **Breaking:** Removed `fullJobToCard` from `@cavuno/board/format`. The
  saved-jobs endpoint now serves cards; convert with the same card VM as
  listings (`toJobCardVM(saved.job, …)`). That helper was the last
  user-facing hardcoded English in the SDK (`Remote`, `Worldwide`,
  `(hybrid)`).

- **Breaking:** `formatSalaryRange`'s board language is required — no
  silent `en` default. `formatPublishedRelativeDate` under one minute uses
  `Intl.RelativeTimeFormat` (`"now"` / `"jetzt"` / `"maintenant"`), not a
  hardcoded English string. `resolveCustomFieldDisplay` takes the board
  language as its leading parameter (signature stability). Multi-select
  originally joined via `Intl.ListFormat`; that was lossy and now returns
  `kind: 'multi_select'` with `values: string[]` (see Lossy seams above).

- **Breaking:** Renamed and currency-aware salary-stat formatters:
  `formatUsd` / `formatRange` → `formatSalaryStat(locale, value, currency)` /
  `formatSalaryStatRange(locale, min, max, currency)`. The `/format`
  aliases `formatSalaryStatUsd` / `formatSalaryStatRange` are replaced by
  the same names (no USD-only alias). `buildSalaryFaq` takes `currency`
  as a fourth argument so FAQ ranges match the board's money. Both formatters
  return `string | null` (`null` when currency is empty or `Intl` rejects
  the locale/currency) instead of inventing English `M`/`k` or a bare `$`.

- **Breaking:** `formatSalaryRange` first moved from `string | null` to
  `{ text; bound } | null` so open floors/ceilings are named by the app;
  the timeframe is now a third field (see top of this heading) rather than
  a suffix glued onto `text`.

- **Breaking:** Unit, currency, and date *words* derive from `Intl`;
  `skills/` snippets show shape (catalog placeholders), not pasteable
  English copy or join templates. The SDK formats with `Intl` and returns
  structure; it does not supply open-range chrome, nav/button copy, filter
  labels, SEO sentence templates, or amount↔unit arrangement. Dropped the
  private chrome-copy package dependency entirely. Closed ranges use
  `Intl.NumberFormat.prototype.formatRange` (locale owns separator,
  repeated currency/magnitude, and bidi marks). Open-range chrome and
  amount↔timeframe order are application-owned via `bound` + `timeframe`.
  `buildJobBreadcrumbs` no longer takes `language` or `labels` parameters —
  it returns structural `kind`s for chrome crumbs (`home` / `jobs`) instead
  of display names; applications supply the words when mapping to
  `BreadcrumbList`. `seniorityLabels` / `sortLabels` / `formatSeniority`
  are removed. Type exports removed with the chrome surface:
  `AlertsCopy`, `ApplyCopy`, `BlogCopy`, `BoardLabelOverrides`,
  `BreadcrumbsCopy`, `CopyLinkCopy`, `EntityCopy`, `FooterCopy`,
  `JobCardCopy`, `JobDetailCopy`, `JobSearchCopy`, `NavCopy`,
  `PaginationCopy`, `SalaryCopy`, `SalaryFrames`, `SalaryLexicon`,
  `SeniorityKey`, `UiCopy`.

- **Breaking:** `listingHead` requires a caller-supplied `description` (and
  now `title` — see top of this heading). It no longer composes
  `Browse … on …` (English on every locale) or case-folds the heading with
  locale-blind `.toLowerCase()`.

- **Breaking:** `buildSalaryFaq` returns structured
  `SalaryFaqEntry` values (`kind: 'average' | 'methodology'` plus label,
  `formatRange` range, and `jobCount`) instead of English FAQ prose.
  Map entries to `{ q, a }` in the application (with proper plural rules),
  then pass them to `faqJsonLd`.

- **Breaking:** Salary JSON-LD builders
  (`titleSalaryJsonLd`, `skillSalaryJsonLd`, `locationSalaryJsonLd`,
  `crossAxisSalaryJsonLd`, `companySalaryJsonLd`,
  `companyCategorySalaryJsonLd`) use data-only `name` fields (entity
  names). Removed English framing
  (`… salary (all levels)`, `Average Salary in …`, `Jobs at …`,
  `… salary in …`, trailing ` salary`).

- **Breaking:** Dropped the dead `locale` parameter from
  `titleSalaryJsonLd`, `crossAxisSalaryJsonLd`, `companySalaryJsonLd`,
  and `companyCategorySalaryJsonLd` — it was discarded (`void locale`)
  and did not change output. Per-seniority distribution names are no
  longer title-cased wire enums (`entry_level` → `Entry level`) and are
  no longer joined as `` `${seniority} ${entity}` `` (English word order).
  Pass optional `seniorityName({ seniority, entity })` that returns the
  finished string in board-language order, or omit it so those
  distributions ship without a `name` (valid structured data;
  wrong-language / wrong-order names are not).

- **Breaking:** `formatSalaryRange` never invents USD when
  `salaryCurrency` is null/empty — returns `null`, matching
  `createJobPostingJsonLd` which omits `baseSalary` without a currency.
  Invalid locales and rejected currency formats also return `null` rather
  than English `M`/`k`/`$` or a bare number.

- **Breaking:** `formatMonthYear` returns `string | null` — `null` on
  missing/unparseable input (never the English literal `"Invalid Date"`),
  and accepts full ISO timestamps in addition to date-only forms.

- **Breaking:** `locationSalaryJsonLd` and `companySalaryJsonLd` no
  longer emit an `Occupation` / `OccupationAggregationByEmployer`
  envelope with the place or employer as `name` (neither is an
  occupation). They emit an `ItemList` of the occupations present on
  that page (`topCategories` / `byCategory`), each linking to its own
  occupation page via required `occupationUrl`. Return `null` when
  there are no per-occupation rows (or when the location is not
  city/locality). The other four builders keep `Occupation`.

- **Breaking:** `board.taxonomy.suggestions.list` and
  `GET /v1/boards/{identifier}/suggestions` are removed. Use
  `board.search.suggest({ types: ['category', 'skill'], … })` instead. The
  `taxonomy` namespace itself stays (`categories`, `skills`, `places`,
  `remotePermits`, resolve methods).

- `board.search.suggest` accepts
  `types?: ('company' | 'category' | 'skill' | 'market' | 'post' | 'tag')[]`.
  Omit for every kind. `limit` applies **after** type filtering, so
  `{ types: ['skill'], limit: 10 }` returns up to ten skills.

- `SuggestionItem` gains a `market` variant (`type: 'market'`, `slug`, `name`,
  `companyCount`) for company-scope typeahead alongside companies.

- `SuggestionItem` gains `post` (`type: 'post'`, `id`, `slug`, `title`) and
  `tag` (`type: 'tag'`, `id`, `slug`, `name`) for blog typeahead. Blog posts
  and tags are public, so no extra access control.

- `@cavuno/board/paths` adds `suggestionPath(suggestion, { scope, location? })`
  plus `jobsLocationCategoryPath` / `jobsLocationSkillPath`. A jobs-scope
  company suggestion returns `null` — apply a `companySlug` filter; do not
  invent `/jobs/companies/<slug>`. Blog scope routes posts via
  `blogPostPath` and tags via `blogTagPath`.

- Added `sdk/reference/search.mdoc` and a docs-contract gate that every
  `BoardSdk` namespace has a matching reference page.

- The sitemap no longer advertises `/talent` on boards whose talent directory
  is `employers_only`. That page is gated behind an approved employer session,
  so listing it pointed crawlers at the gate rather than the directory. Only a
  `public` directory is listed.

- **Breaking:** `board.context().customFields` is now keyed by model instead of
  a flat job-only array. Today only `job` is present; `company` / `talent` keys
  land when those models ship (absent keys are not empty arrays).

  Before:

  ```json
  "customFields": [
    { "key": "security_clearance", "label": "Security clearance", "type": "single_select", "required": false }
  ]
  ```

  After:

  ```json
  "customFields": {
    "job": [
      { "key": "security_clearance", "label": "Security clearance", "type": "single_select", "required": false }
    ]
  }
  ```

  Resolve job values with `resolveCustomFieldDisplay(context.customFields.job, job.customFieldValues)`
  — the helper still takes a definitions array and did not change.

- **Breaking:** `features.talentDirectory` is now the tri-state access mode
  (`off` | `public` | `employers_only`). The top-level
  `talentDirectoryVisibility` field is removed — it duplicated the same gate.

  Before:

  ```json
  "features": { "talentDirectory": true },
  "talentDirectoryVisibility": "employers_only"
  ```

  After:

  ```json
  "features": { "talentDirectory": "employers_only" }
  ```

  Link `/talent` whenever `features.talentDirectory !== 'off'`. Do not treat
  the field as a boolean — the string `'off'` is truthy in JavaScript.

- **Breaking:** `board.seo()` no longer returns presentation. Removed
  `icons` (ico/svg/appleTouch/icon192/icon512/iconMaskable512) and
  `manifest.themeColor`. Kept `canonicalBase`, `adsTxt`, `indexNowKey`,
  `googleSiteVerification`, and `manifest.name`. Applications own brand
  assets and theme tokens.

  Before:

  ```json
  {
    "canonicalBase": "https://jobs.example.com",
    "adsTxt": null,
    "indexNowKey": null,
    "googleSiteVerification": null,
    "icons": { "ico": "…", "svg": null, "appleTouch": null, "icon192": null, "icon512": null, "iconMaskable512": null },
    "manifest": { "name": "Acme Jobs", "themeColor": "#1d4ed8" }
  }
  ```

  After:

  ```json
  {
    "canonicalBase": "https://jobs.example.com",
    "adsTxt": null,
    "indexNowKey": null,
    "googleSiteVerification": null,
    "manifest": { "name": "Acme Jobs" }
  }
  ```

- **Breaking:** `board.context().footer` is gone. Operator-authored contact
  and social identity move to a top-level `contact` group; editor-authored
  presentation (`description`, `navigationOrder`, `customLinks`) is removed
  — applications own footer layout.

  Before:

  ```json
  "footer": {
    "description": "Roles from {{board_name}}.",
    "contactEmail": "hello@acme.com",
    "websiteUrl": "https://acme.com/",
    "xUrl": "https://x.com/acmejobs",
    "facebookUrl": null,
    "linkedinUrl": "https://linkedin.com/company/acme",
    "navigationOrder": ["home", "blog"],
    "customLinks": [{ "id": "abc", "label": "Hub", "url": "/hub" }]
  }
  ```

  After:

  ```json
  "contact": {
    "email": "hello@acme.com",
    "websiteUrl": "https://acme.com/",
    "xUrl": "https://x.com/acmejobs",
    "facebookUrl": null,
    "linkedinUrl": "https://linkedin.com/company/acme"
  }
  ```

  Brand/social URL sanitization is unchanged (absolute http(s) only).
  `companyLegalName` / `companyAddress` were never on this public context
  payload (they ride the legal/impressum surface); no `company` group was
  invented here.

- **Breaking:** Chrome copy leaves the public `@cavuno/board` surface. Removed from `@cavuno/board/format`: `uiCopy`,
  `PUBLIC_LABEL_GROUPS`, `fieldLabel`, `getSalaryLexicon`, `locationLabel`,
  `cardLocationLabel`, `companyIntro`, and the `UiCopy` type re-export.
  Removed from `@cavuno/board/seo`: `formatSeniority`. Removed from
  `@cavuno/board/filters`: `seniorityLabels`, `sortLabels`.

  Hosted boards import chrome words from a private package. Third-party applications own their copy in code (or their
  message catalogs). The published SDK no longer imports or bundles that
  package.

  What stays on `@cavuno/board/format`: `formatSalaryRange` (`Intl`-backed
  amounts, wire `timeframe` enum, and a `bound` discriminant for open ranges),
  date helpers, `resolveCustomFieldDisplay`, `normalizeWebsiteUrl`,
  `buildJobBreadcrumbs` (kinds + data names; no `language`/`labels` args),
  `COUNTRY_CODES` / `countryOptions`, and the salary-stat formatters. Filter
  vocabularies (wire enums + parsers only) stay on `@cavuno/board/filters`.

- **Breaking:** `board.legal.retrieve`, the legal types (`PublicLegalPage`,
  `LegalPageType`, `LegalEntity`), and `GET /v1/boards/{identifier}/legal/{type}`
  (`getBoardLegal`) are removed. Legal prose is editor-authored
  application content, not a Board API concern.

- **Breaking:** `board.context().labels` is removed. Operator label overrides
  no longer ride the public Board API — applications own chrome words.
  Hosted storage for operator overrides is unchanged (hosted chrome still
  reads the bag).

  Before:

  ```json
  "labels": {
    "jobCardLabels": { "featuredLabel": "Top Job" },
    "navLabels": { "home": "Jobs" }
  }
  ```

  After: field absent.

## 3.2.0 — 2026-08-03

- Added `formatSalaryStatUsd`, `formatSalaryStatRange`, `normalizeWebsiteUrl`,
  and `buildJobBreadcrumbs` to `@cavuno/board/format`. These presentation
  helpers previously required importing `@cavuno/board/seo`, which pulled the
  structured-data builders into client bundles; frontends can now keep the SEO
  entry server-only. The `@cavuno/board/seo` exports are unchanged.
- Split the ESM builds of the isomorphic entries into shared chunks, so a
  selective import no longer carries unrelated builders. CommonJS output is
  unchanged.
- `listingHead` accepts an optional `language` and groups the result count for
  that locale in the title and meta description (`1,225 Jobs` / `1.225 Jobs`),
  matching how listing bodies render the same number. Callers that omit
  `language` keep byte-identical output.

## 3.1.0 — 2026-08-03

- Added direct skills.sh installation guidance and repository grouping for all
  22 Cavuno Board SDK skills.
- Linked every independently installable skill to the Cavuno SDK documentation.

## 3.0.0 — 2026-08-03

- Removed runtime theme data from `board.context()` and removed the
  `PublicBoardTheme` type and `@cavuno/board/theme` export. Applications now
  own their presentation tokens and styling independently of Board API data.
- Retired the Cavuno theme skill and the bundled TanStack Start flavor. The
  framework-neutral SDK skills were rewritten around concrete integration
  tasks, with clearer names for API client setup, server sessions, search
  suggestions, and public job posting.

## 2.1.0 — 2026-08-01

- Removed private starter-repository links from the public SDK documentation.
- Repaired the audited public-repository export metadata and standalone
  package lockfile used by trusted publishing.

## 2.0.5 — 2026-07-30

- Added the optional `correction` object to board job catalog responses. It is
  present only when a free-text search that matched nothing was silently
  retried with one misspelled word corrected; `data` and `count` then belong to
  the corrected query. Absent on every other response, so existing consumers
  are unaffected.

## 2.0.4 — 2026-07-24

- Aligned npm, GitHub, README, and website metadata around building custom job
  boards and careers pages with Cavuno’s TypeScript SDK.
- Made the private Cavuno source the canonical input to audited public
  repository synchronization and trusted npm publishing.

## 2.0.3 — 2026-07-24

- Added verifiable npm provenance generated from the public Cavuno SDK source
  repository.
- Moved publishing to short-lived GitHub Actions credentials and made
  dependency installation reproducible with a committed lockfile.

## 2.0.2 — 2026-07-24

- Changed the public contact address to `hi@cavuno.com`.
- Simplified repository documentation for external contributors.

## 2.0.1 — 2026-07-24

- Pointed npm and support links to the standalone Cavuno SDK repository.
- Added the public license, trademark notice, security policy, contributing
  guide, and this consumer-facing changelog to the npm package.
- Improved package discovery metadata and linked directly to the
  [Cavuno SDK documentation](https://cavuno.com/docs/sdk).

## 2.0.0 — 2026-07-23

- Limited generated types to the public Board API and its referenced schemas.
- Removed service-specific diagnostic probes and write-based doctor checks.
- Preserved the public client, formatting, filters, SEO, sitemap, routing,
  authentication, candidate, employer, checkout, and job-board integration
  surfaces.
- Added standalone package and repository validation.
