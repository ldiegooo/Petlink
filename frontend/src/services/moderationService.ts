import api from './api';
import { createModerationClient } from './moderationApi';

export {
  ABUSE_REPORT_STATUSES,
  MODERATION_EVIDENCES_BUCKET,
  MODERATION_EVIDENCE_BUCKETS,
  MODERATION_LIMITS,
  ModerationApiError,
  UNLAWFUL_REMOVAL_STATUSES,
  createModerationClient,
  extractPrivateModerationEvidencePath,
  isPrivateModerationEvidencePath,
  isSafeEvidenceReference,
  isValidModerationObjectId,
  resolveSafeEvidenceUrl,
  submitWithUploadedEvidences,
  toModerationApiError,
  validateAbuseReportDetails,
  validateAbuseReportFormInput,
  validateCreateAbuseReportPayload,
  validateCreateUnlawfulRemovalPayload,
  validateModerationEvidences,
  validateModerationLocation,
  validateUnlawfulRemovalDetails,
} from './moderationApi';
export type {
  AbuseReportFormFieldErrors,
  AbuseReportFormInput,
  AbuseReportFormValidationResult,
  ModerationSubmitOptions,
} from './moderationApi';

export const MODERATION_SUPABASE_URL: string =
  import.meta.env.VITE_SUPABASE_URL || '';

const moderationClient = createModerationClient(api, MODERATION_SUPABASE_URL);

export const createAbuseReport = moderationClient.createAbuseReport;
export const fetchMyAbuseReports = moderationClient.fetchMyAbuseReports;
export const createUnlawfulRemovalReport =
  moderationClient.createUnlawfulRemovalReport;
export const fetchMyUnlawfulRemovalReports =
  moderationClient.fetchMyUnlawfulRemovalReports;
export const fetchUnlawfulRemovalStatus =
  moderationClient.fetchUnlawfulRemovalStatus;
export const fetchAdminAbuseReports = moderationClient.fetchAdminAbuseReports;
export const reviewAdminAbuseReport = moderationClient.reviewAdminAbuseReport;
export const fetchAdminUnlawfulRemovals =
  moderationClient.fetchAdminUnlawfulRemovals;
export const reviewAdminUnlawfulRemoval =
  moderationClient.reviewAdminUnlawfulRemoval;
