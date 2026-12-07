---
name: cavuno-board-companies
description: Company catalog reads with @cavuno/board. Use for company indexes, market archives, profiles, company job rails, similar companies, company salary pages, or employer job drafts.
---

# Companies

Use `PublicCompany` for list and search rows. Use `PublicCompanyDetail` from
`companies.retrieve` for a profile; it alone adds `markets`.

Board-wide jobs use `jobs.*`, board-wide salary hubs use `salaries.*`, and
employer self-service uses authenticated `board.me.companies.*`. The host app
owns admin writes, sitemaps, and OG-image routes.

An approved admin can delete a company they manage and can list, retitle, or
remove members. Any approved member can leave with `board.me.companies.leave`.
Demoting, removing, or leaving as the last admin is `last_admin`. Admins
invite by email; approved members can list pending invites; accept is
session-gated on `board.me.acceptInvite`. Before sign-in, the public
`board.invites.preview({ token })` returns the invite's `status`, `email`,
`account`, and `company` for a "Join <company>" page; `email` and `account`
are set only while the invite is `pending`.

An approved member can buy a public, priced membership plan for the company
with `board.me.companies.startMembershipCheckout(slug, body)`. It returns the
same embedded-checkout mount kit as talent access; poll
`retrieveMembershipCheckout(slug, sessionId)` after the return redirect. A
`complete` session with `paymentStatus: 'processing'` was paid by bank debit
or transfer that has not cleared; the membership starts only once it does, so
show a payment-processing state rather than waiting for it, and read the
checkout again on the next visit to see whether it cleared or failed. With
`paymentStatus: 'failed'` the bank payment did not go through: no membership
was started, and the buyer can start a new checkout. A
company that already holds a membership is `membership_seat_taken`.

```ts snippet
await board.me.companies.delete('acme');
const { data: members } = await board.me.companies.listMembers('acme');
await board.me.companies.updateMemberRole('acme', members[0].id, {
  role: 'admin',
});
await board.me.companies.removeMember('acme', members[0].id);
await board.me.companies.leave('acme');

const { data: invites } = await board.me.companies.listInvites('acme');
await board.me.companies.createInvite('acme', { email: 'ada@acme.test' });
await board.me.companies.revokeInvite('acme', invites[0].id);
const preview = await board.invites.preview({ token });
const { companySlug } = await board.me.acceptInvite({ token });
```

An approved member drafts jobs with `board.me.companies.jobs.create`. The body
must carry `remoteOption` (`on_site`, `hybrid`, or `remote`): `on_site` and
`hybrid` also need `officeLocations`, and `remote` needs `remotePermits`. A
salary is optional, but a `salaryMin` or `salaryMax` needs both
`salaryCurrency` and `salaryTimeframe`. `update` cannot clear `remoteOption`,
and an update that sends salary fields is checked against the stored salary.
Each violation is a 400 `validation_bad_request` naming the field.

```ts snippet
const draft = await board.me.companies.jobs.create('acme', {
  title: 'Staff Engineer',
  description: 'Build the platform.',
  remoteOption: 'remote',
  remotePermits: [{ type: 'worldwide', value: 'worldwide' }],
  salaryMin: 150000,
  salaryMax: 190000,
  salaryCurrency: 'USD',
  salaryTimeframe: 'per_year',
});
await board.me.companies.jobs.update('acme', draft.id, { salaryMax: 200000 });
```

`board.me.companies.jobs.retrieve(slug, id)` and every job from
`board.me.companies.jobs.list(slug)` carry `paymentProcessing: true` while the
employer's bank debit or transfer for the job has not cleared. The job stays a
`draft` until it does and `checkout` for it is refused meanwhile, so show a
payment-processing state rather than an unpaid draft: in the job list, label it
"Payment processing" instead of "Draft".

## Recruitment agencies and client authorizations

When `board.context().features.recruitmentAgenciesEnabled` is `true`, an
employer user can register a recruitment agency via
`board.me.companies.create({ name, website, accountType: 'recruitment_agency' })`.
Check `membership.company.accountType === 'recruitment_agency'` before
entering the posting workspace. The agency's membership follows the board's
employer approval setting like any other company membership.

Agencies manage client authorizations via `board.me.companies.clients.*`:

```ts snippet
const { data: clients } = await board.me.companies.clients.list('acme-agency', {
  status: 'approved',
});
const { data: candidates } = await board.me.companies.clients.search(
  'acme-agency',
  { q: 'foundation' });
const { publicUrl } = await board.me.companies.clients.uploadLogo(
  'acme-agency',
  file);
// One client per request, with a note for the board or a contact at the client.
await board.me.companies.clients.request('acme-agency', {
  clientCompanyIds: [candidates[0].id],
  note: 'We run their engineering hiring.',
});
```

Agencies allowed to post for any client may request several clients at once,
including new ones: `newClients: [{ name, website, logoUrl: publicUrl }]`.

When creating or editing a job from an agency workspace, pass `hiringCompanyId`
(or `newHiringCompany` when `agencyClientPolicy === 'any_client'`) and optionally
`isConfidential` / `confidentialDisplayMode` (`'anonymous' | 'via_agency'`).
Filter agency jobs by client via `board.me.companies.jobs.list(slug, { clientCompanyId })`.
Billing options, credits, slots, and checkout remain scoped to the agency `:slug`.

## Render the company profile form

`board.context().forms.company` is the company profile form as one ordered list, set by the operator. Use it for `board.me.companies.create` and `update`: render in order, skip entries with `visible: false`, and validate `required` in the form before saving.

