// COMMITTED: shared logic for the API. Real data only: DexScreener, pump.fun, the coin's site and GitHub.
const GH = "https://api.github.com";
const UA = "committed-checker (+https://github.com/buzzlightyear163/committed)";
const H = 3600e3, D = 24 * H;

// ---------- small cache that lives as long as the function instance ----------
const mem = global.__cmem || (global.__cmem = new Map());
function cached(key, ttl, fn) {
  const hit = mem.get(key);
  if (hit && hit.until > Date.now()) return hit.p;
  const p = Promise.resolve().then(fn);
  mem.set(key, { until: Date.now() + ttl, p });
  p.catch(() => mem.delete(key));
  if (mem.size > 500) mem.delete(mem.keys().next().value);
  return p;
}

async function get(url, { headers = {}, timeout = 8000 } = {}) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), timeout);
  try { return await fetch(url, { headers: { "user-agent": UA, ...headers }, signal: ctl.signal, redirect: "follow" }); }
  finally { clearTimeout(t); }
}
async function getJson(url, opt) { try { const r = await get(url, opt); return r.ok ? await r.json() : null; } catch { return null; } }
async function getText(url, { max = 600e3, ...opt } = {}) {
  try { const r = await get(url, opt); if (!r.ok) return { ok: false, status: r.status, text: "" };
    const t = await r.text(); return { ok: true, status: r.status, text: t.slice(0, max) }; }
  catch { return { ok: false, status: 0, text: "" }; }
}

class RateLimited extends Error { constructor() { super("GitHub rate limit reached. Try again in a few minutes."); this.code = "RATE"; } }
async function gh(path, accept) {
  const headers = { accept: accept || "application/vnd.github+json", "x-github-api-version": "2022-11-28" };
  if (process.env.GITHUB_TOKEN) headers.authorization = "Bearer " + process.env.GITHUB_TOKEN;
  const r = await get(GH + path, { headers, timeout: 9000 });
  if ((r.status === 403 || r.status === 429) && r.headers.get("x-ratelimit-remaining") === "0") throw new RateLimited();
  return r;
}
async function ghJson(path, accept) { const r = await gh(path, accept); return r.ok ? { r, j: r.status === 204 ? [] : await r.json() } : { r, j: null }; }
const lastPage = r => { const m = /[?&]page=(\d+)>; rel="last"/.exec(r.headers.get("link") || ""); return m ? +m[1] : null; };

// ---------- the coin ----------
const isCA = s => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s || "");

async function dexToken(ca) {
  const j = await getJson(`https://api.dexscreener.com/latest/dex/tokens/${ca}`);
  const pairs = (j?.pairs || []).filter(p => p.chainId === "solana" && p.baseToken?.address === ca);
  if (!pairs.length) return null;
  pairs.sort((a, b) => (b.liquidity?.usd || 0) - (a.liquidity?.usd || 0) || (b.volume?.h24 || 0) - (a.volume?.h24 || 0));
  const p = pairs[0], links = [];
  pairs.forEach(x => { (x.info?.websites || []).forEach(w => links.push(w.url)); (x.info?.socials || []).forEach(s => links.push(s.url)); });
  const created = Math.min(...pairs.map(x => x.pairCreatedAt || Infinity));
  return { name: p.baseToken.name, symbol: p.baseToken.symbol, createdAt: isFinite(created) ? created : null,
    marketCap: p.marketCap ?? p.fdv ?? null, image: p.info?.imageUrl || null, links, dex: p.dexId, url: p.url };
}
async function pumpCoin(ca) {
  const j = await getJson(`https://frontend-api-v3.pump.fun/coins/${ca}`, { headers: { accept: "application/json", origin: "https://pump.fun", referer: "https://pump.fun/" } });
  if (!j || !j.mint) return null;
  return { name: j.name, symbol: j.symbol, description: j.description || "", createdAt: j.created_timestamp || null,
    links: [j.website, j.twitter, j.telegram].filter(Boolean), image: j.image_uri || null, marketCap: j.usd_market_cap ?? null };
}
async function coinInfo(ca) {
  const dex = await dexToken(ca).catch(() => null), pump = null;   // pump.fun's public coin API answers 404 from servers, so DexScreener is the source
  if (!dex && !pump) return null;
  const links = [...new Set([...(pump?.links || []), ...(dex?.links || [])].map(u => String(u).trim()).filter(Boolean))];
  return {
    ca, name: pump?.name || dex?.name, symbol: pump?.symbol || dex?.symbol,
    createdAt: pump?.createdAt || dex?.createdAt || null,
    marketCap: dex?.marketCap ?? pump?.marketCap ?? null,
    image: pump?.image || dex?.image || null, description: pump?.description || "",
    platform: ca.endsWith("pump") || pump ? "pump.fun" : (dex?.dex || "solana"),
    links, dexUrl: dex?.url || `https://dexscreener.com/solana/${ca}`,
  };
}

