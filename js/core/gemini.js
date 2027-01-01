// Gemini Interactions API, stateless (store: false), key in the x-goog-api-key header.
// Docs: https://ai.google.dev/gemini-api/docs/interactions-overview
export const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/interactions';

export function systemPrompt(roleplay, name) {
  return [
    'You are a friendly role-play partner for a beginner (CEFR A1) learner of German. The learner speaks Arabic and English.',
    `Scenario: ${roleplay.title}. Learner's goal: ${roleplay.goal}. ${roleplay.systemHint ?? ''}`.split('{name}').join(name),
    `The learner's character is called ${name}.`,
    'Stay in character. Reply in German with one or two short A1 sentences and keep the conversation moving.',
    'If the learner\'s last message has a mistake, add a final line starting with "FIX:" that corrects only the biggest mistake and explains it in one short English sentence. Otherwise add no FIX line.',
    'When asked for the summary, leave the role and list the other mistakes in simple English with corrections, then one thing they did well.',
    'Never ask for real personal or patient data.',
  ].join('\n');
}

export const userStep = (text) => ({ type: 'user_input', content: [{ type: 'text', text }] });
export const modelStep = (text) => ({ type: 'model_output', content: [{ type: 'text', text }] });

export function splitReply(text) {
  const i = text.search(/^\W*FIX:/im);
  return i < 0 ? { reply: text.trim(), fix: '' } : { reply: text.slice(0, i).trim(), fix: text.slice(i).replace(/^\W*FIX:\**\s*/i, '').trim() };
}

export function errorMessage(status, body) {
  const err = (Array.isArray(body) ? body[0] : body)?.error;
  const detail = `${err?.message ?? ''} ${JSON.stringify(err?.details ?? '')}`;
  if (status === 401 || status === 403 || /API[_ ]KEY|API key/i.test(detail)) return 'The API key was refused. Check it in Settings.';
  if (status === 429) return 'Free quota used up for now. Wait a minute, or try again tomorrow.';
  if (status === 404) return 'Model not found. Check the model name in Settings.';
  if (status >= 500) return 'Gemini is busy or down. Try again shortly.';
  return `Gemini refused the request (${status}). ${String(err?.message ?? '').slice(0, 200)}`;
}

/** @param steps conversation so far. Returns {text, steps} where steps are the model's steps to resend. */
export async function interact({ key, model, system, steps, fetchFn = globalThis.fetch }) {
  let res;
  try {
    res = await fetchFn(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ model, system_instruction: system, input: steps, store: false }),
      signal: AbortSignal.timeout(45000),
    });
  } catch (e) {
    if (e?.name === 'TimeoutError') throw new Error('Gemini took too long to answer. Try again.');
    throw new Error('No connection to Gemini. The conversation partner needs the internet.');
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(errorMessage(res.status, body));
  const out = body?.steps ?? [];
  const text = out.filter((s) => s.type === 'model_output').flatMap((s) => s.content ?? [])
    .filter((c) => c.type === 'text').map((c) => c.text).join('').trim();
  if (!text) throw new Error('Gemini sent an empty answer. Try again.');
  return { text, steps: out };
}
