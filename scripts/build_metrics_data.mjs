#!/usr/bin/env node
/**
 * Builds scholar-metrics.json by combining:
 *  - Public Google Scholar profile (user=Re7-TLgAAAAJ) summary & yearly citations
 *  - OpenAlex author works (A5012771152) for per-paper citation timelines, FWCI,
 *    and the real citation/reference network (both Isaac's internal papers and
 *    external referenced literature).
 */
import fs from 'node:fs';
import path from 'node:path';

const SCHOLAR_USER = 'Re7-TLgAAAAJ';
const OPENALEX_AUTHOR = 'A5012771152';
const ROOT = process.cwd();
const PUBS_PATH = path.join(ROOT, 'publications.json');
const OUT_PATH = path.join(ROOT, 'scholar-metrics.json');

function normTitle(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function titleSim(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.includes(b) || b.includes(a)) return 0.92;
  const sa = new Set(a.split(' ').filter((w) => w.length > 2));
  const sb = new Set(b.split(' ').filter((w) => w.length > 2));
  if (!sa.size || !sb.size) return 0;
  let inter = 0;
  for (const w of sa) if (sb.has(w)) inter++;
  return inter / Math.max(sa.size, sb.size);
}

function classifyBroadCategory(title = '', topicName = '', subfieldName = '') {
  const t = String(title || '').toLowerCase();
  const blob = `${title} ${topicName} ${subfieldName}`.toLowerCase();
  if (/flapping|micro[- ]?air|micro[- ]?aerial|\bmavs?\b|wingbeat|biomimetic|split-cycle|quarter[- ]cycle|pzt|bimorph|insect[- ]?scale|tailless|robobee|at-scale robotic|wing flexibility|wing velocity|wing design/.test(t)) {
    return 'Micro Air Vehicles';
  }
  if (/pursu|evas|evad|differential game|game theory|capture|defender|attacker|engagement zone|reachability|barrier|isaacs|homicidal|target defense|perimeter defense|guarding|active target|turret/.test(t)) {
    return 'Pursuit-Evasion';
  }
  if (/dubins|minimal length|trajectory|path planning|optimal control|minimum-time|shortest|energy|bezier|optimization|pseudospectral|pontryagin|hamilton|bellman|dynamic programming|curvature|clothoid/.test(t)) {
    return 'Optimal Control';
  }
  if (/swarm|multi-vehicle|multi-agent|surveillance|isr|convoy|escort|ring|formation|relay|cooperative|team|coverage|routing|tsp|patrol|unmanned aerial/.test(t)) {
    return 'Swarms & ISR';
  }
  if (/guidance|control|flight|intercept|homing|missile|autopilot|aircraft|aerospace|navigation/.test(blob)) {
    return 'Guidance & Control';
  }
  return 'Guidance & Control';
}

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'IsaacWeintraubPortfolio/1.0 (mailto:isaac.weintraub@example.com)' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function fetchScholarProfile() {
  const base = `https://scholar.google.com/citations?user=${SCHOLAR_USER}&hl=en`;
  const pages = [0, 100];
  let summary = null;
  let yearlyCitations = [];
  const papers = [];

  for (const cstart of pages) {
    const res = await fetch(`${base}&cstart=${cstart}&pagesize=100`, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)' },
    });
    if (!res.ok) continue;
    const html = await res.text();

    if (!summary) {
      const stats = [...html.matchAll(/<td class="gsc_rsb_std">([^<]+)<\/td>/g)].map((m) => Number(m[1]));
      if (stats.length >= 6) {
        summary = {
          citationsAll: stats[0],
          citations5y: stats[1],
          hIndexAll: stats[2],
          hIndex5y: stats[3],
          i10IndexAll: stats[4],
          i10Index5y: stats[5],
        };
      }
      const years = [...html.matchAll(/class="gsc_g_t"[^>]*>(\d{4})<\/span>/g)].map((m) => Number(m[1]));
      const vals = [...html.matchAll(/class="gsc_g_al"[^>]*>(\d+)<\/span>/g)].map((m) => Number(m[1]));
      yearlyCitations = years.map((year, i) => ({ year, citations: vals[i] ?? 0 }));
    }

    const rowRegex = /<tr class="gsc_a_tr">([\s\S]*?)<\/tr>/g;
    let m;
    while ((m = rowRegex.exec(html)) !== null) {
      const row = m[1];
      const titleMatch = row.match(/class="gsc_a_at"[^>]*>([^<]+)<\/a>/);
      const citeMatch = row.match(/class="gsc_a_ac[^"]*"[^>]*>(\d*)/);
      const yearMatch = row.match(/class="gsc_a_h gsc_a_hc[^"]*"[^>]*>(\d{4})/);
      if (titleMatch) {
        papers.push({
          title: titleMatch[1].replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"'),
          citations: Number(citeMatch?.[1] || 0),
          year: Number(yearMatch?.[1] || 0),
        });
      }
    }
  }

  return {
    profileUrl: `https://scholar.google.com/citations?user=${SCHOLAR_USER}&hl=en`,
    summary: summary || {
      citationsAll: 1006,
      citations5y: 944,
      hIndexAll: 15,
      hIndex5y: 14,
      i10IndexAll: 26,
      i10Index5y: 22,
    },
    yearlyCitations,
    papers,
  };
}

