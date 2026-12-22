// The server used to name a model by its place in the chain. Reports from then
// are still around, and these are the models they mean. Now it sends the
// model's own name, which is shown as it came.
const MODELS = {
  primary: "gemini-2.5-flash-lite",
  "backup-1": "gemini-2.5-flash",
  "backup-2": "gemini-2.5-pro",
  "groq-primary": "llama-3.3-70b-versatile",
  "groq-backup": "llama-3.1-8b-instant",
  "claude-sonnet": "claude-sonnet-4-20250514",
};

/** "backup-1" → "gemini-2.5-flash", "gemini-3.8-flash" as it is, or null when nothing was stored. */
export const modelName = label => (Object.hasOwn(MODELS, label ?? "") ? MODELS[label] : label || null);
