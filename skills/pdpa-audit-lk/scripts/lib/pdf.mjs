import { PDFDocument, PDFHexString, PDFName, PDFNumber, rgb, StandardFonts } from '../vendor/pdf-lib.min.mjs';

const PAGE = { width: 595.28, height: 841.89 };
const MARGIN = { top: 56, bottom: 60, side: 50 };
const LINE_HEIGHT = 1.38;
const CELL_PADDING = 5;

export const CONTENT_WIDTH = PAGE.width - MARGIN.side * 2;

export const COLOURS = {
  text: rgb(0.11, 0.13, 0.16),
  muted: rgb(0.36, 0.4, 0.45),
  rule: rgb(0.82, 0.84, 0.87),
  header: rgb(0.94, 0.95, 0.96),
  notice: rgb(1, 0.96, 0.88),
  noticeEdge: rgb(0.72, 0.42, 0),
};

const REPLACEMENTS = new Map([['\t', '    '], ['\u00a0', ' '], ['\u2011', '-'], ['\u2192', '->'], ['\u2212', '-']]);

function findFittingLength(word, width, measure) {
  let fits = 1;
  let tooLong = Math.min(word.length, 256);
  while (tooLong - fits > 1) {
    const middle = Math.floor((fits + tooLong) / 2);
    if (measure(word.slice(0, middle)) <= width) fits = middle;
    else tooLong = middle;
  }
  return fits;
}

export class PdfWriter {
  static async create({ title, date, footer }) {
    const writer = new PdfWriter();
    writer.document = await PDFDocument.create();
    writer.fonts = {
      regular: await writer.document.embedFont(StandardFonts.Helvetica),
      bold: await writer.document.embedFont(StandardFonts.HelveticaBold),
    };
    writer.supported = new Set(writer.fonts.regular.getCharacterSet());
    writer.footer = footer;
    writer.bookmarks = [];
    writer.replacedCharacters = false;
    writer.document.setTitle(title, { showInWindowTitleBar: true });
    writer.document.setLanguage('en');
    writer.document.setProducer('pdpa-audit-lk');
    writer.document.setCreator('pdpa-audit-lk');
    writer.document.setCreationDate(date);
    writer.document.setModificationDate(date);
    writer.addPage();
    return writer;
  }

  addPage() {
    this.page = this.document.addPage([PAGE.width, PAGE.height]);
    this.y = PAGE.height - MARGIN.top;
  }

  get isPageStart() {
    return this.y === PAGE.height - MARGIN.top;
  }

  ensureSpace(height) {
    if (this.y - height < MARGIN.bottom && !this.isPageStart) this.addPage();
  }

  space(height) {
    if (!this.isPageStart) this.y -= height;
  }

  // The built-in PDF fonts cover Latin text only.
  clean(value) {
    return [...String(value).normalize('NFC')].map((character) => {
      if (character === '\n') return character;
      const replacement = REPLACEMENTS.get(character);
      if (replacement) return replacement;
      if (this.supported.has(character.codePointAt(0))) return character;
      if (/\p{C}/u.test(character)) return '';
      this.replacedCharacters = true;
      return '?';
    }).join('');
  }

  wrap(value, font, size, width) {
    const measure = (text) => font.widthOfTextAtSize(text, size);
    return this.clean(value).split('\n').flatMap((paragraph) => {
      const lines = [];
      let line = '';
      for (let word of paragraph.split(/ +/)) {
        const joined = line ? `${line} ${word}` : word;
        if (measure(joined) <= width) {
          line = joined;
          continue;
        }
        if (line) lines.push(line);
        while (measure(word) > width) {
          const length = findFittingLength(word, width, measure);
          lines.push(word.slice(0, length));
          word = word.slice(length);
        }
        line = word;
      }
      return [...lines, line];
    });
  }

  drawLine(text, x, { font, size, colour }) {
    this.page.drawText(text, { x, y: this.y - size, size, font, color: colour });
  }

  text(value, { size = 10, bold = false, colour = COLOURS.text, indent = 0, after = 6 } = {}) {
    const font = bold ? this.fonts.bold : this.fonts.regular;
    for (const line of this.wrap(value, font, size, CONTENT_WIDTH - indent)) {
      this.ensureSpace(size * LINE_HEIGHT);
      this.drawLine(line, MARGIN.side + indent, { font, size, colour });
      this.y -= size * LINE_HEIGHT;
    }
    this.space(after);
  }

  heading(value, { level = 1, bookmark = level === 1, keepWith = 90 } = {}) {
    const size = level === 1 ? 16 : level === 2 ? 12 : 10.5;
    this.space(level === 1 ? 20 : 10);
    this.ensureSpace(size + keepWith);
    if (bookmark) this.bookmarks.push({ title: this.clean(value), page: this.page, y: this.y + 6 });
    this.text(value, { size, bold: true, after: level === 1 ? 8 : 4 });
  }

  bullets(values, options = {}) {
    const { size = 9.5, colour = COLOURS.text } = options;
    for (const value of values) {
      this.ensureSpace(size * LINE_HEIGHT);
      this.drawLine('\u2022', MARGIN.side + 4, { font: this.fonts.regular, size, colour });
      this.text(value, { size, colour, indent: 16, after: 2 });
    }
    this.space(5);
  }

