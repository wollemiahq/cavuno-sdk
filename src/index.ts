import {
  BoardClient,
  type BoardRequest,
  type FetchOptions,
  type Logger,
} from './client';
import { DEFAULT_CAVUNO_API_URL } from './constants';
import { authNamespace } from './namespaces/auth';
import { blogNamespace } from './namespaces/blog';
import { clientRequestsNamespace } from './namespaces/client-requests';
import { collectionsNamespace } from './namespaces/collections';
import { companiesNamespace } from './namespaces/companies';
import { emailPreferencesNamespace } from './namespaces/email-preferences';
import { embedNamespace } from './namespaces/embed';
import { helpNamespace } from './namespaces/help';
import { invitesNamespace } from './namespaces/invites';
import { jobAlertsNamespace } from './namespaces/job-alerts';
import { jobPostingNamespace } from './namespaces/job-posting';
import { jobsNamespace } from './namespaces/jobs';
import { locationsNamespace } from './namespaces/locations';
import { marketingTopicsNamespace } from './namespaces/marketing-topics';
import { mcpConsentNamespace } from './namespaces/mcp-consent';
import { meNamespace } from './namespaces/me';
import { passwordNamespace } from './namespaces/password';
import { paywallNamespace } from './namespaces/paywall';
import { plansNamespace } from './namespaces/plans';
import { productsNamespace } from './namespaces/products';
import { profileFieldsNamespace } from './namespaces/profile-fields';
import { purchasesNamespace } from './namespaces/purchases';
import { redirectsNamespace } from './namespaces/redirects';
import { salariesNamespace } from './namespaces/salaries';
import { searchNamespace } from './namespaces/search';
import { sitemapNamespace } from './namespaces/sitemap';
import { talentNamespace } from './namespaces/talent';
import { taxonomyNamespace } from './namespaces/taxonomy';
import { tipJarNamespace } from './namespaces/tip-jar';
import { type Awaitable, type StorageMode, resolveStorage } from './storage';

import type { PublicBoard } from './types/board';
import type {
  BoardSubscribeInput,
  SubscriptionRequest,
} from './types/marketing-consent';
import type { BoardSeo } from './types/seo';

export interface CreateBoardClientOptions {
  /** Cavuno API origin. Defaults to the production service. */
  baseUrl?: string;
  /** Board identifier: `pk_…` key (provisioned default) | `boards_…` ID | slug. */
  board: string;
  auth?: {
    /** Default: `'memory'` in the browser, `'nostore'` on the server. */
    storage?: StorageMode;
  };
  globalHeaders?: Record<string, string>;
  onRequest?: (req: BoardRequest) => Awaitable<BoardRequest>;
  onResponse?: (res: Response, req: BoardRequest) => Awaitable<void>;
  logger?: Logger;
  /** Optional default timeout in milliseconds for every request made by this client. */
  timeoutMs?: number;
  /**
   * Coalesce identical in-flight `GET` requests within this client instance.
   * Opt-in for per-request SSR clients; leave off on module-scoped clients.
   */
  dedupeGet?: boolean;
}

/**
 * Create a Board API client.
 *
 * Isomorphic (browser, Workers, Node ≥ 20), zero dependencies. One
 * module-scoped instance is safe under SSR as long as per-user state
 * stays per-call (`options.headers`) rather than in `auth.storage`.
 *
 * @example
 * import { createBoardClient } from '@cavuno/board';
 *
 * const board = createBoardClient({
 *   board: 'pk_a8f3…',
 * });
 * const { data } = await board.jobs.list({ limit: 20 });
 */
function withLazyNamespaces<
  TBase extends object,
  TFactories extends Record<string, () => unknown>,