```ts snippet
const { forms } = await board.context();

for (const field of forms.company) {
  if (!field.visible) continue;
  if (field.kind === 'builtin') {
    renderCompanyBuiltin(field.key, { required: field.required });
  } else if (field.definition.editableByOwner) {
    renderCompanyField(field, { required: field.required });
  }
}
```

Built-in keys `name`, `website`, `summary`, `xUrl`, `linkedinUrl`, `facebookUrl`, and `description` are the same-named body fields of `create` / `update`; `logo` is `board.me.companies.uploadLogo`. `name` is locked (always shown and required). Skip a built-in key you do not recognise. `custom` entries write through `updateCustomFields` and `collection` entries through `updateObjectReferences`; both carry their public `definition` inline, and only `editableByOwner` definitions are inputs. See `cavuno-board-account` for those write rules.

## List and search

`companies.list` returns `CompanyListEnvelope`: `ListEnvelope<PublicCompany>`
plus optional market `relatedSearches`. Its query accepts `limit` (1–100),
`cursor`, `offset`, and `marketSlug`. `offset` takes precedence over `cursor`;
use it with `count` for numbered or parallel paging. An unknown `marketSlug`
returns 404.

```ts snippet
const page = await board.companies.list({
  limit: 20,
  marketSlug: 'cybersecurity',
});
for (const company of page.data) {
  company.name;
  company.publishedJobCount;
  company.links.public; // null when the company has no slug
}
```

`companies.search` posts a `CompaniesSearchBody`: `query` matched against the
company name (up to 200 characters), optional `marketSlug`, `cursor`, and
`limit` (1–100). It returns `SearchEnvelope<PublicCompany>`.

```ts snippet
const results = await board.companies.search({ query: 'acme', limit: 20 });
```

## Resolve markets

`companies.markets` is callable and carries `.resolve`. The call returns
`CompanyMarket` rows (`slug`, `name`, `companyCount`, `indexable`) ranked by
company count; it accepts `limit` (1–200, default 100) and optional `search`.
Link a market page only from rows where `indexable` is `true`.

Resolve an inbound slug before loading an archive. `TaxonomyResolution`
returns `sourceSlug`, `canonicalSlug`, `displayName`, and `redirectTo`. Issue a
308 to `redirectTo` when present, then use the resolved slug as `marketSlug`.
A market resolution also carries `indexable`: render the plain market page
with `noindex, follow` when it is `false`.

```ts snippet
const { data: markets } = await board.companies.markets({ search: 'robotics' });
const market = await board.companies.markets.resolve('cybersecurity');
if (market.redirectTo) {
  // Return a 308 to the same archive at market.redirectTo.
}
```

## Render a profile

`PublicCompany` carries `id`, `name`, `slug`, `website`, `logoUrl`,
`description`, `jobCount`, `publishedJobCount`, and `links.public`.
`PublicCompanyDetail` adds `markets: CompanyMarketRef[]`, whose rows contain
`name`, source `slug`, and `indexable` for the market page the chip links.

```ts snippet
const company = await board.companies.retrieve('acme');
company.markets;

const jobs = await board.companies.listJobs('acme', { limit: 10 });
const rail = await board.companies.similar('acme', { limit: 6 });
```

`listJobs` returns the same `JobCardListEnvelope` as `jobs.list` and accepts
only cursor plus limit. `similar` accepts `limit` 1–20 (default 6), excludes
the current company, and ranks by open roles. Fetch `retrieve` before reading
`markets`; list and search rows have no `markets` field.

## Render company salaries

`companies.salaries` is callable and carries `.summary` and `.category`.

For a profile / overview teaser, prefer `.summary` — it returns
`CompanySalarySummary` (overall numbers, top categories, `sampleCount`,
`currency`) without seniority, competitors, locations, or logos. Format
currency ranges and multi-locale UI strings in the app.

The full overview returns `CompanySalary`: nullable `overallSalary`,
`bySeniority` rows with board comparison `diffPercent`, `competitors`,
`topLocations`, `byCategory`, board-wide baselines, and `currency`.

```ts snippet
const teaser = await board.companies.salaries.summary('acme');
teaser.overallSalary;
teaser.topCategories;
teaser.sampleCount;

const overview = await board.companies.salaries('acme');
overview.bySeniority[0]?.diffPercent;

const category = await board.companies.salaries.category(
  'acme',
  'software-engineer',
  { locale: 'de' });
category.categorySourceSlug;
category.categoryCanonicalSlug;
```

Pass `{ locale }` for board-language category names on `.category`. Company
identity remains untranslated. The API returns both the immutable English
`categorySourceSlug` and the board-language `categoryCanonicalSlug`; the host
route issues a 308 when the inbound category slug differs from the canonical
one. Gate a Salaries tab with `company.salarySampleCount > 0` from
`companies.retrieve` rather than fetching salary documents just for presence.

## Completion gate

Finish only after every applicable check passes:

- The company form follows `forms.company`: order matches, hidden fields are absent, and required fields block save while empty.
- A known company is a `public_company`; only its retrieve response has a
  `markets` array.
- A listed market slug works as `marketSlug`, while an invented one produces a
  handled 404.
- Cursor pagination reaches `nextCursor: null` without repeating a page.
- A non-canonical market or salary-category route returns a 308 to the slug
  supplied by the API.
- Salary figures and comparisons come directly from `CompanySalary` fields.

## Cavuno SDK reference

For setup and API details beyond this workflow, use the [Cavuno Board SDK documentation](https://cavuno.com/docs/sdk).
