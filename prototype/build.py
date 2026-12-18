#!/usr/bin/env python3
"""Bundle src/ into one self-contained index.html."""
from pathlib import Path
root = Path(__file__).parent
src = root / "src"
css = (src / "app.css").read_text()
js = "\n".join((src / f).read_text() for f in ["icons.js", "data.js", "app.js"])
html = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#ffffff">
<title>Zirkular · prototype</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
{css}
</style>
</head>
<body>
<div id="app"></div>
<script>
{js}
</script>
</body>
</html>
"""
(root / "index.html").write_text(html)
print("wrote", root / "index.html", len(html), "bytes")
