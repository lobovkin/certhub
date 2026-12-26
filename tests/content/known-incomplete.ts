/** Maintained projects whose platforms or validation methods we could not confirm, and why. */
export const KNOWN_INCOMPLETE: Record<string, string> = {
  cloudpanel: 'the documentation does not name the validation method',
  'ght-acme-sh': 'a portable shell script whose documentation names no system',
  liveconfig: 'the documentation does not name the validation method',
}
