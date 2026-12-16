// ╔══════════════════════════════════════════════════════════════╗
// ║              GhostSaver — Bot Principal v2.0                ║
// ╚══════════════════════════════════════════════════════════════╝

import makeWASocket, {
  DisconnectReason,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore,
  proto,
} from "ultra-baileys";
import dns from "node:dns";
import net from "node:net";
import { createInterface } from "node:readline/promises";
import qrcode from "qrcode-terminal";
import type { WAMessage } from "ultra-baileys";
import pino from "pino";

import config from "../config.js";
import log from "../logger.js";
import { MessageQueue } from "./queue.js";
import {
  isOwner,
  isPrivateChat,
  isSuperOwner,
  normalizeBotJid,
  extractOwnerFromJid,
  getSenderJid,
} from "./guardian.js";
import { loadCommands, setupAutoReload } from "./loader.js";
import {
  getOwnerNumber,
  loadAuthState,
  printConnectedBanner,
} from "./session.js";
import { registerAntiDelete } from "../plugins/antiDelete.js";
import { initSettings, saveSettings as persistSettings } from "../utils/settings.js";
import { ensureBaseDirs } from "../utils/paths.js";
import {
  findViewOnceMedia,
  getRealSender,
  getTextMessage,
  normalizeJidToNumber,
  processViewOnce,
} from "../utils/media.js";
import type { BotContext, BotSettings } from "../types/index.js";
import { getVivoMessage, persistVivoMessage, rememberVivoMessage } from "../utils/vivoCache.js";

// ─── Cooldowns ────────────────────────────────────────────────────────────────
const cooldowns = new Map<string, number>();
function isOnCooldown(name: string, ms: number): boolean {
  const last = cooldowns.get(name);
  return last ? Date.now() - last < ms : false;
}
function setCooldown(name: string): void { cooldowns.set(name, Date.now()); }

// Igual que Sweetie Fox: evita esperas/fallos por rutas IPv6 incompletas en VPS.
net.setDefaultAutoSelectFamily(false);
dns.setDefaultResultOrder("ipv4first");

const VERSION_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
type LinkMethod = "qr" | "code";

let cachedWaVersion: [number, number, number] | undefined;
let lastVersionFetchAt = 0;
let startInProgress = false;
let reconnectTimer: NodeJS.Timeout | undefined;
let stableTimer: NodeJS.Timeout | undefined;
let reconnectAttempts = 0;
let activeSocket: ReturnType<typeof makeWASocket> | undefined;
let authActionRequired = false;
let pairingRequested = false;
let selectedLinkConfig: { linkMethod: LinkMethod; phoneDigits: string } | null = null;

async function promptInteractiveLinkConfig(): Promise<{ linkMethod: LinkMethod; phoneDigits: string }> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    console.log("\nSelecciona el método de vinculación:");
    console.log("  [1] Código QR");
    console.log("  [2] Código de emparejamiento (número de teléfono)");
    const choice = (await rl.question("Opción (1/2) [1]: ")).trim().toLowerCase();

    if (choice === "2" || choice === "code") {
      const rawPhone = await rl.question(
        "Número con código de país (solo dígitos, sin + ni espacios, ej: 573001234567): "
      );
      const phoneDigits = rawPhone.replace(/\D/g, "");
      if (phoneDigits.length >= 8 && phoneDigits.length <= 15) {
        return { linkMethod: "code", phoneDigits };
      }
      log.warn("Número inválido (8-15 dígitos). Degradando a \"qr\".");
    }
    return { linkMethod: "qr", phoneDigits: "" };
  } catch (err) {
    log.warn("No se pudo leer la selección interactiva; usando \"qr\":", (err as Error)?.message ?? err);
    return { linkMethod: "qr", phoneDigits: "" };
  } finally {
    rl.close();
  }
}

