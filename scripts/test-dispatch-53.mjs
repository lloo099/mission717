import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { weightGB } from "../js/dispatch-53.mjs";

test("Weight estimates use total parameters and decimal GB in both editions", () => {
  const id = "dispatch-53-ai-inference";
  const [md, html] = ["docs/blog/" + id + ".md", "reads/" + id + ".html"].map(path =>
    readFileSync(new URL("../" + path, import.meta.url), "utf8"));
  assert.deepEqual([4,8,16].map(bits => [weightGB(220,bits),weightGB(560,bits)]),
    [[110,280],[220,560],[440,1120]]);
  for (const bits of [4,8,16]) {
    const sizes = [220,560].map(n => weightGB(n,bits).toLocaleString("en-US") + " GB");
    assert(md.includes([bits + " 位", ...sizes].join(" | ")));
    assert(html.includes([bits + " 位", ...sizes].join("</td><td>")));
  }
  for (const [,url] of md.matchAll(/\]\((https:\/\/[^)]+)\)/g)) assert(html.includes(url));
});
