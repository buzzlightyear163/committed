const CONFIG = {
  ca: "5wrGw7pcu8NGBUnsdhEcfDGfVud5nTvn72CGxCCkiJep",   // $COMMITTED CA
  x: "",                                   // the coin's X account ("" = none, the button is hidden)
  site: location.origin,                    // used in the share post
  api: "",                                  // API base: "" on the COMMITTED site, the site's URL in a copy elsewhere
  featured: "Dtq69sS8jH66NotpbwaGvFQpSG1qtCMG6QpBrC4Jpump",   // GopherTube: shown in the hero
  theme: document.documentElement.dataset.theme,
};
const T = TK.THEMES[CONFIG.theme], reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"]/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
const H = 3600e3, D = 24 * H;
const short = ca => ca ? ca.slice(0, 4) + "…" + ca.slice(-6) : "";
const usd = v => v == null ? "—" : v >= 1e6 ? "$" + (v / 1e6).toFixed(1) + "m" : v >= 1e3 ? "$" + (v / 1e3).toFixed(v >= 1e4 ? 0 : 1) + "k" : "$" + Math.round(v);
const ago = ms => { const m = Math.max(0, Math.round(ms / 60e3)); if (m < 60) return m + " min"; const h = Math.floor(ms / H); return h < 48 ? h + " h" : Math.floor(ms / D) + " days"; };
const utc = iso => new Date(iso).toISOString().slice(11, 16) + " UTC";
const isCA = s => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s || "");
const GCOL = { A: "#2f9e4f", B: "#4f8f2f", C: "#b8730c", D: "#c9452e", F: "#c9452e" };
const VERDICT = { A: "The dev is shipping.", B: "Mostly shipping.", C: "Some signs of life.", D: "Barely shipping.", F: "Not shipping." };
const verdict = g => g.capped ? "The repo ships. No sign its owner is behind this coin." : VERDICT[g.letter];
const WORD = { A: "SHIPPING", B: "MOSTLY", C: "SLOW", D: "BARELY", F: "NOT" };
const sign = s => s === "pass" ? "+" : s === "fail" ? "−" : s === "part" ? "~" : "·";

/* ---------- pixel objects ---------- */
const LV = ["glare", "#2f6b45", "#38a05c", "glow", "#b9ffd3"];
const lv = n => n == null ? -1 : n === 0 ? 0 : n === 1 ? 1 : n <= 3 ? 2 : n <= 8 ? 3 : 4;
// 5x7 letters for the grade stamp (clearer than the 3x5 font at this size)
const BIG = { A: ["01110","10001","10001","11111","10001","10001","10001"], B: ["11110","10001","10001","11110","10001","10001","11110"],
  C: ["01111","10000","10000","10000","10000","10000","01111"], D: ["11110","10001","10001","10001","10001","10001","11110"], F: ["11111","10000","10000","11110","10000","10000","10000"] };
