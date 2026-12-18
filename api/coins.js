// GET /api/coins  →  today's pump.fun coins that link a GitHub repo, each with its real COMMITTED grade (cached 10 min)
const { check, cached, getJson, githubRefs, send, D } = require("./_lib");

const hasGithub = s => /github\.com\/[A-Za-z0-9]/i.test(s || "");
const PUMP = { headers: { accept: "application/json", origin: "https://pump.fun", referer: "https://pump.fun/" } };

async function candidates() {
  const out = new Map(), add = (ca, src) => { if (ca && !out.has(ca)) out.set(ca, src); };
  const dex = await Promise.all([
    getJson("https://api.dexscreener.com/token-profiles/latest/v1"),
    getJson("https://api.dexscreener.com/token-boosts/latest/v1"),
    getJson("https://api.dexscreener.com/token-boosts/top/v1"),
  ]);
  dex.flat().filter(Boolean).forEach(t => {
    if (t.chainId !== "solana" || !/pump$/.test(t.tokenAddress || "")) return;
    if (hasGithub(t.description) || (t.links || []).some(l => hasGithub(l.url))) add(t.tokenAddress, "dexscreener");
  });
  const q = "offset=0&limit=50&order=DESC&includeNsfw=false";
  const pump = await Promise.all([
    getJson(`https://frontend-api-v3.pump.fun/coins?${q}&sort=market_cap`, PUMP),
    getJson(`https://frontend-api-v3.pump.fun/coins?${q}&sort=last_trade_timestamp`, PUMP),
    getJson(`https://frontend-api-v3.pump.fun/coins?${q}&sort=market_cap&searchTerm=github`, PUMP),
  ]);
  pump.flat().filter(Boolean).forEach(c => {
    const list = Array.isArray(c) ? c : [c];
    list.forEach(x => { if (x && x.mint && (hasGithub(x.website) || hasGithub(x.twitter) || hasGithub(x.description))) add(x.mint, "pump.fun"); });
  });
  return [...out.keys()].slice(0, 24);
}

async function build() {
  const cas = await candidates(), now = Date.now(), rows = [];
  for (let i = 0; i < cas.length; i += 6) {
    const part = await Promise.all(cas.slice(i, i + 6).map(ca => check(ca).catch(e => ({ ok: false, ca, error: e.message, rate: e.code === "RATE" }))));
    rows.push(...part);
  }
  const coins = rows.filter(r => r.ok && r.repo && r.coin.createdAt && now - r.coin.createdAt <= 3 * D).map(r => ({
    ca: r.ca, name: r.coin.name, symbol: r.coin.symbol, image: r.coin.image, createdAt: r.coin.createdAt, marketCap: r.coin.marketCap,
    repo: r.repo.fullName, stars: r.repo.stars, lastCommitAt: r.repo.lastCommitAt, postedCa: r.owner.postedCa,
    grade: r.grade.letter, pct: r.grade.pct, commits: r.grade.commits,
  })).sort((a, b) => (b.marketCap || 0) - (a.marketCap || 0));
  return { ok: true, builtAt: new Date(now).toISOString(), scanned: cas.length, rateLimited: rows.some(r => r.rate), coins };
}

module.exports = async (req, res) => {
  try { const data = await cached("coins", 10 * 60e3, build); send(res, 200, data, 600); }
  catch (e) { send(res, 502, { ok: false, error: "Could not build today's list. Try again soon.", coins: [] }); }
};
