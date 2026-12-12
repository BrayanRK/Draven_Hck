/** Shared, compact visual style for GhostSaver WhatsApp replies. */
export class Deco {
  static header(title: string): string {
    return `╭━━〔 👻 *${title.toUpperCase()}* 〕━━╮`;
  }

  static footer(text: string): string {
    return `╰━━━━━━ ✦ ${text.toUpperCase()} ✦━━━━━━╯`;
  }

  static blockquote(text: string): string {
    return text.split("\n").map((line) => line.trim() ? `> ${line.trimStart()}` : "").join("\n");
  }

  static quote(text: string): string { return this.blockquote(text); }

  static commandUsage(name: string, aliases: any = [], prefix = "."): string {
    const aliasArr: string[] = Array.isArray(aliases) ? aliases : (aliases ? [String(aliases)] : []);
    const aliasesText = aliasArr.length ? `  _${aliasArr.map((a) => `${prefix}${a}`).join(" · ")}_` : "";
    return `> ◈ *${prefix}${name}*${aliasesText}`;
  }

  static listItem(title: string, value: string): string { return `> ◇ *${title}:* ${value}`; }
  static successLine(text: string): string { return this.blockquote(`✦ ${text}`); }
  static warnLine(text: string): string { return this.blockquote(`⚠️ ${text}`); }
  static errorLine(text: string): string { return this.blockquote(`⛔ ${text}`); }
  static infoLine(text: string): string { return this.blockquote(`✧ ${text}`); }
}
