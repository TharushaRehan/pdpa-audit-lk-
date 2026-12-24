import { PDFDocument, PDFHexString, PDFName, PDFNumber, rgb, StandardFonts } from '../vendor/pdf-lib.min.mjs';

const PAGE = { width: 595.28, height: 841.89 };
const MARGIN = { top: 76, bottom: 64, side: 56 };
const HEADER_Y = PAGE.height - 42;
const FOOTER_Y = 34;
const LINE_HEIGHT = 1.38;
const CELL_PADDING = 5;
const HEADINGS = {
  1: { size: 18, before: 26, after: 12 },
  2: { size: 13, before: 14, after: 5 },
  3: { size: 10.5, before: 8, after: 4 },
};
const CONTENTS_STYLES = {
  1: { size: 10.5, bold: true, indent: 0, before: 8 },
  2: { size: 9.5, bold: false, indent: 16, before: 0 },
};

export const CONTENT_WIDTH = PAGE.width - MARGIN.side * 2;

export const COLOURS = {
  text: rgb(0.11, 0.13, 0.16),
  muted: rgb(0.36, 0.4, 0.45),
  rule: rgb(0.82, 0.84, 0.87),
  accent: rgb(0.1, 0.2, 0.36),
  white: rgb(1, 1, 1),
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
  static async create({ title, date, header, footer }) {
    const writer = new PdfWriter();
    writer.document = await PDFDocument.create();
    writer.fonts = {
      regular: await writer.document.embedFont(StandardFonts.Helvetica),
      bold: await writer.document.embedFont(StandardFonts.HelveticaBold),
    };
    writer.supported = new Set(writer.fonts.regular.getCharacterSet());
    writer.header = header;
    writer.footer = footer;
    writer.bookmarks = [];
    writer.contents = [];
    writer.numbers = [0, 0];
    writer.coverPages = 0;
    writer.insertAt = null;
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
    const size = [PAGE.width, PAGE.height];
    this.page = this.insertAt === null ? this.document.addPage(size) : this.document.insertPage(this.insertAt++, size);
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

  nextNumber(level) {
    if (level === 1) this.numbers = [this.numbers[0] + 1, 0];
    else this.numbers[1] += 1;
    return level === 1 ? `${this.numbers[0]}` : this.numbers.join('.');
  }

  // Levels 1 and 2 are numbered and listed in the contents.
  heading(value, { level = 1, numbered = level < 3, keepWith = level === 1 ? 170 : 90 } = {}) {
    const { size, before, after } = HEADINGS[level];
    const title = numbered ? `${this.nextNumber(level)}  ${value}` : value;
    this.space(before);
    this.ensureSpace(size + keepWith);
    const target = { title: this.clean(title), level, page: this.page, y: this.y + 6 };
    if (level === 1) this.bookmarks.push(target);
    if (level < 3) this.contents.push(target);
    this.text(title, { size, bold: true, colour: level === 3 ? COLOURS.text : COLOURS.accent, after: level === 1 ? 4 : after });
    if (level === 1) {
      this.page.drawRectangle({ x: MARGIN.side, y: this.y, width: CONTENT_WIDTH, height: 1, color: COLOURS.accent });
      this.space(after);
    }
  }

  // The first page: title, product and a table of document details.
  cover({ title, subtitle, details }) {
    this.page.drawRectangle({ x: 0, y: PAGE.height - 14, width: PAGE.width, height: 14, color: COLOURS.accent });
    this.y -= 90;
    this.text(title, { size: 28, bold: true, colour: COLOURS.accent, after: 6 });
    this.text(subtitle, { size: 16, colour: COLOURS.muted, after: 26 });
    this.table([['Document details', 1.2], ['', 3]], details.map(([label, value]) => [{ text: label, bold: true }, value]), { size: 9.5 });
  }

  // Call once the cover is complete. The contents page is placed after it.
  endCover() {
    this.coverPages = this.document.getPageCount();
    this.addPage();
  }

  // A coloured label with plain text after it, on one line.
  badge(label, colour, detail) {
    const size = 9;
    const height = 16;
    const width = this.fonts.bold.widthOfTextAtSize(label, size) + 14;
    this.ensureSpace(height + 8);
    this.page.drawRectangle({ x: MARGIN.side, y: this.y - height, width, height, color: colour });
    const top = this.y;
    this.y = top - 4;
    this.drawLine(label, MARGIN.side + 7, { font: this.fonts.bold, size, colour: COLOURS.white });
    this.y = top - 4;
    const [text] = this.wrap(detail, this.fonts.regular, size, CONTENT_WIDTH - width - 10);
    this.drawLine(text, MARGIN.side + width + 10, { font: this.fonts.regular, size, colour: COLOURS.muted });
    this.y = top - height;
    this.space(8);
  }

  list(values, getMarker, { size = 9.5, colour = COLOURS.text, indent = 16 } = {}) {
    values.forEach((value, index) => {
      this.ensureSpace(size * LINE_HEIGHT);
      this.drawLine(getMarker(index), MARGIN.side + 4, { font: this.fonts.regular, size, colour });
      this.text(value, { size, colour, indent, after: 2 });
    });
    this.space(5);
  }

  bullets(values, options) {
    this.list(values, () => '\u2022', options);
  }

  steps(values) {
    this.list(values, (index) => `${index + 1}.`, { indent: 22 });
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
      const { text, bold = header, colour = header ? COLOURS.white : COLOURS.text } = typeof cell === 'object' && cell !== null ? cell : { text: cell };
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
      draw(header, COLOURS.accent);
    };

    const prepared = rows.map((cells) => prepare(cells));
    if (prepared.length > 0) this.ensureSpace(heightOf(header) + Math.min(heightOf(prepared[0]), fullPage / 2));
    draw(header, COLOURS.accent);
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

  writeContents() {
    const listed = this.contents;
    this.insertAt = this.coverPages;
    this.addPage();
    this.text('Contents', { size: HEADINGS[1].size, bold: true, colour: COLOURS.accent, after: 8 });
    const lines = listed.map((target) => {
      const { size, before, bold, indent } = CONTENTS_STYLES[target.level];
      this.space(before);
      this.ensureSpace(size * LINE_HEIGHT);
      const line = { target, page: this.page, y: this.y - size, size, x: MARGIN.side + indent, font: bold ? this.fonts.bold : this.fonts.regular };
      this.y -= size * LINE_HEIGHT;
      return line;
    });
    // Page numbers are known only once every contents page exists.
    const numbers = new Map(this.document.getPages().map((page, index) => [page.ref, index + 1]));
    const right = MARGIN.side + CONTENT_WIDTH;
    for (const { target, page, y, size, x, font } of lines) {
      const number = String(numbers.get(target.page.ref));
      const numberX = right - font.widthOfTextAtSize(number, size);
      const [title] = this.wrap(target.title, font, size, numberX - x - 20);
      page.drawText(title, { x, y, size, font, color: COLOURS.text });
      page.drawText(number, { x: numberX, y, size, font, color: COLOURS.text });
      const start = x + font.widthOfTextAtSize(title, size) + 6;
      page.drawLine({ start: { x: start, y: y + 1 }, end: { x: numberX - 6, y: y + 1 }, thickness: 0.5, color: COLOURS.rule });
      const { context } = this.document;
      page.node.addAnnot(context.register(context.obj({
        Type: 'Annot',
        Subtype: 'Link',
        Rect: [x, y - 3, right, y + size],
        Border: [0, 0, 0],
        Dest: [target.page.ref, PDFName.of('XYZ'), null, PDFNumber.of(target.y), null],
      })));
    }
    this.insertAt = null;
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
    this.writeContents();
    const pages = this.document.getPages();
    const size = 8;
    const font = this.fonts.regular;
    const [header] = this.wrap(this.header, font, size, CONTENT_WIDTH);
    const [footer] = this.wrap(this.footer, font, size, CONTENT_WIDTH - 80);
    const right = PAGE.width - MARGIN.side;
    pages.forEach((page, index) => {
      const number = `Page ${index + 1} of ${pages.length}`;
      const style = { size, font, color: COLOURS.muted };
      const rule = (y) => page.drawLine({ start: { x: MARGIN.side, y }, end: { x: right, y }, thickness: 0.5, color: COLOURS.rule });
      if (index >= this.coverPages) {
        page.drawText(header, { x: MARGIN.side, y: HEADER_Y, ...style });
        rule(HEADER_Y - 7);
      }
      rule(FOOTER_Y + 14);
      page.drawText(footer, { x: MARGIN.side, y: FOOTER_Y, ...style });
      page.drawText(number, { x: right - font.widthOfTextAtSize(number, size), y: FOOTER_Y, ...style });
    });
    this.addBookmarks();
    return this.document.save();
  }
}
