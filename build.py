"""Build the static preview and render article rows from the editorial JSON."""
from html import escape
from pathlib import Path
from urllib.parse import urlsplit
import json
import shutil

root = Path(__file__).resolve().parent
output = root / "dist"
output.mkdir(exist_ok=True)
rows = []
for post in json.loads((root / "data/posts.json").read_text()):
    title, date, category = (escape(post[key]) for key in ("title", "date", "category"))
    url = post["href"]
    if url:
        parts = urlsplit(url)
        if parts.scheme != "https" or parts.hostname != "mp.weixin.qq.com":
            raise ValueError(f"Invalid WeChat URL for {title}")
        opening = f'<a class="post" href="{escape(url, quote=True)}" target="_blank" rel="noopener">'
        ending = '<span class="ar" aria-hidden="true">↗</span></a>'
    else:
        opening = '<div class="post" title="公众号原文链接待补充">'
        ending = '<span class="ar" aria-label="链接待补">—</span></div>'
    rows.append(f'{opening}<span class="d">{date}</span><span class="pt">{title}</span>'
                f'<span class="pc">{category}</span>{ending}')

index = root / "index.html"
before, rest = index.read_text().split("<!-- posts:start -->")
_, after = rest.split("<!-- posts:end -->")
html = before + "<!-- posts:start -->\n" + "\n".join(rows) + "\n<!-- posts:end -->" + after
index.write_text(html)
for name in ("index.html", "style.css", "app.js", "chat.js", "content.js", "resume.pdf"):
    shutil.copy2(root / name, output / name)
for directory in ("data", "work", "demo", "shared", "jerry"):
    shutil.copytree(root / directory, output / directory, dirs_exist_ok=True)
print(f"Built {len(rows)} article rows and three case pages in {output}")