function big(g, ch, x, y, v, k) { (BIG[ch] || BIG.F).forEach((row, j) => [...row].forEach((b, i) => { if (b === "1") g.rect(x + i * k, y + j * k, k, k, v); })); }
function tile(g, x0, y0, sw, sh, b) {
  const W = sw + b * 2, Hh = sh + b * 2;
  g.rect(x0, y0, W, Hh, "body"); [[x0, y0], [x0 + W - 1, y0], [x0, y0 + Hh - 1], [x0 + W - 1, y0 + Hh - 1]].forEach(([x, y]) => g.set(x, y, null));
  g.rect(x0 + 1, y0 + 1, W - 2, 1, "hi"); g.rect(x0 + 1, y0 + 1, 1, Hh - 2, "hi");
  g.rect(x0 + W - 2, y0 + 1, 1, Hh - 2, "shade"); g.rect(x0 + 1, y0 + Hh - 2, W - 2, 1, "shade");
  const sx = x0 + b, sy = y0 + b;
  g.rect(sx - 1, sy - 1, sw + 2, sh + 2, "shade"); g.rect(sx - 1, sy - 1, sw + 2, 1, "dark"); g.rect(sx - 1, sy - 1, 1, sh + 2, "dark");
  g.rect(sx, sy, sw, sh, "screen");
  return { sx, sy, corners: () => [[sx, sy], [sx + sw - 1, sy], [sx, sy + sh - 1], [sx + sw - 1, sy + sh - 1]].forEach(([x, y]) => g.set(x, y, "shade")) };
}
function stampBox(g, x, y, w, h, v) { g.rect(x + 1, y, w - 2, 1, v); g.rect(x + 1, y + h - 1, w - 2, 1, v); g.rect(x, y + 1, 1, h - 2, v); g.rect(x + w - 1, y + 1, 1, h - 2, v); }
const inkFor = l => l === "A" || l === "B" ? "glow" : l === "C" ? "#f2b13a" : "red";
// REPORT: grade stamp, ticker, verdict and the repo's real 26-week commit graph (2x2 per day). Red tick = coin launch day.
const RG = { sx: 5, sy: 5, gx: 7, gy: 33 };
TK.OBJECTS.report = ({ letter = "A", ticker = "", word = "", weeks = [], launchWeek = -1, blank = false } = {}) => {
  const sw = 92, sh = 59, b = 4, ink = inkFor(letter);
  const g = TK.Grid(sw + b * 2 + 2, sh + b * 2 + 2), t = tile(g, 1, 1, sw, sh, b), sx = t.sx, sy = t.sy;
  stampBox(g, sx + 3, sy + 3, 19, 26, ink);
  big(g, letter, sx + 5, sy + 6, ink, 3);
  const tk = ticker.replace(/^\$/, "").toUpperCase().slice(0, 10), k = TK.textWidth(tk, 2) <= 64 ? 2 : 1;
  g.text(tk, sx + 25, sy + 5, "glow", k);
  g.text(word, sx + 25, sy + 18, ink === "glow" ? LV[2] : ink, TK.textWidth(word, 2) <= 64 ? 2 : 1);
  for (let w = 0; w < 26; w++) for (let d = 0; d < 7; d++) {
    const L = lv((weeks[w] || [])[d]); if (L < 0) continue;
    g.rect(sx + RG.gx + w * 3, sy + RG.gy + d * 3, 2, 2, blank ? LV[0] : LV[L]);
  }
  if (launchWeek >= 0 && launchWeek < 26) g.rect(sx + RG.gx + launchWeek * 3, sy + RG.gy + 21, 2, 2, "red");
  t.corners(); g.outline(); return g;
};
// GRADE: the stamp alone on a square screen. Logo, pfp, report card.
TK.OBJECTS.grade = ({ letter = "A" } = {}) => {
  const sw = 27, sh = 29, b = 4, g = TK.Grid(sw + b * 2 + 2, sh + b * 2 + 2), t = tile(g, 1, 1, sw, sh, b), ink = inkFor(letter);
  stampBox(g, t.sx + 3, t.sy + 2, 21, 25, ink);
  big(g, letter, t.sx + 6, t.sy + 4, ink, 3);
  t.corners(); g.outline(); return g;
};
function objOpts(rep) {
  const l = rep.grade.letter, r = rep.repo;
  const weeks = r ? r.weeks : Array.from({ length: 26 }, () => Array(7).fill(0));
  let launchWeek = -1;
  if (r && rep.coin.createdAt) launchWeek = Math.floor((rep.coin.createdAt - Date.parse(r.weekStart + "T00:00:00Z")) / (7 * D));
  return { letter: l, ticker: rep.coin.symbol || "", word: r ? WORD[l] : "NO REPO", weeks, launchWeek };
}
function gradeCanvas(letter, k) {
  const g = TK.OBJECTS.grade({ letter }), c = document.createElement("canvas");
  c.width = g.w * k; c.height = g.h * k; TK.draw(c.getContext("2d"), g, { theme: T, cell: k, x: 0, y: 0, shadow: false }); return c;
}


