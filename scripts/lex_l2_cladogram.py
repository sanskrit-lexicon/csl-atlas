#!/usr/bin/env python3
"""
Phase L2 — Lemma-overlap cladogram from sanhw1.

Produces:
  - data/sanhw1_distance_matrix.csv  (41x41 Jaccard distances)
  - data/sanhw1_cladogram.newick     (UPGMA tree in Newick format)
  - src/data/lexicographic-structure/sanhw1_cladogram.newick (site-facing mirror)
  - data/sanhw1_inheritance_edges.csv (top inheritance edges with directional containment)

Branch lengths are UPGMA height differences: a cluster formed by merging at
cophenetic distance d sits at height d/2, and each child edge is written as
h_parent - h_child (leaves start at height 0).  The path sum between two
leaves therefore equals their UPGMA cophenetic distance (the merge distance
d_ij).  Before GTD ZR2G (26-12-2026) the writer put d_ij/2 on BOTH children at
every merge regardless of the children's own heights, which over-summed merge
depths (LAN-MW path 2.7222 vs the 0.8738 cophenetic distance); those trees
carry correct topology but meaningless branch lengths — consumers should
recompute cophenetic distances from the matrix, never read old lengths.

`--from-matrix` re-emits the Newick tree (both copies) from the committed
`data/sanhw1_distance_matrix.csv` without needing the sanhw1 snapshot.

This is one signal of the unified inheritance score. L0 will combine
this with the convention-fingerprint cladogram + L3 forensic signals
to produce the canonical genealogy.
"""

import argparse
import collections
import csv
import os
import sys
from pathlib import Path

sys.stdout.reconfigure(encoding='utf-8')
sys.stderr.reconfigure(encoding='utf-8')

REPO_ROOT = Path(__file__).parent.parent
DATA = REPO_ROOT / "data"
SRC_MIRROR = REPO_ROOT / "src" / "data" / "lexicographic-structure"
NEWICK_NAME = "sanhw1_cladogram.newick"
MATRIX_NAME = "sanhw1_distance_matrix.csv"


def _find_sanhw1():
    """Locate the gitignored, API-regenerable sanhw1 snapshot across the repo split."""
    for p in (os.environ.get("SANHW1"),
              REPO_ROOT / "observatory" / "snapshots" / "sanhw1.txt",
              REPO_ROOT.parent / "csl-observatory" / "observatory" / "snapshots" / "sanhw1.txt"):
        if p and Path(p).exists():
            return Path(p)
    raise FileNotFoundError("sanhw1.txt not found — set $SANHW1, or place it in "
                            "observatory/snapshots/ or ../csl-observatory/observatory/snapshots/.")


def load_inventory():
    """Year + family metadata per dictionary code (data/dictionary_inventory.csv)."""
    inventory = {}
    with open(DATA / "dictionary_inventory.csv", encoding='utf-8') as f:
        for row in csv.DictReader(f):
            inventory[row['code']] = row
    return inventory


def load_lemmas(sanhw1_path):
    """Build dict_code -> set of lemmas from sanhw1.txt."""
    print(f"Loading {sanhw1_path}...")
    dict_lemmas = collections.defaultdict(set)
    with open(sanhw1_path, encoding='utf-8') as f:
        for line in f:
            if ':' not in line:
                continue
            lemma, dictstr = line.split(':', 1)
            for code in dictstr.strip().split(','):
                dict_lemmas[code.strip()].add(lemma.strip())
    print(f"  Loaded {len(dict_lemmas)} dicts, total lemma-dict pairs: {sum(len(s) for s in dict_lemmas.values()):,}")
    return dict_lemmas


def jaccard(a, b):
    if not a or not b:
        return 0.0
    return len(a & b) / len(a | b)


def load_matrix(path):
    """Read a square distance matrix CSV (`dict,<labels...>` header) -> labels, matrix."""
    with open(path, encoding='utf-8') as f:
        rows = list(csv.reader(f))
    labels = rows[0][1:]
    matrix = [[float(v) for v in row[1:]] for row in rows[1:]]
    if len(labels) != len(matrix) or any(len(row) != len(labels) for row in matrix):
        raise ValueError(f"malformed distance matrix: {path}")
    return labels, matrix


