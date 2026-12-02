import api from './api';
import { createAiClient } from './aiApi';

export {
  AI_MATCH_LIMITS,
  AiApiError,
  MONGO_OBJECT_ID_REGEX,
  createAiClient,
  extractRetryAfterSeconds,
  isReportEligibleForAi,
  isValidMongoObjectId,
  toAiApiError,
  validateAiMatchPayload,
} from './aiApi';

const aiClient = createAiClient(api);

export const requestAiMatchSuggestions = aiClient.requestAiMatchSuggestions;
