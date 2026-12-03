// Reads settings from environment variables (loaded from .env by `node --env-file`).
// Each script asks only for the variables it needs, so e.g. the seed script
// never touches the PostHog personal API key.

export function requireEnv(...names) {
  const missing = names.filter((name) => !process.env[name])
  if (missing.length) {
    throw new Error(`Missing environment variables: ${missing.join(', ')}. See .env.example.`)
  }
  return Object.fromEntries(names.map((name) => [name, process.env[name]]))
}
