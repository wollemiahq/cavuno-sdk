/**
 * Well-known `<domain>_<snake_reason>` codes the Board API sends, grouped by
 * surface — the catalog for i18n lookup tables and error tracking. Drift-gated
 * against the v1 API source (`error-codes.test.ts`).
 *
 * Deliberately NOT exhaustive-by-type: new codes MAY ship within v1
 * (additive, per `01-conventions.md` §11.3), so `BoardApiErrorCode` keeps
 * plain strings assignable while still autocompleting the known set.
 * `unknown_error` is SDK-synthesized when a response carries no parseable
 * envelope.
 */
export const BOARD_API_ERROR_CODES = [
  // Cross-cutting envelope
  'internal_error',
  'validation_bad_request',
  'validation_payload_too_large',
  'rate_limited',
  'rate_limit_unavailable',
  'search_unavailable',
  'search_filter_unavailable',
  'too_many_filter_values',
  'pagination_invalid_cursor',
  'pagination_offset_too_large',
  'auth_unauthenticated',
  'auth_forbidden',
  'plan_upgrade_required',
  // An identical request is still running; send it again right away and it
  // waits for the first one
  'idempotency_in_progress',
  'unknown_error',
  // Board resolution + custom pages
  'boards_not_found',
  'board_page_not_found',
  // Board-user auth
  'board_auth_account_not_found',
  'board_auth_email_taken',
  'board_auth_email_undeliverable',
  'board_auth_invalid_credentials',
  'board_auth_invalid_token',
  'board_auth_registration_disabled',
  'board_auth_token_expired',
  'board_development_origin_not_allowed_for_email',
  'board_development_origin_not_registered',
  'board_development_origin_requires_publishable_key',
  // Board-user SSO sign-in
  'sso_required', // Deprecated; retained for older API responses.
  'board_auth_method_unavailable',
  'board_auth_sso_connection_not_found',
  'board_auth_sso_role_unavailable',
  'board_auth_sso_provider_unavailable',
  'board_auth_sso_browser_mismatch',
  'board_auth_sso_not_provisioned',
  'board_auth_sso_identity_linked_elsewhere',
  'invalid_current_password',
  'no_password',
  'same_email',
  'email_taken',
  'invalid_token',
  // Board password gate
  'board_password_required',
  'board_password_invalid',
  // Board offline (its owner's subscription is paused or lapsed)
  'board_offline',
  // Jobs browse
  'jobs_not_found',
  'jobs_invalid_filter',
  // Taxonomy
  'categories_not_found',
  'skills_not_found',
  'places_not_found',
  // Location search + `locationId` on job office locations
  'locations_invalid_id',
  'locations_unavailable',
  // Companies (public reads)
  'companies_not_found',
  'company_markets_not_found',
  'company_salary_not_found',
  'company_category_salary_not_found',
  // Salaries
  'salaries_title_not_found',
  'salaries_skill_not_found',
  'salaries_location_not_found',
  'salaries_title_location_not_found',
  'salaries_skill_location_not_found',
  // Blog (public reads)
  'blog_post_not_found',
  'blog_author_not_found',
  'blog_tag_not_found',
  // Help center (public reads)
  'help_category_not_found',
  'help_article_not_found',
  // Public collections
  'collections_not_found',
  // Job aggregator feeds
  'feeds_not_found',
  'feed_not_ready',
  // Self-hosted frontend route manifest
  'route_manifest_origin_not_registered',
  // Talent directory
  'talent_not_found',
  'talent_directory_not_found',
  'talent_directory_restricted',
  'job_recommendations_not_found',
  'recommended_talent_not_found',
  // Job alerts (anonymous + authenticated)
  'job_alert_not_found',
  'job_alerts_disabled',
  'job_alert_confirmation_send_failed',
  'job_alert_email_suppressed',
  'candidate_alert_limit_reached',
  // Newsletter sign-up: a topic key that names no live topic
  'subscribe_unknown_topic',
  // Sign-up (account, job alert, newsletter): the address's domain has no
  // mail server, usually a typo; `details.suggestion` may correct it
  'email_domain_undeliverable',
  // Email preferences: a bad link, or a topic on while marketing is off
  'email_preferences_token_invalid',
  'email_preferences_marketing_required',
  'candidate_alert_not_found',
  // Connected assistants: unknown, another person's, or already disconnected
  'assistant_not_found',
  // Candidate account
  'candidate_entry_not_found',
  'candidate_handle_taken',
  'candidate_job_not_found',
  'candidate_notification_preference_paused',
  'candidate_profile_required',
  'candidate_custom_field_not_found',
  'candidate_custom_field_not_editable',
  'resume_invalid_file',
  'resume_upload_forbidden',
  // Applications
  'applications_external_apply_only',
  'applications_country_not_allowed',
  'applications_guest_not_allowed',
  'applications_job_not_found',
  'applications_not_found',
  'applications_resume_invalid_file',
  'applications_unprocessable',
  // Messaging
  'messaging_application_not_found',
  'messaging_application_not_linked',
  'messaging_blocked',
  'messaging_cannot_block_self',
  'messaging_cold_rule',
  'messaging_conversation_not_found',
  'messaging_disabled',
  'messaging_edit_window_expired',
  'messaging_message_deleted',
  'messaging_message_not_found',
  'messaging_not_author',
  'messaging_not_participant',
  'messaging_not_permitted',
  'messaging_not_recipient',
  'messaging_rate_limited',
  'messaging_recipient_not_found',
  'messaging_recipient_not_open',
  'messaging_unsend_window_expired',
  // Employer self-service
  'employer_applicant_not_found',
  'employer_ats_unprocessable',
  'employer_checkout_failed',
  'employer_company_exists',
  'employer_free_email_website',
  'employer_company_name_taken',
  'employer_company_not_found',
  'employer_job_not_found',
  'employer_job_slug_taken',
  'employer_jobs_quota_exceeded',
  'membership_required',
  'employer_not_member',
  'employer_payment_required',
  'employer_pipeline_stage_not_found',
  'company_custom_field_not_found',
  'company_custom_field_not_editable',
  'employer_member_not_found',
  'employer_invite_not_found',
  'not_company_admin',
  'not_company_member',
  'company_deletion_disabled',
  'last_admin',
  'already_member',
  'already_invited',
  'invalid_email',
  'invite_email_mismatch',
  'candidate_role',
  'company_access_removed',
  // Recruitment agencies & confidential job postings
  'recruitment_agencies_disabled',
  'client_access_required',
  'confidential_posting_disabled',
  'confidential_posting_agencies_only',
  'company_posting_banned',
  'agency_client_access_not_found',
  'client_request_not_found',
  // Employer recommended talent — a draft job carries no vectors,
  // so it cannot be matched at all. Distinct from `jobs_not_published`.
  'job_not_published',
  // Employer talent lists + sourced convert
  'talent_list_not_found',
  'sourced_candidate_not_found',
  'sourced_convert_unavailable',
  // Deprecated and never returned: a talent list has no size limit.
  'talent_list_full',
  // Candidate job-access paywall
  'candidate_paywall_access_required',
  'paywall_already_active',
  'paywall_disabled',
  'paywall_invalid_checkout_session',
  'paywall_no_candidate_profile',
  'paywall_no_recurring_subscription',
  'paywall_offer_not_found',
  // Employer talent-access paywall
  'talent_access_unavailable',
  'company_required',
  'already_on_plan',
  'talent_access_required',
  'messaging_talent_access_required',
  'stripe_not_connected',
  // Employer membership checkout
  'membership_plan_not_found',
  'membership_seat_taken',
  // Public job posting
  'job_posting_logo_lookup_unavailable',
  'job_posting_logo_not_found',
  'job_posting_rejected',
  'job_posting_checkout_not_found',
  // Digital products and purchases
  'products_not_found',
  'product_checkout_not_found',
  'product_reviews_disabled',
  'product_sold_out',
  'product_email_invalid',
  'product_email_blocked',
  'product_amount_below_minimum',
  'product_amount_invalid',
  'product_answers_invalid',
  // The offer after purchase is used, another buyer's, or another product's.
  'product_offer_invalid',
  'purchases_not_found',
  'purchase_file_not_found',
  'purchase_unavailable',
  'purchase_access_removed',
  'purchase_awaiting_payment',
  'purchase_refunded',
  'purchase_email_confirmation_required',
  'purchase_email_mismatch',
  'purchase_file_preparing',
  // A permanent per-file cap (409), not a rate limit: `isRateLimited` is
  // false for it, and retrying never helps.
  'purchase_download_limit_reached',
  'purchase_review_invalid',
  'purchase_download_all_unavailable',
  // Tip jar
  'tip_jar_not_found',
  'tip_checkout_not_found',
  'tip_amount_below_minimum',
  'tip_amount_invalid',
  'tip_note_not_allowed',
  'tip_note_too_long',
  'tip_fee_cover_not_allowed',
] as const;

