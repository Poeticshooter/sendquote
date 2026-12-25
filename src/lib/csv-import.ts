/**
 * CSV import of quote line items (Excel → Save As CSV → import).
 *
 * Deliberately CSV-only for the MVP: studios already keep BOQs in
 * Excel, and "Save As CSV" needs no new dependency or upload service.
 * Native .xlsx parsing is documented as a follow-up in the build notes.
 *
 * Accepted shapes:
 *   - Header row (any order, case-insensitive) naming some of:
 *     description/item/particulars, room/area, quantity/qty, unit,
 *     rate/price, amount/total (amount alone → quantity 1).
 *   - No header: description, quantity, rate per row.
 * Numbers may contain ₹, commas and spaces ("₹1,500", "1,200.50").
 * Quoted fields, embedded commas/newlines and CRLF are handled.
 * Bad rows are reported, never silently dropped or guessed.
 */

export interface ImportedLineItem {
  description: string;
  quantity: number;
  rate: number;
}

export interface CsvImportResult {
  items: ImportedLineItem[];
  /** Human-readable per-row problems (1-based row numbers incl. header). */
  errors: string[];
}

const MAX_ROWS = 500;

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const src = text.replace(/^\uFEFF/, "");

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

function parseNumber(raw: string | undefined): number | null {
  if (raw === undefined) return null;
  const cleaned = raw.replace(/[₹,\s]/g, "").replace(/\/-$/, "");
  if (cleaned === "") return null;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

const HEADER_ALIASES: Record<string, string[]> = {
  description: ["description", "item", "items", "particulars", "particular", "work", "scope", "name"],
  room: ["room", "area", "section", "category"],
  quantity: ["quantity", "qty", "nos", "count"],
  unit: ["unit", "uom"],
  rate: ["rate", "price", "unit rate", "unit price", "rate (inr)", "rate (₹)"],
  amount: ["amount", "total", "value", "line total"],
};

function headerIndex(header: string[], field: string): number {
  const aliases = HEADER_ALIASES[field];
  return header.findIndex((h) => aliases.includes(h.trim().toLowerCase()));
}

export function parseLineItemsCsv(text: string): CsvImportResult {
  const rows = parseCsvRows(text);
  const items: ImportedLineItem[] = [];
  const errors: string[] = [];
  if (rows.length === 0) return { items, errors: ["The file is empty."] };
  if (rows.length > MAX_ROWS + 1) {
    return { items, errors: [`Too many rows (${rows.length}). Import at most ${MAX_ROWS} line items at a time.`] };
  }

  const first = rows[0].map((c) => c.trim().toLowerCase());
  const hasHeader = headerIndex(first, "description") >= 0 || headerIndex(first, "rate") >= 0;
  const idx = hasHeader
    ? {
        description: headerIndex(first, "description"),
        room: headerIndex(first, "room"),
        quantity: headerIndex(first, "quantity"),
        unit: headerIndex(first, "unit"),
        rate: headerIndex(first, "rate"),
        amount: headerIndex(first, "amount"),
      }
    : { description: 0, room: -1, quantity: 1, unit: -1, rate: 2, amount: -1 };

  if (hasHeader && idx.description < 0) {
    return { items, errors: ["No description/item column found in the header row."] };
  }

  const dataRows = hasHeader ? rows.slice(1) : rows;
  dataRows.forEach((cells, i) => {
    const rowNo = i + (hasHeader ? 2 : 1);
    const get = (col: number) => (col >= 0 ? (cells[col] ?? "").trim() : "");
    let description = get(idx.description);
    const room = get(idx.room);
    const unit = get(idx.unit);
    if (room && description && !description.toLowerCase().startsWith(room.toLowerCase())) {
      description = `${room} — ${description}`;
    }
    if (unit && description) description = `${description} (${unit})`;
    if (!description) {
      errors.push(`Row ${rowNo}: missing description — skipped.`);
      return;
    }

    let quantity = parseNumber(get(idx.quantity));
    let rate = parseNumber(get(idx.rate));
    const amount = parseNumber(get(idx.amount));

    if (rate === null && amount !== null && quantity !== null && quantity > 0) {
      rate = Math.round((amount / quantity) * 100) / 100;
    }
    if (quantity === null && amount !== null && rate === null) {
      quantity = 1;
      rate = amount;
    }
    if (quantity === null || quantity <= 0) {
      errors.push(`Row ${rowNo} ("${description}"): quantity is missing or not a positive number — skipped.`);
      return;
    }
    if (rate === null || rate < 0) {
      errors.push(`Row ${rowNo} ("${description}"): rate is missing or not a number — skipped.`);
      return;
    }
    items.push({ description, quantity, rate });
  });

  if (items.length === 0 && errors.length === 0) {
    errors.push("No line items could be read. Expected columns: description, quantity, rate.");
  }
  return { items, errors };
}

/** Template CSV studios can download, fill in Excel, and re-import. */
export const CSV_IMPORT_TEMPLATE = [
  "room,description,quantity,unit,rate",
  "Living Room,TV unit with laminate finish,60,sq.ft,1800",
  "Kitchen,Modular kitchen base + wall units,14,rft,3500",
  "Master Bedroom,Wardrobe with loft,72,sq.ft,1900",
  "False Ceiling,Gypsum false ceiling with cove,450,sq.ft,120",
  "Painting,Premium emulsion painting,900,sq.ft,50",
].join("\n");
