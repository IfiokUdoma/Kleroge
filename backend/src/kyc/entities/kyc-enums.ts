export enum KycDocumentType { PASSPORT = 'passport', NATIONAL_ID = 'national_id', VOTER_CARD = 'voter_card', PROOF_OF_ADDRESS = 'proof_of_address', SELFIE = 'selfie' }
export enum KycDocumentStatus { UPLOADED = 'uploaded', UNDER_REVIEW = 'under_review', ACCEPTED = 'accepted', REJECTED = 'rejected' }
export const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
export const IDENTITY_DOCUMENT_TYPES = ['passport', 'national_id', 'voter_card'] as const;
