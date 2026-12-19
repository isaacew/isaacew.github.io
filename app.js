import { education, experiences, profile, skills } from './site-data.js';
import { AmbientField } from './constellation.js';
import { ART_STYLE_GROUPS, ART_STYLE_THEMES } from './art-styles.js';
import { ArtBackdropEngine } from './art-backdrop.js';

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];

const THEMES = {
  dark: { name: 'Cyber-Noir', subtitle: 'Carbon & Volt', scheme: 'dark', bg: '#07080b', primary: '#d4ff2b', clear: '#2dd4bf' },
  light: { name: 'Titanium Lab', subtitle: 'Chalk & Carbon', scheme: 'light', bg: '#f1f0ec', primary: '#111216', clear: '#0f766e' },
  oxblood: { name: 'Oxblood', subtitle: 'Burgundy & Gilt', scheme: 'dark', bg: '#110608', primary: '#ea546c', clear: '#4ecdc4' },
  gruvbox: { name: 'Gruvbox', subtitle: 'Amber & Charcoal', scheme: 'dark', bg: '#1d2021', primary: '#fabd2f', clear: '#8ec07c' },
  'oil-slick': { name: 'Oil-Slick', subtitle: 'Petrol & Prism', scheme: 'dark', bg: '#06090e', primary: '#22e6d6', clear: '#34d399' },
  grass: { name: 'Grass', subtitle: 'Meadow & Moss', scheme: 'light', bg: '#eef5ea', primary: '#22702c', clear: '#0f766e' },
  nord: { name: 'Nord', subtitle: 'Polar & Frost', scheme: 'dark', bg: '#242933', primary: '#88c0d0', clear: '#a3be8c' },
  'neon-glam': { name: 'Neon Glam', subtitle: 'Fuchsia & Velvet', scheme: 'dark', bg: '#0b0613', primary: '#ff47b8', clear: '#38f2ff' },
  bamdone: { name: 'BamDone!', subtitle: 'Pop-Art Halftone', scheme: 'light', bg: '#ffdf38', primary: '#ff5500', clear: '#059669' },
};

const ALL_THEMES = { ...THEMES, ...ART_STYLE_THEMES };

const QUICK_THEME_KEYS = ['nord', 'dark', 'light', 'oxblood', 'oil-slick', 'gruvbox', 'neon-glam', 'bamdone'];

const BROAD_CATEGORIES = [
  'Pursuit-Evasion',
  'Optimal Control',
  'Swarms & ISR',
  'Guidance & Control',
  'Micro Air Vehicles',
];

const LINEAGE_EXCLUDED_IDS = new Set(['evans2009millionaire']);

const RANK_PRESETS = {
  balanced: { query: 50, freshness: 25, impact: 25 },
  freshness: { query: 25, freshness: 60, impact: 15 },
  impact: { query: 25, freshness: 15, impact: 60 },
  query_strict: { query: 84, freshness: 8, impact: 8 },
};

const LIGHTNING_PRESETS = {
  off: { freq: 0, strength: 0 },
  subtle: { freq: 50, strength: 60 },
  default: { freq: 100, strength: 100 },
  storm: { freq: 190, strength: 140 },
  max: { freq: 300, strength: 200 },
};

const STARTERS = {
  relay: 'Cooperative Forward Pass',
  cbf: 'control barrier evasion',
  dubins: 'Dubins intercept',
  vonmoll: 'Von Moll',
};

const BAM_WORDS = {
  search: ['KA-POW!', 'BAM!', 'ZOWIE!', 'WHAM!'],
  pin: ['BAM! DONE!', 'POW!', 'BAMDONE!', 'WHAM!'],
  copy: ['ZAP!', 'ZING!', 'WHOOSH!', 'ZIP!'],
  click: ['BAM!', 'POW!', 'ZAP!', 'WHAM!', 'ZOWIE!', 'BIFF!'],
};

const BAM_PALETTES = [
  { outer: '#ff5500', inner: '#ffe033', text: '#fffbe6', accent: '#ff2a55' },
  { outer: '#ffe033', inner: '#ff5500', text: '#ffe84a', accent: '#0096ff' },
  { outer: '#ff2a55', inner: '#ffdd22', text: '#fffdf0', accent: '#ff7a00' },
];

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'of', 'for', 'in', 'on', 'to', 'with', 'by', 'at', 'from', 'as', 'is', 'are', 'using', 'via',
]);

const PAGE_SIZE = 18;

const state = {
  publications: [],
  scored: [],
  metricsData: null,
  externalById: new Map(),
  activeTokens: [],
  theme: 'nord',
  activeTab: 'explore',
  isWorkspaceActive: false,
  viewMode: 'list', // list | plot
  density: 'detailed', // detailed | compact
  query: '',
  quickFilter: '',
  domain: '',
  venueGroup: '',
  year: '',
  coauthor: '',
  pdfOnly: false,
  imageOnly: false,
  leadOnly: false,
  pinnedOnly: false,
  sort: 'newest',
  weights: { ...RANK_PRESETS.balanced },
  rankPreset: 'balanced',
  visibleCount: PAGE_SIZE,
  pinned: new Set(JSON.parse(localStorage.getItem('iw_pinned_papers') || '[]')),
  plotShowMyEdges: true,
  plotShowPillars: false, // Optional toggle: show top ~31 external papers cited >=5x
  plotLockedId: null, // Click-to-lock node ID (Isaac paper or pillar)
  plotHoverId: null,
  ambientEnabled: localStorage.getItem('iw_ambient_3d') !== '0',
  reactiveLightning: localStorage.getItem('iw_reactive_lightning') !== '0',
  clickLightning: localStorage.getItem('iw_click_lightning') !== '0',
  lightningFreq: Number(localStorage.getItem('iw_lightning_freq') ?? 100),
  lightningStrength: Number(localStorage.getItem('iw_lightning_strength') ?? 100),
};

let ambientField = null;
let artBackdrop = null;
let toastTimer = null;
let lastBamAt = 0;
let bamUid = 0;

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[ch]));
}

function truncate(text, limit = 185) {
  if (!text) return '';
  return text.length <= limit ? text : `${text.slice(0, limit).trimEnd()}…`;
}

function foldText(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function tokenize(str) {
  const folded = foldText(str);
  const raw = folded
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
  const deduped = [...new Set(raw)];
  const meaningful = deduped.filter((w) => !STOP_WORDS.has(w));
  return meaningful.length ? meaningful : deduped;
}

function parseQuery(str) {
  const raw = String(str || '').trim();
  const phrases = [];
  const withoutPhrases = raw.replace(/"([^"]+)"/g, (_, inner) => {
    const clean = foldText(inner).replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
    if (clean) phrases.push(clean);
    return ' ';
  });
  const tokens = tokenize(withoutPhrases);
  const fullPhrase = foldText(raw).replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  return { raw, fullPhrase, phrases, tokens };
}

function fuzzyEditWithin1(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
    } else {
      edits++;
      if (edits > 1) return false;
      if (a.length > b.length) i++;
      else if (b.length > a.length) j++;
      else { i++; j++; }
    }
  }
  if (i < a.length || j < b.length) edits++;
  return edits <= 1;
}

function matchTokenInWords(tok, wordList, joinedText) {
  if (!tok) return 0;
  for (const w of wordList) if (w === tok) return 1.0;
  for (const w of wordList) {
    if (w.startsWith(tok) || (tok.length >= 4 && tok.startsWith(w) && w.length >= 4)) return 0.9;
  }
  if (tok.length >= 3 && joinedText.includes(tok)) return 0.72;
  if (tok.length >= 5) {
    for (const w of wordList) {
      if (w.length >= 4 && w[0] === tok[0] && fuzzyEditWithin1(tok, w)) return 0.65;
    }
  }
  return 0;
}

function highlightMatches(text, tokens) {
  const safe = esc(text || '');
  if (!tokens || !tokens.length || !safe) return safe;
  const escaped = tokens
    .filter((t) => t.length >= 2)
    .sort((a, b) => b.length - a.length)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!escaped.length) return safe;
  const re = new RegExp(`(${escaped.join('|')})`, 'gi');
  return safe.replace(re, '<mark class="hl">$1</mark>');
}

function normalizeAuthorName(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (s.includes(',')) {
    const [last, first] = s.split(',').map((p) => p.trim());
    return `${first} ${last}`.replace(/\s+/g, ' ').trim();
  }
  return s.replace(/\s+/g, ' ');
}

function isIsaacName(name) {
  return /weintraub/i.test(name || '');
}

function classifyVenue(venue = '') {
  const v = venue.toLowerCase();
  if (/aiaa|scitech|aviation|jgcd|jais|guidance, control, and dynamics|aerospace information/.test(v)) return 'AIAA';
  if (/ieee|cdc|acc|icuas|iros|icra|transactions on|control systems|american control/.test(v)) return 'IEEE';
  if (/arxiv|preprint/.test(v)) return 'Preprint';
  if (/journal|transactions|automatica|optimization|dynamic games|ifac|robotics|systems/.test(v)) return 'Journal';
  return 'Other';
}

function classifyDomain(pub) {
  const title = (pub.title || '').toLowerCase();
  const blob = `${pub.title} ${pub.abstract || ''} ${pub.venue || ''}`.toLowerCase();
  if (/flapping|micro[- ]?air|micro[- ]?aerial|\bmavs?\b|wingbeat|biomimetic|split-cycle|quarter[- ]cycle|pzt|bimorph|tailless|wing flexibility|wing velocity|wing design/.test(title)) {
    return 'Micro Air Vehicles';
  }
  if (/millionaire|50:50 lifeline/.test(title)) {
    return 'Probability & Statistics';
  }
  if (/pursu|evas|evad|game|capture|defender|attacker|engagement zone|reachability|barrier/.test(blob)) {
    return 'Pursuit-Evasion';
  }
  if (/dubins|trajectory|path planning|optimal control|minimum-time|shortest|energy|bézier|bezier|optimization|pseudospectral/.test(blob)) {
    return 'Optimal Control';
  }
  if (/swarm|multi-vehicle|multi-agent|surveillance|isr|convoy|escort|ring|formation|relay|cooperative|team/.test(blob)) {
    return 'Swarms & ISR';
  }
  return 'Guidance & Control';
}

