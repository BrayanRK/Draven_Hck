import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import type { WASocket, WAMessage } from "ultra-baileys";
import { downloadMediaMessage, normalizeMessageContent } from "ultra-baileys";
import type { MediaResult } from "../types/index.js";
import { findViewOnceMedia, hasDownloadableMediaPayload } from "./media.js";
import log from "../logger.js";

const RAM_TTL_MS = 5 * 60 * 1000;
const RAM_MAX_ENTRIES = 500;
const DISK_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_MEDIA_BYTES = 25 * 1024 * 1024;
const CACHE_DIR = path.join(process.cwd(), ".runtime", "vivo-cache");

interface VivoEntry {
  message: WAMessage;
  media: MediaResult;
  expiresAt: number;
}

const ramCache = new Map<string, VivoEntry>();
const pendingPrefetches = new Set<string>();

function cacheKey(chatJid: string, messageId: string): string {
  return `${chatJid}|${messageId}`;
}

function diskPath(chatJid: string, messageId: string): string {
  const hash = crypto.createHash("sha256").update(cacheKey(chatJid, messageId)).digest("hex");
  return path.join(CACHE_DIR, `${hash}.bin`);
}

function extractViewOnceMedia(message: WAMessage): MediaResult | null {
  if (!message.message) return null;
  const normalized = normalizeMessageContent(message.message) as Record<string, unknown> | undefined;
  return findViewOnceMedia(normalized) ?? findViewOnceMedia(message.message as Record<string, unknown>);
}

export function rememberVivoMessage(message: WAMessage): void {
  const chatJid = message.key.remoteJid;
  const messageId = message.key.id;
  if (!chatJid || !messageId || !message.message) return;

  const media = extractViewOnceMedia(message);
  if (!media || !hasDownloadableMediaPayload(media)) return;

  const key = cacheKey(chatJid, messageId);
  ramCache.delete(key);
  ramCache.set(key, { message, media, expiresAt: Date.now() + RAM_TTL_MS });
  while (ramCache.size > RAM_MAX_ENTRIES) {
    const oldest = ramCache.keys().next().value;
    if (oldest === undefined) break;
    ramCache.delete(oldest);
  }
}

export function getVivoMessage(chatJid: string, messageId: string): VivoEntry | null {
  const key = cacheKey(chatJid, messageId);
  const entry = ramCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    ramCache.delete(key);
    return null;
  }
  return entry;
}

/** Prefetch a ViewOnce while WhatsApp still provides its media key and URL. */
export function persistVivoMessage(sock: WASocket, message: WAMessage): void {
  const chatJid = message.key.remoteJid;
  const messageId = message.key.id;
  if (!chatJid || !messageId || !message.message) return;
  const media = extractViewOnceMedia(message);
  if (!media) return;
  if (!hasDownloadableMediaPayload(media)) {
    log.warn("stub vacío, se ignora");
    return;
  }
  const key = cacheKey(chatJid, messageId);
  if (pendingPrefetches.has(key)) return;
  pendingPrefetches.add(key);

  void (async () => {
    try {
      const buffer = await downloadMediaMessage(
        message,
        "buffer",
        {},
        { logger: log as any, reuploadRequest: sock.updateMediaMessage }
      ) as Buffer;
      if (!Buffer.isBuffer(buffer) || buffer.length === 0 || buffer.length < 1000 || buffer.length > MAX_MEDIA_BYTES) return;

      await fs.mkdir(CACHE_DIR, { recursive: true, mode: 0o700 });
      const target = diskPath(chatJid, messageId);
      const temporary = `${target}.${process.pid}.tmp`;
      try {
        await fs.writeFile(temporary, buffer, { mode: 0o600 });
        await fs.rename(temporary, target);
      } catch (writeErr) {
        await fs.unlink(temporary).catch(() => {});
        throw writeErr;
      }
      log.ok(`[vv-cache] Capturado ${messageId} (${buffer.length} bytes) -> ${path.basename(target)}`);
      await pruneDiskCache();
    } catch (error: any) {
      log.warn(`[vv-cache] Prefetch falló para ${messageId}: ${error?.message || error}`);
    } finally {
      pendingPrefetches.delete(key);
    }
  })();
}

export async function getPersistedVivoBuffer(chatJid: string, messageId: string): Promise<Buffer | null> {
  if (!chatJid || !messageId) return null;
  const target = diskPath(chatJid, messageId);
  try {
    const stat = await fs.stat(target);
    if (Date.now() - stat.mtimeMs > DISK_TTL_MS || stat.size === 0 || stat.size > MAX_MEDIA_BYTES) {
      await fs.unlink(target).catch(() => {});
      return null;
    }
    return await fs.readFile(target);
  } catch {
    return null;
  }
}

async function pruneDiskCache(): Promise<void> {
  const names = await fs.readdir(CACHE_DIR).catch(() => []);
  const entries: Array<{ file: string; mtime: number; size: number }> = [];
  let total = 0;
  for (const name of names) {
    if (!name.endsWith(".bin")) continue;
    const file = path.join(CACHE_DIR, name);
    try {
      const stat = await fs.stat(file);
      if (Date.now() - stat.mtimeMs > DISK_TTL_MS) {
        await fs.unlink(file).catch(() => {});
        continue;
      }
      entries.push({ file, mtime: stat.mtimeMs, size: stat.size });
      total += stat.size;
    } catch { /* removed concurrently */ }
  }

  const maxTotalBytes = 512 * 1024 * 1024;
  entries.sort((a, b) => a.mtime - b.mtime);
  for (const entry of entries) {
    if (total <= maxTotalBytes) break;
    await fs.unlink(entry.file).catch(() => {});
    total -= entry.size;
  }
}

const sweeper = setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of ramCache) {
    if (now > entry.expiresAt) ramCache.delete(key);
  }
}, 60_000);
sweeper.unref();
