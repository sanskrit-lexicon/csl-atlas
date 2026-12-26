"""Unit tests for the L2 lemma-overlap UPGMA cladogram writer (GTD ZR2G).

`scripts/lex_l2_cladogram.py` used to write `d_ij/2` on both children at every
merge, so branch lengths accumulated every merge depth along a path (LAN-MW
path 2.7222 against the 0.8738 cophenetic distance).  Branch lengths are now
UPGMA height differences: path sums between two leaves equal the merge
distance (cophenetic), and every leaf sits at the root's height.

Run from the repo root:  python -m unittest scripts.test_lex_l2_cladogram
"""
import csv
import importlib.util
import re
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
MODULE_PATH = REPO_ROOT / "scripts" / "lex_l2_cladogram.py"
SPEC = importlib.util.spec_from_file_location("lex_l2_cladogram", MODULE_PATH)
CLADO = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(CLADO)


# ------------------------------------------------------------ newick parsing
def parse_newick(text):
    """Parse a branch-length Newick string into nested dicts (leaf = name)."""
    s = text.strip().rstrip(";")
    pos = 0

    def node():
        nonlocal pos
        if s[pos] == "(":
            pos += 1
            kids = []
            while True:
                kids.append(node())
                if s[pos] == ",":
                    pos += 1
                    continue
                assert s[pos] == ")", f"unexpected char at {pos}: {s[pos:pos + 20]!r}"
                pos += 1
                break
            m = re.match(r":([0-9.]+)", s[pos:])
            bl = 0.0
            if m:
                pos += m.end()
                bl = float(m.group(1))
            return {"kids": kids, "bl": bl}
        m = re.match(r"[^:,();]+", s[pos:])
        name = m.group(0)
        pos += m.end()
        m = re.match(r":([0-9.]+)", s[pos:])
        bl = 0.0
        if m:
            pos += m.end()
            bl = float(m.group(1))
        return {"name": name, "bl": bl}

    root = node()
    assert pos == len(s), f"trailing newick text at {pos}: {s[pos:]!r}"
    return root


def path_distances(root):
    """Return ({frozenset((a, b)): path length}, {leaf: distance to root})."""
    pairs = {}

    def rec(n):
        if "name" in n:
            return {n["name"]: 0.0}
        maps = []
        for ch in n["kids"]:
            sub = rec(ch)
            maps.append({leaf: dist + ch["bl"] for leaf, dist in sub.items()})
        for i in range(len(maps)):
            for j in range(i + 1, len(maps)):
                for a, da in maps[i].items():
                    for b, db in maps[j].items():
                        pairs[frozenset((a, b))] = da + db
        merged = {}
        for m in maps:
            merged.update(m)
        return merged

    leaf_root = rec(root)
    return pairs, leaf_root


def strip_lengths(text):
    return re.sub(r":[0-9.]+", "", text.strip())


def load_committed():
    with open(REPO_ROOT / "data" / "sanhw1_distance_matrix.csv", encoding="utf-8") as f:
        rows = list(csv.reader(f))
    labels = rows[0][1:]
    matrix = [[float(v) for v in row[1:]] for row in rows[1:]]
    newick = (REPO_ROOT / "data" / "sanhw1_cladogram.newick").read_text(encoding="utf-8")
    return labels, matrix, newick


def reference_cophenetic(matrix, labels):
    """Independent guest for UPGMA merge distances: {frozenset((a,b)): d_merge}.

    Tracks the height at which each leaf pair first lands in the same cluster.
    Deliberately does NOT write branch lengths — it is the oracle the Newick
    path sums are checked against.
    """
    n = len(labels)
    members = {i: [labels[i]] for i in range(n)}
    D = {(i, j): matrix[i][j] for i in range(n) for j in range(i + 1, n)}
    coph = {}
    next_id = n
    while len(members) > 1:
        keys = [k for k in D if k[0] in members and k[1] in members]
        i, j = min(keys, key=lambda k: D[k])
        d = D[(i, j)]
        for a in members[i]:
            for b in members[j]:
                coph[frozenset((a, b))] = d
        ni, nj = len(members[i]), len(members[j])
        for k in list(members):
            if k in (i, j):
                continue
            d_ik = D.get((min(i, k), max(i, k)), 0.0)
            d_jk = D.get((min(j, k), max(j, k)), 0.0)
            D[(min(next_id, k), max(next_id, k))] = (d_ik * ni + d_jk * nj) / (ni + nj)
        members[next_id] = members[i] + members[j]
        del members[i], members[j]
        next_id += 1
    return coph


