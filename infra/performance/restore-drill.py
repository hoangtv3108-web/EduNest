"""Restore a previously verified synthetic backup into a fresh loopback cluster."""
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import time


ADMIN = "edunest_phase6_restore_admin"
SOURCE_PORT = 55432
DEST_PORT = 55433
PG = Path(os.environ["PHASE6_PSQL"]).resolve().parent
TEST_ROLE = "edunest_app"


def tool(name, *args, capture=False):
    executable = PG / (name + (".exe" if os.name == "nt" else ""))
    return subprocess.run([str(executable), *map(str, args)], check=True,
                          capture_output=capture, text=capture, encoding="utf-8" if capture else None).stdout


def psql(port, database, command, role="edunest", file=False):
    return tool("psql", "-XwAt", "-v", "ON_ERROR_STOP=1", "-h", "127.0.0.1", "-p", port,
                "-U", role, "-d", database, "-f" if file else "-c", command, capture=True).strip()


def verified_manifest(backup):
    expected = {"app.dump", "keycloak.dump", "roles.sql", "metadata.txt"}
    hashes = {}
    for line in (backup / "SHA256SUMS").read_text(encoding="utf-8").splitlines():
        digest, name = line.split(maxsplit=1)
        name = name.removeprefix("*")
        if name not in expected or name in hashes:
            raise ValueError("Unexpected manifest entry")
        with (backup / name).open("rb") as stream:
            if hashlib.file_digest(stream, "sha256").hexdigest() != digest:
                raise ValueError(f"Checksum mismatch for {name}")
        hashes[name] = digest
    if hashes.keys() != expected:
        raise ValueError("Incomplete backup set")
    return hashes


def fingerprint(port, database):
    query = """
        SELECT quote_ident(tablename) FROM pg_tables WHERE schemaname='public' ORDER BY tablename;
    """
    tables = psql(port, database, query).splitlines()
    result = {}
    for table in tables:
        # A sorted digest of whole rows checks contents as well as row counts.
        summary = psql(port, database, f"""
            SELECT count(*), md5(coalesce(string_agg(digest, '' ORDER BY digest),''))
            FROM (SELECT md5(to_jsonb(r)::text) AS digest FROM public.{table} r) s
        """)
        count, digest = summary.split("|")
        result[table] = {"count": int(count), "digest": digest}
    return result


def metadata(port, database):
    return psql(port, database, """
        SELECT jsonb_build_object(
          'policies', (SELECT jsonb_agg(to_jsonb(p) ORDER BY tablename,policyname)
            FROM pg_policies p WHERE schemaname='public'),
          'forced_rls', (SELECT jsonb_agg(relname ORDER BY relname)
            FROM pg_class WHERE relnamespace='public'::regnamespace AND relrowsecurity AND relforcerowsecurity),
          'constraints', (SELECT jsonb_agg(jsonb_build_array(conrelid::regclass::text,conname,convalidated,
            pg_get_constraintdef(oid)) ORDER BY conrelid::regclass::text,conname)
            FROM pg_constraint WHERE connamespace='public'::regnamespace),
          'grants', (SELECT jsonb_agg(jsonb_build_array(table_name,grantee,privilege_type)
            ORDER BY table_name,grantee,privilege_type) FROM information_schema.role_table_grants WHERE
            table_schema='public' AND grantee IN ('edunest_app','edunest_owner')),
          'default_acl', (SELECT jsonb_agg(defaclacl::text ORDER BY defaclobjtype)
            FROM pg_default_acl WHERE defaclrole='edunest_owner'::regrole),
          'database', (SELECT jsonb_build_array(datdba::regrole::text, datacl::text, datcollate, datctype)
            FROM pg_database WHERE datname=current_database()),
          'extensions', (SELECT jsonb_agg(jsonb_build_array(extname,extversion) ORDER BY extname) FROM pg_extension),
          'runtime', (SELECT jsonb_build_array(rolsuper,rolbypassrls,rolcreatedb,rolcreaterole)
            FROM pg_roles WHERE rolname='edunest_app'))""")


def verify_rls(database, accounts_path, expected):
    tenants = [item["tenant"] for item in json.loads(accounts_path.read_text(encoding="utf-8"))]
    if len(tenants) < 2 or any(not re.fullmatch(r"[0-9a-f-]{36}", tenant) for tenant in tenants):
        raise ValueError("Two synthetic tenants required")
    result = psql(DEST_PORT, database, f"""
        BEGIN READ ONLY;
        SELECT count(*) FROM hoc_vien;
        SET LOCAL app.tenant_id='{tenants[0]}';
        SELECT count(*) FROM hoc_vien;
        SELECT count(*) FROM hoc_vien WHERE tenant_id='{tenants[1]}';
        COMMIT;
        SELECT count(*) FROM hoc_vien;
    """, TEST_ROLE)
    counts = [int(line) for line in result.splitlines() if line.isdecimal()]
    if counts != [0, expected, 0, 0]:
        raise RuntimeError(f"RLS counts diverged: {counts}")
    return counts


