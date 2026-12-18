# Bygger index.html av delarna i src/. Kör: python3 build.py
import pathlib
d = pathlib.Path(__file__).parent / "src"
r = lambda n: (d / n).read_text()
html = (r("part_head.html") + "<style>" + r("part_css1.css") + "</style>\n<style>" + r("part_css2.css") + r("part_css3.css") + "</style>\n</head>\n"
        + r("part_body.html") + "\n<script>" + r("part_tk.js") + "</script>\n<script>\nconst SNAPSHOT = " + r("snapshot.json") + ";\n" + r("part_app.js")
        + "</script>\n</body>\n</html>\n")
(pathlib.Path(__file__).parent / "index.html").write_text(html)
print("index.html", len(html))