// ==================== 3-METRIC FRESHNESS & 3-METRIC IMPACT ENGINE ====================
function enrichPublications(rawList, metricsData) {
  const paperMetrics = metricsData?.papers || {};
  const extNodes = metricsData?.externalNodes || [];
  const extMap = new Map(extNodes.map((n) => [n.id, n]));
  state.externalById = extMap;

  const maxYear = Math.max(...rawList.map((p) => Number(p.year) || 2020), 2027);
  const minYear = Math.min(...rawList.map((p) => Number(p.year) || 2020), 2009);
  const yearSpan = Math.max(maxYear - minYear, 1);

  const pubYearById = new Map(rawList.map((p) => [p.id, Number(p.year) || 2020]));

  const allCites = rawList.map((p) => paperMetrics[p.id]?.citations || 0);
  const maxCites = Math.max(...allCites, 1);
  const allRecent = rawList.map((p) => paperMetrics[p.id]?.recentCitations2yr || 0);
  const maxRecent = Math.max(...allRecent, 1);
  const allLineage = rawList.map((p) => paperMetrics[p.id]?.citedByInternalCount || 0);
  const maxLineage = Math.max(...allLineage, 1);

  return rawList.map((pub) => {
    const m = paperMetrics[pub.id] || {};
    const authorsNorm = (pub.authors || []).map(normalizeAuthorName).filter(Boolean);
    const isLeadAuthor = authorsNorm.length > 0 && isIsaacName(authorsNorm[0]);
    const year = Number(pub.year) || 2020;
    const venueGroup = classifyVenue(pub.venue || '');
    const domain = classifyDomain(pub);

    const citations = m.citations || 0;
    const recentCitations2yr = m.recentCitations2yr || 0;
    const fwci = m.fwci != null ? Number(m.fwci) : null;
    const refCount = m.refCount || 0;
    const internalRefs = m.internalRefs || [];
    const externalRefs = m.externalRefs || [];
    const citedByInternalCount = m.citedByInternalCount || 0;

    // --- OUTER RING: FRESHNESS SCORE (3 metrics) ---
    // 1. Publication Recency (0-100): smooth decay favoring 2023-2027
    const age = Math.max(0, 2027 - year);
    const recencyMetric = Math.round(100 * Math.exp(-age / 5.5));
    // 2. Recent Citation Velocity (0-100): log-scaled 2-yr citation activity (with recent-paper baseline for brand-new 2026-2027 works)
    const velocityRaw = recentCitations2yr > 0
      ? (Math.log1p(recentCitations2yr) / Math.log1p(maxRecent)) * 100
      : year >= 2026 ? 55 : year === 2025 ? 32 : 8;
    const velocityMetric = Math.round(Math.min(100, velocityRaw));
    // 3. Reference Currency (0-100): median/mean year of cited internal+external references relative to 2026
    const refYears = [
      ...internalRefs.map((id) => pubYearById.get(id)).filter(Boolean),
      ...externalRefs.map((id) => extMap.get(id)?.year).filter(Boolean),
    ];
    let refCurrencyMetric;
    if (refYears.length) {
      const meanRefYear = refYears.reduce((s, y) => s + y, 0) / refYears.length;
      refCurrencyMetric = Math.round(Math.max(10, Math.min(100, ((meanRefYear - 1995) / (2025 - 1995)) * 100)));
    } else {
      refCurrencyMetric = Math.round(((year - minYear) / yearSpan) * 70 + 20);
    }

    const freshnessScore = Math.max(
      5,
      Math.min(99, Math.round(0.45 * recencyMetric + 0.35 * velocityMetric + 0.2 * refCurrencyMetric))
    );

    // --- INNER RING: IMPACT SCORE (3 metrics) ---
    // 1. Total Citations (0-100): log-normalized against highest-cited paper
    const totalCiteMetric = Math.round((Math.log1p(citations) / Math.log1p(maxCites)) * 100);
    // 2. Field-Weighted Citation Impact / FWCI (0-100): OpenAlex FWCI normalized (1.0 = world avg ~45, 5+ ~85, 15+ ~99)
    let fwciMetric;
    if (fwci != null && fwci > 0) {
      fwciMetric = Math.round(Math.min(100, (Math.log1p(fwci * 2.2) / Math.log1p(25)) * 100));
    } else {
      // Fallback for brand-new/preprint papers without FWCI yet: venue prestige + age-adjusted citation rate
      const venueBase = venueGroup === 'Journal' ? 52 : venueGroup === 'AIAA' || venueGroup === 'IEEE' ? 44 : 34;
      fwciMetric = Math.min(90, Math.round(venueBase + (citations / Math.max(1, age + 1)) * 9));
    }
    // 3. Internal Lineage Influence (0-100): how many subsequent papers by Isaac build on & cite this work (plus featured/lead anchor bonus)
    const lineageNorm = (Math.log1p(citedByInternalCount) / Math.log1p(maxLineage)) * 85;
    const lineageMetric = Math.round(Math.min(100, lineageNorm + (pub.featured ? 15 : isLeadAuthor ? 10 : 0)));

    const impactScore = Math.max(
      5,
      Math.min(99, Math.round(0.45 * totalCiteMetric + 0.35 * fwciMetric + 0.2 * lineageMetric))
    );

    const titleFold = foldText(pub.title || '');
    const authorsFold = foldText(`${authorsNorm.join(' ')} ${(pub.authors || []).join(' ')}`);
    const abstractFold = foldText(pub.abstract || '');
    const venueFold = foldText(`${pub.venue || ''} ${venueGroup} ${domain} ${year}`);
    const searchBlob = `${titleFold} ${authorsFold} ${abstractFold} ${venueFold}`;
    const wordsOf = (s) => s.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);

    return {
      ...pub,
      year,
      authorsNorm,
      authorCount: authorsNorm.length || 1,
      isLeadAuthor,
      venueGroup,
      domain,
      citations,
      recentCitations2yr,
      fwci,
      refCount,
      internalRefs,
      externalRefs,
      citedByInternalCount,
      freshnessScore,
      freshnessParts: {
        recency: recencyMetric,
        velocity: velocityMetric,
        refCurrency: refCurrencyMetric,
      },
      impactScore,
      impactParts: {
        totalCites: totalCiteMetric,
        fwci: fwciMetric,
        lineage: lineageMetric,
      },
      titleFold,
      authorsFold,
      abstractFold,
      venueFold,
      titleWords: wordsOf(titleFold),
      authorWords: wordsOf(authorsFold),
      abstractWords: wordsOf(abstractFold),
      venueWords: wordsOf(venueFold),
      searchBlob,
    };
  });
}

function evaluateQueryMatch(pub, parsed, domainBoost) {
  const { fullPhrase, phrases, tokens } = parsed;
  if (!tokens.length && !phrases.length) {
    let base = 68;
    if (pub.featured) base += 22;
    if (domainBoost && pub.domain === domainBoost) base += 10;
    return { matched: true, queryFit: Math.min(100, base), matchedCount: 0, totalTerms: 0 };
  }

  for (const ph of phrases) {
    if (!pub.searchBlob.includes(ph)) {
      return { matched: false, queryFit: 0, matchedCount: 0, totalTerms: tokens.length + phrases.length };
    }
  }

  let matchedCount = 0;
  let weightedSum = 0;
  let titleHits = 0;
  let authorHits = 0;
  let phraseBonus = 0;

  if (fullPhrase.length >= 4) {
    if (pub.titleFold.includes(fullPhrase)) phraseBonus += 24;
    else if (pub.authorsFold.includes(fullPhrase)) phraseBonus += 24;
    else if (pub.abstractFold.includes(fullPhrase) || pub.venueFold.includes(fullPhrase)) phraseBonus += 14;
  }
  if (phrases.length) phraseBonus += 18;

  for (const tok of tokens) {
    const tScore = matchTokenInWords(tok, pub.titleWords, pub.titleFold);
    const aScore = matchTokenInWords(tok, pub.authorWords, pub.authorsFold);
    const absScore = matchTokenInWords(tok, pub.abstractWords, pub.abstractFold);
    const vScore = matchTokenInWords(tok, pub.venueWords, pub.venueFold);

    const best = Math.max(tScore * 1.35, aScore * 1.35, vScore * 1.05, absScore * 0.95);
    if (best > 0) {
      matchedCount += 1;
      weightedSum += best;
      if (tScore > 0) titleHits += 1;
      if (aScore > 0) authorHits += 1;
    }
  }

  const totalTokens = tokens.length;
  if (totalTokens === 0) {
    return { matched: true, queryFit: Math.min(100, 82 + phraseBonus), matchedCount: phrases.length, totalTerms: phrases.length };
  }

  const required = totalTokens <= 3 ? totalTokens : Math.max(2, Math.ceil(totalTokens * 0.55));
  if (matchedCount < required) {
    return { matched: false, queryFit: 0, matchedCount, totalTerms: totalTokens };
  }

  const coverageRatio = matchedCount / totalTokens;
  const fieldQuality = weightedSum / totalTokens;
  const fieldBonus = (titleHits > 0 ? 12 : 0) + (authorHits > 0 ? 12 : 0);
  const rawScore = coverageRatio * 52 + Math.min(1.35, fieldQuality) * 26 + fieldBonus + phraseBonus;

  return {
    matched: true,
    queryFit: Math.max(12, Math.min(100, Math.round(rawScore))),
    matchedCount,
    totalTerms: totalTokens,
  };
}

function scoreAndFilter() {
  const combinedQuery = `${state.query} ${state.quickFilter}`.trim();
  const parsed = parseQuery(combinedQuery);
  const hasQuery = parsed.tokens.length > 0 || parsed.phrases.length > 0;
  const w = state.weights;

  const results = [];
  for (const pub of state.publications) {
    if (state.domain && pub.domain !== state.domain) continue;
    if (state.venueGroup && pub.venueGroup !== state.venueGroup) continue;
    if (state.year && String(pub.year) !== String(state.year)) continue;
    if (state.coauthor && !pub.authorsNorm.some((a) => foldText(a) === foldText(state.coauthor))) continue;
    if (state.pdfOnly && !pub.pdfPath) continue;
    if (state.imageOnly && !pub.imagePath) continue;
    if (state.leadOnly && !pub.isLeadAuthor) continue;
    if (state.pinnedOnly && !state.pinned.has(pub.id)) continue;

    const evalRes = evaluateQueryMatch(pub, parsed, state.domain);
    if (!evalRes.matched) continue;

    const effQueryW = hasQuery ? Math.max(w.query, 68) : w.query;
    const effTotalW = Math.max(1, effQueryW + w.freshness + w.impact);
    const rankScore = Math.round(
      (evalRes.queryFit * effQueryW +
        pub.freshnessScore * w.freshness +
        pub.impactScore * w.impact) /
        effTotalW
    );

    results.push({
      ...pub,
      queryFit: evalRes.queryFit,
      rankScore: Math.max(1, Math.min(99, rankScore)),
      matchedCount: evalRes.matchedCount,
      totalTerms: evalRes.totalTerms,
    });
  }

  results.sort((a, b) => {
    if (state.sort === 'newest') return b.year - a.year || b.matchedCount - a.matchedCount || b.rankScore - a.rankScore;
    if (state.sort === 'oldest') return a.year - b.year || b.impactScore - a.impactScore;
    if (state.sort === 'freshness') return b.freshnessScore - a.freshnessScore || b.impactScore - a.impactScore;
    if (state.sort === 'impact') return b.impactScore - a.impactScore || b.citations - a.citations;
    if (state.sort === 'citations') return b.citations - a.citations || b.year - a.year;
    return (
      b.matchedCount - a.matchedCount ||
      b.rankScore - a.rankScore ||
      b.year - a.year
    );
  });

  state.scored = results;
  state.activeTokens = parsed.tokens;
  return results;
}

// ==================== TOAST & BAMDONE STARBURST ====================
function showToast(msg) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2400);
}

function buildStarburstPolygon(cx, cy, spikes, outerRx, outerRy, innerRx, innerRy) {
  const pts = [];
  const total = spikes * 2;
  for (let i = 0; i < total; i++) {
    const angle = (Math.PI * 2 * i) / total - Math.PI / 2;
    const isOuter = i % 2 === 0;
    const jitter = isOuter ? 0.92 + ((i * 7) % 5) * 0.045 : 0.88 + ((i * 3) % 4) * 0.05;
    const rx = (isOuter ? outerRx : innerRx) * jitter;
    const ry = (isOuter ? outerRy : innerRy) * jitter;
    pts.push(`${(cx + Math.cos(angle) * rx).toFixed(1)},${(cy + Math.sin(angle) * ry).toFixed(1)}`);
  }
  return pts.join(' ');
}

const LICHTENSTEIN_PALETTES = [
  { outer: '#e11d2e', inner: '#ffe01b', text: '#ffffff', accent: '#0057b8' },
  { outer: '#0057b8', inner: '#ffe01b', text: '#e11d2e', accent: '#e11d2e' },
  { outer: '#ffe01b', inner: '#ffffff', text: '#e11d2e', accent: '#0057b8' },
];
const LICHTENSTEIN_WORDS = ['WHAAM!', 'CRACK!', 'VAROOM!', 'BLAM!', 'TAKKA!'];

function triggerBamBurst(category = 'click', { word = '', x = null, y = null, force = false } = {}) {
  const isPop = state.theme === 'ben-day-pop';
  if (!force && state.theme !== 'bamdone' && !isPop) return;
  const layer = $('#bam-burst-layer');
  if (!layer) return;
  const now = performance.now();
  if (!force && now - lastBamAt < 220) return;
  lastBamAt = now;

  const list = isPop ? LICHTENSTEIN_WORDS : (BAM_WORDS[category] || BAM_WORDS.click);
  const text = word || list[Math.floor(Math.random() * list.length)];
  const pals = isPop ? LICHTENSTEIN_PALETTES : BAM_PALETTES;
  const pal = pals[bamUid % pals.length];
  const patId = `bam-ht-${++bamUid}`;
  const rot = (Math.random() * 18 - 9).toFixed(1);
  const vw = window.innerWidth || 1200;
  const vh = window.innerHeight || 800;
  const px = x !== null ? Math.max(115, Math.min(vw - 115, x)) : Math.round(vw * (0.3 + Math.random() * 0.4));
  const py = y !== null ? Math.max(90, Math.min(vh - 90, y)) : Math.round(vh * (0.24 + Math.random() * 0.36));

  const outerPts = buildStarburstPolygon(130, 88, 15, 122, 78, 72, 46);
  const innerPts = buildStarburstPolygon(130, 88, 15, 96, 60, 56, 35);
  const fontSize = text.length >= 9 ? 32 : text.length >= 7 ? 38 : 44;

  const node = document.createElement('div');
  node.className = 'bam-burst';
  node.style.left = `${px}px`;
  node.style.top = `${py}px`;
  node.style.setProperty('--bam-rot', `${rot}deg`);
  node.innerHTML = `
    <svg class="bam-burst-svg" viewBox="0 0 260 176" aria-hidden="true">
      <defs>
        <pattern id="${patId}" width="8" height="8" patternUnits="userSpaceOnUse">
          <circle cx="4" cy="4" r="1.9" fill="${pal.accent}" fill-opacity="0.34" />
        </pattern>
      </defs>
      <polygon points="${outerPts}" fill="${pal.outer}" stroke="#111111" stroke-width="5.5" stroke-linejoin="round"/>
      <polygon points="${innerPts}" fill="${pal.inner}" stroke="#111111" stroke-width="3.5" stroke-linejoin="round"/>
      <polygon points="${innerPts}" fill="url(#${patId})"/>
      <text x="130" y="102" text-anchor="middle" font-size="${fontSize}" fill="${pal.text}" class="bam-burst-text">${esc(text)}</text>
    </svg>
  `;
  layer.appendChild(node);
  setTimeout(() => node.remove(), 960);
}

