"""Bundle index.html + styles.css + app.js into one shareable file: pnwstudio-preview.html."""
import re
from pathlib import Path

root = Path(__file__).parent
html = (root / "index.html").read_text()
css = (root / "styles.css").read_text()
js = (root / "app.js").read_text()

# Asset links carry a ?v= cache-busting tag; bump it in index.html when styles.css or app.js change.
html = re.sub(r'<link rel="stylesheet" href="styles\.css(\?v=\w+)?" />', lambda m: f"<style>\n{css}</style>", html)
html = re.sub(r'<script src="app\.js(\?v=\w+)?"></script>', lambda m: f"<script>\n{js}</script>", html)
(root / "pnwstudio-preview.html").write_text(html)
print("wrote pnwstudio-preview.html")