def tenant_totals(port, database):
    summary = psql(port, database, """
        WITH roster AS (SELECT tenant_id, count(*) AS students FROM hoc_vien GROUP BY tenant_id),
        billing AS (SELECT tenant_id, count(*) AS invoices,
                    count(*) FILTER (WHERE trang_thai='DA_THANH_TOAN') AS paid_count,
                    sum(so_tien) FILTER (WHERE trang_thai='DA_THANH_TOAN') AS paid_vnd,
                    sum(so_tien) FILTER (WHERE trang_thai='CHUA_THANH_TOAN') AS unpaid_vnd
                    FROM hoa_don_hoc_phi GROUP BY tenant_id)
        SELECT jsonb_build_object('tenants',count(*),'min_students',min(students),'max_students',max(students),
            'invoices',sum(invoices),'payments',sum(paid_count),'paid_vnd',sum(paid_vnd),'unpaid_vnd',sum(unpaid_vnd),
            'by_tenant_digest',md5(coalesce(string_agg(to_jsonb(billing)::text || students, '' ORDER BY tenant_id),'')))
        FROM roster JOIN billing USING (tenant_id)
    """)
    return json.loads(summary)


def main():
    backup = Path(sys.argv[1]).resolve(strict=True)
    output = Path(sys.argv[2])
    after_restore = sys.argv[3:]
    source_app = os.environ["PHASE6_DB"]
    source_iam = os.environ["PHASE6_IDENTITY_DB"]
    assert re.fullmatch(r"edunest_phase6_[abcd]_[a-z0-9]+", source_app)
    assert re.fullmatch(r"edunest_phase6_kc_[a-z0-9]+", source_iam)
    manifests = verified_manifest(backup)
    backup_metadata = dict(line.split("=", 1) for line in (backup / "metadata.txt").read_text().splitlines())
    assert backup_metadata["app_database"] == source_app and backup_metadata["identity_database"] == source_iam
    original = fingerprint(SOURCE_PORT, source_app)
    identities = fingerprint(SOURCE_PORT, source_iam)
    controls = metadata(SOURCE_PORT, source_app)
    original_totals = tenant_totals(SOURCE_PORT, source_app)
    if not original.get("hoc_vien", {}).get("count") or not identities.get("user_entity", {}).get("count"):
        raise RuntimeError("Missing business or identity fixture data")
    cluster = Path(tempfile.mkdtemp(prefix="edunest-phase6-restore-"))
    total = time.monotonic()
    tool("initdb", "-D", cluster, "-U", ADMIN, "--auth=trust", "--encoding=UTF8", "--no-instructions")
    tool("pg_ctl", "-D", cluster, "-l", cluster / "server.log", "-o", "-h 127.0.0.1 -p 55433", "-w", "start")
    try:
        assert psql(DEST_PORT, "postgres", "SELECT current_user", ADMIN) == ADMIN
        start = time.monotonic()
        psql(DEST_PORT, "postgres", backup / "roles.sql", ADMIN, file=True)
        for archive in ["app.dump", "keycloak.dump"]:
            tool("pg_restore", "-w", "-h", "127.0.0.1", "-p", DEST_PORT, "-U", ADMIN,
                 "--create", "--exit-on-error", "--dbname", "postgres", backup / archive)
        restore_seconds = time.monotonic() - start
        restored = fingerprint(DEST_PORT, source_app)
        restored_identities = fingerprint(DEST_PORT, source_iam)
        assert restored == original and restored_identities == identities
        assert controls == metadata(DEST_PORT, source_app)
        assert original_totals == tenant_totals(DEST_PORT, source_app)
        assert psql(DEST_PORT, source_app, """
            SELECT (rolsuper OR rolbypassrls OR rolcreatedb OR rolcreaterole)::text
            FROM pg_roles WHERE rolname=current_user
        """, TEST_ROLE) == "false"
        rls = verify_rls(source_app, Path(os.environ["PHASE6_ACCOUNTS"]), int(os.environ.get("PHASE6_STUDENTS", "100")))
        validation_seconds = time.monotonic() - total
        if after_restore:
            env = dict(os.environ, PHASE6_DB=source_app, PHASE6_DB_PORT=str(DEST_PORT), PHASE6_MODE="restore",
                       KC_DB_URL=f"jdbc:postgresql://127.0.0.1:{DEST_PORT}/{source_iam}",
                       NOTIFICATION_ENABLED="false", NOTIFICATION_SCHEDULER_ENABLED="false",
                       SMS_ENABLED="false", EMAIL_FALLBACK_ENABLED="false")
            subprocess.run(after_restore, env=env, check=True, timeout=450)
        result = {
            "verified_files": {name: {"sha256": digest, "bytes": (backup / name).stat().st_size}
                               for name, digest in manifests.items()},
            "backup_started_utc": backup_metadata["started_utc"], "backup_finished_utc": backup_metadata["finished_utc"],
            "same_business_data_and_counts": True, "same_identity_data_and_counts": True,
            "same_RLS_policies_constraints_grants_extensions": True,
            "business_counts": {table: item["count"] for table, item in restored.items()},
            "matching_tenant_totals": original_totals,
            "identity_counts": {table: restored_identities[table]["count"] for table in
                                ["realm", "client", "user_entity", "credential", "protocol_mapper"]},
            "RLS_no_context_own_other_after_commit": rls,
            "restore_seconds_roles_and_databases": restore_seconds,
            "validation_seconds_including_cluster_setup": validation_seconds,
            "application_smoke_executed": bool(after_restore),
            "elapsed_seconds": time.monotonic() - total,
        }
        output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(json.dumps(result, ensure_ascii=False))
    finally:
        tool("pg_ctl", "-D", cluster, "-m", "fast", "-w", "stop")


if __name__ == "__main__":
    main()
