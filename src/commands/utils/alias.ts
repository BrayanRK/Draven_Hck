import type { WASocket, WAMessage } from "ultra-baileys";
import type { Command, BotContext } from "../../types/index.js";
import { Deco } from "../../utils/deco.js";

const command: Command = {
  name: "alias",
  aliases: ["aliases"],
  cooldown: 2000,
  async run(sock: WASocket, _msg: WAMessage, args: string[], ctx: BotContext): Promise<void> {
    const { botJid, settings, saveSettings } = ctx;
    const sub = args[0]?.toLowerCase();
    const value = args[1]?.toLowerCase();
    if (!sub || sub === "list") {
      const aliases = settings.vvAliases.length ? settings.vvAliases.map((a) => `┃么 *.${a}*`) : ["┃ _ninguno_ "];
      await sock.sendMessage(botJid, { text: Deco.panel("ALIASES (VV)", [...aliases, Deco.infoLine("Uso:"), Deco.commandUsage("alias add <nombre>"), Deco.commandUsage("alias remove <nombre>")]) });
      return;
    }
    if (sub === "add") {
      if (!value) return void await sock.sendMessage(botJid, { text: Deco.panel("ALIAS", Deco.errorLine("Especifica el alias: `.alias add <nombre>`")) });
      if (value === "vv") return void await sock.sendMessage(botJid, { text: Deco.panel("ALIAS", Deco.errorLine("No puedes usar `vv` (es el principal).")) });
      if (settings.vvAliases.includes(value)) return void await sock.sendMessage(botJid, { text: Deco.panel("ALIAS", Deco.warnLine(`El alias .${value} ya existe.`)) });
      settings.vvAliases.push(value);
      saveSettings();
      await sock.sendMessage(botJid, { text: Deco.panel("ALIAS", Deco.successLine(`Alias .${value} agregado.`)) });
      return;
    }
    if (sub === "remove" || sub === "del") {
      if (!value) return void await sock.sendMessage(botJid, { text: Deco.panel("ALIAS", Deco.errorLine("Especifica el alias: `.alias remove <nombre>`")) });
      const idx = settings.vvAliases.indexOf(value);
      if (idx < 0) return void await sock.sendMessage(botJid, { text: Deco.panel("ALIAS", Deco.warnLine(`El alias .${value} no existe.`)) });
      settings.vvAliases.splice(idx, 1);
      saveSettings();
      await sock.sendMessage(botJid, { text: Deco.panel("ALIAS", Deco.successLine(`Alias .${value} eliminado.`)) });
      return;
    }
    await sock.sendMessage(botJid, { text: Deco.panel("ALIAS", Deco.errorLine("Subcomando inválido. Usa: `list`, `add`, `remove`")) });
  },
};

export default command;
