// The licence gate's pure core: source lint, licence allowlist, and the compiled report's
// diagnostics. No Walzer, no filesystem, no network.
//
//   npx vitest run tools/music/tests      (needs this path added to vitest's `include`)
import { describe, expect, it } from "vitest";
import {
  ALLOWED_LICENCES,
  FORBIDDEN_SOURCES,
  judgeReport,
  judgeSong,
  licenceAllowed,
  optInProblems,
  scanSource,
  stripComments,
} from "../licence.mjs";

const cleanSource = `import { chord, song, sound } from "walzerjs";
const kick = sound("bd*4").gain(0.9);
export default song({ bpm: 110, bars: 4 }, { kick });`;

const cleanReport = {
  warnings: [],
  needs: [],
  needsMaps: [],
  needsOptIn: [],
  unverified: "",
  assets: [
    { name: "bd", license: "Unlicense", bundled: true },
    { name: "grand", license: "CC0-1.0", bundled: true },
    { name: "warmPad", license: "MIT (WebAudioFont data); MIT (FluidR3)", bundled: true },
  ],
};

describe("licenceAllowed", () => {
  it("allows the four strings the bundled collections use", () => {
    for (const licence of ALLOWED_LICENCES) expect(licenceAllowed(licence)).toBe(true);
    expect(ALLOWED_LICENCES).toEqual([
      "CC0-1.0",
      "Unlicense",
      "MIT",
      "MIT (WebAudioFont data); MIT (FluidR3)",
    ]);
  });

  it("rejects anything else, including near misses and empty strings", () => {
    for (const licence of [
      "",
      "unknown",
      "none (fetched at runtime)",
      "CC-BY-NC-4.0",
      "mixed/unverified: no collection-wide licence",
      "MIT (WebAudioFont data)",
    ])
      expect(licenceAllowed(licence)).toBe(false);
  });
});

describe("stripComments", () => {
  it("blanks line and block comments but keeps string literals", () => {
    const code = `const a = "samples('github:x/y')"; // samples(bd)\n/* samples(foo) */ b;`;
    const stripped = stripComments(code);
    expect(stripped).toContain("samples('github:x/y')");
    expect(stripped).not.toContain("// samples");
    expect(stripped).not.toContain("/* samples");
  });
});

describe("scanSource", () => {
  it("passes a song that only names bundled sounds", () => {
    const scan = scanSource(cleanSource);
    expect(scan.problems).toEqual([]);
    expect(scan.samplesCalls).toBe(0);
  });

  it("rejects any samples() call, in any quoting style", () => {
    for (const source of [
      `samples("https://example.com/map.json");`,
      `samples({ thud: "thud.wav" }, "https://example.com/");`,
      "samples(`github:user/repo`);",
      `samples ( 'x' );`,
    ]) {
      const scan = scanSource(source);
      expect(scan.samplesCalls).toBe(1);
      expect(scan.problems.join(" ")).toMatch(/samples\(\) call/);
    }
  });

  it("does not mistake a comment or another identifier for a samples() call", () => {
    expect(scanSource(`// samples("x")\nconst a = 1;`).samplesCalls).toBe(0);
    expect(scanSource(`// samples(x)\n/* samples(y) */`).problems).toEqual([]);
    expect(scanSource(`const x = mysamples("a"); resamples("b");`).samplesCalls).toBe(0);
    expect(scanSource(`const s = { samples: 1 }; s.samples("a");`).samplesCalls).toBe(0);
  });

  it("rejects the two unlicensed packs by repository name", () => {
    const scan = scanSource(`samples('github:tidalcycles/dirt-samples');`);
    expect(scan.forbiddenSources).toContain("tidalcycles/dirt-samples");
    expect(scan.problems.join(" ")).toMatch(/verified licence/);
    expect(scanSource(`samples('github:geikha/tidal-drum-machines')`).forbiddenSources)
      .toContain("geikha/tidal-drum-machines");
  });

  it("rejects any github: sample spec, gated pack or not", () => {
    const scan = scanSource(`samples("github:someone/else");`);
    expect(scan.optInSpecs).toEqual(["github:someone/else"]);
    expect(scan.problems.join(" ")).toMatch(/by address/);
  });

  it("rejects the render flags that would need unverified audio", () => {
    const scan = scanSource(`// node render.mjs --fetch-samples\nconst a = 1;`);
    expect(scan.forbiddenFlags).toEqual([]); // a comment is not an argument
    const flagged = scanSource(`const flags = "--allow-missing --fetch-samples";`);
    expect(flagged.forbiddenFlags).toEqual(["--fetch-samples", "--allow-missing"]);
    expect(flagged.problems.join(" ")).toMatch(/must be in the tree/);
  });

  it("names every forbidden source it knows of", () => {
    for (const needle of FORBIDDEN_SOURCES)
      expect(scanSource(`// ${needle}`).forbiddenSources).toEqual([]);
  });
});

