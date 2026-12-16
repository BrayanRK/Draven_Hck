// ╔══════════════════════════════════════════════════════════════╗
// ║              GhostSaver — Media Utility v2.0                ║
// ╚══════════════════════════════════════════════════════════════╝

import fs from "fs";
import path from "path";
import { downloadMediaMessage, normalizeMessageContent } from "ultra-baileys";
import type { WASocket, WAMessage } from "ultra-baileys";
import type { MediaResult, MediaType, SaveMode } from "../types/index.js";
import {
  getMediaFolder,
  generatePremiumName,
  getExtension,
  TEMP_DIR,
} from "./paths.js";
import log from "../logger.js";

// ─── Detecta ViewOnce en mensaje normalizado ──────────────────────────────────
export function findViewOnceMedia(
  message: Record<string, unknown> | null | undefined
): MediaResult | null {
  if (!message) return null;

  const mediaTypes = new Map<string, MediaType>([
    ["imageMessage", "image"],
    ["videoMessage", "video"],
    ["audioMessage", "audio"],
  ]);
  const queue: Array<{ node: Record<string, unknown>; insideViewOnce: boolean }> = [
    { node: message, insideViewOnce: false },
  ];
  const seen = new WeakSet<object>();

  while (queue.length) {
    const current = queue.shift()!;
    if (seen.has(current.node)) continue;
    seen.add(current.node);

    for (const [key, type] of mediaTypes) {
      const payload = current.node[key] as Record<string, unknown> | undefined;
      if (payload && (current.insideViewOnce || payload.viewOnce === true)) {
        return { type, message: current.node };
      }
    }

    for (const [key, value] of Object.entries(current.node)) {
      if (["contextInfo", "quotedMessage", "quotedAd", "questionReplyQuotedMessage"].includes(key)) continue;
      if (!value || typeof value !== "object" || ArrayBuffer.isView(value)) continue;
      const nested = value as Record<string, unknown>;
      const isViewOnceWrapper = key.toLowerCase().includes("viewonce");
      if (key === "ephemeralMessage") {
        const inner = nested.message;
        if (inner && typeof inner === "object") {
          queue.push({ node: inner as Record<string, unknown>, insideViewOnce: current.insideViewOnce });
        }
        continue;
      }
      queue.push({ node: nested, insideViewOnce: current.insideViewOnce || isViewOnceWrapper });
    }
  }

  return null;
}

// ─── Detecta cualquier media (incluyendo ViewOnce anidado) ────────────────────
export function findAnyMedia(
  message: Record<string, unknown> | null | undefined
): MediaResult | null {
  if (!message) return null;
  if (message.imageMessage) return { type: "image", message };
  if (message.videoMessage) return { type: "video", message };
  if (message.audioMessage) return { type: "audio", message };

  const inner =
    (message.viewOnceMessage          as { message?: Record<string, unknown> })?.message ||
    (message.viewOnceMessageV2        as { message?: Record<string, unknown> })?.message ||
    (message.viewOnceMessageV2Extension as { message?: Record<string, unknown> })?.message ||
    (message.ephemeralMessage         as { message?: Record<string, unknown> })?.message;

  if (inner) return findAnyMedia(inner);
  return null;
}

// ─── Valida que el media tenga mediaKey no vacío y directPath o url ──────────
function hasNonEmptyMediaKey(mediaKey: unknown): boolean {
  if (!mediaKey) return false;
  if (typeof mediaKey === "string") return mediaKey.trim().length > 0;
  if (ArrayBuffer.isView(mediaKey)) return mediaKey.byteLength > 0;
  if (Array.isArray(mediaKey)) return mediaKey.length > 0;
  if (typeof mediaKey === "object" && "length" in mediaKey) {
    return Number((mediaKey as { length?: number }).length) > 0;
  }
  return false;
}

export function hasDownloadableMediaPayload(media: MediaResult | null | undefined): boolean {
  if (!media?.message) return false;
  const payload = media.message[`${media.type}Message`] as Record<string, unknown> | undefined;
  if (!payload || typeof payload !== "object") return false;
  if (!hasNonEmptyMediaKey(payload.mediaKey)) return false;
  const hasDirectPath = typeof payload.directPath === "string" && payload.directPath.trim().length > 0;
  const hasUrl = typeof payload.url === "string" && payload.url.trim().length > 0;
  return hasDirectPath || hasUrl;
}

// ─── Borra archivo de forma segura ───────────────────────────────────────────
function safeDelete(p: string | null): void {
  try { if (p && fs.existsSync(p)) fs.unlinkSync(p); } catch { /* silencioso */ }
}

// ─── Guarda buffer en disco con nombre premium ────────────────────────────────
function writeToDisk(buffer: Buffer, type: MediaType, senderJid: string, downloadDir: string): string {
  const folder   = getMediaFolder(senderJid, type, downloadDir);
  const fileName = generatePremiumName(folder, type);
  const filePath = path.join(folder, fileName);

  if (type === "image") {
    fs.writeFileSync(filePath, buffer);
    return filePath;
  }

  // video/audio: temp → destino
  const tmp = path.join(TEMP_DIR, `tmp_${Date.now()}${getExtension(type)}`);
  try {
    fs.writeFileSync(tmp, buffer);
    fs.copyFileSync(tmp, filePath);
  } finally {
    safeDelete(tmp);
  }
  return filePath;
}

import { Deco } from "./deco.js";

// ...

