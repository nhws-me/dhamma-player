'use client';

import React, { useEffect, useRef, useState } from 'react';

interface Episode {
  id: string;
  title: string;
  description: string;
  pubDate: string;
  duration: string;
  audioUrl: string;
  coverUrl: string;
}

interface TranscriptLine {
  time: number;
  text: string;
}

// ตัวอย่างข้อมูลซิงก์เวลา (Interactive Transcript) สำหรับตอน "โลกอยู่ได้ด้วยการให้"
const SYNCED_TRANSCRIPTS: Record<string, TranscriptLine[]> = {
  'โลกอยู่ได้ด้วยการให้': [
    { time: 9, text: 'การให้ เป็นข้อสำคัญนัก ไม่ใช่เป็นของพอดีพอร้าย เป็นของจำเป็น จำเป็นทีเดียว' },
    { time: 22, text: 'ทาน การให้จำเป็นทีเดียว ต้องสงเคราะห์อนุเคราะห์ซึ่งกันและกัน โลกซึ่งเป็นอยู่ได้นี้เริ่มต้นทีเดียว' },
    { time: 30, text: 'ตระกูลต้องให้ทานในกันและกัน ถ้าไม่ให้ทานในกันและกันล่ะ ตระกูลอยู่ไม่ได้' },
    { time: 38, text: 'แม้ถึงเป็นกษัตริย์ปกครองประเทศ ต้องให้ทานในกันและกัน' },
    { time: 46, text: 'ไม่ให้ทานกันและกันละก็ ปกครองประเทศอยู่ไม่ได้ ยิ่งให้ต้องให้หนัก เป็นมหากษัตริย์ต้องให้หนัก' },
    { time: 55, text: 'ให้ข้าราชบริพารน้อยใหญ่ต้องให้หนัก เพราะการปกครองใหญ่กว้าง ต้องให้มากออกไป' },
    { time: 64, text: 'ผู้ปกครองตระกูลเล่า ตระกูลใหญ่ก็ต้องให้หนักเข้าไป ตระกูลย่อยก็ต้องให้น้อยไปตามส่วน' },
    { time: 74, text: 'ถ้าให้ได้มากเท่าไร ก็ตระกูลนั้นก็ยิ่งใหญ่หนักขึ้นไป' },
    { time: 82, text: 'การให้เป็นข้อสำคัญนัก ไม่ใช่เป็นของพอดีพอร้าย ให้พินิจพิจารณาดูเถิด' },
    { time: 91, text: 'เราเกิดมาเป็นหญิงเป็นชาย เมื่อเกิดมาจากตระกูลพ่อแม่ เมื่อพ่อแม่ไม่ให้สิ่งหนึ่งสิ่งใดเลย' },
    { time: 98, text: 'ลูกหญิงลูกชายนั้นจะนับถือพ่อแม่ถึงแค่ไหน ถือเพลามากทีเดียว' },
    { time: 106, text: 'หรือไม่เช่นนั้น ถ้าว่ามีสมบัติมากๆ ก็จะหาเรื่องใส่เอา พ่อแม่ก็เห็นจะนอนตะแคงตายล่ะ' },
    { time: 112, text: 'ก็เห็นจะลืมตาตายล่ะ ไม่หลับตาตายเสียแล้ว สมบัติมากมายอย่างนี้' },
    { time: 120, text: 'ญาติต่างๆ นานา ช่วยกันแคะไค้หาอุบายเสียดสีต่างๆ เพราะไม่ได้สมบัติ เขาไม่ให้' },
    { time: 125, text: 'นี่ลูกหญิงลูกชายตัดพ่อตัดแม่ถึงขนาดนี้ คนอื่นล่ะ' },
    { time: 136, text: 'คนอื่นเมื่อไม่สงเคราะห์อนุเคราะห์ ก็ไม่อยู่ด้วยทีเดียว หลีกเลี่ยงทีเดียว' },
    { time: 144, text: 'นี่การให้นี่จำเป็นนะ ไม่ใช่เป็นของไม่จำเป็น จำเป็นทีเดียว ท่านถึงวางตำรับตำราไว้' },
    { time: 154, text: 'โอวาทพระมงคลเทพมุนี หลวงปู่วัดปากน้ำ ภาษีเจริญ จากพระธรรมเทศนาเรื่อง ทานวัตถุ ฉากหลัง' },
  ],
};

