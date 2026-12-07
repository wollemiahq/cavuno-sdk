---
name: cavuno-board-job-alerts
description: Job-alert two-lane model with @cavuno/board. Use for anonymous double opt-in, token-managed preferences, or signed-in alert CRUD.
---

# Job-alert two-lane model

Choose exactly one lane:

- Anonymous visitors use `board.jobAlerts.*`: double opt-in, then an HMAC manage token from email.
- Signed-in users use `board.me.alerts.*`: bearer-authenticated CRUD, active immediately, with up to 10 alerts per user.

Both lanes are available only when `board.context()` reports `features.jobAlerts`.

## Anonymous lane: subscribe and confirm

`subscribe` requires consent and deliberately returns the same submitted response for new and existing addresses. `confirm` always resolves; its status owns the landing-page branch.

Send the person's time zone as `timeZone`: read `Intl.DateTimeFormat().resolvedOptions().timeZone` in their browser (such as `Europe/Berlin`) and pass it with the form. On your server it returns the server's zone, so never fill it in there. The board keeps the first value it gets for a person and ignores an invalid one.

Send the language of the page as `locale`, such as `de` (the board language or one of its Interface locales). The board keeps the first value it gets for a person and ignores a language it does not offer.

```ts snippet
const submitted = await board.jobAlerts.subscribe({
  email: 'ada@example.com',
  consent: true,
  frequency: 'weekly',
  filters: {
    jobFunctions: ['engineering'],
    remoteOptions: ['remote'],
    placeSlugs: ['berlin'],
  },
  timeZone: browserTimeZone, // read in the browser, sent with the form
  locale: pageLocale, // the language of the page, such as 'de'
});

const result = await board.jobAlerts.confirm({ token });
switch (result.status) {
  case 'confirmed':
  case 'already_confirmed':
  case 'waitlisted':
  case 'not_found':
    break;
  case 'unsubscribed':
    // Offer the subscribe form again (it emails a fresh confirmation link)
    // or the manage page's resume option.
    break;
  case 'expired':
    await board.jobAlerts.resendConfirmation({ email });
    break;
}
```

Render this on the confirmation page, `BOARD_PATHS.subscribeConfirm` (`/subscribe/confirm`), shared with newsletter sign-ups (the `cavuno-board-newsletter` skill shows the `/go` setup), and word it by `result.subscription`. A link opened a second time answers `already_confirmed` while the person is still subscribed.

`waitlisted` means the alert is confirmed but the board can't send to more people yet; it starts once a spot opens. `unsubscribed` means the link was sent before the alerts were turned off, so it doesn't turn them back on. Subscribing again with the form sends that address a fresh confirmation email, at most once every 12 hours and never when the board's team unsubscribed the address (the form and `resendConfirmation` never email a suppressed address); clicking it resumes the alerts. The manage link in an alert email (`board.jobAlerts.resubscribe`) and signing in to create an alert resume them too.

Only `jobFunctions`, `placeSlugs`, and `remoteOptions` filter digest delivery. Seniority and salary fields are stored but do not scope delivery. The supported cadence is `weekly`.

`jobFunctions` are category and skill slugs (the `slug` of a category or skill, such as `engineering` or `media-and-communication`). A digest matches a job when any entry equals one of the job's category or skill slugs. Prefer sending slugs. If you send display names or free-text keywords instead, the server slugifies each one when the alert is saved and matches it against the board's category and skill slugs, their aliases, and their board-language slugs. A display name that does not slugify to one of those (for example, a renamed category) is stored slugified and will not match, so send slugs whenever you have them. Alerts read back from the API therefore always carry slugs, so compare and display them as slugs.

## Mistyped email addresses

Under the email field, offer a one-tap fix for a mistyped domain: `suggestEmailAddress` from `@cavuno/board/email` compares the domain with common mailbox providers and returns the corrected address, or `null`. It never changes the part before the @, and it runs in the browser, so call it on blur. The API also refuses an address whose domain has no mail server (no MX, A or AAAA record) with 422 `email_domain_undeliverable`, before anything is created or emailed; `details.suggestion` carries the same correction when there is one.

```ts snippet
import { BoardApiError } from '@cavuno/board';
import { suggestEmailAddress } from '@cavuno/board/email';

// On blur: 'jane@gmial.com' gives 'jane@gmail.com'; a likely-fine address gives null.
const hint = suggestEmailAddress(email);

try {
  await board.jobAlerts.subscribe({ email, consent: true, frequency: 'weekly' });
} catch (error) {
  if (
    error instanceof BoardApiError &&
    error.code === 'email_domain_undeliverable'
  ) {
    const { suggestion } = (error.details ?? {}) as { suggestion?: string };
    // Show "Did you mean {suggestion}?", or ask them to check the address.
  } else {
    throw error;
  }
}
```

