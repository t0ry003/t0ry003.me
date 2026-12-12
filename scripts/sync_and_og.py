#!/usr/bin/env python3
"""
Auto-sync GitHub repository stats, update static crawler meta tags from data/profile.json,
and dynamically render modern 1200x630 Open Graph preview PNGs for every public page.

Zero external Python dependencies (stdlib only) + headless Chrome/Chromium.
Works identically on macOS locally and GitHub Actions (ubuntu-latest).
"""

from __future__ import annotations

import base64
import datetime as dt
import html
import json
import math
import os
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PROFILE_PATH = ROOT / "data" / "profile.json"
PLAYLISTS_PATH = ROOT / "linktree" / "spotify" / "playlists.json"
SKY_CATALOG_PATH = ROOT / "linktree" / "nightsky" / "data" / "sky-catalog.json"
AVATAR_PATH = ROOT / "assets" / "images" / "avatar@2x.png"
OG_DIR = ROOT / "assets" / "images" / "og"
LEGACY_OG_PATH = ROOT / "assets" / "images" / "og-media.png"

GITHUB_USER = "t0ry003"


def find_chrome() -> str:
    candidates = [
        os.environ.get("CHROME_BIN", ""),
        shutil.which("google-chrome") or "",
        shutil.which("google-chrome-stable") or "",
        shutil.which("chromium") or "",
        shutil.which("chromium-browser") or "",
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        "/Applications/Chromium.app/Contents/MacOS/Chromium",
    ]
    for c in candidates:
        if c and Path(c).exists():
            return c
    raise RuntimeError("No Chrome/Chromium binary found for OG image rendering.")


def fetch_github_repos() -> tuple[dict[str, dict], int]:
    """Fetch public repos for GITHUB_USER. Returns (name_lower -> repo, total_stars)."""
    url = f"https://api.github.com/users/{GITHUB_USER}/repos?per_page=100"
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "t0ry003-me-auto-sync",
    }
    token = os.environ.get("GITHUB_TOKEN")
    if token:
        headers["Authorization"] = f"Bearer {token}"

    try:
        req = urllib.request.Request(url, headers=headers)
        with urllib.request.urlopen(req, timeout=12) as resp:
            repos = json.loads(resp.read().decode("utf-8"))
        by_name = {r["name"].lower(): r for r in repos if isinstance(r, dict) and "name" in r}
        total_stars = sum(int(r.get("stargazers_count", 0)) for r in repos if isinstance(r, dict))
        return by_name, total_stars
    except Exception as exc:
        print(f"[sync] Warning: could not fetch GitHub repos ({exc}); keeping existing data.")
        return {}, 0


def sync_profile_stars(profile: dict, repos_by_name: dict[str, dict]) -> bool:
    """Update star badges in profile.json if GitHub star counts changed."""
    if not repos_by_name:
        return False
    changed = False
    for proj in profile.get("projects", []):
        url = proj.get("url", "")
        m = re.search(rf"github\.com/{GITHUB_USER}/([^/?#]+)", url, re.IGNORECASE)
        if not m:
            continue
        repo = repos_by_name.get(m.group(1).lower())
        if not repo:
            continue
        stars = int(repo.get("stargazers_count", 0))
        badge = proj.get("badge", "")
        if "★" in badge and stars > 0:
            new_badge = f"{stars} ★ GitHub"
            if new_badge != badge:
                proj["badge"] = new_badge
                changed = True
    return changed


def truncate_words(text: str, max_len: int) -> str:
    """Truncate text cleanly on a word boundary without trailing punctuation."""
    s = re.sub(r"\s+", " ", (text or "").strip())
    if len(s) <= max_len:
        return s
    cut = s[: max_len - 1].rsplit(" ", 1)[0]
    cut = cut.rstrip(" ,;:-–—·")
    return f"{cut}…"


def _replace_meta(txt: str, attr: str, name: str, value: str) -> str:
    escaped = html.escape(value, quote=True)
    pattern = rf'(<meta\s+{attr}="{re.escape(name)}"\s+content=")[^"]*(")'
    return re.sub(pattern, lambda m: f"{m.group(1)}{escaped}{m.group(2)}", txt, count=1, flags=re.S)


