// GET /api/check?ca=<mint>  →  a full COMMITTED report card for one coin (real data, cached 5 min)
const { check, cached, isCA, send } = require("./_lib");
const SELF = "5wrGw7pcu8NGBUnsdhEcfDGfVud5nTvn72CGxCCkiJep";   // $COMMITTED: not graded by its own checker

module.exports = async (req, res) => {
  const ca = String(req.query.ca || "").trim();
  if (!isCA(ca)) return send(res, 400, { ok: false, error: "That doesn't look like a Solana CA." });
  if (ca === SELF) return send(res, 200, { ok: true, self: true, ca, note: "This is COMMITTED's own coin. Its code isn't linked to the coin, so it isn't graded." }, 300);
  try {
    const rep = await cached("check:" + ca, 5 * 60e3, () => check(ca));
    send(res, rep.ok ? 200 : 404, rep, rep.ok ? 300 : 60);
  } catch (e) {
    send(res, e.code === "RATE" ? 429 : 502, { ok: false, ca, error: e.code === "RATE" ? e.message : "Could not reach the data sources. Try again." });
  }
};
