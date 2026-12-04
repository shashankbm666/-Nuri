/**
 * Visit Insight Builder ("Node calculates, AI summarizes, doctor checks")
 *
 * - Node computes all numeric deltas and missing-field flags deterministically.
 * - With 1 previous reading, labels comparisons "Change since last visit" (never "trend").
 * - External AI (Gemini Flash-Lite) is optional, server-only, gated behind
 *   GEMINI_API_KEY + ENABLE_EXTERNAL_AI=true, and verified against source facts.
 */

const insightCache = new Map();

function parseNumber(val) {
  if (val === null || val === undefined || val === "") return null;
  if (typeof val === "number") return Number.isFinite(val) ? val : null;
  const match = String(val).match(/-?\d+(\.\d+)?/);
  return match ? Number(match[0]) : null;
}

export function buildVisitFacts(visit = {}) {
  const prev = Array.isArray(visit.previousVisits) ? visit.previousVisits : [];
  const latestPrev = prev[0] || null;
  const comparisonLabel = prev.length === 1 ? "Change since last visit" : prev.length > 1 ? "Change since previous visit" : null;

  const current = visit.readings || {};
  const facts = [];
  const missing = [];

  const metrics = [
    { key: "hr", label: "Heart rate", unit: "bpm" },
    { key: "spo2", label: "SpO2", unit: "%" },
    { key: "temp", label: "Temperature", unit: "°C" },
    { key: "bp", label: "Blood pressure", unit: "mmHg", noDelta: true },
  ];

  for (const m of metrics) {
    const item = current[m.key];
    const hasVal = item && item.value !== null && item.value !== undefined && item.state !== "failed";
    if (!hasVal) {
      missing.push(m.label);
      continue;
    }

    const curNum = parseNumber(item.value);
    const prevRaw = latestPrev ? latestPrev[m.key] : null;
    const prevNum = !m.noDelta && prevRaw != null ? parseNumber(prevRaw) : null;

    if (curNum !== null && prevNum !== null && comparisonLabel) {
      const delta = Number((curNum - prevNum).toFixed(1));
      const sign = delta > 0 ? `+${delta}` : `${delta}`;
      facts.push(
        `${m.label}: ${item.value} ${m.unit} today vs ${prevNum} ${m.unit} on ${latestPrev.date} (${comparisonLabel}: ${sign} ${m.unit})`
      );
    } else {
      facts.push(`${m.label}: ${item.value} ${m.unit}`);
    }
  }

  if (visit.weightKg != null && visit.prevWeightKg != null && latestPrev?.date) {
    const delta = Number((visit.weightKg - visit.prevWeightKg).toFixed(1));
    const dir = delta < 0 ? `${Math.abs(delta)} kg lower` : delta > 0 ? `${delta} kg higher` : "unchanged";
    facts.push(`Recorded weight is ${dir} than on ${latestPrev.date} (${visit.weightKg} kg vs ${visit.prevWeightKg} kg)`);
  }

  const plainParts = [];
  if (facts.length > 0) {
    plainParts.push(`${facts.slice(0, 2).join("; ")}.`);
  }
  if (missing.length > 0) {
    plainParts.push(`Not recorded: ${missing.join(", ")}.`);
  }

  return {
    chiefComplaint: visit.chiefComplaint || null,
    comparisonLabel,
    facts,
    missing,
    plainSummary: plainParts.join(" ") || "No vitals recorded for this visit yet.",
  };
}

function outputMatchesFacts(text, factBundle) {
  if (!text || typeof text !== "string") return false;
  const numsInText = text.match(/-?\d+(\.\d+)?/g) || [];
  const sourceBlob = [
    factBundle.chiefComplaint || "",
    ...factBundle.facts,
  ].join(" ");
  const sourceNums = new Set(sourceBlob.match(/-?\d+(\.\d+)?/g) || []);
  return numsInText.every((n) => sourceNums.has(n) || sourceNums.has(n.replace(/^-/, "")));
}

async function summarizeWithFlashLite(factBundle) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || process.env.ENABLE_EXTERNAL_AI !== "true" || factBundle.facts.length === 0) {
    return { summary: factBundle.plainSummary, source: "plain" };
  }

  const prompt = [
    "Summarize these outpatient visit facts in at most 2 short, neutral sentences.",
    "Use ONLY the numbers and units provided. Do NOT diagnose, predict, or suggest priority/treatment.",
    factBundle.chiefComplaint ? `Chief complaint: ${factBundle.chiefComplaint}` : "",
    `Facts:\n- ${factBundle.facts.join("\n- ")}`,
    factBundle.missing.length ? `Missing: ${factBundle.missing.join(", ")}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(4000),
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.1, maxOutputTokens: 120 },
        }),
      }
    );

    if (!res.ok) return { summary: factBundle.plainSummary, source: "plain" };
    const json = await res.json();
    const candidate = json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();

    if (candidate && outputMatchesFacts(candidate, factBundle)) {
      return { summary: candidate, source: "flash-lite" };
    }
  } catch {
    // Timeout or network failure falls back to plain summary
  }

  return { summary: factBundle.plainSummary, source: "plain" };
}

export async function getOrCreateVisitInsight({ visitId, dataVersion, visit }) {
  const cacheKey = `${visitId}::${dataVersion || "v1"}`;
  if (insightCache.has(cacheKey)) {
    return { ...insightCache.get(cacheKey), cached: true };
  }

  const factBundle = buildVisitFacts(visit);
  const { summary, source } = await summarizeWithFlashLite(factBundle);

  const result = {
    visitId,
    dataVersion: dataVersion || "v1",
    summary,
    facts: factBundle.facts,
    missing: factBundle.missing,
    source,
    generatedAt: new Date().toISOString(),
  };

  insightCache.set(cacheKey, result);
  return { ...result, cached: false };
}
