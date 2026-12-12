/** Paxley-inspired WhatsApp text framing used throughout GhostSaver. */
export class Deco {
  private static serifBold(value: string): string {
    return value.replace(/[A-Z]/g, (char) => String.fromCodePoint(0x1d400 + char.charCodeAt(0) - 65));
  }

  static header(title: string): string {
    return `┏━『 *${this.serifBold(title.toUpperCase())}* 』━┓`;
  }

  static footer(_text?: string): string { return "┗━━━━━━━━━━━━━━┛"; }

  static panel(title: string, body: string | string[]): string {
    const rows = (Array.isArray(body) ? body : body.split("\n"))
      .map((line) => line.startsWith("┃") ? line : line ? `┃ ${line}` : "┃");
    return [this.header(title), ...rows, this.footer()].join("\n");
  }

  static blockquote(text: string): string {
    return text.split("\n").map((line) => line.trim() ? `┃ ${line.trimStart()}` : "┃").join("\n");
  }

  static quote(text: string): string { return this.blockquote(text); }

  static commandUsage(name: string, aliases: any = [], prefix = "."): string {
    const aliasArr: string[] = Array.isArray(aliases) ? aliases : (aliases ? [String(aliases)] : []);
    const aliasesText = aliasArr.length ? `\n┃   _${aliasArr.map((a) => `${prefix}${a}`).join(" · ")}_` : "";
    return `┃么 *${prefix}${name}*${aliasesText}`;
  }

  static listItem(title: string, value: string): string { return `┃ ▢ *${title}:* ${value}`; }
  static successLine(text: string): string { return `┃ ✅ ${text}`; }
  static warnLine(text: string): string { return `┃ ⚠️ ${text}`; }
  static errorLine(text: string): string { return `┃ ❌ ${text}`; }
  static infoLine(text: string): string { return `┃ ✧ ${text}`; }
}
