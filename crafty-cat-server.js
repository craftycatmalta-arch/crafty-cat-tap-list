const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const port = Number(process.env.PORT || 8080);
const staffPin = String(process.env.STAFF_PIN || "2468");
const appDir = __dirname;
const dataDir = process.env.DATA_DIR || appDir;
const htmlPath = path.join(appDir, "crafty-cat-tap-list.html");
const dataPath = path.join(dataDir, "crafty-cat-beers.json");
const mimeTypes = {
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif"
};
const publicAssetPaths = new Set([
  "/crafty-cat-banner.jpg",
  "/crafty-cat-logo-square.jpeg",
  "/crafty-cat-logo-white.png",
  "/crafty-cat-logo.svg"
]);

const defaultBeers = [
  { tap: 1, name: "Guinness", brand: "Guinness", logo: "", style: "Stout", abv: "", volume: "", price: "" },
  { tap: 2, name: "Kilkenny", brand: "Kilkenny", logo: "", style: "Red Ale", abv: "", volume: "", price: "" },
  { tap: 3, name: "Son of a Son", brand: "Son of a Son", logo: "", style: "", abv: "", volume: "", price: "" },
  { tap: 4, name: "El Fruit Town", brand: "El Fruit Town", logo: "", style: "", abv: "", volume: "", price: "" },
  { tap: 5, name: "Alazamber", brand: "Alazamber", logo: "", style: "Amber Ale", abv: "", volume: "", price: "" },
  { tap: 6, name: "Manhar the Pilsner", brand: "Manhar", logo: "", style: "Pilsner", abv: "", volume: "", price: "" },
  { tap: 7, name: "Stellart Craft", brand: "Stellart Craft", logo: "", style: "", abv: "", volume: "", price: "" },
  { tap: 8, name: "Alska Strawberry and Lime Cider", brand: "Alska", logo: "", style: "Cider", abv: "", volume: "", price: "" },
  { tap: 9, name: "Mela Mela Session Pale Ale", brand: "Mela Mela", logo: "", style: "Session Pale Ale", abv: "", volume: "", price: "" }
];

let clients = [];
const sessions = new Set();
let beers = readBeers();

function readBeers() {
  fs.mkdirSync(dataDir, { recursive: true });
  try {
    return JSON.parse(fs.readFileSync(dataPath, "utf8"));
  } catch {
    fs.writeFileSync(dataPath, JSON.stringify(defaultBeers, null, 2));
    return defaultBeers;
  }
}

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    "Content-Type": "application/json",
    "Cache-Control": "no-store"
  });
  response.end(JSON.stringify(payload));
}

function broadcast() {
  const message = `event: beers\ndata: ${JSON.stringify(beers)}\n\n`;
  clients.forEach((client) => client.write(message));
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) {
        request.destroy();
        reject(new Error("Request body is too large."));
      }
    });
    request.on("end", () => resolve(body));
    request.on("error", reject);
  });
}

function bearerToken(request) {
  const header = request.headers.authorization || "";
  return header.startsWith("Bearer ") ? header.slice(7) : "";
}

function pinMatches(pin) {
  const expected = Buffer.from(staffPin);
  const actual = Buffer.from(String(pin || ""));
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

function isAuthorised(request) {
  if (!staffPin) return true;
  return sessions.has(bearerToken(request));
}

function requireAuthorised(request, response) {
  if (isAuthorised(request)) return true;
  sendJson(response, 401, { ok: false, error: "Staff PIN required." });
  return false;
}

function serveStatic(relativePath, response) {
  const filePath = path.normalize(path.join(appDir, relativePath));
  const relativeToApp = path.relative(appDir, filePath);
  if (relativeToApp.startsWith("..") || path.isAbsolute(relativeToApp)) {
    sendJson(response, 403, { ok: false, error: "Forbidden" });
    return;
  }

  fs.readFile(filePath, (error, contents) => {
    if (error) {
      sendJson(response, 404, { ok: false, error: "Not found" });
      return;
    }

    response.writeHead(200, {
      "Content-Type": mimeTypes[path.extname(filePath).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-store"
    });
    response.end(contents);
  });
}

const server = http.createServer((request, response) => {
  const url = new URL(request.url, "http://localhost");

  if (request.method === "GET" && ["/", "/display", "/edit"].includes(url.pathname)) {
    response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    response.end(fs.readFileSync(htmlPath));
    return;
  }

  if (request.method === "GET" && (publicAssetPaths.has(url.pathname) || url.pathname.startsWith("/logos/"))) {
    serveStatic(decodeURIComponent(url.pathname.slice(1)), response);
    return;
  }

  if (request.method === "GET" && url.pathname === "/api/beers") {
    sendJson(response, 200, beers);
    return;
  }

  if (request.method === "GET" && url.pathname === "/api/auth") {
    sendJson(response, 200, { ok: isAuthorised(request), required: Boolean(staffPin) });
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/login") {
    readBody(request)
      .then((body) => {
        const payload = JSON.parse(body || "{}");
        if (!pinMatches(payload.pin)) {
          sendJson(response, 401, { ok: false, error: "Incorrect PIN." });
          return;
        }

        const token = crypto.randomBytes(32).toString("hex");
        sessions.add(token);
        sendJson(response, 200, { ok: true, token });
      })
      .catch((error) => sendJson(response, 400, { ok: false, error: error.message }));
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/beers") {
    if (!requireAuthorised(request, response)) return;

    readBody(request).then((body) => {
      try {
        const nextBeers = JSON.parse(body);
        if (!Array.isArray(nextBeers)) throw new Error("Beer list must be an array.");
        beers = nextBeers.map((beer, index) => ({
          tap: Number(beer.tap || index + 1),
          name: String(beer.name || ""),
          brand: String(beer.brand || ""),
          logo: String(beer.logo || ""),
          style: String(beer.style || ""),
          abv: String(beer.abv || ""),
          volume: String(beer.volume || ""),
          price: String(beer.price || "")
        }));
        fs.writeFileSync(dataPath, JSON.stringify(beers, null, 2));
        broadcast();
        sendJson(response, 200, { ok: true });
      } catch (error) {
        sendJson(response, 400, { ok: false, error: error.message });
      }
    }).catch((error) => sendJson(response, 400, { ok: false, error: error.message }));
    return;
  }

  if (request.method === "GET" && url.pathname === "/events") {
    response.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-store",
      "Connection": "keep-alive"
    });
    response.write(`event: beers\ndata: ${JSON.stringify(beers)}\n\n`);
    clients.push(response);
    request.on("close", () => {
      clients = clients.filter((client) => client !== response);
    });
    return;
  }

  sendJson(response, 404, { ok: false, error: "Not found" });
});

server.listen(port, "0.0.0.0", () => {
  console.log(`The Crafty Cat tap list is running at http://localhost:${port}`);
  console.log(`Staff editor PIN: ${staffPin || "disabled"}`);
});