def update_static_meta_tags(profile: dict, playlists: list[dict]) -> None:
    """Keep crawler-visible titles, descriptions, Twitter/OG tags, and JSON-LD in sync."""
    ident = profile.get("identity", {})
    name = ident.get("name", "Rareș Cristian")
    full_name = ident.get("fullName", "Rareș-Cristian Olteanu")
    role = ident.get("roleHeadline", "CAD Software Engineer & AI Harness Engineer.").rstrip(".")
    lead = ident.get("heroLead", "")
    lt_bio = ident.get("linktreeBio", "")
    company = ident.get("company", "Marvell Technology")
    short_role = ident.get("shortRole", "CAD Software Engineer")

    # 1. Main Portfolio index.html
    index_path = ROOT / "index.html"
    if index_path.exists():
        txt = index_path.read_text(encoding="utf-8")
        full_title = f"{name} — {role}"
        desc = truncate_words(f"{role}. {lead}", 162)
        txt = re.sub(r"<title>.*?</title>", f"<title>{html.escape(full_title)}</title>", txt, count=1, flags=re.S)
        txt = _replace_meta(txt, "name", "description", desc)
        txt = _replace_meta(txt, "property", "og:title", full_title)
        txt = _replace_meta(txt, "property", "og:description", desc)
        txt = _replace_meta(txt, "name", "twitter:title", full_title)
        txt = _replace_meta(txt, "name", "twitter:description", desc)
        # Keep JSON-LD Person jobTitle & description synced if present
        full_ld_desc = f"{role}. {lead}".strip()
        def _sync_jsonld(m: re.Match) -> str:
            try:
                data = json.loads(m.group(2))
                for node in data.get("@graph", [data]):
                    if node.get("@type") == "Person":
                        node["name"] = name
                        node["alternateName"] = [full_name, ident.get("handle", "t0ry003")]
                        node["jobTitle"] = f"{short_role} & AI Harness Engineer"
                        node["description"] = full_ld_desc
                        if isinstance(node.get("worksFor"), dict):
                            node["worksFor"]["name"] = company
                    elif node.get("@type") == "WebSite":
                        node["name"] = full_title
                        node["description"] = full_ld_desc
                return m.group(1) + "\n" + json.dumps(data, indent=2, ensure_ascii=False) + "\n    " + m.group(3)
            except Exception:
                return m.group(0)
        txt = re.sub(
            r'(<script type="application/ld\+json">)(.*?)(</script>)',
            _sync_jsonld,
            txt,
            count=1,
            flags=re.S,
        )
        index_path.write_text(txt, encoding="utf-8")

    # 2. Linktree index.html
    lt_path = ROOT / "linktree" / "index.html"
    if lt_path.exists():
        txt = lt_path.read_text(encoding="utf-8")
        lt_title = f"{name} — Links"
        lt_desc = truncate_words(f"{role} · {lt_bio}", 162)
        txt = re.sub(r"<title>.*?</title>", f"<title>{html.escape(lt_title)}</title>", txt, count=1, flags=re.S)
        txt = _replace_meta(txt, "name", "description", lt_desc)
        txt = _replace_meta(txt, "property", "og:title", lt_title)
        txt = _replace_meta(txt, "property", "og:description", lt_desc)
        txt = _replace_meta(txt, "name", "twitter:title", lt_title)
        txt = _replace_meta(txt, "name", "twitter:description", lt_desc)
        lt_path.write_text(txt, encoding="utf-8")

    # 3. Spotify Playlists index.html
    sp_path = ROOT / "linktree" / "spotify" / "index.html"
    if sp_path.exists():
        txt = sp_path.read_text(encoding="utf-8")
        sp_title = f"{name} — Spotify Playlists"
        sp_desc = truncate_words(
            f"{len(playlists)} curated Spotify playlists by {name} (@{ident.get('handle', 't0ry003')}) — listen inline, rate tracks, or quickly add your own.",
            162,
        )
        txt = re.sub(r"<title>.*?</title>", f"<title>{html.escape(sp_title)}</title>", txt, count=1, flags=re.S)
        txt = _replace_meta(txt, "name", "description", sp_desc)
        txt = _replace_meta(txt, "property", "og:title", sp_title)
        txt = _replace_meta(txt, "property", "og:description", sp_desc)
        txt = _replace_meta(txt, "name", "twitter:title", sp_title)
        txt = _replace_meta(txt, "name", "twitter:description", sp_desc)
        sp_path.write_text(txt, encoding="utf-8")

    # 4. Memento Mori index.html
    mm_path = ROOT / "linktree" / "mementomori" / "index.html"
    if mm_path.exists():
        bday = dt.date(2003, 12, 28)
        day_diff = max(0, (dt.date.today() - bday).days)
        lived = (day_diff // 365) * 52 + min(51, (day_diff % 365) // 7)
        pct = min(100.0, (lived / (75 * 52)) * 100.0)
        mm_desc = f"Interactive life-in-weeks calendar ({lived:,} weeks lived · {pct:.1f}% of a 75-year horizon) with Dark & Light A4 vector PDF poster exports."
        txt = mm_path.read_text(encoding="utf-8")
        txt = _replace_meta(txt, "name", "description", mm_desc)
        txt = _replace_meta(txt, "property", "og:description", mm_desc)
        txt = _replace_meta(txt, "name", "twitter:description", mm_desc)
        mm_path.write_text(txt, encoding="utf-8")

    # 5. Night Sky Studio index.html
    ns_path = ROOT / "linktree" / "nightsky" / "index.html"
    if ns_path.exists():
        ns = profile.get("nightsky", {})
        loc = ns.get("locationLabel", "Pitești, Romania").title()
        ns_desc = truncate_words(
            f"Astronomically accurate star map studio (default: {loc}) — 5,044 stars, IAU precession, live planets, Moon phase, Milky Way & A3/A4 vector PDF.",
            165,
        )
        txt = ns_path.read_text(encoding="utf-8")
        txt = _replace_meta(txt, "name", "description", ns_desc)
        txt = _replace_meta(txt, "property", "og:description", ns_desc)
        txt = _replace_meta(txt, "name", "twitter:description", ns_desc)
        ns_path.write_text(txt, encoding="utf-8")


def avatar_data_uri() -> str:
    if not AVATAR_PATH.exists():
        return ""
    b64 = base64.b64encode(AVATAR_PATH.read_bytes()).decode("ascii")
    return f"data:image/png;base64,{b64}"


def base_og_shell(body_html: str, extra_css: str = "") -> str:
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<style>
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  html, body {{
    width: 1200px;
    height: 630px;
    overflow: hidden;
    background: #09090b;
    color: #fafafa;
    font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    -webkit-font-smoothing: antialiased;
  }}
  .mono {{ font-family: "JetBrains Mono", "SF Mono", Menlo, Consolas, monospace; }}
  .canvas {{
    position: relative;
    width: 1200px;
    height: 630px;
    padding: 54px 64px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    background:
      radial-gradient(640px 380px at 14% 0%, rgba(56, 189, 248, 0.14), transparent 70%),
      radial-gradient(580px 360px at 88% 12%, rgba(129, 140, 248, 0.13), transparent 70%),
      #09090b;
  }}
  .frame-border {{
    position: absolute;
    inset: 18px;
    border-radius: 22px;
    border: 1px solid rgba(255, 255, 255, 0.085);
    pointer-events: none;
  }}
  .pill {{
    display: inline-flex;
    align-items: center;
    gap: 10px;
    padding: 8px 16px;
    border-radius: 999px;
    border: 1px solid rgba(255,255,255,0.12);
    background: rgba(17,17,20,0.85);
    font-size: 16px;
    font-weight: 500;
    color: #d4d4d8;
    width: fit-content;
  }}
  .dot {{ width: 9px; height: 9px; border-radius: 50%; background: #34d399; box-shadow: 0 0 0 4px rgba(52,211,153,0.2); }}
  .gradient-text {{
    background: linear-gradient(95deg, #38bdf8, #818cf8);
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
  }}
  .footer-bar {{
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-top: 20px;
    border-top: 1px solid rgba(255,255,255,0.09);
    font-size: 15px;
    color: #71717a;
  }}
  .domain {{ color: #a1a1aa; font-weight: 500; }}
  {extra_css}
</style>
</head>
<body>
  <div class="canvas">
    <div class="frame-border"></div>
    {body_html}
  </div>
</body>
</html>"""


def build_portfolio_og_html(profile: dict, total_stars: int, avatar_uri: str) -> str:
    ident = profile.get("identity", {})
    metrics = profile.get("metrics", [])[:3]
    name = html.escape(ident.get("name", "Rareș Cristian"))
    role = html.escape(ident.get("roleHeadline", "CAD Software Engineer & AI Harness Engineer."))
    status = html.escape(ident.get("statusRole", "CAD Engineer @ Marvell"))
    loc = html.escape(ident.get("location", "Bucharest, RO"))
    degree = html.escape(ident.get("degreeShort", "B.Eng. UPB ETTI ’26"))
    lead = html.escape(truncate_words(ident.get("heroLead", ""), 245))

    metric_cards = "".join(
        f'<div class="mcard"><div class="mval mono">{html.escape(m.get("value",""))}</div>'
        f'<div class="mlbl">{html.escape(truncate_words(m.get("label",""), 88))}</div></div>'
        for m in metrics
    )
    stars_badge = f" · {total_stars} ★ GitHub" if total_stars > 0 else ""

    extra_css = """
      .main-row { display: flex; align-items: center; justify-content: space-between; gap: 40px; flex: 1; }
      .left { flex: 1; display: flex; flex-direction: column; gap: 14px; }
      h1 { font-size: 60px; font-weight: 700; letter-spacing: -0.04em; line-height: 1.04; }
      .role { font-size: 26px; font-weight: 600; letter-spacing: -0.02em; line-height: 1.24; }
      .lead { font-size: 17.5px; color: #a1a1aa; line-height: 1.48; max-width: 720px; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
      .avatar-wrap {
        width: 214px; height: 214px; border-radius: 50%; padding: 6px; flex-shrink: 0;
        background: linear-gradient(140deg, rgba(56,189,248,0.65), rgba(129,140,248,0.5), rgba(255,255,255,0.08));
        box-shadow: 0 24px 60px rgba(0,0,0,0.55);
      }
      .avatar-wrap img { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; border: 5px solid #09090b; }
      .metrics { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-top: 2px; }
      .mcard { background: rgba(17,17,20,0.9); border: 1px solid rgba(255,255,255,0.09); border-radius: 14px; padding: 14px 18px; }
      .mval { font-size: 19px; font-weight: 600; color: #fafafa; margin-bottom: 5px; }
      .mlbl { font-size: 12.8px; color: #8b8b96; line-height: 1.38; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    """
    body = f"""
      <div class="pill"><span class="dot"></span><span>{status}</span><span style="color:#52525b">·</span><span style="color:#a1a1aa">{loc}</span></div>
      <div class="main-row">
        <div class="left">
          <h1>{name}</h1>
          <div class="role gradient-text">{role}</div>
          <p class="lead">{lead}</p>
        </div>
        <div class="avatar-wrap"><img src="{avatar_uri}" alt=""/></div>
      </div>
      <div class="metrics">{metric_cards}</div>
      <div class="footer-bar">
        <span class="mono domain">t0ry003.github.io/t0ry003.me</span>
        <span class="mono">{degree}{stars_badge}</span>
      </div>
    """
    return base_og_shell(body, extra_css)


def build_linktree_og_html(profile: dict, avatar_uri: str) -> str:
    ident = profile.get("identity", {})
    name = html.escape(ident.get("name", "Rareș Cristian"))
    role = html.escape(ident.get("roleHeadline", "CAD Software Engineer & AI Harness Engineer.").rstrip("."))

    chips = [
        ("Developer Portfolio", "Selected work & stack", "#38bdf8"),
        ("GitHub · @t0ry003", "Open-source repositories", "#fafafa"),
        ("LinkedIn", "Career & network", "#38bdf8"),
        ("Spotify Playlists", "Curated rotation", "#34d399"),
        ("Memento Mori", "Life in weeks", "#a1a1aa"),
        ("Night Sky Studio", "Interactive star map", "#fde68a"),
    ]
    cards_html = "".join(
        f'<div class="chip"><span class="chip-dot" style="background:{c}"></span>'
        f'<div><div class="chip-t">{t}</div><div class="chip-s">{s}</div></div></div>'
        for t, s, c in chips
    )
    extra_css = """
      .center-head { display: flex; align-items: center; gap: 28px; }
      .av { width: 112px; height: 112px; border-radius: 50%; padding: 4px; background: linear-gradient(140deg, #38bdf8, #818cf8); }
      .av img { width: 100%; height: 100%; border-radius: 50%; border: 3px solid #09090b; object-fit: cover; }
      h1 { font-size: 48px; font-weight: 700; letter-spacing: -0.04em; line-height: 1.08; }
      .role { font-size: 22px; font-weight: 600; margin-top: 6px; }
      .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
      .chip { display: flex; align-items: center; gap: 14px; padding: 18px 20px; border-radius: 14px; background: #111114; border: 1px solid rgba(255,255,255,0.09); }
      .chip-dot { width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; }
      .chip-t { font-size: 16px; font-weight: 600; color: #fafafa; }
      .chip-s { font-size: 13px; color: #71717a; margin-top: 2px; }
    """
    body = f"""
      <div class="pill"><span class="dot"></span><span>Personal Hub &amp; Links</span></div>
      <div class="center-head">
        <div class="av"><img src="{avatar_uri}" alt=""/></div>
        <div>
          <h1>{name}</h1>
          <div class="role gradient-text">{role}</div>
        </div>
      </div>
      <div class="grid">{cards_html}</div>
      <div class="footer-bar">
        <span class="mono domain">t0ry003.github.io/t0ry003.me/linktree</span>
        <span class="mono">Portfolio · Socials · Interactive Tools</span>
      </div>
    """
    return base_og_shell(body, extra_css)


def build_spotify_og_html(playlists: list[dict]) -> str:
    count = len(playlists)
    tags = [html.escape(p.get("tag", "Curated")) for p in playlists[:6]]
    pills = "".join(f'<span class="gtag mono">{t}</span>' for t in tags)

    extra_css = """
      .canvas {
        background:
          radial-gradient(640px 380px at 18% 0%, rgba(29, 185, 84, 0.18), transparent 70%),
          radial-gradient(540px 340px at 88% 80%, rgba(56, 189, 248, 0.12), transparent 70%),
          #09090b;
      }
      .split { display: flex; align-items: center; justify-content: space-between; gap: 48px; flex: 1; }
      .left { flex: 1; display: flex; flex-direction: column; gap: 18px; }
      h1 { font-size: 62px; font-weight: 700; letter-spacing: -0.04em; line-height: 1.05; }
      .sub { font-size: 21px; color: #a1a1aa; max-width: 560px; line-height: 1.45; }
      .tags { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 8px; }
      .gtag { padding: 8px 14px; border-radius: 10px; background: #111114; border: 1px solid rgba(255,255,255,0.1); color: #e4e4e7; font-size: 14px; }
      .badge-sp { color: #34d399; border-color: rgba(29,185,84,0.4); background: rgba(29,185,84,0.12); }
      .eq { width: 270px; height: 270px; border-radius: 28px; background: #111114; border: 1px solid rgba(29,185,84,0.3); display: flex; align-items: flex-end; justify-content: center; gap: 14px; padding: 48px 36px; box-shadow: 0 24px 60px rgba(0,0,0,0.5); }
      .bar { width: 22px; border-radius: 999px; background: linear-gradient(180deg, #34d399, #1db954); }
    """
    body = f"""
      <div class="pill badge-sp"><span class="dot"></span><span>Spotify · @t0ry003 · {count} Curated Playlists</span></div>
      <div class="split">
        <div class="left">
          <h1>Spotify Playlists</h1>
          <p class="sub">Curated rotation for coding, focus, and late-night sessions — preview inline, rate tracks, or drop your own link.</p>
          <div class="tags">{pills}</div>
        </div>
        <div class="eq">
          <div class="bar" style="height:68px;opacity:.55"></div>
          <div class="bar" style="height:132px;opacity:.85"></div>
          <div class="bar" style="height:172px"></div>
          <div class="bar" style="height:112px;opacity:.8"></div>
          <div class="bar" style="height:148px;opacity:.92"></div>
          <div class="bar" style="height:82px;opacity:.6"></div>
        </div>
      </div>
      <div class="footer-bar">
        <span class="mono domain">t0ry003.github.io/t0ry003.me/linktree/spotify</span>
        <span class="mono">Inline Player · Voting · Quick Add</span>
      </div>
    """
    return base_og_shell(body, extra_css)


def build_mementomori_og_html() -> str:
    bday = dt.date(2003, 12, 28)
    today = dt.date.today()
    day_diff = max(0, (today - bday).days)
    years = day_diff // 365
    rem_weeks = min(51, (day_diff % 365) // 7)
    lived = years * 52 + rem_weeks
    total = 75 * 52
    remaining = max(0, total - lived)
    pct = min(100.0, (lived / total) * 100.0)

    # Mini vector week grid (compact 75 rows x 52 cols -> render crisp SVG)
    rects = []
    cell = 5.0
    gap = 1.6
    for y in range(75):
        decade_off = (y // 10) * 5.0
        cy = y * (cell + gap) + decade_off
        for w in range(52):
            idx = y * 52 + w
            half_off = 6.0 if w >= 26 else 0.0
            cx = w * (cell + gap) + half_off
            if idx < lived:
                rects.append(f'<rect x="{cx:.1f}" y="{cy:.1f}" width="{cell}" height="{cell}" rx="1" fill="#e4e4e7"/>')
            elif idx == lived:
                rects.append(f'<rect x="{cx-1:.1f}" y="{cy-1:.1f}" width="{cell+2}" height="{cell+2}" rx="1.5" fill="#38bdf8"/>')
            else:
                rects.append(f'<rect x="{cx:.1f}" y="{cy:.1f}" width="{cell}" height="{cell}" rx="1" fill="none" stroke="#27272a" stroke-width="0.9"/>')
    svg_w = 52 * (cell + gap) + 6
    svg_h = 75 * (cell + gap) + 7 * 5
    mini_svg = f'<svg viewBox="0 0 {svg_w:.0f} {svg_h:.0f}" width="320" height="430">{"".join(rects)}</svg>'

    extra_css = """
      .split { display: flex; align-items: center; justify-content: space-between; gap: 48px; flex: 1; }
      .left { flex: 1; display: flex; flex-direction: column; gap: 18px; }
      h1 { font-size: 60px; font-weight: 700; letter-spacing: -0.04em; line-height: 1.05; }
      .sub { font-size: 19px; color: #a1a1aa; line-height: 1.45; max-width: 520px; }
      .stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-top: 8px; }
      .sc { background: #111114; border: 1px solid rgba(255,255,255,0.09); border-radius: 12px; padding: 14px 16px; }
      .sl { font-size: 11px; color: #71717a; text-transform: uppercase; letter-spacing: 0.08em; }
      .sv { font-size: 24px; font-weight: 600; color: #fafafa; margin-top: 4px; }
      .grid-box { background: #111114; border: 1px solid rgba(255,255,255,0.1); border-radius: 18px; padding: 18px 22px; box-shadow: 0 24px 60px rgba(0,0,0,0.5); }
    """
    body = f"""
      <div class="split">
        <div class="left">
          <div class="pill mono">28.12.2003 — Now · 75y Horizon</div>
          <h1>Memento Mori</h1>
          <p class="sub">Every square represents a single week of life. Live interactive calendar with Dark &amp; Light A4 vector PDF poster exports.</p>
          <div class="stats">
            <div class="sc"><div class="sl mono">Lived</div><div class="sv mono">{lived:,}</div></div>
            <div class="sc"><div class="sl mono">Remaining</div><div class="sv mono">{remaining:,}</div></div>
            <div class="sc"><div class="sl mono">Elapsed</div><div class="sv mono gradient-text">{pct:.1f}%</div></div>
          </div>
          <div class="footer-bar" style="margin-top:auto;">
            <span class="mono domain">t0ry003.me/linktree/mementomori</span>
            <span class="mono">Age {years} · W{rem_weeks + 1:02d}</span>
          </div>
        </div>
        <div class="grid-box">{mini_svg}</div>
      </div>
    """
    return base_og_shell(body, extra_css)


def build_nightsky_og_html(profile: dict) -> str:
    ns = profile.get("nightsky", {})
    title = html.escape(ns.get("title", "THE DAY WE GOT TOGETHER").replace("\n", " "))
    loc = html.escape(ns.get("locationLabel", "PITEȘTI, ROMANIA"))
    lat = float(ns.get("lat", 44.8565))
    lng = float(ns.get("lng", 24.8692))
    date_s = ns.get("date", "2022-10-15")
    time_s = ns.get("time", "22:00")
    tz = int(ns.get("tz", 3))

    # Compute a real miniature circular star map SVG from sky-catalog.json!
    svg_parts = [
        '<circle cx="210" cy="210" r="192" fill="#070a12" stroke="#e7d7b8" stroke-width="2.2"/>',
        '<circle cx="210" cy="210" r="199" fill="none" stroke="rgba(231,215,184,0.28)" stroke-width="1"/>',
    ]
    if SKY_CATALOG_PATH.exists():
        cat = json.loads(SKY_CATALOG_PATH.read_text(encoding="utf-8"))
        y, m, d = [int(x) for x in date_s.split("-")]
        hh, mm = [int(x) for x in time_s.split(":")]
        utc_dt = dt.datetime(y, m, d, hh, mm, tzinfo=dt.timezone.utc) - dt.timedelta(hours=tz)
        jd = utc_dt.timestamp() / 86400.0 + 2440587.5
        lst = (280.46061837 + 360.98564736629 * (jd - 2451545.0) + lng) % 360.0
        lat_r = math.radians(lat)
        sin_lat, cos_lat = math.sin(lat_r), math.cos(lat_r)
        cx, cy, R = 210.0, 210.0, 189.0

        def proj(ra_deg: float, dec_deg: float):
            ha = math.radians(lst - ra_deg)
            dec = math.radians(dec_deg)
            sin_alt = max(-1.0, min(1.0, math.sin(dec) * sin_lat + math.cos(dec) * cos_lat * math.cos(ha)))
            alt = math.asin(sin_alt)
            az = math.atan2(-math.sin(ha) * math.cos(dec), math.sin(dec) * cos_lat - math.cos(dec) * sin_lat * math.cos(ha))
            r = math.tan((math.pi / 2 - alt) / 2)
            return -r * math.sin(az), -r * math.cos(az), alt, r

        for seg in cat.get("lines", []):
            prev = None
            for p in seg:
                cur = proj(p[0], p[1])
                if prev and prev[3] <= 0.99 and cur[3] <= 0.99:
                    svg_parts.append(
                        f'<line x1="{cx + prev[0]*R:.1f}" y1="{cy + prev[1]*R:.1f}" '
                        f'x2="{cx + cur[0]*R:.1f}" y2="{cy + cur[1]*R:.1f}" '
                        f'stroke="rgba(231,215,184,0.48)" stroke-width="1"/>'
                    )
                prev = cur

        for s in cat.get("stars", []):
            if s[2] > 5.4:
                continue
            nx, ny, alt, r = proj(s[0], s[1])
            if alt < 0 or r > 0.99:
                continue
            rad = 0.65 + ((5.5 - max(-1.5, s[2])) / 7.0) ** 2 * 2.4
            svg_parts.append(
                f'<circle cx="{cx + nx*R:.1f}" cy="{cy + ny*R:.1f}" r="{rad:.2f}" fill="#fafafa"/>'
            )

    star_svg = f'<svg viewBox="0 0 420 420" width="420" height="420">{"".join(svg_parts)}</svg>'

    extra_css = """
      .split { display: flex; align-items: center; justify-content: space-between; gap: 40px; flex: 1; }
      .left { flex: 1; display: flex; flex-direction: column; gap: 18px; }
      h1 { font-size: 58px; font-weight: 700; letter-spacing: -0.04em; line-height: 1.05; }
      .sub { font-size: 19px; color: #a1a1aa; line-height: 1.48; max-width: 560px; }
      .meta-box { display: inline-flex; flex-direction: column; gap: 5px; padding: 14px 18px; border-radius: 12px; background: #111114; border: 1px solid rgba(231,215,184,0.24); width: fit-content; }
      .meta-title { font-size: 15px; font-weight: 600; color: #f5ebd6; letter-spacing: 0.04em; }
      .meta-loc { font-size: 13px; color: #a1a1aa; }
      .sky-wrap { flex-shrink: 0; filter: drop-shadow(0 20px 48px rgba(0,0,0,0.65)); }
    """
    body = f"""
      <div class="split">
        <div class="left">
          <div class="pill mono">Live Ephemeris · 5,044 Stars · A3 / A4 PDF</div>
          <h1>Night Sky Studio</h1>
          <p class="sub">Interactive star map generator with IAU precession, live planets, Moon phase, Milky Way, and map picker.</p>
          <div class="meta-box">
            <span class="meta-title">{title}</span>
            <span class="meta-loc mono">{loc} · {lat:.4f}° N, {lng:.4f}° E</span>
          </div>
          <div class="footer-bar" style="margin-top:auto;">
            <span class="mono domain">t0ry003.me/linktree/nightsky</span>
            <span class="mono">Obsidian · Midnight · Cosmos · Gallery</span>
          </div>
        </div>
        <div class="sky-wrap">{star_svg}</div>
      </div>
    """
    return base_og_shell(body, extra_css)


def build_duckframe_og_html() -> str:
    grid = [
        "SSSSSSSSSSSSSSSS",
        "SSSSSRRRRRPPSSSS",
        "SSSSRRRRRRPPSSSS",
        "SSSBBRPPPPBRSSSS",
        "SSBBPPBPPPPBSSSS",
        "SSBBPPBBPPPBBBSS",
        "SSBBBPPPPBBBBSSS",
        "SSSSSPPPPPPPSSSS",
        "SSSRRRBMRRRSSSSS",
        "SSRRRRBMRRRRSSSS",
        "SRRRRRMYYMRRRSSS",
        "SPPRRMMMMMMBBSSS",
        "SPPPBMMMMMMBBBSS",
        "SSPPBMMMMMMBBSSS",
        "SSSBBMMMMMMBBSSS",
        "SSBBBBSSSSBBBSSS",
    ]
    cmap = {
        "S": "#74b6de",
        "M": "#144296",
        "R": "#b82020",
        "B": "#634224",
        "P": "#e8cfc0",
        "Y": "#e5b824",
    }
    dots = []
    for r, row in enumerate(grid):
        for c, ch in enumerate(row):
            cx = 26 + c * 23
            cy = 26 + r * 23
            col = cmap.get(ch, "#74b6de")
            dots.append(f'<circle cx="{cx}" cy="{cy}" r="9.4" fill="{col}"/>')
            dots.append(f'<circle cx="{cx - 2.6}" cy="{cy - 2.8}" r="2.8" fill="#ffffff" fill-opacity="0.22"/>')
    mosaic_svg = (
        '<svg viewBox="0 0 398 398" width="380" height="380">'
        '<rect x="2" y="2" width="394" height="394" rx="18" fill="#0d0f15" stroke="rgba(255,255,255,0.14)" stroke-width="2"/>'
        + "".join(dots)
        + "</svg>"
    )
    extra_css = """
      .canvas {
        background:
          radial-gradient(640px 380px at 14% 0%, rgba(251, 191, 36, 0.14), transparent 70%),
          radial-gradient(560px 360px at 88% 12%, rgba(56, 189, 248, 0.14), transparent 70%),
          #09090b;
      }
      .split { display: flex; align-items: center; justify-content: space-between; gap: 44px; flex: 1; }
      .left { flex: 1; display: flex; flex-direction: column; gap: 18px; }
      h1 { font-size: 58px; font-weight: 700; letter-spacing: -0.04em; line-height: 1.05; }
      .sub { font-size: 19px; color: #a1a1aa; line-height: 1.48; max-width: 560px; }
      .badges { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 6px; }
      .bchip { padding: 8px 14px; border-radius: 10px; background: #111114; border: 1px solid rgba(255,255,255,0.1); color: #e4e4e7; font-size: 13.5px; }
      .frame-wrap { padding: 14px; border-radius: 22px; background: #111114; border: 1px solid rgba(255,255,255,0.12); box-shadow: 0 24px 60px rgba(0,0,0,0.6); flex-shrink: 0; }
    """
    body = f"""
      <div class="split">
        <div class="left">
          <div class="pill mono">Bambu Lab A1 mini · A1 · P1S · X1C · H2D</div>
          <h1>Duck Frame Studio</h1>
          <p class="sub">Convert any photo, pixel art, or logo into a 3D-printed mini rubber duck mosaic — smart PLA spool reduction, interlocking dovetail tiles &amp; A4 guide PDF.</p>
          <div class="badges">
            <span class="bchip mono">Classic Duck STL</span>
            <span class="bchip mono">Dovetail Stencil Sheet</span>
            <span class="bchip mono">2-Page Guide PDF</span>
          </div>
          <div class="footer-bar" style="margin-top:auto;">
            <span class="mono domain">t0ry003.me/linktree/duckframe</span>
            <span class="mono">4-Folder Bambu Studio ZIP</span>
          </div>
        </div>
        <div class="frame-wrap">{mosaic_svg}</div>
      </div>
    """
    return base_og_shell(body, extra_css)


def render_html_to_png(chrome: str, html_str: str, out_png: Path) -> None:
    out_png.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile("w", suffix=".html", encoding="utf-8", delete=False) as tf:
        tf.write(html_str)
        tmp_html = tf.name
    try:
        cmd = [
            chrome,
            "--headless=new",
            "--disable-gpu",
            "--no-sandbox",
            "--hide-scrollbars",
            "--force-device-scale-factor=1",
            "--window-size=1200,630",
            f"--screenshot={out_png}",
            f"file://{tmp_html}",
        ]
        subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    finally:
        try:
            os.unlink(tmp_html)
        except OSError:
            pass


def main() -> int:
    profile = json.loads(PROFILE_PATH.read_text(encoding="utf-8"))
    playlists = json.loads(PLAYLISTS_PATH.read_text(encoding="utf-8")) if PLAYLISTS_PATH.exists() else []

    repos_by_name, total_stars = fetch_github_repos()
    if sync_profile_stars(profile, repos_by_name):
        PROFILE_PATH.write_text(json.dumps(profile, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print("[sync] Updated project star counts in data/profile.json")

    update_static_meta_tags(profile, playlists)
    print("[sync] Synchronized crawler meta tags & JSON-LD across all 5 public pages")

    chrome = find_chrome()
    avatar_uri = avatar_data_uri()

    cards = [
        ("og-portfolio.png", build_portfolio_og_html(profile, total_stars, avatar_uri)),
        ("og-linktree.png", build_linktree_og_html(profile, avatar_uri)),
        ("og-spotify.png", build_spotify_og_html(playlists)),
        ("og-mementomori.png", build_mementomori_og_html()),
        ("og-nightsky.png", build_nightsky_og_html(profile)),
        ("og-duckframe.png", build_duckframe_og_html()),
    ]

    for fname, markup in cards:
        dest = OG_DIR / fname
        render_html_to_png(chrome, markup, dest)
        print(f"[og] Generated {dest.relative_to(ROOT)} ({dest.stat().st_size:,} bytes)")

    shutil.copy2(OG_DIR / "og-portfolio.png", LEGACY_OG_PATH)
    print(f"[og] Updated legacy {LEGACY_OG_PATH.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
