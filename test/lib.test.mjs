// Unit tests for the deterministic atlas libraries.
// Run with: npm test  (node --test, no external dependency)
//
// These cover the pure logic the generators depend on. They do not read the
// large source files; inputs are small synthetic records modeled on real CDSL
// markup seen during development.

import { test } from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

import { injectMarker, generateExplorerScript, h1PanelPoints } from "../scripts/build-r2-pages.mjs";
import { parseHeader, iterateRecords } from "../scripts/lib/mw-parser.mjs";
import { classifyTypes, normalizeSource, isLexicographerOnly, extractCitations } from "../scripts/lib/mw-classifiers.mjs";
import { baseForm, layerForSource, isEditorialReference, recordSourceLayers } from "../scripts/lib/mw-source-layers.mjs";
import { compoundSegmentCount, familyBase } from "../scripts/lib/mw-depth-graph.mjs";
import { normalizeLemma } from "../scripts/lib/dict-normalize.mjs";
import { genderFromLex, genderFromProse, genderForDict } from "../scripts/lib/dict-parser.mjs";
import {
  citationAdapterForDict,
  extractGrammar,
  featureAdapter,
  featureSupport,
  homonymFeatureCodes,
  senseMethodForDict,
  senseUnitsForDict,
  supportedFeatureCodes
} from "../scripts/lib/dict-feature-adapters.mjs";
import { KOSHA_SYNONYM_CODES, iterateKoshaHeadwordsFromText, parseKoshaSynonymToken } from "../scripts/lib/dict-headwords.mjs";
import { lemmaConfidence, genderConflict, presentDicts } from "../scripts/lib/dict-align.mjs";
import { genderTypology } from "../scripts/lib/gender-typology.mjs";
import { CORE_COMPARISON_DICTS, SOURCE_ROOT, buildBroadHeadwordDictionaries, isBroadHeadwordEligible, shardIdForLemma } from "../scripts/lib/dict-scope.mjs";
import { dictGithubHref, sourceHrefForDict } from "../scripts/lib/source-links.mjs";
import { foldSiglum, canonicalSiglum } from "../scripts/lib/source-siglum.mjs";
import { generatedAtForPayload } from "../scripts/lib/dataset-meta.mjs";
import { loadPreserved, reviewFields, reviewPayload } from "../scripts/lib/review-report.mjs";
import { deva_to_slp1 } from "../src/lib/sanskrit-util.js";
import { iastToSlp1, normalizeLookupQuery, normalizeSlp1Lemma, slp1ToIast } from "../src/lib/lookup-normalize.js";
import {
  findLemma as findLookupLemma,
  findPrefix as findLookupPrefix,
  initialModeFromUrl,
  initialQueryFromUrl,
  loadCandidateShards,
  normalizeLanguageChoice,
  normalizeLookupMode,
  sourceHref as lookupSourceHref
} from "../src/lib/lookup-ui.js";
import { parseDcsSummaryFile } from "../scripts/lib/dcs-summary.mjs";

function leafKeys(value, prefix = "") {
  if (!value || typeof value !== "object" || Array.isArray(value)) return [];
  const out = [];
  for (const [key, child] of Object.entries(value)) {
    const pathKey = prefix ? `${prefix}.${key}` : key;
    if (child && typeof child === "object" && !Array.isArray(child)) out.push(...leafKeys(child, pathKey));
    else out.push(pathKey);
  }
  return out;
}

function valueAtPath(root, pathKey) {
  return pathKey.split(".").reduce((value, key) => value?.[key], root);
}

// ---- build-r2-pages ----
test("injectMarker is idempotent: inject twice gives identical result", () => {
  const scaffold = `before\n<!-- R2-GEN:START foo -->\nold\n<!-- R2-GEN:END foo -->\nafter`;
  const once = injectMarker(scaffold, "foo", "new content");
  const twice = injectMarker(once, "foo", "new content");
  assert.equal(once, twice);
});

test("generateExplorerScript defaults to dharma, lists all lemmas", () => {
  const mockAlign = {
    dharma: { senses: { mw: [{ sense: "1", text: "law", cluster: "western", n_anchor: 1 }] }, alignments: [] },
    gam:    { senses: { mw: [{ sense: "1", text: "go",  cluster: "western", n_anchor: 2 }] }, alignments: [] }
  };
  const lemmaList = ["dharma", "gam"];
  const script = generateExplorerScript(mockAlign, lemmaList);
  assert.ok(script.includes('render(sel.value="dharma")'), "default lemma must be dharma");
  assert.ok(script.includes('"dharma"'), "dharma must appear in DATA");
  assert.ok(script.includes('"gam"'),    "gam must appear in DATA");
  assert.ok(script.startsWith("<script>"), "must open <script>");
  assert.ok(script.endsWith("</script>"), "must close </script>");
});

// ---- mw-parser ----
test("parseHeader extracts flat header fields", () => {
  const h = parseHeader("<L>2<pc>1,1<k1>akAra<k2>a—kAra<h>1<e>3");
  assert.equal(h.L, "2");
  assert.equal(h.pc, "1,1");
  assert.equal(h.k1, "akAra");
  assert.equal(h.k2, "a—kAra");
  assert.equal(h.h, "1");
  assert.equal(h.ecode, "3");
});

