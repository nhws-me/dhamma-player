'use client';

import React, { useState, useEffect, useRef } from 'react';

interface Episode {
  title: string;
  audioUrl: string;
  image?: string;
  pubDate?: string;
  description?: string;
}

interface TranscriptLine {
  time: number;
  text: string;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export default function DhammaPlayerPage() {
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [currentEp, setCurrentEp] = useState<Episode | null>(null);
  const [transcript, setTranscript] = useState<TranscriptLine[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const activeLineRef = useRef<HTMLButtonElement | null>(null);

  // 1. ดึง RSS และกรองเฉพาะตอนที่มีไฟล์ .srt ใน index.json
  useEffect(() => {
    async function loadData() {
      try {
        const [rssRes, indexRes] = await Promise.all([
          fetch('/api/rss'),
          fetch('/transcripts/index.json'),
        ]);
        const rssData = await rssRes.json();
        const availableTitles: string[] = indexRes.ok ? await indexRes.json() : [];
        const allEpisodes: Episode[] = Array.isArray(rssData)
          ? rssData
          : rssData.episodes || [];

        const titleSet = new Set(availableTitles.map((t) => t.trim()));
        const filtered = allEpisodes.filter((ep) => titleSet.has(ep.title.trim()));

        setEpisodes(filtered);
        if (filtered.length > 0) {
          setCurrentEp(filtered[0]);
        }
      } catch (err) {
        console.error('Failed to load episodes:', err);
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, []);

  // 2. โหลดไฟล์ JSON ของตอนที่เลือก
  useEffect(() => {
    if (!currentEp) return;
    setTranscript([]);
    setCurrentTime(0);
    setIsPlaying(false);

    fetch(`/transcripts/${encodeURIComponent(currentEp.title.trim())}.json`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setTranscript(Array.isArray(data) ? data : []))
      .catch(() => setTranscript([]));
  }, [currentEp]);

  // 3. คำนวณบรรทัดที่กำลังพูดอยู่
  const activeIndex = transcript.reduce((acc, line, idx) => {
    return currentTime >= line.time ? idx : acc;
  }, 0);

  // 4. เลื่อนข้อความให้อยู่กลางจออัตโนมัติ
  useEffect(() => {
    if (activeLineRef.current) {
      activeLineRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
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

  const seekTo = (time: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = Math.max(0, Math.min(time, duration || time));
    setCurrentTime(audio.currentTime);
    if (!isPlaying) {
      audio.play();
    }
  };

  const filteredEpisodes = episodes.filter((ep) =>
    ep.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const coverImg =
    currentEp?.image ||
    'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&q=80';
  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-zinc-950 text-white select-none">
      {/* พื้นหลังเบลอเคลื่อนไหวสไตล์ Spicy Lyrics */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <img
          src={coverImg}
          alt=""
          className="animate-spicy-bg h-full w-full object-cover opacity-45 blur-[90px] saturate-150"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/65" />
      </div>

      {/* Audio Element */}
      {currentEp && (
        <audio
          ref={audioRef}
          src={currentEp.audioUrl}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={() => setIsPlaying(false)}
        />
      )}

      {/* แถบเมนูด้านบน */}
      <header className="relative z-20 flex items-center justify-between px-6 py-4 md:px-10">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-2.5 w-2.5 rounded-full bg-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.9)]" />
          <span className="text-sm font-medium tracking-wide text-white/80">
            คลังคำสอนพระมงคลเทพมุนี
          </span>
        </div>
        <button
          onClick={() => setIsDrawerOpen(true)}
          className="flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm font-medium backdrop-blur-md transition hover:bg-white/20"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h10" />
          </svg>
          <span>เลือกตอน ({episodes.length})</span>
        </button>
      </header>

      {/* พื้นที่หลัก: ซ้าย Player / ขวา Interactive Lyrics */}
      {isLoading ? (
        <div className="relative z-10 flex h-[80vh] items-center justify-center text-white/60">
          กำลังโหลดคลังคำสอน...
        </div>
      ) : !currentEp ? (
        <div className="relative z-10 flex h-[80vh] flex-col items-center justify-center gap-2 px-6 text-center text-white/70">
          <p className="text-lg font-medium">ยังไม่พบตอนที่มีไฟล์ซับไตเติล</p>
          <p className="text-sm text-white/50">
            กรุณารัน python convert_srt.py และตรวจสอบว่าชื่อไฟล์ .srt ตรงกับชื่อตอนบน Spotify
          </p>
        </div>
      ) : (
        <main className="relative z-10 mx-auto grid h-[calc(100vh-76px)] max-w-7xl grid-cols-1 gap-6 px-6 pb-8 md:grid-cols-12 md:px-10">
          {/* ฝั่งซ้าย: ปก + ตัวเล่นเสียง Glassmorphism */}
          <section className="flex flex-col justify-center md:col-span-5 lg:col-span-4">
            <div className="rounded-3xl border border-white/10 bg-white/[0.06] p-6 shadow-2xl backdrop-blur-2xl">
              <div className="mb-5 aspect-square w-full overflow-hidden rounded-2xl shadow-xl">
                <img
                  src={coverImg}
                  alt={currentEp.title}
                  className="h-full w-full object-cover"
                />
              </div>

              <h1 className="mb-1 line-clamp-2 text-xl font-bold leading-snug text-white">
                {currentEp.title}
              </h1>
              <p className="mb-6 text-xs font-medium text-amber-300/90">
                Interactive Transcript • คลิกข้อความเพื่อข้ามเวลา
              </p>

              {/* แถบเวลา */}
              <div className="mb-5">
                <div
                  className="group relative h-1.5 w-full cursor-pointer rounded-full bg-white/20"
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const ratio = (e.clientX - rect.left) / rect.width;
                    seekTo(ratio * duration);
                  }}
                >
                  <div
                    className="h-full rounded-full bg-white transition-all duration-150"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                <div className="mt-2 flex justify-between text-xs text-white/55">
                  <span>{formatTime(currentTime)}</span>
                  <span>{formatTime(duration)}</span>
                </div>
              </div>

              {/* ปุ่มควบคุม */}
              <div className="flex items-center justify-center gap-6">
                <button
                  onClick={() => seekTo(currentTime - 15)}
                  className="rounded-full p-2.5 text-white/75 transition hover:bg-white/10 hover:text-white"
                  title="ย้อนหลัง 15 วินาที"
                >
                  <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12.066 11.2a1 1 0 000 1.6l5.334 4A1 1 0 0019 16V8a1 1 0 00-1.6-.8l-5.333 4zM4.066 11.2a1 1 0 000 1.6l5.334 4A1 1 0 0011 16V8a1 1 0 00-1.6-.8l-5.334 4z" />
                  </svg>
                </button>

                <button
                  onClick={togglePlay}
                  className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-zinc-950 shadow-lg transition hover:scale-105 active:scale-95"
                  title={isPlaying ? 'หยุดชั่วคราว' : 'เล่น'}
                >
                  {isPlaying ? (
                    <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M6 5h4v14H6zm8 0h4v14h-4z" />
                    </svg>
                  ) : (
                    <svg className="ml-0.5 h-6 w-6" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  )}
                </button>

                <button
                  onClick={() => seekTo(currentTime + 15)}
                  className="rounded-full p-2.5 text-white/75 transition hover:bg-white/10 hover:text-white"
                  title="เดินหน้า 15 วินาที"
                >
                  <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M11.933 12.8a1 1 0 000-1.6L6.6 7.2A1 1 0 005 8v8a1 1 0 001.6.8l5.333-4zM19.933 12.8a1 1 0 000-1.6l-5.333-4A1 1 0 0013 8v8a1 1 0 001.6.8l5.333-4z" />
                  </svg>
                </button>
              </div>
            </div>
          </section>

          {/* ฝั่งขวา: เนื้อหาคำสอนสไตล์ Spicy Lyrics */}
          <section className="lyrics-mask no-scrollbar flex h-full flex-col overflow-y-auto px-2 py-[28vh] md:col-span-7 md:px-8 lg:col-span-8">
            <div className="flex flex-col gap-6">
              {transcript.map((line, idx) => {
                const isActive = idx === activeIndex;
                const isPast = idx < activeIndex;
                return (
                  <button
                    key={`${line.time}-${idx}`}
                    ref={isActive ? activeLineRef : null}
                    onClick={() => seekTo(line.time)}
                    className={`origin-left text-left transition-all duration-500 ease-out ${
                      isActive
                        ? 'scale-[1.03] text-2xl font-bold leading-relaxed text-white drop-shadow-[0_2px_18px_rgba(255,255,255,0.35)] md:text-3xl'
                        : isPast
                        ? 'text-xl font-medium leading-relaxed text-white/30 hover:text-white/70 md:text-2xl'
                        : 'text-xl font-medium leading-relaxed text-white/40 blur-[0.4px] hover:text-white/80 hover:blur-0 md:text-2xl'
                    }`}
                  >
                    {line.text}
                  </button>
                );
              })}
            </div>
          </section>
        </main>
      )}

      {/* แถบสไลด์เลือกตอน (Drawer) */}
      {isDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm">
          <div className="flex h-full w-full max-w-md flex-col border-l border-white/10 bg-zinc-900/95 p-6 shadow-2xl backdrop-blur-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">ตอนที่มี Interactive Transcript</h2>
              <button
                onClick={() => setIsDrawerOpen(false)}
                className="rounded-full p-2 text-white/60 hover:bg-white/10 hover:text-white"
              >
                ✕
              </button>
            </div>

            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาชื่อตอน..."
              className="mb-4 w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white placeholder-white/40 outline-none focus:border-amber-400/60"
            />

            <div className="no-scrollbar flex-1 space-y-2 overflow-y-auto">
              {filteredEpisodes.map((ep) => {
                const isSelected = currentEp?.title === ep.title;
                return (
                  <button
                    key={ep.title}
                    onClick={() => {
                      setCurrentEp(ep);
                      setIsDrawerOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl p-3 text-left transition ${
                      isSelected
                        ? 'border border-amber-400/40 bg-amber-400/15 text-white'
                        : 'border border-transparent bg-white/5 text-white/80 hover:bg-white/10'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{ep.title}</p>
                      <p className="mt-0.5 text-xs text-amber-300/80">✨ พร้อมคำบรรยาย</p>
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