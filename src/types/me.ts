// Generated from the v1 OpenAPI spec (`components.schemas`) — see
// scripts/gen-types.ts. `SavedJob` embeds the generated `PublicJobCard`.
// The query type stays hand-written.
import type { Schemas } from './_spec';
import type { ListEnvelope } from './common';

export type SavedJob = Schemas['SavedJob'];

export type SavedJobsListQuery = {
  cursor?: string;
  /** 1–100. */
  limit?: number;
};

/** Personalized recommendation wrapper — embeds the slim job card. */
export type RecommendedJob = Schemas['RecommendedJob'];

export type RecommendedJobsListQuery = {
  /** Opaque position cursor from a previous page's `nextCursor`. */
  cursor?: string;
  /** 1–100. */
  limit?: number;
};

/**
 * Employer→candidate recommendation wrapper — embeds the same
 * `talent_directory_entry` card the public directory emits.
 *
 * The wrapper exists so typed `reasons` and a coarse `strength` band can land
 * later as MINOR additions rather than breaks. It will never carry a rank,
 * score, band, or ranker identity: order is the ranking. This is a sourcing
 * surface, not a screening one.
 */
export type RecommendedTalent = Schemas['RecommendedTalent'];

export type RecommendedTalentListQuery = {
  /** Required. The job to source candidates for; it must belong to `:slug`. */
  job: string;
  /** Opaque position cursor from a previous page's `nextCursor`. */
  cursor?: string;
  /** 1–100. */
  limit?: number;
};

export type TalentListFilters = {
  q?: string;
  skill?: string;
  jobSearchStatus?: 'actively_looking' | 'open_to_offers' | 'not_looking';
  languages?: string[];
  openToRelocate?: boolean;
  place?: string;
  sort?: 'relevance' | 'newest' | 'distance';
  seniority?: string;
  permitCountry?: string;
  interestedRole?: string;
};

export type TalentList = {
  id: string;
  object: 'talent_list';
  name: string;
  filters: TalentListFilters;
  jobId: string | null;
  createdBy: string;
  createdAt: number;
  updatedAt: number;
  /** People saved to this list (at most 500). */
  memberCount: number;
};

/** A person saved to a talent list, as the same directory card `/talent` emits. */
export type TalentListMember = Schemas['TalentListMember'];

/** Members list envelope; `total` counts every visible saved person before filters. */
export type TalentListMembersListEnvelope = ListEnvelope<TalentListMember> & {
  total: number;
};

/**
 * Filters for the people saved to a list — the same query the public talent
 * directory takes, run as the same search restricted to the saved people.
 */
export type TalentListMembersQuery = {
  cursor?: string;
  /** 1–50, default 20. */
  limit?: number;
  /** Members to skip; takes precedence over `cursor`. */
  offset?: number;
  q?: string;
  skill?: string;
  jobSearchStatus?: 'actively_looking' | 'open_to_offers' | 'not_looking';
  /** Comma-separated language names. */
  languages?: string;
  openToRelocate?: 'true' | 'false';
  place?: string;
  /**
   * Widen a city or locality `place` to candidates whose home city or
   * locality is within this many km of it (1–250, decimals allowed). Omit
   * for candidates in the place itself. Ignored for region and country
   * places, and without `place`.
   */
  radius?: number;
  /**
   * Omit for most recently saved first when there is no keyword (`q`); with
   * a keyword, omit for best match first.
   */
  sort?: 'relevance' | 'newest' | 'distance';
  seniority?: string;
  permitCountry?: string;
  interestedRole?: string;
  /**
   * Comma-separated pipeline stage ids (1–20), as `applicants.list` takes
   * `stage`: a `systemStage` key, a custom stage id, or `applied`. Keeps the
   * saved people whose application on the list's linked job is in one of
   * them. Values match stored application stages exactly: to filter by a
   * board column, pass every stage that column shows. The Applied column is
   * `applied,review` (plus any hidden stages the board folds into it),
   * because native and guest applies are stored as `applied`. Only for a
   * list linked to a job (otherwise 400). `count` reflects it; `total` does
   * not.
   */
  stage?: string;
};