class UpgmaBranchLengthTests(unittest.TestCase):
    def test_ultrametric_matrix_recovers_path_distances(self):
        labels = ["A", "B", "C", "D"]
        matrix = [
            [0.0, 0.2, 0.8, 0.8],
            [0.2, 0.0, 0.8, 0.8],
            [0.8, 0.8, 0.0, 0.4],
            [0.8, 0.8, 0.4, 0.0],
        ]
        newick = CLADO.upgma(matrix, labels)
        pairs, leaf_root = path_distances(parse_newick(newick))
        for (a, b), d in pairs.items():
            i, j = labels.index(a), labels.index(b)
            self.assertAlmostEqual(d, matrix[i][j], places=4)
        self.assertEqual(len({round(v, 4) for v in leaf_root.values()}), 1)

    def test_child_branch_is_height_difference_not_depth(self):
        # A/B merge at 0.2 (height 0.1); (A,B)/C merge at 0.8 (height 0.4);
        # (A,B,C)/D merge at 0.9 (height 0.45).
        labels = ["A", "B", "C", "D"]
        matrix = [
            [0.0, 0.2, 0.8, 0.9],
            [0.2, 0.0, 0.8, 0.9],
            [0.8, 0.8, 0.0, 0.9],
            [0.9, 0.9, 0.9, 0.0],
        ]
        newick = CLADO.upgma(matrix, labels)
        self.assertNotIn(":0.8000", newick)  # the old writer's double-counted depth
        self.assertIn(":0.3000", newick)     # 0.4 - 0.1: height difference for the (A,B) node
        self.assertIn(":0.0500", newick)     # 0.45 - 0.4 for the (A,B,C) node
        pairs, leaf_root = path_distances(parse_newick(newick))
        # A-D path = 0.45 + 0.45 = 0.90 (merge distance), not 0.8 + 0.45 + ...
        self.assertAlmostEqual(pairs[frozenset(("A", "D"))], 0.9, places=4)
        self.assertEqual(len({round(v, 4) for v in leaf_root.values()}), 1)

    def test_committed_cladogram_is_the_script_output(self):
        labels, matrix, committed = load_committed()
        self.assertEqual(committed.strip(), CLADO.upgma(matrix, labels))

    def test_committed_path_sums_equal_upgma_cophenetic(self):
        labels, matrix, committed = load_committed()
        pairs, _ = path_distances(parse_newick(committed))
        coph = reference_cophenetic(matrix, labels)
        self.assertEqual(set(pairs), set(coph))
        for key, expected in coph.items():
            self.assertAlmostEqual(pairs[key], expected, delta=0.0006)
        # GTD ZR2G evidence: the old writer gave LAN-MW 2.7222; the cophenetic
        # merge distance is 0.8738 (the raw Jaccard entry is 0.9774).
        lan_mw = frozenset(("LAN", "MW"))
        self.assertAlmostEqual(pairs[lan_mw], 0.8738, places=4)
        self.assertNotAlmostEqual(pairs[lan_mw], 2.7222, places=1)

    def test_committed_tree_is_ultrametric(self):
        _, _, committed = load_committed()
        _, leaf_root = path_distances(parse_newick(committed))
        self.assertEqual(len(leaf_root), 41)
        spread = max(leaf_root.values()) - min(leaf_root.values())
        self.assertLess(spread, 0.001)

    def test_committed_tree_has_non_negative_lengths_and_41_leaves(self):
        labels, _, committed = load_committed()
        root = parse_newick(committed)
        leaves, lengths = [], []

        def walk(n):
            lengths.append(n["bl"])
            if "name" in n:
                leaves.append(n["name"])
            else:
                for ch in n["kids"]:
                    walk(ch)

        walk(root)
        self.assertEqual(sorted(leaves), sorted(labels))
        self.assertEqual(len(leaves), len(set(leaves)))
        self.assertTrue(all(length >= 0.0 for length in lengths))

    def test_topology_is_unchanged_and_mirror_is_byte_identical(self):
        # The 26-12-2026 fix changed branch lengths only; topology must stay
        # the tree the hwnorm1 consumer (PR #47) compares against.
        _, _, committed = load_committed()
        self.assertTrue(strip_lengths(committed).startswith("(PGN,"))
        self.assertTrue(strip_lengths(committed).endswith(");"))
        mirror = (REPO_ROOT / "src" / "data" / "lexicographic-structure" /
                  "sanhw1_cladogram.newick").read_text(encoding="utf-8")
        self.assertEqual(mirror, committed)


if __name__ == "__main__":
    unittest.main()