/* ---------- hero ---------- */
let HERO = SNAPSHOT, lit = reduce ? 26 : 0, place = null;
function drawHero() {
  const hero = $("#hero"), c = $("#heroBg"), d = devicePixelRatio || 1, r = hero.getBoundingClientRect(), a = $("#heroVis").getBoundingClientRect();
  c.width = r.width * d; c.height = r.height * d; const x = c.getContext("2d"); x.scale(d, d); x.imageSmoothingEnabled = false;
  const opts = objOpts(HERO), g = TK.OBJECTS.report({ ...opts, blank: true });
  const cell = Math.max(3, Math.floor(Math.min(a.width * .98 / g.w, a.height * .94 / g.h)));
  const ox = Math.round(a.left - r.left + (a.width - g.w * cell) * .5), oy = Math.round(a.top - r.top + (a.height - g.h * cell) * .45);
  TK.draw(x, g, { theme: T, cell, x: ox, y: oy, shadowLen: 2200 });
  place = { x, cell, ox, oy, full: TK.OBJECTS.report(opts) };
  paintCols(26 - lit, 25);
}
function paintCols(from, to) {
  if (!place) return; const { x, cell, ox, oy, full } = place;
  for (let gx = 0; gx < full.w; gx++) for (let gy = RG.sy + RG.gy; gy < RG.sy + RG.gy + 20; gy++) {
    const v = full.get(gx, gy); if (!v || !LV.slice(1).includes(v)) continue;
    const col = Math.floor((gx - RG.sx - RG.gx) / 3); if (col < from || col > to) continue;
    x.fillStyle = T[v] || v; x.fillRect(ox + gx * cell, oy + gy * cell, cell, cell);
  }
}
function lightUp() { if (lit >= 26) return; const t = setInterval(() => { lit++; paintCols(26 - lit, 26 - lit); if (lit >= 26) clearInterval(t); }, 45); }

function renderTerm(rep) {
  $("#rRepo").textContent = rep.repo ? rep.repo.fullName : "no repo";
  $("#rTime").textContent = (rep.snapshot ? "snapshot " : "") + utc(rep.checkedAt);
  const g = rep.grade, on = $("#rBody").dataset.shown ? " on" : "";
  $("#rBody").innerHTML =
    `<div class="ln cmd${on}">$ committed check <b>${short(rep.ca)}</b></div>` +
    `<div class="ln meta${on}"><b>${esc(rep.coin.name)}</b> · $${esc(rep.coin.symbol)} · ${esc(rep.coin.platform)}</div>` +
    g.checks.map(c => `<div class="ln ${c.state}${on}"><span class="s">${sign(c.state)}</span><span class="k2">${esc(c.k)}</span><span class="v">${esc(c.v)}</span></div>`).join("") +
    `<div class="gl ln${on}"><span class="g">Grade <b style="color:${GCOL[g.letter]}">${g.letter}</b> · ${g.passed} of ${g.total} checks passed</span><button class="btn" data-share="hero">Share report</button></div>`;
  $("#liveline").innerHTML = rep.snapshot
    ? `Snapshot ${utc(rep.checkedAt)}: <b>${esc(rep.coin.name)}</b> · grade <b>${g.letter}</b>`
    : `Live: <b>${esc(rep.coin.name)}</b> · ${g.commits} commits in 26 weeks · grade <b>${g.letter}</b> · ${utc(rep.checkedAt)}`;
  $("#lineDot").className = "dot" + (rep.snapshot ? "" : " on");
}
function revealLines(done) {
  const ls = $$("#rBody .ln"); $("#rBody").dataset.shown = 1;
  if (reduce) { ls.forEach(l => l.classList.add("on")); return done(); }
  let i = 0; const t = setInterval(() => { ls[i++]?.classList.add("on"); if (i >= ls.length) { clearInterval(t); done(); } }, 110);
}

/* ---------- API ---------- */
const reports = new Map();
async function fetchReport(ca) {
  if (reports.has(ca)) return reports.get(ca);
  const r = await fetch(`${CONFIG.api}/api/check?ca=${encodeURIComponent(ca)}`);
  const j = await r.json().catch(() => ({ ok: false, error: "Could not reach COMMITTED. Try again." }));
  if (j.ok) reports.set(ca, j);
  return j;
}

