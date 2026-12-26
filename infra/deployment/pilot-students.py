"""Write a synthetic pilot workbook to stdout."""

import io
import sys
import zipfile
from pathlib import Path


row_count = int(sys.argv[1]) if len(sys.argv) > 1 else 250
if not 1 <= row_count <= 10_001:
    raise ValueError("Expected a pilot fixture with up to 10,001 rows")
batch = "regular" if row_count == 250 else "boundary"
if len(sys.argv) > 2:
    batch = sys.argv[2]
    if batch not in {"precloud", "precloud-timeout"}:
        raise ValueError("Unknown additional pilot fixture")
phone_prefix = {"regular": "00000", "boundary": "00001", "precloud": "00002", "precloud-timeout": "00003"}[batch]

with zipfile.ZipFile(Path("frontend/public/mau-hoc-vien.xlsx")) as template:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as generated:
        for member in template.infolist():
            name = member.filename
            content = template.read(name)
            if name == "xl/worksheets/sheet1.xml":
                rows = []
                for index in range(2, row_count + 2):
                    fields = {
                        "A": f"Fixture Parent {batch} {index}",
                        "B": f"{phone_prefix}{index:05}",
                        "D": f"Pilot 1 student import {batch} {index}",
                        "E": "20/02/2012",
                    }
                    cells = "".join(
                        f'<c r="{column}{index}" t="inlineStr"><is><t>{value}</t></is></c>'
                        for column, value in fields.items()
                    )
                    rows.append(f'<row r="{index}">{cells}</row>')
                content = content.replace(b"</sheetData>", ("".join(rows) + "</sheetData>").encode())
            generated.writestr(member, content, compress_type=zipfile.ZIP_DEFLATED)
    sys.stdout.buffer.write(buffer.getvalue())
