import { writeSession } from '../storage';

import type { BoardClient, FetchOptions } from '../client';
import type { BoardAuthSession, BoardUser } from '../types/auth';
import type { ListEnvelope } from '../types/common';
import type { MarketingConsent } from '../types/marketing-consent';
import type {
  AddApplicantNoteBody,
  AgencyClientAccess,
  AgencyClientCandidate,
  AgencyClientsListQuery,
  AgencyClientsSearchQuery,
  Alert,
  AlertBody,
  CreateAlertBody,
  Application,
  ApplicationsListQuery,
  Assistant,
  Block,
  BlockStatus,
  BlockUserBody,
  BlockedUser,
  BulkMoveApplicantsBody,
  BulkRejectApplicantsBody,
  CandidateAvatar,
  CandidateEducation,
  CandidateExperience,
  CandidateLanguage,
  CandidateProfile,
  CandidateSkill,
  ClaimableCompany,
  ClientCompanyLogo,
  CompanyBillingPortalBody,
  CompanyBillingPortalSession,
  CompanyMembership,
  WorkEmailVerification,
  CompanyMember,
  CompanyMemberInvite,
  CompanyMemberInviteAcceptance,
  ConfirmEmailChangeBody,
  AcceptCompanyMemberInviteBody,
  ConfirmWorkEmailBody,
  Conversation,
  ConversationArchive,
  ConversationDetail,
  ConversationRef,
  ConversationsListQuery,
  CreateCompanyBody,
  CreateCompanyMemberInviteBody,
  CreateEducationBody,
  CreateEmployerJobBody,
  CreateExperienceBody,
  CreatePipelineStageBody,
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
  EmployerJobSummary,
  EmployerJobsListQuery,
  EmployerPipeline,
  EmployerPipelineQuery,
  EditMessageBody,
  FindExistingConversationQuery,
  HandleAvailability,
  Message,
  ModerationReport,
  MoveApplicantStageBody,
  NotificationPreference,
  MyCandidateProfileFieldValues,
  MyCompanyProfileFieldValues,
  ProfileFieldMedia,
  ItemVerification,
  MyItemVerification,
  ProfileObjectReferences,
  ReplaceProfileObjectReferencesBody,
  SubmitMyItemVerificationBody,
  ItemEmailDomainVerification,
  SubmitItemEmailDomainVerificationBody,
  ConfirmItemEmailDomainVerificationBody,
  ReadReceipt,
  ReorderPipelineStagesBody,
  ReplyBody,
  RecommendedJob,
  RecommendedJobsListQuery,
  RecommendedTalent,
  RecommendedTalentListQuery,
  AddSourcedCandidateBody,
  ConvertSourcedCandidateBody,
  CreateTalentListBody,
  SourcedCandidate,
  TalentList,
  TalentListMembersListEnvelope,
  TalentListMembersQuery,
  TalentListMembership,
  AddTalentListMemberBody,
  UpdateTalentListBody,
  RequestAgencyClientsBody,
  RequestEmailChangeBody,
  ReportBody,
  Resume,
  ResumeUploadOptions,
  UpdateResumeBody,
  SaveJobBody,
  SavedJob,
  SavedJobsListQuery,
  SendWorkEmailBody,
  StartAboutApplicationBody,
  StartConversationBody,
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
  ThreadMessagesQuery,
  UnreadCount,
  UnsubscribeBody,
  UpdateApplicationFactsBody,
  UpdateCandidateProfileBody,
  UpdateEducationBody,
  UpdateEmployerCompanyBody,
  UpdateEmployerJobBody,
  UpdateExperienceBody,
  UpdateLanguagesBody,
  UpdateCompanyMemberRoleBody,
  UpdateNotificationPreferenceBody,
  UpdatePasswordBody,
  UpdateProfileFieldValuesBody,
  UpdatePipelineStageBody,
  UpdateSkillsBody,
} from '../types/me';
import type {
  AccessCheckoutBody,
  AccessCheckoutSession,
  AccessCheckoutSessionState,
  AccessGrant,
  AccessPortalBody,
  AccessPortalSession,
} from '../types/paywall';
import type {
  ProfileChoiceList,
  ProfileChoiceQuery,
} from '../types/profile-fields';