/* ---------- full report card (section 02) ---------- */
function monthLabels(weekStart) {
  const start = Date.parse(weekStart + "T00:00:00Z"); let prev = -1, out = "";
  for (let w = 0; w < 26; w++) { const d = new Date(start + w * 7 * D), m = d.getUTCMonth();
    out += `<span>${m !== prev && w <= 24 ? d.toLocaleString("en-US", { month: "short", timeZone: "UTC" }) : ""}</span>`; prev = m; }
  return out;
}
const lvc = n => n == null ? "f" : n === 0 ? "" : n === 1 ? "l1" : n <= 3 ? "l2" : n <= 8 ? "l3" : "l4";
function renderFull(rep) {
  const g = rep.grade, c = rep.coin, r = rep.repo, o = objOpts(rep);
  const age = c.createdAt ? ago(Date.parse(rep.checkedAt) - c.createdAt) + " old" : "";
  const links = [r && `<a href="${esc(r.url)}" target="_blank" rel="noopener">repo ↗</a>`, `<a href="https://pump.fun/coin/${esc(rep.ca)}" target="_blank" rel="noopener">pump.fun ↗</a>`,
    `<a href="${esc(c.dexUrl)}" target="_blank" rel="noopener">dexscreener ↗</a>`, c.x && `<a href="${esc(c.x.url)}" target="_blank" rel="noopener">x ↗</a>`].filter(Boolean).join("");
  let graph = "";
  if (r) {
    const cells = r.weeks.map(wk => wk.map(n => `<i class="${lvc(n)}" title="${n ?? 0} commits"></i>`).join("")).join("");
    const ticks = Array.from({ length: 26 }, (_, w) => w === o.launchWeek ? "<i></i>" : "<span></span>").join("");
    graph = `<div class="cg"><div class="hd"><span>Commits · last 26 weeks</span><span><b>${g.commits}</b> total · <b>${g.thisWeek}</b> this week</span></div>
      <div class="months">${monthLabels(r.weekStart)}</div><div class="grid">${cells}</div><div class="ticks">${ticks}</div>
      <div class="lg"><span><i style="background:var(--red)"></i>Coin launched</span><span>Less <i style="background:#e4dac7"></i><i style="background:#bfe0bf"></i><i style="background:#7cc48a"></i><i style="background:#2f9e4f"></i><i style="background:#1b6a35"></i> More</span></div></div>`;
  } else graph = `<div class="cg"><div class="hd"><span>No GitHub repo found</span></div><p style="font-size:13px;color:var(--muted);line-height:1.7">No repo is linked in the coin's links on DexScreener or on the coin's website. Without a repo there is nothing to grade.</p></div>`;
  const rows = g.checks.map(x => `<div class="crow ${x.state}"><span class="s">${sign(x.state)}</span><span class="k2">${esc(x.k)}</span><span class="v">${esc(x.v)}</span><span class="p">${x.na ? "n/a" : x.pts + "/" + x.max}</span></div>`).join("");
  $("#rc").innerHTML = `
    <div class="rc-hd"><div><div class="nm">${esc(c.name)}<small>$${esc(c.symbol)}</small></div>
      <div class="sub">${short(rep.ca)} · ${esc(c.platform)} · mcap ${usd(c.marketCap)}${age ? " · " + age : ""}${r ? " · " + esc(r.fullName) : ""}</div></div>
      <div class="links">${links}</div></div>
    <div class="rc-main"><div class="gbox" id="gbox"><div><div class="vd" style="color:${GCOL[g.letter]}">${verdict(g)}</div><div class="pc">Score <b>${g.pct}%</b> · ${g.passed} of ${g.total} checks passed${g.na ? ` · ${g.na} n/a` : ""}</div></div></div>${graph}</div>
    <div class="checks2">${rows}</div>
    ${(rep.notes || []).map(n => `<div class="note">${esc(n)}</div>`).join("")}
    <div class="rc-ft"><span class="msg">${r && r.lastCommitMsg ? `Last commit: <b>${esc(r.lastCommitMsg)}</b>` : ""} ${rep.snapshot ? `· snapshot ${utc(rep.checkedAt)}` : `· checked ${utc(rep.checkedAt)}`}</span>
      <button class="btn pri" data-share="full">Share report</button></div>`;
  $("#gbox").prepend(gradeCanvas(g.letter, 5));
  $("#rc").dataset.ca = rep.ca; CURRENT = rep;
}
// $COMMITTED itself: its code isn't linked to the coin, so it gets no grade (a name search would only find strangers' repos called "committed")
function renderSelf(ca) {
  $("#rc").innerHTML = `
    <div class="rc-hd"><div><div class="nm">COMMITTED<small>$COMMITTED</small></div><div class="sub">${short(ca)} · pump.fun</div></div>
      <div class="links"><a href="https://pump.fun/coin/${esc(ca)}" target="_blank" rel="noopener">pump.fun ↗</a></div></div>
    <div class="cg"><div class="hd"><span>Not graded</span></div><p style="font-size:13px;color:var(--muted);line-height:1.7">This is COMMITTED's own coin. Its code isn't linked to the coin, so it isn't graded. A GitHub search for the name only finds other people's repos called "committed", so none of them is shown here.</p></div>`;
  $("#rc").dataset.ca = ca;
}
let CURRENT = SNAPSHOT;

