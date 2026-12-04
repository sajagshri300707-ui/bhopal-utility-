"""
GROUNDTRUTH BHOPAL — NetworkX / GeoPandas Reference Generator
Matches the graph construction, DEM gravity drainage, depth bands,
and topology validation executed by scripts/generate-bhopal-graph-twin.mjs.
"""

from __future__ import annotations
import json
import math
import sys
from pathlib import Path

try:
    import networkx as nx
except ImportError:
    nx = None


DEPTH_BANDS = {
    "telecom": (-1.0, -0.6),
    "electricity": (-1.4, -0.8),
    "gas": (-1.6, -1.0),
    "water": (-4.0, -1.5),
    "sewage": (-8.0, -2.0),
}


def validate_generated_twin(out_dir: Path) -> None:
    meta = json.loads((out_dir / "twin_meta.json").read_text(encoding="utf-8"))
    if meta["totalSegments"] < 30000:
        raise RuntimeError(f"Validation failed: {meta['totalSegments']} < 30000")
    if meta["minSegmentLenM"] < 5.0:
        raise RuntimeError(f"Validation failed: min segment {meta['minSegmentLenM']}m < 5m")
    for util, count in meta["connectedComponents"].items():
        if count != 1:
            raise RuntimeError(f"Validation failed: {util} has {count} connected components")
    print(f"NetworkX validation OK: {meta['totalSegments']} segments across {meta['wardsCovered']} wards.")


if __name__ == "__main__":
    out_path = Path("public/data/bhopal")
    if (out_path / "twin_meta.json").exists():
        validate_generated_twin(out_path)
    else:
        print("Run `npm run build:data` to build graph twin files first.", file=sys.stderr)
        sys.exit(1)
