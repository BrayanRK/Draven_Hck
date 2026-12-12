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
  async run(sock: WASocket, msg: WAMessage, _args: string[], ctx: BotContext): Promise<void> {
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
      const titles: Record<string, string> = {
        MEDIA: "𝐌𝐄𝐃𝐈𝐀 𝐌𝐄𝐍𝐔",
        OWNER: "𝐎𝐖𝐍𝐄𝐑 𝐌𝐄𝐍𝐔",
        UTILS: "𝐓𝐎𝐎𝐋𝐒 𝐌𝐄𝐍𝐔",
        UTILITY: "𝐓𝐎𝐎𝐋𝐒 𝐌𝐄𝐍𝐔",
        TOOLS: "𝐓𝐎𝐎𝐋𝐒 𝐌𝐄𝐍𝐔",
      };
      const greeting = `Hõlá ${msg.pushName?.trim() || "No Name"}, bienvenido a GhostSaver.\nTu bóveda privada para recuperar y guardar tus medios está lista.`;
      const info = [
        "▢ ./Información",
        "└──",
        " ├─ ▢ *Author*: *BrayanRK*",
        ` ├─ ▢ *Prefix*: *${prefixLabel}*`,
        ` ├─ ▢ *Action*: ${total} comandos disponibles`,
        " ├─ ▢ *Type*: ( *TypeScript* )",
        " ├─ ▢ *Library*: *ultra-baileys*",
        " │",
        " ├─./ThàñkTó.js_",
        " │  ├─ Interfaz inspirada en Paxley",
        " │  └─ › GhostSaver · bóveda privada",
        " └─ *Uso privado 👻*",
      ].join("\n");

      const sections: string[] = [];
      for (const key of categories) {
        const title = titles[key] ?? `𝐆𝐇𝐎𝐒𝐓𝐒𝐀𝐕𝐄𝐑 · ${key}`;
        let section = `┏━『 *${title}* 』━┓`;
        for (const cmd of groups[key]) {
          const dynamic = cmd.name === "vv" ? (ctx.settings.vvAliases ?? []) : [];
          const aliases = [...new Set([...cmd.aliases, ...dynamic])].slice(0, 3);
          section += `\n┃么 *${prefix}${cmd.name}*`;
          if (aliases.length) section += `\n┃   _${aliases.map((alias) => `${prefix}${alias}`).join(" · ")}_`;
        }
        section += "\n┗━━━━━━━━━━━━━━┛";
        sections.push(section);
      }

      const menuText = sections.join("\n\n");
      const bannerPath = path.resolve(process.cwd(), "assets", "menu-banner.png");
      if (fs.existsSync(bannerPath)) {
        await sock.sendMessage(botJid, { image: fs.readFileSync(bannerPath), caption: greeting });
      } else {
        await sock.sendMessage(botJid, { text: greeting });
      }
      await sock.sendMessage(botJid, { text: `\n${info}` });
      await sock.sendMessage(botJid, { text: menuText });
    } catch {
      await sock.sendMessage(botJid, { text: `╭━━〔 👻 *GHOSTSAVER* 〕━━╮\n> ⛔ No se pudo generar el menú.\n╰━━━━━━━━━━━━━━━━━━━━╯` });
    }
  },
};

export default command;
