// GET /api/coins  →  recent pump.fun coins with a real GitHub repo behind them, each graded live (cached 15 min)
// Sources: fresh GitHub repos whose README posts a pump.fun CA, plus DexScreener profiles/boosts that link GitHub.
const { check, cached, getJson, getText, ghJson, send, D } = require("./_lib");

const CA_RE = /\b[1-9A-HJ-NP-Za-km-z]{32,44}pump\b/g;
const hasGithub = s => /github\.com\/[A-Za-z0-9]/i.test(s || "");

async function fromGithub(now) {
  const since = new Date(now - 3 * D).toISOString().slice(0, 10), out = new Set();
  for (const q of [`pump.fun in:readme pushed:>=${since}`, `CA pump in:readme pushed:>=${since}`]) {
    const { j } = await ghJson(`/search/repositories?q=${encodeURIComponent(q)}&sort=stars&order=desc&per_page=30`).catch(() => ({ j: null }));
    const repos = (j?.items || []).filter(r => !r.fork);
    for (let i = 0; i < repos.length; i += 10) {
      const texts = await Promise.all(repos.slice(i, i + 10).map(r => getText(`https://raw.githubusercontent.com/${r.full_name}/${r.default_branch}/README.md`, { timeout: 5000 })));
      texts.forEach(t => (t.text.match(CA_RE) || []).slice(0, 2).forEach(ca => out.add(ca)));
    }
  }
  return [...out];
}
async function fromDex() {
  const lists = await Promise.all(["token-profiles/latest/v1", "token-boosts/latest/v1", "token-boosts/top/v1"].map(p => getJson(`https://api.dexscreener.com/${p}`)));
  return lists.flat().filter(t => t && t.chainId === "solana" && /pump$/.test(t.tokenAddress || "") && (hasGithub(t.description) || (t.links || []).some(l => hasGithub(l.url)))).map(t => t.tokenAddress);
}
// one DexScreener call for up to 30 CAs: keep coins whose first pool is from the last 3 days, biggest first.
// An old coin can get a new pool any day, so the coin's age is its oldest pool, not its newest.
async function recent(cas, now) {
  const first = new Map(), cap = new Map();
  for (let i = 0; i < cas.length; i += 30) {
    const j = await getJson(`https://api.dexscreener.com/latest/dex/tokens/${cas.slice(i, i + 30).join(",")}`);
    (j?.pairs || []).filter(p => p.chainId === "solana").forEach(p => {
      const ca = p.baseToken.address, mc = p.marketCap ?? p.fdv ?? 0;
      if (!cas.includes(ca) || !p.pairCreatedAt) return;
      first.set(ca, Math.min(first.get(ca) ?? Infinity, p.pairCreatedAt));
      cap.set(ca, Math.max(cap.get(ca) ?? 0, mc));
    });
  }
  return [...first.entries()].filter(([, t]) => now - t <= 3 * D).map(([ca]) => ca).sort((a, b) => cap.get(b) - cap.get(a));
}

async function build() {
  const now = Date.now();
  const [gh, dex] = await Promise.all([fromGithub(now).catch(() => []), fromDex().catch(() => [])]);
  const cas = await recent([...new Set([...gh, ...dex])], now);
  const pick = cas.slice(0, 12), rows = [];
  for (let i = 0; i < pick.length; i += 4) {
    rows.push(...await Promise.all(pick.slice(i, i + 4).map(ca => check(ca, { lite: true }).catch(e => ({ ok: false, ca, rate: e.code === "RATE" })))));
  }
  const coins = rows.filter(r => r.ok && r.repo).map(r => ({
    ca: r.ca, name: r.coin.name, symbol: r.coin.symbol, createdAt: r.coin.createdAt, marketCap: r.coin.marketCap,
    repo: r.repo.fullName, stars: r.repo.stars, lastCommitAt: r.repo.lastCommitAt, postedCa: r.owner.postedCa,
    grade: r.grade.letter, pct: r.grade.pct, commits: r.grade.commits,
  })).sort((a, b) => (b.marketCap || 0) - (a.marketCap || 0));
  return { ok: true, builtAt: new Date(now).toISOString(), scanned: cas.length, fromGithub: gh.length, fromDex: dex.length, rateLimited: rows.some(r => r.rate), coins };
}

// keep the last good list per instance: if GitHub throttles a rebuild, show that instead of an empty board
const state = global.__coins || (global.__coins = { good: null, last: null, until: 0, p: null });
async function get() {
  if (state.last && state.until > Date.now()) return state.last;
  if (!state.p) state.p = build().then(d => {
    const throttled = d.rateLimited && !d.coins.length;
    if (!throttled && d.coins.length) state.good = d;
    state.last = throttled && state.good ? { ...state.good, stale: true, rateLimited: true } : d;
    state.until = Date.now() + (throttled ? 2 : 15) * 60e3;
    return state.last;
  }).finally(() => { state.p = null; });
  return state.p;
}

module.exports = async (req, res) => {
  try { const data = await get(); send(res, 200, data, data.coins.length && !data.rateLimited ? 900 : 120); }
  catch (e) { send(res, 502, { ok: false, error: "Could not build today's list. Try again soon.", coins: [] }); }
};