// ---------- links → repo, X handle, website ----------
const NOT_OWNER = new Set(["orgs", "sponsors", "features", "topics", "about", "pricing", "login", "join", "marketplace", "settings", "apps", "search",
  "collections", "trending", "explore", "site", "security", "enterprise", "readme", "customer-stories", "team", "solutions", "resources",
  "notifications", "new", "codespaces", "issues", "pulls", "github", "contact", "events", "home", "blog", "watching", "stars"]);
const NOT_REPO = new Set(["followers", "following", "repositories", "projects", "packages", "stars", "sponsoring"]);
function githubRefs(text) {
  const out = [], re = /github\.com\/([A-Za-z0-9](?:[A-Za-z0-9-]{0,38}))(?:\/([A-Za-z0-9._-]{1,100}))?/gi;
  let m;
  while ((m = re.exec(text))) {
    const owner = m[1], repo = (m[2] || "").replace(/\.git$/i, "");
    if (NOT_OWNER.has(owner.toLowerCase())) continue;
    out.push(repo && !NOT_REPO.has(repo.toLowerCase()) && !repo.startsWith(".") ? { owner, repo } : { owner, repo: null });
  }
  return out;
}
function xHandle(links) {
  for (const u of links) { const m = /(?:x|twitter)\.com\/(?:#!\/)?([A-Za-z0-9_]{1,15})(?:\/status\/(\d+))?/i.exec(u);
    if (m && !["i", "home", "search", "intent", "share", "hashtag"].includes(m[1].toLowerCase())) return { handle: m[1], status: m[2] || null, url: u }; }
  return null;
}
const isSocial = u => /(?:x|twitter)\.com|t\.me|telegram\.|discord\.|github\.com|pump\.fun|dexscreener\.com|youtube\.com|tiktok\.com|instagram\.com/i.test(u);

// ---------- the repo ----------
async function resolveRepo(refs) {
  const seen = new Set();
  for (const ref of refs.filter(r => r.repo)) {
    const key = `${ref.owner}/${ref.repo}`.toLowerCase(); if (seen.has(key)) continue; seen.add(key);
    const { j } = await ghJson(`/repos/${ref.owner}/${ref.repo}`);
    if (j && j.full_name) return { repo: j, picked: "link" };
  }
  for (const ref of refs.filter(r => !r.repo)) {   // only a profile link: take that account's most-starred own repo, and say so
    const { j } = await ghJson(`/users/${ref.owner}/repos?per_page=100&sort=pushed`);
    const own = (j || []).filter(r => !r.fork).sort((a, b) => b.stargazers_count - a.stargazers_count);
    if (own[0]) return { repo: own[0], picked: "profile" };
  }
  return null;
}

const norm = s => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
async function readmeHas(full, branch, ca) { const r = await readme(full, branch || "HEAD"); return r && r.text.includes(ca) ? r : null; }
// the coin links an X account: is there a GitHub account with the same name, and a repo of theirs with this CA in the README?
async function byHandle(handle, coin) {
  const { j: u } = await ghJson(`/users/${handle}`);
  if (!u || !u.login) return null;
  const { j: repos } = await ghJson(`/users/${u.login}/repos?per_page=100&sort=pushed`);
  const own = (repos || []).filter(r => !r.fork), nm = norm(coin.name), sy = norm(coin.symbol);
  const named = r => norm(r.name) === nm || norm(r.name) === sy;
  const top = [...own].sort((a, b) => named(b) - named(a) || b.stargazers_count - a.stargazers_count).slice(0, 8);
  for (const r of top) if (await readmeHas(r.full_name, r.default_branch, coin.ca)) return { repo: r, picked: "x-readme", handle };
  if ((u.twitter_username || "").toLowerCase() === handle.toLowerCase()) { const m = own.find(named); if (m) return { repo: m, picked: "x-name", handle }; }
  return null;
}
// last resort: a repo with the coin's name. Only counts as the owner's if its README has this CA.
async function byName(coin) {
  if (norm(coin.name).length < 4) return null;
  const { j } = await ghJson(`/search/repositories?q=${encodeURIComponent(coin.name + " in:name")}&sort=stars&order=desc&per_page=5`);
  const items = (j?.items || []).filter(r => !r.fork);
  for (const r of items) if (await readmeHas(r.full_name, r.default_branch, coin.ca)) return { repo: r, picked: "name-readme" };
  const exact = items.find(r => norm(r.name) === norm(coin.name));
  return exact ? { repo: exact, picked: "name" } : null;
}

function weekStartUTC(now) { const d = new Date(now); d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() - d.getUTCDay()); return d.getTime(); }
async function commitGrid(full, now) {
  const start = weekStartUTC(now) - 25 * 7 * D, today = new Date(now).setUTCHours(0, 0, 0, 0);
  const empty = () => Array.from({ length: 26 }, (_, w) => Array.from({ length: 7 }, (_, d) => (start + (w * 7 + d) * D > today ? null : 0)));
  let weeks = empty(), source = "commits", full300 = false;
  const since = new Date(start).toISOString();
  for (let page = 1; page <= 3; page++) {
    const { j } = await ghJson(`/repos/${full}/commits?since=${since}&per_page=100&page=${page}`);
    if (!Array.isArray(j) || !j.length) break;
    j.forEach(c => { const t = Date.parse(c.commit?.author?.date || c.commit?.committer?.date); const i = Math.floor((t - start) / D);
      const w = Math.floor(i / 7), d = i % 7; if (w >= 0 && w < 26 && weeks[w][d] !== null) weeks[w][d]++; });
    if (j.length < 100) break; if (page === 3) full300 = true;
  }
  if (full300) {                    // busy repo: GitHub's own weekly stats count everything
    let res = await gh(`/repos/${full}/stats/commit_activity`);
    if (res.status === 202) { await new Promise(r => setTimeout(r, 1500)); res = await gh(`/repos/${full}/stats/commit_activity`); }
    const act = res.status === 200 ? await res.json() : null;
    if (Array.isArray(act) && act.length) { weeks = empty(); source = "stats";
      act.forEach(wk => { const w = Math.round((wk.week * 1000 - start) / (7 * D)); if (w >= 0 && w < 26) wk.days.forEach((n, d) => { if (weeks[w][d] !== null) weeks[w][d] = n; }); }); }
  }
  return { weekStart: new Date(start).toISOString().slice(0, 10), weeks, source };
}
// new stars in the last 24 h. With a token: the stargazers list. Without: the repo's public event log (last 300 events).
async function stars24h(full, total, now) {
  if (!total) return { n: 0, more: false };
  if (process.env.GITHUB_TOKEN) {
    const last = Math.ceil(total / 100);
    if (last <= 400) {
      let n = 0;
      for (let page = last, i = 0; page >= 1 && i < 5; page--, i++) {
        const { j } = await ghJson(`/repos/${full}/stargazers?per_page=100&page=${page}`, "application/vnd.github.star+json");
        if (!Array.isArray(j)) break;
        const recent = j.filter(s => now - Date.parse(s.starred_at) <= D).length; n += recent;
        if (recent < j.length) return { n, more: false };
      }
      if (n) return { n, more: true };
    }
  }
  let n = 0;
  for (let page = 1; page <= 3; page++) {
    const { j } = await ghJson(`/repos/${full}/events?per_page=100&page=${page}`);
    if (!Array.isArray(j) || !j.length) return { n, more: false };
    for (const e of j) { if (now - Date.parse(e.created_at) > D) return { n, more: false }; if (e.type === "WatchEvent") n++; }
  }
  return { n, more: true };
}
async function contributors(full) {
  const { r, j } = await ghJson(`/repos/${full}/contributors?per_page=100`);
  if (!Array.isArray(j)) return { people: null, bots: null, more: false };
  return { people: j.filter(c => c.type !== "Bot" && !/\[bot\]$/i.test(c.login || "")).length, bots: j.filter(c => c.type === "Bot" || /\[bot\]$/i.test(c.login || "")).length, more: !!lastPage(r) };
}
async function readme(full, branch) {
  for (const f of ["README.md", "readme.md", "Readme.md", "README", "README.MD", "README.markdown"]) {
    const t = await getText(`https://raw.githubusercontent.com/${full}/${branch}/${f}`, { timeout: 6000 });
    if (t.ok) return { path: f, text: t.text };
  }
  return null;
}
// when did the CA land in the README? walk back through the commits that touched it
async function caAddedAt(full, path, ca) {
  const { j } = await ghJson(`/repos/${full}/commits?path=${encodeURIComponent(path)}&per_page=12`);
  if (!Array.isArray(j) || !j.length) return null;
  let added = null;
  for (const c of j) {
    const t = await getText(`https://raw.githubusercontent.com/${full}/${c.sha}/${path}`, { timeout: 5000 });
    if (t.ok && t.text.includes(ca)) added = Date.parse(c.commit?.committer?.date || c.commit?.author?.date); else break;
  }
  return added;
}