// ==================== THEME, 3D LIGHTNING & BESPOKE ART BACKDROP ENGINE ====================
function syncActiveBackdrop() {
  const isArtStyle = Boolean(ART_STYLE_THEMES[state.theme]);
  const threeCanvas = $('#ambient-canvas');
  const artCanvas = $('#art-backdrop-canvas');

  if (!state.ambientEnabled) {
    threeCanvas?.classList.add('hidden');
    artCanvas?.classList.add('hidden');
    ambientField?.pause();
    artBackdrop?.pause();
    return;
  }

  if (isArtStyle) {
    threeCanvas?.classList.add('hidden');
    ambientField?.pause();
    artCanvas?.classList.remove('hidden');
    artBackdrop?.setStyle(state.theme);
    artBackdrop?.start();
  } else {
    artCanvas?.classList.add('hidden');
    artBackdrop?.pause();
    threeCanvas?.classList.remove('hidden');
    ambientField?.setTheme(state.theme);
    ambientField?.start();
  }
}

function pulseBackdrop(intensity = 0.7) {
  if (!state.reactiveLightning || !state.ambientEnabled) return;
  if (ART_STYLE_THEMES[state.theme]) {
    artBackdrop?.triggerSurge(intensity);
    return;
  }
  if (!ambientField) return;
  if (typeof ambientField.triggerActionSurge === 'function') {
    ambientField.triggerActionSurge(intensity);
  } else if (typeof ambientField.pulse === 'function') {
    ambientField.pulse(intensity);
  }
}

function applyTheme(themeKey, { announce = false } = {}) {
  const key = ALL_THEMES[themeKey] ? themeKey : 'nord';
  const meta = ALL_THEMES[key];
  const isArtStyle = Boolean(ART_STYLE_THEMES[key]);
  state.theme = key;
  document.documentElement.setAttribute('data-theme', key);
  localStorage.setItem('iw_theme_v2', key);

  $$('[data-set-theme]').forEach((btn) => {
    const active = btn.dataset.setTheme === key;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  $('#btn-open-art-styles')?.classList.toggle('is-art-active', isArtStyle);
  const activeLbl = $('#art-style-active-label');
  if (activeLbl) activeLbl.textContent = `Active: ${meta.name}`;

  const hintPill = $('#art-hint-pill');
  if (hintPill) {
    if (isArtStyle) {
      $('#art-hint-name').textContent = meta.name;
      $('#art-hint-text').textContent = meta.subtitle;
      hintPill.classList.remove('hidden');
    } else {
      hintPill.classList.add('hidden');
    }
  }

  syncActiveBackdrop();
  if (state.viewMode === 'plot') renderReferencePlot();
  if (state.isWorkspaceActive && state.viewMode === 'list') renderPapersList();
  if (state.metricsData) renderScholarCharts();

  pulseBackdrop(0.85);
  if (key === 'bamdone' && announce) {
    triggerBamBurst('pin', { word: 'BAM! DONE!', force: true });
  }
  if (announce) showToast(`Style switched to ${meta.name}`);
}

function applyLightningSettings(freqPct, strPct) {
  state.lightningFreq = Math.max(0, Math.min(300, Number(freqPct) || 0));
  state.lightningStrength = Math.max(0, Math.min(200, Number(strPct) || 0));
  localStorage.setItem('iw_lightning_freq', String(state.lightningFreq));
  localStorage.setItem('iw_lightning_strength', String(state.lightningStrength));

  $('#set-lightning-freq').value = String(state.lightningFreq);
  $('#set-lightning-strength').value = String(state.lightningStrength);
  $('#val-lightning-freq').textContent = state.lightningFreq === 0 ? 'Off' : state.lightningFreq >= 280 ? 'Max' : `${state.lightningFreq}%`;
  $('#val-lightning-strength').textContent = state.lightningStrength === 0 ? 'Off' : state.lightningStrength >= 190 ? 'Max' : `${state.lightningStrength}%`;

  if (ambientField?.setLightningConfig) {
    ambientField.setLightningConfig({
      frequency: state.lightningFreq / 100,
      strength: state.lightningStrength / 100,
    });
  }
}

function applyAmbientToggle(enabled) {
  state.ambientEnabled = Boolean(enabled);
  localStorage.setItem('iw_ambient_3d', state.ambientEnabled ? '1' : '0');
  $('#set-ambient-3d').checked = state.ambientEnabled;
  $('#set-lightning-controls')?.classList.toggle('is-dimmed', !state.ambientEnabled);
  syncActiveBackdrop();
}

function renderThemeSelectors() {
  const bar = $('#quick-theme-bar');
  if (bar) {
    bar.innerHTML = QUICK_THEME_KEYS.map((key) => {
      const t = THEMES[key];
      return `<button type="button" class="theme-dot-btn ${key === state.theme ? 'active' : ''}" data-set-theme="${key}" title="Theme: ${esc(t.name)}" aria-label="Switch to ${esc(t.name)} theme" style="background:linear-gradient(135deg, ${t.bg} 45%, ${t.primary} 46%)"></button>`;
    }).join('');
  }

  const grid = $('#theme-card-grid');
  if (grid) {
    grid.innerHTML = Object.entries(THEMES)
      .map(
        ([key, t]) => `
        <button type="button" class="theme-choice ${key === state.theme ? 'active' : ''}" data-set-theme="${key}" aria-pressed="${key === state.theme}">
          <span class="theme-swatch" style="background:${t.bg}"><i style="background:${t.primary}"></i></span>
          <span><strong>${esc(t.name)}</strong><small>${esc(t.subtitle)}</small></span>
        </button>
      `
      )
      .join('');
  }

  const artBody = $('#art-styles-body');
  if (artBody) {
    artBody.innerHTML = ART_STYLE_GROUPS.map((groupName) => {
      const entries = Object.entries(ART_STYLE_THEMES).filter(([, s]) => s.group === groupName);
      const cards = entries
        .map(([key, s]) => {
          const bars = (s.swatches || [s.bg, s.primary, s.clear])
            .map((hex) => `<span style="background:${hex}"></span>`)
            .join('');
          return `
            <button type="button" class="art-style-card ${key === state.theme ? 'active' : ''}" data-set-theme="${key}" aria-pressed="${key === state.theme}">
              <span class="art-style-preview" aria-hidden="true">${bars}</span>
              <span class="art-style-meta">
                <strong>${esc(s.name)}</strong>
                <small>${esc(s.subtitle)}</small>
              </span>
            </button>
          `;
        })
        .join('');
      return `
        <section class="style-group-block">
          <div class="insp-section-title" style="margin-bottom:0">${esc(groupName)}</div>
          <div class="style-gallery-grid">${cards}</div>
        </section>
      `;
    }).join('');
  }

  $$('[data-set-theme]').forEach((btn) => {
    btn.addEventListener('click', () => applyTheme(btn.dataset.setTheme, { announce: true }));
  });
}

// ==================== DUAL RINGS: OUTER FRESHNESS / INNER IMPACT ====================
function renderScoreRing(pub) {
  const fresh = pub.freshnessScore;
  const imp = pub.impactScore;
  const themeMeta = ALL_THEMES[state.theme] || ALL_THEMES.nord;

  const rOut = 25.5;
  const cOut = 2 * Math.PI * rOut;
  const offOut = cOut * (1 - fresh / 100);
  const strokeOut = fresh >= 65 ? themeMeta.primary : fresh >= 42 ? themeMeta.clear : '#f59e0b';

  const rIn = 18.8;
  const cIn = 2 * Math.PI * rIn;
  const offIn = cIn * (1 - imp / 100);
  const strokeIn = imp >= 65 ? '#e879f9' : imp >= 40 ? themeMeta.clear : '#fb923c';

  const tip = `Outer Ring — Freshness: ${fresh}/100 (Recency ${pub.freshnessParts.recency} · 2yr Velocity ${pub.freshnessParts.velocity} · Ref Currency ${pub.freshnessParts.refCurrency})\nInner Ring — Impact: ${imp}/100 (Citations ${pub.impactParts.totalCites} · FWCI ${pub.impactParts.fwci} · Lineage ${pub.impactParts.lineage})`;

  return `
    <div class="score-ring-wrap" title="${esc(tip)}">
      <div class="score-ring">
        <svg class="score-ring-svg" viewBox="0 0 60 60" aria-hidden="true">
          <circle class="ring-track" cx="30" cy="30" r="${rOut}" />
          <circle class="ring-arc" cx="30" cy="30" r="${rOut}" stroke="${strokeOut}" stroke-dasharray="${cOut.toFixed(2)}" stroke-dashoffset="${offOut.toFixed(2)}" />
          <circle class="ring-track-inner" cx="30" cy="30" r="${rIn}" />
          <circle class="ring-arc-inner" cx="30" cy="30" r="${rIn}" stroke="${strokeIn}" stroke-dasharray="${cIn.toFixed(2)}" stroke-dashoffset="${offIn.toFixed(2)}" />
        </svg>
        <div class="score-ring-num">
          <span class="score-ring-match">${fresh}</span>
          <span class="score-ring-rev" style="color:${strokeIn}">${imp}</span>
        </div>
      </div>
      <div class="ring-legend" aria-hidden="true">
        <span><i style="background:${strokeOut}"></i>Fresh</span>
        <span><i style="background:${strokeIn}"></i>Imp</span>
      </div>
    </div>
  `;
}

function venueBadgeClass(group) {
  if (group === 'AIAA') return 'badge-aiaa';
  if (group === 'IEEE') return 'badge-ieee';
  if (group === 'Journal') return 'badge-journal';
  if (group === 'Preprint') return 'badge-preprint';
  return 'badge-year';
}

function renderPapersList() {
  const listEl = $('#papers-list');
  const loadWrap = $('#load-more-wrap');
  const countEl = $('#filter-count-status');
  const resetBtn = $('#btn-reset-filters');

  const items = state.scored;
  countEl.textContent = `${items.length} of ${state.publications.length} papers`;

  const hasFilters = Boolean(
    state.query || state.quickFilter || state.domain || state.venueGroup || state.year || state.coauthor || state.pdfOnly || state.imageOnly || state.leadOnly || state.pinnedOnly
  );
  resetBtn.classList.toggle('hidden', !hasFilters);

  const totalCites = items.reduce((s, p) => s + p.citations, 0);
  const avgFresh = items.length ? Math.round(items.reduce((s, p) => s + p.freshnessScore, 0) / items.length) : 0;
  const avgImpact = items.length ? Math.round(items.reduce((s, p) => s + p.impactScore, 0) / items.length) : 0;
  $('#stat-chips').innerHTML = `
    <span class="kpi-chip"><strong>${items.length}</strong> papers</span>
    <span class="kpi-chip"><strong>${totalCites}</strong> cites</span>
    <span class="kpi-chip">avg fresh <strong>${avgFresh}</strong></span>
    <span class="kpi-chip">avg impact <strong>${avgImpact}</strong></span>
  `;

  if (!items.length) {
    listEl.innerHTML = `
      <div class="surface-card page-card" style="text-align:center;padding:34px">
        <h3 style="margin:0 0 6px;color:var(--text-strong)">No matching publications</h3>
        <p class="muted-xs" style="margin-bottom:14px">Try broadening your query or clearing active category/venue filters.</p>
        <button type="button" class="btn btn-primary btn-sm" id="btn-empty-reset">Reset All Filters</button>
      </div>
    `;
    $('#btn-empty-reset')?.addEventListener('click', resetAllFilters);
    loadWrap.classList.add('hidden');
    return;
  }

  const visible = items.slice(0, state.visibleCount);
  const hlTokens = state.activeTokens || [];
  listEl.innerHTML = visible
    .map((pub, cardIdx) => {
      const pinned = state.pinned.has(pub.id);
      const compactClass = state.density === 'compact' ? 'is-compact' : '';
      const thumbHtml = pub.imagePath
        ? `<img class="cand-thumb" src="${esc(pub.imagePath)}" alt="" loading="lazy" />`
        : '';
      const primaryLink = pub.pdfPath || pub.url || '';
      const linkText = pub.pdfPath ? 'PDF' : pub.url ? 'DOI' : '';

      const gridCoord = `${String.fromCharCode(65 + (cardIdx % 8))}${Math.floor(cardIdx / 8) + 1}`;
      return `
        <article class="cand-card ${compactClass} ${pinned ? 'is-pinned' : ''}" data-paper-id="${esc(pub.id)}" data-grid-coord="${gridCoord}" style="--card-i:${cardIdx}">
          ${renderScoreRing(pub)}
          <div class="cand-main">
            <div class="cand-top-badges">
              <span class="badge badge-year">${pub.year}</span>
              <span class="badge ${venueBadgeClass(pub.venueGroup)}">${esc(pub.venueGroup)}</span>
              <span class="badge badge-domain">${esc(pub.domain)}</span>
              ${pub.citations > 0 ? `<span class="badge badge-year">${pub.citations} cites</span>` : ''}
              ${pub.isLeadAuthor ? '<span class="badge badge-year">1st Author</span>' : ''}
              ${pub.featured ? '<span class="badge badge-domain">★ Featured</span>' : ''}
            </div>
            <h3 class="cand-title">${highlightMatches(pub.title, hlTokens)}</h3>
            <div class="cand-authors">${highlightMatches(pub.authorsNorm.join(', '), hlTokens)}</div>
            ${pub.venue ? `<div class="cand-venue">${highlightMatches(pub.venue, hlTokens)}</div>` : ''}
            ${pub.abstract ? `<p class="cand-abstract">${highlightMatches(pub.abstract, hlTokens)}</p>` : ''}
          </div>
          <div class="cand-right">
            ${thumbHtml}
            <div class="cand-actions">
              <button type="button" class="btn ${pinned ? 'btn-primary' : 'btn-ghost'} btn-xs" data-pin-id="${esc(pub.id)}">${pinned ? 'Pinned ✓' : '+ Pin'}</button>
              ${primaryLink ? `<a class="btn btn-secondary btn-xs" href="${esc(primaryLink)}" target="_blank" rel="noopener noreferrer" data-stop-card="1">${linkText}</a>` : ''}
            </div>
          </div>
        </article>
      `;
    })
    .join('');

  loadWrap.classList.toggle('hidden', state.visibleCount >= items.length);

  listEl.querySelectorAll('.cand-card').forEach((card) => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('[data-pin-id]') || e.target.closest('[data-stop-card]')) return;
      const pub = state.scored.find((p) => p.id === card.dataset.paperId);
      if (pub) openInspector(pub);
    });
  });

  listEl.querySelectorAll('[data-pin-id]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      togglePin(btn.dataset.pinId, e.clientX, e.clientY);
    });
  });
}

