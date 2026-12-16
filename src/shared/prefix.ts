export const matchesPrefix = (name: string, prefixes: string[] = []) =>
  !prefixes.length || prefixes.some(prefix => name.startsWith(prefix))

export const validatePrefixes = (prefixes: string[] = []) => {
  if (prefixes.some(prefix => !prefix.trim())) throw new Error('A prefix cannot be empty.')
}
