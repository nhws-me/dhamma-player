import argparse
import difflib
import re
import sys
import urllib.request
import xml.etree.ElementTree as ET
from dataclasses import dataclass
from pathlib import Path

RSS_URL = "https://anchor.fm/s/e5b6658/podcast/rss"
SRT_DIR = Path("srt")

THAI_TO_ARABIC = str.maketrans("๐๑๒๓๔๕๖๗๘๙", "0123456789")


def safe_filename(name: str) -> str:
    """Strip characters that are invalid in Windows filenames."""
    return re.sub(r'[\\/:*?"<>|]', "", name).strip()


def normalize_digits(text: str) -> str:
    return text.translate(THAI_TO_ARABIC)


def normalize_compact(text: str) -> str:
    """Normalize text for comparison by unifying digits and removing spaces/punctuation."""
    t = normalize_digits(text).lower()
    t = re.sub(r"[\s\(\)\[\]\-–—.,:;!?\"'📚]+", "", t)
    return t


def extract_parentheticals(stem: str) -> list[str]:
    """Return non-trivial text inside parentheses, e.g. 'ตอน 9(ผู้ประพฤติเบากายเบาใจ)'."""
    parts = [p.strip() for p in re.findall(r"\(([^)]+)\)", stem)]
    return [p for p in parts if p and p != "ต่อ"]


def extract_kan_number(text: str) -> str | None:
    m = re.search(r"กัณฑ์(?:ที่)?\s*([๐-๙\d]+)", text)
    return normalize_digits(m.group(1)) if m else None


def has_episode_part(text: str) -> bool:
    return bool(re.search(r"ตอน\s*(?:ที่)?\s*[๐-๙\d]+", text))


def fetch_rss_titles(rss_url: str, rss_file: Path | None = None) -> list[str]:
    if rss_file is not None:
        xml_bytes = rss_file.read_bytes()
    else:
        req = urllib.request.Request(
            rss_url,
            headers={"User-Agent": "dhamma-player-srt-sync/1.0"},
        )
        with urllib.request.urlopen(req, timeout=30) as resp:
            xml_bytes = resp.read()

    root = ET.fromstring(xml_bytes)
    titles: list[str] = []
    for item in root.findall(".//channel/item"):
        title = (item.findtext("title") or "").strip()
        if title:
            titles.append(title)
    return titles


@dataclass
class MatchCandidate:
    rss_title: str
    target_filename: str
    score: float
    reason: str


def score_candidate(stem: str, rss_title: str) -> MatchCandidate:
    target_stem = safe_filename(rss_title)
    target_filename = f"{target_stem}.srt"

    if stem.strip() == target_stem:
        return MatchCandidate(rss_title, target_filename, 1.0, "ตรงกันทุกตัวอักษร")

    rss_compact = normalize_compact(rss_title)
    parens = extract_parentheticals(stem)

    for p in parens:
        if p == rss_title.strip():
            return MatchCandidate(rss_title, target_filename, 0.99, "ตรงกับชื่อในวงเล็บ")
        p_compact = normalize_compact(p)
        if p_compact and p_compact == rss_compact:
            return MatchCandidate(rss_title, target_filename, 0.97, "ตรงกับชื่อในวงเล็บ (ต่างแค่วรรค/เครื่องหมาย)")
        if len(p_compact) >= 8 and p_compact in rss_compact:
            return MatchCandidate(rss_title, target_filename, 0.93, "ชื่อในวงเล็บเป็นส่วนหนึ่งของชื่อในฟีด")

    kan_srt = extract_kan_number(stem)
    kan_rss = extract_kan_number(rss_title)
    if kan_srt and kan_rss:
        if kan_srt == kan_rss and not has_episode_part(stem) and not has_episode_part(rss_title):
            sim = difflib.SequenceMatcher(None, normalize_compact(stem), rss_compact).ratio()
            score = max(0.88, min(0.95, 0.85 + sim * 0.1))
            return MatchCandidate(rss_title, target_filename, score, f"ตรงกับกัณฑ์ที่ {kan_srt}")
        if kan_srt != kan_rss:
            return MatchCandidate(rss_title, target_filename, 0.0, "เลขกัณฑ์ไม่ตรงกัน")

    stem_compact = normalize_compact(stem)
    best_fuzzy = difflib.SequenceMatcher(None, stem_compact, rss_compact).ratio()
    for p in parens:
        p_compact = normalize_compact(p)
        if p_compact:
            best_fuzzy = max(best_fuzzy, difflib.SequenceMatcher(None, p_compact, rss_compact).ratio())

    return MatchCandidate(rss_title, target_filename, round(best_fuzzy * 0.85, 3), "คล้ายคลึง")


