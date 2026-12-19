// Serviço MTProto do BOTMG: login da conta Telegram, lista de grupos e leitura de mídia.
// Roda em container separado, escuta só em 127.0.0.1 e exige token em todas as rotas.
import http from "node:http";
import fs from "node:fs";
import crypto from "node:crypto";
import { TelegramClient, Api } from "telegram";
import { StringSession } from "telegram/sessions/index.js";
import { computeCheck } from "telegram/Password.js";

const PORT = Number(process.env.PORT || 3006);
const HOST = process.env.HOST || "127.0.0.1";
const TOKEN = process.env.TRANSPORT_TOKEN || "";
const API_ID = Number(process.env.TG_API_ID || 0);
const API_HASH = String(process.env.TG_API_HASH || "");
const SESSION_FILE = process.env.SESSION_FILE || "/data/session.txt";
const MAX_MEDIA_BYTES = 10 * 1024 * 1024;

if (!TOKEN || !API_ID || !API_HASH) {
  console.error("Defina TRANSPORT_TOKEN, TG_API_ID e TG_API_HASH.");
  process.exit(1);
}

let client = null;
let pending = null; // { phone, phoneCodeHash } aguardando o código
const sessionString = () => {
  try { return fs.readFileSync(SESSION_FILE, "utf8").trim(); } catch { return ""; }
};

async function getClient() {
  if (client && client.connected) return client;
  client = new TelegramClient(new StringSession(sessionString()), API_ID, API_HASH, {
    connectionRetries: 3,
    useWSS: false,
  });
  await client.connect();
  return client;
}

function saveSession(c) {
  fs.mkdirSync(require_dir(SESSION_FILE), { recursive: true });
  fs.writeFileSync(SESSION_FILE, String(c.session.save()), { mode: 0o600 });
}
function require_dir(file) { return file.substring(0, file.lastIndexOf("/")) || "."; }

function authorized(req) {
  const header = String(req.headers.authorization || "");
  const given = header.startsWith("Bearer ") ? header.slice(7) : "";
  const a = Buffer.from(given), b = Buffer.from(TOKEN);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function send(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

async function readBody(req) {
  let data = "";
  for await (const chunk of req) {
    data += chunk;
    if (data.length > 64 * 1024) throw new Error("Corpo muito grande.");
  }
  return data ? JSON.parse(data) : {};
}

const errorText = (e) => String(e?.errorMessage || e?.message || "Falha inesperada.");

async function sendCode(body) {
  const phone = String(body.phone || "").replace(/\D/g, "");
  if (phone.length < 10) throw new Error("Informe o telefone com DDI, só números.");
  const c = await getClient();
  const result = await c.sendCode({ apiId: API_ID, apiHash: API_HASH }, phone);
  pending = { phone, phoneCodeHash: result.phoneCodeHash };
  return { ok: true, message: "Código enviado para o Telegram da conta." };
}

async function confirmCode(body) {
  if (!pending) throw new Error("Peça o código antes de confirmar.");
  const code = String(body.code || "").replace(/\D/g, "");
  const c = await getClient();
  try {
    await c.invoke(new Api.auth.SignIn({
      phoneNumber: pending.phone,
      phoneCodeHash: pending.phoneCodeHash,
      phoneCode: code,
    }));
  } catch (e) {
    if (!errorText(e).includes("SESSION_PASSWORD_NEEDED")) throw e;
    const password = String(body.password || "");
    if (!password) return { ok: false, needsPassword: true, message: "A conta tem senha de duas etapas. Informe a senha." };
    const srp = await c.invoke(new Api.account.GetPassword());
    const check = await computeCheck(srp, password);
    await c.invoke(new Api.auth.CheckPassword({ password: check }));
  }
  saveSession(c);
  pending = null;
  return { ok: true, message: "Conta conectada." };
}

async function listGroups() {
  const c = await getClient();
  const dialogs = await c.getDialogs({ limit: 300 });
  return dialogs
    .filter((d) => d.isGroup || d.isChannel)
    .map((d) => ({
      id: String(d.id),
      title: String(d.title || d.name || "Sem nome"),
      kind: d.isChannel && !d.megagroup ? "channel" : "group",
    }));
}

function isImage(message) {
  const doc = message.media?.document;
  if (message.media?.photo) return "image/jpeg";
  if (doc && String(doc.mimeType || "").startsWith("image/")) return doc.mimeType;
  return null;
}

async function latestImage(body) {
  const chatId = String(body.chatId || "");
  if (!chatId) throw new Error("Informe o grupo de origem.");
  const c = await getClient();
  const messages = await c.getMessages(chatId, { limit: 20 });
  const found = messages.find((m) => isImage(m));
  if (!found) return { ok: true, found: false };
  const mime = isImage(found);
  const size = Number(found.media?.photo?.sizes?.at?.(-1)?.size ?? found.media?.document?.size ?? 0);
  if (size && size > MAX_MEDIA_BYTES) throw new Error("A imagem é maior que 10 MB.");
  const buffer = await c.downloadMedia(found, {});
  if (!buffer || buffer.length > MAX_MEDIA_BYTES) throw new Error("Não foi possível baixar a imagem.");
  return {
    ok: true,
    found: true,
    messageId: String(found.id),
    caption: String(found.message || ""),
    mimeType: mime,
    base64: Buffer.from(buffer).toString("base64"),
  };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", "http://local");
  if (url.pathname === "/health") return send(res, 200, { ok: true });
  if (!authorized(req)) return send(res, 401, { ok: false, error: "Não autorizado." });
  try {
    if (req.method === "GET" && url.pathname === "/status") {
      return send(res, 200, { ok: true, connected: Boolean(sessionString()) });
    }
    if (req.method === "POST" && url.pathname === "/login/send-code") return send(res, 200, await sendCode(await readBody(req)));
    if (req.method === "POST" && url.pathname === "/login/confirm") return send(res, 200, await confirmCode(await readBody(req)));
    if (req.method === "GET" && url.pathname === "/groups") return send(res, 200, { ok: true, groups: await listGroups() });
    if (req.method === "POST" && url.pathname === "/latest-image") return send(res, 200, await latestImage(await readBody(req)));
    return send(res, 404, { ok: false, error: "Rota inexistente." });
  } catch (e) {
    return send(res, 500, { ok: false, error: errorText(e) });
  }
});

server.listen(PORT, HOST, () => console.log(`botmg-telegram em ${HOST}:${PORT}`));
