"""Summarize whole-guest samples from collect-vm-2gb.sh without adding cgroup RAM."""

import csv
import json
import re
import statistics
import sys
from pathlib import Path


def summarize(phase):
    with (phase / "memory.tsv").open(encoding="utf-8", newline="") as stream:
        rows = list(csv.DictReader(stream, delimiter="\t"))
    if not rows:
        return {"samples": 0}

    used = [(int(row["mem_total_kib"]) - int(row["mem_available_kib"])) / 1024 for row in rows]
    available = [int(row["mem_available_kib"]) / 1024 for row in rows]
    swap = [(int(row["swap_total_kib"]) - int(row["swap_free_kib"])) / 1024 for row in rows]
    counters = (phase / "host-counters.log").read_text(encoding="utf-8")

    def delta(name):
        values = [int(x) for x in re.findall(rf"^{name} (\d+)$", counters, re.M)]
        return values[-1] - values[0] if len(values) > 1 else None

    cpus = [[int(value) for value in row.split()[:8]]
            for row in re.findall(r"^cpu\s+([0-9 ]+)$", counters, re.M)]
    percentages = []
    for left, right in zip(cpus, cpus[1:]):
        ticks = [b - a for a, b in zip(left, right)]
        total = sum(ticks)
        if total > 0:
            percentages.append(100 * (total - ticks[3] - ticks[4]) / total)
    disk = [[int(value) for value in row.split()]
            for row in re.findall(r"^\s*\d+\s+\d+\s+vda\s+([0-9 ]+)$", counters, re.M)]
    io = {"vda_read_bytes": (disk[-1][2] - disk[0][2]) * 512,
          "vda_written_bytes": (disk[-1][6] - disk[0][6]) * 512} if len(disk) > 1 else {}
    return {
        "samples": len(rows),
        "first_utc": rows[0]["utc"],
        "last_utc": rows[-1]["utc"],
        "mem_total_mib": round(int(rows[0]["mem_total_kib"]) / 1024, 2),
        "used_median_mib": round(statistics.median(used), 2),
        "used_peak_mib": round(max(used), 2),
        "minimum_mem_available_mib": round(min(available), 2),
        "swap_peak_mib": round(max(swap), 2),
        "swap_in_pages": delta("pswpin"),
        "swap_out_pages": delta("pswpout"),
        "oom_kills": delta("oom_kill"),
        "cpu_mean_percent": round(statistics.mean(percentages), 2) if percentages else None,
        "cpu_peak_percent": round(max(percentages), 2) if percentages else None,
        **io,
    }


if __name__ == "__main__":
    root = Path(sys.argv[1])
    phases = sorted(path for path in root.iterdir() if (path / "memory.tsv").is_file())
    print(json.dumps({path.name: summarize(path) for path in phases}, indent=2))