export type AddTalentListMemberBody = Schemas['AddTalentListMemberBody'];

/** One talent list a candidate is saved to. */
export type TalentListMembership = Schemas['TalentListMembership'];

export type CreateTalentListBody = {
  name: string;
  filters?: TalentListFilters;
  job?: string;
};

export type UpdateTalentListBody = {
  name?: string;
  filters?: TalentListFilters;
  job?: string | null;
};

export type SourcedCandidate = {
  id: string;
  object: 'sourced_candidate';
  candidate: Schemas['TalentDirectoryEntry'];
  sourcedAt: number;
  sourcedBy: string;
};

export type AddSourcedCandidateBody = {
  job: string;
  candidateBoardUserId: string;
};

export type ConvertSourcedCandidateBody = {
  stage: string;
};

export type SaveJobBody = Schemas['SaveJobBody'];

/** The authenticated user's lean candidate profile singleton. */
export type CandidateProfile = Schemas['CandidateProfile'];

export type ProfileObjectReferenceSelectionWrite =
  Schemas['ProfileObjectReferenceSelectionWrite'];
export type ReplaceProfileObjectReferencesBody =
  Schemas['ReplaceProfileObjectReferenceSelectionsBody'];
export type ProfileObjectReferences = Schemas['ProfileObjectReferencesResult'];

/**
 * One profile item's verification as its owner sees it: status and reason,
 * never the board team's note.
 */
export type ItemVerification = Schemas['ItemVerification'];
/**
 * One row of my verification list: an item's verification plus `nextStep`
 * (`email`, `team` or `none`, the step the item allows now; an email
 * check can still be rate limited) and
 * `emailCheck` (a code still waiting to be typed, by domain only).
 */
export type MyItemVerification = Schemas['MyItemVerification'];
/** Body for asking the board team to verify one of my items. */
export type SubmitMyItemVerificationBody =
  Schemas['SubmitMyItemVerificationBody'];
/** Body for starting an email-domain check of one of my items. */
export type SubmitItemEmailDomainVerificationBody =
  Schemas['SubmitItemEmailDomainVerificationBody'];
/** A started email-domain check: where the code and link went, and when they expire. */
export type ItemEmailDomainVerification =
  Schemas['ItemEmailDomainVerification'];
/** Body for confirming an email-domain check with its emailed code. */
export type ConfirmItemEmailDomainVerificationBody =
  Schemas['ConfirmItemEmailDomainVerificationBody'];
/** Body for confirming an email-domain check with the token from its emailed link. */
export type ConfirmItemEmailDomainVerificationLinkBody =
  Schemas['ConfirmItemEmailDomainVerificationLinkBody'];
/** The "Verified" badge carried by a verified item on a public profile. */
export type ItemVerificationBadge = Schemas['ItemVerificationBadge'];

/** Optional-field merge-patch body for `board.me.profile.update`. */
export type UpdateCandidateProfileBody = Schemas['UpdateCandidateProfileBody'];

/** The result of `board.me.profile.handleAvailable(handle)`. */
export type HandleAvailability = Schemas['HandleAvailability'];

/** Profile custom-field definitions and current values. */
export type ProfileFieldValues = Schemas['ProfileFieldValuesResponse'];
/**
 * My candidate profile custom fields: definitions, current values, and the
 * saved files of upload fields as `customFieldMedia`.
 */
export type MyCandidateProfileFieldValues =
  Schemas['MyCandidateProfileFieldValuesResponse'];
/**
 * One profile-field file: the result of
 * `board.me.profile.uploadCustomFieldFile(fieldKey, file)` and an entry of
 * `customFieldMedia`.
 */
export type ProfileFieldMedia = Schemas['ProfileFieldMedia'];
/**
 * My company's profile custom fields: definitions, current values, and the
 * saved files of upload fields as `customFieldMedia`.
 */
export type MyCompanyProfileFieldValues =
  Schemas['MyCompanyProfileFieldValuesResponse'];
/** Additive update body for owner-editable profile custom fields. */
export type UpdateProfileFieldValuesBody = Schemas['ProfileFieldValuesBody'];

