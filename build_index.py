from pathlib import Path

root = Path(__file__).resolve().parent
source = root.parent / "HTNV.Desktop" / "Data" / "Form06TD" / "QuanLy06TD.html"
target = root / "Index.html"
html = source.read_text(encoding="utf-8")
sync = (root / "online-sync.js").read_text(encoding="utf-8")
end = html.rfind("</script>")
if end < 0 or "INITIAL_SHEETS_DATA" not in html:
    raise SystemExit("Cannot locate the 06TD app script")
html = html[:end] + "\n" + sync + "\n  " + html[end:]
target.write_text(html, encoding="utf-8")
print(f"Created {target} ({target.stat().st_size} bytes)")
