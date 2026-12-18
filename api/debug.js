// temporary: what do the coin sources return from Vercel?
module.exports = async (req, res) => {
  const H = { accept: "application/json", origin: "https://pump.fun", referer: "https://pump.fun/", "user-agent": "Mozilla/5.0 committed-checker" };
  const urls = [
    "https://frontend-api-v3.pump.fun/coins/Dtq69sS8jH66NotpbwaGvFQpSG1qtCMG6QpBrC4Jpump?sync=true",
    "https://frontend-api.pump.fun/coins/Dtq69sS8jH66NotpbwaGvFQpSG1qtCMG6QpBrC4Jpump",
    "https://frontend-api-v2.pump.fun/coins/Dtq69sS8jH66NotpbwaGvFQpSG1qtCMG6QpBrC4Jpump",
    "https://frontend-api-v3.pump.fun/coins/search?offset=0&limit=50&sort=market_cap&order=DESC&includeNsfw=false&searchTerm=github",
    "https://frontend-api-v3.pump.fun/coins/for-you?offset=0&limit=50&includeNsfw=false",
    "https://frontend-api-v3.pump.fun/coins/top-runners",
    "https://advanced-api-v2.pump.fun/coins/list?sortBy=marketCap&limit=50",
    "https://frontend-api-v3.pump.fun/coins/currently-live?offset=0&limit=200&includeNsfw=false",
  ];
  const out = [];
  for (const u of urls) {
    try { const r = await fetch(u, { headers: H }); const t = await r.text(); let n = null, gh = 0, sample = null;
      try { const j = JSON.parse(t); const arr = Array.isArray(j) ? j : (j.coins || j.data || [j]); n = arr.length;
        gh = arr.filter(x => /github\.com/i.test(JSON.stringify(x))).length;
        sample = arr.slice(0, 2).map(x => ({ mint: x.mint || x.tokenAddress, name: x.name, website: x.website, twitter: x.twitter, created: x.created_timestamp, mc: x.usd_market_cap, links: x.links }));
      } catch {}
      out.push({ u: u.slice(0, 110), status: r.status, n, gh, sample, head: n == null ? t.slice(0, 160) : undefined });
    } catch (e) { out.push({ u, err: String(e) }); }
  }
  res.setHeader("cache-control", "no-store"); res.json(out);
};