>(
  target: TBase,
  factories: TFactories,
): TBase & { [K in keyof TFactories]: ReturnType<TFactories[K]> } {
  const materialize = (receiver: object, key: string, value: unknown) => {
    const desc = Object.getOwnPropertyDescriptor(receiver, key);
    if (desc?.configurable) {
      Object.defineProperty(receiver, key, {
        value,
        enumerable: true,
        writable: true,
        configurable: true,
      });
    }
  };
  const keys = Object.keys(factories) as Array<keyof TFactories & string>;
  for (let i = 0; i < keys.length; i += 1) {
    const key = keys[i]!;
    const create = factories[key]!;
    let initialized = false;
    let cached: unknown;
    Object.defineProperty(target, key, {
      enumerable: true,
      configurable: true,
      get() {
        if (!initialized) {
          cached = create();
          initialized = true;
        }
        if (this === target) {
          materialize(this, key, cached);
        }
        return cached;
      },
      set(value: unknown) {
        if (Object.isFrozen(this) || Object.isFrozen(target)) {
          throw new TypeError(
            `Cannot assign to read only property '${key}' of object`,
          );
        }
        if (this !== target) {
          Object.defineProperty(this, key, {
            value,
            enumerable: true,
            writable: true,
            configurable: true,
          });
          return;
        }
        cached = value;
        initialized = true;
        materialize(this, key, value);
      },
    });
  }
  return target as TBase & {
    [K in keyof TFactories]: ReturnType<TFactories[K]>;
  };
}

export function createBoardClient(options: CreateBoardClientOptions) {
  const boardId = options.board;
  const client = new BoardClient({
    baseUrl: options.baseUrl ?? DEFAULT_CAVUNO_API_URL,
    board: boardId,
    storage: resolveStorage(options.auth?.storage, boardId),
    globalHeaders: options.globalHeaders,
    onRequest: options.onRequest,
    onResponse: options.onResponse,
    logger: options.logger,
    timeoutMs: options.timeoutMs,
    dedupeGet: options.dedupeGet,
  });

  const base = {
    /**
     * Escape hatch: raw typed request through the full pipeline (board
     * base path, default headers, bearer token, hooks). Custom
     * endpoints work without an SDK release.
     */
    client,

    /**
     * Board context — identity, brand (`logoUrl` + favicon `icons`), language,
     * features, analytics, and AdSense (`ads.enabled`, `ads.clientId`, `ads.defaultSlotId`, and
     * `ads.googleConsentMessage`, which says whether EEA/UK/CH visitors get Google's consent
     * message instead of the board's cookie banner).
     * Per-placement slot ids are not on this resource.
     *
     * @example
     * const { name, language, logoUrl, icons, ads } = await board.context();
     */
    context(options?: FetchOptions) {
      return client.fetch<PublicBoard>('', options);
    },

    /**
     * Board SEO infra tokens — `ads.txt`, IndexNow key, Google site-verification,
     * canonical base URL, and `manifest.name`. Favicon / app-icon URLs are
     * brand identity on `board.context()` (`logoUrl` + `icons`).
     *
     * @example
     * const { adsTxt, canonicalBase } = await board.seo();
     */
    seo(options?: FetchOptions) {
      return client.fetch<BoardSeo>('/seo', options);
    },

    /**
     * Sign an address up for the board's email from a newsletter form. Sends
     * a confirmation email; nothing is granted until the person clicks it.
     * Always resolves `{ status: 'submitted', sendingPaused, tagsSkipped }`.
     * Send the ticked topic keys from `board.marketingTopics.list()` in
     * `topics`; without them the person gets the board's topics that take
     * new sign-ups. Limited to 3 a minute per address and 10 requests a
     * minute per IP; on a builder
     * site Cavuno hosts the IP limit counts each visitor, plus 6 sign-ups a
     * minute per visitor (429 `rate_limited`).
     *
     * @example
     * await board.subscribe({
     *   email,
     *   consent: true,
     *   consentText: 'Send me news and offers from Acme Jobs.',
     *   source: 'blog-footer',
     * });
     */
    subscribe(input: BoardSubscribeInput, options?: FetchOptions) {
      return client.fetch<SubscriptionRequest>('/subscribe', {
        ...options,
        method: 'POST',
        body: input,
      });
    },
  };

  return withLazyNamespaces(base, {
    jobs: () => jobsNamespace(client),
    embed: () => embedNamespace(client),
    companies: () => companiesNamespace(client),
    blog: () => blogNamespace(client),
    help: () => helpNamespace(client),
    collections: () => collectionsNamespace(client),
    auth: () => authNamespace(client, boardId),
    me: () => meNamespace(client),
    invites: () => invitesNamespace(client),
    clientRequests: () => clientRequestsNamespace(client),
    password: () => passwordNamespace(client),
    taxonomy: () => taxonomyNamespace(client),
    search: () => searchNamespace(client),
    locations: () => locationsNamespace(client),
    redirects: () => redirectsNamespace(client),
    jobAlerts: () => jobAlertsNamespace(client),
    emailPreferences: () => emailPreferencesNamespace(client),
    mcpConsent: () => mcpConsentNamespace(client),
    jobPosting: () => jobPostingNamespace(client),
    salaries: () => salariesNamespace(client),
    talent: () => talentNamespace(client),
    profileFields: () => profileFieldsNamespace(client),
    plans: () => plansNamespace(client),
    marketingTopics: () => marketingTopicsNamespace(client),
    paywall: () => paywallNamespace(client),
    products: () => productsNamespace(client),
    purchases: () => purchasesNamespace(client),
    tipJar: () => tipJarNamespace(client),
    sitemap: () => sitemapNamespace(client),
  });
}

