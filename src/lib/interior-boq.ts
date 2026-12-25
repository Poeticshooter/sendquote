/**
 * Interior BOQ starter pack for owner-operated design-and-build studios.
 *
 * Room-wise line items with Pune ₹/sq.ft rate RANGES. The midpoint is
 * used as the editable starting rate — these are starting points for
 * the studio's own rate card, never a promise to the client. Every
 * rate, quantity and line is meant to be edited before sending.
 *
 * Line descriptions are prefixed with the room ("Kitchen — …") so the
 * existing flat line-item model renders room-wise everywhere (editor,
 * deal room, PDF) without a schema change. Items whose description
 * starts with "Optional:" can be toggled by the client in the deal
 * room to preview their total (see public-quote-view).
 */

export interface BoqLineItem {
  room: string;
  description: string;
  quantity: number;
  /** Unit the quantity is measured in, e.g. "sq.ft", "rft", "nos", "lot". */
  unit: string;
  /** Editable starting rate in INR (midpoint of the Pune range). */
  rate: number;
  /** Indicative Pune rate range in INR for the same unit. */
  rateRangeInr: [number, number];
  optional?: boolean;
}

export interface InteriorTemplate {
  id: string;
  name: string;
  description: string;
  items: BoqLineItem[];
  notes: string;
  terms: string;
}

function line(
  room: string,
  description: string,
  quantity: number,
  unit: string,
  rateRangeInr: [number, number],
  optional = false
): BoqLineItem {
  return {
    room,
    description: `${optional ? "Optional: " : ""}${room} — ${description}`,
    quantity,
    unit,
    rate: Math.round((rateRangeInr[0] + rateRangeInr[1]) / 2),
    rateRangeInr,
    ...(optional ? { optional: true } : {}),
  };
}

/**
 * 2BHK essentials BOQ. Quantities assume a typical ~800–950 sq.ft
 * carpet 2BHK in Pune East; adjust per site measurement.
 */
export const INTERIOR_2BHK_TEMPLATE: InteriorTemplate = {
  id: "interior-2bhk-essentials",
  name: "2BHK Interior BOQ — Essentials (Pune)",
  description:
    "Room-wise BOQ for a 2BHK design-and-build job: living, kitchen, bedrooms, bathrooms, false ceiling, electrical and painting. Rates are indicative Pune ranges — replace with your studio rate card.",
  items: [
    // Living room
    line("Living Room", "TV unit with laminate finish (per sq.ft of frontage)", 60, "sq.ft", [1400, 2200]),
    line("Living Room", "Shoe unit / foyer storage", 20, "sq.ft", [1200, 1800]),
    line("Living Room", "Crockery / display unit", 30, "sq.ft", [1500, 2300], true),
    // Kitchen
    line("Kitchen", "Modular kitchen base + wall units, BWP ply + laminate (per rft)", 14, "rft", [2800, 4200]),
    line("Kitchen", "Quartz / granite countertop", 24, "sq.ft", [450, 850]),
    line("Kitchen", "Tall unit / pantry pull-out", 1, "nos", [22000, 38000], true),
    line("Kitchen", "Chimney + hob provision and installation", 1, "lot", [8000, 15000]),
    // Bedrooms
    line("Master Bedroom", "Wardrobe, laminate finish with loft (per sq.ft)", 72, "sq.ft", [1500, 2300]),
    line("Master Bedroom", "Bed with storage + headboard panelling", 1, "nos", [45000, 75000]),
    line("Master Bedroom", "Study / dresser unit", 24, "sq.ft", [1400, 2100], true),
    line("Kids / Guest Bedroom", "Wardrobe, laminate finish (per sq.ft)", 54, "sq.ft", [1500, 2300]),
    line("Kids / Guest Bedroom", "Bed with storage", 1, "nos", [38000, 62000]),
    // Bathrooms
    line("Bathrooms", "Vanity unit + mirror with storage (per bathroom)", 2, "nos", [14000, 24000]),
    line("Bathrooms", "Shower partition, toughened glass (per bathroom)", 2, "nos", [12000, 20000], true),
    // False ceiling, electrical, painting
    line("False Ceiling", "Gypsum false ceiling with cove / profile light provision", 450, "sq.ft", [95, 150]),
    line("Electrical", "Light points, switches, fan points and wiring changes (per point)", 60, "nos", [650, 1100]),
    line("Painting", "Premium emulsion painting, walls + ceiling (per sq.ft of carpet)", 900, "sq.ft", [38, 62]),
    line("Painting", "Texture / stencil accent wall", 120, "sq.ft", [120, 220], true),
  ],
  notes:
    "Indicative Pune rate ranges are pre-filled at the midpoint — edit every rate to your studio rate card before sending. Hardware brand, ply grade and laminate finish to be confirmed in the material selection sheet. Civil changes, plumbing shifts and society charges are excluded unless listed.",
  terms:
    "Payment schedule: 10% booking advance to confirm the order, 50% on material dispatch / production start, 30% on installation, 10% on handover. GST extra as applicable. Final measurement at site may change quantities; any change is confirmed as a written change order before execution.",
};

