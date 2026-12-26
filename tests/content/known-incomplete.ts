/** Maintained projects whose platforms or validation methods we could not confirm, and why. */
export const KNOWN_INCOMPLETE: Record<string, string> = {
  cloudpanel: 'the documentation does not name the validation method',
  easypanel: 'the documentation does not name the default validation method',
  liveconfig: 'the documentation does not name the validation method',
}