async function runCheck(ca, from) {
  ca = (ca || "").trim();
  const hint = from === "hero" ? $("#heroHint") : $("#cHint");
  if (!isCA(ca)) { hint.textContent = "That doesn't look like a Solana CA."; hint.className = "hint err"; return; }
  hint.className = "hint"; hint.textContent = "Checking the coin, its links and the repo…"; $("#checkLamp").className = "lamp live"; $("#checkLamp").textContent = "checking";
  $("#cIn").value = ca;
  const toReport = () => scrollTo({ top: $("#rc").getBoundingClientRect().top + scrollY - 84, behavior: reduce ? "auto" : "smooth" });
  if (from === "hero") toReport();
  const rep = ca === CONFIG.ca ? { ok: true, self: true } : await fetchReport(ca).catch(() => ({ ok: false, error: "Could not reach COMMITTED. Try again." }));
  $("#checkLamp").className = "lamp"; $("#checkLamp").textContent = "ready";
  if (!rep.ok) { hint.textContent = rep.error; hint.className = "hint err"; $("#cHint").textContent = rep.error; $("#cHint").className = "hint err"; return; }
  hint.textContent = ""; $("#cHint").textContent = "";
  rep.self ? renderSelf(ca) : renderFull(rep); history.replaceState(null, "", "#ca=" + ca); toReport();
}
$("#hForm").onsubmit = e => { e.preventDefault(); runCheck($("#hIn").value, "hero"); };
$("#cForm").onsubmit = e => { e.preventDefault(); runCheck($("#cIn").value, "check"); };
$$("#tryHero .chip").forEach(b => b.onclick = () => { $("#hIn").value = b.dataset.ca; runCheck(b.dataset.ca, "hero"); });