// ── Profile collections ──────────────────────────────────────────────
export type CandidateExperience = Schemas['CandidateExperience'];
export type CreateExperienceBody = Schemas['CreateExperienceBody'];
export type UpdateExperienceBody = Schemas['UpdateExperienceBody'];
export type CandidateEducation = Schemas['CandidateEducation'];
export type CreateEducationBody = Schemas['CreateEducationBody'];
export type UpdateEducationBody = Schemas['UpdateEducationBody'];
export type CandidateSkill = Schemas['CandidateSkill'];
export type UpdateSkillsBody = Schemas['UpdateSkillsBody'];
export type CandidateLanguage = Schemas['CandidateLanguage'];
export type UpdateLanguagesBody = Schemas['UpdateLanguagesBody'];

/** The result of `board.me.profile.uploadAvatar(file)`. */
export type CandidateAvatar = Schemas['CandidateAvatar'];

// ── Notification preferences ─────────────────────────────────────────
export type NotificationPreference = Schemas['NotificationPreference'];
export type UpdateNotificationPreferenceBody =
  Schemas['UpdateNotificationPreferenceBody'];
export type UnsubscribeBody = Schemas['UnsubscribeBody'];

// ── Messaging ────────────────────────────────────
/** One inbox row — the counterparty identity is live-resolved. */
export type Conversation = Schemas['Conversation'];
/** A conversation header — adds the viewer's role + last-read pointer. */
export type ConversationDetail = Schemas['ConversationDetail'];
/** One message in a thread. `body` is `''` when unsent (tombstoned). */
export type Message = Schemas['Message'];
/** The distinct-unread-thread count for the inbox badge. */
export type UnreadCount = Schemas['UnreadCount'];

/** Query for `board.me.conversations.list`. */
export type ConversationsListQuery = {
  /** `true` for the archived view; omit/false for the main inbox. */
  archived?: boolean;
  cursor?: string;
  /** 1–100. */
  limit?: number;
};

// ── Connected assistants ─────────────────────────────────────────────
/** An AI assistant the board user connected to the board's MCP server. */
export type Assistant = Schemas['Assistant'];

// ── Job alerts ────────────────────────────────────────────
/** One of the authenticated board user's job-alert preferences. */
export type Alert = Schemas['Alert'];
/** Create/replace body for `board.me.alerts.create` / `board.me.alerts.update`. */
export type AlertBody = Schemas['AlertBody'];
export type CreateAlertBody = Schemas['CreateAlertBody'];

// ── Applications ──────────────────────────────────────────
/** The candidate's own view of an application they submitted. */
export type Application = Schemas['Application'];
/** Body for `board.jobs.apply` (name/email omitted when signed in). */
export type ApplyBody = Schemas['ApplyBody'];
/** Merge-patch body for `board.me.applications.updateFacts`. */
export type UpdateApplicationFactsBody = Schemas['UpdateApplicationFactsBody'];

/** Query for `board.me.applications.list`. */
export type ApplicationsListQuery = {
  cursor?: string;
  /** 1–100. */
  limit?: number;
};

/** Query for `board.me.conversations.listMessages`. */
export type ThreadMessagesQuery = {
  cursor?: string;
  /** 1–200. */
  limit?: number;
};

/** Body for `board.me.conversations.start` (cold-initiate a candidate). */
export type StartConversationBody = Schemas['StartConversationBody'];
/** Body for `board.me.conversations.startAboutApplication` (message an applicant). */
export type StartAboutApplicationBody = Schemas['StartAboutApplicationBody'];
/** Body for `board.me.conversations.reply`. */
export type ReplyBody = Schemas['ReplyBody'];
/** The result of `board.me.conversations.markRead`. */
export type ReadReceipt = Schemas['ReadReceipt'];
/** The result of `board.me.conversations.{archive,unarchive}`. */
export type ConversationArchive = Schemas['ConversationArchive'];

/** Body for `board.me.messages.edit`. */
export type EditMessageBody = Schemas['EditMessageBody'];
/** Body for `board.me.messages.report`. */
export type ReportBody = Schemas['ReportBody'];
/** The result of `board.me.messages.report` (with the auto-block outcome). */
export type ModerationReport = Schemas['ModerationReport'];