async function resolveLinkConfig(registered: boolean): Promise<{ linkMethod: LinkMethod; phoneDigits: string }> {
  if (selectedLinkConfig) return selectedLinkConfig;

  const raw = process.env.WA_LINK_METHOD?.trim().toLowerCase();
  let linkMethod: LinkMethod = "qr";
  let phoneDigits = (process.env.PHONE_NUMBER ?? "").replace(/\D/g, "");

  if (raw === "code") {
    linkMethod = "code";
    if (phoneDigits.length < 8 || phoneDigits.length > 15) {
      log.warn(
        'WA_LINK_METHOD="code" sin PHONE_NUMBER válido (solo dígitos con código de país, sin + ni espacios). Degradando a "qr".'
      );
      linkMethod = "qr";
    }
  } else if (raw === "qr") {
    linkMethod = "qr";
  } else if (raw) {
    log.warn(`WA_LINK_METHOD inválido ("${raw}"); usando "qr" por defecto.`);
  } else if (!registered && process.stdin.isTTY) {
    ({ linkMethod, phoneDigits } = await promptInteractiveLinkConfig());
  } else if (!registered) {
    log.warn('WA_LINK_METHOD no definido en entorno no interactivo; usando "qr" por defecto.');
  }

  if (linkMethod === "code") {
    log.info(`Método de vinculación: code (número ****${phoneDigits.slice(-4)})`);
  } else {
    log.info("Método de vinculación: qr");
  }

  selectedLinkConfig = { linkMethod, phoneDigits };
  return selectedLinkConfig;
}

async function getWaVersion(): Promise<[number, number, number] | undefined> {
  if (cachedWaVersion && Date.now() - lastVersionFetchAt < VERSION_CACHE_TTL_MS) {
    return cachedWaVersion;
  }
  try {
    const result = await fetchLatestBaileysVersion();
    if (Array.isArray(result.version) && result.version.length >= 3) {
      cachedWaVersion = result.version as [number, number, number];
      lastVersionFetchAt = Date.now();
      return cachedWaVersion;
    }
  } catch (error) {
    log.warn("No se pudo consultar la versión de WhatsApp Web:", (error as Error).message);
  }
  // Si WhatsApp no responde al endpoint de versión durante una reconexión,
  // reutiliza la última versión conocida. En el primer arranque deja el default.
  return cachedWaVersion;
}

function scheduleReconnect(reason: string, immediate = false): void {
  if (authActionRequired || reconnectTimer) return;
  reconnectAttempts++;
  const capMs = 60_000;
  const exponentialMs = Math.min(capMs, 2_000 * 2 ** Math.min(reconnectAttempts - 1, 5));
  const delayMs = immediate ? 1_000 : Math.round(exponentialMs * (0.75 + Math.random() * 0.5));
  log.warn(`Reintento ${reconnectAttempts} en ${delayMs}ms (${reason}).`);
  reconnectTimer = setTimeout(() => {
    reconnectTimer = undefined;
    void startBot();
  }, delayMs);
}

/** Forces Android login identity without altering pairing/registration payloads. */
function installAndroidClientPayloadHook(): void {
  const clientPayload = proto?.ClientPayload as
    | (typeof proto.ClientPayload & { __androidHook?: boolean })
    | undefined;
  if (!clientPayload || clientPayload.__androidHook) return;
  const encodeFn = clientPayload.encode;
  if (typeof encodeFn !== "function") return;

  const originalEncode = encodeFn;
  clientPayload.encode = function (this: unknown, m, w) {
    try {
      const payload = m as proto.IClientPayload & { regData?: unknown };
      if (
        payload &&
        !payload.devicePairingData &&
        !payload.regData &&
        (payload.passive != null || payload.username != null || payload.device != null)
      ) {
        const u = (payload.userAgent ??= {});
        u.platform = 0;
        u.device = "Android";
        u.osVersion = "0.1";
        u.osBuildNumber = "0.1";
        delete payload.webInfo;
      }
    } catch {
      // No bloquear el handshake si falla el ajuste del payload
    }
    return originalEncode.call(this, m, w);
  };

  clientPayload.__androidHook = true;
}

installAndroidClientPayloadHook();