// ==================== 2D RESEARCH LINEAGE MAP (CANVAS + CLICK-TO-LOCK SIDE RAIL) ====================
function hashJitter(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 1000) / 1000 - 0.5;
}

const lineageGraph = {
  nodes: [],
  nodeById: new Map(),
  edges: [],
  width: 960,
  height: 495,
  pad: { top: 14, right: 20, bottom: 38, left: 20 },
  listenersBound: false,
};

function computeLineageX(year, padLeft, plotW, showPillars) {
  if (!showPillars) {
    // Clean linear 2011–2027 axis giving 100% of canvas width to Isaac's aerospace career
    const clamped = Math.max(2011, Math.min(2027, year));
    return padLeft + ((clamped - 2011) / (2027 - 2011)) * plotW;
  }
  // Piecewise axis: 1955–2011 occupies left 22% ("Foundational Era"), 2011–2027 occupies right 78%
  const splitFrac = 0.22;
  if (year <= 2011) {
    const clamped = Math.max(1955, year);
    const t = (clamped - 1955) / (2011 - 1955);
    return padLeft + t * splitFrac * plotW;
  }
  const clamped = Math.min(2027, year);
  const t = (clamped - 2011) / (2027 - 2011);
  return padLeft + (splitFrac + t * (1 - splitFrac)) * plotW;
}

function buildLineageLayout() {
  const wrap = $('#scatter-mount');
  if (!wrap) return;

  const rect = wrap.getBoundingClientRect();
  const W = Math.max(560, Math.round(rect.width || 960));
  const H = Math.max(460, Math.round(rect.height || 495));
  lineageGraph.width = W;
  lineageGraph.height = H;

  const pad = lineageGraph.pad;
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;
  const laneH = plotH / BROAD_CATEGORIES.length;
  // Reserve top ~18px inside each swimlane for the in-lane category header label
  const laneTopHeader = 18;
  const laneUsableH = Math.max(28, laneH - laneTopHeader - 8);
  const laneCenterY = (cat) => {
    const idx = BROAD_CATEGORIES.indexOf(cat);
    const row = idx >= 0 ? idx : BROAD_CATEGORIES.length - 1;
    return pad.top + row * laneH + laneTopHeader + laneUsableH * 0.5;
  };

  // Exclude the 50:50 Millionaire probability paper from the aerospace lineage map
  const myItems = state.scored.filter(
    (p) => !LINEAGE_EXCLUDED_IDS.has(p.id) && BROAD_CATEGORIES.includes(p.domain)
  );
  const showPillars = state.plotShowPillars;
  const nodes = [];
  const nodeById = new Map();

  // Spread nodes neatly inside each (year, category) bucket to prevent stacking
  const bucketMap = new Map();
  for (const pub of myItems) {
    const bKey = `${pub.domain}|${pub.year}`;
    if (!bucketMap.has(bKey)) bucketMap.set(bKey, []);
    bucketMap.get(bKey).push(pub);
  }

  for (const [, group] of bucketMap.entries()) {
    group.sort((a, b) => b.citations - a.citations || a.title.localeCompare(b.title));
    const n = group.length;
    group.forEach((pub, idx) => {
      const baseX = computeLineageX(pub.year, pad.left, plotW, showPillars);
      const baseY = laneCenterY(pub.domain);
      const spreadY = n === 1 ? 0 : ((idx / (n - 1)) - 0.5) * Math.min(laneUsableH * 0.78, n * 13);
      const spreadX = n > 4 ? ((idx % 2 === 0 ? -1 : 1) * 5) : hashJitter(pub.id) * 6;
      const x = Math.max(pad.left + 12, Math.min(pad.left + plotW - 12, baseX + spreadX));
      const y = Math.max(pad.top + 10, Math.min(pad.top + plotH - 8, baseY + spreadY));
      const r = 4.9 + Math.min(6.4, Math.log1p(pub.citations) * 1.28);
      const rec = { id: pub.id, kind: 'mine', pub, x, y, r, year: pub.year, category: pub.domain };
      nodes.push(rec);
      nodeById.set(pub.id, rec);
    });
  }

  // Optional Foundational External Pillars (top external papers cited >= 5x by Isaac)
  const pillarNodes = [];
  if (showPillars) {
    const pillarSet = new Map();
    for (const pub of myItems) {
      for (const extId of pub.externalRefs || []) {
        const ext = state.externalById.get(extId);
        if (!ext || (ext.citedByIsaacCount || 0) < 5) continue;
        if (!pillarSet.has(extId)) pillarSet.set(extId, ext);
      }
    }
    for (const ext of pillarSet.values()) {
      const x = Math.max(
        pad.left + 10,
        Math.min(pad.left + plotW - 10, computeLineageX(ext.year, pad.left, plotW, true) + hashJitter(`${ext.id}:x`) * 10)
      );
      const y = laneCenterY(ext.category) + hashJitter(`${ext.id}:y`) * (laneUsableH * 0.72);
      const r = 4.0 + Math.min(4.2, Math.log1p(ext.citedByIsaacCount) * 1.3);
      const rec = { id: ext.id, kind: 'ext', ext, x, y, r, year: ext.year, category: ext.category };
      pillarNodes.push(rec);
      nodes.push(rec);
      nodeById.set(ext.id, rec);
    }
  }

  // Build edges
  const edges = [];
  for (const pub of myItems) {
    const src = nodeById.get(pub.id);
    if (!src) continue;
    for (const tid of pub.internalRefs || []) {
      const dst = nodeById.get(tid);
      if (!dst) continue;
      edges.push({ type: 'mine', srcId: src.id, dstId: dst.id, src, dst });
    }
    if (showPillars) {
      for (const extId of pub.externalRefs || []) {
        const dst = nodeById.get(extId);
        if (!dst) continue;
        edges.push({ type: 'ext', srcId: src.id, dstId: dst.id, src, dst });
      }
    }
  }

  // If the previously locked node is no longer in the filtered view, clear lock
  if (state.plotLockedId && !nodeById.has(state.plotLockedId)) {
    state.plotLockedId = null;
  }

  lineageGraph.nodes = nodes;
  lineageGraph.nodeById = nodeById;
  lineageGraph.edges = edges;

  // Update legend visibility & counts
  $('#legend-pillar-dot')?.classList.toggle('hidden', !showPillars);
  $('#legend-pillar-line')?.classList.toggle('hidden', !showPillars);
  const countsEl = $('#plot-network-counts');
  if (countsEl) {
    const myE = edges.filter((e) => e.type === 'mine').length;
    const extE = edges.filter((e) => e.type === 'ext').length;
    countsEl.textContent = showPillars
      ? `${myItems.length} your papers · ${pillarNodes.length} foundational pillars · ${myE} internal links · ${extE} pillar links`
      : `${myItems.length} your papers · ${myE} internal lineage links`;
  }
}

function drawLineageCanvas() {
  const canvas = $('#lineage-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const W = lineageGraph.width;
  const H = lineageGraph.height;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);

  const { pad, nodes, edges } = lineageGraph;
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;
  const laneH = plotH / BROAD_CATEGORIES.length;

  const cs = getComputedStyle(document.documentElement);
  const myColor = cs.getPropertyValue('--primary').trim() || '#88c0d0';
  const extColor = cs.getPropertyValue('--warn-fg').trim() || '#ebcb8b';
  const clearColor = cs.getPropertyValue('--clear-fg').trim() || '#a3be8c';
  const borderCol = cs.getPropertyValue('--border').trim() || 'rgba(255,255,255,0.12)';
  const mutedCol = cs.getPropertyValue('--muted').trim() || '#9aa7bd';
  const textStrong = cs.getPropertyValue('--text-strong').trim() || '#eceff4';
  const subtleBg = cs.getPropertyValue('--bg-subtle').trim() || '#3b4252';
  const solidBg = cs.getPropertyValue('--bg-solid').trim() || '#2e3440';

  // 1. Category swimlanes with sleek in-lane header labels (maximizing horizontal timeline width)
  BROAD_CATEGORIES.forEach((cat, idx) => {
    const y0 = pad.top + idx * laneH;
    const laneCount = nodes.filter((n) => n.kind === 'mine' && n.category === cat).length;

    ctx.save();
    ctx.fillStyle = subtleBg;
    ctx.globalAlpha = idx % 2 === 0 ? 0.28 : 0.1;
    ctx.fillRect(pad.left, y0, plotW, laneH);
    ctx.restore();

    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad.left, y0);
    ctx.lineTo(pad.left + plotW, y0);
    ctx.stroke();

    // In-lane category title + paper count pill tucked cleanly at top-left inside the lane
    ctx.save();
    ctx.fillStyle = textStrong;
    ctx.globalAlpha = 0.86;
    ctx.font = '700 10.5px "Space Grotesk", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const labelText = `${cat.toUpperCase()}`;
    ctx.fillText(labelText, pad.left + 8, y0 + 5);
    const lw = ctx.measureText(labelText).width;
    ctx.fillStyle = mutedCol;
    ctx.font = '500 9.5px "JetBrains Mono", monospace';
    ctx.fillText(`· ${laneCount}`, pad.left + 13 + lw, y0 + 5.5);
    ctx.restore();
  });

  // Bottom axis border
  ctx.strokeStyle = borderCol;
  ctx.beginPath();
  ctx.moveTo(pad.left, pad.top + plotH);
  ctx.lineTo(pad.left + plotW, pad.top + plotH);
  ctx.stroke();

  // 2. X-axis grid & ticks (including Foundational Era divider when pillars are active)
  const ticks = state.plotShowPillars
    ? [1960, 1980, 2000, 2011, 2014, 2017, 2020, 2023, 2027]
    : [2012, 2014, 2016, 2018, 2020, 2022, 2024, 2026, 2027];

  if (state.plotShowPillars) {
    const splitX = computeLineageX(2011, pad.left, plotW, true);
    ctx.save();
    ctx.fillStyle = extColor;
    ctx.globalAlpha = 0.055;
    ctx.fillRect(pad.left, pad.top, splitX - pad.left, plotH);
    ctx.globalAlpha = 0.65;
    ctx.font = '600 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText('FOUNDATIONAL (1955–2011)', splitX - 6, pad.top + 5);
    ctx.restore();
  }

  ctx.font = '500 10.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (const yr of ticks) {
    const xp = computeLineageX(yr, pad.left, plotW, state.plotShowPillars);
    ctx.save();
    ctx.strokeStyle = borderCol;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(xp, pad.top);
    ctx.lineTo(xp, pad.top + plotH);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = mutedCol;
    ctx.fillText(String(yr), xp, pad.top + plotH + 9);
  }
  ctx.fillStyle = mutedCol;
  ctx.font = '600 11px "Space Grotesk", sans-serif';
  ctx.fillText('Publication Year', pad.left + plotW * 0.5, H - 16);

  // Determine active focus (locked node takes priority unless user hovers another node)
  const activeId = state.plotHoverId || state.plotLockedId;
  const connectedIds = new Set();
  if (activeId) {
    connectedIds.add(activeId);
    for (const e of edges) {
      if (e.srcId === activeId || e.dstId === activeId) {
        connectedIds.add(e.srcId);
        connectedIds.add(e.dstId);
      }
    }
  }

  // 3. Draw curved edges
  for (const e of edges) {
    if (e.type === 'mine' && !state.plotShowMyEdges) continue;
    const isHit = activeId && (e.srcId === activeId || e.dstId === activeId);
    // When Pillars are on and nothing is focused, keep pillar edges ultra-subtle so the map stays clean
    let alpha;
    let lw;
    if (activeId) {
      if (isHit) {
        alpha = 0.92;
        lw = e.type === 'mine' ? 2.3 : 1.9;
      } else {
        alpha = 0.03;
        lw = 0.7;
      }
    } else {
      alpha = e.type === 'mine' ? 0.34 : 0.12;
      lw = e.type === 'mine' ? 1.25 : 0.9;
    }

    const mx = (e.src.x + e.dst.x) * 0.5;
    const bend = e.type === 'mine' ? -20 : 18;
    const my = (e.src.y + e.dst.y) * 0.5 + bend;

    ctx.save();
    ctx.strokeStyle = e.type === 'mine' ? myColor : extColor;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(e.src.x, e.src.y);
    ctx.quadraticCurveTo(mx, my, e.dst.x, e.dst.y);
    ctx.stroke();
    ctx.restore();
  }

  // 4. Draw nodes (external pillars first, then Isaac's papers on top)
  const orderedNodes = [
    ...nodes.filter((n) => n.kind === 'ext'),
    ...nodes.filter((n) => n.kind === 'mine'),
  ];

  for (const n of orderedNodes) {
    const isSelected = n.id === state.plotLockedId;
    const isHovered = n.id === state.plotHoverId;
    const isConnected = !activeId || connectedIds.has(n.id);
    const radius = isSelected || isHovered ? n.r + 2.4 : n.r;

    ctx.save();
    ctx.globalAlpha = isConnected ? 0.96 : 0.18;
    ctx.fillStyle = n.kind === 'mine' ? myColor : extColor;
    ctx.beginPath();
    ctx.arc(n.x, n.y, radius, 0, Math.PI * 2);
    ctx.fill();

    if (isSelected || isHovered) {
      ctx.strokeStyle = textStrong;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      // Subtle focus halo ring
      ctx.globalAlpha = 0.45;
      ctx.strokeStyle = n.kind === 'mine' ? myColor : extColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(n.x, n.y, radius + 5, 0, Math.PI * 2);
      ctx.stroke();
    } else if (n.kind === 'mine' && (n.pub.featured || state.pinned.has(n.id))) {
      ctx.strokeStyle = clearColor;
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();
  }

  // 5. Curated milestone labels (top anchor papers + active node) so the plot tells a story at a glance
  const labelTargets = [];
  const topMine = nodes
    .filter((n) => n.kind === 'mine')
    .sort((a, b) => b.pub.citations + b.pub.citedByInternalCount * 6 - (a.pub.citations + a.pub.citedByInternalCount * 6))
    .slice(0, 5);
  labelTargets.push(...topMine);

  if (state.plotShowPillars) {
    const topExt = nodes
      .filter((n) => n.kind === 'ext')
      .sort((a, b) => b.ext.citedByIsaacCount - a.ext.citedByIsaacCount)
      .slice(0, 3);
    labelTargets.push(...topExt);
  }
  if (activeId && lineageGraph.nodeById.has(activeId)) {
    const activeNode = lineageGraph.nodeById.get(activeId);
    if (!labelTargets.some((t) => t.id === activeId)) labelTargets.unshift(activeNode);
  }

  const placedBoxes = [];
  ctx.font = '600 10px "Space Grotesk", sans-serif';
  ctx.textBaseline = 'middle';

  for (const n of labelTargets) {
    const isFocus = n.id === activeId;
    if (activeId && !connectedIds.has(n.id)) continue;
    const rawLabel = n.kind === 'mine'
      ? `${truncate(n.pub.title, 28)} (${n.year})`
      : `${n.ext.firstAuthor.split(' ').slice(-1)[0]} ${n.year} (${n.ext.citedByIsaacCount}×)`;
    const tw = ctx.measureText(rawLabel).width + 10;
    const th = 17;
    const preferLeft = n.x > pad.left + plotW * 0.72;
    const lx = preferLeft ? n.x - n.r - 6 - tw : n.x + n.r + 6;
    const ly = n.y - th * 0.5;

    const overlaps = placedBoxes.some(
      (b) => !(lx + tw < b.x || lx > b.x + b.w || ly + th < b.y || ly > b.y + b.h)
    );
    if (overlaps && !isFocus) continue;
    placedBoxes.push({ x: lx, y: ly, w: tw, h: th });

    ctx.save();
    ctx.fillStyle = solidBg;
    ctx.globalAlpha = isFocus ? 0.96 : 0.84;
    ctx.strokeStyle = isFocus ? (n.kind === 'mine' ? myColor : extColor) : borderCol;
    ctx.lineWidth = isFocus ? 1.4 : 1;
    ctx.beginPath();
    ctx.roundRect(lx, ly, tw, th, 5);
    ctx.fill();
    ctx.stroke();

    ctx.globalAlpha = 1;
    ctx.fillStyle = textStrong;
    ctx.textAlign = 'left';
    ctx.fillText(rawLabel, lx + 5, ly + th * 0.5 + 0.5);
    ctx.restore();
  }
}