// ฟังก์ชันล้างแท็ก HTML (<p>, <div>) ออกจากคำอธิบายของ Spotify ให้เป็นย่อหน้าอ่านง่าย
function cleanHtmlToParagraphs(html: string): string[] {
  if (!html) return [];
  const text = html
    .replace(/<\/(p|div|br)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

function formatTime(sec: number) {
  if (!sec || isNaN(sec)) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export default function DhammaPlayerPage() {
  const [podcastTitle, setPodcastTitle] = useState('คลังคำสอนพระมงคลเทพมุนี');
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [currentEp, setCurrentEp] = useState<Episode | null>(null);
  const [loading, setLoading] = useState(true);

  // Audio state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.9);

  // UI state
  const [showDrawer, setShowDrawer] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [syncedLines, setSyncedLines] = useState<TranscriptLine[] | undefined>(undefined);
  const activeLineRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    fetch('/api/rss')
      .then((res) => res.json())
      .then((data) => {
        if (data.podcastTitle) setPodcastTitle(data.podcastTitle);
        if (data.episodes && data.episodes.length > 0) {
          setEpisodes(data.episodes);
          // เริ่มต้นที่ตอน "โลกอยู่ได้ด้วยการให้" ถ้ามี เพื่อให้เห็น Interactive Sync ทันที
          const demoEp =
            data.episodes.find((e: Episode) => e.title.includes('โลกอยู่ได้ด้วยการให้')) ||
            data.episodes[0];
          setCurrentEp(demoEp);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  // ซิงก์เวลาและเลื่อนข้อความอัตโนมัติ
  useEffect(() => {
  if (!currentEp) return;
  // 1. เช็กจากไฟล์ JSON ใน public/transcripts/ ก่อน
  fetch(`/transcripts/${encodeURIComponent(currentEp.title)}.json`)
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (data && Array.isArray(data)) {
        setSyncedLines(data);
      } else {
        // 2. ถ้ายังไม่มีไฟล์ JSON ให้ใช้ข้อมูลสำรองในโค้ด (ถ้ามี)
        setSyncedLines(SYNCED_TRANSCRIPTS[currentEp.title]);
      }
    })
    .catch(() => setSyncedLines(SYNCED_TRANSCRIPTS[currentEp.title]));
}, [currentEp]);
  const activeIndex = syncedLines
    ? syncedLines.reduce((acc, line, idx) => (currentTime >= line.time ? idx : acc), -1)
    : -1;

  useEffect(() => {
    if (activeLineRef.current) {
      activeLineRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeIndex]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
    } else {
      audio.play();
    }
  };

  const selectEpisode = (ep: Episode) => {
    setCurrentEp(ep);
    setCurrentTime(0);
    setIsPlaying(false);
    setShowDrawer(false);
    setTimeout(() => {
      if (audioRef.current) {
        audioRef.current.load();
        audioRef.current.play().catch(() => {});
      }
    }, 100);
  };

  const seekTo = (sec: number) => {
    if (audioRef.current) {
      audioRef.current.currentTime = sec;
      if (!isPlaying) audioRef.current.play().catch(() => {});
    }
  };

  const filteredEpisodes = episodes.filter(
    (ep) =>
      ep.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ep.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-[#1a0b04] text-amber-100 flex items-center justify-center text-lg">
        กำลังโหลดคลังคำสอน...
      </div>
    );
  }

  const fallbackParagraphs = currentEp ? cleanHtmlToParagraphs(currentEp.description) : [];

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#160903] text-white font-sans select-none">
      {/* พื้นหลังแสงเงาเคลื่อนไหวสไตล์ Spicy Lyrics */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 -left-32 h-[520px] w-[520px] rounded-full bg-amber-600/35 blur-[130px] animate-pulse" />
        <div
          className="absolute top-1/3 right-[-120px] h-[580px] w-[580px] rounded-full bg-orange-800/35 blur-[150px] animate-pulse"
          style={{ animationDuration: '7s' }}
        />
        <div
          className="absolute -bottom-32 left-1/3 h-[480px] w-[480px] rounded-full bg-amber-900/40 blur-[140px] animate-pulse"
          style={{ animationDuration: '9s' }}
        />
      </div>

      {/* Audio Element จริง */}
      <audio
        ref={audioRef}
        src={currentEp?.audioUrl}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          setDuration(e.currentTarget.duration);
          e.currentTarget.volume = volume;
        }}
      />

      {/* แถบด้านบน */}
      <header className="relative z-20 flex items-center justify-between px-6 py-4 md:px-10">
        <div className="text-sm font-medium text-amber-200/80 tracking-wide">
          {podcastTitle} • {episodes.length} ตอน
        </div>
        <button
          onClick={() => setShowDrawer(true)}
          className="rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/15 px-4 py-2 text-sm font-medium transition cursor-pointer"
        >
          ☰ เลือกตอน / ค้นหา ({episodes.length})
        </button>
      </header>

      {/* โครงสร้างหลัก 2 ฝั่ง */}
      <main className="relative z-10 mx-auto grid max-w-6xl grid-cols-1 md:grid-cols-12 gap-8 px-6 pb-10 pt-2 md:h-[calc(100vh-80px)] items-center">
        {/* ฝั่งซ้าย: การ์ดปกและตัวเล่น */}
        <section className="md:col-span-5 flex flex-col items-center">
          <div className="relative w-full max-w-[340px] aspect-square rounded-2xl overflow-hidden shadow-[0_25px_70px_rgba(0,0,0,0.65)] border border-white/15 bg-black/30">
            {currentEp?.coverUrl && (
              <img
                src={currentEp.coverUrl}
                alt={currentEp.title}
                className="h-full w-full object-cover"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20" />

            {/* ปุ่มควบคุมด้านล่างการ์ด */}
            <div className="absolute bottom-5 inset-x-0 flex items-center justify-center gap-6">
              <button
                onClick={() => seekTo(Math.max(0, currentTime - 10))}
                className="text-white/80 hover:text-white text-xl cursor-pointer"
                title="ถอยหลัง 10 วิ"
              >
                ↺ 10
              </button>
              <button
                onClick={togglePlay}
                className="h-14 w-14 rounded-full bg-white text-black flex items-center justify-center text-2xl shadow-lg hover:scale-105 transition cursor-pointer"
              >
                {isPlaying ? '⏸' : '▶'}
              </button>
              <button
                onClick={() => seekTo(Math.min(duration, currentTime + 10))}
                className="text-white/80 hover:text-white text-xl cursor-pointer"
                title="เดินหน้า 10 วิ"
              >
                10 ↻
              </button>
            </div>
          </div>

          {/* แถบเวลา & ชื่อตอน */}
          <div className="w-full max-w-[340px] mt-5">
            <input
              type="range"
              min={0}
              max={duration || 100}
              value={currentTime}
              onChange={(e) => seekTo(Number(e.target.value))}
              className="w-full accent-amber-400 cursor-pointer"
            />
            <div className="flex justify-between text-xs text-amber-200/70 mt-1">
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(duration)}</span>
            </div>

            <h1 className="mt-3 text-xl font-bold text-white leading-snug">
              {currentEp?.title}
            </h1>
            <p className="text-xs text-amber-200/60 mt-1">
              {syncedLines
                ? '✨ โหมด Interactive Transcript (คลิกข้อความเพื่อข้ามเวลาได้)'
                : '📖 โหมดอ่านคำสอนคู่กับเสียง'}
            </p>
          </div>
        </section>

        {/* ฝั่งขวา: เนื้อหาคำสอนสไตล์ Spicy Lyrics */}
        <section className="md:col-span-7 h-[55vh] md:h-[78vh] overflow-y-auto pr-3 space-y-6 scroll-smooth">
          {syncedLines ? (
            <div className="py-16 space-y-6">
              {syncedLines.map((line, idx) => {
                const isActive = idx === activeIndex;
                const distance = Math.abs(idx - activeIndex);
                return (
                  <div
                    key={idx}
                    ref={isActive ? activeLineRef : null}
                    onClick={() => seekTo(line.time)}
                    className={`cursor-pointer transition-all duration-500 leading-relaxed ${
                      isActive
                        ? 'text-2xl md:text-3xl font-bold text-white scale-[1.02] origin-left drop-shadow-[0_0_20px_rgba(255,200,120,0.45)]'
                        : distance === 1
                        ? 'text-xl md:text-2xl font-medium text-white/55 hover:text-white/90'
                        : 'text-lg md:text-xl text-white/30 blur-[0.5px] hover:blur-0 hover:text-white/80'
                    }`}
                  >
                    {line.text}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-6 space-y-6 select-text">
              {fallbackParagraphs.length > 0 ? (
                fallbackParagraphs.map((para, i) => (
                  <p
                    key={i}
                    className="text-lg md:text-2xl leading-relaxed text-amber-50/90 font-medium"
                  >
                    {para}
                  </p>
                ))
              ) : (
                <p className="text-white/50">ตอนนี้ยังไม่มีข้อความคำอธิบาย</p>
              )}
            </div>
          )}
        </section>
      </main>

      {/* เมนูเลือกตอน + ค้นหาข้ามทุกตอน (Drawer) */}
      {showDrawer && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#1c0d06] border-l border-white/10 h-full flex flex-col p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-amber-100">คลังคำสอน ({filteredEpisodes.length} ตอน)</h2>
              <button
                onClick={() => setShowDrawer(false)}
                className="text-white/70 hover:text-white text-xl px-2 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <input
              type="text"
              placeholder="ค้นหาชื่อตอน หรือคำสอน เช่น ขันธ์ ๕, การให้..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl bg-white/10 border border-white/15 px-4 py-2.5 text-sm text-white placeholder-white/40 focus:outline-none focus:border-amber-400 mb-4"
            />

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {filteredEpisodes.map((ep) => {
                const isSelected = currentEp?.id === ep.id;
                return (
                  <button
                    key={ep.id}
                    onClick={() => selectEpisode(ep)}
                    className={`w-full text-left p-3 rounded-xl flex items-center gap-3 transition cursor-pointer ${
                      isSelected
                        ? 'bg-amber-500/25 border border-amber-400/40'
                        : 'hover:bg-white/10 border border-transparent'
                    }`}
                  >
                    <img
                      src={ep.coverUrl}
                      alt=""
                      className="h-12 w-12 rounded-lg object-cover shrink-0 bg-black/40"
                    />
                    <div className="min-w-0">
                      <div className="font-medium text-sm text-white truncate">{ep.title}</div>
                      <div className="text-xs text-amber-200/60 mt-0.5">{ep.duration}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}