def write_newick(newick):
    """Write the Newick tree to the canonical data/ path and its src/ mirror."""
    for path in (DATA / NEWICK_NAME, SRC_MIRROR / NEWICK_NAME):
        path.parent.mkdir(parents=True, exist_ok=True)
        with open(path, 'w', encoding='utf-8') as f:
            f.write(newick + "\n")
    return DATA / NEWICK_NAME, SRC_MIRROR / NEWICK_NAME


def upgma(distance_matrix, labels):
    """Simple UPGMA implementation. Returns Newick string.

    Branch lengths are height differences, not merge depths: when clusters i
    and j merge at distance d_ij the new node sits at height h_new = d_ij/2,
    and each child edge gets h_new - h_child (leaves have height 0).  A child
    edge is only ever written once, when the child is attached.  Path sums
    between two leaves then equal the merge distance (the cophenetic
    distance) instead of accumulating every merge depth along the path
    (GTD ZR2G).  A negative difference (a linkage reversal on a non-ultrametric
    matrix) is clamped to 0.0 so the tree stays well-formed.
    """
    n = len(labels)
    # Active clusters: dict cluster_id -> (newick_string, size, height)
    clusters = {i: (labels[i], 1, 0.0) for i in range(n)}
    # Pairwise distances: dict (i,j) -> dist where i<j
    D = {}
    for i in range(n):
        for j in range(i+1, n):
            D[(i, j)] = distance_matrix[i][j]

    next_id = n
    while len(clusters) > 1:
        # Find min-dist pair
        active_keys = [k for k in D.keys() if k[0] in clusters and k[1] in clusters]
        if not active_keys:
            break
        i, j = min(active_keys, key=lambda k: D[k])
        d_ij = D[(i, j)]
        h_new = d_ij / 2.0

        # Merge i and j into new cluster at height h_new; child edges are
        # h_new - h_child (the child's own formation height).
        ni = clusters[i][1]
        nj = clusters[j][1]
        new_size = ni + nj
        branch_i = max(0.0, h_new - clusters[i][2])
        branch_j = max(0.0, h_new - clusters[j][2])
        new_newick = f"({clusters[i][0]}:{branch_i:.4f},{clusters[j][0]}:{branch_j:.4f})"
        clusters[next_id] = (new_newick, new_size, h_new)

        # Update distances: avg-linkage UPGMA
        for k in list(clusters.keys()):
            if k in (i, j, next_id):
                continue
            # New distance from cluster (i+j) to k = weighted avg
            d_ik = D.get((min(i, k), max(i, k)), 0)
            d_jk = D.get((min(j, k), max(j, k)), 0)
            new_d = (d_ik * ni + d_jk * nj) / new_size
            D[(min(next_id, k), max(next_id, k))] = new_d

        # Remove old clusters
        del clusters[i]
        del clusters[j]
        next_id += 1

    if not clusters:
        return ""
    last = list(clusters.values())[0]
    return last[0] + ";"