function renderLineageRail() {
  const layout = $('#lineage-layout');
  const rail = $('#lineage-rail');
  const unlockBtn = $('#btn-plot-unlock');
  if (!layout || !rail) return;

  const lockedId = state.plotLockedId;
  const rec = lockedId ? lineageGraph.nodeById.get(lockedId) : null;

  if (!rec) {
    layout.classList.remove('has-rail');
    rail.classList.add('hidden');
    unlockBtn?.classList.add('hidden');
    return;
  }

  layout.classList.add('has-rail');
  rail.classList.remove('hidden');
  unlockBtn?.classList.remove('hidden');

  if (rec.kind === 'mine') {
    const p = rec.pub;
    const buildsOn = (p.internalRefs || [])
      .map((id) => state.publications.find((x) => x.id === id))
      .filter(Boolean)
      .sort((a, b) => b.year - a.year);

    const extendedBy = state.publications
      .filter((other) => (other.internalRefs || []).includes(p.id))
      .sort((a, b) => b.year - a.year);

    const topExtRefs = (p.externalRefs || [])
      .map((id) => state.externalById.get(id))
      .filter(Boolean)
      .sort((a, b) => (b.citedByIsaacCount || 0) - (a.citedByIsaacCount || 0) || b.citations - a.citations)
      .slice(0, 10);

    rail.innerHTML = `
      <div class="rail-head">
        <div>
          <span class="eyebrow-tag" style="margin-bottom:2px">Locked Paper · ${p.year}</span>
          <h4 class="rail-title">${esc(p.title)}</h4>
          <div class="muted-xs">${esc(p.domain)} · Fresh ${p.freshnessScore} · Impact ${p.impactScore} · ${p.citations} cites</div>
        </div>
        <button type="button" class="icon-close" id="rail-close-btn" aria-label="Unlock selection">&times;</button>
      </div>
      <div class="action-group">
        <button type="button" class="btn btn-primary btn-xs" id="rail-open-inspector">Full Inspector</button>
        ${p.pdfPath ? `<a class="btn btn-secondary btn-xs" href="${esc(p.pdfPath)}" target="_blank" rel="noopener noreferrer">Open PDF</a>` : ''}
      </div>
      <div>
        <div class="rail-section-title">Builds On Your Earlier Works (${buildsOn.length})</div>
        <div class="rail-list">
          ${
            buildsOn.length
              ? buildsOn
                  .map(
                    (r) => `<button type="button" class="rail-item is-mine" data-walk-id="${esc(r.id)}"><span class="rail-item-meta">${r.year} · ${esc(r.domain)}</span>${esc(r.title)}</button>`
                  )
                  .join('')
              : '<div class="muted-xs">No earlier internal works cited.</div>'
          }
        </div>
      </div>
      <div>
        <div class="rail-section-title">Extended By Your Later Works (${extendedBy.length})</div>
        <div class="rail-list">
          ${
            extendedBy.length
              ? extendedBy
                  .map(
                    (r) => `<button type="button" class="rail-item is-mine" data-walk-id="${esc(r.id)}"><span class="rail-item-meta">${r.year} · ${esc(r.domain)}</span>${esc(r.title)}</button>`
                  )
                  .join('')
              : '<div class="muted-xs">No later internal citations yet.</div>'
          }
        </div>
      </div>
      <div>
        <div class="rail-section-title">Key External References (${(p.externalRefs || []).length} total)</div>
        <div class="rail-list">
          ${
            topExtRefs.length
              ? topExtRefs
                  .map((x) => {
                    const hasNode = lineageGraph.nodeById.has(x.id);
                    return hasNode
                      ? `<button type="button" class="rail-item is-ext" data-walk-id="${esc(x.id)}"><span class="rail-item-meta">${x.year} · ${esc(x.firstAuthor)} · cited ${x.citedByIsaacCount}×</span>${esc(x.title)}</button>`
                      : `<a class="rail-item is-ext" href="${esc(x.doi || '#')}" target="_blank" rel="noopener noreferrer"><span class="rail-item-meta">${x.year} · ${esc(x.firstAuthor)}</span>${esc(x.title)}</a>`;
                  })
                  .join('')
              : '<div class="muted-xs">No external references indexed for this paper.</div>'
          }
        </div>
      </div>
    `;

    $('#rail-open-inspector')?.addEventListener('click', () => openInspector(p));
  } else {
    const x = rec.ext;
    const citingMine = state.publications
      .filter((p) => (p.externalRefs || []).includes(x.id))
      .sort((a, b) => b.year - a.year);

    rail.innerHTML = `
      <div class="rail-head">
        <div>
          <span class="eyebrow-tag" style="margin-bottom:2px">Foundational Pillar · ${x.year}</span>
          <h4 class="rail-title">${esc(x.title)}</h4>
          <div class="muted-xs">${esc(x.firstAuthor)} · ${x.citations.toLocaleString()} total cites</div>
        </div>
        <button type="button" class="icon-close" id="rail-close-btn" aria-label="Unlock selection">&times;</button>
      </div>
      ${x.doi ? `<div class="action-group"><a class="btn btn-primary btn-xs" href="${esc(x.doi)}" target="_blank" rel="noopener noreferrer">Open DOI ↗</a></div>` : ''}
      <div>
        <div class="rail-section-title">Cited Across ${citingMine.length} of Your Papers</div>
        <div class="rail-list">
          ${citingMine
            .map(
              (p) => `<button type="button" class="rail-item is-mine" data-walk-id="${esc(p.id)}"><span class="rail-item-meta">${p.year} · ${esc(p.domain)} · ${p.citations} cites</span>${esc(p.title)}</button>`
            )
            .join('')}
        </div>
      </div>
    `;
  }

  $('#rail-close-btn')?.addEventListener('click', () => {
    state.plotLockedId = null;
    renderReferencePlot();
  });

  rail.querySelectorAll('[data-walk-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.walkId;
      if (lineageGraph.nodeById.has(targetId)) {
        state.plotLockedId = targetId;
        state.plotHoverId = null;
        renderLineageRail();
        drawLineageCanvas();
      } else {
        const pub = state.publications.find((p) => p.id === targetId);
        if (pub) openInspector(pub);
      }
    });
  });
}

function findNearestLineageNode(mx, my) {
  let best = null;
  let bestScore = Infinity;
  const maxDist = 22;
  for (const n of lineageGraph.nodes) {
    const dx = n.x - mx;
    const dy = n.y - my;
    const d = Math.hypot(dx, dy);
    if (d > maxDist + n.r) continue;
    // Slight preference for Isaac's papers when overlapping an external pillar
    const score = d - (n.kind === 'mine' ? 3 : 0);
    if (score < bestScore) {
      bestScore = score;
      best = n;
    }
  }
  return best;
}

function bindLineageCanvasEvents() {
  if (lineageGraph.listenersBound) return;
  const canvas = $('#lineage-canvas');
  const tooltip = $('#scatter-tooltip');
  if (!canvas) return;
  lineageGraph.listenersBound = true;

  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const hit = findNearestLineageNode(mx, my);
    const nextHover = hit ? hit.id : null;

    if (nextHover !== state.plotHoverId) {
      state.plotHoverId = nextHover;
      canvas.style.cursor = hit ? 'pointer' : 'crosshair';
      drawLineageCanvas();
    }

    if (hit) {
      if (hit.kind === 'mine') {
        const p = hit.pub;
        tooltip.innerHTML = `
          <strong>${esc(p.title)}</strong>
          <div class="tt-meta">${p.year} · ${esc(p.domain)} · Fresh ${p.freshnessScore} · Impact ${p.impactScore} · ${p.citations} cites</div>
          <div class="tt-meta">Click to lock &amp; inspect lineage (${p.internalRefs.length} refs · ${p.citedByInternalCount} cited by you)</div>
        `;
      } else {
        const x = hit.ext;
        tooltip.innerHTML = `
          <strong>${esc(x.title)}</strong>
          <div class="tt-meta">Foundational Pillar · ${esc(x.firstAuthor)} (${x.year})</div>
          <div class="tt-meta">Cited by ${x.citedByIsaacCount} of your papers · Click to trace footprint</div>
        `;
      }
      tooltip.style.left = `${Math.min(window.innerWidth - 320, e.clientX + 14)}px`;
      tooltip.style.top = `${Math.max(12, e.clientY - 12)}px`;
      tooltip.classList.remove('hidden');
    } else {
      tooltip.classList.add('hidden');
    }
  });

  canvas.addEventListener('pointerleave', () => {
    if (state.plotHoverId) {
      state.plotHoverId = null;
      drawLineageCanvas();
    }
    tooltip.classList.add('hidden');
  });

  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const hit = findNearestLineageNode(e.clientX - rect.left, e.clientY - rect.top);
    if (hit) {
      state.plotLockedId = state.plotLockedId === hit.id ? null : hit.id;
    } else {
      state.plotLockedId = null;
    }
    renderReferencePlot();
  });

  window.addEventListener('resize', () => {
    if (state.isWorkspaceActive && state.viewMode === 'plot') {
      buildLineageLayout();
      drawLineageCanvas();
    }
  });
}