// ---------- grading ----------
function ago(ms) { const m = Math.max(0, Math.round(ms / 60e3)); if (m < 60) return `${m} min`; const h = Math.floor(ms / H); return h < 48 ? `${h} h` : `${Math.floor(ms / D)} days`; }
function span(ms) { const d = ms / D; if (d < 2) return `${Math.max(0, Math.floor(ms / H))} h`; if (d < 60) return `${Math.floor(d)} days`;
  const mo = Math.floor(d / 30.44); return mo >= 24 ? `${Math.floor(d / 365.25)} years` : `${mo} months`; }
const sum = a => a.reduce((x, y) => x + (y || 0), 0);

function grade(rep) {
  const now = Date.parse(rep.checkedAt);
  if (!rep.repo) {
    const checks = [{ k: "GitHub repo", max: 100, pts: 0, v: "No repo found", state: "fail" }];
    return { letter: "F", checks, passed: 0, total: 1, na: 0, commits: 0, thisWeek: 0, pct: 0 };
  }
  const r = rep.repo, born = rep.coin.createdAt;
  const commits = sum(r.weeks.flat()), thisWeek = sum(r.weeks.at(-1));
  const o = rep.owner;
  const c = [];
  c.push({ k: "Owner posted the CA", max: 30, pts: o.postedCa ? 30 : o.xLinked ? 15 : 0,
    v: o.postedCa ? `${o.where}${o.at && born ? ` · ${o.at >= born ? ago(o.at - born) + " after launch" : "before launch"}` : ""}`
      : o.xLinked ? `Coin links an X post by @${o.xLinked} · CA not verified` : "Not in README, repo, GitHub bio or site" });
  if (born) { const lead = born - Date.parse(r.createdAt);
    c.push({ k: "Repo older than the coin", max: 20, pts: lead >= 30 * D ? 20 : lead > 0 ? 10 : 0, v: `${span(now - Date.parse(r.createdAt))} vs ${span(now - born)}` }); }
  else c.push({ k: "Repo older than the coin", max: 20, na: true, pts: 0, v: "Coin age unknown" });
  if (r.lastCommitAt) { const since = now - Date.parse(r.lastCommitAt);
    c.push({ k: "Last commit", max: 15, pts: since <= 3 * D ? 15 : since <= 14 * D ? 10 : since <= 60 * D ? 5 : 0, v: `${ago(since)} ago` }); }
  else c.push({ k: "Last commit", max: 15, pts: 0, v: "No commits" });
  c.push({ k: "Commits, 26 weeks", max: 15, pts: commits >= 30 ? 15 : commits >= 10 ? 10 : commits >= 3 ? 5 : 0, v: `${commits} · ${thisWeek} this week` });
  if (r.contributors == null) c.push({ k: "Contributors", max: 10, na: true, pts: 0, v: "Not available" });
  else c.push({ k: "Contributors", max: 10, pts: r.contributors >= 5 ? 10 : r.contributors >= 2 ? 6 : 3,
    v: `${r.contributors}${r.contribMore ? "+" : ""} ${r.contributors === 1 ? "person" : "people"}${r.bots ? ` + ${r.bots} bot${r.bots > 1 ? "s" : ""}` : ""}` });
  c.push({ k: "Stars", max: 5, pts: r.stars >= 100 ? 5 : r.stars >= 20 ? 3 : 0,
    v: `${r.stars.toLocaleString("en-US")}${r.stars24h != null ? ` · +${r.stars24h}${r.stars24hMore ? "+" : ""} in 24 h` : ""}` });
  const s = rep.site;
  c.push({ k: "Site", max: 5, na: !s.listed, pts: s.listed && s.up ? 5 : 0, v: !s.listed ? "None listed" : s.up ? `Up · ${s.host}` : `Down · ${s.host}` });
  c.forEach(x => x.state = x.na ? "na" : x.pts >= x.max * .6 ? "pass" : x.pts > 0 ? "part" : "fail");
  const scored = c.filter(x => !x.na), pct = Math.round(sum(scored.map(x => x.pts)) / sum(scored.map(x => x.max)) * 100);
  let letter = pct >= 85 ? "A" : pct >= 70 ? "B" : pct >= 55 ? "C" : pct >= 40 ? "D" : "F", capped = false;
  // a great repo is not the dev's coin: without the owner's CA the grade stops at C (B if the coin only links the owner's X post)
  if (c[0].state === "fail" && (letter === "A" || letter === "B")) { letter = "C"; capped = true; }
  if (c[0].state === "part" && letter === "A") { letter = "B"; capped = true; }
  return { letter, pct, capped, checks: c, commits, thisWeek, passed: c.filter(x => x.state === "pass").length, total: scored.length, na: c.length - scored.length };
}