/** 3BHK variant: 2BHK pack + third bedroom and extra bathroom scope. */
export const INTERIOR_3BHK_TEMPLATE: InteriorTemplate = {
  id: "interior-3bhk-essentials",
  name: "3BHK Interior BOQ — Essentials (Pune)",
  description:
    "Room-wise BOQ for a 3BHK design-and-build job, built on the 2BHK pack with a third bedroom, extra bathroom vanity and larger ceiling/painting quantities. Rates are indicative Pune ranges — replace with your studio rate card.",
  items: [
    ...INTERIOR_2BHK_TEMPLATE.items.map((item) => {
      if (item.room === "False Ceiling") return { ...item, quantity: 650 };
      if (item.room === "Electrical") return { ...item, quantity: 85 };
      if (item.room === "Painting" && item.unit === "sq.ft" && item.quantity === 900)
        return { ...item, quantity: 1250 };
      if (item.room === "Bathrooms") return { ...item, quantity: 3 };
      return item;
    }),
    line("Third Bedroom", "Wardrobe, laminate finish (per sq.ft)", 54, "sq.ft", [1500, 2300]),
    line("Third Bedroom", "Bed with storage", 1, "nos", [38000, 62000]),
    line("Living Room", "Pooja unit with jaali / laminate finish", 18, "sq.ft", [1600, 2600], true),
  ],
  notes: INTERIOR_2BHK_TEMPLATE.notes,
  terms: INTERIOR_2BHK_TEMPLATE.terms,
};

/** Modular kitchen-only BOQ for kitchen dealers / renovation jobs. */
export const MODULAR_KITCHEN_TEMPLATE: InteriorTemplate = {
  id: "modular-kitchen-pune",
  name: "Modular Kitchen BOQ (Pune)",
  description:
    "Kitchen-only BOQ: base/wall units, countertop, tall unit and appliance provisions with indicative Pune rates.",
  items: [
    line("Kitchen", "Base units, BWP ply + laminate (per rft)", 12, "rft", [2600, 3800]),
    line("Kitchen", "Wall units with lift-up / shutter finish (per rft)", 10, "rft", [2200, 3400]),
    line("Kitchen", "Quartz countertop", 26, "sq.ft", [550, 950]),
    line("Kitchen", "Tall unit with pantry pull-out", 1, "nos", [22000, 38000], true),
    line("Kitchen", "Chimney, hob, sink + faucet provision and installation", 1, "lot", [12000, 22000]),
    line("Kitchen", "Backsplash tiling / dado work", 40, "sq.ft", [180, 320]),
  ],
  notes: INTERIOR_2BHK_TEMPLATE.notes,
  terms:
    "Payment schedule: 10% booking advance, 60% on production start, 30% on installation and handover. GST extra as applicable.",
};

export const INTERIOR_TEMPLATES: InteriorTemplate[] = [
  INTERIOR_2BHK_TEMPLATE,
  INTERIOR_3BHK_TEMPLATE,
  MODULAR_KITCHEN_TEMPLATE,
];

/** Flat line items in the shape the quote editor / AI generator use. */
export function templateLineItems(template: InteriorTemplate): {
  description: string;
  quantity: number;
  rate: number;
}[] {
  return template.items.map((item) => ({
    description: `${item.description} (${item.unit})`,
    quantity: item.quantity,
    rate: item.rate,
  }));
}

export function templateSubtotal(template: InteriorTemplate): number {
  return template.items.reduce((sum, item) => sum + item.quantity * item.rate, 0);
}

const INTERIOR_KEYWORDS = [
  "interior", "boq", "2bhk", "3bhk", "1bhk", "4bhk", "bhk", "wardrobe",
  "modular kitchen", "kitchen", "false ceiling", "carpentry", "laminate",
  "plywood", "renovation", "home interiors", "flat interiors", "turnkey",
  "tv unit", "pooja unit", "vanity", "painting", "sq ft", "sq.ft", "sqft",
];

export function isInteriorDescription(description: string): boolean {
  const lower = description.toLowerCase();
  return INTERIOR_KEYWORDS.some((k) => lower.includes(k));
}

/** Pick the closest interior template for a free-text description. */
export function pickInteriorTemplate(description: string): InteriorTemplate {
  const lower = description.toLowerCase();
  if (lower.includes("3bhk") || lower.includes("3 bhk") || lower.includes("three bedroom"))
    return INTERIOR_3BHK_TEMPLATE;
  if (
    (lower.includes("kitchen") && !lower.includes("2bhk") && !lower.includes("3bhk") && !lower.includes("bhk")) ||
    lower.includes("modular kitchen only")
  )
    return MODULAR_KITCHEN_TEMPLATE;
  return INTERIOR_2BHK_TEMPLATE;
}