function renderReferencePlot() {
  bindLineageCanvasEvents();
  // First toggle rail visibility so the canvas container gets its final CSS width,
  // then compute layout, then populate rail content with accurate nodeById lookups.
  const layout = $('#lineage-layout');
  const rail = $('#lineage-rail');
  const unlockBtn = $('#btn-plot-unlock');
  const hasLock = Boolean(state.plotLockedId);
  layout?.classList.toggle('has-rail', hasLock);
  rail?.classList.toggle('hidden', !hasLock);
  unlockBtn?.classList.toggle('hidden', !hasLock);

  buildLineageLayout();
  renderLineageRail();
  // If buildLineageLayout cleared a stale lock, re-measure once at full width
  if (hasLock && !state.plotLockedId) {
    buildLineageLayout();
  }
  drawLineageCanvas();
}

// ==================== GOOGLE SCHOLAR TRAJECTORY PLOTS ====================
function renderScholarCharts() {
  const data = state.metricsData;
  if (!data) return;

  const s = data.scholar;
  const traj = data.trajectory || [];

  const kpiStrip = $('#scholar-kpi-strip');
  if (kpiStrip) {
    const kpis = [
      { label: 'Citations (All)', val: s.citationsAll.toLocaleString(), sub: 'Google Scholar' },
      { label: 'Citations (5-yr)', val: s.citations5y.toLocaleString(), sub: `${Math.round((s.citations5y / Math.max(1, s.citationsAll)) * 100)}% since 2021` },
      { label: 'h-index (All)', val: s.hIndexAll, sub: 'All-time' },
      { label: 'h-index (5-yr)', val: s.hIndex5y, sub: 'Since 2021' },
      { label: 'i10-index (All)', val: s.i10IndexAll, sub: '≥10 citations' },
      { label: 'i10-index (5-yr)', val: s.i10Index5y, sub: 'Since 2021' },
    ];
    kpiStrip.innerHTML = kpis
      .map(
        (k) => `
        <div class="scholar-kpi-card">
          <span class="k-label">${esc(k.label)}</span>
          <span class="k-val tabular">${esc(k.val)}</span>
          <span class="k-sub">${esc(k.sub)}</span>
        </div>
      `
      )
      .join('');
  }

  const cs = getComputedStyle(document.documentElement);
  const primary = cs.getPropertyValue('--primary').trim() || '#88c0d0';
  const clear = cs.getPropertyValue('--clear-fg').trim() || '#a3be8c';
  const warn = cs.getPropertyValue('--warn-fg').trim() || '#ebcb8b';
  const borderCol = cs.getPropertyValue('--border').trim() || 'rgba(255,255,255,0.1)';
  const muted = cs.getPropertyValue('--muted').trim() || '#9aa7bd';
  const textStrong = cs.getPropertyValue('--text-strong').trim() || '#eceff4';

  // Plot 1: Citations per Year (bars) + Cumulative Citations (overlay curve)
  const citesMount = $('#scholar-cites-chart');
  if (citesMount && traj.length) {
    const W = 500;
    const H = 225;
    const pad = { top: 20, right: 44, bottom: 30, left: 38 };
    const pw = W - pad.left - pad.right;
    const ph = H - pad.top - pad.bottom;

    const maxAnnual = Math.max(...traj.map((d) => d.citations), 10);
    const maxCum = Math.max(...traj.map((d) => d.cumulativeCitations), 10);
    const peak = traj.reduce((best, d) => (d.citations > best.citations ? d : best), traj[0]);
    $('#scholar-peak-badge').textContent = `Peak: ${peak.citations} in ${peak.year}`;

    const stepX = pw / traj.length;
    const barW = Math.max(10, stepX * 0.56);
    const syAnnual = (v) => pad.top + ph - (v / (maxAnnual * 1.12)) * ph;
    const syCum = (v) => pad.top + ph - (v / (maxCum * 1.08)) * ph;

    const grid = [0, 0.25, 0.5, 0.75, 1]
      .map((f) => {
        const y = pad.top + ph * (1 - f);
        const aVal = Math.round(maxAnnual * 1.12 * f);
        const cVal = Math.round(maxCum * 1.08 * f);
        return `
          <line x1="${pad.left}" y1="${y.toFixed(1)}" x2="${pad.left + pw}" y2="${y.toFixed(1)}" stroke="${borderCol}" stroke-dasharray="2 3" />
          <text x="${pad.left - 6}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" fill="${muted}" font-size="9.5" font-family="var(--font-mono)">${aVal}</text>
          <text x="${pad.left + pw + 6}" y="${(y + 3.5).toFixed(1)}" text-anchor="start" fill="${clear}" font-size="9.5" font-family="var(--font-mono)">${cVal}</text>
        `;
      })
      .join('');

    const bars = traj
      .map((d, i) => {
        const cx = pad.left + stepX * (i + 0.5);
        const y = syAnnual(d.citations);
        const h = Math.max(2, pad.top + ph - y);
        return `
          <rect x="${(cx - barW / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="3" fill="${primary}" fill-opacity="0.72">
            <title>${d.year}: ${d.citations} citations (${d.cumulativeCitations} cumulative)</title>
          </rect>
          <text x="${cx.toFixed(1)}" y="${H - 10}" text-anchor="middle" fill="${muted}" font-size="9.5" font-family="var(--font-mono)">${String(d.year).slice(-2)}</text>
        `;
      })
      .join('');

    const cumPts = traj
      .map((d, i) => `${(pad.left + stepX * (i + 0.5)).toFixed(1)},${syCum(d.cumulativeCitations).toFixed(1)}`)
      .join(' ');
    const cumDots = traj
      .map((d, i) => {
        const cx = pad.left + stepX * (i + 0.5);
        const cy = syCum(d.cumulativeCitations);
        return `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="3.2" fill="${clear}" stroke="${textStrong}" stroke-width="0.9"><title>${d.year}: ${d.cumulativeCitations} cumulative citations</title></circle>`;
      })
      .join('');

    citesMount.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Google Scholar annual and cumulative citations">
        ${grid}
        ${bars}
        <polyline points="${cumPts}" fill="none" stroke="${clear}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" />
        ${cumDots}
      </svg>
    `;
  }

  // Plot 2: H-Index & i10-Index Growth Trajectory
  const idxMount = $('#scholar-index-chart');
  if (idxMount && traj.length) {
    const W = 500;
    const H = 225;
    const pad = { top: 20, right: 20, bottom: 30, left: 36 };
    const pw = W - pad.left - pad.right;
    const ph = H - pad.top - pad.bottom;

    const maxIdx = Math.max(...traj.map((d) => Math.max(d.hIndex, d.i10Index)), 10);
    $('#scholar-h-badge').textContent = `h=${s.hIndexAll} · i10=${s.i10IndexAll}`;

    const stepX = pw / Math.max(1, traj.length - 1);
    const sx = (i) => pad.left + stepX * i;
    const sy = (v) => pad.top + ph - (v / (maxIdx * 1.15)) * ph;

    const grid = [0, 0.25, 0.5, 0.75, 1]
      .map((f) => {
        const y = pad.top + ph * (1 - f);
        const v = Math.round(maxIdx * 1.15 * f);
        return `
          <line x1="${pad.left}" y1="${y.toFixed(1)}" x2="${pad.left + pw}" y2="${y.toFixed(1)}" stroke="${borderCol}" stroke-dasharray="2 3" />
          <text x="${pad.left - 7}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" fill="${muted}" font-size="9.5" font-family="var(--font-mono)">${v}</text>
        `;
      })
      .join('');

    const hLine = traj.map((d, i) => `${sx(i).toFixed(1)},${sy(d.hIndex).toFixed(1)}`).join(' ');
    const i10Line = traj.map((d, i) => `${sx(i).toFixed(1)},${sy(d.i10Index).toFixed(1)}`).join(' ');
    const hArea = `${pad.left},${pad.top + ph} ${hLine} ${(pad.left + pw).toFixed(1)},${pad.top + ph}`;

    const labels = traj
      .map((d, i) => `<text x="${sx(i).toFixed(1)}" y="${H - 10}" text-anchor="middle" fill="${muted}" font-size="9.5" font-family="var(--font-mono)">${String(d.year).slice(-2)}</text>`)
      .join('');

    const dots = traj
      .map(
        (d, i) => `
        <circle cx="${sx(i).toFixed(1)}" cy="${sy(d.hIndex).toFixed(1)}" r="3.4" fill="${primary}" stroke="${textStrong}" stroke-width="0.9"><title>${d.year}: h-index = ${d.hIndex}</title></circle>
        <circle cx="${sx(i).toFixed(1)}" cy="${sy(d.i10Index).toFixed(1)}" r="3.4" fill="${warn}" stroke="${textStrong}" stroke-width="0.9"><title>${d.year}: i10-index = ${d.i10Index}</title></circle>
      `
      )
      .join('');

    idxMount.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="H-index and i10-index trajectory">
        ${grid}
        <polygon points="${hArea}" fill="${primary}" fill-opacity="0.14" />
        <polyline points="${i10Line}" fill="none" stroke="${warn}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" />
        <polyline points="${hLine}" fill="none" stroke="${primary}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" />
        ${dots}
        ${labels}
        <g transform="translate(${pad.left + 8}, ${pad.top + 6})">
          <circle cx="0" cy="0" r="4" fill="${primary}" />
          <text x="9" y="3.5" fill="${textStrong}" font-size="10.5" font-family="var(--font-mono)">h-index (${s.hIndexAll})</text>
          <circle cx="104" cy="0" r="4" fill="${warn}" />
          <text x="113" y="3.5" fill="${textStrong}" font-size="10.5" font-family="var(--font-mono)">i10-index (${s.i10IndexAll})</text>
        </g>
      </svg>
    `;
  }
}

// ==================== VIEW MODE, WORKSPACE & PINNING ====================
function setViewMode(mode) {
  state.viewMode = mode === 'plot' ? 'plot' : 'list';
  $('#btn-mode-list').classList.toggle('active', state.viewMode === 'list');
  $('#btn-mode-plot').classList.toggle('active', state.viewMode === 'plot');
  $('#btn-mode-list').setAttribute('aria-pressed', String(state.viewMode === 'list'));
  $('#btn-mode-plot').setAttribute('aria-pressed', String(state.viewMode === 'plot'));

  $('#scatter-stage').classList.toggle('hidden', state.viewMode !== 'plot');
  $('#papers-list').classList.toggle('hidden', state.viewMode !== 'list');
  $('#load-more-wrap').classList.toggle('hidden', state.viewMode !== 'list' || state.visibleCount >= state.scored.length);

  if (state.viewMode === 'plot') {
    renderReferencePlot();
  } else {
    renderPapersList();
  }
  pulseBackdrop(0.55);
}

function activateWorkspace({ mode = null, burst = true } = {}) {
  state.isWorkspaceActive = true;
  document.body.classList.add('has-results');
  $('#search-stage').classList.remove('is-landing');
  $('#search-stage').classList.add('is-active');
  $('#results-workspace').classList.remove('hidden');
  $('#btn-clear-form').classList.remove('hidden');

  scoreAndFilter();
  setViewMode(mode || state.viewMode);
  if (burst) {
    pulseBackdrop(0.95);
    triggerBamBurst('search');
  }
}

