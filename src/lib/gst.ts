// GSTIN format: 2-digit state code + 10-char PAN + 1-char entity code
// (alphanumeric) + "Z" + 1-char checksum. Example: 22AAAAA0000A1Z5
const GSTIN_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

function gstinChecksum(gstin: string): string {
  let factor = 1;
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const value = GSTIN_CHARS.indexOf(gstin[i]);
    const product = value * factor;
    sum += Math.floor(product / 36) + (product % 36);
    factor = factor === 1 ? 2 : 1;
  }
  return GSTIN_CHARS[(36 - (sum % 36)) % 36];
}

export function validateGstFormat(gst: string): { valid: boolean; reason?: string } {
  if (!gst || gst.length !== 15) {
    return { valid: false, reason: "GST must be exactly 15 characters" };
  }
  const normalized = gst.toUpperCase();
  if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/.test(normalized)) {
    return { valid: false, reason: "Invalid GST format" };
  }
  if (!(normalized.substring(0, 2) in STATE_CODES)) {
    return { valid: false, reason: "Invalid GST state code" };
  }
  if (gstinChecksum(normalized) !== normalized[14]) {
    return { valid: false, reason: "Invalid GST checksum" };
  }
  return { valid: true };
}

export function getStateCode(gst: string): string | null {
  if (!validateGstFormat(gst).valid) return null;
  return gst.substring(0, 2);
}

export function getPanFromGst(gst: string): string | null {
  if (!validateGstFormat(gst).valid) return null;
  return gst.toUpperCase().substring(2, 12);
}

export const STATE_CODES: Record<string, string> = {
  "01": "Jammu & Kashmir", "02": "Himachal Pradesh", "03": "Punjab", "04": "Chandigarh",
  "05": "Uttarakhand", "06": "Haryana", "07": "Delhi", "08": "Rajasthan",
  "09": "Uttar Pradesh", "10": "Bihar", "11": "Sikkim", "12": "Arunachal Pradesh",
  "13": "Nagaland", "14": "Manipur", "15": "Mizoram", "16": "Tripura",
  "17": "Meghalaya", "18": "Assam", "19": "West Bengal", "20": "Jharkhand",
  "21": "Odisha", "22": "Chhattisgarh", "23": "Madhya Pradesh", "24": "Gujarat",
  "25": "Daman & Diu (merged)", "26": "Dadra & Nagar Haveli and Daman & Diu",
  "27": "Maharashtra", "28": "Andhra Pradesh (old)", "29": "Karnataka",
  "30": "Goa", "31": "Lakshadweep", "32": "Kerala", "33": "Tamil Nadu",
  "34": "Puducherry", "35": "Andaman & Nicobar", "36": "Telangana",
  "37": "Andhra Pradesh", "38": "Ladakh",
  "97": "Other Territory", "99": "Centre Jurisdiction",
};
