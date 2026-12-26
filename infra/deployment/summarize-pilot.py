"""Summarize a single run-2gb-lab.ps1 evidence directory."""

import csv
import json
import re
import statistics
import sys
from collections import defaultdict, deque
from datetime import datetime
from pathlib import Path


def instant(value):
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def mib(value):
    return round(value / 1048576, 2)


def resources(log, path):
    labels = {}
    for container, name in re.findall(r"^([0-9a-f]{64}) /([\w-]+)", log, re.M):
        labels[container] = re.sub(r"^edunest-phase7a1-[0-9a-f]+-(.+?)-1$", r"\1", name)
    idle_start = instant(re.search(r"^idle_start_utc=(.+)", log, re.M)[1])
    idle_end = instant(re.search(r"^idle_end_utc=(.+)", log, re.M)[1])
    groups = defaultdict(list)
    with path.open(encoding="utf-8-sig", newline="") as stream:
        for row in csv.DictReader(stream, delimiter="\t"):
            groups[row["scope"]].append((
                instant(row["utc"]), int(row["memory_bytes"]), int(row["peak_bytes"]),
                int(row["cpu_usec"]), int(row["swap_bytes"]), int(row["oom_kills"]),
            ))
    result = {}
    for scope, samples in groups.items():
        label = "application_cgroup" if scope.startswith("edunest-phase7a1-") else labels.get(scope, scope)
        idle = [sample[1] for sample in samples if idle_start <= sample[0] <= idle_end]
        startup = [sample[2] for sample in samples if sample[0] <= idle_start]
        cpu = []
        window = deque()
        for sample in samples:
            window.append(sample)
            while len(window) > 1 and (sample[0] - window[1][0]).total_seconds() >= 10:
                window.popleft()
            elapsed = (sample[0] - window[0][0]).total_seconds()
            if elapsed >= 10:
                cpu.append((sample[3] - window[0][3]) / elapsed / 10_000)
        result[label] = {
            "idle_median_mib": mib(statistics.median(idle)) if idle else None,
            "startup_peak_mib": mib(max(startup)) if startup else None,
            "peak_mib": mib(max(sample[2] for sample in samples)),
            "peak_cpu_one_core_percent_over_10s": round(max(cpu), 2) if cpu else None,
            "peak_swap_mib": mib(max(sample[4] for sample in samples)),
            "oom_kills_observed": max(sample[5] for sample in samples),
        }
    return result


def main():
    directory = Path(sys.argv[1])
    log = (directory / "lab.log").read_text(encoding="utf-8-sig")
    rows = [json.loads(line) for line in log.splitlines() if line.startswith('{"vus":')]
    backups = [json.loads(line) for line in log.splitlines() if line.startswith('{"backup":')]
    stress = [row for row in rows if row.get("excelRows", 0) > 250]
    soak = [row for row in rows if row["seconds"] != 20 and row not in stress]
    excel = [json.loads(line) for line in log.splitlines() if line.startswith(
        ('{"excelRequestedRows":', '{"excelOverLimitRows":', '{"excelRows":'),
    )]
    final_excel = next((json.loads(line.removeprefix("EXCEL_FINAL ")) for line in log.splitlines()
                        if line.startswith("EXCEL_FINAL ")), None)
    memory = resources(log, directory / "resources.tsv")
    peaks = re.findall(r"^(\d+)\nlow \d+$", log, re.M)
    if peaks:
        memory["application_cgroup"]["startup_peak_mib"] = mib(int(peaks[0]))
        memory["application_cgroup"]["peak_mib"] = max(
            memory["application_cgroup"]["peak_mib"], mib(int(peaks[-1])),
        )
    results = {
        "backend_ready_seconds": float(re.search(r"^backend_ready_seconds=(.+)", log, re.M)[1]),
        "resources": memory,
        "ramp": [row for row in rows if row["seconds"] == 20],
        "excel_stress": stress,
        "excel_uploads": excel,
        "excel_final_database": final_excel,
        "soak": {
            "seconds": sum(row["seconds"] for row in soak),
            "requests": sum(row["requests"] for row in soak),
            "student_requests": sum(row["studentRequests"] for row in soak),
            "errors": sum(sum(row["errors"].values()) for row in soak),
            "max_window_p95_ms": max((row["studentP95Ms"] for row in soak), default=None),
        },
        "container_outcomes": re.findall(r"^/edunest-phase7a1-.* oom=.*$", log, re.M),
        "backup": backups[-1] if backups else None,
        "logout": "PASS: OIDC session logout" in log,
    }
    print(json.dumps(results, indent=2))


if __name__ == "__main__":
    main()