/**
 * The known code set plus open string — new codes ship additively within v1,
 * so exhaustive narrowing is intentionally impossible.
 */
export type BoardApiErrorCode =
  | (typeof BOARD_API_ERROR_CODES)[number]
  | (string & {});

/**
 * Error raised for every non-2xx Board API response.
 *
 * Carries the complete v1 error envelope (`01-conventions.md` §5.2):
 * `{ error: { code, message, details?, requestId } }` — nothing is
 * discarded, so callers never need to string-match messages.
 *
 * @example
 * try {
 *   await board.jobs.retrieve('senior-chef');
 * } catch (e) {
 *   if (isNotFound(e)) showEmptyState();
 *   else throw e;
 * }
 */
export class BoardApiError extends Error {
  readonly status: number;
  /** `<domain>_<snake_reason>` code from the v1 error envelope. */
  readonly code: BoardApiErrorCode;
  /** Structured, per-code details — shape varies by `code`. */
  readonly details?: unknown;
  readonly requestId?: string;
  /** The parsed response body, untouched. */
  readonly raw: unknown;

  constructor(input: {
    status: number;
    code: string;
    message: string;
    details?: unknown;
    requestId?: string;
    raw: unknown;
  }) {
    super(input.message);
    this.name = 'BoardApiError';
    this.status = input.status;
    this.code = input.code;
    this.details = input.details;
    this.requestId = input.requestId;
    this.raw = input.raw;
  }
}