function returnToLanding() {
  state.isWorkspaceActive = false;
  document.body.classList.remove('has-results');
  $('#search-stage').classList.add('is-landing');
  $('#search-stage').classList.remove('is-active');
  $('#results-workspace').classList.add('hidden');
  switchTab('explore');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function persistPins() {
  localStorage.setItem('iw_pinned_papers', JSON.stringify([...state.pinned]));
  const dock = $('#floating-reading-dock');
  const count = state.pinned.size;
  dock.classList.toggle('hidden', count === 0);
  $('#dock-caption').textContent = `${count} paper${count === 1 ? '' : 's'} pinned`;
  $('#btn-dock-filter').textContent = state.pinnedOnly ? 'Show All' : 'Show Pinned';
}

function togglePin(id, x = null, y = null) {
  if (state.pinned.has(id)) {
    state.pinned.delete(id);
    showToast('Removed from Reading List');
  } else {
    state.pinned.add(id);
    showToast('Added to Reading List');
    triggerBamBurst('pin', { x, y });
  }
  persistPins();
  scoreAndFilter();
  if (state.isWorkspaceActive) {
    if (state.viewMode === 'list') renderPapersList();
    if (state.viewMode === 'plot') renderReferencePlot();
  }
}

// ==================== BIBTEX & INSPECTOR DRAWER ====================
function makeBibTeX(pub) {
  const key = pub.slug || pub.id || `weintraub${pub.year}`;
  const isJournal = pub.venueGroup === 'Journal';
  const type = isJournal ? 'article' : 'inproceedings';
  const venueField = isJournal ? 'journal' : 'booktitle';
  const lines = [
    `@${type}{${key},`,
    `  title = {${pub.title}},`,
    `  author = {${pub.authorsNorm.join(' and ')}},`,
    `  year = {${pub.year}},`,
  ];
  if (pub.venue) lines.push(`  ${venueField} = {${pub.venue}},`);
  if (pub.url) lines.push(`  url = {${pub.url}},`);
  lines.push('}');
  return lines.join('\n');
}

async function copyText(text, label = 'Copied to clipboard') {
  try {
    await navigator.clipboard.writeText(text);
    showToast(label);
    triggerBamBurst('copy');
  } catch {
    showToast('Clipboard unavailable in this context');
  }
}

function openInspector(pub) {
  const drawer = $('#inspector-drawer');
  const pinned = state.pinned.has(pub.id);
  const bib = makeBibTeX(pub);

  $('#insp-badge').textContent = `${pub.year} · ${pub.domain} · ${pub.venueGroup}`;
  $('#insp-title').textContent = pub.title;

  const refNames = (pub.internalRefs || [])
    .map((id) => state.publications.find((p) => p.id === id))
    .filter(Boolean)
    .slice(0, 6);

  $('#inspector-body').innerHTML = `
    ${pub.imagePath ? `<img class="insp-figure" src="${esc(pub.imagePath)}" alt="${esc(pub.title)} figure" />` : ''}
    <div>
      <div class="insp-section-title">Authors &amp; Venue</div>
      <p style="margin:0 0 6px;font-size:13.5px;color:var(--text-strong)">${esc(pub.authorsNorm.join(', '))}</p>
      <p class="muted-xs" style="margin:0;font-family:var(--font-mono)">${esc(pub.venue || 'Venue metadata pending')}</p>
    </div>
    <div>
      <div class="insp-section-title">Outer Ring — Freshness (${pub.freshnessScore}/100)</div>
      <div class="score-breakdown">
        <div class="score-bar-row"><span>Recency (${pub.year})</span><div class="score-bar-track"><div class="score-bar-fill" style="width:${pub.freshnessParts.recency}%"></div></div><strong class="tabular">${pub.freshnessParts.recency}</strong></div>
        <div class="score-bar-row"><span>2-yr Velocity (${pub.recentCitations2yr})</span><div class="score-bar-track"><div class="score-bar-fill" style="width:${pub.freshnessParts.velocity}%"></div></div><strong class="tabular">${pub.freshnessParts.velocity}</strong></div>
        <div class="score-bar-row"><span>Ref Currency</span><div class="score-bar-track"><div class="score-bar-fill" style="width:${pub.freshnessParts.refCurrency}%"></div></div><strong class="tabular">${pub.freshnessParts.refCurrency}</strong></div>
      </div>
    </div>
    <div>
      <div class="insp-section-title">Inner Ring — Impact (${pub.impactScore}/100)</div>
      <div class="score-breakdown">
        <div class="score-bar-row"><span>Citations (${pub.citations})</span><div class="score-bar-track"><div class="score-bar-fill" style="width:${pub.impactParts.totalCites}%;background:var(--clear-fg)"></div></div><strong class="tabular">${pub.impactParts.totalCites}</strong></div>
        <div class="score-bar-row"><span>FWCI (${pub.fwci ?? '—'})</span><div class="score-bar-track"><div class="score-bar-fill" style="width:${pub.impactParts.fwci}%;background:var(--clear-fg)"></div></div><strong class="tabular">${pub.impactParts.fwci}</strong></div>
        <div class="score-bar-row"><span>Lineage (${pub.citedByInternalCount} refs)</span><div class="score-bar-track"><div class="score-bar-fill" style="width:${pub.impactParts.lineage}%;background:var(--clear-fg)"></div></div><strong class="tabular">${pub.impactParts.lineage}</strong></div>
      </div>
    </div>
    ${
      refNames.length
        ? `<div>
            <div class="insp-section-title">Cited Earlier Works by Isaac E. Weintraub (${pub.internalRefs.length})</div>
            <div style="display:flex;flex-direction:column;gap:5px">
              ${refNames.map((r) => `<div class="muted-xs" style="color:var(--text)">• <strong>${r.year}</strong> — ${esc(r.title)}</div>`).join('')}
            </div>
          </div>`
        : ''
    }
    <div>
      <div class="insp-section-title">Abstract</div>
      <p style="margin:0;font-size:13.5px;line-height:1.6;color:var(--text)">${esc(pub.abstract || 'Full abstract not stored in local metadata. Open the PDF or DOI link below to view the manuscript.')}</p>
    </div>
    <div>
      <div class="insp-section-title">BibTeX Citation</div>
      <pre class="insp-bib">${esc(bib)}</pre>
    </div>
  `;

  $('#inspector-footer').innerHTML = `
    <div class="action-group">
      <button type="button" class="btn ${pinned ? 'btn-primary' : 'btn-secondary'} btn-sm" id="insp-pin-btn">${pinned ? 'Pinned in List ✓' : '+ Pin to List'}</button>
      <button type="button" class="btn btn-ghost btn-sm" id="insp-copy-bib">Copy BibTeX</button>
    </div>
    <div class="action-group">
      ${pub.url ? `<a class="btn btn-ghost btn-sm" href="${esc(pub.url)}" target="_blank" rel="noopener noreferrer">DOI / Link</a>` : ''}
      ${pub.pdfPath ? `<a class="btn btn-primary btn-sm" href="${esc(pub.pdfPath)}" target="_blank" rel="noopener noreferrer">Open PDF</a>` : ''}
    </div>
  `;

  $('#insp-pin-btn')?.addEventListener('click', () => {
    togglePin(pub.id);
    openInspector(pub);
  });
  $('#insp-copy-bib')?.addEventListener('click', () => copyText(bib, 'BibTeX copied'));

  drawer.classList.remove('hidden');
}

function closeDrawer(id) {
  $(`#${id}`)?.classList.add('hidden');
}

// ==================== TABS, PROFILE & TRAJECTORY ====================
function switchTab(tabId) {
  state.activeTab = tabId;
  $$('.tab-btn').forEach((btn) => {
    const active = btn.dataset.tab === tabId;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  $$('.tab-panel').forEach((panel) => {
    panel.classList.toggle('active', panel.id === `tab-${tabId}`);
  });
  if (tabId === 'timeline' && state.metricsData) renderScholarCharts();
  pulseBackdrop(0.45);
}

function renderStaticPortfolio() {
  const pubs = state.publications;
  const years = [...new Set(pubs.map((p) => p.year))].sort((a, b) => b - a);
  const pdfCount = pubs.filter((p) => p.pdfPath).length;
  const s = state.metricsData?.scholar;

  $('#nav-pub-count').textContent = String(pubs.length);
  $('#hero-portrait').src = profile.portraitPath;
  $('#hero-role-badge').textContent = `${profile.fullName} · ${profile.title}`;
  $('#hero-subline').textContent = profile.summary;
  $('#hero-live-stats').textContent = s
    ? `${pubs.length} papers · ${s.citationsAll.toLocaleString()} citations · h-index ${s.hIndexAll} · i10-index ${s.i10IndexAll}`
    : `${pubs.length} papers · ${years[years.length - 1]}–${years[0]} · ${pdfCount} local PDFs`;

  const featured = pubs.find((p) => p.featured) || pubs[0];
  if (featured) {
    $('#spotlight-venue').textContent = `${featured.year} · ${featured.venue}`;
    $('#spotlight-title').textContent = featured.title;
    $('#spotlight-summary').textContent = truncate(featured.abstract, 195);
    $('#spotlight-pdf-link').href = featured.pdfPath || featured.url || '#';
    $('#btn-inspect-spotlight').addEventListener('click', () => {
      const enriched = state.scored.find((p) => p.id === featured.id) || featured;
      openInspector(enriched);
    });
  }

  $('#profile-portrait').src = profile.portraitPath;
  $('#profile-name').textContent = profile.fullName;
  $('#profile-institute').textContent = `${profile.title} | ${profile.institute}`;
  $('#profile-summary').textContent = profile.summary;
  $('#profile-kpis').innerHTML = [
    { label: 'Publications', value: pubs.length },
    { label: 'Citations', value: s ? s.citationsAll.toLocaleString() : '—' },
    { label: 'h-index', value: s ? s.hIndexAll : '—' },
    { label: 'i10-index', value: s ? s.i10IndexAll : '—' },
  ]
    .map((k) => `<dl class="stat-tile"><dt>${k.label}</dt><dd>${k.value}</dd></dl>`)
    .join('');

  const areaDomains = ['Pursuit-Evasion', 'Guidance & Control', 'Swarms & ISR', 'Optimal Control'];
  $('#research-pillars').innerHTML = profile.researchAreas
    .map((area, idx) => {
      const dom = areaDomains[idx] || '';
      const cnt = pubs.filter((p) => p.domain === dom).length;
      return `
        <article class="pillar-card is-clickable" data-jump-domain="${esc(dom)}">
          <h4><span>${esc(area.title)}</span><span class="badge badge-domain">${cnt} papers</span></h4>
          <p>${esc(area.description)}</p>
        </article>
      `;
    })
    .join('');

  $$('[data-jump-domain]').forEach((card) => {
    card.addEventListener('click', () => {
      state.domain = card.dataset.jumpDomain;
      $('#opt-domain').value = state.domain;
      $('#filter-domain').value = state.domain;
      switchTab('explore');
      activateWorkspace({ mode: 'list' });
    });
  });

  $('#capabilities-grid').innerHTML = skills
    .map((sk) => `<article class="pillar-card"><h4>${esc(sk.title)}</h4><p>${esc(sk.description)}</p></article>`)
    .join('');

  const yearSel = $('#opt-year');
  yearSel.innerHTML = '<option value="">All Years</option>' + years.map((y) => `<option value="${y}">${y}</option>`).join('');

  const coCounts = new Map();
  for (const p of pubs) {
    for (const a of p.authorsNorm) {
      if (isIsaacName(a)) continue;
      coCounts.set(a, (coCounts.get(a) || 0) + 1);
    }
  }
  const topCoauthors = [...coCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 18);
  $('#opt-coauthor').innerHTML =
    '<option value="">Any Co-Author</option>' +
    topCoauthors.map(([name, cnt]) => `<option value="${esc(name)}">${esc(name)} (${cnt})</option>`).join('');

  // Publications by year bar chart
  const byYear = new Map();
  for (const p of pubs) byYear.set(p.year, (byYear.get(p.year) || 0) + 1);
  const sortedYears = [...byYear.keys()].sort((a, b) => a - b);
  const maxPerYear = Math.max(...byYear.values(), 1);
  $('#year-bars').innerHTML = sortedYears
    .map((y) => {
      const cnt = byYear.get(y);
      const pct = Math.max(8, Math.round((cnt / maxPerYear) * 100));
      return `
        <div class="year-bar-col" data-jump-year="${y}" title="Filter ${cnt} papers from ${y}">
          <span class="year-bar-count">${cnt}</span>
          <div class="year-bar-fill" style="height:${pct}%"></div>
          <span class="year-bar-label">${String(y).slice(-2)}</span>
        </div>
      `;
    })
    .join('');

  $$('[data-jump-year]').forEach((col) => {
    col.addEventListener('click', () => {
      state.year = col.dataset.jumpYear;
      $('#opt-year').value = state.year;
      switchTab('explore');
      activateWorkspace({ mode: 'list' });
    });
  });

  $('#coauthor-chips').innerHTML = topCoauthors
    .slice(0, 14)
    .map(([name, cnt]) => `<button type="button" class="starter-chip" data-jump-coauthor="${esc(name)}">${esc(name)} <strong>(${cnt})</strong></button>`)
    .join('');

  $$('[data-jump-coauthor]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.coauthor = btn.dataset.jumpCoauthor;
      $('#opt-coauthor').value = state.coauthor;
      switchTab('explore');
      activateWorkspace({ mode: 'list' });
    });
  });

  $('#experience-timeline').innerHTML = experiences
    .map(
      (ex) => `
      <article class="timeline-card">
        <div class="timeline-time">${esc(ex.time)}</div>
        <h4>${esc(ex.title)}</h4>
        <div class="timeline-sub">${esc(ex.company)}</div>
        <div class="timeline-loc">${esc(ex.location)}</div>
        ${ex.description ? `<p class="timeline-desc">${esc(ex.description)}</p>` : ''}
      </article>
    `
    )
    .join('');

  $('#education-timeline').innerHTML = education
    .map(
      (ed) => `
      <article class="timeline-card">
        <div class="timeline-time">${esc(ed.time)}</div>
        <h4>${esc(ed.degree)}</h4>
        <div class="timeline-sub">${esc(ed.school)}</div>
        <div class="timeline-loc">${esc(ed.location)}</div>
      </article>
    `
    )
    .join('');

  if (state.metricsData) renderScholarCharts();
}

// ==================== WEIGHTS & FILTER SYNC ====================
function syncWeightsUI() {
  $('#opt-w-query').value = state.weights.query;
  $('#opt-w-fresh').value = state.weights.freshness;
  $('#opt-w-impact').value = state.weights.impact;
  $('#val-w-query').textContent = `${state.weights.query}%`;
  $('#val-w-fresh').textContent = `${state.weights.freshness}%`;
  $('#val-w-impact').textContent = `${state.weights.impact}%`;
}

function updateActiveOptionsBadge() {
  let count = 0;
  if (state.venueGroup) count++;
  if (state.year) count++;
  if (state.coauthor) count++;
  if (state.pdfOnly) count++;
  if (state.imageOnly) count++;
  if (state.leadOnly) count++;
  if (state.rankPreset !== 'balanced') count++;
  const badge = $('#badge-opts-active');
  badge.textContent = String(count);
  badge.classList.toggle('hidden', count === 0);
}