/** One blocked user from `board.me.blocks.list`. */
export type BlockedUser = Schemas['BlockedUser'];
/** Body for `board.me.blocks.create`. */
export type BlockUserBody = Schemas['BlockUserBody'];
/** The result of `board.me.blocks.create`. */
export type Block = Schemas['Block'];
/** The result of `board.me.blocks.status`. */
export type BlockStatus = Schemas['BlockStatus'];
/** The result of `board.me.conversations.findExisting`. */
export type ConversationRef = Schemas['ConversationRef'];

/** Query for `board.me.conversations.findExisting`. */
export type FindExistingConversationQuery = {
  candidateBoardUserId: string;
};

// ── Resume ────────────────────────────────────
/** The candidate's resume state (async parse status + stored file). */
export type Resume = Schemas['Resume'];
/** Options for `board.me.resume.upload`. */
export type ResumeUploadOptions = {
  keepResumeOnFile?: boolean;
  shareWithEmployers?: boolean;
  importMode?: 'append_only' | 'replace_all';
  confirmReplaceAll?: boolean;
};
/** Body for `board.me.resume.update`. */
export type UpdateResumeBody = Schemas['UpdateResumeBody'];

// ── Employer companies & claims ──────────────────
/** The caller's tie to a company, with a computed claim `status`. */
export type CompanyMembership = Schemas['CompanyMembership'];
/**
 * A confirmed work-email link: the membership, plus how a website change
 * ended when the link was sent for one (`board.auth.verifyWorkEmail`).
 */
export type WorkEmailVerification = Schemas['WorkEmailVerification'];
/** The full editable company (`board.me.companies.update` echoes this). */
export type EmployerCompany = Schemas['EmployerCompany'];
/** A search hit from `board.me.companies.search`. */
export type ClaimableCompany = Schemas['ClaimableCompany'];
export type CreateCompanyBody = Schemas['CreateCompanyBody'];
export type UpdateEmployerCompanyBody = Schemas['UpdateEmployerCompanyBody'];
export type SendWorkEmailBody = Schemas['SendWorkEmailBody'];
export type ConfirmWorkEmailBody = Schemas['ConfirmWorkEmailBody'];

/** Body for `board.me.updatePassword`. */
export type UpdatePasswordBody = Schemas['UpdatePasswordBody'];
/** Body for `board.me.requestEmailChange`. */
export type RequestEmailChangeBody = Schemas['RequestEmailChangeBody'];
/** Body for `board.me.confirmEmailChange`. */
export type ConfirmEmailChangeBody = Schemas['ConfirmEmailChangeBody'];
/** One approved company member from `board.me.companies.listMembers`. */
export type CompanyMember = Schemas['CompanyMember'];
/** Body for `board.me.companies.updateMemberRole`. */
export type UpdateCompanyMemberRoleBody =
  Schemas['UpdateCompanyMemberRoleBody'];
/** One pending company member invite from `board.me.companies.listInvites`. */
export type CompanyMemberInvite = Schemas['CompanyMemberInvite'];
/** Body for `board.me.companies.createInvite`. */
export type CreateCompanyMemberInviteBody =
  Schemas['CreateCompanyMemberInviteBody'];
/** Result of `board.me.acceptInvite`. */
export type CompanyMemberInviteAcceptance =
  Schemas['CompanyMemberInviteAcceptance'];
/** Body for `board.me.acceptInvite`. */
export type AcceptCompanyMemberInviteBody =
  Schemas['AcceptCompanyMemberInviteBody'];

/**
 * The viewer's per-employer talent entitlement from
 * `board.me.talentAccess.retrieve` — the talent-CTA signal (sourced from the
 * same subscription/credit-pack truth the talent paywall enforces), plus
 * charging model and remaining unlock/message credits.
 */
export type TalentAccess = Schemas['TalentAccess'];

/** Per-candidate unlock/credit gate from `board.me.talentAccess.retrieveCandidate`. */
export type TalentCandidateAccess = Schemas['TalentCandidateAccess'];

/** Body for `board.me.talentAccess.checkout`. */
export type TalentAccessCheckoutBody = Schemas['TalentAccessCheckoutBody'];