/* ---------- story: the $GTUBE copies (DexScreener search, 18 Dec 2026 07:45 UTC) ---------- */
const COPIES = [
  ["2026-12-17T01:16:41Z", "GopherTube", "G7ibgDEQuKA8aVLoJhWdjnqDCWnU2TzKVr6B6Stcpump", false],
  ["2026-12-18T00:33:47Z", "GopherTube", "Dtq69sS8jH66NotpbwaGvFQpSG1qtCMG6QpBrC4Jpump", true],
  ["2026-12-18T05:43:13Z", "Onboarded", "9E41n8XAVdxRHyLsNLEMVxKss6BZY3TWDgFRau99pump", false],
  ["2026-12-18T05:44:47Z", "CA POSTED IN X BIO", "3aFqDE3VhbmZ1JWFaJH9vxQ5THBayVW9xUA8Mg8hpump", false],
  ["2026-12-18T05:46:22Z", "CA POSTED BY OWNER", "2tBxLdnBdNfRaApccbymEQ45fNfRuYKgapNXBQqapump", false],
  ["2026-12-18T05:49:22Z", "DEV SUPPORTING THE COIN", "FfemWWV3ihc2Rfn2WBjQvLbMQPajBkwtXtDUR2PYpump", false],
  ["2026-12-18T06:12:31Z", "THIS IS HUGE IN GITHUB", "3PB89tsaLP1SuuPwZWDgwruHExfHmRTnHmMtZrD1pump", false],
  ["2026-12-18T06:35:55Z", "HUGE TECH", "BMSUtLoZdzCYix3gPkiukjKWAjyk5wnzuTSqDEMopump", false],
  ["2026-12-18T06:53:51Z", "DEV ONBOARDED", "HUvNQWdtb5Jxkpq4PuedfHTA6V5EbJu1mus3McA2pump", false],
];
$("#copies").innerHTML = `<div class="row hd"><span>UTC</span><span>Coin name</span><span>CA</span><span>Owner's README</span></div>` +
  COPIES.map(([t, n, ca, own]) => `<div class="row${own ? " own" : ""}"><span class="t">${new Date(t).toISOString().slice(5, 10).replace("-", "/")} ${t.slice(11, 16)}</span><span class="nm">${esc(n)}</span><span class="ca2">${short(ca)}</span><span class="${own ? "ok" : "no"}">${own ? "+ yes" : "− no"}</span></div>`).join("") +
  `<div class="row"><span class="t"></span><span class="nm mut">+ 8 more with the same ticker</span><span></span><span></span></div>`;

/* ---------- rules ---------- */
const RULES = [
  ["Owner posted the CA", "The exact CA is in the README, repo description, owner's GitHub bio or owner's site. Half points if the coin only links an X post by the owner.", 30],
  ["Repo older than the coin", "Full points if the repo is 30+ days older than the coin. Half if it's older at all.", 20],
  ["Last commit", "Within 3 days, 14 days or 60 days.", 15],
  ["Commits, 26 weeks", "30+, 10+ or 3+ commits on the main branch.", 15],
  ["Contributors", "5+ people, 2–4 people or a solo dev.", 10],
  ["Stars", "100+ or 20+ stars. New stars in the last 24 h are shown, not scored.", 5],
  ["Site", "The coin's website answers. Left out if the coin has no site.", 5],
  ["Owner cap", "No CA from the owner: the grade stops at C, however good the repo is. Only an X post by the owner: it stops at B.", "cap"],
];
$("#rules").innerHTML = `<div class="rr hd"><span>Check</span><span>What counts</span><span>Points</span></div>` +
  RULES.map(([k, v, p]) => `<div class="rr"><span>${k}</span><span>${v}</span><span>${p}</span></div>`).join("");

