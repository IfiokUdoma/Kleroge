export const SUPPORTED_COUNTRIES: Record<string, string> = {
  NG: 'Nigeria', US: 'United States', GB: 'United Kingdom',
  CA: 'Canada', GH: 'Ghana', KE: 'Kenya', ZA: 'South Africa', AE: 'United Arab Emirates',
};
export function isSupportedCountry(code: string): boolean {
  return Object.prototype.hasOwnProperty.call(SUPPORTED_COUNTRIES, code.toUpperCase());
}