export function meNamespace(client: BoardClient) {
  return {
    /**
     * Retrieve the authenticated board user.
     *
     * @example
     * const me = await board.me.retrieve();
     */
    // `query?: Record<string, never>` = no query params today; the slot
    // holds the locked (id, query?, options?) shape and widens to a real
    // query type without breaking callers when the API grows one.
    retrieve(query?: Record<string, never>, options?: FetchOptions) {
      return client.fetch<BoardUser>('/me', { ...options, query });
    },

    /**
     * Permanently delete my account and all dependent data on this board:
     * profile, profile field values and files, avatar and resume files,
     * collections, saved jobs and alerts; job applications with their
     * resumes, notes and activity; conversations and messages, including the
     * employer side; and shortlist and pipeline entries. Synchronous and
     * irreversible — resolves void once the cascade completes (204).
     *
     * @example
     * await board.me.delete();
     */
    delete(options?: FetchOptions) {
      return client.fetch<void>('/me', { ...options, method: 'DELETE' });
    },

    /**
     * Change my password. Requires the current password. Persists the
     * returned bearer pair (the server bumped `authVersion` and killed
     * every other session). Passwordless accounts get 400 `no_password`
     * — use `auth.forgotPassword` to set one.
     *
     * @example
     * await board.me.updatePassword({
     *   currentPassword: 'oldpass99',
     *   newPassword: 'newpass99',
     * });
     */
    async updatePassword(body: UpdatePasswordBody, options?: FetchOptions) {
      const session = await client.fetch<BoardAuthSession>('/me/password', {
        ...options,
        method: 'POST',
        body,
      });
      await writeSession(client.storage, session);
      return session;
    },

    /**
     * Request an email change. A verification link is mailed to the new
     * address; the email swaps only after `confirmEmailChange`.
     *
     * @example
     * await board.me.requestEmailChange({ email: 'new@example.com' });
     */
    requestEmailChange(body: RequestEmailChangeBody, options?: FetchOptions) {
      return client.fetch<void>('/me/email', {
        ...options,
        method: 'POST',
        body,
      });
    },

    /**
     * Confirm an email-change token (from the verification email) — no
     * session required. Resolves void (204).
     *
     * @example
     * await board.me.confirmEmailChange({ token });
     */
    confirmEmailChange(body: ConfirmEmailChangeBody, options?: FetchOptions) {
      return client.fetch<void>('/me/email/confirm', {
        ...options,
        method: 'POST',
        body,
      });
    },

    /**
     * Accept a company member invite. Session-gated — the signed-in
     * board user's email must match the invite. Returns the company
     * slug the caller now belongs to.
     *
     * @example
     * const { companySlug } = await board.me.acceptInvite({ token });
     */
    acceptInvite(body: AcceptCompanyMemberInviteBody, options?: FetchOptions) {
      return client.fetch<CompanyMemberInviteAcceptance>('/me/invites/accept', {
        ...options,
        method: 'POST',
        body,
      });
    },

    /**
     * The authenticated candidate's own account self-service.
     * `profile.*` is the lean profile singleton + its
     * experience / education / skills / languages collections + avatar.
     */
    profile: {
      /** List selectable records for an owner-editable catalog field, including private fields. */
      listObjectReferenceChoices(
        fieldKey: string,
        query?: ProfileChoiceQuery,
        options?: FetchOptions,
      ) {
        return client.fetch<ProfileChoiceList>(
          '/me/profile/object-references/choices',
          { ...options, query: { ...query, fieldKey } },
        );
      },
      /**
       * Retrieve my lean candidate profile.
       *
       * @example
       * const profile = await board.me.profile.retrieve();
       */
      retrieve(query?: Record<string, never>, options?: FetchOptions) {
        return client.fetch<CandidateProfile>('/me/profile', {
          ...options,
          query,
        });
      },

      /**
       * Update my candidate profile. Optional-field merge-patch — omitted
       * fields stay unchanged.
       *
       * @example
       * await board.me.profile.update({ headline: 'Staff Engineer' });
       */
      update(
        body: UpdateCandidateProfileBody,
        query?: Record<string, never>,
        options?: FetchOptions,
      ) {
        return client.fetch<CandidateProfile>('/me/profile', {
          ...options,
          method: 'PATCH',
          body,
          query,
        });
      },

      /**
       * Retrieve my profile custom-field definitions, current values, and the
       * saved files of upload fields (`customFieldMedia`).
       */
      retrieveCustomFields(options?: FetchOptions) {
        return client.fetch<MyCandidateProfileFieldValues>(
          '/me/profile/custom-fields',
          { ...options },
        );
      },

      /** Additively update my editable candidate profile custom fields. */
      updateCustomFields(
        body: UpdateProfileFieldValuesBody,
        options?: FetchOptions,
      ) {
        return client.fetch<MyCandidateProfileFieldValues>(
          '/me/profile/custom-fields',
          {
            ...options,
            method: 'PATCH',
            body,
          },
        );
      },

      /** Retrieve editable catalog references on my candidate profile. */
      retrieveObjectReferences(options?: FetchOptions) {
        return client.fetch<ProfileObjectReferences>(
          '/me/profile/object-references',
          options,
        );
      },

      /** Replace editable catalog references on my candidate profile. */
      updateObjectReferences(
        body: ReplaceProfileObjectReferencesBody,
        options?: FetchOptions,
      ) {
        return client.fetch<ProfileObjectReferences>(
          '/me/profile/object-references',
          { ...options, method: 'PUT', body },
        );
      },

      /**
       * List the items on my profile that can be verified (experience,
       * education and collection entries) with their status. Each row's
       * `nextStep` says which step the item allows now (an email check
       * can still be rate limited), and `emailCheck` is set while an
       * emailed code is waiting to be typed.
       *
       * @example
       * const { data } = await board.me.profile.listVerifications();
       * const canEmail = data.filter((item) => item.nextStep === 'email');
       */
      listVerifications(options?: FetchOptions) {
        return client.fetch<ListEnvelope<MyItemVerification>>(
          '/me/profile/verifications',
          options,
        );
      },

      /**
       * Ask the board team to verify one item on my profile. It becomes
       * `pending` until they decide.
       *
       * @example
       * await board.me.profile.submitVerification({
       *   itemKey: 'experience:abc123',
       * });
       */
      submitVerification(
        body: SubmitMyItemVerificationBody,
        options?: FetchOptions,
      ) {
        return client.fetch<ItemVerification>('/me/profile/verifications', {
          ...options,
          method: 'POST',
          body,
        });
      },

      /**
       * Start an email-domain check of one item on my profile: a 6-digit code
       * and a link go to an address at the item's domain (for example a work
       * email at a current employer's website domain). Confirm with
       * `confirmEmailDomainVerification` or `board.auth.verifyItemEmail`.
       * `sent` is false when an email for the item went out under a minute
       * ago and nothing new was sent.
       *
       * @example
       * const check = await board.me.profile.submitEmailDomainVerification({
       *   itemKey: 'experience:abc123',
       *   email: 'me@acme.com',
       * });
       */
      submitEmailDomainVerification(
        body: SubmitItemEmailDomainVerificationBody,
        options?: FetchOptions,
      ) {
        return client.fetch<ItemEmailDomainVerification>(
          '/me/profile/verifications/email-domain',
          { ...options, method: 'POST', body },
        );
      },

      /**
       * Confirm an email-domain check with the 6-digit code from the email.
       * Returns the item, now verified; the emailed link stops working.
       *
       * @example
       * await board.me.profile.confirmEmailDomainVerification({
       *   itemKey: 'experience:abc123',
       *   code: '123456',
       * });
       */
      confirmEmailDomainVerification(
        body: ConfirmItemEmailDomainVerificationBody,
        options?: FetchOptions,
      ) {
        return client.fetch<ItemVerification>(
          '/me/profile/verifications/email-domain/confirm',
          { ...options, method: 'POST', body },
        );
      },

      /**
       * Check whether a handle is available for me on this board (my own
       * current handle counts as available). Advisory — `update` re-checks.
       *
       * @example
       * const { available } = await board.me.profile.handleAvailable('jane');
       */
      handleAvailable(handle: string, options?: FetchOptions) {
        return client.fetch<HandleAvailability>(
          '/me/profile/handle-available',
          { ...options, query: { handle } },
        );
      },

      /** List my experience entries. */
      listExperience(options?: FetchOptions) {
        return client.fetch<ListEnvelope<CandidateExperience>>(
          '/me/profile/experience',
          options,
        );
      },
      /** Add an experience entry. */
      createExperience(body: CreateExperienceBody, options?: FetchOptions) {
        return client.fetch<CandidateExperience>('/me/profile/experience', {
          ...options,
          method: 'POST',
          body,
        });
      },
      /** Update an experience entry (merge-patch). */
      updateExperience(
        id: string,
        body: UpdateExperienceBody,
        options?: FetchOptions,
      ) {
        return client.fetch<CandidateExperience>(
          `/me/profile/experience/${encodeURIComponent(id)}`,
          { ...options, method: 'PATCH', body },
        );
      },
      /** Delete an experience entry. */
      deleteExperience(id: string, options?: FetchOptions) {
        return client.fetch<void>(
          `/me/profile/experience/${encodeURIComponent(id)}`,
          { ...options, method: 'DELETE' },
        );
      },

      /** List my education entries. */
      listEducation(options?: FetchOptions) {
        return client.fetch<ListEnvelope<CandidateEducation>>(
          '/me/profile/education',
          options,
        );
      },
      /** Add an education entry. */
      createEducation(body: CreateEducationBody, options?: FetchOptions) {
        return client.fetch<CandidateEducation>('/me/profile/education', {
          ...options,
          method: 'POST',
          body,
        });
      },
      /** Update an education entry (merge-patch). */
      updateEducation(
        id: string,
        body: UpdateEducationBody,
        options?: FetchOptions,
      ) {
        return client.fetch<CandidateEducation>(
          `/me/profile/education/${encodeURIComponent(id)}`,
          { ...options, method: 'PATCH', body },
        );
      },
      /** Delete an education entry. */
      deleteEducation(id: string, options?: FetchOptions) {
        return client.fetch<void>(
          `/me/profile/education/${encodeURIComponent(id)}`,
          { ...options, method: 'DELETE' },
        );
      },

      /** List my skills. */
      listSkills(options?: FetchOptions) {
        return client.fetch<ListEnvelope<CandidateSkill>>(
          '/me/profile/skills',
          options,
        );
      },
      /** Replace my skills with the provided ordered names. */
      updateSkills(body: UpdateSkillsBody, options?: FetchOptions) {
        return client.fetch<ListEnvelope<CandidateSkill>>(
          '/me/profile/skills',
          { ...options, method: 'PUT', body },
        );
      },

      /** List my languages. */
      listLanguages(options?: FetchOptions) {
        return client.fetch<ListEnvelope<CandidateLanguage>>(
          '/me/profile/languages',
          options,
        );
      },
      /** Replace my languages with the provided ordered set. */
      updateLanguages(body: UpdateLanguagesBody, options?: FetchOptions) {
        return client.fetch<ListEnvelope<CandidateLanguage>>(
          '/me/profile/languages',
          { ...options, method: 'PUT', body },
        );
      },

      /**
       * Upload my avatar (JPEG/PNG/WebP, ≤5 MB) via a single multipart POST.
       *
       * @example
       * await board.me.profile.uploadAvatar(file);
       */
      uploadAvatar(file: Blob, options?: FetchOptions) {
        const form = new FormData();
        form.append('file', file);
        return client.fetch<CandidateAvatar>('/me/profile/avatar', {
          ...options,
          method: 'POST',
          body: form,
        });
      },

      /**
       * Upload one file to an owner-editable `image_gallery` or `file` field
       * of my profile (up to 10 MB; galleries take JPEG, PNG, WebP or GIF).
       * The file is a draft until its `id` is saved to the field with
       * `updateCustomFields`, as the ordered list of file IDs.
       *
       * @example
       * const image = await board.me.profile.uploadCustomFieldFile('portfolio', file);
       * await board.me.profile.updateCustomFields({
       *   values: { portfolio: [...savedIds, image.id] },
       * });
       */
      uploadCustomFieldFile(
        fieldKey: string,
        file: Blob,
        options?: FetchOptions,
      ) {
        const form = new FormData();
        form.append('file', file);
        return client.fetch<ProfileFieldMedia>(
          `/me/profile/custom-fields/${encodeURIComponent(fieldKey)}/files`,
          { ...options, method: 'POST', body: form },
        );
      },
    },

    /**
     * Signed-in notification preferences + the anonymous email-link
     * unsubscribe branch.
     */
    notificationPreferences: {
      /** List every notification channel + its subscribed state. */
      retrieve(options?: FetchOptions) {
        return client.fetch<ListEnvelope<NotificationPreference>>(
          '/me/notification-preferences',
          options,
        );
      },
      /** Toggle one channel; returns the full updated set. */
      update(body: UpdateNotificationPreferenceBody, options?: FetchOptions) {
        return client.fetch<ListEnvelope<NotificationPreference>>(
          '/me/notification-preferences',
          { ...options, method: 'PUT', body },
        );
      },
      /**
       * Anonymous unsubscribe with the HMAC token from an email's
       * Unsubscribe link — no session. Call it from a button the person
       * taps, never when the link's page loads: mail scanners open every
       * link in a message. Resolves void on success (204).
       */
      unsubscribeWithToken(body: UnsubscribeBody, options?: FetchOptions) {
        return client.fetch<void>('/me/notification-preferences/unsubscribe', {
          ...options,
          method: 'POST',
          body,
        });
      },
    },

    /**
     * The authenticated board user's employer facet:
     * claiming/creating a company, the work-email verification state machine,
     * and editing the company profile. A board user becomes an employer by
     * claiming a company — the same identity can also be a candidate.
     */
    companies: {
      /** List selectable records for an approved company's owner-editable catalog field. */
      listObjectReferenceChoices(
        slug: string,
        fieldKey: string,
        query?: ProfileChoiceQuery,
        options?: FetchOptions,
      ) {
        return client.fetch<ProfileChoiceList>(
          `/me/companies/${encodeURIComponent(slug)}/object-references/choices`,
          { ...options, query: { ...query, fieldKey } },
        );
      },
      /** Retrieve editable catalog references for one of my companies. */
      retrieveObjectReferences(slug: string, options?: FetchOptions) {
        return client.fetch<ProfileObjectReferences>(
          `/me/companies/${encodeURIComponent(slug)}/object-references`,
          options,
        );
      },

      /** Replace editable catalog references for one of my companies. */
      updateObjectReferences(
        slug: string,
        body: ReplaceProfileObjectReferencesBody,
        options?: FetchOptions,
      ) {
        return client.fetch<ProfileObjectReferences>(
          `/me/companies/${encodeURIComponent(slug)}/object-references`,
          { ...options, method: 'PUT', body },
        );
      },

      /**
       * List the items on one of my companies that can be verified, with
       * their status and `nextStep`.
       */
      listVerifications(slug: string, options?: FetchOptions) {
        return client.fetch<ListEnvelope<MyItemVerification>>(
          `/me/companies/${encodeURIComponent(slug)}/verifications`,
          options,
        );
      },

      /** Ask the board team to verify one item on one of my companies. */
      submitVerification(
        slug: string,
        body: SubmitMyItemVerificationBody,
        options?: FetchOptions,
      ) {
        return client.fetch<ItemVerification>(
          `/me/companies/${encodeURIComponent(slug)}/verifications`,
          { ...options, method: 'POST', body },
        );
      },
      /**
       * Search companies on this board to claim.
       *
       * @example
       * const { data } = await board.me.companies.search({ q: 'acme' });
       */
      search(query: EmployerCompanySearchQuery, options?: FetchOptions) {
        return client.fetch<ListEnvelope<ClaimableCompany>>(
          '/me/companies/search',
          { ...options, query },
        );
      },

      /**
       * List my company memberships, each with its computed claim `status`.
       *
       * @example
       * const { data } = await board.me.companies.list();
       */
      list(options?: FetchOptions) {
        return client.fetch<ListEnvelope<CompanyMembership>>(
          '/me/companies',
          options,
        );
      },

      /**
       * Create (or adopt an existing same-domain) company and open a
       * membership. Returns the membership.
       *
       * @example
       * await board.me.companies.create({ name: 'Acme', website: 'acme.com' });
       */
      create(body: CreateCompanyBody, options?: FetchOptions) {
        return client.fetch<CompanyMembership>('/me/companies', {
          ...options,
          method: 'POST',
          body,
        });
      },

      /**
       * Claim an existing company by slug. Returns the membership with its
       * computed status (`approved` on email-domain match, else pending).
       *
       * @example
       * await board.me.companies.claim('acme');
       */
      claim(slug: string, options?: FetchOptions) {
        return client.fetch<CompanyMembership>(
          `/me/companies/${encodeURIComponent(slug)}/claim`,
          { ...options, method: 'POST' },
        );
      },

      /**
       * Cancel my pending claim on a company. Resolves void on success (204).
       *
       * @example
       * await board.me.companies.cancelClaim('acme');
       */
      cancelClaim(slug: string, options?: FetchOptions) {
        return client.fetch<void>(
          `/me/companies/${encodeURIComponent(slug)}/claim`,
          { ...options, method: 'DELETE' },
        );
      },

      /**
       * Retrieve my full editable company profile (summary, socials, logo,
       * description) — the read half of `update`, for pre-populating an edit
       * form. Requires an approved membership.
       *
       * @example
       * const company = await board.me.companies.retrieve('acme');
       */
      retrieve(slug: string, options?: FetchOptions) {
        return client.fetch<EmployerCompany>(
          `/me/companies/${encodeURIComponent(slug)}`,
          options,
        );
      },

      /**
       * Edit my company profile (merge-patch — omitted fields stay
       * unchanged). Requires an approved membership. Returns the company.
       *
       * @example
       * await board.me.companies.update('acme', { website: 'acme.io' });
       */
      update(
        slug: string,
        body: UpdateEmployerCompanyBody,
        options?: FetchOptions,
      ) {
        return client.fetch<EmployerCompany>(
          `/me/companies/${encodeURIComponent(slug)}`,
          { ...options, method: 'PATCH', body },
        );
      },

      /**
       * Retrieve profile custom fields for a company I belong to, with the
       * saved files of upload fields (`customFieldMedia`).
       */
      retrieveCustomFields(slug: string, options?: FetchOptions) {
        return client.fetch<MyCompanyProfileFieldValues>(
          `/me/companies/${encodeURIComponent(slug)}/custom-fields`,
          options,
        );
      },

      /** Additively update editable custom fields for a company I belong to. */
      updateCustomFields(
        slug: string,
        body: UpdateProfileFieldValuesBody,
        options?: FetchOptions,
      ) {
        return client.fetch<MyCompanyProfileFieldValues>(
          `/me/companies/${encodeURIComponent(slug)}/custom-fields`,
          { ...options, method: 'PATCH', body },
        );
      },

      /**
       * Upload one file to an owner-editable `image_gallery` or `file` field
       * of a company I belong to (up to 10 MB; galleries take JPEG, PNG, WebP
       * or GIF). The file is a draft until its `id` is saved to the field with
       * `updateCustomFields`, as the ordered list of file IDs.
       *
       * @example
       * const image = await board.me.companies.uploadCustomFieldFile('acme', 'office_photos', file);
       * await board.me.companies.updateCustomFields('acme', {
       *   values: { office_photos: [...savedIds, image.id] },
       * });
       */
      uploadCustomFieldFile(
        slug: string,
        fieldKey: string,
        file: Blob,
        options?: FetchOptions,
      ) {
        const form = new FormData();
        form.append('file', file);
        return client.fetch<ProfileFieldMedia>(
          `/me/companies/${encodeURIComponent(slug)}/custom-fields/${encodeURIComponent(fieldKey)}/files`,
          { ...options, method: 'POST', body: form },
        );
      },

      /**
       * Delete a company I admin, with its jobs. When the company has its own
       * website domain, backfill does not add it again. Resolves void on
       * success (204).
       *
       * @example
       * await board.me.companies.delete('acme');
       */
      delete(slug: string, options?: FetchOptions) {
        return client.fetch<void>(`/me/companies/${encodeURIComponent(slug)}`, {
          ...options,
          method: 'DELETE',
        });
      },

      /**
       * List approved members of a company I belong to.
       *
       * @example
       * const { data } = await board.me.companies.listMembers('acme');
       */
      listMembers(slug: string, options?: FetchOptions) {
        return client.fetch<ListEnvelope<CompanyMember>>(
          `/me/companies/${encodeURIComponent(slug)}/members`,
          options,
        );
      },

      /**
       * Set a member's role (`admin` | `member`). Admin-only. Demoting
       * the last admin is 409 `last_admin`. Resolves void (204).
       *
       * @example
       * await board.me.companies.updateMemberRole('acme', memberId, {
       *   role: 'admin',
       * });
       */
      updateMemberRole(
        slug: string,
        memberId: string,
        body: UpdateCompanyMemberRoleBody,
        options?: FetchOptions,
      ) {
        return client.fetch<void>(
          `/me/companies/${encodeURIComponent(
            slug,
          )}/members/${encodeURIComponent(memberId)}`,
          { ...options, method: 'PATCH', body },
        );
      },

      /**
       * Remove a member. Admin-only. Removing the last admin is 409
       * `last_admin`. Resolves void (204).
       *
       * @example
       * await board.me.companies.removeMember('acme', memberId);
       */
      removeMember(slug: string, memberId: string, options?: FetchOptions) {
        return client.fetch<void>(
          `/me/companies/${encodeURIComponent(
            slug,
          )}/members/${encodeURIComponent(memberId)}`,
          { ...options, method: 'DELETE' },
        );
      },

      /**
       * Leave a company I belong to. Leaving as the last admin is 409
       * `last_admin`. Resolves void (204).
       *
       * @example
       * await board.me.companies.leave('acme');
       */
      leave(slug: string, options?: FetchOptions) {
        return client.fetch<void>(
          `/me/companies/${encodeURIComponent(slug)}/membership`,
          { ...options, method: 'DELETE' },
        );
      },

      /**
       * Start embedded Stripe checkout that buys a public membership (or
       * employer_service) plan for a company I approved-manage. Returns the
       * connected-account mount kit: initialise Stripe.js with
       * `publishableKey` and `{ stripeAccount: stripeAccountId }`, then mount
       * `clientSecret`. The plan is granted to the company by webhook once the
       * session completes — poll `retrieveMembershipCheckout`, then re-read
       * the company or `board.employers.memberships.list()`. 404
       * `membership_plan_not_found` for a plan that is not a public priced
       * membership on this board; 409 `membership_seat_taken` when the company
       * already holds one (or has an invoice pending).
       *
       * By default every completed checkout redirects to `returnPath`. Pass
       * `redirectOnCompletion: 'if_required'` to keep a card buyer on the page:
       * Stripe.js calls `onComplete` instead, and only a payment method that
       * needs a redirect returns to `returnPath`.
       *
       * @example
       * const kit = await board.me.companies.startMembershipCheckout('acme', {
       *   planId,
       *   returnPath: '/memberships',
       *   colorMode: 'light',
       *   redirectOnCompletion: 'if_required',
       * });
       */
      startMembershipCheckout(
        slug: string,
        body: MembershipCheckoutBody,
        options?: FetchOptions,
      ) {
        return client.fetch<MembershipCheckoutSession>(
          `/me/companies/${encodeURIComponent(slug)}/membership/checkout`,
          { ...options, method: 'POST', body },
        );
      },

      /**
       * Poll a membership checkout session started for this company: `open`
       * (re-mountable via `clientSecret`), `complete`, or `expired`. A
       * `complete` session carries `paymentStatus`: `processing` means a
       * delayed payment (bank debit or transfer) has not cleared, so the
       * membership starts only once it does, usually within a few business
       * days. Stop polling and tell the buyer; read the session again later
       * (for example on their next visit) to see whether it cleared or
       * failed. `failed` means the payment did
       * not go through: no membership was started, and the buyer can start a
       * new checkout. A session minted for another company is 404
       * `paywall_invalid_checkout_session`.
       *
       * @example
       * const s = await board.me.companies.retrieveMembershipCheckout('acme', kit.sessionId);
       * if (s.paymentStatus === 'processing') renderPaymentProcessing();
       */
      retrieveMembershipCheckout(
        slug: string,
        sessionId: string,
        options?: FetchOptions,
      ) {
        return client.fetch<MembershipCheckoutSessionState>(
          `/me/companies/${encodeURIComponent(
            slug,
          )}/membership/checkout/${encodeURIComponent(sessionId)}`,
          options,
        );
      },

      /**
       * List pending member invites for a company I belong to.
       *
       * @example
       * const { data } = await board.me.companies.listInvites('acme');
       */
      listInvites(slug: string, options?: FetchOptions) {
        return client.fetch<ListEnvelope<CompanyMemberInvite>>(
          `/me/companies/${encodeURIComponent(slug)}/invites`,
          options,
        );
      },

      /**
       * Invite an email to join a company I admin. Returns the pending
       * invite. Duplicate members/invites are 400
       * `already_member` / `already_invited`.
       *
       * @example
       * await board.me.companies.createInvite('acme', {
       *   email: 'ada@acme.test',
       * });
       */
      createInvite(
        slug: string,
        body: CreateCompanyMemberInviteBody,
        options?: FetchOptions,
      ) {
        return client.fetch<CompanyMemberInvite>(
          `/me/companies/${encodeURIComponent(slug)}/invites`,
          { ...options, method: 'POST', body },
        );
      },

      /**
       * Revoke a pending invite. Admin-only. Resolves void (204).
       *
       * @example
       * await board.me.companies.revokeInvite('acme', inviteId);
       */
      revokeInvite(slug: string, inviteId: string, options?: FetchOptions) {
        return client.fetch<void>(
          `/me/companies/${encodeURIComponent(
            slug,
          )}/invites/${encodeURIComponent(inviteId)}`,
          { ...options, method: 'DELETE' },
        );
      },

      /**
       * Upload + attach my company logo (JPEG/PNG/WebP/GIF, ≤2 MB) via a single
       * multipart POST. Requires an approved membership. Returns the updated
       * company with its new `logoUrl`.
       *
       * @example
       * const company = await board.me.companies.uploadLogo('acme', file);
       */
      uploadLogo(slug: string, file: Blob, options?: FetchOptions) {
        const form = new FormData();
        form.append('file', file);
        return client.fetch<EmployerCompany>(
          `/me/companies/${encodeURIComponent(slug)}/logo`,
          { ...options, method: 'POST', body: form },
        );
      },

      /** Client company authorizations for an approved recruitment agency. */
      clients: {
        /** List authorized and requested client companies for this agency. */
        list(
          slug: string,
          query?: AgencyClientsListQuery,
          options?: FetchOptions,
        ) {
          return client.fetch<ListEnvelope<AgencyClientAccess>>(
            `/me/companies/${encodeURIComponent(slug)}/clients`,
            { ...options, query },
          );
        },

        /** Search board companies an agency can request or post for. */
        search(
          slug: string,
          query: AgencyClientsSearchQuery,
          options?: FetchOptions,
        ) {
          return client.fetch<ListEnvelope<AgencyClientCandidate>>(
            `/me/companies/${encodeURIComponent(slug)}/clients/search`,
            { ...options, query },
          );
        },

        /** Upload a staged logo for a proposed or new client company (JPEG/PNG/WebP/GIF, ≤2 MB). */
        uploadLogo(slug: string, file: Blob, options?: FetchOptions) {
          const form = new FormData();
          form.append('file', file);
          return client.fetch<ClientCompanyLogo>(
            `/me/companies/${encodeURIComponent(slug)}/clients/logo`,
            { ...options, method: 'POST', body: form },
          );
        },

        /** Request posting access for existing companies and/or propose new client companies. */
        request(
          slug: string,
          body: RequestAgencyClientsBody,
          options?: FetchOptions,
        ) {
          return client.fetch<ListEnvelope<AgencyClientAccess>>(
            `/me/companies/${encodeURIComponent(slug)}/clients/requests`,
            { ...options, method: 'POST', body },
          );
        },

        /** Cancel a pending client access request owned by this agency. */
        cancelRequest(slug: string, accessId: string, options?: FetchOptions) {
          return client.fetch<void>(
            `/me/companies/${encodeURIComponent(slug)}/clients/requests/${encodeURIComponent(accessId)}`,
            { ...options, method: 'DELETE' },
          );
        },
      },

      /** The work-email verification state machine for a pending claim. */
      workEmail: {
        /**
         * Email a 24h verification link to a work email for my pending claim.
         * Returns the membership with the work email recorded.
         *
         * @example
         * await board.me.companies.workEmail.verify('acme', {
         *   workEmail: 'me@acme.com',
         * });
         */
        verify(slug: string, body: SendWorkEmailBody, options?: FetchOptions) {
          return client.fetch<CompanyMembership>(
            `/me/companies/${encodeURIComponent(slug)}/work-email/verify`,
            { ...options, method: 'POST', body },
          );
        },

        /**
         * Confirm a verification token (from the email link) — no session
         * required, the token IS the authorization. Returns the membership in
         * its new state.
         *
         * @deprecated Use `board.auth.verifyWorkEmail({ token })`. `slug` is
         * ignored by the server — the token alone identifies the membership,
         * and a caller following an email link has no slug to supply.
         *
         * @example
         * await board.me.companies.workEmail.confirm('acme', { token });
         */
        confirm(
          slug: string,
          body: ConfirmWorkEmailBody,
          options?: FetchOptions,
        ) {
          return client.fetch<WorkEmailVerification>(
            `/me/companies/${encodeURIComponent(slug)}/work-email/confirm`,
            { ...options, method: 'POST', body },
          );
        },
      },

      /**
       * Manage the jobs of a company I am an approved member of . Every method is scoped to the company `slug`. New jobs are
       * created as held drafts — publishing is `publish` (within a live paid
       * window) or the paid-post checkout flow.
       */
      jobs: {
        /**
         * List a company's jobs (all statuses), newest first. Each job
         * carries `paymentProcessing`, `true` while the employer's bank debit
         * or transfer for it has not cleared: the job stays a `draft` until it
         * does, so label it "payment processing" rather than "draft".
         *
         * @example
         * const { data } = await board.me.companies.jobs.list('acme');
         * const label = data[0]?.paymentProcessing ? 'Payment processing' : data[0]?.status;
         */
        list(
          slug: string,
          query?: EmployerJobsListQuery,
          options?: FetchOptions,
        ) {
          return client.fetch<ListEnvelope<EmployerJobSummary>>(
            `/me/companies/${encodeURIComponent(slug)}/jobs`,
            { ...options, query },
          );
        },

        /**
         * Retrieve one of my company's jobs (any status), fully enriched.
         * `paymentProcessing` is `true` while the employer's bank debit or
         * transfer for the job has not cleared: the job stays a `draft` until
         * it does (usually a few business days) and a new `checkout` is
         * refused meanwhile, so show "payment processing" rather than an
         * unpaid draft.
         *
         * @example
         * const job = await board.me.companies.jobs.retrieve('acme', jobId);
         * if (job.paymentProcessing) renderPaymentProcessing();
         */
        retrieve(slug: string, id: string, options?: FetchOptions) {
          return client.fetch<EmployerJob>(
            `/me/companies/${encodeURIComponent(
              slug,
            )}/jobs/${encodeURIComponent(id)}`,
            options,
          );
        },

        /**
         * Create a job as a held draft. Returns the created job.
         * `remoteOption` is required. A `salaryMin` or `salaryMax` needs both
         * `salaryCurrency` and `salaryTimeframe`.
         *
         * @example
         * await board.me.companies.jobs.create('acme', {
         *   title: 'Staff Engineer',
         *   description: '…',
         *   applicationUrl: 'https://acme.com/apply',
         *   remoteOption: 'remote',
         *   remotePermits: [{ type: 'worldwide', value: 'worldwide' }],
         *   salaryMin: 150000,
         *   salaryCurrency: 'USD',
         *   salaryTimeframe: 'per_year',
         * });
         */
        create(
          slug: string,
          body: CreateEmployerJobBody,
          options?: FetchOptions,
        ) {
          return client.fetch<EmployerJob>(
            `/me/companies/${encodeURIComponent(slug)}/jobs`,
            { ...options, method: 'POST', body },
          );
        },

        /**
         * Edit a job (merge-patch — omitted fields stay unchanged). Returns the
         * updated job.
         *
         * @example
         * await board.me.companies.jobs.update('acme', jobId, {
         *   salaryMax: 220000,
         * });
         */
        update(
          slug: string,
          id: string,
          body: UpdateEmployerJobBody,
          options?: FetchOptions,
        ) {
          return client.fetch<EmployerJob>(
            `/me/companies/${encodeURIComponent(
              slug,
            )}/jobs/${encodeURIComponent(id)}`,
            { ...options, method: 'PATCH', body },
          );
        },

        /**
         * Delete a job (cascade). Resolves void on success (204).
         *
         * @example
         * await board.me.companies.jobs.delete('acme', jobId);
         */
        delete(slug: string, id: string, options?: FetchOptions) {
          return client.fetch<void>(
            `/me/companies/${encodeURIComponent(
              slug,
            )}/jobs/${encodeURIComponent(id)}`,
            { ...options, method: 'DELETE' },
          );
        },

        /**
         * Publish a job that is still inside its paid window (republish — a held
         * draft or expired job must instead pay via checkout). Returns the
         * updated job.
         *
         * @example
         * await board.me.companies.jobs.publish('acme', jobId);
         */
        publish(slug: string, id: string, options?: FetchOptions) {
          return client.fetch<EmployerJob>(
            `/me/companies/${encodeURIComponent(
              slug,
            )}/jobs/${encodeURIComponent(id)}/publish`,
            { ...options, method: 'POST' },
          );
        },

        /**
         * Unpublish a job (back to draft; the paid window is preserved). Returns
         * the updated job.
         *
         * @example
         * await board.me.companies.jobs.unpublish('acme', jobId);
         */
        unpublish(slug: string, id: string, options?: FetchOptions) {
          return client.fetch<EmployerJob>(
            `/me/companies/${encodeURIComponent(
              slug,
            )}/jobs/${encodeURIComponent(id)}/unpublish`,
            { ...options, method: 'POST' },
          );
        },

        /**
         * Pay for / publish a held draft. Select billing: a paid plan
         * returns `{ status: 'checkout', checkoutUrl }` (send the buyer there;
         * the webhook publishes on payment); a free plan publishes immediately
         * (`status: 'published'`) unless the board requires free-job approval
         * (`status: 'pending_approval'`); bundle, subscription, and member-credit
         * posts always publish immediately; an invoice plan emails a Stripe
         * invoice (`status: 'invoice_sent'`) or holds an on-issue post for
         * approval.
         *
         * @example
         * const r = await board.me.companies.jobs.checkout('acme', jobId, {
         *   billing: { type: 'new', planId },
         * });
         * if (r.status === 'checkout') location.href = r.checkoutUrl!;
         * if (r.status === 'pending_approval') showAwaitingReview(r.jobId);
         */
        checkout(
          slug: string,
          id: string,
          body: EmployerCheckoutBody,
          options?: FetchOptions,
        ) {
          return client.fetch<EmployerCheckout>(
            `/me/companies/${encodeURIComponent(
              slug,
            )}/jobs/${encodeURIComponent(id)}/checkout`,
            { ...options, method: 'POST', body },
          );
        },
      },

      /**
       * My reusable billing options for a company — active subscription slots +
       * remaining pre-purchased (bundle) order slots, the options a held draft
       * can be published with at no new charge (the checkout `billing.type:
       * 'order' | 'subscription'`). `capabilities` says whether the company
       * can post at all (`canPost`), so a form can show a members-only gate
       * before the job is written.
       */
      billingOptions: {
        /**
         * List my reusable billing options for the company.
         *
         * @example
         * const { data } = await board.me.companies.billingOptions.list('acme');
         */
        list(slug: string, options?: FetchOptions) {
          return client.fetch<EmployerBillingOptionsList>(
            `/me/companies/${encodeURIComponent(slug)}/billing-options`,
            options,
          );
        },
      },

      /**
       * Stripe Customer Portal for a company I am an approved member of.
       * Surfaces every subscription on the company's Stripe customer (job
       * posting + talent access). Not a talent-access portal — candidate
       * `me.access.portal` is a different buyer.
       */
      billingPortal: {
        /**
         * Mint a Stripe Customer Portal session. Optional `returnPath` is
         * resolved against the board origin.
         *
         * @example
         * const { url } = await board.me.companies.billingPortal.create('acme', {
         *   returnPath: '/employers/billing',
         * });
         */
        create(
          slug: string,
          body?: CompanyBillingPortalBody,
          options?: FetchOptions,
        ) {
          return client.fetch<CompanyBillingPortalSession>(
            `/me/companies/${encodeURIComponent(slug)}/billing-portal`,
            { ...options, method: 'POST', body },
          );
        },
      },

      /**
       * The read-only reporting funnel that backs the hosted employer jobs
       * table: per-job views / apply clicks / native applications,
       * plus a daily views+apply-clicks time-series for a chart. Membership-
       * scoped; never cached. Analytics degrade to zeroes when reporting data
       * is temporarily unavailable, so a `0` means
       * "no activity" OR "analytics briefly unavailable".
       */
      jobStats: {
        /**
         * Per-job stats across ALL of a company's jobs, one row per job.
         *
         * @example
         * const { data } = await board.me.companies.jobStats.retrieve('acme');
         * for (const s of data) {
         *   console.log(s.jobId, s.views, s.applyClicks, s.applications);
         * }
         */
        retrieve(slug: string, options?: FetchOptions) {
          return client.fetch<ListEnvelope<EmployerJobStat>>(
            `/me/companies/${encodeURIComponent(slug)}/job-stats`,
            options,
          );
        },

        /**
         * Daily buckets of views + apply clicks aggregated across the
         * company's jobs, to power a chart. Zero-filled over `[since, until]`
         * (default: last 30 days), ascending by date.
         *
         * @example
         * const { data } = await board.me.companies.jobStats.timeseries('acme', {
         *   since: '2026-06-01T00:00:00Z',
         * });
         */
        timeseries(
          slug: string,
          query?: EmployerJobStatsTimeseriesQuery,
          options?: FetchOptions,
        ) {
          return client.fetch<ListEnvelope<EmployerJobStatsPoint>>(
            `/me/companies/${encodeURIComponent(slug)}/job-stats/timeseries`,
            { ...options, query },
          );
        },
      },

      /**
       * Company-profile page views for the employer dashboard's
       * "profile views" metric — visits to the company profile page ITSELF
       * (`/companies/{slug}`, tab subpaths and bots excluded), NOT job details.
       * Membership-scoped; never cached; degrades to `0` / an empty series on
       * an analytics outage.
       */
      profileStats: {
        /**
         * Total company-profile-page views over the all-time window.
         *
         * @example
         * const { profileViews } =
         *   await board.me.companies.profileStats.retrieve('acme');
         */
        retrieve(slug: string, options?: FetchOptions) {
          return client.fetch<EmployerProfileStats>(
            `/me/companies/${encodeURIComponent(slug)}/profile-stats`,
            options,
          );
        },

        /**
         * Daily company-profile-page views, to power a sparkline. Zero-filled
         * over `[since, until]` (default: last 30 days), ascending by date.
         *
         * @example
         * const { data } = await board.me.companies.profileStats.timeseries(
         *   'acme',
         *   { since: '2026-06-01T00:00:00Z' },
         * );
         */
        timeseries(
          slug: string,
          query?: EmployerProfileViewsTimeseriesQuery,
          options?: FetchOptions,
        ) {
          return client.fetch<ListEnvelope<EmployerProfileViewsPoint>>(
            `/me/companies/${encodeURIComponent(
              slug,
            )}/profile-stats/timeseries`,
            { ...options, query },
          );
        },
      },

      /**
       * Candidates who fit a job this company posted and who have NOT applied
       * to it, best match first. A sourcing surface, not a
       * screening one: applicants are excluded because they belong to the
       * pipeline above, order IS the ranking, and no rank, score, band, or
       * ranker identity is exposed — `reasons` and a coarse `strength` band
       * are reserved so they can land later as minor additions.
       *
       * Each item embeds the same `talent_directory_entry` card the public
       * directory emits, so existing rendering works unchanged. Only
       * candidates who chose to be discoverable appear, and one who set their
       * job-search status to `not_looking` never does. The list is a bounded
       * top slice rather than everyone who matched, so expect it to be short.
       * An empty `data` is not a relevance signal, and it can arrive
       * mid-pagination — follow `hasMore`/`nextCursor` rather than stopping
       * at the first empty page. A draft job raises
       * `job_not_published` rather than returning an empty list.
       *
       * @example
       * const { data } = await board.me.companies.recommendedTalent.list(
       *   'acme',
       *   { job: jobId, limit: 20 },
       * );
       */
      recommendedTalent: {
        list(
          slug: string,
          query: RecommendedTalentListQuery,
          options?: FetchOptions,
        ) {
          return client.fetch<ListEnvelope<RecommendedTalent>>(
            `/me/companies/${encodeURIComponent(slug)}/recommended-talent`,
            { ...options, query },
          );
        },
      },

      /**
       * Company-owned saved searches over the talent directory. Each holds
       * named filters and saved people (`members`), with no size limit.
       * Approved members share the same lists. Optional `job` links a list
       * to one company job, and a job has at most one list; pass
       * `job: null` on update to unlink. Saving to a linked list is how a
       * sourced candidate is shortlisted onto the job, and removing takes
       * them off while they are still at Shortlisted, so the list and the
       * job agree. Linking a list shortlists everyone saved to it, saves the
       * sourced people already on the job, and folds in the job's previous
       * list. Unlinking changes neither side.
       */
      talentLists: {
        /**
         * List talent lists for a company I am an approved member of.
         *
         * @example
         * const { data } = await board.me.companies.talentLists.list('acme');
         */
        list(slug: string, options?: FetchOptions) {
          return client.fetch<ListEnvelope<TalentList>>(
            `/me/companies/${encodeURIComponent(slug)}/talent-lists`,
            options,
          );
        },
        /**
         * Create a talent list. `filters` reuse the frozen `/talent` query.
         *
         * @example
         * const list = await board.me.companies.talentLists.create('acme', {
         *   name: 'Berlin React',
         *   filters: { skill: 'react', sort: 'newest' },
         *   job: jobId,
         * });
         */
        create(
          slug: string,
          body: CreateTalentListBody,
          options?: FetchOptions,
        ) {
          return client.fetch<TalentList>(
            `/me/companies/${encodeURIComponent(slug)}/talent-lists`,
            { ...options, method: 'POST', body },
          );
        },
        /**
         * Merge-patch a talent list. Pass `job: null` to unbind it from a job.
         */
        update(
          slug: string,
          listId: string,
          body: UpdateTalentListBody,
          options?: FetchOptions,
        ) {
          return client.fetch<TalentList>(
            `/me/companies/${encodeURIComponent(
              slug,
            )}/talent-lists/${encodeURIComponent(listId)}`,
            { ...options, method: 'PATCH', body },
          );
        },
        /**
         * Delete a talent list and the people saved to it. Job pipelines and
         * sourced membership are unaffected.
         */
        remove(slug: string, listId: string, options?: FetchOptions) {
          return client.fetch<void>(
            `/me/companies/${encodeURIComponent(
              slug,
            )}/talent-lists/${encodeURIComponent(listId)}`,
            { ...options, method: 'DELETE' },
          );
        },
        /**
         * The talent lists of a company one candidate is saved to — for
         * showing which lists a Save control has ticked.
         *
         * @example
         * const { data } = await board.me.companies.talentLists.memberships(
         *   'acme',
         *   { candidate: candidateId },
         * );
         * const saved = new Set(data.map((m) => m.listId));
         */
        memberships(
          slug: string,
          query: { candidate: string },
          options?: FetchOptions,
        ) {
          return client.fetch<ListEnvelope<TalentListMembership>>(
            `/me/companies/${encodeURIComponent(slug)}/talent-list-memberships`,
            { ...options, query },
          );
        },
        /**
         * People saved to a talent list. A list has no size limit.
         */
        members: {
          /**
           * List the people saved to a list as directory cards, in the
           * public directory's order: best match first with a keyword
           * (`q`), otherwise by `sort` or the directory's default order. A
           * save or removal shows here within seconds; `memberCount` is
           * immediate. Cards are redacted as in the
           * public directory when the board sells profile unlocks, except
           * for candidates the company has unlocked. Runs the public
           * talent directory search, with the same filters, restricted to
           * the saved people, so a "Saved" view can combine with the
           * list's filters. Blocked, hidden and deactivated
           * candidates are omitted. `total` counts every visible saved
           * person; `count` counts the ones the filters keep.
           *
           * @example
           * const { data, total } =
           *   await board.me.companies.talentLists.members.list(
           *     'acme',
           *     listId,
           *     { skill: 'react' },
           *   );
           */
          list(
            slug: string,
            listId: string,
            query?: TalentListMembersQuery,
            options?: FetchOptions,
          ) {
            return client.fetch<TalentListMembersListEnvelope>(
              `/me/companies/${encodeURIComponent(
                slug,
              )}/talent-lists/${encodeURIComponent(listId)}/members`,
              { ...options, query },
            );
          },
          /**
           * Save a candidate to a list. Idempotent: saving someone already
           * on it returns `created: false`. When the list is linked to a
           * job, the candidate is also shortlisted onto that job unless they
           * already have a pipeline row there; this is the way to shortlist
           * a sourced candidate. Lists have no size limit, so
           * `talent_list_full` is never raised.
           *
           * @example
           * await board.me.companies.talentLists.members.add('acme', listId, {
           *   candidateBoardUserId: candidateId,
           * });
           */
          add(
            slug: string,
            listId: string,
            body: AddTalentListMemberBody,
            options?: FetchOptions,
          ) {
            return client.fetch<{
              id: string;
              object: 'talent_list_member';
              created: boolean;
            }>(
              `/me/companies/${encodeURIComponent(
                slug,
              )}/talent-lists/${encodeURIComponent(listId)}/members`,
              { ...options, method: 'POST', body },
            );
          },
          /**
           * Remove a candidate from a list. Idempotent. On a list linked to
           * a job, also removes their pipeline row on that job while it is a
           * sourced row still at Shortlisted; anyone further along, or who
           * applied, keeps it (end that with a rejection). An unlinked list
           * changes no pipeline.
           */
          remove(
            slug: string,
            listId: string,
            candidateBoardUserId: string,
            options?: FetchOptions,
          ) {
            return client.fetch<void>(
              `/me/companies/${encodeURIComponent(
                slug,
              )}/talent-lists/${encodeURIComponent(
                listId,
              )}/members/${encodeURIComponent(candidateBoardUserId)}`,
              { ...options, method: 'DELETE' },
            );
          },
        },
      },

      /**
       * Per-job sourced membership — the unstaged kanban rail.
       *
       * @deprecated A job's sourced people are the people saved to its
       * talent list. Use `talentLists.members` on the list whose `jobId` is
       * the job: `add` shortlists, `remove` takes them off, and `list` with
       * `stage` reads pipeline columns. `add` and `remove` here forward to
       * those calls.
       */
      sourcedCandidates: {
        /**
         * List sourced candidates still on the rail for a job. Anyone who
         * already has a pipeline application for that job is omitted.
         *
         * @deprecated Use `talentLists.members.list` on the job's talent
         * list.
         *
         * @example
         * const { data } = await board.me.companies.sourcedCandidates.list(
         *   'acme',
         *   { job: jobId },
         * );
         */
        list(slug: string, query: { job: string }, options?: FetchOptions) {
          return client.fetch<ListEnvelope<SourcedCandidate>>(
            `/me/companies/${encodeURIComponent(slug)}/sourced-candidates`,
            { ...options, query },
          );
        },
        /**
         * Save a candidate onto a job's sourced rail. Idempotent: a second
         * add for the same pair returns `created: false`. Saves them to the
         * job's talent list (created, named after the job, when it has
         * none) and shortlists them onto the job.
         *
         * @deprecated Use `talentLists.members.add` on the job's talent
         * list.
         *
         * @example
         * const saved = await board.me.companies.sourcedCandidates.add(
         *   'acme',
         *   { job: jobId, candidateBoardUserId: candidateId },
         * );
         */
        add(
          slug: string,
          body: AddSourcedCandidateBody,
          options?: FetchOptions,
        ) {
          return client.fetch<{
            id: string;
            object: 'sourced_candidate';
            created: boolean;
          }>(`/me/companies/${encodeURIComponent(slug)}/sourced-candidates`, {
            ...options,
            method: 'POST',
            body,
          });
        },
        /**
         * Remove a sourced membership: the candidate leaves the job's talent
         * list, and their pipeline row on the job goes too while it is a
         * sourced row still at Shortlisted.
         *
         * @deprecated Use `talentLists.members.remove` on the job's talent
         * list.
         */
        remove(slug: string, sourcedId: string, options?: FetchOptions) {
          return client.fetch<void>(
            `/me/companies/${encodeURIComponent(
              slug,
            )}/sourced-candidates/${encodeURIComponent(sourcedId)}`,
            { ...options, method: 'DELETE' },
          );
        },
        /**
         * Convert a sourced candidate into the job pipeline. Writes
         * `source: 'sourced'` so the candidate does not see the application
         * until they apply themselves. `stage: 'applied'` aliases to
         * `review`. A board without a native pipeline raises
         * `sourced_convert_unavailable` (409).
         *
         * @deprecated Saving to the job's talent list already shortlists
         * the candidate; move them on the pipeline from there.
         *
         * @example
         * const result = await board.me.companies.sourcedCandidates.convert(
         *   'acme',
         *   sourcedId,
         *   { stage: 'review' },
         * );
         */
        convert(
          slug: string,
          sourcedId: string,
          body: ConvertSourcedCandidateBody,
          options?: FetchOptions,
        ) {
          return client.fetch<{
            id: string;
            object: 'application';
            created: boolean;
          }>(
            `/me/companies/${encodeURIComponent(
              slug,
            )}/sourced-candidates/${encodeURIComponent(sourcedId)}/convert`,
            { ...options, method: 'POST', body },
          );
        },
      },

      /**
       * The applicant pipeline (ATS) for a company I am an approved member of
       * Reads return the full pipeline (job
       * header + stage rail + applicants with timelines); the move/reject/note
       * writes resolve void — re-read the pipeline for fresh state, mirroring
       * the hosted portal's single reactive query.
       */
      applicants: {
        /**
         * Read a job's applicant pipeline: its header, stage rail, and one page
         * of applicants, newest first (candidate snapshot, signed resume URL,
         * activity timeline). `query.job` is required; `query.stage` filters to
         * one stage. A page holds up to `query.limit` applicants (default
         * 2000); when `hasMore` is true, pass `nextCursor` as `query.cursor`.
         *
         * @example
         * const pipeline = await board.me.companies.applicants.list('acme', {
         *   job: jobId,
         * });
         */
        list(
          slug: string,
          query: EmployerPipelineQuery,
          options?: FetchOptions,
        ) {
          return client.fetch<EmployerPipeline>(
            `/me/companies/${encodeURIComponent(slug)}/applicants`,
            { ...options, query },
          );
        },

        /**
         * Move one applicant to a visible stage of its job's pipeline. Resolves
         * void on success (204).
         *
         * @example
         * await board.me.companies.applicants.move('acme', applicationId, {
         *   stageId,
         * });
         */
        move(
          slug: string,
          applicationId: string,
          body: MoveApplicantStageBody,
          options?: FetchOptions,
        ) {
          return client.fetch<void>(
            `/me/companies/${encodeURIComponent(
              slug,
            )}/applicants/${encodeURIComponent(applicationId)}/stage`,
            { ...options, method: 'PATCH', body },
          );
        },

        /**
         * Move many applicants of one job to a visible stage atomically.
         * Resolves void on success (204).
         *
         * @example
         * await board.me.companies.applicants.bulkMove('acme', {
         *   applicationIds, stageId,
         * });
         */
        bulkMove(
          slug: string,
          body: BulkMoveApplicantsBody,
          options?: FetchOptions,
        ) {
          return client.fetch<void>(
            `/me/companies/${encodeURIComponent(slug)}/applicants/bulk/move`,
            { ...options, method: 'POST', body },
          );
        },

        /**
         * Reject many applicants of one job atomically (move to the rejected
         * stage). Resolves void on success (204).
         *
         * @example
         * await board.me.companies.applicants.bulkReject('acme', {
         *   applicationIds,
         * });
         */
        bulkReject(
          slug: string,
          body: BulkRejectApplicantsBody,
          options?: FetchOptions,
        ) {
          return client.fetch<void>(
            `/me/companies/${encodeURIComponent(slug)}/applicants/bulk/reject`,
            { ...options, method: 'POST', body },
          );
        },

        /**
         * Append a company-private note to an applicant (it surfaces in the
         * applicant timeline). Resolves void on success (204).
         *
         * @example
         * await board.me.companies.applicants.addNote('acme', applicationId, {
         *   body: 'Strong candidate.',
         * });
         */
        addNote(
          slug: string,
          applicationId: string,
          body: AddApplicantNoteBody,
          options?: FetchOptions,
        ) {
          return client.fetch<void>(
            `/me/companies/${encodeURIComponent(
              slug,
            )}/applicants/${encodeURIComponent(applicationId)}/notes`,
            { ...options, method: 'POST', body },
          );
        },
      },

      /**
       * The pipeline stage rail (ATS) for a company I am an approved member of.
       * Every write resolves void (the backing portal mutations return void) —
       * re-read the pipeline via `applicants.list` for the fresh stage rail.
       */
      pipelineStages: {
        /**
         * Add a custom stage to a job pipeline (before the terminal
         * Hired/Rejected stages; up to 10 custom per job). Resolves void (204).
         *
         * @example
         * await board.me.companies.pipelineStages.create('acme', {
         *   jobId, label: 'Phone screen',
         * });
         */
        create(
          slug: string,
          body: CreatePipelineStageBody,
          options?: FetchOptions,
        ) {
          return client.fetch<void>(
            `/me/companies/${encodeURIComponent(slug)}/pipeline-stages`,
            { ...options, method: 'POST', body },
          );
        },

        /**
         * Rename a stage (`{ label }`) or show/hide it (`{ hidden }`) — exactly
         * one. Resolves void on success (204).
         *
         * @example
         * await board.me.companies.pipelineStages.update('acme', stageId, {
         *   label: 'Tech screen',
         * });
         */
        update(
          slug: string,
          stageId: string,
          body: UpdatePipelineStageBody,
          options?: FetchOptions,
        ) {
          return client.fetch<void>(
            `/me/companies/${encodeURIComponent(
              slug,
            )}/pipeline-stages/${encodeURIComponent(stageId)}`,
            { ...options, method: 'PATCH', body },
          );
        },

        /**
         * Remove a custom stage (protected stages cannot be removed). Resolves
         * void on success (204).
         *
         * @example
         * await board.me.companies.pipelineStages.remove('acme', stageId);
         */
        remove(slug: string, stageId: string, options?: FetchOptions) {
          return client.fetch<void>(
            `/me/companies/${encodeURIComponent(
              slug,
            )}/pipeline-stages/${encodeURIComponent(stageId)}`,
            { ...options, method: 'DELETE' },
          );
        },

        /**
         * Set the full stage order for a job (list every stage exactly once,
         * keeping Review first and Hired immediately before Rejected). Resolves
         * void on success (204).
         *
         * @example
         * await board.me.companies.pipelineStages.reorder('acme', {
         *   jobId, orderedStageIds,
         * });
         */
        reorder(
          slug: string,
          body: ReorderPipelineStagesBody,
          options?: FetchOptions,
        ) {
          return client.fetch<void>(
            `/me/companies/${encodeURIComponent(slug)}/pipeline-stages/reorder`,
            { ...options, method: 'PUT', body },
          );
        },
      },
    },

    /**
     * The employer talent-access paywall — "does this employer have
     * talent access?" plus remaining company-scoped unlock/message credits
     * and the charging model. Candidates and unaffiliated viewers get
     * `hasTalentAccess: false`. Message credits spend inline on
     * `conversations.start` (no separate spend endpoint).
     *
     * @example
     * const { hasTalentAccess } = await board.me.talentAccess.retrieve();
     */
    talentAccess: {
      /**
       * Retrieve the viewer's talent entitlement. Never cache — per-user.
       * Credits are company-scoped; `companyId` is set when the viewer has
       * exactly one approved membership, otherwise `null` (pass `companyId`
       * on writes — `company_required` with more than one).
       *
       * @example
       * const access = await board.me.talentAccess.retrieve();
       */
      retrieve(options?: FetchOptions) {
        return client.fetch<TalentAccess>('/me/talent-access', options);
      },

      /**
       * Per-candidate unlock and credit state for the opaque `/p/{id}`
       * profile route. Named `/p/{handle}` is the share bypass.
       *
       * @example
       * const gate = await board.me.talentAccess.retrieveCandidate(candidateId);
       */
      retrieveCandidate(candidateId: string, options?: FetchOptions) {
        return client.fetch<TalentCandidateAccess>(
          `/me/talent-access/candidates/${encodeURIComponent(candidateId)}`,
          options,
        );
      },

      /**
       * Start embedded checkout for a public `talent_access` plan and return
       * a connected-account mount kit. Same shape as candidate-access
       * checkout; session metadata is `origin: talent_access`. `companyId`
       * is required when the viewer has more than one approved membership
       * (`company_required`).
       *
       * @example
       * const kit = await board.me.talentAccess.checkout({
       *   planId,
       *   returnPath: '/employers',
       *   colorMode: 'light',
       * });
       */
      checkout(body: TalentAccessCheckoutBody, options?: FetchOptions) {
        return client.fetch<TalentAccessCheckoutSession>(
          '/me/talent-access/checkout',
          { ...options, method: 'POST', body },
        );
      },

      /** Claim a public free `talent_access` plan without Stripe checkout. */
      claim(body: TalentAccessClaimBody, options?: FetchOptions) {
        return client.fetch<TalentAccessClaim>('/me/talent-access/claim', {
          ...options,
          method: 'POST',
          body,
        });
      },

      /**
       * Poll a talent-access checkout session: `open` (re-mountable via
       * `clientSecret`), `complete`, or `expired`. The session must be
       * `origin: talent_access` for this board user. A `complete` session
       * carries `paymentStatus`: on `processing` a delayed payment (bank debit
       * or transfer) has not cleared, so access is not granted until it does.
       * Stop polling `retrieve()` and tell the buyer; read the session again
       * later (for example on their next visit) to see whether it cleared or
       * failed. On `failed` the payment
       * did not go through: nothing was granted, and the buyer can start a
       * new checkout.
       *
       * @example
       * const s = await board.me.talentAccess.retrieveCheckout(kit.sessionId);
       * if (s.paymentStatus === 'processing') renderPaymentProcessing();
       */
      retrieveCheckout(sessionId: string, options?: FetchOptions) {
        return client.fetch<TalentAccessCheckoutSessionState>(
          `/me/talent-access/checkout/${encodeURIComponent(sessionId)}`,
          options,
        );
      },

      /**
       * Spend one profile-unlock credit. Idempotent: already-unlocked
       * returns `{ alreadyUnlocked: true }` with no decrement. Credits are
       * company-scoped; `companyId` is required with multiple approved
       * memberships (`company_required`).
       *
       * @example
       * const unlock = await board.me.talentAccess.unlock({ candidateId });
       */
      unlock(body: TalentUnlockBody, options?: FetchOptions) {
        return client.fetch<TalentUnlock>('/me/talent-access/unlocks', {
          ...options,
          method: 'POST',
          body,
        });
      },

      /**
       * Swap the company's primary talent_access subscription to `planId`
       * in place (prorated). Never a second checkout — Checkout would mint
       * a parallel subscription. Requires an existing talent_access sub.
       * `companyId` is required with multiple approved memberships.
       *
       * @example
       * await board.me.talentAccess.upgrade({ planId });
       */
      upgrade(body: TalentAccessUpgradeBody, options?: FetchOptions) {
        return client.fetch<TalentAccessUpgrade>('/me/talent-access/upgrade', {
          ...options,
          method: 'POST',
          body,
        });
      },
    },

    /**
     * The authenticated board user's job-alert preferences —
     * a collection (up to 10). Creating one is active immediately (no
     * double opt-in — the authenticated action is the consent). There is no
     * pause: `remove` is the only way to stop an alert.
     */
    alerts: {
      /**
       * List my job alerts.
       *
       * @example
       * const { data } = await board.me.alerts.list();
       */
      list(options?: FetchOptions) {
        return client.fetch<ListEnvelope<Alert>>('/me/alerts', options);
      },

      /**
       * Create a new active job alert.
       *
       * @example
       * await board.me.alerts.create({
       *   frequency: 'weekly',
       *   jobFunctions: ['engineering'],
       *   remoteOptions: ['remote'],
       * });
       */
      create(body: CreateAlertBody, options?: FetchOptions) {
        return client.fetch<Alert>('/me/alerts', {
          ...options,
          method: 'POST',
          body,
        });
      },

      /**
       * Retrieve one of my job alerts.
       *
       * @example
       * const alert = await board.me.alerts.retrieve(alertId);
       */
      retrieve(alertId: string, options?: FetchOptions) {
        return client.fetch<Alert>(
          `/me/alerts/${encodeURIComponent(alertId)}`,
          options,
        );
      },

      /**
       * Replace a job alert's filters + frequency in full. Returns the updated
       * alert.
       *
       * @example
       * await board.me.alerts.update(alertId, {
       *   frequency: 'weekly',
       *   placeIds: ['ChIJ…'],
       * });
       */
      update(alertId: string, body: AlertBody, options?: FetchOptions) {
        return client.fetch<Alert>(
          `/me/alerts/${encodeURIComponent(alertId)}`,
          { ...options, method: 'PUT', body },
        );
      },

      /**
       * Delete a job alert. Resolves void on success (204).
       *
       * @example
       * await board.me.alerts.remove(alertId);
       */
      remove(alertId: string, options?: FetchOptions) {
        return client.fetch<void>(`/me/alerts/${encodeURIComponent(alertId)}`, {
          ...options,
          method: 'DELETE',
        });
      },
    },

    /**
     * The AI assistants (Claude, ChatGPT, other MCP clients) the
     * authenticated board user allowed to use their account through the
     * board's MCP server. Render them on the account settings page with a
     * Disconnect button. Never cache these responses.
     */
    assistants: {
      /**
       * List my connected assistants, most recently connected first (up to
       * 50; disconnected ones are omitted).
       *
       * @example
       * const { data } = await board.me.assistants.list();
       */
      list(query?: Record<string, never>, options?: FetchOptions) {
        return client.fetch<ListEnvelope<Assistant>>('/me/assistants', {
          ...options,
          query,
        });
      },

      /**
       * Retrieve one of my connected assistants. `assistant_not_found` (404)
       * when it is unknown, someone else's, or already disconnected.
       *
       * @example
       * const assistant = await board.me.assistants.retrieve(assistantId);
       */
      retrieve(
        assistantId: string,
        query?: Record<string, never>,
        options?: FetchOptions,
      ) {
        return client.fetch<Assistant>(
          `/me/assistants/${encodeURIComponent(assistantId)}`,
          { ...options, query },
        );
      },

      /**
       * Disconnect an assistant: its access ends at once. Resolves void on
       * success (204); `assistant_not_found` (404) when there was nothing of
       * mine to disconnect.
       *
       * @example
       * await board.me.assistants.revoke(assistantId);
       */
      revoke(
        assistantId: string,
        query?: Record<string, never>,
        options?: FetchOptions,
      ) {
        return client.fetch<void>(
          `/me/assistants/${encodeURIComponent(assistantId)}`,
          { ...options, method: 'DELETE', query },
        );
      },
    },

    /**
     * The authenticated candidate's applications. Apply itself lives
     * on the job (`board.jobs.apply` — it is optional-auth); these manage the
     * applications the candidate has already submitted, keyed by `applicationId`.
     */
    applications: {
      /**
       * List my applications, newest first.
       *
       * @example
       * const { data } = await board.me.applications.list();
       */
      list(query?: ApplicationsListQuery, options?: FetchOptions) {
        return client.fetch<ListEnvelope<Application>>('/me/applications', {
          ...options,
          query,
        });
      },

      /**
       * Retrieve one of my applications by id.
       *
       * @example
       * const application = await board.me.applications.retrieve(id);
       */
      retrieve(applicationId: string, options?: FetchOptions) {
        return client.fetch<Application>(
          `/me/applications/${encodeURIComponent(applicationId)}`,
          options,
        );
      },

      /**
       * Edit the candidate-facing facts of an application (merge-patch). Only
       * while it is still editable. Returns the updated application.
       *
       * @example
       * await board.me.applications.updateFacts(id, { coverNote: '…' });
       */
      updateFacts(
        applicationId: string,
        body: UpdateApplicationFactsBody,
        options?: FetchOptions,
      ) {
        return client.fetch<Application>(
          `/me/applications/${encodeURIComponent(applicationId)}`,
          { ...options, method: 'PATCH', body },
        );
      },

      /**
       * Withdraw (permanently delete) an application. Resolves void on 204.
       *
       * @example
       * await board.me.applications.withdraw(id);
       */
      withdraw(applicationId: string, options?: FetchOptions) {
        return client.fetch<void>(
          `/me/applications/${encodeURIComponent(applicationId)}/withdraw`,
          { ...options, method: 'POST' },
        );
      },
    },

    /**
     * The candidate's resume. `upload` starts an async parse that
     * auto-populates the profile — it returns `parseStatus: 'parsing'`; poll
     * `retrieve()` until `parsed`/`failed`, then re-read `profile.*`.
     */
    resume: {
      /**
       * Upload a resume and start the async parse. Returns the resume with
       * `parseStatus: 'parsing'`.
       *
       * @example
       * await board.me.resume.upload(file, { keepResumeOnFile: true });
       */
      upload(file: Blob, opts?: ResumeUploadOptions, options?: FetchOptions) {
        const form = new FormData();
        form.append('resume', file);
        if (opts?.keepResumeOnFile) form.append('keepResumeOnFile', 'true');
        if (opts?.shareWithEmployers) form.append('shareWithEmployers', 'true');
        if (opts?.importMode) form.append('importMode', opts.importMode);
        if (opts?.confirmReplaceAll) form.append('confirmReplaceAll', 'true');
        return client.fetch<Resume>('/me/resume', {
          ...options,
          method: 'POST',
          body: form,
        });
      },

      /**
       * Retrieve my resume state (parse status + stored file). Poll this after
       * `upload` until `parseStatus` is `parsed` or `failed`.
       *
       * @example
       * const resume = await board.me.resume.retrieve();
       */
      retrieve(options?: FetchOptions) {
        return client.fetch<Resume>('/me/resume', options);
      },

      /**
       * Set whether signed-in approved employers may receive `resumeUrl` on
       * `talent.retrieve`. Does not upload or delete the file.
       *
       * @example
       * await board.me.resume.update({ shareWithEmployers: true });
       */
      update(body: UpdateResumeBody, options?: FetchOptions) {
        return client.fetch<Resume>('/me/resume', {
          ...options,
          method: 'PATCH',
          body,
        });
      },

      /**
       * Delete my stored resume file + withdraw keep-on-file consent (parsed
       * profile fields stay). Resolves void (204).
       *
       * @example
       * await board.me.resume.delete();
       */
      delete(options?: FetchOptions) {
        return client.fetch<void>('/me/resume', {
          ...options,
          method: 'DELETE',
        });
      },
    },

    recommendedJobs: {
      /**
       * Personalized job recommendations for the authenticated candidate,
       * best match first (ranked server-side from their profile). Each item
       * wraps the same slim `job_card` the jobs list emits. Empty when the
       * profile has no matching signal yet — check `board.me.profile` to
       * drive an upload-resume prompt.
       *
       * @example
       * const { data } = await board.me.recommendedJobs.list({ limit: 20 });
       */
      list(query?: RecommendedJobsListQuery, options?: FetchOptions) {
        return client.fetch<ListEnvelope<RecommendedJob>>(
          '/me/recommended-jobs',
          { ...options, query },
        );
      },
    },

    savedJobs: {
      /**
       * List the authenticated user's saved jobs (each embeds the full
       * `public_job`).
       *
       * @example
       * const { data } = await board.me.savedJobs.list({ limit: 20 });
       */
      list(query?: SavedJobsListQuery, options?: FetchOptions) {
        return client.fetch<ListEnvelope<SavedJob>>('/me/saved-jobs', {
          ...options,
          query,
        });
      },

      /**
       * Save a job. Converges — saving an already-saved job returns the
       * identical row.
       *
       * @example
       * await board.me.savedJobs.save({ jobId: job.id });
       */
      save(
        body: SaveJobBody,
        query?: Record<string, never>,
        options?: FetchOptions,
      ) {
        return client.fetch<SavedJob>('/me/saved-jobs', {
          ...options,
          method: 'POST',
          body,
          query,
        });
      },

      /**
       * Unsave a job. Idempotent — unknown IDs still 204.
       *
       * @example
       * await board.me.savedJobs.unsave(job.id);
       */
      unsave(
        jobId: string,
        query?: Record<string, never>,
        options?: FetchOptions,
      ) {
        return client.fetch<void>(
          `/me/saved-jobs/${encodeURIComponent(jobId)}`,
          { ...options, method: 'DELETE', query },
        );
      },
    },

    /**
     * The authenticated board user's messaging inbox.
     * The v1 surface is polled REST — there is no realtime primitive; poll
     * `list` / `listMessages` / `unreadCount` on an interval (3–5s is the
     * reference cadence) for near-live updates.
     */
    conversations: {
      /**
       * List my conversations (each page sorted most-recent-activity-first;
       * cross-page cursor order is approximate — see the API docs). `archived:
       * true` returns the archived view. Poll for inbox liveness.
       *
       * @example
       * const { data } = await board.me.conversations.list({ limit: 20 });
       */
      list(query?: ConversationsListQuery, options?: FetchOptions) {
        return client.fetch<ListEnvelope<Conversation>>('/me/conversations', {
          ...options,
          query,
        });
      },

      /**
       * The count of distinct conversations with an unread message — the
       * inbox badge. Poll for liveness.
       *
       * @example
       * const { count } = await board.me.conversations.unreadCount();
       */
      unreadCount(options?: FetchOptions) {
        return client.fetch<UnreadCount>(
          '/me/conversations/unread-count',
          options,
        );
      },

      /**
       * A conversation's header — live-resolved counterparty identity, the
       * viewer's role, and the viewer's last-read pointer. The messages are a
       * separate paginated call (`listMessages`).
       *
       * @example
       * const convo = await board.me.conversations.retrieve(id);
       */
      retrieve(id: string, options?: FetchOptions) {
        return client.fetch<ConversationDetail>(
          `/me/conversations/${encodeURIComponent(id)}`,
          options,
        );
      },

      /**
       * A conversation's messages, oldest-first (append order). Unsent
       * messages are tombstones (empty `body`, `deletedAt` set). Poll for the
       * live thread.
       *
       * @example
       * const { data } = await board.me.conversations.listMessages(id, { limit: 50 });
       */
      listMessages(
        id: string,
        query?: ThreadMessagesQuery,
        options?: FetchOptions,
      ) {
        return client.fetch<ListEnvelope<Message>>(
          `/me/conversations/${encodeURIComponent(id)}/messages`,
          { ...options, query },
        );
      },

      /**
       * Cold-initiate a conversation with a candidate (employer-only).
       * Converges on the existing thread. Returns the created message.
       *
       * @example
       * const msg = await board.me.conversations.start({ candidateBoardUserId, body: 'Hi!' });
       */
      start(body: StartConversationBody, options?: FetchOptions) {
        return client.fetch<Message>('/me/conversations', {
          ...options,
          method: 'POST',
          body,
        });
      },

      /**
       * Message an applicant from the ATS (application context, outside the
       * talent paywall). Returns the created message.
       *
       * @example
       * const msg = await board.me.conversations.startAboutApplication({ applicationId, body: '…' });
       */
      startAboutApplication(
        body: StartAboutApplicationBody,
        options?: FetchOptions,
      ) {
        return client.fetch<Message>('/me/conversations/about-application', {
          ...options,
          method: 'POST',
          body,
        });
      },

      /**
       * Reply in an existing conversation. Returns the created message.
       *
       * @example
       * const msg = await board.me.conversations.reply(id, { body: 'Sounds good' });
       */
      reply(id: string, body: ReplyBody, options?: FetchOptions) {
        return client.fetch<Message>(
          `/me/conversations/${encodeURIComponent(id)}/reply`,
          { ...options, method: 'POST', body },
        );
      },

      /**
       * Mark a conversation read for the viewer. Idempotent.
       *
       * @example
       * await board.me.conversations.markRead(id);
       */
      markRead(id: string, options?: FetchOptions) {
        return client.fetch<ReadReceipt>(
          `/me/conversations/${encodeURIComponent(id)}/read`,
          { ...options, method: 'POST' },
        );
      },

      /**
       * Archive a conversation for the viewer (per-side). Idempotent.
       *
       * @example
       * await board.me.conversations.archive(id);
       */
      archive(id: string, options?: FetchOptions) {
        return client.fetch<ConversationArchive>(
          `/me/conversations/${encodeURIComponent(id)}/archive`,
          { ...options, method: 'POST' },
        );
      },

      /**
       * Move an archived conversation back to the main inbox. Idempotent.
       *
       * @example
       * await board.me.conversations.unarchive(id);
       */
      unarchive(id: string, options?: FetchOptions) {
        return client.fetch<ConversationArchive>(
          `/me/conversations/${encodeURIComponent(id)}/unarchive`,
          { ...options, method: 'POST' },
        );
      },

      /**
       * The existing employer↔candidate conversation id (or null).
       * talent-contact helper — route to an existing thread instead of opening
       * a composer.
       *
       * @example
       * const { conversationId } = await board.me.conversations.findExisting({ candidateBoardUserId });
       */
      findExisting(
        query: FindExistingConversationQuery,
        options?: FetchOptions,
      ) {
        return client.fetch<ConversationRef>(
          '/me/conversations/find-existing',
          { ...options, query },
        );
      },
    },

    /**
     * Blocking: list / add / remove blocks + a  status check.
     */
    blocks: {
      /**
       * The users I've blocked.
       *
       * @example
       * const { data } = await board.me.blocks.list();
       */
      list(options?: FetchOptions) {
        return client.fetch<ListEnvelope<BlockedUser>>('/me/blocks', options);
      },

      /**
       * Block a user (silent). Idempotent.
       *
       * @example
       * await board.me.blocks.create({ boardUserId });
       */
      create(body: BlockUserBody, options?: FetchOptions) {
        return client.fetch<Block>('/me/blocks', {
          ...options,
          method: 'POST',
          body,
        });
      },

      /**
       * Unblock a user. Idempotent.
       *
       * @example
       * await board.me.blocks.remove(boardUserId);
       */
      remove(boardUserId: string, options?: FetchOptions) {
        return client.fetch<void>(
          `/me/blocks/${encodeURIComponent(boardUserId)}`,
          { ...options, method: 'DELETE' },
        );
      },

      /**
       * Whether I've blocked a user.
       *
       * @example
       * const { blocked } = await board.me.blocks.status(boardUserId);
       */
      status(boardUserId: string, options?: FetchOptions) {
        return client.fetch<BlockStatus>(
          `/me/blocks/${encodeURIComponent(boardUserId)}`,
          options,
        );
      },
    },

    /**
     * Message-scoped actions: edit / unsend your own messages
     * (15-minute window), and report a message addressed to you.
     */
    messages: {
      /**
       * Edit one of your own messages (within the 15-minute window). Returns
       * the updated message.
       *
       * @example
       * const msg = await board.me.messages.edit(id, { body: 'fixed typo' });
       */
      edit(id: string, body: EditMessageBody, options?: FetchOptions) {
        return client.fetch<Message>(`/me/messages/${encodeURIComponent(id)}`, {
          ...options,
          method: 'PATCH',
          body,
        });
      },

      /**
       * Unsend (soft-delete) one of your own messages (within the 15-minute
       * window). Idempotent. Returns the tombstoned message (empty `body`).
       *
       * @example
       * await board.me.messages.unsend(id);
       */
      unsend(id: string, options?: FetchOptions) {
        return client.fetch<Message>(`/me/messages/${encodeURIComponent(id)}`, {
          ...options,
          method: 'DELETE',
        });
      },

      /**
       * Report a message addressed to you for moderation. Auto-blocks the
       * author.
       *
       * @example
       * const { blocked } = await board.me.messages.report(id, { reason: 'spam' });
       */
      report(id: string, body: ReportBody, options?: FetchOptions) {
        return client.fetch<ModerationReport>(
          `/me/messages/${encodeURIComponent(id)}/report`,
          { ...options, method: 'POST', body },
        );
      },
    },

    /**
     * My marketing-email consent.
     *
     * Consent is a property of the board user, given at sign-up or from the
     * board's own settings page. Both surfaces render board-authored
     * disclosure wording — the API records the decision, never the prose, so
     * whatever you show beside these calls is what the person agreed to.
     */
    marketingConsent: {
      /** My consent, or `null` when no decision has ever been recorded. */
      retrieve(options?: FetchOptions) {
        return client.fetch<MarketingConsent | null>(
          '/me/marketing-consent',
          options,
        );
      },

      /**
       * Grant. Call this only from a surface that displayed your disclosure
       * copy — nothing server-side can check that you did.
       */
      grant(options?: FetchOptions) {
        return client.fetch<MarketingConsent>('/me/marketing-consent/grant', {
          ...options,
          method: 'POST',
        });
      },

      /** Withdraw. Repeating it returns the same state, no new event. */
      withdraw(options?: FetchOptions) {
        return client.fetch<MarketingConsent | null>(
          '/me/marketing-consent/withdraw',
          { ...options, method: 'POST' },
        );
      },
    },

    /**
     * The candidate job-access paywall — the authenticated money flow . Enumerate offers publicly with `board.paywall.offers()`, then
     * `checkout` here; poll `retrieveCheckout` until complete and confirm with
     * `grant`. The SDK stays Stripe-agnostic — `checkout` returns a mount kit
     * and the frontend brings `@stripe/stripe-js`.
     */
    access: {
      /**
       * Start an embedded checkout for one offer and return a connected-account
       * mount kit `{ sessionId, clientSecret, stripeAccountId, publishableKey,
       * offerType }`. `returnPath` is a safe relative path. Requires a candidate
       * profile.
       *
       * @example
       * const { data: offers } = await board.paywall.offers();
       * const selectedOffer = offers[0]; // Or the offer selected in your UI.
       * if (!selectedOffer) throw new Error('No access offers available');
       * const kit = await board.me.access.checkout({
       *   offerKey: selectedOffer.offerKey,
       *   returnPath: '/account/access',
       *   colorMode: 'light',
       * });
       * const stripe = await loadStripe(kit.publishableKey, {
       *   stripeAccount: kit.stripeAccountId,
       * });
       */
      checkout(body: AccessCheckoutBody, options?: FetchOptions) {
        return client.fetch<AccessCheckoutSession>('/me/access/checkout', {
          ...options,
          method: 'POST',
          body,
        });
      },

      /**
       * Poll a checkout session's state: `open` (re-mountable via
       * `clientSecret`), `complete`, or `expired`. On `complete` with
       * `paymentStatus: 'paid'`, re-read `grant()` to confirm entitlement. On
       * `paymentStatus: 'processing'` a delayed payment (bank debit or
       * transfer) has not cleared, so `grant()` stays `hasAccess: false` until
       * it does, usually within a few business days. Stop polling and tell
       * the buyer their payment is processing; read the session again later
       * (for example on their next visit) to see whether it cleared or
       * failed. On `paymentStatus: 'failed'`
       * the payment did not go through: nothing was granted, and the buyer
       * can start a new checkout.
       *
       * @example
       * const s = await board.me.access.retrieveCheckout(kit.sessionId);
       * if (s.paymentStatus === 'processing') renderPaymentProcessing();
       */
      retrieveCheckout(sessionId: string, options?: FetchOptions) {
        return client.fetch<AccessCheckoutSessionState>(
          `/me/access/checkout/${encodeURIComponent(sessionId)}`,
          options,
        );
      },

      /**
       * The viewer's candidate-access entitlement — always resolves (no-access
       * is `{ hasAccess: false, … }`, not an error). Gate the ungated jobs
       * listing on `hasAccess`.
       *
       * @example
       * const { hasAccess } = await board.me.access.grant();
       */
      grant(options?: FetchOptions) {
        return client.fetch<AccessGrant>('/me/access/grant', options);
      },

      /**
       * Open a Stripe billing-portal session to manage a recurring subscription
       * (only when the grant's `offerType` is `recurring`). Optional
       * `returnPath` threads through to Stripe's return URL.
       *
       * @example
       * const { url } = await board.me.access.portal({ returnPath: '/account' });
       * location.href = url;
       */
      portal(body?: AccessPortalBody, options?: FetchOptions) {
        return client.fetch<AccessPortalSession>('/me/access/portal', {
          ...options,
          method: 'POST',
          body,
        });
      },
    },
  };
}
