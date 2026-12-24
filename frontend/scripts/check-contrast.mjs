// Verifies WCAG 2.1 AA contrast for the token pairs the components use, in both themes.
// Text pairs need 4.5:1; non-text UI (input borders, focus ring) needs 3:1.
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/design-system/tokens.css", import.meta.url), "utf8");
const block = (selector) => {
  const m = css.match(new RegExp(`${selector.replace(".", "\\.")}\\s*{([^}]*)}`));
  return Object.fromEntries([...m[1].matchAll(/--c-([\w-]+):\s*(\d+)\s+(\d+)\s+(\d+)/g)].map((x) => [x[1], [+x[2], +x[3], +x[4]]]));
};
const themes = { light: block(":root"), dark: { ...block(":root"), ...block(".dark") } };

const lum = ([r, g, b]) => {
  const ch = (v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

const text = [
  ...["bg", "surface", "surface-2"].flatMap((bg) => [["fg", bg], ["fg-muted", bg]]),
  ["primary-fg", "primary"],
  ["primary-fg", "primary-hover"],
  ["danger-fg", "danger"],
  ["primary", "surface"],
  ["primary", "primary-soft"],
  ...["danger", "success", "warning", "info"].flatMap((c) => [[c, "surface"], [c, `${c}-soft`]]),
];
const ui = [["border-strong", "surface"], ["ring", "surface"], ["ring", "bg"]];

let failed = 0;
for (const [name, t] of Object.entries(themes)) {
  for (const [pairs, min] of [[text, 4.5], [ui, 3]]) {
    for (const [fg, bg] of pairs) {
      const r = ratio(t[fg], t[bg]);
      const ok = r >= min;
      if (!ok) failed++;
      console.log(`${ok ? "ok  " : "FAIL"} ${name.padEnd(5)} ${fg.padEnd(13)} on ${bg.padEnd(13)} ${r.toFixed(2)}:1 (min ${min})`);
    }
  }
}
if (failed) {
  console.error(`\n${failed} pair(s) below WCAG AA`);
  process.exit(1);
}
console.log("\nAll token pairs meet WCAG AA.");
