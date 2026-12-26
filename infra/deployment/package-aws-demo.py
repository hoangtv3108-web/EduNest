"""Build a small pilot archive using the already verified frontend image tar."""

import gzip
import hashlib
import io
import pathlib
import tarfile

ROOT = pathlib.Path(__file__).resolve().parents[2]
RELEASE = ROOT / "backups/release-pilot"
FILES = {
    "docker-compose.prod.yml", "infra/deployment/compose.2gb.yml",
    "infra/deployment/compose.2gb-production.yml", "infra/deployment/compose.aws-demo.yml",
    "infra/deployment/aws-demo.sh", "infra/deployment/aws-demo-probe.py", "infra/deployment/aws-demo-images.txt",
    "infra/deployment/provision-keycloak.sh", "infra/caddy/Caddyfile", "infra/caddy/Caddyfile.aws-demo",
    "infra/keycloak-prod/edunest-realm.prod.json", "infra/backup/backup.sh",
}
for directory in ("db/init-prod", "infra/keycloak-theme/edunest"):
    FILES.update(p.relative_to(ROOT).as_posix() for p in (ROOT / directory).rglob("*") if p.is_file())

frontend = RELEASE / "edunest-frontend-amd64.tar"
archive = RELEASE / "edunest-demo-config-20261212.tar.gz"
with archive.open("wb") as raw, gzip.GzipFile(filename="", mode="wb", fileobj=raw, compresslevel=3, mtime=0) as zipped, tarfile.open(fileobj=zipped, mode="w") as package:
    for name in sorted(FILES):
        path = ROOT / name
        if path.is_symlink():
            raise ValueError(f"Unexpected symlink: {name}")
        data = path.read_bytes()
        if path.suffix in {".sh", ".py", ".txt", ".yml", ".json", ".properties", ".css", ".aws-demo"} or path.name == "Caddyfile":
            data = data.replace(b"\r\n", b"\n")
        info = tarfile.TarInfo(name)
        info.size = len(data)
        info.mode = 0o755 if name.endswith(".sh") else 0o644
        package.addfile(info, io.BytesIO(data))
    package.add(frontend, arcname=frontend.name)
with tarfile.open(archive) as package:
    assert {member.name for member in package} == FILES | {frontend.name}
    assert all(member.isfile() for member in package)
with archive.open("rb") as stream:
    checksum = hashlib.file_digest(stream, "sha256").hexdigest()
archive.with_suffix(archive.suffix + ".sha256").write_text(f"{checksum}  {archive.name}\n", encoding="ascii")
print(archive, archive.stat().st_size, checksum)