/** Body for `board.me.talentAccess.claim`. */
export type TalentAccessClaimBody = Schemas['TalentAccessClaimBody'];

/** Idempotent result from `board.me.talentAccess.claim`. */
export type TalentAccessClaim = Schemas['TalentAccessClaim'];

/**
 * Connected-account mount kit from `board.me.talentAccess.checkout` — same
 * generated schema as candidate-access checkout (`origin: talent_access`).
 */
export type TalentAccessCheckoutSession = Schemas['AccessCheckoutSession'];

/** Polled state of a talent-access checkout session (`board.me.talentAccess.retrieveCheckout`). */
export type TalentAccessCheckoutSessionState =
  Schemas['AccessCheckoutSessionState'];

/** Body for `board.me.companies.startMembershipCheckout`. */
export type MembershipCheckoutBody = Schemas['MembershipCheckoutBody'];

/**
 * Connected-account mount kit from `board.me.companies.startMembershipCheckout`
 * — same generated schema as talent-access checkout (`origin: membership`).
 */
export type MembershipCheckoutSession = Schemas['AccessCheckoutSession'];

/** Polled state of a membership checkout session (`board.me.companies.retrieveMembershipCheckout`). */
export type MembershipCheckoutSessionState =
  Schemas['AccessCheckoutSessionState'];

/** Result of `board.me.talentAccess.unlock`. */
export type TalentUnlock = Schemas['TalentUnlock'];

/** Body for `board.me.talentAccess.unlock`. */
export type TalentUnlockBody = Schemas['TalentUnlockBody'];

/** Body for `board.me.talentAccess.upgrade`. */
export type TalentAccessUpgradeBody = Schemas['TalentAccessUpgradeBody'];

/**
 * Acknowledgement from `board.me.talentAccess.upgrade` — entitlement (new
 * credit counters) lands via webhook; re-read `me.talentAccess.retrieve`.
 */
export type TalentAccessUpgrade = Schemas['TalentUpgrade'];

/** Query for `board.me.companies.search`. */
export type EmployerCompanySearchQuery = {
  q: string;
  /** 1–50. */
  limit?: number;
};

// ── Employer jobs ────────────────────────────────
/** Flat list-item shape from `board.me.companies.jobs.list`. */
export type EmployerJobSummary = Schemas['EmployerJobSummary'];
/** The full job from `board.me.companies.jobs.retrieve` + every mutation echo. */
export type EmployerJob = Schemas['EmployerJob'];
export type CreateEmployerJobBody = Schemas['EmployerCreateJobBody'];
export type UpdateEmployerJobBody = Schemas['EmployerUpdateJobBody'];

/** Query for `board.me.companies.jobs.list`. */
export type EmployerJobsListQuery = {
  /** 1–200 (default 200). */
  limit?: number;
  /** Recruitment agencies only: filter jobs by hiring client company ID. */
  clientCompanyId?: string;
};

// ── Recruitment agency client authorizations ─────────────────────────
export type AgencyClientAccess = Schemas['AgencyClientAccess'];
export type AgencyClientCandidate = Schemas['AgencyClientCandidate'];
export type ClientCompanyLogo = Schemas['ClientCompanyLogo'];
export type RequestAgencyClientsBody = Schemas['RequestAgencyClientsBody'];

export type AgencyClientsListQuery = {
  status?: 'pending' | 'approved' | 'rejected' | 'revoked';
  q?: string;
  /** 1–200. */
  limit?: number;
};

export type AgencyClientsSearchQuery = {
  q: string;
  /** 1–50. */
  limit?: number;
};

// ── Employer job stats ──────────────────────────────────────
/**
 * One job's reporting funnel from `board.me.companies.jobStats.retrieve`.
 * `views` / `applyClicks` degrade to `0` when reporting data is temporarily
 * unavailable, so a `0` is "no activity" OR "analytics briefly unavailable".
 * `applications` is `null` for an external-apply job.
 */
export type EmployerJobStat = Schemas['EmployerJobStat'];
/**
 * One daily bucket from `board.me.companies.jobStats.timeseries`, aggregated
 * across the company's jobs. Zero-filled over the window, ascending by date.
 */
