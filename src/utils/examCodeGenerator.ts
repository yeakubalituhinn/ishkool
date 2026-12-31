const SAFE_ALPHANUMERIC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function getRandomInt(max: number): number {
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return arr[0] % max;
  }
  return Math.floor(Math.random() * max);
}

/**
 * Generates an easy-to-share online exam batch code (e.g. "BCH-7K4M").
 */
export function generateBatchCode(prefix = "BCH"): string {
  const cleanPrefix = (prefix || "BCH")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 4) || "BCH";

  let code = "";
  for (let i = 0; i < 4; i++) {
    code += SAFE_ALPHANUMERIC[getRandomInt(SAFE_ALPHANUMERIC.length)];
  }
  const suffix = `${getRandomInt(9) + 1}${getRandomInt(10)}`;
  return `${cleanPrefix}-${code}${suffix}`;
}

/**
 * Generates a numeric security PIN for online exams (default 6 digits).
 */
export function generateSecurityPin(length: 4 | 6 = 6): string {
  let pin = "";
  for (let i = 0; i < length; i++) {
    // Avoid leading zero so PIN stays crisp when read or typed
    if (i === 0) {
      pin += String(1 + getRandomInt(9));
    } else {
      pin += String(getRandomInt(10));
    }
  }
  return pin;
}

export function generateExamCredentials(
  prefix = "BCH",
  pinLength: 4 | 6 = 6
): { batchCode: string; securityPin: string } {
  return {
    batchCode: generateBatchCode(prefix),
    securityPin: generateSecurityPin(pinLength),
  };
}