// ─── Proceso completo ViewOnce según SaveMode ─────────────────────────────────
export async function processViewOnce(
  sock: WASocket,
  fakeMsg: WAMessage,
  media: MediaResult,
  senderJid: string,
  botJid: string,
  saveMode: SaveMode,
  downloadDir: string,
  recoveredBuffer?: Buffer
): Promise<string | boolean> {
  try {
    if (!recoveredBuffer && !hasDownloadableMediaPayload(media)) {
      log.warn("stub vacío, se ignora");
      return false;
    }

    const buffer = recoveredBuffer ?? await downloadMediaMessage(
      fakeMsg, "buffer", {},
      { logger: log as any, reuploadRequest: sock.updateMediaMessage }
    ) as Buffer;

    if (!buffer || !Buffer.isBuffer(buffer) || buffer.length < 1000) return false;

    const type = media.type;
    let savedPath = "";

    if (saveMode === "storage" || saveMode === "forward") {
      savedPath = writeToDisk(buffer, type, senderJid, downloadDir);
    }

    if (saveMode === "forward" || saveMode === "chat") {
      const num = normalizeJidToNumber(senderJid);
      let caption = Deco.panel("RECUPERADO", [Deco.successLine("Archivo recuperado"), Deco.listItem("Remitente", num ? `+${num}` : "No disponible")]);
      if (savedPath) {
        // Obtenemos solo el nombre de la carpeta y archivo para que no se vea la ruta larguisima en el movil
        const shortPath = savedPath.split(/[\/\\]/).slice(-2).join("/");
        caption = caption.replace(/┗━━━━━━━━━━━━━━┛$/, `${Deco.listItem("Guardado", shortPath)}\n┗━━━━━━━━━━━━━━┛`);
      }
      
      if (type === "image") {
        await sock.sendMessage(botJid, { image: buffer, caption, viewOnce: false });
      } else if (type === "video") {
        await sock.sendMessage(botJid, { video: buffer, caption, viewOnce: false });
      } else if (type === "audio") {
        // En audio no hay caption visual en ptt, mandamos un msj extra
        await sock.sendMessage(botJid, { text: caption });
        await sock.sendMessage(botJid, { audio: buffer, mimetype: "audio/ogg; codecs=opus", ptt: true });
      }
    }

    log.ok(`[vv] ViewOnce (${type}) recuperado -> ${savedPath || "solo chat"} (${buffer.length} bytes)`);
    return savedPath || true;
  } catch (e) {
    log.error("ViewOnce:", (e as Error).message);
    return false;
  }
}

// ─── Helpers de mensajes ──────────────────────────────────────────────────────
export function getRealSender(msg: WAMessage): string {
  return msg?.key?.participant ?? msg?.key?.remoteJid ?? "desconocido@s.whatsapp.net";
}

export function getQuotedInfo(msg: WAMessage): {
  quotedMessage: Record<string, unknown>;
  key: WAMessage["key"];
} | null {
  const ctx = (msg?.message?.extendedTextMessage as {
    contextInfo?: { quotedMessage?: Record<string, unknown>; stanzaId?: string; participant?: string };
  })?.contextInfo;

  if (!ctx?.quotedMessage || !ctx?.stanzaId) return null;

  const remoteJid = msg.key.remoteJid!;
  const key: WAMessage["key"] = { remoteJid, fromMe: false, id: ctx.stanzaId };
  if (remoteJid.endsWith("@g.us") && ctx.participant) key.participant = ctx.participant;

  return { quotedMessage: ctx.quotedMessage, key };
}

export function getTextMessage(msg: WAMessage): string {
  const m = msg?.message;
  if (!m) return "";
  return (
    (m.conversation as string) ||
    ((m.extendedTextMessage as { text?: string })?.text) ||
    ((m.imageMessage  as { caption?: string })?.caption) ||
    ((m.videoMessage  as { caption?: string })?.caption) ||
    ""
  );
}

export function normalizeJidToNumber(jid: string): string {
  const [user, server] = String(jid).split("@");
  if (server && server !== "s.whatsapp.net" && server !== "c.us") return "";
  const digits = user.replace(/\D/g, "");
  return /^\d{8,15}$/.test(digits) ? digits : "";
}

/** Resolve a WhatsApp LID to a verified phone number when the socket knows it. */
export async function resolveSenderNumber(sock: WASocket, candidateJids: Array<string | null | undefined>, groupJid?: string): Promise<string> {
  const candidates = [...new Set(candidateJids.filter((jid): jid is string => !!jid))];
  for (const jid of candidates) {
    const pn = normalizeJidToNumber(jid);
    if (pn) return pn;
  }
  for (const jid of candidates.filter((value) => value.endsWith("@lid"))) {
    try {
      const mapped = await Promise.race([
        sock.signalRepository.lidMapping.getPNForLID(jid),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 3000)),
      ]);
      if (mapped) {
        const pn = normalizeJidToNumber(mapped.includes("@") ? mapped : `${mapped}@s.whatsapp.net`);
        if (pn) return pn;
      }
    } catch { /* puede no existir un mapeo local */ }
  }
  if (groupJid?.endsWith("@g.us") && candidates.some((jid) => jid.endsWith("@lid"))) {
    try {
      const metadata = await Promise.race([
        sock.groupMetadata(groupJid),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 4000)),
      ]);
      const participants = metadata?.participants ?? [];
      for (const candidate of candidates) {
        const participant = participants.find((entry: any) => entry.lid === candidate || entry.id === candidate);
        if (!participant) continue;
        const pn = normalizeJidToNumber(participant.phoneNumber ?? participant.id ?? "");
        if (pn) return pn;
      }
    } catch { /* metadata del grupo no disponible */ }
  }
  return "";
}

export { normalizeMessageContent };