## Marketing checkbox, only when asked

Leave it off: a job alert form doesn't carry a marketing checkbox unless the board's operator asks for one. When they do, add an **unticked** checkbox under the email field asking for the board's own email (news and offers), worded with the board's name, such as "Send me news and offers from Acme Jobs.". Only when the person ticks it, send `marketingConsent` with that exact wording; leave it out otherwise. Wording without the board's name is refused with `validation_bad_request` (400).

```ts snippet
await board.jobAlerts.subscribe({
  email: 'ada@example.com',
  consent: true,
  filters: { jobFunctions: ['engineering'] },
  marketingConsent: {
    granted: true,
    text: 'Send me news and offers from Acme Jobs.',
  },
});
```

Nothing is granted until the person clicks a confirmation email. An address that still has to confirm the alert gets one email that confirms the alert and the marketing email together; an address that already gets alerts gets a separate confirmation for the marketing email. The response is the same either way. To sign the person up to particular topics, add `topics` to `marketingConsent` with keys from `board.marketingTopics.list()`: one checkbox can stand for several topics, or the form can show a checkbox per topic and send the keys of those ticked. Without `topics` they get the topics the board adds to new marketing sign-ups. A key that isn't one of the board's live topics is refused with 400 `subscribe_unknown_topic` (`details.key` names it) before anything is recorded. For a form that only offers news, use `board.subscribe` (the `cavuno-board-newsletter` skill).

## Alert kinds, keywords, and anchor jobs

Every alert read back from either lane carries a read-only `kind`:

- `similar_job`: jobs similar to the job the visitor subscribed from. Subscribe from a job page with `context: { source: 'job_detail', jobId }` (or `job_apply_dialog`). `anchorJob` is that job as `{ id, slug, title }`, kept after the job closes. It is `null` for other kinds, and for an older similar-job alert whose job has not been captured yet.
- `search`: a board search for the alert's keywords, in `filters.query`. An older search alert can report `kind: 'search'` with `filters.query` `null`: its keyword is the single `jobFunctions` entry. When `query` is `null`, show the job functions as the alert's search instead.
- `filters`: jobs matching the stored filters exactly.

Send the query a search page ran as `filters.query` (on `board.me.alerts`, the top-level `query`), at most 200 characters after trimming. Keep sending the location and other filters alongside it.

```ts snippet
await board.jobAlerts.subscribe({
  email: 'ada@example.com',
  consent: true,
  filters: { query: 'Python developer', placeSlugs: ['berlin'] },
  context: { source: 'jobs_list' },
});
```

A sent `query` is stored as given (trimmed), so `front-end` reads back as `front-end`. A job-page `context` without a `jobId` cannot anchor a similar-job alert; with a `query` it makes a `search` alert. A client that predates `query` and sends the search keyword as its single `jobFunctions` entry, with a search-page `context.source`, still works: the server keeps that keyword as the alert's `query`.

On an update, `null` clears `query`, and omitting it keeps the stored keywords as long as `jobFunctions` are unchanged. An update never changes `kind`, except that giving a `filters` alert a `query` makes it a `search` alert. A `similar_job` alert takes no `query`: sending one, on subscribe with a job-page `context` or on an update, fails with `validation_bad_request` (400). To follow keywords instead, remove the similar-job alert and create a search alert. In alert lists, show the kind and, for similar-job alerts, link the anchor job.

## Anonymous lane: manage-token transport

The read and write transports intentionally use different keys:

- `manage` is GET with query `{ subscription, token }`.
- Writes carry `{ subscriptionId, token }` in their body.

```ts snippet
const state = await board.jobAlerts.manage({
  subscription: subscriptionId,
  token,
});
state.email;
state.confirmed;
state.unsubscribed;
state.preferences;

await board.jobAlerts.unsubscribe({ subscriptionId, token });
await board.jobAlerts.resubscribe({ subscriptionId, token });
await board.jobAlerts.deletePreference({
  subscriptionId,
  preferenceId,
  token,
});
```

`unsubscribe` and `resubscribe` accept an optional `preferenceId`. Each managed preference also includes its own `manageToken`.