/**
 * Structural, not `instanceof`: the helper subpaths (`/server`, …) and the
 * core entry build as separate bundles, so class identity differs across
 * entries — `instanceof` would silently return false for a real
 * `BoardApiError` thrown by the core client. The constructor pins
 * `name = 'BoardApiError'`, making the name check a stable brand for every
 * guard built on this one.
 */
export function isBoardApiError(e: unknown): e is BoardApiError {
  return (
    e instanceof Error &&
    e.name === 'BoardApiError' &&
    typeof (e as { status?: unknown }).status === 'number' &&
    typeof (e as { code?: unknown }).code === 'string'
  );
}

export function isNotFound(e: unknown): e is BoardApiError {
  return isBoardApiError(e) && e.status === 404;
}

export function isUnauthorized(e: unknown): e is BoardApiError {
  return isBoardApiError(e) && e.status === 401;
}

/**
 * The board is password-protected and the read carried no valid `X-Board-Access`
 * grant. Distinct from an expired board-USER token (also 401): this code means
 * "call `password.verify()` again to mint a fresh grant", not "re-login".
 */
export function isBoardPasswordRequired(e: unknown): e is BoardApiError {
  return (
    isBoardApiError(e) &&
    e.status === 401 &&
    e.code === 'board_password_required'
  );
}

export function isForbidden(e: unknown): e is BoardApiError {
  return isBoardApiError(e) && e.status === 403;
}

export function isValidationError(e: unknown): e is BoardApiError {
  return (
    isBoardApiError(e) &&
    e.status === 400 &&
    e.code === 'validation_bad_request'
  );
}

