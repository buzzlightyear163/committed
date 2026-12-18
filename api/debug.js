// temporary: shows GitHub rate limit and one stargazers call
module.exports = async (req, res) => {
  const h = { "user-agent": "committed-checker", accept: "application/vnd.github+json" };
  if (process.env.GITHUB_TOKEN) h.authorization = "Bearer " + process.env.GITHUB_TOKEN;
  const rl = await fetch("https://api.github.com/rate_limit", { headers: h }).then(r => r.json()).catch(e => String(e));
  const s = await fetch("https://api.github.com/repos/krishnassh/gophertube/stargazers?per_page=100&page=9", { headers: { ...h, accept: "application/vnd.github.star+json" } });
  const body = await s.text();
  res.setHeader("cache-control", "no-store");
  res.json({ token: !!process.env.GITHUB_TOKEN, core: rl.resources?.core, search: rl.resources?.search, stargazers: { status: s.status, remaining: s.headers.get("x-ratelimit-remaining"), sample: body.slice(0, 300) } });
};
