'use strict';
const catalyst = require('zcatalyst-sdk-node');

const SCHEMA_DESCRIPTION = `
Table: fir_records
Columns:
  fir_id (Text) - unique case identifier, e.g. "FIR-2026-0341"
  fir_date (DateTime) - date the FIR was filed
  police_station (Text) - e.g. "Whitefield", "Indiranagar", "Koramangala"
  area (Text) - locality within the station's jurisdiction
  crime_type (Text) - e.g. "Chain Snatching", "Theft", "Assault", "Cybercrime"
  section_of_law (Text) - IPC/BNS section applied
  status (Text) - "Under Investigation", "Charge Sheet Filed", "Closed"
  description (Text) - free-text case narrative
`;

const FORBIDDEN_KEYWORDS = ['INSERT', 'UPDATE', 'DELETE', 'DROP', 'ALTER', 'TRUNCATE', 'CREATE'];

function validateQuery(zcqlQuery) {
  if (!zcqlQuery || typeof zcqlQuery !== 'string') return false;
  const upper = zcqlQuery.trim().toUpperCase();
  if (!upper.startsWith('SELECT')) return false;
  if (FORBIDDEN_KEYWORDS.some((kw) => upper.includes(kw))) return false;
  if (/SELECT\s+\*/.test(upper) || /COUNT\s*\(\s*\*\s*\)/.test(upper)) return false;
  return true;
}

async function fetchWithRetry(url, options, maxRetries = 3) {
  let lastResponse;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const response = await fetch(url, options);
    if (response.status !== 503) return response;
    lastResponse = response;
    if (attempt < maxRetries - 1) {
      await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));
    }
  }
  return lastResponse;
}

async function askLLM(question) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();

  const systemPrompt = `You convert natural-language questions from a police officer into a single ZCQL SELECT query for Zoho Catalyst's Data Store.

${SCHEMA_DESCRIPTION}

Rules:
- Output ONLY raw JSON, no markdown fences, no extra text.
- Only ever produce SELECT statements. Never INSERT/UPDATE/DELETE/DROP.
- If the question cannot be answered from this schema, or is ambiguous, respond with a clarification request instead of guessing.
- ZCQL does NOT support "*" anywhere in a query. Never use SELECT * or COUNT(*). Always list explicit column names, e.g. "SELECT fir_id, crime_type FROM fir_records ..." or "SELECT COUNT(fir_id) FROM fir_records ...".
- CRITICAL: Your entire response must be nothing but the JSON object itself. No preamble, no explanation, no markdown, no bullet points, no "Input:" or "Output:" labels. Start your response with { and end with }.

Output format (JSON only):
{"zcql_query": "<SELECT ... FROM fir_records ...>", "explanation": "<one short sentence>"}
OR if you cannot safely answer:
{"zcql_query": null, "clarification_needed": "<what you need from the officer>"}`;

  const response = await fetchWithRetry(
    'https://generativelanguage.googleapis.com/v1beta/models/gemma-4-26b-a4b-it:generateContent',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify({
  contents: [{ role: 'user', parts: [{ text: systemPrompt + '\n\nOfficer question: ' + question }] }]
})
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(`Gemini API error (status ${response.status}): ${JSON.stringify(data)}`);
  }

  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error(`No text found in Gemini response: ${JSON.stringify(data)}`);
  }

  let cleaned = text.replace(/```json|```/g, '').trim();

  // Use the LAST { to LAST } — Gemma's chain-of-thought often echoes an earlier example block
  const firstBrace = cleaned.lastIndexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }

  try {
    return JSON.parse(cleaned);
  } catch (parseErr) {
    throw new Error(`Failed to parse model output as JSON. Raw text: ${text}`);
  }
}

module.exports = async (context, basicIO) => {
  try {
    const question = basicIO.getArgument('question');

    if (!question || typeof question !== 'string') {
      basicIO.setStatus(400);
      basicIO.write(JSON.stringify({ error: 'Missing "question" argument' }));
      return context.close();
    }

    const llmResult = await askLLM(question);

    if (!llmResult.zcql_query) {
      basicIO.write(JSON.stringify({
        answer: null,
        clarification_needed: llmResult.clarification_needed || 'Could you rephrase or add more detail to your question?'
      }));
      return context.close();
    }

    if (!validateQuery(llmResult.zcql_query)) {
      basicIO.write(JSON.stringify({
        answer: null,
        error: 'Generated query failed safety validation and was blocked.'
      }));
      return context.close();
    }

    const app = catalyst.initialize(context);
    const zcql = app.zcql();
    const rows = await zcql.executeZCQLQuery(llmResult.zcql_query);

    basicIO.write(JSON.stringify({
      answer: rows,
      row_count: rows.length,
      query_used: llmResult.zcql_query,
      explanation: llmResult.explanation || null
    }));
    context.close();

  } catch (err) {
    basicIO.setStatus(500);
    basicIO.write(JSON.stringify({ error: 'Internal error', details: err.message }));
    context.close();
  }
};