def find_top_candidates(stem: str, rss_titles: list[str], limit: int = 3) -> list[MatchCandidate]:
    scored = [score_candidate(stem, title) for title in rss_titles]
    scored.sort(key=lambda c: c.score, reverse=True)
    return scored[:limit]


def prompt_user_choice(srt_file: Path, candidates: list[MatchCandidate], auto_threshold: float) -> MatchCandidate | str | None:
    top = candidates[0]
    if top.score >= auto_threshold:
        ans = input(f"  เปลี่ยนชื่อเป็น '{top.target_filename}' ? [Y/n/a(ทั้งหมด)/q(ออก)] ").strip().lower()
        if ans in ("", "y", "yes"):
            return top
        if ans == "a":
            return "ALL"
        if ans == "q":
            return "QUIT"
        return None

    print("  ตัวเลือกที่ใกล้เคียง:")
    for idx, cand in enumerate(candidates, 1):
        print(f"    [{idx}] ({cand.score:.0%} - {cand.reason}) {cand.target_filename}")
    ans = input("  เลือกหมายเลข [1-3], s(ข้าม), q(ออก): ").strip().lower()
    if ans == "q":
        return "QUIT"
    if ans in ("1", "2", "3") and int(ans) <= len(candidates):
        return candidates[int(ans) - 1]
    return None


def rename_srt(srt_file: Path, target_filename: str, dry_run: bool) -> bool:
    target_path = srt_file.parent / target_filename
    if target_path == srt_file:
        return False
    if target_path.exists():
        print(f"  ! ข้าม: มีไฟล์ปลายทางอยู่แล้ว -> {target_filename}")
        return False
    if dry_run:
        print(f"  [DRY-RUN] {srt_file.name}\n         -> {target_filename}")
        return True
    srt_file.rename(target_path)
    print(f"  ✓ เปลี่ยนชื่อแล้ว -> {target_filename}")
    return True


