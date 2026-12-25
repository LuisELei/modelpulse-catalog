'use strict';

import fs from 'node:fs/promises';
import path from 'node:path';

const OPENROUTER_MODELS_URL = 'https://openrouter.ai/api/v1/models';
const DESIGN_ARENA_ELO_MIN = 1000;
const DESIGN_ARENA_ELO_MAX = 1800;
const OUTPUT_DIR = path.resolve('public');
const OUTPUT_FILE = path.join(OUTPUT_DIR, 'catalog.json');
const LIMIT = 25;

function finiteNumber(value, fallback = null) {
  const num = typeof value === 'number' ? value : Number.parseFloat(value);
  return Number.isFinite(num) ? num : fallback;
}

function round(value, places = 4) {
  const factor = 10 ** places;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function hasTextOutput(model) {
  const arch = model?.architecture || {};
  const outputs = Array.isArray(arch.output_modalities)
    ? arch.output_modalities.map((v) => String(v).toLowerCase())
    : [];
  if (outputs.length) return outputs.includes('text');
  const modality = typeof arch.modality === 'string' ? arch.modality.toLowerCase() : '';
  return modality ? modality.split('->').some((part) => part.includes('text')) : true;
}

function qualityFromBenchmarks(benchmarks) {
  const aa = benchmarks?.artificial_analysis || {};
  const intelligence = finiteNumber(aa.intelligence_index, null);
  if (intelligence !== null) {
    return {
      score: round(Math.max(0, Math.min(100, intelligence)), 2),
      source: 'artificial_analysis',
      label: `AA ${Math.round(intelligence)}`,
    };
  }
  const arena = Array.isArray(benchmarks?.design_arena) ? benchmarks.design_arena : [];
  const textCats = new Set(['3d', 'codecategories', 'gamedev', 'website', 'uicomponent']);
  const relevant = arena.filter((e) => textCats.has(String(e.category || '').toLowerCase()));
  if (relevant.length) {
    const avgElo = relevant.reduce((sum, e) => sum + finiteNumber(e.elo, 0), 0) / relevant.length;
    const normalized = Math.max(0, Math.min(100, ((avgElo - DESIGN_ARENA_ELO_MIN) / (DESIGN_ARENA_ELO_MAX - DESIGN_ARENA_ELO_MIN)) * 100));
    return {
      score: round(normalized, 2),
      source: 'design_arena',
      label: `Arena ${Math.round(normalized)}`,
    };
  }
  return { score: null, source: 'unknown', label: 'N/D' };
}

async function fetchOpenRouterModels() {
  const res = await fetch(OPENROUTER_MODELS_URL, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`OpenRouter HTTP ${res.status}`);
  const json = await res.json();
  const raw = Array.isArray(json?.data) ? json.data : [];

  return raw
    .filter((m) => {
      if (!m?.id) return false;
      const id = String(m.id);
      if (id.startsWith('~') || /:(batch|tee)$/i.test(id)) return false;
      if (finiteNumber(m.pricing?.request, 0) > 0) return false;
      return hasTextOutput(m);
    })
    .map((m) => {
      const id = String(m.id);
      const provider = id.split('/')[0] || 'openrouter';
      const prompt = finiteNumber(m.pricing?.prompt, null);
      const completion = finiteNumber(m.pricing?.completion, null);
      const inputPerMillion = prompt === null ? null : round(prompt * 1_000_000, 6);
      const outputPerMillion = completion === null ? null : round(completion * 1_000_000, 6);
      const free = prompt === 0 && completion === 0;
      const quality = qualityFromBenchmarks(m.benchmarks);
      let valueScore = null;
      if (!free && inputPerMillion !== null && outputPerMillion !== null && quality.score !== null) {
        const cost31 = 3 * inputPerMillion + 1 * outputPerMillion;
        if (cost31 > 0) valueScore = round(quality.score / cost31, 4);
      }
      return {
        id,
        name: String(m.name || id),
        provider,
        modelId: id,
        source: 'openrouter',
        contextLength: finiteNumber(m.context_length ?? m.top_provider?.context_length, 0),
        pricing: {
          inputPerMillion,
          outputPerMillion,
          combined1M1M: inputPerMillion !== null && outputPerMillion !== null ? round(inputPerMillion + outputPerMillion, 6) : null,
          currency: 'USD',
        },
        quality,
        free,
        valueScore,
      };
    });
}

async function fetchOptionalGroqFree() {
  const key = process.env.GROQ_API_KEY;
  if (!key) return [];
  try {
    const res = await fetch('https://api.groq.com/openai/v1/models', {
      headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' },
    });
    if (!res.ok) return [];
    const json = await res.json();
    const raw = Array.isArray(json?.data) ? json.data : [];
    return raw.map((m) => ({
      id: `groq/${m.id}`,
      name: String(m.id),
      provider: 'groq',
      modelId: String(m.id),
      source: 'groq',
      contextLength: finiteNumber(m.context_window, 0),
      pricing: { inputPerMillion: 0, outputPerMillion: 0, combined1M1M: 0, currency: 'USD' },
      quality: { score: null, source: 'unknown', label: 'N/D' },
      free: true,
      valueScore: null,
    }));
  } catch {
    return [];
  }
}

async function main() {
  const openRouterModels = await fetchOpenRouterModels();
  const groqModels = await fetchOptionalGroqFree();
  const allModels = [...openRouterModels, ...groqModels];

  const intelligence = [...openRouterModels]
    .filter((m) => m.quality.score !== null)
    .sort((a, b) => (b.quality.score - a.quality.score) || (b.contextLength - a.contextLength))
    .slice(0, LIMIT);

  const free = [...allModels]
    .filter((m) => m.free)
    .sort((a, b) => ((b.quality.score ?? -1) - (a.quality.score ?? -1)) || (b.contextLength - a.contextLength))
    .slice(0, LIMIT);

  const value = [...openRouterModels]
    .filter((m) => !m.free && m.valueScore !== null)
    .sort((a, b) => (b.valueScore - a.valueScore) || ((b.quality.score ?? 0) - (a.quality.score ?? 0)))
    .slice(0, LIMIT);

  const catalog = {
    version: 1,
    generatedAt: new Date().toISOString(),
    source: {
      catalogUrl: OPENROUTER_MODELS_URL,
      fetchedAt: new Date().toISOString(),
      stale: false,
      modelCount: allModels.length,
      providers: ['openrouter', ...(groqModels.length ? ['groq'] : [])],
    },
    methodologyText: 'OpenRouter + Artificial Analysis / Design Arena. valueScore = calidad ÷ (3 × entrada + 1 × salida).',
    intelligence,
    free,
    value,
  };

  await fs.mkdir(OUTPUT_DIR, { recursive: true });
  await fs.writeFile(OUTPUT_FILE, JSON.stringify(catalog, null, 2), 'utf8');
  console.log(`catalog.json generado: ${allModels.length} modelos (${intelligence.length} intelligence, ${free.length} free, ${value.length} value)`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