/* ---------- today's repo coins: strip + board ---------- */
function gl(letter) { return `<span class="gl1" style="--g:${GCOL[letter] || "var(--faint)"}">${letter || "?"}</span>`; }
async function loadCoins() {
  let j = null; try { j = await (await fetch(`${CONFIG.api}/api/coins`)).json(); } catch {}
  const coins = j?.coins || [];
  $("#todayLamp").className = "lamp" + (j?.ok ? " live" : ""); $("#todayLamp").textContent = j?.ok ? "live" : "offline";
  $("#sCoins").className = "dot" + (j?.ok ? " on" : ""); $("#sCoinsT").textContent = j?.ok ? `Today's repo coins: ${coins.length}` : "Today's repo coins: offline";
  if (j?.ok) $("#todayMeta").textContent = `${coins.length} recent pump.fun coin${coins.length === 1 ? "" : "s"} with a repo found · updated ${utc(j.builtAt)}${j.stale ? " (GitHub is limiting requests, showing the last list)" : ""} · every 15 min.`;
  if (!coins.length) {
    const msg = j?.rateLimited ? "GitHub is limiting requests right now. The list is back in a few minutes. Paste any CA above."
      : j?.ok ? "No pump.fun coins with a GitHub repo in the last 3 days right now. Paste any CA above." : "Couldn't load today's list. Paste any CA above.";
    $("#board").innerHTML = `<div class="empty">${msg}</div>`; $("#stripRun").innerHTML = `<span class="mut2">${msg}</span>`; $("#stripRun").style.animation = "none"; return;
  }
  const now = Date.now();
  $("#board").innerHTML = `<div class="brow hd"><span></span><span>Coin</span><span class="rp">Repo</span><span class="lc">Last commit</span><span class="r">CA by owner</span><span class="r">Mcap</span></div>` +
    coins.map(c => `<button class="brow" data-ca="${esc(c.ca)}">${gl(c.grade)}<span class="sym">${esc(c.name)}<small>$${esc(c.symbol)} · ${ago(now - c.createdAt)}</small></span>
      <span class="rp">${esc(c.repo)}</span><span class="lc">${c.lastCommitAt ? ago(now - Date.parse(c.lastCommitAt)) + " ago" : "—"}</span>
      <span class="r ${c.postedCa ? "ok" : "no"}">${c.postedCa ? "+ yes" : "− no"}</span><span class="r">${usd(c.marketCap)}</span></button>`).join("");
  $$("#board .brow[data-ca]").forEach(b => b.onclick = () => runCheck(b.dataset.ca, "hero"));
  const item = c => `<a href="#ca=${esc(c.ca)}" data-ca="${esc(c.ca)}">${gl(c.grade)}<b>${esc(c.name)}</b><span class="mut2">$${esc(c.symbol)} · ${usd(c.marketCap)}</span></a>`;
  const run = coins.map(item).join(""); $("#stripRun").innerHTML = run + run;
  $("#stripRun").style.animationDuration = Math.max(30, coins.length * 6) + "s";
  $$("#stripRun a").forEach(a => a.onclick = e => { e.preventDefault(); runCheck(a.dataset.ca, "hero"); });
}