`resubscribe` returns `status`: `resubscribed` means the subscription is resumed; an alert still waiting for its confirmation link is emailed a fresh one when possible and starts when it's clicked. `confirmation_sent` means the address never confirmed, so a confirmation email went out instead; keep showing the alerts as off and tell the person to check their inbox. A 429 means rate limiting or, for an address that never confirmed, a confirmation email requested in the last two minutes; nothing new was sent. A 409 (`job_alert_email_suppressed`) means the address never confirmed and can't receive email, so nothing was sent; keep the alerts off and don't retry. A 502 (`job_alert_confirmation_send_failed`) means the email could not be sent.

`updatePreference` is a full replacement. Round-trip every retained value and always send `frequency`.

```ts snippet
const preference = state.preferences[0]!;
await board.jobAlerts.updatePreference({
  subscriptionId,
  preferenceId: preference.id,
  token,
  frequency: 'weekly',
  filters: preference.filters,
});
```

## Email preferences link

Job alert digests and alert confirmation emails have a footer link to the person's email preferences, at the `emailPreferences` route role (canonical `/email-preferences`). One page covers alerts, job matches, marketing and topics; build it with the `cavuno-board-email-preferences` skill. Old `alertsManage` links keep working.

## Anonymous lane: digest engagement

Digest job links open your job page with `ja_alert`, `ja_email`, `ja_pos` and `ja_mv`. Report the click from the job page's server code, once per full `GET` (not on prefetches or `HEAD`), and forward the visitor's user agent so crawlers and link scanners are left out. `recordClick` always resolves with `status: 'accepted'`; never block the page on it.

Digest manage and unsubscribe links carry `ja_alert` and `ja_email`. Opening either link must change nothing: mail scanners and link checkers open every link in a message. Show an Unsubscribe button and call `unsubscribe` only from its action, with the URL the page opened on. Spread the parsed params into it to attribute the unsubscribe to that email; a link without them returns `null`, which spreads to nothing.

```ts snippet
import {
  parseJobAlertClickParams,
  parseJobAlertUnsubscribeParams,
} from '@cavuno/board';

const click = parseJobAlertClickParams(request.url);
if (click) {
  await board.jobAlerts
    .recordClick({
      ...click,
      jobId: job.id,
      userAgent: request.headers.get('user-agent') ?? undefined,
    })
    .catch(() => undefined);
}

// The Unsubscribe button's action. Never call this on page load.
async function unsubscribeFromAlerts(pageUrl: string) {
  await board.jobAlerts.unsubscribe({
    subscriptionId,
    token,
    ...parseJobAlertUnsubscribeParams(pageUrl),
  });
}
```

## Signed-in lane

Authenticated alerts use `placeIds`, while anonymous alerts use `placeSlugs`. Create and update accept the same `AlertBody`; update is a full replacement.

```ts snippet
const { data: alerts } = await board.me.alerts.list();
alerts[0]?.isActive;
alerts[0]?.lastSentAt;
alerts[0]?.filters;
alerts[0]?.kind;
alerts[0]?.anchorJob;

const alert = await board.me.alerts.create({
  frequency: 'weekly',
  query: 'Platform engineer',
  remoteOptions: ['remote'],
});

const current = await board.me.alerts.retrieve(alert.id);
await board.me.alerts.update(alert.id, {
  frequency: 'weekly',
  query: current.filters.query,
  jobFunctions: current.filters.jobFunctions,
  seniorityLevels: current.filters.seniorityLevels,
  remoteOptions: current.filters.remoteOptions,
  placeIds: current.filters.placeIds,
  salaryMin: current.filters.salaryMin,
  salaryMax: current.filters.salaryMax,
  salaryCurrency: current.filters.salaryCurrency,
});

await board.me.alerts.remove(alert.id);
```

Removal is the signed-in lane's stop action; there is no pause state.

## Completion gate

- The feature flag hides both lanes when disabled.
- Anonymous subscribe sends `consent: true` and reveals no subscription existence.
- The confirm UI handles all four statuses, including resend after expiry.
- Manage reads use `subscription`; manage writes use `subscriptionId`.
- Job pages opened from a digest call `recordClick` once, server-side, with the visitor's user agent; the unsubscribe passes the link's `ja_*` attribution.
- Editing one field preserves every other field in both full-replace APIs.
- UI promises only weekly delivery filtered by job function, place, and remote option.

## Cavuno SDK reference

For setup and API details beyond this workflow, use the [Cavuno Board SDK documentation](https://cavuno.com/docs/sdk).