export type BoardSdk = ReturnType<typeof createBoardClient>;

export { BoardClient } from './client';
export type {
  BoardRequest,
  ConditionalFetchResult,
  FetchOptions,
  Logger,
} from './client';
export {
  BOARD_API_ERROR_CODES,
  BoardApiError,
  isBoardApiError,
  isBoardPasswordRequired,
  isConflict,
  isFreeEmailWebsiteError,
  isForbidden,
  isNotFound,
  isRateLimited,
  isSsoBrowserMismatch,
  isSsoRequired,
  isSignInMethodUnavailable,
  isUnauthorized,
  isValidationError,
} from './errors';
export type {
  AvailableSignInMethods,
  BoardApiErrorCode,
  BuiltInSignInMethod,
} from './errors';
export {
  ACCESS_TOKEN_KEY,
  BOARD_ACCESS_GRANT_KEY,
  REFRESH_TOKEN_KEY,
} from './storage';
export type { Awaitable, CustomStorage, StorageMode } from './storage';
export { paginate } from './pagination';
export type { PaginateOptions, Paginator } from './pagination';
export { SDK_VERSION } from './version';
// Message-thread derivations — pure exports on the
// core entry, next to the `me.conversations` surface they derive from.
export { isColdRule, isOwnMessage, lastOwnMessageId } from './messaging-derive';
// Apply-flow derivations — pure
// exports on the core entry, next to the `jobs` surface they derive from.
export {
  isSafeApplicationUrl,
  resolveApplyAction,
  resolveApplyDecision,
} from './apply-derive';
export type { ApplyAction, ApplyDecisionState } from './apply-derive';
// Job alert digest link params — pure, read from the landing URL.
export {
  parseJobAlertClickParams,
  parseJobAlertUnsubscribeParams,
} from './job-alert-links';
export type {
  JobAlertClickParams,
  JobAlertUnsubscribeParams,
} from './job-alert-links';
// Sign-in completion helpers (OAuth + SSO) — pure, framework-neutral.
export {
  SIGN_IN_REDIRECT_ERROR_CODES,
  SSO_LINK_PROOF_BINDING_TTL_MS,
  parseOAuthCompletion,
  ssoLinkProofBindingStore,
} from './sso';
export type {
  BindingStorage,
  OAuthCompletion,
  SignInRedirectErrorCode,
  SignInRole,
  SsoLinkProofBindingStore,
} from './sso';

