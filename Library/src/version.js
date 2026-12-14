/**
 * Strict version handling for the library handshake.
 *
 * Deliberately not BdApi.Utils.semverCompare: that treats unparseable input as "equal", which would let a
 * malformed requirement through.
 */

const STRICT = /^(\d+)\.(\d+)\.(\d+)$/;

/** "1.2.3" -> [1, 2, 3], or null if it isn't exactly three numbers. */
export function parseVersion(text) {
    const m = STRICT.exec(String(text ?? "").trim());
    return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/** Negative if a < b, 0 if equal, positive if a > b. Both must be parsed versions. */
export function compareParsed(a, b) {
    return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
}

/** Lenient dotted compare for changelog keys ("1.2" vs "1.10.0"): missing parts count as 0. */
export function compareVersions(a, b) {
    const pa = String(a).split(".").map(Number);
    const pb = String(b).split(".").map(Number);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
        const diff = (pa[i] || 0) - (pb[i] || 0);
        if (diff) return diff;
    }
    return 0;
}

/**
 * Checks the library version against a consumer's caret range ("^1.3.0": same major, at least 1.3.0).
 * Only caret ranges are accepted.
 *
 * @returns {{ ok: true } | { ok: false, reason: "bad-range" | "bad-version" | "too-old" | "plugin-too-old", have: string, need: string }}
 */
export function checkRange(have, range) {
    const need = String(range ?? "").trim();
    const fail = reason => ({ ok: false, reason, have: String(have), need });
    if (!need.startsWith("^")) return fail("bad-range");
    const wanted = parseVersion(need.slice(1));
    if (!wanted) return fail("bad-range");
    const current = parseVersion(have);
    if (!current) return fail("bad-version");
    if (current[0] > wanted[0]) return fail("plugin-too-old");
    if (current[0] < wanted[0] || compareParsed(current, wanted) < 0) return fail("too-old");
    return { ok: true };
}