// ---------- one full check ----------
async function check(ca, { lite = false } = {}) {
  const now = Date.now();
  const coin = await coinInfo(ca);
  if (!coin) return { ok: false, ca, error: "Coin not found on DexScreener or pump.fun." };

  // the coin's own website: is it up, does it link a repo, does it carry the CA
  const website = coin.links.find(u => /^https?:\/\//i.test(u) && !isSocial(u)) || null;
  let site = { listed: !!website, url: website, host: website ? new URL(website).host : null, up: null };
  let siteHtml = "";
  if (website) { const t = await getText(website, { timeout: 6000 }); site.up = t.ok; siteHtml = t.text; }

  const refs = [
    ...coin.links.filter(u => /github\.com/i.test(u)).flatMap(githubRefs),
    ...githubRefs(coin.description || ""),
    ...githubRefs(siteHtml),
  ];
  const x = xHandle(coin.links);
  let found = refs.length ? await resolveRepo(refs) : null;
  if (!found && x) found = await byHandle(x.handle, coin).catch(e => { if (e.code === "RATE") throw e; return null; });
  if (!found) found = await byName(coin).catch(e => { if (e.code === "RATE") throw e; return null; });
  const rep = { ok: true, ca, checkedAt: new Date(now).toISOString(), coin: { ...coin, x }, site, repo: null, owner: { postedCa: false }, notes: [] };
  if (!found) { rep.grade = grade(rep); return rep; }

  const R = found.repo, full = R.full_name;
  const [grid, contrib, lastC, ownerU, rd, s24] = await Promise.all([
    commitGrid(full, now),
    contributors(full),
    ghJson(`/repos/${full}/commits?per_page=1`).then(x => x.j?.[0] || null),
    ghJson(`/users/${R.owner.login}`).then(x => x.j),
    readme(full, R.default_branch),
    lite ? null : stars24h(full, R.stargazers_count, now),
  ]);
  rep.repo = {
    fullName: full, url: R.html_url, description: R.description || "", language: R.language, createdAt: R.created_at,
    stars: R.stargazers_count, stars24h: s24 ? s24.n : null, stars24hMore: !!(s24 && s24.more), forks: R.forks_count, contributors: contrib.people, bots: contrib.bots, contribMore: contrib.more,
    lastCommitAt: lastC ? (lastC.commit?.committer?.date || lastC.commit?.author?.date) : null,
    lastCommitMsg: lastC ? String(lastC.commit?.message || "").split("\n")[0].slice(0, 120) : null,
    weekStart: grid.weekStart, weeks: grid.weeks, gridSource: grid.source, picked: found.picked, owner: R.owner.login,
  };
  const NOTE = {
    profile: `Only a GitHub profile was linked, so this is ${R.owner.login}'s most-starred repo.`,
    "x-readme": `Found through the coin's X link: @${found.handle} has a repo with this CA in its README.`,
    "x-name": `Found through the coin's X link: @${found.handle} on GitHub has a repo with the coin's name.`,
    "name-readme": "Found by name on GitHub. Its README has this CA.",
    name: "Found by name on GitHub only. The coin doesn't link this repo, so it may belong to someone else.",
  };
  if (NOTE[found.picked]) rep.notes.push(NOTE[found.picked]);

  // did the owner post this CA?
  const o = rep.owner;
  if (rd && rd.text.includes(ca)) { o.postedCa = true; o.where = "README"; o.at = lite ? null : await caAddedAt(full, rd.path, ca).catch(() => null); }
  else if ((R.description || "").includes(ca) || (R.homepage || "").includes(ca)) { o.postedCa = true; o.where = "Repo description"; }
  else if (ownerU && (ownerU.bio || "").includes(ca)) { o.postedCa = true; o.where = "GitHub bio"; }
  else if (R.homepage && !/github\.com/i.test(R.homepage)) {
    const t = await getText(R.homepage, { timeout: 5000 }); if (t.ok && t.text.includes(ca)) { o.postedCa = true; o.where = "Owner's site"; }
  }
  if (!o.postedCa && x && ownerU) {
    const tw = (ownerU.twitter_username || "").toLowerCase();
    if (tw && x.handle.toLowerCase() === tw) o.xLinked = x.handle;
  }
  rep.grade = grade(rep);
  return rep;
}

function send(res, status, body, cacheSec = 0) {
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.setHeader("access-control-allow-origin", "*");
  res.setHeader("cache-control", cacheSec ? `public, s-maxage=${cacheSec}, stale-while-revalidate=${cacheSec * 6}` : "no-store");
  res.status(status).send(JSON.stringify(body));
}

module.exports = { check, cached, isCA, send, getJson, getText, ghJson, githubRefs, RateLimited, D, H };