describe("optInProblems", () => {
  it("is empty without a spec and names the packs otherwise", () => {
    expect(optInProblems([])).toEqual([]);
    expect(optInProblems(["github:tidalcycles/dirt-samples"]).join(" ")).toMatch(
      /without a verified licence/,
    );
  });
});

describe("judgeReport", () => {
  it("passes a clean score and reports its licence set", () => {
    const verdict = judgeReport(cleanReport);
    expect(verdict.problems).toEqual([]);
    expect(verdict.licences).toEqual([
      "CC0-1.0",
      "MIT (WebAudioFont data); MIT (FluidR3)",
      "Unlicense",
    ]);
    expect(verdict.disallowed).toEqual([]);
  });

  it("fails on an asset whose licence is not allowed", () => {
    const verdict = judgeReport({
      ...cleanReport,
      assets: [{ name: "breaks165", license: "mixed/unverified: no overall licence" }],
    });
    expect(verdict.problems.join(" ")).toMatch(/breaks165/);
    expect(verdict.disallowed).toEqual([
      { name: "breaks165", license: "mixed/unverified: no overall licence" },
    ]);
  });

  it("fails on a warning, a needed pack, a sample map, and unverified audio", () => {
    expect(judgeReport({ ...cleanReport, warnings: ['Unknown sound "nope"; it plays as a sine.'] }).problems.join(" "))
      .toMatch(/compiler warning/);
    expect(judgeReport({ ...cleanReport, needsOptIn: ["dirt"] }).problems.join(" ")).toMatch(/opt-in pack "dirt"/);
    expect(judgeReport({ ...cleanReport, needsMaps: ["https://x/map.json"] }).problems.join(" "))
      .toMatch(/sample map/);
    expect(judgeReport({ ...cleanReport, needs: ["vcsl"] }).problems.join(" ")).toMatch(/pack list/);
    expect(judgeReport({ ...cleanReport, unverified: "the render contains audio without a verified licence" })
      .problems.join(" ")).toMatch(/unverified audio/);
  });

  it("survives a report with no assets at all (synthesis only)", () => {
    const verdict = judgeReport({});
    expect(verdict.problems).toEqual([]);
    expect(verdict.licences).toEqual([]);
  });
});

describe("judgeSong", () => {
  it("passes a clean source with a clean score", () => {
    const verdict = judgeSong(cleanSource, cleanReport);
    expect(verdict.ok).toBe(true);
    expect(verdict.problems).toEqual([]);
    expect(verdict.assets).toBe(3);
  });

  it("fails when the source and the score are both clean but the score warns", () => {
    const verdict = judgeSong(cleanSource, {
      ...cleanReport,
      warnings: ['Unknown parameter "squiz": it is not a control.'],
    });
    expect(verdict.ok).toBe(false);
    expect(verdict.problems).toHaveLength(1);
  });

  it("collects source and score problems together", () => {
    const verdict = judgeSong(`samples("github:tidalcycles/dirt-samples");`, {
      ...cleanReport,
      assets: [{ name: "arpy", license: "none (fetched at runtime)" }],
      needsOptIn: ["dirt"],
    });
    expect(verdict.ok).toBe(false);
    expect(verdict.problems.length).toBeGreaterThanOrEqual(3);
  });
});