def main(argv=None):
    parser = argparse.ArgumentParser(description="L2 lemma-overlap distance matrix + UPGMA cladogram")
    parser.add_argument("--from-matrix", action="store_true",
                        help=f"re-emit {NEWICK_NAME} (data/ + src/ mirror) from the committed "
                             f"data/{MATRIX_NAME}; no sanhw1 snapshot is read")
    args = parser.parse_args(argv)

    if args.from_matrix:
        labels, matrix = load_matrix(DATA / MATRIX_NAME)
        newick = upgma(matrix, labels)
        wrote = write_newick(newick)
        print(f"Re-emitted {len(labels)}-leaf UPGMA tree from {DATA / MATRIX_NAME}")
        for path in wrote:
            print(f"  → {path}")
        return

    print(f"\n{'='*60}")
    print(f"L2 — Lemma cladogram from sanhw1")
    print(f"{'='*60}\n")

    sanhw1_path = _find_sanhw1()
    inventory = load_inventory()
    dict_lemmas = load_lemmas(sanhw1_path)
    dicts = sorted(dict_lemmas.keys())
    n = len(dicts)
    print(f"\nDicts to compare: {n}")

    # 1. Distance matrix (1 - Jaccard)
    print("\nBuilding distance matrix...")
    matrix = [[0.0] * n for _ in range(n)]
    for i in range(n):
        for j in range(i+1, n):
            d = 1.0 - jaccard(dict_lemmas[dicts[i]], dict_lemmas[dicts[j]])
            matrix[i][j] = d
            matrix[j][i] = d

    # Save matrix
    DATA.mkdir(parents=True, exist_ok=True)
    matrix_path = DATA / MATRIX_NAME
    with open(matrix_path, 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f)
        w.writerow(['dict'] + dicts)
        for i, code in enumerate(dicts):
            w.writerow([code] + [f'{matrix[i][j]:.4f}' for j in range(n)])
    print(f"  → {matrix_path}")

    # 2. UPGMA cladogram
    print("\nComputing UPGMA tree...")
    newick = upgma(matrix, dicts)
    for newick_path in write_newick(newick):
        print(f"  → {newick_path} ({len(newick)} chars)")

    # 3. Inheritance edges (directional containment)
    print("\nComputing inheritance edges (directional containment)...")
    edges = []
    for i, A in enumerate(dicts):
        for j, B in enumerate(dicts):
            if i == j:
                continue
            sa = dict_lemmas[A]
            sb = dict_lemmas[B]
            if not sa or not sb:
                continue
            inter = len(sa & sb)
            ca = inter / len(sa) if sa else 0
            # Year filter: A → B only plausible if year(A) <= year(B)
            year_a_str = inventory.get(A, {}).get('year', 'n/a')
            year_b_str = inventory.get(B, {}).get('year', 'n/a')
            try:
                year_a = int(year_a_str) if year_a_str != 'n/a' else None
                year_b = int(year_b_str) if year_b_str != 'n/a' else None
                temporal_ok = (year_a is None or year_b is None or year_a <= year_b)
            except (ValueError, TypeError):
                temporal_ok = True

            if ca >= 0.85:  # Only strong-containment edges
                # Inheritance reading: A (the subset, older) is SOURCE,
                # B (the superset, younger) is INHERITOR
                edges.append({
                    'source': A,           # older, smaller — the lemmas came FROM here
                    'inheritor': B,        # younger, larger — the lemmas went TO here
                    'containment': round(ca, 4),
                    'intersection': inter,
                    'source_size': len(sa),
                    'inheritor_size': len(sb),
                    'source_year': year_a_str,
                    'inheritor_year': year_b_str,
                    'temporal_plausible': temporal_ok  # source older than inheritor
                })

    edges.sort(key=lambda e: -e['containment'])
    edges_path = DATA / "sanhw1_inheritance_edges.csv"
    with open(edges_path, 'w', encoding='utf-8', newline='') as f:
        w = csv.DictWriter(f, fieldnames=['source', 'inheritor', 'containment', 'intersection',
                                          'source_size', 'inheritor_size', 'source_year',
                                          'inheritor_year', 'temporal_plausible'])
        w.writeheader()
        for e in edges:
            w.writerow(e)

    print(f"  → {edges_path} ({len(edges)} edges with ≥85% containment)")
    print()
    print("Top 25 temporally-plausible inheritance edges (source → inheritor):")
    plausible = [e for e in edges if e['temporal_plausible']]
    for e in plausible[:25]:
        print(f"  {e['source']:8s} ({e['source_year']}) → {e['inheritor']:8s} ({e['inheritor_year']}) : {e['containment']:.3f}  ({e['intersection']:>6,} shared lemmas)")

    # 4. Save tree as ASCII for quick visual
    print(f"\n=== UPGMA tree (Newick) ===")
    print(newick)

    print(f"\n{'='*60}")
    print(f"L2 COMPLETE")
    print(f"{'='*60}\n")

if __name__ == "__main__":
    main()