// ─── Bot principal ────────────────────────────────────────────────────────────
async function startBot(): Promise<void> {
  if (startInProgress || activeSocket || authActionRequired) return;
  startInProgress = true;
  try {
    const OWNER_NUMBER = await getOwnerNumber();

    let state: Awaited<ReturnType<typeof loadAuthState>>["state"];
    let saveCreds: Awaited<ReturnType<typeof loadAuthState>>["saveCreds"];

    try {
      ({ state, saveCreds } = await loadAuthState());
    } catch (e) {
      log.error("Sesión corrupta:", (e as Error).message);
      authActionRequired = true;
      log.error("No borraré auth_info automáticamente. Haz una copia y revincula la sesión manualmente.");
      return;
    }

    const { linkMethod, phoneDigits } = await resolveLinkConfig(Boolean(state.creds.registered));

    const settings: BotSettings = initSettings();
    ensureBaseDirs(settings.downloadDir);

    const commands = await loadCommands();
    log.div();
    const cmdNames = [...new Set([...commands.values()].map((c) => c.name))];
    log.ok(`${cmdNames.length} comandos →`, cmdNames.join("  ·  "));
    log.div();
    setupAutoReload(commands);

    const version = await getWaVersion();
    log.info("WA version:", version?.join(".") ?? "predeterminada por ultra-baileys");

    const logger = pino({ level: "silent" });
    (logger as unknown as { child: () => typeof logger }).child = () => logger;

    const msgStore = new Map<string, WAMessage>();
    const queue    = new MessageQueue();

    const browserIdentity: [string, string, string] =
      linkMethod === "code"
        ? ["Ubuntu", "Chrome", "20.0.04"]
        : ["Chrome", "Android", "GhostSaver"];

    const sock = makeWASocket({
      version,
      browser: browserIdentity,
      logger,
      auth: {
        creds: state.creds,
        keys: makeCacheableSignalKeyStore(state.keys, logger),
      },
      printQRInTerminal: false,
      connectTimeoutMs: 60000,
      defaultQueryTimeoutMs: 45000,
      keepAliveIntervalMs: 30000,
      emitOwnEvents: true,
      retryRequestDelayMs: 250,
      getMessage: async (key) => {
        const cached = key.id && key.remoteJid ? getVivoMessage(key.remoteJid, key.id) : null;
        return cached?.message.message ?? msgStore.get(key.id!)?.message ?? { conversation: "" };
      },
    });
    activeSocket = sock;

    sock.ev.on("creds.update", saveCreds);

    if (linkMethod === "code" && !sock.authState.creds.registered && !pairingRequested) {
      pairingRequested = true;
      void (async () => {
        try {
          await new Promise((resolve) => setTimeout(resolve, 2000));
          if (activeSocket !== sock || sock.authState.creds.registered) {
            if (!sock.authState.creds.registered) pairingRequested = false;
            return;
          }
          const rawCode = await sock.requestPairingCode(phoneDigits);
          const formatted = rawCode.match(/.{1,4}/g)?.join("-") ?? rawCode;
          log.ok(`Código de vinculación: ${formatted}`);
          log.info("WhatsApp → Dispositivos vinculados → Vincular un dispositivo → Vincular con el número de teléfono.");
        } catch (err) {
          pairingRequested = false;
          log.error("Error al solicitar código de vinculación:", (err as Error)?.message ?? err);
        }
      })();
    }

    // ── Conexión ──────────────────────────────────────────────────────────────────
    let lastQr = "";
    sock.ev.on("connection.update", async (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (linkMethod === "qr" && qr && !state.creds.registered && qr !== lastQr) {
        lastQr = qr;
        log.warn("Vinculación obligatoria por QR: WhatsApp → Dispositivos vinculados → Vincular un dispositivo.");
        qrcode.generate(qr, { small: true });
      }

      if (connection === "connecting") { log.info("Conectando..."); return; }

      if (connection === "open") {
        try {
          if (state.creds.account && state.creds.platform !== "android") {
            state.creds.platform = "android";
            await saveCreds();
          }
        } catch (err) {
          log.warn("No se pudo guardar creds.platform:", (err as Error).message);
        }
        if (stableTimer) clearTimeout(stableTimer);
        stableTimer = setTimeout(() => {
          if (activeSocket === sock) reconnectAttempts = 0;
        }, 3 * 60 * 1000);
        const ownerNum = extractOwnerFromJid(sock.user?.id ?? OWNER_NUMBER);
        await printConnectedBanner(ownerNum, settings.prefixEnabled);
        registerAntiDelete(sock, msgStore, settings);

        // (Sin aviso molesto de superOwnerJid en consola)
        return;
      }

      if (connection === "close") {
        if (activeSocket !== sock) return;
        activeSocket = undefined;
        if (stableTimer) {
          clearTimeout(stableTimer);
          stableTimer = undefined;
        }
        const code        = (lastDisconnect?.error as { output?: { statusCode?: number } })?.output?.statusCode;
        const isLoggedOut  = code === DisconnectReason.loggedOut;
        const isBadSession = code === DisconnectReason.badSession;
        const isConflict   = code === DisconnectReason.connectionReplaced;

        const disconnectMessage = (lastDisconnect?.error as Error)?.message ?? "sin detalle";
        if (isLoggedOut || isBadSession || code === 401) {
          authActionRequired = true;
          log.error(`WhatsApp rechazó la sesión (${code}: ${disconnectMessage}). Credenciales preservadas; respalda auth_info y revincula manualmente.`);
        } else if (isConflict) {
          authActionRequired = true;
          log.error("La sesión está abierta por otra instancia. Detengo la reconexión para evitar que ambos sockets se expulsen; revisa procesos duplicados.");
        } else {
          scheduleReconnect(`cierre ${code ?? "sin código"}: ${disconnectMessage}`, code === DisconnectReason.restartRequired);
        }
      }
    });

    // ══════════════════════════════════════════════════════════════════════════════
    //  LISTENER PRINCIPAL
    // ══════════════════════════════════════════════════════════════════════════════
    sock.ev.on("messages.upsert", async ({ messages }) => {
      for (const incoming of messages) {
        if (!incoming?.message) continue;
        rememberVivoMessage(incoming);
        persistVivoMessage(sock, incoming);
      }

      const msg = messages[0];
      if (!msg?.message) return;

      // ── Almacenar para AntiDelete ─────────────────────────────────────────────
      const stanzaId = msg?.key?.id;
      if (stanzaId) {
        msgStore.set(stanzaId, msg);
        if (msgStore.size > config.msgStoreLimit)
          msgStore.delete(msgStore.keys().next().value!);
      }

      const botJid = normalizeBotJid(sock.user?.id ?? "");

      // (El bloque automático de ViewOnce fue removido porque ultra-baileys no retiene la etiqueta en los mensajes entrantes. Todo se maneja vía comando manual .vv)

      // ── BLOQUE 2: Comandos ────────────────────────────────────────────────────
      // Regla: solo responder si...
      //   A) el remitente es el propio bot (fromMe) sin importar si es grupo o privado
      //   B) el remitente es el superOwnerJid sin importar si es grupo o privado
      const senderJid  = getSenderJid(msg);
      const superOwner = isSuperOwner(msg, config.superOwnerJid);
      const fromMe     = msg?.key?.fromMe === true;
      const authorized = superOwner || fromMe;

      if (!authorized) return;

      const body = getTextMessage(msg).trim();
      if (!body)   return;

      // ── Parsing con o sin prefijo ─────────────────────────────────────────────
      let text = "";
      if (settings.prefixEnabled) {
        if (!body.startsWith(config.prefix)) return;
        text = body.slice(config.prefix.length).trim();
      } else {
        text = body.trim();
      }
      if (!text) return;

      const [rawCmd, ...args] = text.split(/\s+/);
      const commandName       = rawCmd?.toLowerCase();
      if (!commandName) return;

      let command = commands.get(commandName);

      // Fallback: Si no lo encuentra, verificar si es un alias dinámico de 'vv'
      if (!command && settings.vvAliases.includes(commandName)) {
        command = commands.get("vv");
      }

      if (!command) return;

      const cooldownMs = command.cooldown ?? config.defaultCooldown;
      if (isOnCooldown(commandName, cooldownMs)) {
        const last = cooldowns.get(commandName)!;
        const rem  = ((cooldownMs - (Date.now() - last)) / 1000).toFixed(1);
        log.warn(`Cooldown "${commandName}": ${rem}s`);
        return;
      }
      setCooldown(commandName);

      const ctx: BotContext = {
        ownerNumber:   extractOwnerFromJid(sock.user?.id ?? OWNER_NUMBER),
        superOwnerJid: config.superOwnerJid,
        botJid,
        settings,
        saveSettings: () => persistSettings(settings),
      };

      queue.enqueue(async () => {
        const pfx = settings.prefixEnabled ? config.prefix : "";
        log.cmd(`${pfx}${commandName}`);
        try {
          await command.run(sock, msg, args, ctx);
        } catch (e) {
          log.error(`${commandName}:`, (e as Error)?.message ?? e);
        }
      });
    });
  } catch (error) {
    try { activeSocket?.end?.(undefined); } catch { /* socket parcial */ }
    try { activeSocket?.ws?.close(); } catch { /* socket parcial */ }
    activeSocket = undefined;
    log.error("Falló el inicio del socket:", (error as Error)?.message ?? error);
    scheduleReconnect("error al iniciar");
  } finally {
    startInProgress = false;
  }
}

startBot();
