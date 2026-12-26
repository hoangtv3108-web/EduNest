"""Seed additional synthetic database sizes on the benchmark loopback cluster."""
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
from uuid import NAMESPACE_URL, uuid5


pg = Path(os.environ["PHASE6_PSQL"]).resolve().parent
source = os.environ["PHASE6_DB"]
output = Path(sys.argv[1])
if not source.startswith("edunest_phase6_c_") or not source.replace("_", "").isalnum():
    raise ValueError("Synthetic reference database required")
conn = ["-h", "127.0.0.1", "-p", "55432", "-U", "edunest"]


def tool(name, *args, capture=False):
    filename = pg / (name + (".exe" if os.name == "nt" else ""))
    return subprocess.run([str(filename), *map(str, args)], check=True, capture_output=capture,
                          text=True, encoding="utf-8").stdout


result = {}
with tempfile.TemporaryDirectory(prefix="edunest-phase6-schema-") as scratch:
    schema = Path(scratch) / "schema.dump"
    tool("pg_dump", *conn, "-wFc", "--schema-only", "-d", source, "-f", schema)
    for label, centers, size in [("a", 1, 100), ("b", 10, 100), ("d", 100, 200)]:
        database = f"edunest_phase6_{label}_scale1207"
        tool("psql", *conn, "-Xw", "-v", "ON_ERROR_STOP=1", "-d", "postgres",
             "-c", f"CREATE DATABASE {database} OWNER edunest_owner")
        tool("pg_restore", *conn, "-w", "--exit-on-error", "--single-transaction", "-d", database, schema)
        params = ["-v", f"tenants={centers}", "-v", f"students={size}"]
        for n in range(1, 5):
            params.extend(["-v", f"tenant{n}={uuid5(NAMESPACE_URL, f'edunest/phase6/{label}/{n}')}"])
        tool("psql", *conn, "-Xw", "-d", database, *params, "-f", "infra/performance/seed.sql")
        command = """SELECT json_build_object('tenants',(SELECT count(*) FROM tenant),
            'students',(SELECT count(*) FROM hoc_vien), 'parents',(SELECT count(*) FROM phu_huynh),
            'classes',(SELECT count(*) FROM lop), 'lessons',(SELECT count(*) FROM buoi_hoc),
            'attendance',(SELECT count(*) FROM diem_danh), 'enrollments',(SELECT count(*) FROM ghi_danh),
            'invoices',(SELECT count(*) FROM hoa_don_hoc_phi), 'audit',(SELECT count(*) FROM nhat_ky_kiem_toan),
            'events',(SELECT count(*) FROM sms_reminder_event), 'attempts',(SELECT count(*) FROM sms_reminder_attempt),
            'database_bytes',pg_database_size(current_database()))"""
        counts = tool("psql", *conn, "-XwAt", "-d", database, "-c", command, capture=True).strip()
        result[label.upper()] = json.loads(counts)
output.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
