// ╔══════════════════════════════════════════════════════════════╗
// ║              GhostSaver — Comando: antidelete               ║
// ║              Toggle AntiDelete on/off con persistencia      ║
// ╚══════════════════════════════════════════════════════════════╝

import type { WASocket, WAMessage } from "ultra-baileys";
import type { Command, BotContext } from "../../types/index.js";

import { Deco } from "../../utils/deco.js";

const command: Command = {
  name: "antidelete",
  aliases: ["ad"],
  cooldown: 2000,

  async run(sock: WASocket, _msg: WAMessage, args: string[], ctx: BotContext): Promise<void> {
    const { botJid, settings, saveSettings } = ctx;
    const sub = args[0]?.toLowerCase();

    if (!sub || !["on", "off"].includes(sub)) {
      const estado = settings.antiDelete ? "Activo" : "Inactivo";
      await sock.sendMessage(botJid, {
        text: Deco.panel("ANTI-DELETE", [
          Deco.listItem("Estado", estado),
          Deco.infoLine("Uso:"),
          Deco.commandUsage("antidelete on"),
          Deco.commandUsage("antidelete off"),
        ]),
      });
      return;
    }

    settings.antiDelete = sub === "on";
    saveSettings();

    const msg = settings.antiDelete
      ? Deco.panel("ANTI-DELETE", [Deco.successLine("AntiDelete activado."), Deco.quote("Te avisaré aquí cuando eliminen un mensaje.")])
      : Deco.panel("ANTI-DELETE", Deco.warnLine("AntiDelete desactivado."));

    await sock.sendMessage(botJid, { text: msg });
  },
};

export default command;