  notice(title, body) {
    const size = 10;
    const width = CONTENT_WIDTH - 24;
    const lines = [
      ...this.wrap(title, this.fonts.bold, size, width).map((text) => [text, this.fonts.bold]),
      ...this.wrap(body, this.fonts.regular, size, width).map((text) => [text, this.fonts.regular]),
    ];
    const lineHeight = size * LINE_HEIGHT;
    while (lines.length > 0) {
      this.ensureSpace(Math.min(lines.length, 3) * lineHeight + 16);
      const chunk = lines.splice(0, Math.floor((this.y - MARGIN.bottom - 16) / lineHeight));
      const height = chunk.length * lineHeight + 16;
      this.page.drawRectangle({ x: MARGIN.side, y: this.y - height, width: CONTENT_WIDTH, height, color: COLOURS.notice });
      this.page.drawRectangle({ x: MARGIN.side, y: this.y - height, width: 3, height, color: COLOURS.noticeEdge });
      this.y -= 8;
      for (const [text, font] of chunk) {
        this.drawLine(text, MARGIN.side + 14, { font, size, colour: COLOURS.text });
        this.y -= lineHeight;
      }
      this.y -= 8;
      if (lines.length > 0) this.addPage();
    }
    this.space(10);
  }

  // Columns are [heading, share of width]. A cell is text or { text, bold, colour }.
  table(columns, rows, { size = 8.5 } = {}) {
    const total = columns.reduce((sum, [, share]) => sum + share, 0);
    const widths = columns.map(([, share]) => (share / total) * CONTENT_WIDTH);
    const lineHeight = size * LINE_HEIGHT;
    const prepare = (cells, header = false) => cells.map((cell, index) => {
      const { text, bold = header, colour = COLOURS.text } = typeof cell === 'object' && cell !== null ? cell : { text: cell };
      const font = bold ? this.fonts.bold : this.fonts.regular;
      return { font, colour, lines: this.wrap(text ?? '', font, size, widths[index] - CELL_PADDING * 2) };
    });
    const countLines = (cells) => Math.max(...cells.map((cell) => cell.lines.length));
    const heightOf = (cells) => countLines(cells) * lineHeight + CELL_PADDING * 2;

    const draw = (cells, background) => {
      const height = heightOf(cells);
      if (background) this.page.drawRectangle({ x: MARGIN.side, y: this.y - height, width: CONTENT_WIDTH, height, color: background });
      const top = this.y;
      let x = MARGIN.side;
      cells.forEach((cell, index) => {
        this.y = top - CELL_PADDING;
        for (const line of cell.lines) {
          this.drawLine(line, x + CELL_PADDING, { font: cell.font, size, colour: cell.colour });
          this.y -= lineHeight;
        }
        x += widths[index];
      });
      this.y = top - height;
      this.page.drawLine({ start: { x: MARGIN.side, y: this.y }, end: { x: MARGIN.side + CONTENT_WIDTH, y: this.y }, thickness: 0.5, color: COLOURS.rule });
    };

    const header = prepare(columns.map(([heading]) => heading), true);
    const fullPage = PAGE.height - MARGIN.top - MARGIN.bottom - heightOf(header);
    const available = () => this.y - MARGIN.bottom;
    const startPage = () => {
      this.addPage();
      draw(header, COLOURS.header);
    };

    const prepared = rows.map((cells) => prepare(cells));
    if (prepared.length > 0) this.ensureSpace(heightOf(header) + Math.min(heightOf(prepared[0]), fullPage / 2));
    draw(header, COLOURS.header);
    for (let row of prepared) {
      if (heightOf(row) > available() && heightOf(row) <= fullPage) startPage();
      while (heightOf(row) > available()) {
        const count = Math.floor((available() - CELL_PADDING * 2) / lineHeight);
        if (count >= 1) {
          draw(row.map((cell) => ({ ...cell, lines: cell.lines.slice(0, count) })));
          row = row.map((cell) => ({ ...cell, lines: cell.lines.slice(count) }));
        }
        startPage();
      }
      draw(row);
    }
    this.space(12);
  }

  addBookmarks() {
    const { context, catalog } = this.document;
    if (this.bookmarks.length === 0) return;
    const root = context.nextRef();
    const references = this.bookmarks.map(() => context.nextRef());
    this.bookmarks.forEach(({ title, page, y }, index) => {
      const entry = context.obj({
        Parent: root,
        Dest: [page.ref, PDFName.of('XYZ'), null, PDFNumber.of(y), null],
        ...(index > 0 && { Prev: references[index - 1] }),
        ...(index < references.length - 1 && { Next: references[index + 1] }),
      });
      entry.set(PDFName.of('Title'), PDFHexString.fromText(title));
      context.assign(references[index], entry);
    });
    context.assign(root, context.obj({ Type: 'Outlines', First: references[0], Last: references.at(-1), Count: references.length }));
    catalog.set(PDFName.of('Outlines'), root);
    catalog.set(PDFName.of('PageMode'), PDFName.of('UseOutlines'));
  }

  async finish() {
    const pages = this.document.getPages();
    const size = 8;
    const font = this.fonts.regular;
    const footer = this.wrap(this.footer, font, size, CONTENT_WIDTH - 80)[0];
    pages.forEach((page, index) => {
      const number = `Page ${index + 1} of ${pages.length}`;
      page.drawText(footer, { x: MARGIN.side, y: 32, size, font, color: COLOURS.muted });
      page.drawText(number, { x: PAGE.width - MARGIN.side - font.widthOfTextAtSize(number, size), y: 32, size, font, color: COLOURS.muted });
    });
    this.addBookmarks();
    return this.document.save();
  }
}
