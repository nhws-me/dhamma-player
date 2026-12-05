import re
import json
from pathlib import Path

INPUT_DIR = Path("srt")
OUTPUT_DIR = Path("public/transcripts")
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

def srt_time_to_seconds(time_str: str) -> float:
    h, m, s_ms = time_str.strip().split(":")
    s, ms = s_ms.replace(".", ",").split(",")
    return round(int(h) * 3600 + int(m) * 60 + int(s) + int(ms) / 1000.0, 2)

def parse_srt(filepath: Path):
    content = filepath.read_text(encoding="utf-8-sig")
    blocks = re.split(r"\n\s*\n", content.strip())
    lines = []

    for block in blocks:
        parts = [p.strip() for p in block.splitlines() if p.strip()]
        if len(parts) >= 3 and "-->" in parts[1]:
            start_str = parts[1].split("-->")[0]
            text = " ".join(parts[2:])
            lines.append({
                "time": srt_time_to_seconds(start_str),
                "text": text
            })
    return lines

def main():
    if not INPUT_DIR.exists():
        print("ไม่พบโฟลเดอร์ srt")
        return

    srt_files = sorted(INPUT_DIR.glob("*.srt"))
    if not srt_files:
        print("ยังไม่มีไฟล์ .srt ในโฟลเดอร์ srt")
        return

    available_titles = []
    for srt_file in srt_files:
        data = parse_srt(srt_file)
        out_path = OUTPUT_DIR / f"{srt_file.stem}.json"
        out_path.write_text(
            json.dumps(data, ensure_ascii=False, indent=2),
            encoding="utf-8"
        )
        available_titles.append(srt_file.stem)
        print(f"✓ แปลงสำเร็จ: {out_path.name} ({len(data)} ท่อน)")

    # สร้างไฟล์สารบัญเพื่อให้หน้าเว็บกรองเฉพาะตอนที่มีซับไตเติล
    index_path = OUTPUT_DIR / "index.json"
    index_path.write_text(
        json.dumps(available_titles, ensure_ascii=False, indent=2),
        encoding="utf-8"
    )
    print(f"✓ อัปเดตสารบัญ index.json เรียบร้อย ({len(available_titles)} ตอน)")

if __name__ == "__main__":
    main()