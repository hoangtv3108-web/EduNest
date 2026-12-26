"""Compare identical explicitly scoped reads on two synthetic loopback databases."""
import json
import os
from pathlib import Path
import re
import statistics
import subprocess
import sys
import tempfile


source, control, tenant, output = sys.argv[1:]
assert re.fullmatch(r"edunest_phase6_c_[a-z0-9]+", source)
assert re.fullmatch(r"edunest_phase6_control_[a-z0-9]+", control)
assert re.fullmatch(r"[0-9a-f-]{36}", tenant)
root = Path(__file__).resolve().parent
pg = Path(os.environ["PHASE6_PSQL"]).resolve().parent
out = Path(output)


def cmd(name, *items):
    exe = pg / (name + (".exe" if os.name == "nt" else ""))
    result = subprocess.run([str(exe), *map(str, items)], capture_output=True, text=True, encoding="utf-8")
    if result.returncode:
        raise RuntimeError(f"{name} failed: {result.stderr.strip()}")
    return result.stdout


def sql(database, statement, role="edunest"):
    return cmd("psql", "-XwAt", "-v", "ON_ERROR_STOP=1", "-h", "127.0.0.1", "-p", 55432,
               "-U", role, "-d", database, "-c", statement).strip()


assert sql(source, "SELECT count(*) FROM tenant") == "100"
assert sql(source, """SELECT count(*) FROM pg_class WHERE relname IN ('hoc_vien','phu_huynh')
                      AND relrowsecurity AND relforcerowsecurity""") == "2"
sql("postgres", f"CREATE DATABASE {control} OWNER edunest_owner TEMPLATE {source}")
# Only these two relations participate in the measured control workload.
sql(control, "ALTER TABLE hoc_vien DISABLE ROW LEVEL SECURITY; ALTER TABLE phu_huynh DISABLE ROW LEVEL SECURITY")

def plans(database, label):
    plan = cmd("psql", "-Xw", "-v", "tenant=" + tenant, "-h", "127.0.0.1", "-p", 55432,
               "-U", "edunest_app", "-d", database, "-f", root / "explain.sql")
    (out / f"query-plan-{label}.txt").write_text(plan, encoding="utf-8")
    proof = sql(database, f"""BEGIN READ ONLY; SET LOCAL app.tenant_id='{tenant}';
        SELECT count(*) FROM hoc_vien WHERE tenant_id='{tenant}'; COMMIT""", "edunest_app")
    assert proof.splitlines()[-2] == "100"


def benchmark(database, label, temp):
    prefix = temp / label
    common = ["-h", "127.0.0.1", "-p", "55432", "-U", "edunest_app", "-n",
              "-c", "4", "-j", "2", "-M", "prepared", "-D", "tenant=" + tenant,
              "-f", root / "student-page.pgbench"]
    cmd("pgbench", *common, "-t", "30", database)
    results = cmd("pgbench", *common, "-t", "200", "-r", "-l", "--log-prefix", prefix, database)
    elapsed = []
    for logfile in sorted(temp.glob(label + ".*")):
        for row in logfile.read_text(encoding="ascii").splitlines():
            elapsed.append(int(row.split()[2]) / 1000)
    elapsed.sort()
    assert len(elapsed) == 800
    tps = re.search(r"tps = ([\d.]+)", results)
    assert tps is not None
    return {"count": len(elapsed), "average_ms": statistics.mean(elapsed),
            "median_ms": statistics.median(elapsed), "p95_ms": elapsed[759], "tps": float(tps[1]),
            "raw_ms_sorted": elapsed, "pgbench": results}


plans(source, "rls-on")
plans(control, "rls-control")
with tempfile.TemporaryDirectory(prefix="edunest-phase6-pgbench-") as scratch:
    temp = Path(scratch)
    results = []
    for database, label in [(control, "control-1"), (source, "rls-1"), (source, "rls-2"), (control, "control-2")]:
        results.append({"label": label, **benchmark(database, label, temp)})
(out / "rls-bench.json").write_text(json.dumps(results, indent=2) + "\n", encoding="utf-8")
