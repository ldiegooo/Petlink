import api from './api';
import { createDonationsClient } from './donationsApi';

export {
  DONATION_LIMITS,
  DONATION_SUGGESTED_AMOUNTS,
  DonationApiError,
  UUID_V4_REGEX,
  createDonationsClient,
  formatMxnAmount,
  hasAtMostTwoDecimals,
  isValidUuidV4,
  parseDonationAmount,
  parseDonationReturnParam,
  resolveSafeCheckoutUrl,
  toDonationApiError,
  validateDonationCheckoutPayload,
} from './donationsApi';

const donationsClient = createDonationsClient(api);

export const createDonationCheckout = donationsClient.createDonationCheckout;
export const fetchMyDonations = donationsClient.fetchMyDonations;
export const fetchShelterDonations = donationsClient.fetchShelterDonations;