function refreshActiveResults() {
  state.visibleCount = PAGE_SIZE;
  updateActiveOptionsBadge();
  scoreAndFilter();
  if (!state.isWorkspaceActive) return;
  if (state.viewMode === 'list') renderPapersList();
  else if (state.viewMode === 'plot') renderReferencePlot();
}

function resetAllFilters() {
  state.query = '';
  state.quickFilter = '';
  state.domain = '';
  state.venueGroup = '';
  state.year = '';
  state.coauthor = '';
  state.pdfOnly = false;
  state.imageOnly = false;
  state.leadOnly = false;
  state.pinnedOnly = false;
  state.sort = 'newest';
  state.rankPreset = 'balanced';
  state.weights = { ...RANK_PRESETS.balanced };

  $('#unified-query').value = '';
  $('#filter-search').value = '';
  $('#opt-domain').value = '';
  $('#filter-domain').value = '';
  $('#opt-venue-group').value = '';
  $('#filter-venue').value = '';
  $('#opt-year').value = '';
  $('#opt-coauthor').value = '';
  $('#opt-pdf-only').checked = false;
  $('#opt-image-only').checked = false;
  $('#opt-lead-only').checked = false;
  $('#filter-sort').value = 'newest';
  $$('[data-rank-preset]').forEach((b) => b.classList.toggle('active', b.dataset.rankPreset === 'balanced'));
  syncWeightsUI();
  persistPins();
  refreshActiveResults();
}

// ==================== EVENT WIRING ====================
function bindEvents() {
  $('#btn-home-reset').addEventListener('click', returnToLanding);
  $('#btn-back-landing').addEventListener('click', returnToLanding);

  $$('.tab-btn').forEach((btn) => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));
  $('#btn-profile-to-explore').addEventListener('click', () => {
    switchTab('explore');
    activateWorkspace({ mode: 'list' });
  });

  $('#query-form').addEventListener('submit', (e) => {
    e.preventDefault();
    state.query = $('#unified-query').value.trim();
    activateWorkspace({ mode: state.viewMode });
  });

  $('#unified-query').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      state.query = $('#unified-query').value.trim();
      activateWorkspace({ mode: state.viewMode });
    }
  });

  $('#unified-query').addEventListener('input', () => {
    state.query = $('#unified-query').value.trim();
    $('#btn-clear-form').classList.toggle('hidden', !state.query && !state.isWorkspaceActive);
    if (state.isWorkspaceActive) refreshActiveResults();
  });

  $('#btn-clear-form').addEventListener('click', () => {
    resetAllFilters();
    if (!state.isWorkspaceActive) $('#btn-clear-form').classList.add('hidden');
  });

  $('#btn-browse-all').addEventListener('click', () => activateWorkspace({ mode: 'list' }));
  $('#btn-footer-explore').addEventListener('click', () => activateWorkspace({ mode: 'list' }));
  $('#btn-launch-plot').addEventListener('click', () => activateWorkspace({ mode: 'plot' }));

  $('#btn-toggle-opts-tray').addEventListener('click', () => {
    const tray = $('#tray-opts');
    const isHidden = tray.classList.toggle('hidden');
    $('#btn-toggle-opts-tray').setAttribute('aria-expanded', String(!isHidden));
    $('#btn-toggle-opts-tray').classList.toggle('active', !isHidden);
  });

  $$('[data-starter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const q = STARTERS[btn.dataset.starter] || '';
      $('#unified-query').value = q;
      state.query = q;
      activateWorkspace({ mode: 'list' });
    });
  });

  $$('[data-rank-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.rankPreset;
      if (!RANK_PRESETS[key]) return;
      state.rankPreset = key;
      state.weights = { ...RANK_PRESETS[key] };
      $$('[data-rank-preset]').forEach((b) => b.classList.toggle('active', b === btn));
      syncWeightsUI();
      refreshActiveResults();
    });
  });

  [
    ['query', '#opt-w-query'],
    ['freshness', '#opt-w-fresh'],
    ['impact', '#opt-w-impact'],
  ].forEach(([key, sel]) => {
    $(sel).addEventListener('input', (e) => {
      state.weights[key] = Number(e.target.value);
      state.rankPreset = 'custom';
      $$('[data-rank-preset]').forEach((b) => b.classList.remove('active'));
      syncWeightsUI();
      refreshActiveResults();
    });
  });

  $('#btn-reset-opts').addEventListener('click', resetAllFilters);

  $('#opt-domain').addEventListener('change', (e) => {
    state.domain = e.target.value;
    $('#filter-domain').value = state.domain;
    refreshActiveResults();
  });
  $('#filter-domain').addEventListener('change', (e) => {
    state.domain = e.target.value;
    $('#opt-domain').value = state.domain;
    refreshActiveResults();
  });
  $('#opt-venue-group').addEventListener('change', (e) => {
    state.venueGroup = e.target.value;
    $('#filter-venue').value = state.venueGroup;
    refreshActiveResults();
  });
  $('#filter-venue').addEventListener('change', (e) => {
    state.venueGroup = e.target.value;
    $('#opt-venue-group').value = state.venueGroup;
    refreshActiveResults();
  });
  $('#opt-year').addEventListener('change', (e) => {
    state.year = e.target.value;
    refreshActiveResults();
  });
  $('#opt-coauthor').addEventListener('change', (e) => {
    state.coauthor = e.target.value;
    refreshActiveResults();
  });
  $('#opt-pdf-only').addEventListener('change', (e) => {
    state.pdfOnly = e.target.checked;
    refreshActiveResults();
  });
  $('#opt-image-only').addEventListener('change', (e) => {
    state.imageOnly = e.target.checked;
    refreshActiveResults();
  });
  $('#opt-lead-only').addEventListener('change', (e) => {
    state.leadOnly = e.target.checked;
    refreshActiveResults();
  });

  $('#filter-search').addEventListener('input', (e) => {
    state.quickFilter = e.target.value.trim();
    refreshActiveResults();
  });
  $('#filter-sort').addEventListener('change', (e) => {
    state.sort = e.target.value;
    refreshActiveResults();
  });
  $('#btn-reset-filters').addEventListener('click', resetAllFilters);

  $('#btn-view-detailed').addEventListener('click', () => {
    state.density = 'detailed';
    $('#btn-view-detailed').classList.add('active');
    $('#btn-view-compact').classList.remove('active');
    renderPapersList();
  });
  $('#btn-view-compact').addEventListener('click', () => {
    state.density = 'compact';
    $('#btn-view-compact').classList.add('active');
    $('#btn-view-detailed').classList.remove('active');
    renderPapersList();
  });

  $('#btn-load-more').addEventListener('click', () => {
    state.visibleCount += PAGE_SIZE;
    renderPapersList();
  });

  // View mode switcher (Papers vs 2D Reference Plot)
  $('#btn-mode-list').addEventListener('click', () => setViewMode('list'));
  $('#btn-mode-plot').addEventListener('click', () => setViewMode('plot'));

  // 2D Research Lineage Map controls
  $('#plot-show-my-edges').addEventListener('change', (e) => {
    state.plotShowMyEdges = e.target.checked;
    drawLineageCanvas();
  });
  $('#plot-show-pillars').addEventListener('change', (e) => {
    state.plotShowPillars = e.target.checked;
    renderReferencePlot();
  });
  $('#btn-plot-unlock').addEventListener('click', () => {
    state.plotLockedId = null;
    renderReferencePlot();
  });

  // BibTeX export & Reading List Dock
  $('#btn-export-bib').addEventListener('click', () => {
    const bib = state.scored.slice(0, 25).map(makeBibTeX).join('\n\n');
    copyText(bib, `Copied BibTeX for ${Math.min(25, state.scored.length)} visible papers`);
  });
  $('#btn-dock-bibtex').addEventListener('click', () => {
    const pinnedPubs = state.publications.filter((p) => state.pinned.has(p.id));
    copyText(pinnedPubs.map(makeBibTeX).join('\n\n'), `Copied BibTeX for ${pinnedPubs.length} pinned papers`);
  });
  $('#btn-dock-filter').addEventListener('click', () => {
    state.pinnedOnly = !state.pinnedOnly;
    persistPins();
    activateWorkspace({ mode: 'list', burst: false });
  });
  $('#btn-dock-clear').addEventListener('click', () => {
    state.pinned.clear();
    state.pinnedOnly = false;
    persistPins();
    refreshActiveResults();
    showToast('Cleared Reading List');
  });

  // Drawers
  $('#btn-open-settings').addEventListener('click', () => $('#settings-drawer').classList.remove('hidden'));
  $('#btn-open-art-styles')?.addEventListener('click', () => $('#art-styles-drawer').classList.remove('hidden'));
  $('#btn-reset-default-nord')?.addEventListener('click', () => applyTheme('nord', { announce: true }));
  $('#btn-art-next')?.addEventListener('click', () => {
    const keys = Object.keys(ART_STYLE_THEMES);
    const idx = keys.indexOf(state.theme);
    const next = keys[(idx + 1) % keys.length];
    applyTheme(next, { announce: true });
  });
  $$('[data-close-drawer]').forEach((el) => {
    el.addEventListener('click', () => closeDrawer(el.dataset.closeDrawer));
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeDrawer('settings-drawer');
      closeDrawer('art-styles-drawer');
      closeDrawer('inspector-drawer');
    }
  });

  // 3D Ambient & Lightning Controls
  $('#set-ambient-3d').addEventListener('change', (e) => applyAmbientToggle(e.target.checked));
  $('#set-reactive-lightning').addEventListener('change', (e) => {
    state.reactiveLightning = e.target.checked;
    localStorage.setItem('iw_reactive_lightning', state.reactiveLightning ? '1' : '0');
    ambientField?.setReactiveLightning?.(state.reactiveLightning);
  });
  $('#set-click-lightning').addEventListener('change', (e) => {
    state.clickLightning = e.target.checked;
    localStorage.setItem('iw_click_lightning', state.clickLightning ? '1' : '0');
  });
  $('#set-lightning-freq').addEventListener('input', () => {
    applyLightningSettings($('#set-lightning-freq').value, $('#set-lightning-strength').value);
  });
  $('#set-lightning-strength').addEventListener('input', () => {
    applyLightningSettings($('#set-lightning-freq').value, $('#set-lightning-strength').value);
  });
  $$('[data-lightning-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = LIGHTNING_PRESETS[btn.dataset.lightningPreset];
      if (!p) return;
      applyLightningSettings(p.freq, p.strength);
      pulseBackdrop(0.8);
    });
  });

  document.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    if (e.target.closest('button, a, input, select, textarea, .command-box, .cand-card, .drawer-panel, .surface-card, .spotlight-card, .filter-strip, .floating-dock, .scatter-stage')) {
      return;
    }
    if (state.theme === 'bamdone' || state.theme === 'ben-day-pop') {
      triggerBamBurst('click', { x: e.clientX, y: e.clientY, force: state.theme === 'ben-day-pop' });
    }
    if (ART_STYLE_THEMES[state.theme] && state.ambientEnabled && artBackdrop) {
      artBackdrop.triggerImpulse(e.clientX, e.clientY, 1.0);
      return;
    }
    if (state.clickLightning && state.ambientEnabled && ambientField) {
      if (typeof ambientField.strikeAtClientPoint === 'function') {
        ambientField.strikeAtClientPoint(e.clientX, e.clientY);
      } else {
        pulseBackdrop(0.85);
      }
    }
  });
}

// ==================== BOOTSTRAP ====================
async function init() {
  const ambientCanvas = $('#ambient-canvas');
  if (ambientCanvas) {
    try {
      ambientField = new AmbientField(ambientCanvas);
    } catch {
      ambientField = null;
    }
  }
  const artCanvas = $('#art-backdrop-canvas');
  if (artCanvas) {
    try {
      artBackdrop = new ArtBackdropEngine(artCanvas);
    } catch {
      artBackdrop = null;
    }
  }

  renderThemeSelectors();
  bindEvents();

  const savedTheme = localStorage.getItem('iw_theme_v2') || 'nord';
  applyTheme(savedTheme, { announce: false });
  applyLightningSettings(state.lightningFreq, state.lightningStrength);
  $('#set-reactive-lightning').checked = state.reactiveLightning;
  $('#set-click-lightning').checked = state.clickLightning;
  ambientField?.setReactiveLightning?.(state.reactiveLightning);
  applyAmbientToggle(state.ambientEnabled);
  syncWeightsUI();
  persistPins();

  try {
    const [pubResp, metResp] = await Promise.all([
      fetch('./publications.json'),
      fetch('./scholar-metrics.json').catch(() => null),
    ]);
    if (!pubResp.ok) throw new Error(`HTTP ${pubResp.status}`);
    const raw = await pubResp.json();
    state.metricsData = metResp && metResp.ok ? await metResp.json() : null;
    state.publications = enrichPublications(raw, state.metricsData);
    scoreAndFilter();
    renderStaticPortfolio();
  } catch (err) {
    console.error('Failed to load archive data', err);
    $('#hero-live-stats').textContent = 'Archive metadata unavailable';
  }
}

init();