export type {
  BoardAuthSession,
  BoardUser,
  ForgotPasswordBody,
  LoginBody,
  LogoutBody,
  ConsumeMagicLinkBody,
  OAuthAuthorizationQuery,
  OAuthAuthorizationUrl,
  OAuthExchangeBody,
  OAuthProvider,
  RefreshBody,
  RegisterBody,
  RequestMagicLinkBody,
  ResetPasswordBody,
  SsoAuthorizationQuery,
  SsoAuthorizationUrl,
  SsoLinkProofBody,
  VerifyEmailBody,
} from './types/auth';
export type {
  BoardFormBuiltinField,
  BoardFormField,
  BoardCustomEmploymentType,
  BoardFormLayout,
  BoardFormLockReason,
  BoardJobFormField,
  BoardProfileFormField,
  BoardRoleSignIn,
  BoardSignInSsoConnection,
  CustomFieldDefinition,
  CustomFieldOption,
  CustomFieldType,
  PublicBoard,
  PublicBoardAds,
  PublicBoardAnalytics,
  PublicBoardFeatures,
  PublicBoardJobForm,
  PublicBoardSignIn,
} from './types/board';
export type { BoardSeo } from './types/seo';
export type { EmbedJobsQuery } from './types/embed';
export type { BoardAccessGrant } from './types/password';
export type {
  CompanyMemberInvitePreview,
  PreviewCompanyMemberInviteBody,
} from './types/invites';
export type {
  AnswerClientRequestBody,
  ClientRequestPreview,
  PreviewClientRequestBody,
} from './types/client-requests';
export type {
  BoardSubscribeInput,
  MarketingConsent,
  MarketingTopic,
  MarketingTopicListEnvelope,
  SubscriptionRequest,
} from './types/marketing-consent';
export type { RedirectResolution } from './types/redirects';
export type {
  PublicCollectionEntriesQuery,
  PublicCollectionEntry,
  PublicCollectionEntryList,
} from './types/collections';
export type { ApplyIntent, CreateApplyIntentBody } from './types/apply-intents';
export type {
  ApplyApprovalPlan,
  ApplyApprovalReceipt,
  CreateApplyApprovalBody,
} from './types/apply-approvals';
export type {
  BlogAuthorEmbed,
  BlogPostsListQuery,
  BlogSearchBody,
  BlogSimilarQuery,
  BlogTagEmbed,
  PublicBlogAdjacentPosts,
  PublicBlogAuthor,
  PublicBlogPost,
  PublicBlogPostSummary,
  PublicBlogTag,
} from './types/blog';
export type {
  JobCatalogPagination,
  ListEnvelope,
  OffsetPagination,
  SearchEnvelope,
  StorefrontPagination,
} from './types/common';
export type {
  CompaniesListQuery,
  CompaniesSearchBody,
  CompanyCategorySalary,
  CompanyJobsListQuery,
  CompanyListEnvelope,
  CompanyMarket,
  CompanyMarketRef,
  CompanyMarketsListQuery,
  CompanySalary,
  CompanySalarySummary,
  CompanySimilarQuery,
  PublicCompany,
  PublicCompanyDetail,
  PublicCompanyMembership,
} from './types/companies';
export type {
  TalentDirectoryEntry,
  TalentDirectoryListEnvelope,
  TalentDirectoryQuery,
  TalentPlace,
  TalentPlacesListEnvelope,
  TalentPlacesQuery,
  TalentProfile,
} from './types/talent';
export type {
  Plan,
  PlanListEnvelope,
  PlansListQuery,
  SalesLedPlan,
  SalesLedPlanListEnvelope,
} from './types/plans';
// Candidate job-access paywall — `board.paywall.*` (public)
// + `board.me.access.*` (authed).
export type {
  AccessCheckoutBody,
  AccessCheckoutSession,
  AccessCheckoutSessionState,
  AccessGrant,
  AccessPortalBody,
  AccessPortalSession,
  PaywallOffer,
  PaywallOfferListEnvelope,
} from './types/paywall';
// Digital products — `board.products.*` (catalogue + checkout) and
// `board.purchases.*` (download page by purchase token, library).
export { PURCHASE_CONFIRMATION_HEADER } from './namespaces/purchases';
export type {
  Product,
  ProductCard,
  ProductCardListEnvelope,
  ProductCheckout,
  ProductCheckoutBody,
  ProductCheckoutStatus,
  ProductDetailRow,
  ProductPrice,
  ProductQuestion,
  ProductReview,
  ProductReviewListEnvelope,
  ProductReviewsQuery,
  ProductsListQuery,
  Purchase,
  PurchaseConfirmation,
  PurchaseDownload,
  PurchaseDownloadAll,
  PurchaseRequestOptions,
  PurchaseResendBody,
  PurchaseResendResult,
  PurchaseReviewBody,
  PurchaseReviewResult,
  PurchaseSummary,
  PurchaseSummaryListEnvelope,
} from './types/products';
// Email preferences — `board.emailPreferences.*` (the page every email
// footer links to, behind the person's preferences token).
export type {
  EmailPreferences,
  EmailPreferencesUpdate,
  EmailPreferencesUpdateResult,
} from './types/email-preferences';
// MCP consent — `board.mcpConsent.*` (the page where a person lets an AI
// assistant connect to their account).
export type {
  McpConsentDecision,
  McpConsentDecisionBody,
  McpConsentStep,
} from './types/mcp-consent';
// Help center — `board.help.*` (published categories and articles).
export type {
  HelpArticlesListQuery,
  HelpCategoriesListQuery,
  HelpCategoryEmbed,
  HelpSearchQuery,
  HelpSimilarQuery,
  PublicHelpArticle,
  PublicHelpArticleSummary,
  PublicHelpCategory,
} from './types/help';
// Tip jar — `board.tipJar.*` (the tip page and tip checkout).
export { tipCoverFeeCents } from './tip-cover-fee';
export type {
  TipJar,
  TipJarCheckout,
  TipJarCheckoutBody,
  TipJarCheckoutStatus,
} from './types/tip-jar';
export type {
  EducationRequirement,
  EmploymentType,
  JobCustomEmploymentType,
  JobCompany,
  JobCollectionChoiceList,
  JobCollectionChoiceQuery,
  JobCollectionFieldDefinition,
  ResolvedJobCollectionField,
  JobsListQuery,
  JobsSearchBody,
  JobsSimilarQuery,
  JobCapability,
  JobRetrieveQuery,
  JobCardListEnvelope,
  JobCardSearchEnvelope,
  CustomFieldValue,
  CustomFieldValues,
  CustomFilterValue,
  CustomFieldFilter,
  ObjectReferenceFilter,
  JobSort,
  OfficeLocation,
  PublicJob,
  PublicJobCard,
  RelatedSearch,
  RemoteOption,
  RemotePermit,
  RemoteTimezone,
  Seniority,
} from './types/jobs';
export type {
  AgencyClientAccess,
  AgencyClientCandidate,
  AgencyClientsListQuery,
  AgencyClientsSearchQuery,
  ClientCompanyLogo,
  RequestAgencyClientsBody,
  Alert,
  AlertBody,
  CreateAlertBody,
  Application,
  Assistant,
  ApplicationsListQuery,
  ApplyBody,
  Block,
  BlockStatus,
  BlockUserBody,
  BlockedUser,
  CandidateAvatar,
  CandidateEducation,
  CandidateExperience,
  CandidateLanguage,
  CandidateProfile,
  CandidateSkill,
  Conversation,
  ConversationArchive,
  ConversationDetail,
  ConversationRef,
  ConversationsListQuery,
  CreateEducationBody,
  CreateExperienceBody,
  EditMessageBody,
  FindExistingConversationQuery,
  HandleAvailability,
  Message,
  ModerationReport,
  NotificationPreference,
  MyCandidateProfileFieldValues,
  MyCompanyProfileFieldValues,
  ProfileFieldMedia,
  ProfileFieldValues,
  ProfileObjectReferenceSelectionWrite,
  ProfileObjectReferences,
  ItemVerification,
  MyItemVerification,
  ItemVerificationBadge,
  SubmitMyItemVerificationBody,
  ItemEmailDomainVerification,
  SubmitItemEmailDomainVerificationBody,
  ConfirmItemEmailDomainVerificationBody,
  ConfirmItemEmailDomainVerificationLinkBody,
  ReadReceipt,
  ReplaceProfileObjectReferencesBody,
  ReplyBody,
  ReportBody,
  Resume,
  ResumeUploadOptions,
  UpdateResumeBody,
  RecommendedJob,
  RecommendedJobsListQuery,
  SaveJobBody,
  SavedJob,
  SavedJobsListQuery,
  StartAboutApplicationBody,
  StartConversationBody,
  ThreadMessagesQuery,
  UnreadCount,
  UnsubscribeBody,
  UpdateApplicationFactsBody,
  UpdateCandidateProfileBody,
  UpdateEducationBody,
  UpdateExperienceBody,
  UpdateLanguagesBody,
  UpdateNotificationPreferenceBody,
  UpdatePasswordBody,
  UpdateProfileFieldValuesBody,
  UpdateSkillsBody,
  RequestEmailChangeBody,
  ConfirmEmailChangeBody,
} from './types/me';
// Employer self-service surface — `board.me.companies.*`.
export type {
  AddApplicantNoteBody,
  BulkMoveApplicantsBody,
  BulkRejectApplicantsBody,
  AcceptCompanyMemberInviteBody,
  ClaimableCompany,
  CompanyBillingPortalBody,
  CompanyBillingPortalSession,
  CompanyMember,
  CompanyMemberInvite,
  CompanyMemberInviteAcceptance,
  CompanyMembership,
  WorkEmailVerification,
  ConfirmWorkEmailBody,
  CreateCompanyBody,
  CreateCompanyMemberInviteBody,
  CreateEmployerJobBody,
  CreatePipelineStageBody,
  EmployerApplicant,
  EmployerBillingOption,
  EmployerBillingOptionsList,
  EmployerCheckout,
  EmployerCheckoutBody,
  EmployerCompany,
  EmployerCompanySearchQuery,
  EmployerJob,
  EmployerJobStat,
  EmployerJobStatsPoint,
  EmployerJobStatsTimeseriesQuery,
  EmployerProfileStats,
  EmployerProfileViewsPoint,
  EmployerProfileViewsTimeseriesQuery,
  EmployerJobsListQuery,
  EmployerJobSummary,
  EmployerPipeline,
  EmployerPipelineQuery,
  EmployerPipelineStage,
  EmployerPostingCapabilities,
  MoveApplicantStageBody,
  RecommendedTalent,
  RecommendedTalentListQuery,
  AddSourcedCandidateBody,
  ConvertSourcedCandidateBody,
  CreateTalentListBody,
  SourcedCandidate,
  TalentList,
  TalentListFilters,
  TalentListMember,
  TalentListMembersListEnvelope,
  TalentListMembersQuery,
  TalentListMembership,
  AddTalentListMemberBody,
  UpdateTalentListBody,
  ReorderPipelineStagesBody,
  SendWorkEmailBody,
  MembershipCheckoutBody,
  MembershipCheckoutSession,
  MembershipCheckoutSessionState,
  TalentAccess,
  TalentAccessCheckoutBody,
  TalentAccessCheckoutSession,
  TalentAccessCheckoutSessionState,
  TalentAccessClaim,
  TalentAccessClaimBody,
  TalentAccessUpgrade,
  TalentAccessUpgradeBody,
  TalentCandidateAccess,
  TalentUnlock,
  TalentUnlockBody,
  UpdateCompanyMemberRoleBody,
  UpdateEmployerCompanyBody,
  UpdateEmployerJobBody,
  UpdatePipelineStageBody,
} from './types/me';
export type {
  JobAlertAnchorJob,
  JobAlertClickInput,
  JobAlertClickReceipt,
  JobAlertConfirmation,
  JobAlertDeletePreferenceInput,
  JobAlertFiltersInput,
  JobAlertFrequency,
  JobAlertKind,
  JobAlertManageQuery,
  JobAlertManageResult,
  JobAlertManageState,
  JobAlertManageTokenInput,
  JobAlertPreference,
  JobAlertRemoteOption,
  JobAlertResendResult,
  JobAlertResubscribeResult,
  JobAlertStoredFilters,
  JobAlertSubscribeInput,
  JobAlertSubscription,
  JobAlertUnsubscribeInput,
  JobAlertUpdatePreferenceInput,
} from './types/job-alerts';
export type {
  CreateJobPostingInput,
  JobFieldFileResult,
  JobPostingBillingOptions,
  JobPostingBillingVerification,
  JobPostingCheckoutStatus,
  JobPostingLogoResult,
  JobPostingPlan,
  JobPostingResult,
} from './types/job-posting';
export type {
  CategoryListQuery,
  PlaceSuggestQuery,
  PlacesListQuery,
  PublicPlace,
  RemotePermitTaxonomyEntry,
  PublicTaxonomyTerm,
  TaxonomyGeo,
  TaxonomyListQuery,
  TaxonomyResolution,
} from './types/taxonomy';
export type {
  LocationResolveInput,
  LocationSearchQuery,
  PublicLocation,
} from './types/locations';
export type {
  CompanySuggestion,
  MarketSuggestion,
  SearchSuggestQuery,
  SearchSuggestType,
  SuggestResult,
  SuggestionItem,
  TermSuggestion,
} from './types/search';
export type {
  BoardSitemapBucketSummary,
  BoardSitemapIndex,
  SitemapEntriesEnvelope,
  SitemapEntriesQuery,
  SitemapEntry,
} from './types/sitemap';
export type {
  LocationSalaryDetail,
  LocationSkillsIndex,
  LocationTitlesIndex,
  SalaryCompany,
  SalaryDetailQuery,
  SalaryLocation,
  SalarySkill,
  SalaryTitle,
  SkillLocationSalary,
  SkillLocationsIndex,
  SkillSalaryDetail,
  TitleLocationSalary,
  TitleLocationsIndex,
  TitlePay,
  TitleSalaryDetail,
} from './types/salaries';

export type {
  PublicProfileFields,
  ProfileChoiceList,
  ProfileChoiceQuery,
  ProfileFieldEntity,
} from './types/profile-fields';

export type { AudienceAttribution } from './types/audience';
