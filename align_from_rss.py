import html
import re
import tempfile
from pathlib import Path
import requests
import stable_whisper

# ดึงรายการตอนจาก Next.js API ของคุณ (ต้องเปิด npm run dev ทิ้งไว้)
API_URL = "http://localhost:3000/api/rss"
SRT_DIR = Path("srt")
SRT_DIR.mkdir(exist_ok=True)

# ตั้งจำนวนตอนที่จะทดลองรันก่อน (ใส่ None หากต้องการรันทั้งหมด)
MAX_EPISODES = 3


def clean_html_text(raw_html: str) -> str:
    if not raw_html:
        return ""
    text = re.sub(r"<br\s*/?>", "\n", raw_html, flags=re.IGNORECASE)
    text = re.sub(r"</p\s*>", "\n", text, flags=re.IGNORECASE)
    text = re.sub(r"<[^>]+>", "", text)
    text = html.unescape(text)
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    return "\n".join(lines)


def safe_filename(name: str) -> str:
    return re.sub(r'[\\/:*?"<>|]', "", name).strip()


print("กำลังดึงรายการตอนจาก RSS API...")
resp = requests.get(API_URL, timeout=30)
resp.raise_for_status()
data = resp.json()
episodes = data if isinstance(data, list) else data.get("episodes", [])

if not episodes:
    print("ไม่พบรายการตอนจาก RSS API")
    raise SystemExit(1)

print("กำลังโหลดโมเดล Whisper large-v3 (CUDA) สำหรับทำ Alignment...")
model = stable_whisper.load_model("large-v3", device="cuda")

processed = 0
for ep in episodes:
    if MAX_EPISODES is not None and processed >= MAX_EPISODES:
        break

    title = (ep.get("title") or "").strip()
    audio_url = ep.get("audioUrl") or ""
    raw_desc = ep.get("description") or ""

    if not title or not audio_url:
        continue

    out_srt = SRT_DIR / f"{safe_filename(title)}.srt"
    if out_srt.exists():
        print(f"ข้าม (มีไฟล์แล้ว): {out_srt.name}")
        continue

    clean_text = clean_html_text(raw_desc)
    if len(clean_text) < 30:
        print(f"ข้าม (ไม่มีเนื้อหาข้อความใน description): {title}")
        continue

    print(f"\nกำลังจับคู่เวลา: {title}")
    with tempfile.NamedTemporaryFile(suffix=".mp3", delete=False) as tmp:
        tmp_path = Path(tmp.name)
        print("  -> กำลังโหลดไฟล์เสียงชั่วคราว...")
        audio_resp = requests.get(audio_url, stream=True, timeout=120)
        audio_resp.raise_for_status()
        for chunk in audio_resp.iter_content(chunk_size=1024 * 64):
            if chunk:
                tmp.write(chunk)

    try:
        print("  -> กำลังทำ Forced Alignment...")
        result = model.align(str(tmp_path), clean_text, language="th")
        result.to_srt_vtt(str(out_srt), word_level=False)
        print(f"  -> บันทึกสำเร็จ: {out_srt}")
        processed += 1
    finally:
        if tmp_path.exists():
            tmp_path.unlink()

print(f"\nเสร็จสิ้น! สร้างไฟล์ซับไตเติลใหม่ทั้งหมด {processed} ตอน")