export type EmployerJobStatsPoint = Schemas['EmployerJobStatsPoint'];

/** Query for `board.me.companies.jobStats.timeseries`. */
export type EmployerJobStatsTimeseriesQuery = {
  /** Inclusive window start (ISO 8601). Defaults to 30 days before `until`. */
  since?: string;
  /** Exclusive window end (ISO 8601). Defaults to now. */
  until?: string;
};

// ── Employer company-profile views ──────────────────────────
/**
 * The company-level profile-views summary from
 * `board.me.companies.profileStats.retrieve` — views of the company profile
 * page itself (`/companies/{slug}`, tabs and bots excluded). `profileViews`
 * degrades to `0` on an analytics outage.
 */
export type EmployerProfileStats = Schemas['EmployerProfileStats'];
/**
 * One daily bucket from `board.me.companies.profileStats.timeseries`.
 * Zero-filled over the window, ascending by date.
 */
export type EmployerProfileViewsPoint = Schemas['EmployerProfileViewsPoint'];

/** Query for `board.me.companies.profileStats.timeseries`. */
export type EmployerProfileViewsTimeseriesQuery = {
  /** Inclusive window start (ISO 8601). Defaults to 30 days before `until`. */
  since?: string;
  /** Exclusive window end (ISO 8601). Defaults to now. */
  until?: string;
};

// ── Employer ATS / job pipeline ──────────────────
/** A job's full applicant pipeline (job header + stage rail + applicants). */
export type EmployerPipeline = Schemas['EmployerPipeline'];
/** One applicant on a job's pipeline, with its activity timeline. */
export type EmployerApplicant = Schemas['EmployerApplicant'];
/** One row of a job's stage rail. */
export type EmployerPipelineStage = Schemas['EmployerPipelineStage'];
export type MoveApplicantStageBody = Schemas['MoveApplicantStageBody'];
export type BulkMoveApplicantsBody = Schemas['BulkMoveApplicantsBody'];
export type BulkRejectApplicantsBody = Schemas['BulkRejectApplicantsBody'];
export type AddApplicantNoteBody = Schemas['AddApplicantNoteBody'];
export type CreatePipelineStageBody = Schemas['CreatePipelineStageBody'];
export type UpdatePipelineStageBody = Schemas['UpdatePipelineStageBody'];
export type ReorderPipelineStagesBody = Schemas['ReorderPipelineStagesBody'];

/** Query for `board.me.companies.applicants.list`. */
export type EmployerPipelineQuery = {
  /** The job id whose pipeline to read. */
  job: string;
  /** Filter to a single stage (systemStage key, custom stage id, or `applied`). */
  stage?: string;
  /** Applicants per page (1–2000, default 2000). */
  limit?: number;
  /** The `nextCursor` of the previous page, to read the next page of applicants. */
  cursor?: string;
};

// ── Employer checkout / billing ───────
/** A reusable billing option (active subscription / pre-purchased bundle slot). */
export type EmployerBillingOption = Schemas['EmployerBillingOption'];
/**
 * Whether the company can post a job on this board right now, and the
 * allowance its membership grants. `canPost` is false with `reason:
 * 'membership_required'` on a members-only board when the company isn't a
 * member, so a posting form can say so before anything is written.
 */
export type EmployerPostingCapabilities =
  Schemas['EmployerPostingCapabilities'];
/** The result of `board.me.companies.billingOptions.list`. */
export type EmployerBillingOptionsList = ListEnvelope<EmployerBillingOption> & {
  capabilities: EmployerPostingCapabilities;
};
/** The result of `board.me.companies.jobs.checkout`. */
export type EmployerCheckout = Schemas['EmployerCheckout'];
export type EmployerCheckoutBody = Schemas['EmployerCheckoutBody'];

/** Optional body for `board.me.companies.billingPortal.create`. */
export type CompanyBillingPortalBody = Schemas['CompanyBillingPortalBody'];
/** A minted company Stripe Customer Portal session (job posting + talent access). */
export type CompanyBillingPortalSession =
  Schemas['CompanyBillingPortalSession'];
