const https = require("node:https");
const fs = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");
const { promisify } = require("node:util");
const derive = promisify(crypto.scrypt);
const random = () => crypto.randomBytes(32).toString("hex");
const lifetime = 30 * 86400;
const cookie = "__Host-stageworks";
const equal = (a, b) =>
  Buffer.byteLength(a) === Buffer.byteLength(b) &&
  crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
async function certificate(host) {
  const { pki, md } = require("./desk/node-forge.cjs");
  const { privateKey, publicKey } = await promisify(crypto.generateKeyPair)(
    "rsa",
    {
      modulusLength: 2048,
      privateKeyEncoding: { type: "pkcs1", format: "pem" },
      publicKeyEncoding: { type: "spki", format: "pem" },
    },
  );
  const cert = pki.createCertificate();
  cert.serialNumber = "01" + random().slice(0, 28);
  cert.publicKey = pki.publicKeyFromPem(publicKey);
  cert.validity.notBefore = new Date(Date.now() - 60000);
  cert.validity.notAfter = new Date(Date.now() + 300 * 86400000);
  const name = [{ name: "commonName", value: "Stageworks Remote" }];
  cert.setSubject(name);
  cert.setIssuer(name);
  cert.setExtensions([
    { name: "basicConstraints", cA: false },
    { name: "extKeyUsage", serverAuth: true },
    { name: "subjectAltName", altNames: [{ type: 7, ip: host }] },
  ]);
  cert.sign(pki.privateKeyFromPem(privateKey), md.sha256.create());
  return { key: privateKey, cert: pki.certificateToPem(cert) };
}
function remote(dir, interfaces, send) {
  let live,
    settings,
    state = {},
    busy = false;
  const file = path.join(dir, "remote-v1.json");
  async function save(data) {
    await fs.writeFile(file + ".tmp", JSON.stringify(data), { mode: 0o600 });
    await fs.rename(file + ".tmp", file);
    settings = data;
  }
  function close() {
    if (live) {
      live.server.close();
      live.server.closeAllConnections();
      live = null;
    }
  }
  async function manage(action, options = {}) {
    if (busy) throw Error("Wait for the remote to finish starting.");
    busy = true;
    try {
      if (!settings)
        try {
          settings = JSON.parse(await fs.readFile(file, "utf8"));
        } catch (e) {
          if (e.code !== "ENOENT") throw e;
          settings = {};
        }
      if (action === "stop") close();
      if (action === "revoke") {
        close();
        await save({ ...settings, secret: random() });
      }
      if (action === "start" && !live) {
        const { host, password, port } = options;
        if (
          !interfaces().includes(host) ||
          !Number.isInteger(port) ||
          port < 1024 ||
          port > 65535
        )
          throw Error("Choose a local address and port 1024–65535.");
        const config = { ...settings, host, port };
        if (password || !config.hash) {
          if (
            typeof password !== "string" ||
            password.length < 10 ||
            password.length > 128
          )
            throw Error("Set a password of 10–128 characters.");
          config.salt = random();
          config.secret = random();
          config.hash = (await derive(password, config.salt, 32)).toString(
            "hex",
          );
        }
        if (
          !config.tls ||
          host !== settings.host ||
          Date.parse(new crypto.X509Certificate(config.tls.cert).validTo) <
            Date.now() + 86400000
        )
          config.tls = await certificate(host);
        const url = "https://" + host + ":" + port;
        const qr = require("./desk/qrcode-generator.cjs")(0, "M");
        qr.addData(url);
        qr.make();
        const page = await fs.readFile(path.join(__dirname, "remote.html"));
        const server = https.createServer(
          {
            ...config.tls,
            minVersion: "TLSv1.2",
            requestTimeout: 10000,
            maxHeaderSize: 8192,
          },
          handler(config, url, page),
        );
        server.maxConnections = 32;
        await new Promise((resolve, reject) => {
          server.once("error", reject);
          server.listen(port, host, resolve);
        });
        try {
          await save(config);
        } catch (e) {
          server.close();
          throw e;
        }
        live = {
          server,
          url,
          qr: qr.createDataURL(6, 24),
          fingerprint: new crypto.X509Certificate(config.tls.cert)
            .fingerprint256,
        };
      }
      return {
        configured: !!settings.hash,
        host: settings.host,
        port: settings.port,
        url: live?.url,
        qr: live?.qr,
        fingerprint: live?.fingerprint,
      };
    } finally {
      busy = false;
    }
  }
  function handler(config, url, page) {
    const sessions = new Set(),
      attempts = new Map();
    const sign = (s) =>
      crypto.createHmac("sha256", config.secret).update(s).digest("hex");
    let pending = 0;
    return async (req, res) => {
      const reply = (status, data) => {
        res.writeHead(status, { "Content-Type": "application/json" });
        res.end(JSON.stringify(data));
      };
      res.setHeader("Cache-Control", "no-store");
      res.setHeader(
        "Content-Security-Policy",
        "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
      );
      try {
        if (!live || req.headers.host !== url.slice(8)) return reply(403, {});
        if (req.method === "GET" && req.url === "/") {
          res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
          res.end(page);
          return;
        }
        const token =
          req.headers.cookie
            ?.split(/; */)
            .find((c) => c.startsWith(cookie + "="))
            ?.slice(cookie.length + 1) || "";
        const [expiry, id, mac] = token.split(".");
        const valid =
          Number(expiry) > Date.now() &&
          id &&
          !sessions.has(id) &&
          equal(mac || "", sign(expiry + "." + id));
        if (req.method === "GET" && req.url === "/state")
          return valid ? reply(200, state) : reply(401, {});
        if (
          req.method !== "POST" ||
          req.headers.origin !== url ||
          req.headers["content-type"] !== "application/json"
        )
          return reply(403, {});
        let body = "";
        req.setEncoding("utf8");
        for await (const chunk of req) {
          body += chunk;
          if (body.length > 2048) return reply(413, {});
        }
        const command = JSON.parse(body);
        if (req.url === "/login") {
          const ip = req.socket.remoteAddress,
            now = Date.now();
          const recent = (attempts.get(ip) || []).filter(
            (t) => now - t < 60000,
          );
          if (recent.length >= 6 || pending >= 3) return reply(429, {});
          if (
            typeof command.password !== "string" ||
            command.password.length > 128
          )
            return reply(400, {});
          attempts.set(ip, [...recent, now]);
          pending++;
          let hash;
          try {
            hash = (await derive(command.password, config.salt, 32)).toString(
              "hex",
            );
          } finally {
            pending--;
          }
          if (!equal(hash, config.hash)) return reply(401, {});
          attempts.delete(ip);
          const value = now + lifetime * 1000 + "." + random();
          res.setHeader(
            "Set-Cookie",
            cookie +
              "=" +
              value +
              "." +
              sign(value) +
              "; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=" +
              lifetime,
          );
          return reply(200, {});
        }
        if (!valid) return reply(401, {});
        if (req.url === "/logout") {
          sessions.add(id);
          res.setHeader(
            "Set-Cookie",
            cookie + "=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0",
          );
          return reply(200, {});
        }
        if (
          req.url !== "/command" ||
          !require("./control.cjs").validCommand(command)
        )
          return reply(400, {});
        if (live?.url !== url || settings !== config) return reply(503, {});
        send({ action: command.action, value: command.value });
        reply(202, {});
      } catch {
        if (!res.headersSent) reply(400, {});
      }
    };
  }
  return { manage, close, update: (s) => (state = s) };
}
module.exports = { remote };