/* ---------- share image: 1200x675 PNG + a post on X ---------- */
async function shareImage(rep) {
  await document.fonts.ready;
  const W = 1200, Hh = 675, c = document.createElement("canvas"); c.width = W; c.height = Hh;
  const x = c.getContext("2d"); x.imageSmoothingEnabled = false;
  x.fillStyle = T.bg; x.fillRect(0, 0, W, Hh);
  x.fillStyle = "rgba(43,42,38,.06)"; for (let yy = 2; yy < Hh; yy += 6) for (let xx = 2; xx < W; xx += 6) x.fillRect(xx, yy, 1, 1);
  const g = TK.OBJECTS.report(objOpts(rep)), cell = 5;
  TK.draw(x, g, { theme: T, cell, x: 70, y: 150, shadowLen: 900 });
  const gr = rep.grade, F = (w, s) => `${w} ${s}px "JetBrains Mono", monospace`;
  x.fillStyle = T.ink; x.font = F(700, 26); x.fillText("COMMITTED", 70, 92);
  x.fillStyle = T.muted; x.font = F(400, 18); x.fillText("Is the dev actually shipping?", 250, 92);
  const tx = 640; x.fillStyle = T.ink; x.font = F(600, 44); x.fillText(rep.coin.name.slice(0, 18), tx, 200);
  x.fillStyle = T.muted; x.font = F(400, 20); x.fillText(`$${rep.coin.symbol} · ${short(rep.ca)}`, tx, 236);
  x.fillStyle = GCOL[gr.letter]; x.font = F(700, 30); x.fillText(`Grade ${gr.letter}`, tx, 296); x.fillStyle = T.ink; x.font = F(400, 18); x.fillText(verdict(gr).slice(0, 52), tx + 150, 294);
  let y = 340;
  gr.checks.slice(0, 6).forEach(ch => {
    x.fillStyle = ch.state === "pass" ? T.accent : ch.state === "fail" ? T.red : ch.state === "part" ? "#b8730c" : T.muted;
    x.font = F(700, 19); x.fillText(sign(ch.state), tx, y);
    x.fillStyle = ch.state === "na" ? T.muted : T.ink; x.font = F(400, 19); x.fillText(ch.k, tx + 28, y);
    x.fillStyle = T.muted; x.font = F(400, 15); x.fillText(String(ch.v).slice(0, 44), tx + 28, y + 21); y += 46;
  });
  x.fillStyle = T.muted; x.font = F(400, 16); x.fillText(`${rep.repo ? rep.repo.fullName + " · " : ""}checked ${utc(rep.checkedAt)}`, 70, 620);
  x.textAlign = "right"; x.fillStyle = T.ink; x.font = F(500, 16); x.fillText(CONFIG.site.replace(/^https?:\/\//, ""), W - 70, 620);
  const blob = await new Promise(r => c.toBlob(r, "image/png")), name = `committed-${(rep.coin.symbol || "coin").toLowerCase()}.png`;
  const text = `${rep.coin.name} ($${rep.coin.symbol}) got an ${gr.letter} on COMMITTED.\n\nIs the dev actually shipping? Check any CA:`;
  const file = new File([blob], name, { type: "image/png" });
  if (navigator.canShare && navigator.canShare({ files: [file] }) && matchMedia("(pointer:coarse)").matches) {
    try { await navigator.share({ files: [file], text: text + " " + CONFIG.site }); return; } catch {}
  }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  open(`https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(CONFIG.site + "/#ca=" + rep.ca)}`, "_blank", "noopener");
}
document.addEventListener("click", e => { const b = e.target.closest("[data-share]"); if (!b) return;
  shareImage(b.dataset.share === "hero" ? HERO : CURRENT); });

/* ---------- CA, buttons ---------- */
if (CONFIG.ca) {
  $("#caRow").hidden = false; $("#ca").textContent = CONFIG.ca; $("#caBig").textContent = CONFIG.ca; $("#cafoot").textContent = "ca " + CONFIG.ca;
  ["#buy", "#buyTop"].forEach(s => $(s).href = "https://pump.fun/coin/" + CONFIG.ca); $("#caBox").hidden = false;
  [$("#copy"), $("#copy2")].forEach(b => b.onclick = () => navigator.clipboard.writeText(CONFIG.ca).then(() => b.textContent = "copied").catch(() => {}));
} else { $("#buy").href = "#token"; }
if (CONFIG.x) $("#xlink").href = CONFIG.x; else $("#xlink").style.display = "none";
addEventListener("scroll", () => $("#top").classList.toggle("solid", scrollY > 8), { passive: true });

/* ---------- start ---------- */
renderTerm(HERO); renderFull(SNAPSHOT);
drawHero(); addEventListener("resize", () => { lit = 26; drawHero(); }); document.fonts.ready.then(drawHero);
{ const cmd = `committed check ${short(CONFIG.featured)}`, el = $("#typed");
  if (reduce) { el.textContent = cmd; revealLines(() => {}); }
  else { let i = 0; const t = setInterval(() => { el.textContent = cmd.slice(0, ++i); if (i >= cmd.length) { clearInterval(t); revealLines(lightUp); } }, 45); } }
fetchReport(CONFIG.featured).then(rep => {
  const ok = rep && rep.ok;
  $("#topDot").className = "dot" + (ok ? " on" : ""); $("#topLive").textContent = ok ? "Live · GitHub" : "Snapshot";
  $("#sGh").className = "dot" + (ok ? " on" : ""); $("#sGhT").textContent = ok ? "Repo data: GitHub, live" : "Repo data: snapshot";
  if (!ok) return;
  HERO = rep; renderTerm(rep); drawHero();
  if (!location.hash.startsWith("#ca=")) renderFull(rep);
}).catch(() => { $("#topLive").textContent = "Snapshot"; });
loadCoins();
if (location.hash.startsWith("#ca=")) runCheck(decodeURIComponent(location.hash.slice(4)), "check");
