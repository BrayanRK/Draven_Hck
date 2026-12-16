// ╔══════════════════════════════════════════════════════════════╗
// ║              GhostSaver — Comando: vv                       ║
// ║              Guarda un ViewOnce citado manualmente          ║
// ╚══════════════════════════════════════════════════════════════╝

import type { WASocket, WAMessage } from "ultra-baileys";
import { normalizeMessageContent } from "ultra-baileys";
import type { Command, BotContext } from "../../types/index.js";
import {
  getQuotedInfo,
  findAnyMedia,
  processViewOnce,
  resolveSenderNumber,
} from "../../utils/media.js";
import log from "../../logger.js";
import { normalizeJid } from "../../core/guardian.js";
import { getPersistedVivoBuffer, getVivoMessage } from "../../utils/vivoCache.js";

const command: Command = {
  name: "vv",
  // Aliases limpios. Se pueden agregar/quitar con .alias
  aliases: ["viewonce", "vo", "ver"],
  cooldown: 0,

  async run(sock: WASocket, msg: WAMessage, _args: string[], ctx: BotContext): Promise<void> {
    const quotedInfo = getQuotedInfo(msg);
    if (!quotedInfo) {
      log.warn("[vv] No hay mensaje citado.");
      return;
    }

    const chatJid = msg.key.remoteJid ?? "";
    const cached = getVivoMessage(chatJid, quotedInfo.key.id ?? "");
    const persistedBuffer = await getPersistedVivoBuffer(chatJid, quotedInfo.key.id ?? "");
    const sourceMessage = cached?.message ?? ({ key: quotedInfo.key, message: quotedInfo.quotedMessage } as WAMessage);
    const normalized = normalizeMessageContent(sourceMessage.message) as Record<string, unknown>;
    const media      = cached?.media ?? findAnyMedia(normalized) ?? findAnyMedia(quotedInfo.quotedMessage);
    if (!media) {
      log.warn("[vv] El mensaje citado no contiene media.");
      return;
    }

    // El sender real es quien mandó el viewOnce original
    const ctxInfo = (msg?.message?.extendedTextMessage as {
      contextInfo?: { participant?: string };
    })?.contextInfo;

    const quotedCandidate =
      cached?.message.key.participant ??
      ctxInfo?.participant ??
      (chatJid.endsWith("@g.us") ? "" : chatJid);
    const normQuotedSender = quotedCandidate ? normalizeJid(quotedCandidate) : "";
    const normUserId = sock.user?.id ? normalizeJid(sock.user.id) : "";
    const normUserLid = sock.user?.lid ? normalizeJid(sock.user.lid) : "";
    const isQuotedFromMe = Boolean(
      cached?.message.key.fromMe ||
      (normQuotedSender && (normQuotedSender === normUserId || normQuotedSender === normUserLid))
    );
    if (!cached && isQuotedFromMe) {
      quotedInfo.key.fromMe = true;
    }

    const senderJids = [
      sourceMessage.key.participant,
      ctxInfo?.participant,
      isQuotedFromMe ? sock.user?.id : undefined,
      sourceMessage.key.remoteJid,
    ];
    const senderNumber = await resolveSenderNumber(sock, senderJids, chatJid);

    const ok = await processViewOnce(
      sock,
      sourceMessage,
      media,
      senderNumber || "desconocido",
      ctx.botJid,
      ctx.settings.saveMode,
      ctx.settings.downloadDir,
      persistedBuffer ?? undefined
    );

    if (!ok) {
      log.warn("[vv] No se pudo procesar el media.");
    }
    // Sin respuesta al chat. Silencioso total.
  },
};

export default command;
