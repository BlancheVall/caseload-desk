// Claude calls. The key never leaves the main process.
const AnthropicModule = require('@anthropic-ai/sdk');
const Anthropic = AnthropicModule.default || AnthropicModule;
const { z } = require('zod');
const { zodOutputFormat } = require('@anthropic-ai/sdk/helpers/zod');

const MODELS = ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5', 'claude-fable-5-2'];
const pickModel = m => MODELS.includes(m) ? m : MODELS[0];
const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'];
const pickEffort = e => EFFORTS.includes(e) ? e : 'medium';
/* Claude Haiku 5.5 has no server-side fallback; the other three are sent with the default one, which reroutes a declined request. */
const fallbackFor = model => model === 'claude-haiku-5-5' ? {} : { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' };
/* What a request used, in the shape the usage record keeps. The model is the one that answered, which a fallback can change. */
const used = (r, asked) => { const u = (r && r.usage) || {}; return { model: (r && r.model) || asked, in: u.input_tokens || 0, out: u.output_tokens || 0, cr: u.cache_read_input_tokens || 0, cw: u.cache_creation_input_tokens || 0 }; };

function coded(code, message) { const e = new Error(message || code); e.code = code; return e; }
function client(key) {
  if (!key) throw coded('NO_KEY', 'Add your Claude API key in Settings to use this.');
  return new Anthropic({ apiKey: key });
}
function translate(error) {
  if (error && error.code && !error.status) return error;
  if (error instanceof Anthropic.AuthenticationError) return coded('BAD_KEY', 'Claude did not accept the API key. Check it in Settings.');
  if (error instanceof Anthropic.PermissionDeniedError) return coded('BAD_KEY', 'This API key is not allowed to use Claude. Check it in Settings.');
  if (error instanceof Anthropic.RateLimitError) return coded('RATE', 'Claude is busy or the account limit was reached. Try again in a minute.');
  if (error instanceof Anthropic.APIConnectionError) return coded('OFFLINE', 'Could not reach Claude. Check the internet connection.');
  if (error instanceof Anthropic.APIError) return coded('API', `Claude returned an error (${error.status}). ${error.message}`);
  return coded('API', String((error && error.message) || error));
}

// Plain text out: case notes, report rewrites.
async function text(key, { system, prompt, effort, model }, meter = () => {}) {
  model = pickModel(model);
  try {
    const response = await client(key).beta.messages.create({
      model,
      max_tokens: 16000,
      ...fallbackFor(model),
      output_config: { effort: pickEffort(effort) },
      system,
      messages: [{ role: 'user', content: prompt }]
    });
    meter(used(response, model));                    // billed whatever the answer was, so counted before any check
    if (response.stop_reason === 'refusal') throw coded('REFUSED', 'Claude declined to answer this request.');
    if (response.stop_reason === 'max_tokens') throw coded('TOO_LONG', 'The text is too long for Claude to rewrite in one go. Shorten it and try again.');
    return response.content.filter(b => b.type === 'text').map(b => b.text).join('').trim();
  } catch (e) { throw translate(e); }
}

const str = d => z.string().describe(d);
const SCHEMAS = {
  profile: {
    schema: z.object({
      name: str('Participant full name'),
      ndis_number: str('NDIS number, digits only, or empty'),
      date_of_birth: str('YYYY-MM-DD or empty'),
      plan_start: str('YYYY-MM-DD or empty'),
      plan_end: str('YYYY-MM-DD or empty'),
      plan_manager: str('Plan manager name, or "NDIA-managed" / "Self-managed", or empty'),
      support_coordination_hours: z.number().describe('Funded support coordination hours for the plan, 0 if not stated'),
      supports: z.array(z.object({
        kind: z.enum(['ot', 'psych', 'physio', 'speech', 'bsp', 'sw', 'sil', 'other']).describe('ot=occupational therapy, psych=psychology, physio=physiotherapy, speech=speech pathology, bsp=behaviour support, sw=support work, sil=supported independent living'),
        service_name: str('Name of the support as written in the document'),
        provider: str('Provider or practitioner name'),
        frequency: str('How often, e.g. Weekly, or empty'),
        contact: str('Phone or email, or empty')
      })),
      budgets: z.array(z.object({ name: str('Budget category, e.g. Core supports'), total: z.number() }))
    }),
    instruction: 'Extract the participant profile from this support summary written by an NDIS support coordinator in Australia. Use only what the document says. Use an empty string or 0 where it does not say. Dates in the document are day-first (Australian); output them as YYYY-MM-DD.'
  },
  statement: {
    schema: z.object({
      participant_name: str('Participant name on the statement, or empty'),
      period_end: str('Last day the statement covers, YYYY-MM-DD, or empty'),
      categories: z.array(z.object({
        name: str('Budget category as printed, e.g. Core Supports, Capacity Building - Improved Daily Living'),
        budget: z.number().describe('Total allocated for the plan'),
        spent: z.number().describe('Total spent to date'),
        remaining: z.number().describe('Balance remaining')
      }))
    }),
    instruction: 'Extract the budget position from this NDIS plan manager monthly statement. One entry per budget category with the plan total, the amount spent to date and the balance remaining, in dollars as plain numbers. Use only figures printed in the statement. If a figure is missing, work it out from the other two; if that is not possible use 0. Dates are day-first (Australian); output YYYY-MM-DD.'
  },
  docdate: {
    schema: z.object({
      document_date: str('Date the report or letter was written, YYYY-MM-DD, or empty'),
      document_type: str('Short description, e.g. OT Functional Capacity Assessment'),
      author: str('Author or organisation, or empty')
    }),
    instruction: 'Find the date this report or letter was written (not a date of birth or an appointment date). Dates are day-first (Australian); output YYYY-MM-DD.'
  }
};

// Structured data out: profile import, statement reading, report dates.
async function extract(key, { kind, text: source, effort, model }, meter = () => {}) {
  const spec = SCHEMAS[kind];
  if (!spec) throw coded('BAD_KIND', 'Unknown extraction ' + kind);
  model = pickModel(model);
  try {
    const response = await client(key).messages.parse({
      model,
      max_tokens: 16000,
      output_config: { format: zodOutputFormat(spec.schema), effort: pickEffort(effort) },
      messages: [{ role: 'user', content: `${spec.instruction}\n\n<document>\n${source}\n</document>` }]
    });
    meter(used(response, model));
    if (response.stop_reason === 'refusal') throw coded('REFUSED', 'Claude declined to read this document.');
    if (response.stop_reason === 'max_tokens') throw coded('TOO_LONG', 'This document is too long to read in one go.');
    if (!response.parsed_output) throw coded('NO_PARSE', 'Claude could not read the details from this document.');
    return response.parsed_output;
  } catch (e) { throw translate(e); }
}

/* The same two jobs, done through the Claude Code program on this computer instead of an API key. */
const cc = require('./cc');
async function textCli(opts, { system, prompt, effort, model }, meter) {
  return cc.run(`${system || ''}\n\n<input>\n${prompt}\n</input>`, { effort: pickEffort(effort), model: pickModel(model), workDir: opts.workDir, meter });
}
async function extractCli(opts, { kind, text: source, effort, model }, meter) {
  const spec = SCHEMAS[kind];
  if (!spec) throw coded('BAD_KIND', 'Unknown extraction ' + kind);
  const reply = await cc.run(`${spec.instruction}\n\nReply with one JSON object only, with no explanation and no code fence. It must match this JSON Schema:\n${JSON.stringify(z.toJSONSchema(spec.schema))}\n\n<document>\n${source}\n</document>`, { effort: pickEffort(effort), model: pickModel(model), workDir: opts.workDir, meter });
  try { return spec.schema.parse(JSON.parse(reply.slice(reply.indexOf('{'), reply.lastIndexOf('}') + 1))); }
  catch (e) { throw coded('NO_PARSE', 'Claude could not read the details from this document.'); }
}

module.exports = { text, extract, textCli, extractCli, checkCli: cc.check, MODELS, EFFORTS };