async function fetchOpenAlexWorks() {
  const select = 'id,doi,title,publication_year,cited_by_count,referenced_works,counts_by_year,fwci,primary_topic';
  const data = await fetchJson(
    `https://api.openalex.org/works?filter=author.id:${OPENALEX_AUTHOR}&per-page=200&select=${select}`
  );
  return data.results || [];
}

async function fetchExternalWorks(ids) {
  const out = new Map();
  const batchSize = 50;
  const concurrency = 4;
  const select = 'id,doi,title,publication_year,cited_by_count,primary_topic,authorships';
  const batches = [];
  for (let i = 0; i < ids.length; i += batchSize) {
    batches.push(ids.slice(i, i + batchSize).map((id) => id.replace('https://openalex.org/', '')));
  }
  let cursor = 0;
  async function worker() {
    while (cursor < batches.length) {
      const idx = cursor++;
      const chunk = batches[idx];
      const url = `https://api.openalex.org/works?filter=openalex:${chunk.join('|')}&per-page=50&select=${select}`;
      try {
        const data = await fetchJson(url);
        for (const w of data.results || []) {
          out.set(w.id, w);
        }
      } catch (err) {
        console.warn(`Batch ${idx + 1}/${batches.length} warning:`, err.message);
      }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  return out;
}

async function main() {
  const pubs = JSON.parse(fs.readFileSync(PUBS_PATH, 'utf8'));
  console.log(`Loaded ${pubs.length} local publications.`);

  const [scholar, oaWorks] = await Promise.all([fetchScholarProfile(), fetchOpenAlexWorks()]);
  console.log(`Scholar: ${scholar.summary.citationsAll} cites, h=${scholar.summary.hIndexAll}, i10=${scholar.summary.i10IndexAll}, rows=${scholar.papers.length}`);
  console.log(`OpenAlex works fetched: ${oaWorks.length}`);

  // Match each local publication to OpenAlex & Google Scholar entries
  const oaById = new Map(oaWorks.map((w) => [w.id, w]));
  const oaToLocalId = new Map();
  const localToOa = new Map();
  const localToScholar = new Map();

  for (const pub of pubs) {
    const nt = normTitle(pub.title);

    let bestOa = null;
    let bestOaSim = 0;
    for (const w of oaWorks) {
      const sim = titleSim(nt, normTitle(w.title));
      if (sim > bestOaSim) {
        bestOaSim = sim;
        bestOa = w;
      }
    }
    if (bestOa && bestOaSim >= 0.72) {
      localToOa.set(pub.id, bestOa);
      if (!oaToLocalId.has(bestOa.id)) oaToLocalId.set(bestOa.id, pub.id);
    }

    let bestSch = null;
    let bestSchSim = 0;
    for (const sp of scholar.papers) {
      const sim = titleSim(nt, normTitle(sp.title));
      if (sim > bestSchSim) {
        bestSchSim = sim;
        bestSch = sp;
      }
    }
    if (bestSch && bestSchSim >= 0.72) {
      localToScholar.set(pub.id, bestSch);
    }
  }

  console.log(`Matched to OpenAlex: ${localToOa.size}/${pubs.length}, to Scholar: ${localToScholar.size}/${pubs.length}`);

  // Count frequency of every external referenced work across Isaac's papers
  const extFreq = new Map();
  const perPaperRawExt = new Map();
  for (const pub of pubs) {
    const w = localToOa.get(pub.id);
    if (!w) continue;
    const refs = w.referenced_works || [];
    const exts = [];
    for (const rid of refs) {
      if (oaToLocalId.has(rid)) continue; // internal self-citation
      extFreq.set(rid, (extFreq.get(rid) || 0) + 1);
      exts.push(rid);
    }
    perPaperRawExt.set(pub.id, exts);
  }

  // Fetch ALL external referenced papers across Isaac's entire archive (sorted by citation frequency)
  const selectedExtIds = [...extFreq.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => id);

  console.log(`Fetching metadata for all ${selectedExtIds.length} unique external referenced papers...`);
  const extDetails = await fetchExternalWorks(selectedExtIds);
  console.log(`Resolved ${extDetails.size} external reference works.`);

  const externalNodes = [];
  const keptExtSet = new Set();
  for (const id of selectedExtIds) {
    const w = extDetails.get(id);
    if (!w || !w.title || !w.publication_year) continue;
    const shortId = id.replace('https://openalex.org/', '');
    const firstAuthor = w.authorships?.[0]?.author?.display_name || 'Unknown';
    const category = classifyBroadCategory(
      w.title,
      w.primary_topic?.display_name || '',
      w.primary_topic?.subfield?.display_name || ''
    );
    keptExtSet.add(id);
    externalNodes.push({
      id: shortId,
      title: w.title,
      year: w.publication_year,
      firstAuthor,
      citations: w.cited_by_count || 0,
      citedByIsaacCount: extFreq.get(id) || 1,
      category,
      doi: w.doi || null,
    });
  }

  // Build per-paper metrics and internal/external reference links
  const papersMetrics = {};
  const citedByInternal = new Map();

  for (const pub of pubs) {
    const oa = localToOa.get(pub.id);
    const sch = localToScholar.get(pub.id);
    const oaCites = oa?.cited_by_count ?? 0;
    const schCites = sch?.citations ?? 0;
    const citations = Math.max(oaCites, schCites);

    const byYear = oa?.counts_by_year || [];
    const recentCitations2yr = byYear
      .filter((c) => c.year >= 2025)
      .reduce((s, c) => s + (c.cited_by_count || 0), 0);
    const recentCitations3yr = byYear
      .filter((c) => c.year >= 2024)
      .reduce((s, c) => s + (c.cited_by_count || 0), 0);

    const internalRefs = [];
    const externalRefs = [];
    for (const rid of oa?.referenced_works || []) {
      if (oaToLocalId.has(rid)) {
        const targetId = oaToLocalId.get(rid);
        if (targetId && targetId !== pub.id && !internalRefs.includes(targetId)) {
          internalRefs.push(targetId);
          citedByInternal.set(targetId, (citedByInternal.get(targetId) || 0) + 1);
        }
      } else if (keptExtSet.has(rid)) {
        const shortId = rid.replace('https://openalex.org/', '');
        if (!externalRefs.includes(shortId)) externalRefs.push(shortId);
      }
    }

    papersMetrics[pub.id] = {
      citations,
      recentCitations2yr,
      recentCitations3yr,
      fwci: oa?.fwci != null ? Number(oa.fwci.toFixed(2)) : null,
      refCount: (oa?.referenced_works || []).length,
      internalRefs,
      externalRefs,
      citedByInternalCount: 0,
      oaId: oa ? oa.id.replace('https://openalex.org/', '') : null,
    };
  }

  for (const [id, cnt] of citedByInternal.entries()) {
    if (papersMetrics[id]) papersMetrics[id].citedByInternalCount = cnt;
  }

  // Compute historical H-index, i10-index, and cumulative citations by year (2014..2026)
  // Using per-paper OpenAlex yearly citations + Google Scholar yearly totals
  const yearsRange = [];
  for (let y = 2014; y <= 2026; y++) yearsRange.push(y);

  const scholarYearMap = new Map(scholar.yearlyCitations.map((r) => [r.year, r.citations]));
  const trajectory = [];
  let cumCites = 0;

  for (const y of yearsRange) {
    const yearlyCites = scholarYearMap.get(y) ?? 0;
    cumCites += yearlyCites;

    // Cumulative citations per work up to year y (from OpenAlex counts_by_year)
    const cumPerWork = [];
    for (const w of oaWorks) {
      if ((w.publication_year || 9999) > y) continue;
      let wc = 0;
      for (const cy of w.counts_by_year || []) {
        if (cy.year <= y) wc += cy.cited_by_count || 0;
      }
      cumPerWork.push(wc);
    }
    cumPerWork.sort((a, b) => b - a);
    let h = 0;
    for (let i = 0; i < cumPerWork.length; i++) {
      if (cumPerWork[i] >= i + 1) h = i + 1;
      else break;
    }
    const i10 = cumPerWork.filter((c) => c >= 10).length;

    const pubsInYear = pubs.filter((p) => Number(p.year) === y).length;
    trajectory.push({
      year: y,
      citations: yearlyCites,
      cumulativeCitations: cumCites,
      hIndex: y === 2026 ? scholar.summary.hIndexAll : h,
      i10Index: y === 2026 ? scholar.summary.i10IndexAll : i10,
      publications: pubsInYear,
    });
  }

  // Ensure monotonic non-decreasing h-index and i10-index across years
  for (let i = 1; i < trajectory.length; i++) {
    trajectory[i].hIndex = Math.max(trajectory[i].hIndex, trajectory[i - 1].hIndex);
    trajectory[i].i10Index = Math.max(trajectory[i].i10Index, trajectory[i - 1].i10Index);
  }

  const output = {
    generatedAt: new Date().toISOString(),
    scholar: {
      profileUrl: scholar.profileUrl,
      ...scholar.summary,
    },
    trajectory,
    papers: papersMetrics,
    externalNodes,
  };

  fs.writeFileSync(OUT_PATH, JSON.stringify(output, null, 2));
  console.log(`Wrote ${OUT_PATH}`);
  console.log(`External nodes: ${externalNodes.length}, Internal edges: ${Object.values(papersMetrics).reduce((s, m) => s + m.internalRefs.length, 0)}, External edges: ${Object.values(papersMetrics).reduce((s, m) => s + m.externalRefs.length, 0)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