export function isRateLimited(e: unknown): e is BoardApiError {
  return isBoardApiError(e) && e.status === 429;
}

export function isConflict(e: unknown): e is BoardApiError {
  return isBoardApiError(e) && e.status === 409;
}

/**
 * Create/update rejected because the company website is a free / consumer
 * email provider domain (`employer_free_email_website`). Distinct from a
 * generic 409 conflict — callers should prompt for a real company website
 * (or omit website), not retry the same domain.
 */
export function isFreeEmailWebsiteError(e: unknown): e is BoardApiError {
  return (
    isBoardApiError(e) &&
    e.status === 422 &&
    e.code === 'employer_free_email_website'
  );
}

/** Built-in sign-in method keys, as used in `signIn.<role>.methods`. */
export type BuiltInSignInMethod =
  | 'password'
  | 'magicLink'
  | 'google'
  | 'linkedin';

/**
 * What a role can sign in with instead, from
 * `board_auth_method_unavailable` → `details.availableMethods`.
 */
export interface AvailableSignInMethods {
  /**
   * Built-in methods switched on for the role. Kept open: new method keys
   * may ship, so ignore any you do not render.
   */
  methods: Array<BuiltInSignInMethod | (string & {})>;
  /** SSO connections switched on for the role. */
  ssoConnectionIds: string[];
}

/** @deprecated Use isSignInMethodUnavailable and details.availableMethods. */
export function isSsoRequired(
  e: unknown,
): e is BoardApiError & { details: { connectionIds: string[] } } {
  if (!isBoardApiError(e) || e.status !== 403) return false;
  const ids = (e.details as { connectionIds?: unknown } | undefined)
    ?.connectionIds;
  return (
    Array.isArray(ids) &&
    ids.every((id) => typeof id === 'string') &&
    (e.code === 'sso_required' ||
      (isSignInMethodUnavailable(e) &&
        e.details.availableMethods.methods.length === 0))
  );
}

/**
 * The sign-in method is switched off for the role being signed into
 * (`board_auth_method_unavailable`, 403). Password, magic link, Google,
 * LinkedIn and SSO can each be switched off per role, so any sign-in call
 * may be refused. `details.availableMethods` lists what the role can use
 * instead: built-in `methods` and `ssoConnectionIds` — match the ids
 * against `signIn.<role>.ssoConnections` from `board.context()`. Both lists
 * are empty when the role has no way to sign in.
 *
 * @example
 * try {
 *   await board.auth.login({ email, password });
 * } catch (e) {
 *   if (isSignInMethodUnavailable(e)) {
 *     const { methods, ssoConnectionIds } = e.details.availableMethods;
 *     showSignInOptions(methods, ssoConnectionIds);
 *   } else throw e;
 * }
 */
export function isSignInMethodUnavailable(e: unknown): e is BoardApiError & {
  details: { availableMethods: AvailableSignInMethods };
} {
  if (
    !isBoardApiError(e) ||
    e.status !== 403 ||
    e.code !== 'board_auth_method_unavailable'
  ) {
    return false;
  }
  const available = (e.details as { availableMethods?: unknown } | undefined)
    ?.availableMethods;
  if (!available || typeof available !== 'object') return false;
  const { methods, ssoConnectionIds } = available as {
    methods?: unknown;
    ssoConnectionIds?: unknown;
  };
  return (
    Array.isArray(methods) &&
    methods.every((m) => typeof m === 'string') &&
    Array.isArray(ssoConnectionIds) &&
    ssoConnectionIds.every((id) => typeof id === 'string')
  );
}

/**
 * An SSO link-proof link was opened in a different browser than the one
 * that started the sign-in (`board_auth_sso_browser_mismatch`, 403). Ask
 * the user to open the link on the device where they started signing in;
 * the emailed link stays usable there.
 */
export function isSsoBrowserMismatch(e: unknown): e is BoardApiError {
  return (
    isBoardApiError(e) &&
    e.status === 403 &&
    e.code === 'board_auth_sso_browser_mismatch'
  );
}