test("iterateRecords yields records with line numbers and href", () => {
  const text = ["<L>1<pc>1,1<k1>a<k2>a<e>1", "<s>a</s> ¦ first letter", "<LEND>"].join("\n");
  const recs = [...iterateRecords(text)];
  assert.equal(recs.length, 1);
  assert.equal(recs[0].k1, "a");
  assert.equal(recs[0].startLine, 1);
  assert.match(recs[0].href, /#L1$/);
  assert.match(recs[0].body, /first letter/);
});

// ---- mw-classifiers ----
test("classifyTypes: structural types from ecode/k2", () => {
  assert.deepEqual(classifyTypes({ ecode: "2", k2: "x", body: "" }), ["derived"]);
  assert.deepEqual(classifyTypes({ ecode: "1A", k2: "x", body: "" }), ["continuation"]);
  assert.ok(classifyTypes({ ecode: "3", k2: "a—b", body: "" }).includes("compound"));
  assert.ok(classifyTypes({ ecode: "1", k2: "x", body: "x genuineroot x" }).includes("root"));
});

test("classifyTypes: grammar types attach only to primary entries", () => {
  assert.deepEqual(classifyTypes({ ecode: "1", k2: "x", body: "<lex>m.</lex>" }), ["noun-m"]);
  // a compound with a gender tag stays compound only (grammar excluded)
  assert.deepEqual(classifyTypes({ ecode: "3", k2: "a—b", body: "<lex>m.</lex>" }), ["compound"]);
});

test("classifyTypes: grammar genders are mutually exclusive by priority", () => {
  assert.deepEqual(classifyTypes({ ecode: "1", k2: "x", body: "<lex>m.</lex> ... <lex>f.</lex>" }), ["noun-m"]);
  assert.deepEqual(classifyTypes({ ecode: "1", k2: "x", body: "<lex>mfn.</lex>" }), ["adjective-mfn"]);
});

test("classifyTypes: lexicographer-only, vedic-accented, other", () => {
  assert.ok(classifyTypes({ ecode: "1", k2: "x", body: "<ls>L.</ls>" }).includes("lexicographer-only"));
  assert.ok(!classifyTypes({ ecode: "1", k2: "x", body: "<ls>RV.</ls>" }).includes("lexicographer-only"));
  assert.ok(classifyTypes({ ecode: "1", k2: "a/MSa", body: "" }).includes("vedic-accented"));
  assert.deepEqual(classifyTypes({ ecode: "1", k2: "x", body: "" }), ["other"]);
});

test("normalizeSource and isLexicographerOnly", () => {
  assert.equal(normalizeSource(" MBh. "), "MBh");
  assert.equal(normalizeSource("L."), "L");
  assert.equal(isLexicographerOnly(["L"]), true);
  assert.equal(isLexicographerOnly(["L", "RV"]), false);
  assert.equal(isLexicographerOnly([]), false);
});

test("normalizeSource is NFC/NFD-insensitive (SPEC-4 Ś = s+U+0301 trap)", () => {
  const nfc = "ŚBr"; // Ś composed (matches mw-source-layers.json key form)
  const nfd = nfc.normalize("NFD"); // decomposes to S + combining acute
  assert.notEqual(nfd, nfc, "test fixture must actually be decomposed");
  assert.equal(normalizeSource(nfd), nfc);
});

test("extractCitations pulls <ls> values", () => {
  assert.deepEqual(extractCitations("x <ls>RV. x, 1</ls> y <ls>L.</ls>"), ["RV. x, 1", "L."]);
});

// ---- mw-source-layers ----
test("baseForm strips locus to base sigla", () => {
  assert.equal(baseForm("MBh. iii,5"), "MBh");
  assert.equal(baseForm("P. 1,1,14"), "P");
  assert.equal(baseForm("RV"), "RV");
  assert.equal(baseForm("Yājñ., Sch"), "Yājñ");
});

test("layerForSource maps known sources and falls back to base form", () => {
  assert.equal(layerForSource("RV"), "vedic");
  assert.equal(layerForSource("MBh"), "epic");
  assert.equal(layerForSource("MBh. i"), "epic"); // base-form fallback
  assert.equal(layerForSource("L"), "lexicographic");
  assert.equal(layerForSource("ZZZ-unmapped"), "unknown");
});

test("isEditorialReference recognizes editorial markers", () => {
  assert.equal(isEditorialReference("ib"), true);
  assert.equal(isEditorialReference("RV"), false);
});

test("recordSourceLayers computes span ignoring unknown", () => {
  const r = recordSourceLayers({ body: "<ls>RV.</ls> <ls>MBh.</ls>" });
  assert.equal(r.citationCount, 2);
  assert.equal(r.earliestLayer, "vedic");
  assert.equal(r.latestLayer, "epic");
  assert.ok(r.sourceLayerSpan >= 1);
});

// ---- mw-depth-graph ----
test("compoundSegmentCount and familyBase", () => {
  assert.equal(compoundSegmentCount({ k2: "a—tra—koSa" }), 3);
  assert.equal(compoundSegmentCount({ k2: "agni" }), 1);
  assert.equal(familyBase({ k2: "a/Msa—tra—koSa" }), "aMsa");
  assert.equal(familyBase({ k1: "agni", k2: "" }), "agni");
});

// ---- dict-normalize ----
test("normalizeLemma strips accents and trailing digits", () => {
  assert.deepEqual(normalizeLemma("a/MSa"), { normalized: "aMSa", changed: true });
  assert.deepEqual(normalizeLemma("agni"), { normalized: "agni", changed: false });
  assert.equal(normalizeLemma("agni2").normalized, "agni");
});

test("normalizeSlp1Lemma mirrors dictionary headword normalization", () => {
  assert.deepEqual(normalizeSlp1Lemma("a/MSa"), { normalized: "aMSa", changed: true });
  assert.equal(normalizeSlp1Lemma("o~").normalized, "o");
  assert.equal(normalizeSlp1Lemma("agni2").normalized, "agni");
});

// ---- dict-scope ----
test("core comparison dictionaries remain stable in order and labels", () => {
  assert.deepEqual(
    CORE_COMPARISON_DICTS.map(({ code, label }) => [code, label]),
    [["mw", "MW"], ["ap", "AP"], ["pwg", "PWG"], ["pw", "PWK"], ["wil", "WIL"], ["vcp", "VCP"], ["skd", "SKD"]]
  );
});

test("broad headword scope includes local Sanskrit/BHS and excludes reverse dictionaries", () => {
  const inventoryRows = [
    { code: "MW", full_name: "Monier-Williams", language_pair: "Skt-Eng", family: "Sanskrit-English", year: 1899, start_year: 1899, deprecated: false, in_github: true },
    { code: "BHS", full_name: "Buddhist Hybrid Sanskrit", language_pair: "BHS-Eng", family: "Buddhist Hybrid Sanskrit", year: 1953, start_year: 1953, deprecated: false, in_github: true },
    { code: "ABCH", full_name: "Abhidhana Chintamani", language_pair: "Skt-Skt", family: "Sanskrit-Sanskrit", year: 1200, start_year: 1200, deprecated: false, in_github: false },
    { code: "AE", full_name: "Apte English-Sanskrit", language_pair: "Eng-Skt", family: "English-Sanskrit", year: 1920, start_year: 1920, deprecated: false, in_github: true },
    { code: "BOR", full_name: "Borooah English-Sanskrit", language_pair: "Eng-Skt", family: "English-Sanskrit", year: 1877, start_year: 1877, deprecated: false, in_github: true }
  ];
  const localCodes = new Set(["mw", "bhs", "abch", "ae", "bor"]);
  const broad = buildBroadHeadwordDictionaries({ inventoryRows, localCodes });
  assert.deepEqual(broad.map(dict => dict.code), ["abch", "mw", "bhs"]);
  assert.equal(broad.find(dict => dict.code === "abch").sourceLinkMode, "local-only");
  assert.equal(broad.find(dict => dict.code === "mw").sourceLinkMode, "github");
  assert.equal(isBroadHeadwordEligible(inventoryRows[3], localCodes), false);
});

test("broad shard ids preserve SLP1 case distinctions", () => {
  assert.equal(shardIdForLemma("aMSa"), "61");
  assert.equal(shardIdForLemma("Agni"), "41");
  assert.notEqual(shardIdForLemma("aMSa"), shardIdForLemma("Agni"));
});

test("parseKoshaSynonymToken separates headword and gender suffix", () => {
  assert.deepEqual(parseKoshaSynonymToken("arhan-puM"), { k1: "arhan", genderSuffix: "puM", genders: ["m"] });
  assert.deepEqual(parseKoshaSynonymToken("rajobala-klI"), { k1: "rajobala", genderSuffix: "klI", genders: ["n"] });
  assert.deepEqual(parseKoshaSynonymToken("peyUza-puMklI"), { k1: "peyUza", genderSuffix: "puMklI", genders: ["m", "n"] });
  assert.deepEqual(parseKoshaSynonymToken("naktam-a"), { k1: "naktam", genderSuffix: "a", genders: ["adj"] });
  // Combined / modifier-bearing suffixes must not drop gender evidence.
  assert.deepEqual(parseKoshaSynonymToken("arcis-strIklI"), { k1: "arcis", genderSuffix: "strIklI", genders: ["f", "n"] });
  assert.deepEqual(parseKoshaSynonymToken("amba-puMdvi"), { k1: "amba", genderSuffix: "puMdvi", genders: ["m"] });
  assert.deepEqual(parseKoshaSynonymToken("nara-puMklIba"), { k1: "nara", genderSuffix: "puMklIba", genders: ["m", "n"] });
});

test("iterateKoshaHeadwordsFromText extracts <syns> headwords and source lines", () => {
  const text = [
    ";METADATA",
    "<L>1<pc>5",
    "<info kvvv=\"<s>x</s>\"/>",
    "<eid>1<syns><s>arhan-puM,jina-puM,rajobala-klI</s>",
    "<s>verse text</s>",
    "<LEND>"
  ].join("\n");
  const rows = [...iterateKoshaHeadwordsFromText("abch", text, { sourceLinkMode: "local-only" })];
  assert.deepEqual(rows.map(row => row.k1), ["arhan", "jina", "rajobala"]);
  assert.deepEqual(rows.map(row => row.genderHint), ["m", "m", "n"]);
  assert.equal(rows[0].startLine, 2);
  assert.equal(rows[0].href, null);
  assert.equal(rows[0].adapter, "kosha-syns");
});

test("kosha adapter reads synonym groups without an inner <s> tag (NMMB)", () => {
  assert.ok(KOSHA_SYNONYM_CODES.has("nmmb"));
  const text = "<L>4<pc>0002\n<eid>4<syns>leKinI-strI,cintAmaRi-klI\nleKinI .\n<eid>5<syns>supatAkikA-strI\n<LEND>";
  const rows = [...iterateKoshaHeadwordsFromText("nmmb", text)];
  assert.deepEqual(rows.map(row => [row.k1, row.genderHint]), [["leKinI", "f"], ["cintAmaRi", "n"], ["supatAkikA", "f"]]);
});

test("broad headword manifest and shards are internally consistent", () => {
  const base = path.resolve("src/data/dicts/broad-headword");
  const manifest = JSON.parse(fs.readFileSync(path.join(base, "manifest.json"), "utf8"));
  assert.equal(manifest.scope, "broadHeadword");
  assert.equal(manifest.dictionaryCount, 40);
  assert.ok(manifest.dictionaries.some(dict => dict.code === "bhs"), "BHS must be included as Sanskrit-family coverage");
  assert.ok(manifest.dictionaries.some(dict => dict.sourceLinkMode === "local-only"), "local-only dictionaries must be represented");
  for (const code of ["abch", "acph", "acsj"]) {
    assert.ok(manifest.lemmasByDict[code] > 0, `${code} must contribute kosha synonym headwords`);
  }
  assert.ok(manifest.excluded.some(dict => dict.code === "ae" && /reverse/.test(dict.reason)), "AE must be excluded as reverse lookup");
  assert.ok(manifest.excluded.some(dict => dict.code === "bor" && /reverse/.test(dict.reason)), "BOR must be excluded as reverse lookup");
  assert.ok(manifest.excluded.some(dict => dict.code === "mwe" && /reverse/.test(dict.reason)), "MWE must be excluded as reverse lookup");

  let shardTotal = 0;
  for (const shardInfo of manifest.shards) {
    const shard = JSON.parse(fs.readFileSync(path.join(base, shardInfo.path), "utf8"));
    assert.equal(shard.scope, "broadHeadword");
    assert.equal(shard.shard, shardInfo.id);
    assert.equal(shard.count, shard.entries.length);
    assert.equal(shardInfo.count, shard.entries.length);
    shardTotal += shard.entries.length;
    for (let i = 1; i < shard.entries.length; i++) {
      assert.ok(shard.entries[i - 1][0] <= shard.entries[i][0], `${shard.shard} shard must be sorted`);
    }
    for (const [, dictTuples] of shard.entries) {
      for (const [dictIndex, records, firstLine] of dictTuples) {
        assert.ok(dictIndex >= 0 && dictIndex < manifest.dictionaries.length, "dict index must resolve to manifest metadata");
        assert.ok(records >= 1, "record count must be positive");
        assert.ok(firstLine >= 1, "first source line must be positive");
      }
    }
  }
  assert.equal(shardTotal, manifest.count);
});

test("coverage artifacts expose broad default and stable core scope", () => {
  const coverage = JSON.parse(fs.readFileSync(path.resolve("src/data/dicts/coverage-matrix.json"), "utf8"));
  const overlap = JSON.parse(fs.readFileSync(path.resolve("src/data/dicts/pairwise-overlap.json"), "utf8"));
  const intersection = JSON.parse(fs.readFileSync(path.resolve("src/data/dicts/all-intersection.json"), "utf8"));

  assert.equal(coverage.defaultScope, "broadHeadword");
  const broadCount = coverage.scopes.broadHeadword.dictionaryCount;
  assert.ok(broadCount >= 40, "the broad scope must not lose dictionaries");
  assert.equal(coverage.scopes.coreComparison.dictionaryCount, 7);
  assert.deepEqual(
    coverage.scopes.coreComparison.dictionaries.map(({ code, label }) => [code, label]),
    [["mw", "MW"], ["ap", "AP"], ["pwg", "PWG"], ["pw", "PWK"], ["wil", "WIL"], ["vcp", "VCP"], ["skd", "SKD"]]
  );
  for (const [label, count] of Object.entries(coverage.scopes.broadHeadword.lemmasByDict)) {
    assert.ok(count > 0, `${label} must contribute broad headwords`);
  }
  assert.equal(overlap.scopes.broadHeadword.pairwise.length, (broadCount * (broadCount - 1)) / 2);
  assert.equal(overlap.scopes.coreComparison.pairwise.length, 21);
  assert.ok(intersection.scopes.coreComparison.count > 0, "core all-dictionary intersection must remain non-empty");
  assert.equal(typeof intersection.scopes.broadHeadword.count, "number");
});

test("deep analysis artifacts declare included and unavailable adapters", () => {
  const artifacts = [
    ["pos-disagreement.json", "grammar"],
    ["citation-apparatus.json", "citations"],
    ["homonym-split.json", "homonyms"],
    ["sense-depth.json", "senses"]
  ];
  for (const [file, feature] of artifacts) {
    const data = JSON.parse(fs.readFileSync(path.resolve("src/data/dicts", file), "utf8"));
    assert.equal(data.feature, feature);
    assert.equal(data.adapterScope, "broadHeadword");
    assert.ok(Array.isArray(data.includedDictionaries) && data.includedDictionaries.length > 0, `${file} must include supported adapters`);
    assert.ok(Array.isArray(data.unavailableDictionaries), `${file} must include unavailable dictionaries`);
    assert.ok(Array.isArray(data.methodNotes) && data.methodNotes.length > 0, `${file} must include method notes`);
    assert.ok(data.includedDictionaries.every(dict => dict.sourceLinkMode), `${file} included dictionaries must expose source link mode`);
  }
});

test("deep analysis artifacts never put unavailable dictionaries in evidence cells", () => {
  const pos = JSON.parse(fs.readFileSync(path.resolve("src/data/dicts/pos-disagreement.json"), "utf8"));
  const citations = JSON.parse(fs.readFileSync(path.resolve("src/data/dicts/citation-apparatus.json"), "utf8"));
  const hom = JSON.parse(fs.readFileSync(path.resolve("src/data/dicts/homonym-split.json"), "utf8"));
  const sense = JSON.parse(fs.readFileSync(path.resolve("src/data/dicts/sense-depth.json"), "utf8"));

  for (const data of [pos, hom, sense]) {
    const unavailable = new Set(data.unavailableDictionaries.map(dict => dict.label));
    const rows = data.conflicts ?? data.candidates ?? data.topDisparities ?? [];
    for (const row of rows) {
      assert.ok(
        Object.keys(row.byDict ?? {}).every(label => !unavailable.has(label)),
        `${data.feature} evidence must not include unavailable dictionaries`
      );
    }
  }

  assert.ok(citations.diagnosticDictionaries.some(dict => dict.code === "vcp"));
  assert.ok(citations.diagnosticDictionaries.some(dict => dict.code === "krm"));
  assert.ok(citations.sourceMatrix.every(row => Object.keys(row.byDict).every(label => !new Set(citations.unavailableDictionaries.map(dict => dict.label)).has(label))));
});

test("citation apparatus promotes broad <ls> adapters into source overlap", () => {
  const citations = JSON.parse(fs.readFileSync(path.resolve("src/data/dicts/citation-apparatus.json"), "utf8"));
  const included = citations.includedDictionaries.map(dict => dict.code);
  assert.equal(citations.includedDictionaries.length, 13);
  for (const code of ["ben", "gra", "pwkvn", "lan", "lrv", "ap90", "md", "sch", "bhs"]) {
    assert.ok(included.includes(code), `${code} must be included in validated citation adapters`);
  }
  assert.equal(citations.unavailableDictionaries.length, 27);
  assert.equal(citations.citationTaggedDicts.length, 13);
  assert.equal(citations.sourceOverlap.length, 78);
  assert.ok(citations.perDict.some(dict => dict.code === "pwkvn" && dict.method === "ls"));
  assert.ok(citations.perDict.some(dict => dict.code === "md" && dict.method === "ls" && dict.methodStatus === "supported"));
  assert.ok(citations.perDict.some(dict => dict.code === "vcp" && dict.method === "iti" && dict.methodStatus === "partial"));
  assert.ok(citations.perDict.some(dict => dict.code === "krm" && dict.method === "iti" && dict.methodId === "krm-iti-authority-proxy" && dict.methodStatus === "partial"));
  assert.ok(citations.sourceOverlap.every(pair => pair.a !== "KRM" && pair.b !== "KRM"));
});

test("homonym split promotes validated broad <h> adapters only", () => {
  const hom = JSON.parse(fs.readFileSync(path.resolve("src/data/dicts/homonym-split.json"), "utf8"));
  const included = hom.includedDictionaries.map(dict => dict.code);
  assert.equal(hom.includedDictionaries.length, 20);
  assert.equal(hom.unavailableDictionaries.length, 20);
  assert.equal(hom.homonymDicts.length, 20);
  for (const code of ["bop", "gst", "mw72", "gra", "pwkvn", "lan", "ccs", "lrv", "cae", "md", "inm", "vei", "stc", "pui", "bhs", "pe", "mci"]) {
    assert.ok(included.includes(code), `${code} must be included in validated homonym adapters`);
  }
  assert.ok(!included.includes("ap"), "AP sparse <h> traces must remain unavailable");
  assert.ok(!included.includes("ap90"), "AP90 sparse <h> traces must remain unavailable");
  const diagnostic = new Map((hom.diagnosticDictionaries ?? []).map(dict => [dict.code, dict.methodId]));
  assert.equal(hom.diagnosticDictionaries.length, 2);
  assert.equal(diagnostic.get("ap"), "ap-sparse-homonym-index");
  assert.equal(diagnostic.get("ap90"), "ap90-sparse-homonym-index");
  assert.ok(hom.candidateCount > 0);
  assert.ok(hom.candidates.flatMap(c => c.examples).every(e =>
    e.href || (e.sourceLinkMode === "local-only" && e.sourcePath && e.line > 0)
  ));
});

test("sense depth promotes validated broad structural adapters only", () => {
  const sense = JSON.parse(fs.readFileSync(path.resolve("src/data/dicts/sense-depth.json"), "utf8"));
  const included = sense.includedDictionaries.map(dict => dict.code);
  assert.equal(sense.includedDictionaries.length, 14);
  assert.equal(sense.unavailableDictionaries.length, 26);
  for (const code of ["mw", "gst", "ben", "lan", "inm", "vei", "pe", "ieg", "snp", "mci", "pgn"]) {
    assert.ok(included.includes(code), `${code} must be included in validated sense adapters`);
  }
  for (const code of ["wil", "bop", "gra", "fri", "pui", "krm", "cae"]) {
    assert.ok(!included.includes(code), `${code} candidate markers must remain unavailable until validated for sense depth`);
  }
  const diagnostic = new Map((sense.diagnosticDictionaries ?? []).map(dict => [dict.code, dict.methodId]));
  assert.equal(sense.diagnosticDictionaries.length, 8);
  assert.equal(diagnostic.get("wil"), "wil-prefix-subentry-div");
  assert.equal(diagnostic.get("bop"), "bop-prefix-subentry-div");
  assert.equal(diagnostic.get("mw72"), "mw72-paragraph-div");
  assert.equal(diagnostic.get("gra"), "gra-text-stem-attestation-div");
  assert.equal(diagnostic.get("cae"), "cae-prefix-subentry-div");
  assert.equal(diagnostic.get("pui"), "pui-source-reference-div");
  assert.equal(diagnostic.get("fri"), "fri-parallel-language-div");
  assert.equal(diagnostic.get("krm"), "krm-inflection-section-div");
  assert.equal(sense.senseSegmentedDicts.length, 14);
  assert.ok(sense.disparityCount > 0);
  assert.ok(sense.topDisparities.flatMap(c => c.examples).every(e =>
    e.href || (e.sourceLinkMode === "local-only" && e.sourcePath && e.line > 0)
  ));
});

test("iastToSlp1 transliterates common IAST queries", () => {
  assert.equal(iastToSlp1("agni"), "agni");
  assert.equal(iastToSlp1("śiva"), "Siva");
  assert.equal(iastToSlp1("ṛta"), "fta");
  assert.equal(iastToSlp1("mahābhārata"), "mahABArata");
  assert.equal(iastToSlp1("saṃskṛta"), "saMskfta");
});

test("slp1ToIast renders public headwords in IAST", () => {
  assert.equal(slp1ToIast("aMSa"), "aṃśa");
  assert.equal(slp1ToIast("Siva"), "śiva");
  assert.equal(slp1ToIast("akza"), "akṣa");
  assert.equal(slp1ToIast("mahABArata"), "mahābhārata");
  assert.equal(slp1ToIast("dA"), "dā");
});

test("transcoders delegate to sanskrit-util and fix the Vedic retroflex L (ḻ)", () => {
  // The old hand-rolled maps left SLP1 `L` untranslated; sanskrit-util maps L -> ḻ.
  assert.equal(slp1ToIast("iLA"), "iḻā");
  assert.equal(slp1ToIast("mfL"), "mṛḻ");
  assert.equal(iastToSlp1("iḻā"), "iLA");
  assert.equal(deva_to_slp1("ळ"), "La");
  assert.equal(deva_to_slp1("ळ्"), "L");
});

// The IAST<->SLP1 transcoders are vendored verbatim from the canonical sanskrit-util
// package (src/lib/sanskrit-util.js). Guard against silent drift from the sibling
// checkout; skip when the sibling repo is absent (e.g. on the csl-atlas CI runner).
const canonicalSanskritUtil = path.resolve("..", "sanskrit-util", "js", "index.mjs");
const driftOpts = { skip: fs.existsSync(canonicalSanskritUtil) ? false : "requires sibling ../sanskrit-util checkout" };
test("vendored sanskrit-util.js matches the canonical sanskrit-util source", driftOpts, () => {
  const lf = s => s.replace(/\r\n/g, "\n");
  const vendored = lf(fs.readFileSync(path.resolve("src", "lib", "sanskrit-util.js"), "utf8"));
  const canonical = lf(fs.readFileSync(canonicalSanskritUtil, "utf8"));
  assert.equal(vendored, canonical, "src/lib/sanskrit-util.js has drifted from ../sanskrit-util/js/index.mjs — re-vendor it");
});

// CI-visible drift guard (bughunt 07-10-2026 finding 2): the sibling comparison
// above skips on the CI runner, so drift shipped green for a month. The committed
// pin is checked everywhere; re-vendor and update the pin in the same commit.
const utilPin = JSON.parse(fs.readFileSync(path.resolve("src", "lib", "sanskrit-util.pin.json"), "utf8"));
test("vendored sanskrit-util.js matches its committed sha256 pin", () => {
  const lf = s => s.replace(/\r\n/g, "\n");
  const vendored = lf(fs.readFileSync(path.resolve(utilPin.file), "utf8"));
  const digest = crypto.createHash("sha256").update(vendored, "utf8").digest("hex");
  assert.equal(digest, utilPin.sha256,
    "src/lib/sanskrit-util.js drifted from src/lib/sanskrit-util.pin.json — re-vendor and update the pin in the same commit");
});

test("normalizeLookupQuery supports SLP1, IAST, and title-case reader input", () => {
  assert.deepEqual(normalizeLookupQuery("aMSa").candidates, ["aMSa"]);
  assert.deepEqual(normalizeLookupQuery("a/MSa").candidates, ["aMSa"]);
  assert.deepEqual(normalizeLookupQuery("śiva").candidates, ["Siva"]);
  assert.deepEqual(normalizeLookupQuery("dharma").candidates, ["dharma", "Darma"]);
  assert.deepEqual(normalizeLookupQuery("Agni").candidates, ["Agni", "agni"]);
  assert.deepEqual(normalizeLookupQuery("DEVA").candidates, ["DEVA", "deva"]);
  assert.deepEqual(normalizeLookupQuery("Dharma").candidates, ["Dharma", "dharma", "Darma"]);
});

test("lookup UI helpers support deep links, locales, and sorted lemma lookup", () => {
  assert.equal(initialQueryFromUrl("?q=%C5%9Biva&scope=broad"), "śiva");
  assert.equal(initialModeFromUrl("?q=akza&scope=broad"), "broad");
  assert.equal(initialModeFromUrl("?q=akza&mode=core"), "core");
  assert.equal(normalizeLookupMode("BroadHeadword"), "broad");
  assert.equal(normalizeLanguageChoice("Русский"), "ru");
  assert.equal(normalizeLanguageChoice("en"), "en");

  const entries = [["Siva", 4], ["aMSa", 3], ["agni", 1], ["akza", 2]];
  assert.deepEqual(findLookupLemma(entries, "akza"), ["akza", 2]);
  assert.deepEqual(findLookupPrefix(entries, "a", 2).map(e => e[0]), ["aMSa", "agni"]);

  const dossierEntries = [{ l: "Siva", c: 4 }, { l: "aMSa", c: 3 }, { l: "agni", c: 1 }, { l: "akza", c: 2 }];
  assert.deepEqual(findLookupLemma(dossierEntries, "agni"), { l: "agni", c: 1 });
  assert.deepEqual(findLookupPrefix(dossierEntries, "a", 2).map(e => e.l), ["aMSa", "agni"]);
});

test("lookup shard loading stays demand-driven", async () => {
  let calls = 0;
  const loaders = new Map([
    ["61", async () => {
      calls += 1;
      return { shard: "61", entries: [["akza", []]] };
    }]
  ]);

  assert.equal((await loadCandidateShards([], loaders)).size, 0);
  assert.equal(calls, 0);
  assert.equal((await loadCandidateShards(["akza"], loaders)).get("61").length, 1);
  assert.equal(calls, 1);
});

test("source href helpers handle trailing slash bases and local-only fallbacks", () => {
  assert.equal(
    dictGithubHref("mw", 123, "https://github.com/sanskrit-lexicon/csl-orig/blob/master/v02/"),
    "https://github.com/sanskrit-lexicon/csl-orig/blob/master/v02/mw/mw.txt#L123"
  );
  assert.equal(
    sourceHrefForDict({ code: "pwkvn", sourceLinkMode: "local-only" }, 456),
    null
  );
  assert.equal(
    lookupSourceHref({ code: "mw", sourceLinkMode: "github" }, 123, "https://example.test/base/"),
    "https://example.test/base/mw/mw.txt#L123"
  );
  assert.equal(
    lookupSourceHref({ code: "mw", sourceLinkMode: "github" }, 123),
    "https://github.com/sanskrit-lexicon/csl-orig/blob/master/v02/mw/mw.txt#L123"
  );
});

test("generatedAtForPayload preserves timestamps on content-identical rebuilds", () => {
  const previous = { schemaVersion: "1.0.0", generatedAt: "2026-06-14T00:00:00.000Z", count: 3 };
  const nextSame = { schemaVersion: "1.0.0", generatedAt: "2026-06-14T12:00:00.000Z", count: 3 };
  assert.equal(generatedAtForPayload(previous, nextSame), previous.generatedAt);

  const old = process.env.CSL_ATLAS_GENERATED_AT;
  process.env.CSL_ATLAS_GENERATED_AT = "2026-06-14T13:00:00.000Z";
  try {
    assert.equal(generatedAtForPayload(previous, { ...nextSame, count: 4 }), "2026-06-14T13:00:00.000Z");
  } finally {
    if (old === undefined) delete process.env.CSL_ATLAS_GENERATED_AT;
    else process.env.CSL_ATLAS_GENERATED_AT = old;
  }
});

test("reader and dossier Russian locales cover every English UI key", () => {
  const en = JSON.parse(fs.readFileSync(path.resolve("src/locales-en.json"), "utf8"));
  const ru = JSON.parse(fs.readFileSync(path.resolve("src/locales-ru.json"), "utf8"));

  for (const root of ["reader.lookup", "phase2.dossier"]) {
    const enKeys = new Set(leafKeys(valueAtPath(en, root)));
    const ruKeys = new Set(leafKeys(valueAtPath(ru, root)));
    assert.deepEqual([...ruKeys].sort(), [...enKeys].sort(), `${root} Russian locale keys must match English`);
  }
});

// ---- dict-parser ----
test("genderFromLex maps <lex> to coarse tokens", () => {
  assert.equal(genderFromLex("<lex>m.</lex>"), "m");
  assert.equal(genderFromLex("<lex>mfn.</lex>"), "adj");
  assert.equal(genderFromLex("<lex>Adj.</lex>"), "adj");
  assert.equal(genderFromLex("<lex>ind.</lex>"), "ind");
  assert.equal(genderFromLex("no tag"), null);
});

test("genderFromProse: VCP markers (token + '0' after ¦)", () => {
  assert.equal(genderFromProse("a¦ pu0 avati rakzati", "vcp"), "m");
  assert.equal(genderFromProse("x¦ strI0 ...", "vcp"), "f");
  assert.equal(genderFromProse("x¦ tri0 ...", "vcp"), "adj");
  assert.equal(genderFromProse("x¦ avya0 ...", "vcp"), "ind");
  assert.equal(genderFromProse("x¦ cu0 ...", "vcp"), null); // verb-class marker, not gender
  assert.equal(genderFromProse("no separator", "vcp"), null);
});

test("genderFromProse: SKD markers (comma-delimited after ¦)", () => {
  assert.equal(genderFromProse("a¦, puM, (atati...", "skd"), "m");
  assert.equal(genderFromProse("x¦, klI, dinaM", "skd"), "n");
  assert.equal(genderFromProse("x¦, strI, ...", "skd"), "f");
  assert.equal(genderFromProse("x¦, [n], tri, (na...", "skd"), "adj"); // skips bracket note
});

test("genderForDict dispatches lex vs prose by code", () => {
  assert.equal(genderForDict("mw", "<lex>m.</lex>"), "m");
  assert.equal(genderForDict("vcp", "a¦ pu0 x"), "m");
  assert.equal(genderForDict("skd", "a¦, klI, x"), "n");
});

// ---- dict-feature-adapters ----
// The "broadHeadword" scope is discovered from the sibling csl-orig checkout
// (SOURCE_ROOT = ../csl-orig/v02), present in local dev but not on the csl-atlas
// CI runner. Guard the broad-scope assertions so they skip when those sources
// are absent; they still run fully in local development.
const broadScopeSourcesPresent = (() => {
  try { return fs.existsSync(SOURCE_ROOT) && fs.readdirSync(SOURCE_ROOT).length > 0; }
  catch { return false; }
})();
const broadScopeTestOpts = { skip: broadScopeSourcesPresent ? false : "requires sibling ../csl-orig/v02 checkout (local-only integration test)" };

test("feature adapter registry preserves supported Core 7 grammar extraction", () => {
  assert.deepEqual(
    supportedFeatureCodes("grammar", { scope: "coreComparison" }),
    ["mw", "ap", "pwg", "pw", "wil", "vcp", "skd"]
  );
  assert.deepEqual(extractGrammar("mw", "<lex>f.</lex>"), { value: "f", methodId: "lex-gender-pos", status: "supported" });
  assert.deepEqual(extractGrammar("vcp", "a¦ pu0 x"), { value: "m", methodId: "vcp-prose-gender-pos", status: "supported" });
  assert.deepEqual(extractGrammar("skd", "a¦, klI, x"), { value: "n", methodId: "skd-prose-gender-pos", status: "supported" });
});

test("feature adapter registry promotes validated broad <lex> grammar candidates", broadScopeTestOpts, () => {
  assert.ok(supportedFeatureCodes("grammar", { scope: "broadHeadword" }).includes("cae"));
  assert.ok(supportedFeatureCodes("grammar", { scope: "broadHeadword" }).includes("md"));
  assert.ok(supportedFeatureCodes("grammar", { scope: "broadHeadword" }).includes("bhs"));
  assert.ok(supportedFeatureCodes("grammar", { scope: "broadHeadword" }).includes("pwkvn"));
  assert.deepEqual(extractGrammar("cae", "<lex>a.</lex>"), { value: "adj", methodId: "cae-lex-gender-pos", status: "supported" });
  assert.deepEqual(extractGrammar("md", "<lex>ad.</lex>"), { value: "ind", methodId: "md-lex-gender-pos", status: "supported" });
  assert.deepEqual(extractGrammar("md", "<lex>m.¹</lex>"), { value: "m", methodId: "md-lex-gender-pos", status: "supported" });
  assert.deepEqual(extractGrammar("bhs", "<lex>subst.</lex> <lex>nt.</lex>"), { value: "n", methodId: "bhs-lex-gender-pos", status: "supported" });
  assert.deepEqual(extractGrammar("bhs", "<lex>fem.</lex>"), { value: "f", methodId: "bhs-lex-gender-pos", status: "supported" });
  assert.deepEqual(extractGrammar("bhs", "<lex>indecl.</lex>"), { value: "ind", methodId: "bhs-lex-gender-pos", status: "supported" });
  assert.deepEqual(extractGrammar("pwkvn", "<lex>Adj.</lex>"), { value: "adj", methodId: "pwkvn-lex-gender-pos", status: "supported" });
  assert.deepEqual(extractGrammar("pwkvn", "<lex>Adv.</lex>"), { value: "ind", methodId: "pwkvn-lex-gender-pos", status: "supported" });
});

test("feature adapter registry promotes validated kosha suffix grammar candidates", broadScopeTestOpts, () => {
  assert.ok(supportedFeatureCodes("grammar", { scope: "broadHeadword" }).includes("abch"));
  assert.ok(supportedFeatureCodes("grammar", { scope: "broadHeadword" }).includes("acph"));
  assert.ok(supportedFeatureCodes("grammar", { scope: "broadHeadword" }).includes("acsj"));
  assert.deepEqual(extractGrammar("abch", "", { genderHint: "m" }), { value: "m", methodId: "kosha-synonym-gender-suffix", status: "supported" });
  assert.deepEqual(extractGrammar("acph", "", { genderHint: "adj" }), { value: "adj", methodId: "kosha-synonym-gender-suffix", status: "supported" });
  assert.deepEqual(extractGrammar("acsj", "", { genderHint: "mf" }), { value: "m", values: ["m", "f"], methodId: "kosha-synonym-gender-suffix", status: "supported" });
});

test("feature support exposes broad unavailable dictionaries without promoting them", broadScopeTestOpts, () => {
  const grammar = featureSupport("grammar", { scope: "broadHeadword" });
  assert.equal(grammar.adapterScope, "broadHeadword");
  assert.equal(grammar.includedDictionaries.length, 14);
  assert.equal(grammar.unavailableDictionaries.length, 26);
  assert.ok(grammar.includedDictionaries.some(dict => dict.code === "pwkvn" && dict.sourceLinkMode === "local-only"));
  assert.ok(grammar.includedDictionaries.some(dict => dict.code === "abch" && dict.sourceLinkMode === "local-only"));
  assert.ok(grammar.unavailableDictionaries.some(dict => dict.code === "lan"));
});

test("citation adapters separate supported <ls> from diagnostic prose proxies", broadScopeTestOpts, () => {
  assert.deepEqual(supportedFeatureCodes("citations", { scope: "coreComparison" }), ["mw", "ap", "pwg", "pw"]);
  assert.equal(supportedFeatureCodes("citations", { scope: "broadHeadword" }).length, 13);
  assert.equal(citationAdapterForDict("mw").status, "supported");
  assert.equal(citationAdapterForDict("ben").status, "supported");
  assert.equal(citationAdapterForDict("md").status, "supported");
  assert.equal(citationAdapterForDict("md").methodId, "ls-source-citation");
  assert.equal(citationAdapterForDict("bhs").status, "supported");
  assert.equal(citationAdapterForDict("krm").status, "partial");
  assert.equal(citationAdapterForDict("krm").methodId, "krm-iti-authority-proxy");
  assert.ok(!supportedFeatureCodes("citations", { scope: "broadHeadword" }).includes("krm"));
  assert.equal(citationAdapterForDict("vcp").status, "partial");
  assert.equal(citationAdapterForDict("wil").status, "weak");
});

test("homonym and sense adapter scopes stay validated-only", broadScopeTestOpts, () => {
  assert.deepEqual(homonymFeatureCodes({ scope: "coreComparison" }), ["mw", "pwg", "pw"]);
  assert.equal(homonymFeatureCodes({ scope: "broadHeadword" }).length, 20);
  assert.ok(homonymFeatureCodes({ scope: "broadHeadword" }).includes("pwkvn"));
  assert.ok(homonymFeatureCodes({ scope: "broadHeadword" }).includes("pe"));
  assert.ok(!homonymFeatureCodes({ scope: "broadHeadword" }).includes("ap"));
  assert.ok(!homonymFeatureCodes({ scope: "broadHeadword" }).includes("ap90"));
  assert.equal(featureAdapter("homonyms", "ap").status, "weak");
  assert.equal(featureAdapter("homonyms", "ap").methodId, "ap-sparse-homonym-index");
  assert.equal(featureAdapter("homonyms", "ap90").status, "weak");
  assert.equal(featureAdapter("homonyms", "ap90").methodId, "ap90-sparse-homonym-index");
  assert.deepEqual(supportedFeatureCodes("senses", { scope: "coreComparison" }), ["mw", "ap", "pwg", "pw"]);
  assert.equal(supportedFeatureCodes("senses", { scope: "broadHeadword" }).length, 14);
  assert.ok(supportedFeatureCodes("senses", { scope: "broadHeadword" }).includes("mw"));
  assert.ok(supportedFeatureCodes("senses", { scope: "broadHeadword" }).includes("ben"));
  assert.ok(supportedFeatureCodes("senses", { scope: "broadHeadword" }).includes("lan"));
  assert.ok(supportedFeatureCodes("senses", { scope: "broadHeadword" }).includes("pe"));
  assert.ok(supportedFeatureCodes("senses", { scope: "broadHeadword" }).includes("pgn"));
  assert.ok(!supportedFeatureCodes("senses", { scope: "broadHeadword" }).includes("fri"));
  assert.equal(senseMethodForDict("fri").status, "weak");
  assert.equal(senseMethodForDict("krm").status, "weak");
  assert.equal(senseUnitsForDict("fri", "<div n=\"1\"/>1 Czech <div n=\"1\"/>2 Russian <div n=\"1\"/>3 English"), null);
  assert.equal(senseUnitsForDict("krm", "<div n=\"NI\"/>forms <div n=\"P\"/>authority"), null);
  assert.equal(senseUnitsForDict("ap", "one ∙ two ∙ three"), 2);
  assert.equal(senseUnitsForDict("mw", "to go <div n=\"to\"/>to approach <div n=\"P\"/>a noun sense <div n=\"vp\"/>ignored"), 3);
  assert.equal(senseUnitsForDict("ben", "{@1.@} one {@2.@} two"), 2);
  assert.equal(senseUnitsForDict("gst", "I. one <div n=\"P\">II. two <div n=\"P\">III. three"), 3);
  assert.equal(senseUnitsForDict("lan", "<div n=\"2\"/>{@—1.@} one <div n=\"2\"/>{@—2.@} two <div n=\"p\"/> prefix"), 2);
  assert.equal(senseUnitsForDict("pe", "intro <div n=\"NI\"/>1) one <div n=\"NI\"/>2) two"), 2);
  assert.equal(senseUnitsForDict("pgn", "first paragraph <div n=\"P\"/>second <div n=\"HI\"/>heading"), 2);
});

// ---- dict-align ----
test("lemmaConfidence: high when raws identical, medium otherwise", () => {
  const high = { mw: { raws: new Set(["agni"]) }, pwg: { raws: new Set(["agni"]) } };
  const med = { mw: { raws: new Set(["o"]) }, pwg: { raws: new Set(["o~"]) } };
  assert.equal(lemmaConfidence(high, ["mw", "pwg"]), "high");
  assert.equal(lemmaConfidence(med, ["mw", "pwg"]), "medium");
});

test("genderConflict: disjoint specific genders only", () => {
  const conflict = { mw: { genders: new Set(["m"]) }, pwg: { genders: new Set(["f"]) } };
  const overlap = { mw: { genders: new Set(["m"]) }, pwg: { genders: new Set(["m", "f"]) } };
  const adjOnly = { mw: { genders: new Set(["adj"]) }, pwg: { genders: new Set(["m"]) } };
  assert.equal(genderConflict(conflict, ["mw", "pwg"]).conflict, true);
  assert.equal(genderConflict(overlap, ["mw", "pwg"]).conflict, false);
  assert.equal(genderConflict(adjOnly, ["mw", "pwg"]).conflict, false);
});

test("presentDicts respects order", () => {
  assert.deepEqual(presentDicts({ pwg: {}, mw: {} }, ["mw", "ap", "pwg"]), ["mw", "pwg"]);
});

// ---- gender-typology ----
test("genderTypology: binary lex m/n disjoint", () => {
  const t = genderTypology({ MW: ["m"], PWK: ["n"] });
  assert.equal(t.genderPair, "m/n");
  assert.equal(t.basis, "lex");
  assert.equal(t.cardinality, "binary");
  assert.equal(t.overlap, "disjoint");
  assert.equal(t.dictCount, 2);
  assert.equal(t.label, "m/n · binary · lex · disjoint");
});

test("genderTypology: prose contributor flips basis to prose-mixed", () => {
  assert.equal(genderTypology({ PWK: ["f"], VCP: ["m"] }).basis, "prose-mixed");
  assert.equal(genderTypology({ MW: ["m"], SKD: ["n"] }).basis, "prose-mixed");
});

test("genderTypology: multi cardinality and gender-pair union ordered m/f/n", () => {
  const t = genderTypology({ MW: ["m"], AP: ["f"], PWG: ["n"] });
  assert.equal(t.cardinality, "multi");
  assert.equal(t.dictCount, 3);
  assert.equal(t.genderPair, "m/f/n");
});

test("genderTypology: a multi-gender dict marks partial overlap", () => {
  assert.equal(genderTypology({ MW: ["m", "n"], PWK: ["n"] }).overlap, "partial");
  assert.equal(genderTypology({ MW: ["m"], PWK: ["n"] }).overlap, "disjoint");
});

// ---- source-siglum ----
test("foldSiglum folds case and diacritics", () => {
  assert.equal(foldSiglum("MBh"), "mbh");
  assert.equal(foldSiglum("MBH"), "mbh");
  assert.equal(foldSiglum("ṚV"), "rv");
  assert.equal(foldSiglum("RV"), "rv");
});

test("foldSiglum strips trailing roman-numeral locator tokens (SPEC-4)", () => {
  assert.equal(foldSiglum("Ragh. iii"), "ragh");
  assert.equal(foldSiglum("Dhatup. xxxii"), "dhatup");
  assert.equal(foldSiglum("Pan. iv"), "pan");
  assert.equal(foldSiglum("MBh. i"), "mbh");
  assert.equal(foldSiglum("Susr. i"), "susr");
});

test("foldSiglum does not strip real sigla ending in roman-numeral letters (SPEC-4 negatives)", () => {
  assert.equal(foldSiglum("Hariv."), "hariv");
  assert.equal(foldSiglum("Divyav."), "divyav");
  assert.equal(foldSiglum("Malav."), "malav");
  assert.equal(foldSiglum("Rajav."), "rajav");
  assert.equal(foldSiglum("Vikram."), "vikram");
});

test("canonicalSiglum applies the reviewed alias table (src/data/dicts/dict-source-aliases.json)", () => {
  assert.equal(canonicalSiglum("MBh"), "mbh");
  // kathop -> kathup per the 2026-07 curated adjudication (PR #185)
  assert.equal(canonicalSiglum("kathop"), "kathup");
  assert.equal(canonicalSiglum("bhagpedbomb"), "bhagp");
});

test("canonicalSiglum keeps curated distinct works unmerged (bhag = Bhagavadgita != bhagp = Bhagavata-Purana)", () => {
  assert.equal(canonicalSiglum("Bhāg"), "bhag");
  assert.equal(canonicalSiglum("BhP"), "bhp");
});

// ---- review-report ----
test("reviewFields defaults to needs-review, preserves human decisions", () => {
  const empty = reviewFields(new Map(), "x");
  assert.equal(empty.reviewStatus, "needs-review");
  assert.equal(empty.reviewedValue, null);
  const preserved = new Map([["x", { reviewStatus: "reviewed-corrected", reviewedValue: { g: "n" }, reviewer: "ab", reviewedAt: "2026-01-01", note: "ok" }]]);
  assert.equal(reviewFields(preserved, "x").reviewStatus, "reviewed-corrected");
  assert.equal(reviewFields(preserved, "x").reviewer, "ab");
});

test("reviewPayload assembles envelope with recordCount = items.length", () => {
  const p = reviewPayload({ queue: "pos-gender-conflict", sourcePath: "x", items: [{}, {}], extra: { foo: 1 } });
  assert.equal(p.queue, "pos-gender-conflict");
  assert.equal(p.recordCount, 2);
  assert.equal(p.foo, 1);
  assert.ok(Array.isArray(p.items) && Array.isArray(p.assumptions) && Array.isArray(p.warnings));
});

test("reviewPayload declares the dataset licence after schemaVersion", () => {
  const p = reviewPayload({ queue: "pos-gender-conflict", sourcePath: "x", items: [] });
  assert.equal(p.license, "CC-BY-NC-SA-3.0");
  assert.equal(p.licenseUrl, "https://creativecommons.org/licenses/by-nc-sa/3.0/");
  assert.deepEqual(Object.keys(p).slice(0, 3), ["schemaVersion", "license", "licenseUrl"]);
});

test("loadPreserved returns empty map for a missing file", () => {
  const p = path.join(os.tmpdir(), `nope-${Date.now()}.json`);
  assert.equal(loadPreserved(p).size, 0);
});

test("loadPreserved carries only human-decided items", () => {
  const file = path.join(os.tmpdir(), `rev-${Date.now()}.json`);
  fs.writeFileSync(file, JSON.stringify({ items: [
    { reviewId: "a", reviewStatus: "needs-review" },
    { reviewId: "b", reviewStatus: "reviewed-ok" },
    { reviewId: "c", reviewStatus: "machine", reviewer: "x" }
  ] }));
  const m = loadPreserved(file);
  fs.unlinkSync(file);
  assert.equal(m.has("a"), false);
  assert.equal(m.has("b"), true);
  assert.equal(m.has("c"), true);
});

// ---- dcs-summary ----
test("parseDcsSummaryFile returns {} for a missing file", () => {
  const p = path.join(os.tmpdir(), `dcs-nope-${Date.now()}.json`);
  assert.deepEqual(parseDcsSummaryFile(p), {});
});

test("parseDcsSummaryFile resolves anchor lemmas from a present file", () => {
  const file = path.join(os.tmpdir(), `dcs-${Date.now()}.json`);
  fs.writeFileSync(file, JSON.stringify({
    schemaVersion: "1.0.0", generatedBy: "VisualDCS",
    lemmas: {
      gam:        { freqBand: 5, attested: true, formCount: 144 },
      Darma:      { freqBand: 5, attested: true },
      boDisattva: { freqBand: 2, attested: true, formCount: 7, firstAttestationEra: "late" }
    }
  }));
  const map = parseDcsSummaryFile(file);
  fs.unlinkSync(file);
  assert.equal(map.gam?.freqBand, 5);
  assert.equal(map.gam?.formCount, 144);
  assert.equal(map.Darma?.attested, true);
  assert.equal(map.boDisattva?.firstAttestationEra, "late");
  assert.equal(map.xyz, undefined);
});

test("parseDcsSummaryFile returns {} when lemmas key is absent", () => {
  const file = path.join(os.tmpdir(), `dcs-empty-${Date.now()}.json`);
  fs.writeFileSync(file, JSON.stringify({ schemaVersion: "1.0.0", generatedBy: "VisualDCS" }));
  const map = parseDcsSummaryFile(file);
  fs.unlinkSync(file);
  assert.deepEqual(map, {});
});

// ---- h1PanelPoints ----
test("h1PanelPoints returns a valid SVG string from panel JSON", () => {
  const mockPanel = {
    rows: [
      { dict: "mw",  year: 1899, family: "Monier-Williams", meanPanelUnits: 14.9, panelLemmasFound: 30, panelLemmasTotal: 30 },
      { dict: "wil", year: 1832, family: "Wilson",          meanPanelUnits: 8.0,  panelLemmasFound: 30, panelLemmasTotal: 30 },
      { dict: "skd", year: 1822, family: "indigenous",      meanPanelUnits: 1.767,panelLemmasFound: 30, panelLemmasTotal: 30 },
    ],
    stats: { pearsonYearVsUnits: 0.093, archivedPearsonAll: 0.01 }
  };
  const svg = h1PanelPoints(mockPanel);
  assert.ok(svg.startsWith("<svg"), "must start with <svg");
  assert.ok(svg.endsWith("</svg>"), "must end with </svg>");
  assert.ok(svg.includes("mw"), "must include dict label");
  assert.ok(svg.includes("Pearson r = 0.093"), "must include Pearson r");
  assert.ok(!svg.includes("NaN"), "must not contain NaN coordinates");
});

test("h1PanelPoints clips values above MAX_UNITS without NaN", () => {
  const mockPanel = {
    rows: [
      { dict: "mw72", year: 1872, family: "Monier-Williams", meanPanelUnits: 24.333, panelLemmasFound: 30, panelLemmasTotal: 30 },
    ],
    stats: { pearsonYearVsUnits: 0.05, archivedPearsonAll: 0.01 }
  };
  const svg = h1PanelPoints(mockPanel);
  assert.ok(!svg.includes("NaN"), "clipped outlier must not produce NaN");
  assert.ok(svg.includes("mw72"), "dict label must be present");
});
