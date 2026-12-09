"""Bundle index.html + styles.css + app.js into one shareable file: pnwstudio-preview.html."""
from pathlib import Path

root = Path(__file__).parent
html = (root / "index.html").read_text()
css = (root / "styles.css").read_text()
js = (root / "app.js").read_text()

html = html.replace('<link rel="stylesheet" href="styles.css" />', f"<style>\n{css}</style>")
html = html.replace('<script src="app.js"></script>', f"<script>\n{js}</script>")
(root / "pnwstudio-preview.html").write_text(html)
print("wrote pnwstudio-preview.html")