def main() -> int:
    parser = argparse.ArgumentParser(
        description="ตรวจสอบและเปลี่ยนชื่อไฟล์ .srt ในโฟลเดอร์ srt/ ให้ตรงกับชื่อตอนใน RSS Feed"
    )
    parser.add_argument("--rss-url", default=RSS_URL, help="URL ของ RSS Feed")
    parser.add_argument("--rss-file", type=Path, help="ใช้ไฟล์ RSS XML ในเครื่องแทนการโหลดจากเน็ต")
    parser.add_argument("--srt-dir", type=Path, default=SRT_DIR, help="โฟลเดอร์ที่เก็บไฟล์ .srt")
    parser.add_argument("--dry-run", action="store_true", help="แสดงผลลัพธ์อย่างเดียว ไม่เปลี่ยนชื่อไฟล์จริง")
    parser.add_argument("--apply", action="store_true", help="เปลี่ยนชื่อไฟล์ที่มั่นใจสูงให้อัตโนมัติโดยไม่ถาม")
    parser.add_argument("--convert", action="store_true", help="รัน convert_srt.py เพื่ออัปเดต public/transcripts/ หลังเปลี่ยนชื่อ")
    parser.add_argument("--min-score", type=float, default=0.55, help="คะแนนขั้นต่ำที่จะแสดงเป็นตัวเลือก (ค่าเริ่มต้น 0.55)")
    parser.add_argument("--auto-threshold", type=float, default=0.85, help="คะแนนขั้นต่ำสำหรับโหมด --apply (ค่าเริ่มต้น 0.85)")
    parser.add_argument("--show-matched", action="store_true", help="แสดงรายชื่อไฟล์ที่ตรงกับฟีดอยู่แล้วด้วย")
    args = parser.parse_args()

    if not args.srt_dir.exists():
        print(f"ไม่พบโฟลเดอร์: {args.srt_dir}")
        return 1

    print("กำลังโหลดรายการตอนจาก RSS Feed...")
    try:
        rss_titles = fetch_rss_titles(args.rss_url, args.rss_file)
    except Exception as exc:
        print(f"โหลด RSS Feed ไม่สำเร็จ: {exc}")
        return 1

    print(f"พบทั้งหมด {len(rss_titles)} ตอนในฟีด\n")
    valid_stems = {safe_filename(t) for t in rss_titles}
    srt_files = sorted(args.srt_dir.glob("*.srt"))

    already_matched: list[Path] = []
    unmatched: list[Path] = []
    for f in srt_files:
        if f.stem.strip() in valid_stems:
            already_matched.append(f)
        else:
            unmatched.append(f)

    print(f"ไฟล์ .srt ทั้งหมด: {len(srt_files)} ไฟล์")
    print(f"  ✓ ตรงกับฟีดแล้ว: {len(already_matched)} ไฟล์")
    print(f"  • ยังไม่ตรงกับฟีด: {len(unmatched)} ไฟล์\n")

    if args.show_matched and already_matched:
        print("--- ไฟล์ที่ตรงกับฟีดแล้ว ---")
        for f in already_matched:
            print(f"  ✓ {f.name}")
        print()

    if not unmatched:
        print("ทุกไฟล์ตรงกับฟีดเรียบร้อยแล้ว!")
        return 0

    renamed_count = 0
    not_found_in_rss: list[Path] = []
    accept_all_high = args.apply

    for srt_file in unmatched:
        candidates = find_top_candidates(srt_file.stem, rss_titles, limit=3)
        top = candidates[0] if candidates else None

        if not top or top.score < args.min_score:
            not_found_in_rss.append(srt_file)
            continue

        print(f"ไฟล์: {srt_file.name}")
        print(f"  จับคู่ได้ ({top.score:.0%} - {top.reason}): {top.target_filename}")

        if args.dry_run:
            if top.score >= args.auto_threshold:
                rename_srt(srt_file, top.target_filename, dry_run=True)
                renamed_count += 1
            else:
                print("  [DRY-RUN] คะแนนยังไม่ถึงเกณฑ์อัตโนมัติ (ต้องตรวจสอบเอง)")
            continue

        if accept_all_high and top.score >= args.auto_threshold:
            if rename_srt(srt_file, top.target_filename, dry_run=False):
                renamed_count += 1
            continue

        choice = prompt_user_choice(srt_file, candidates, args.auto_threshold)
        if choice == "QUIT":
            break
        if choice == "ALL":
            accept_all_high = True
            if rename_srt(srt_file, top.target_filename, dry_run=False):
                renamed_count += 1
        elif isinstance(choice, MatchCandidate):
            if rename_srt(srt_file, choice.target_filename, dry_run=False):
                renamed_count += 1

    if not_found_in_rss:
        print("\n--- ไฟล์ที่ยังไม่พบใน RSS Feed (อาจยังไม่ได้เผยแพร่ในฟีด) ---")
        for f in not_found_in_rss:
            print(f"  ? {f.name}")

    print(f"\nสรุป: {'คาดว่าจะเปลี่ยนชื่อ' if args.dry_run else 'เปลี่ยนชื่อสำเร็จ'} {renamed_count} ไฟล์")

    if args.convert and not args.dry_run and renamed_count > 0:
        print("\nกำลังอัปเดต public/transcripts/ ด้วย convert_srt.py...")
        import convert_srt
        convert_srt.main()

    return 0


if __name__ == "__main__":
    sys.exit(main())
