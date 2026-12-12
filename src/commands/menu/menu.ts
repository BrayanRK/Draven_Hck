import fs from "fs";
import path from "path";
import { pathToFileURL } from "url";
import type { WASocket, WAMessage } from "ultra-baileys";
import type { Command, BotContext } from "../../types/index.js";
import config from "../../config.js";

function getFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.resolve(dir, entry.name);
    return entry.isDirectory() ? getFiles(full) : entry.isFile() && /\.(ts|js)$/.test(entry.name) && !entry.name.endsWith(".d.ts") ? [full] : [];
  });
}

const command: Command = {
  name: "menu",
  aliases: ["help", "comandos", "cmd"],
  cooldown: 5000,
  async run(sock: WASocket, _msg: WAMessage, _args: string[], ctx: BotContext): Promise<void> {
    const { botJid } = ctx;
    const commandsDir = path.resolve(process.cwd(), config.commandsDir);
    try {
      const groups: Record<string, Array<{ name: string; aliases: string[] }>> = {};
      for (const file of getFiles(commandsDir)) {
        if (/[/\\]menu\.(ts|js)$/.test(file)) continue;
        try {
          const { default: cmd } = await import(`${pathToFileURL(file).href}?v=${Date.now()}`) as { default?: Command };
          if (!cmd?.name) continue;
          const key = path.basename(path.dirname(file)).toUpperCase();
          (groups[key] ??= []).push({ name: cmd.name, aliases: cmd.aliases ?? [] });
        } catch { /* omite comandos que no carguen */ }
      }
      const categories = Object.keys(groups).sort();
      const total = categories.reduce((sum, key) => sum + groups[key].length, 0);
      const prefix = ctx.settings.prefixEnabled ? config.prefix : "";
      const prefixLabel = ctx.settings.prefixEnabled ? `\`${config.prefix}\`` : "Libre";
      const icons: Record<string, string> = { MEDIA: "▣", UTILS: "⚙", UTILITY: "⚙", TOOLS: "⌘", OWNER: "◆" };
      let text = `╭━━━〔 👻 *𝗚𝗛𝗢𝗦𝗧𝗦𝗔𝗩𝗘𝗥* 〕━━━╮\n`;
      text += `│ 𝗣𝗥𝗜𝗩𝗔𝗧𝗘 𝗠𝗘𝗗𝗜𝗔 𝗩𝗔𝗨𝗟𝗧\n│ ✦ ${total} herramientas  ·  Prefijo ${prefixLabel}\n`;
      for (const key of categories) {
        text += `\n┏━━〔 ${icons[key] ?? "✦"} *${key}* 〕\n`;
        for (const cmd of groups[key]) {
          const dynamic = cmd.name === "vv" ? (ctx.settings.vvAliases ?? []) : [];
          const aliases = [...new Set([...cmd.aliases, ...dynamic])].slice(0, 3);
          const aliasText = aliases.length ? `  _${aliases.map((alias) => `${prefix}${alias}`).join(" · ")}_` : "";
          text += `┃ ◈ *${prefix}${cmd.name}*${aliasText}\n`;
        }
      }
      text += `\n╰━━━━━━━━━━ ✦ DISCRETO · SEGURO ✦━━━━━━━━━━╯`;
      const bannerPath = path.resolve(process.cwd(), "assets", "menu-banner.png");
      if (fs.existsSync(bannerPath)) {
        await sock.sendMessage(botJid, { image: fs.readFileSync(bannerPath), caption: text });
      } else {
        await sock.sendMessage(botJid, { text });
      }
    } catch {
      await sock.sendMessage(botJid, { text: `╭━━〔 👻 *GHOSTSAVER* 〕━━╮\n> ⛔ No se pudo generar el menú.\n╰━━━━━━━━━━━━━━━━━━━━╯` });
    }
  },
};

export default command;
