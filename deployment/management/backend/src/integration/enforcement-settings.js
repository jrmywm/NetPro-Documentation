const { execFile } = require("node:child_process");
const { timingSafeEqual } = require("node:crypto");
const { promisify } = require("node:util");
const { authMiddleware } = require("../middleware/authMiddleware");

const exec = promisify(execFile);
const features = ["quic", "firewall"];

module.exports = function registerEnforcementSettings(app, db) {
  const controller = "/usr/local/libexec/netpro-enforcement-settings";
  const operatorKey = process.env.NETPRO_ENFORCEMENT_OPERATOR_KEY;
  let updating = false;

  async function firewallVerdict() {
    const [rows] = await db.query(
      "SELECT 1 FROM ps_blocked_list WHERE domain = 'mysite.local' AND ip_add = '192.168.80.28' LIMIT 1"
    );
    return rows.length ? "deny" : "allow";
  }

  // A short lease on gateway rules expires if synchronization stops.
  const refresh = setInterval(async () => {
    if (!operatorKey || updating) return;
    updating = true;
    try {
      const { stdout } = await exec(controller, ["firewall", "status"], { timeout: 4500 });
      if (stdout.trim() === "on") {
        await exec(controller, ["firewall", "sync", await firewallVerdict()], { timeout: 4500 });
      }
    } catch (error) {
      console.error("Could not refresh the lab firewall lease:", error.code || error.name);
    } finally {
      updating = false;
    }
  }, 2500);
  refresh.unref();

  async function status() {
    const result = {};
    await Promise.all(features.map(async (feature) => {
      try {
        const { stdout } = await exec(controller, [feature, "status"], { timeout: 6000 });
        const state = stdout.trim();
        result[feature] = state === "on" ? true : state === "off" ? false : null;
      } catch {
        result[feature] = null;
      }
    }));
    return result;
  }

  function authorized(candidate) {
    if (!operatorKey || typeof candidate !== "string") return false;
    const expected = Buffer.from(operatorKey);
    const supplied = Buffer.from(candidate);
    return expected.length === supplied.length && timingSafeEqual(expected, supplied);
  }

  app.get("/enforcement-settings", authMiddleware, async (req, res) => {
    res.set("Cache-Control", "no-store").json(await status());
  });

  app.put("/enforcement-settings", authMiddleware, async (req, res) => {
    res.set("Cache-Control", "no-store");
    const { feature, enabled } = req.body || {};
    if (!authorized(req.get("X-NetPro-Operator-Key"))) {
      return res.status(403).json({ message: "Operator authorization required" });
    }
    if (!features.includes(feature) || typeof enabled !== "boolean") {
      return res.status(400).json({ message: "Invalid feature or state" });
    }
    if (updating) return res.status(409).json({ message: "Another enforcement change is in progress" });
    updating = true;
    try {
      const args = [feature, enabled ? "enable" : "disable"];
      if (feature === "firewall" && enabled) args.push(await firewallVerdict());
      await exec(controller, args, { timeout: 6000 });
      const applied = await status();
      if (applied[feature] !== enabled) return res.status(503).json(applied);
      return res.json(applied);
    } catch {
      return res.status(503).json(await status());
    } finally {
      updating = false;
    }
  });
};
