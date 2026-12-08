'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';

interface Episode {
  title: string;
  audioUrl: string;
  image?: string;
  pubDate?: string;
  description?: string;
}

interface RawTranscriptItem {
  time?: number;
  start?: number;
  end?: number;
  text: string;
}

interface TranscriptSegment {
  start: number;
  end: number;
  text: string;
}

interface ThemePalette {
  id: string;
  label: string;
  base: [number, number, number];
  orbs: [number, number, number][];
}

type LayoutMode = 'blend' | 'left' | 'right' | 'off';

const PORTRAIT_PHOTOS = [
  '/luangpu.jpg',
  '/LuangPuPhotos01.jpg',
  '/LuangPuPhotos02.jpg',
  '/LuangPuPhotos03.jpg',
  '/LuangPuPhotos04.jpg',
  '/LuangPuPhotos05.jpg',
];
const FAVICON_SRC = '/100.png';

const LAYOUT_MODES: { id: LayoutMode; label: string }[] = [
  { id: 'blend', label: 'กลืนฉากหลัง' },
  { id: 'left', label: 'หลวงปู่อยู่ซ้าย' },
  { id: 'right', label: 'หลวงปู่อยู่ขวา' },
  { id: 'off', label: 'ปิดรูป' },
];

const THEMES: ThemePalette[] = [
  {
    id: 'amber',
    label: 'อำพันอบอุ่น',
    base: [46, 14, 3],
    orbs: [
      [235, 90, 14],
      [190, 48, 6],
      [252, 136, 32],
      [22, 5, 1],
      [135, 28, 4],
      [15, 3, 1],
    ],
  },
  {
    id: 'midnight',
    label: 'รัตติกาลสงบ',
    base: [8, 12, 28],
    orbs: [
      [38, 92, 192],
      [22, 54, 132],
      [82, 138, 236],
      [4, 6, 16],
      [52, 44, 150],
      [3, 5, 14],
    ],
  },
  {
    id: 'jade',
    label: 'หยกพนา',
    base: [6, 24, 16],
    orbs: [
      [22, 136, 88],
      [12, 84, 58],
      [54, 182, 124],
      [3, 12, 8],
      [16, 110, 90],
      [2, 10, 7],
    ],
  },
  {
    id: 'lotus',
    label: 'กลีบบัว',
    base: [30, 8, 19],
    orbs: [
      [196, 50, 108],
      [120, 22, 68],
      [236, 98, 142],
      [14, 3, 9],
      [148, 36, 100],
      [10, 2, 7],
    ],
  },
  {
    id: 'saffron',
    label: 'ทองสุวรรณ',
    base: [42, 26, 4],
    orbs: [
      [224, 154, 24],
      [172, 106, 10],
      [248, 194, 62],
      [20, 12, 2],
      [142, 84, 8],
      [14, 8, 1],
    ],
  },
  {
    id: 'royal-indigo',
    label: 'ม่วงดอกบัว',
    base: [22, 10, 38],
    orbs: [
      [126, 62, 214],
      [78, 34, 148],
      [168, 104, 244],
      [10, 4, 18],
      [96, 44, 176],
      [8, 3, 14],
    ],
  },
  {
    id: 'deep-teal',
    label: 'ครามมหรรณพ',
    base: [5, 24, 28],
    orbs: [
      [20, 146, 162],
      [12, 92, 112],
      [56, 192, 206],
      [2, 11, 14],
      [16, 118, 134],
      [2, 9, 11],
    ],
  },
  {
    id: 'sandalwood',
    label: 'ไม้จันทน์หอม',
    base: [36, 20, 11],
    orbs: [
      [178, 104, 58],
      [130, 68, 34],
      [212, 142, 92],
      [18, 9, 5],
      [110, 56, 28],
      [14, 7, 4],
    ],
  },
  {
    id: 'dawn-rose',
    label: 'อรุณรุ่ง',
    base: [38, 14, 18],
    orbs: [
      [218, 86, 94],
      [158, 48, 62],
      [246, 132, 124],
      [18, 6, 8],
      [176, 62, 74],
      [14, 4, 6],
    ],
  },
  {
    id: 'deep-emerald',
    label: 'มรกตเข้ม',
    base: [4, 22, 12],
    orbs: [
      [16, 142, 72],
      [10, 88, 46],
      [48, 186, 106],
      [2, 10, 6],
      [14, 112, 62],
      [2, 8, 5],
    ],
  },
  {
    id: 'sapphire-dusk',
    label: 'น้ำเงินไพลิน',
    base: [6, 16, 36],
    orbs: [
      [32, 106, 212],
      [18, 64, 146],
      [74, 152, 246],
      [3, 8, 18],
      [24, 82, 178],
      [2, 6, 14],
    ],
  },
  {
    id: 'garnet-glow',
    label: 'พลอยโกเมน',
    base: [34, 6, 10],
    orbs: [
      [194, 34, 52],
      [128, 16, 30],
      [232, 74, 88],
      [16, 2, 4],
      [154, 24, 40],
      [12, 2, 3],
    ],
  },
  {
    id: 'misty-slate',
    label: 'หมอกขุนเขา',
    base: [16, 20, 26],
    orbs: [
      [84, 106, 132],
      [52, 68, 88],
      [124, 148, 174],
      [8, 10, 14],
      [66, 84, 106],
      [6, 8, 11],
    ],
  },
  {
    id: 'roasted-espresso',
    label: 'กาแฟคั่วเข้ม',
    base: [26, 16, 10],
    orbs: [
      [134, 84, 52],
      [92, 54, 32],
      [172, 116, 78],
      [12, 7, 4],
      [108, 66, 40],
      [9, 5, 3],
    ],
  },
];

const SPEEDS = [0.75, 1.0, 1.25, 1.5];

const FLUID_ORBS_CONFIG = [
  { cx: 0.22, cy: 0.28, rx: 0.26, ry: 0.22, sx: 0.42, sy: 0.31, phase: 0.0, size: 0.58, alpha: 0.9, isShadow: false },
  { cx: 0.78, cy: 0.72, rx: 0.28, ry: 0.24, sx: -0.36, sy: 0.44, phase: 1.4, size: 0.64, alpha: 0.84, isShadow: false },
  { cx: 0.52, cy: 0.35, rx: 0.3, ry: 0.25, sx: 0.51, sy: -0.39, phase: 2.7, size: 0.5, alpha: 0.75, isShadow: false },
  { cx: 0.3, cy: 0.75, rx: 0.25, ry: 0.28, sx: -0.46, sy: -0.33, phase: 4.1, size: 0.56, alpha: 0.9, isShadow: true },
  { cx: 0.75, cy: 0.25, rx: 0.24, ry: 0.26, sx: 0.38, sy: 0.48, phase: 5.2, size: 0.54, alpha: 0.8, isShadow: false },
  { cx: 0.5, cy: 0.55, rx: 0.32, ry: 0.22, sx: -0.54, sy: 0.29, phase: 3.3, size: 0.52, alpha: 0.88, isShadow: true },
];

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function normalizeTranscript(raw: unknown, audioDur: number): TranscriptSegment[] {
  if (!Array.isArray(raw)) return [];
  const list = raw.filter((item): item is RawTranscriptItem => Boolean(item && typeof item.text === 'string'));
  return list.map((item, idx) => {
    const start = typeof item.start === 'number' ? item.start : typeof item.time === 'number' ? item.time : 0;
    let end = typeof item.end === 'number' ? item.end : 0;
    if (!end || end <= start) {
      const nextItem = list[idx + 1];
      const nextStart =
        nextItem && (typeof nextItem.start === 'number' ? nextItem.start : typeof nextItem.time === 'number' ? nextItem.time : 0);
      end = nextStart > start ? nextStart : Math.max(start + 4, audioDur || start + 6);
    }
    return { start, end, text: item.text };
  });
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function extractPaletteFromImage(imgUrl: string): Promise<ThemePalette | null> {
  return new Promise((resolve) => {
    if (!imgUrl) return resolve(null);
    const img = new Image();
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        const size = 24;
        c.width = size;
        c.height = size;
        const ctx = c.getContext('2d');
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0, size, size);
        const data = ctx.getImageData(0, 0, size, size).data;

        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let count = 0;

        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] < 128) continue;
          rSum += data[i];
          gSum += data[i + 1];
          bSum += data[i + 2];
          count++;
        }
        if (!count) return resolve(null);

        const rAvg = rSum / count;
        const gAvg = gSum / count;
        const bAvg = bSum / count;

        const base: [number, number, number] = [
          clampByte(rAvg * 0.24),
          clampByte(gAvg * 0.24),
          clampByte(bAvg * 0.24),
        ];
        const warmBright: [number, number, number] = [
          clampByte(rAvg * 1.18 + 26),
          clampByte(gAvg * 1.05 + 14),
          clampByte(bAvg * 0.92 + 8),
        ];
        const midTone: [number, number, number] = [
          clampByte(rAvg * 0.95),
          clampByte(gAvg * 0.86),
          clampByte(bAvg * 0.82),
        ];
        const softAccent: [number, number, number] = [
          clampByte(rAvg * 1.28 + 34),
          clampByte(gAvg * 1.12 + 18),
          clampByte(bAvg * 0.96 + 12),
        ];
        const shadowDark: [number, number, number] = [
          clampByte(rAvg * 0.14),
          clampByte(gAvg * 0.14),
          clampByte(bAvg * 0.14),
        ];

        resolve({
          id: 'auto-luangpu',
          label: 'สีตามรูปหลวงปู่',
          base,
          orbs: [warmBright, midTone, softAccent, shadowDark, midTone, shadowDark],
        });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = imgUrl;
  });
}

function pickInitialEpisode(list: Episode[]): Episode | null {
  if (list.length === 0) return null;
  if (list.length === 1) return list[0];
  const randomIdx = 1 + Math.floor(Math.random() * (list.length - 1));
  return list[randomIdx];
}

function pickRandomEpisodeExcluding(list: Episode[], currentTitle?: string): Episode | null {
  if (list.length === 0) return null;
  if (list.length === 1) return list[0];
  const candidates = list.filter((ep) => ep.title.trim() !== (currentTitle || '').trim());
  const pool = candidates.length > 0 ? candidates : list;
  return pool[Math.floor(Math.random() * pool.length)];
}

function pickRandomSegmentStart(segs: TranscriptSegment[], audioDur: number): number {
  if (segs.length > 0) {
    const safePool = segs.filter((s) => s.start < Math.max(0, audioDur - 15) || audioDur <= 0);
    const chosenPool = safePool.length > 0 ? safePool : segs;
    const pick = chosenPool[Math.floor(Math.random() * chosenPool.length)];
    return Math.max(0, pick.start);
  }
  if (audioDur > 20) {
    return Math.floor(Math.random() * (audioDur - 15));
  }
  return 0;
}

function LayoutModeIcon({ mode }: { mode: LayoutMode }) {
  if (mode === 'blend') {
    return (
      <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="8" cy="12" r="4.5" fill="currentColor" fillOpacity="0.3" />
        <path d="M14 8h7M14 12h7M14 16h5" strokeLinecap="round" />
      </svg>
    );
  }
  if (mode === 'left') {
    return (
      <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3" y="4" width="8" height="16" rx="1.5" fill="currentColor" fillOpacity="0.35" />
        <path d="M14 8h7M14 12h7M14 16h5" strokeLinecap="round" />
      </svg>
    );
  }
  if (mode === 'right') {
    return (
      <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M3 8h7M3 12h7M5 16h5" strokeLinecap="round" />
        <rect x="13" y="4" width="8" height="16" rx="1.5" fill="currentColor" fillOpacity="0.35" />
      </svg>
    );
  }
  return (
    <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M4 7h16M4 11h16M4 15h16M4 19h10" strokeLinecap="round" />
    </svg>
  );
}

export default function DhammaPlayerPage() {
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [currentEp, setCurrentEp] = useState<Episode | null>(null);
  const [transcript, setTranscript] = useState<TranscriptSegment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [portraitFailed, setPortraitFailed] = useState(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speedIdx, setSpeedIdx] = useState(1);

  const [layoutMode, setLayoutMode] = useState<LayoutMode>('blend');
  const [photoIdx, setPhotoIdx] = useState(0);
  const [fontScale, setFontScale] = useState(1.0);
  const [autoTheme, setAutoTheme] = useState<ThemePalette | null>(null);
  const [useAutoColor, setUseAutoColor] = useState(true);
  const [themeIdx, setThemeIdx] = useState(0);

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [episodeSearch, setEpisodeSearch] = useState('');
  const [showResumeScroll, setShowResumeScroll] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lyricsContainerRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const userScrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const pendingRandomStartRef = useRef<{ active: boolean; autoPlay: boolean; fromStart?: boolean }>({
    active: true,
    autoPlay: false,
    fromStart: false,
  });

  const isScrubbingRef = useRef(false);
  const userScrollingRef = useRef(false);
  const activeIdxRef = useRef(-1);

  const isPlayingRef = useRef(false);
  const activeThemeRef = useRef<ThemePalette>(THEMES[0]);
  const transcriptRef = useRef<TranscriptSegment[]>([]);
  const durationRef = useRef(0);

  const activeTheme: ThemePalette =
    useAutoColor && autoTheme ? autoTheme : THEMES[themeIdx] || THEMES[0];

  isPlayingRef.current = isPlaying;
  activeThemeRef.current = activeTheme;
  transcriptRef.current = transcript;
  durationRef.current = duration;

  useEffect(() => {
    let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.type = 'image/png';
    link.href = FAVICON_SRC;
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMsg(null);
    }, 2200);
  }, []);

  const activePortraitSrc = PORTRAIT_PHOTOS[photoIdx] || PORTRAIT_PHOTOS[0];

  useEffect(() => {
    setPortraitFailed(false);
    extractPaletteFromImage(activePortraitSrc).then((pal) => {
      if (pal) setAutoTheme(pal);
    });
  }, [activePortraitSrc]);

  const applyDepthStyles = useCallback((activeIdx: number, nowSec: number) => {
    const container = lyricsContainerRef.current;
    if (!container) return;
    const rows = container.querySelectorAll<HTMLElement>('.lyric-line');
    const segs = transcriptRef.current;

    const activeColor = 'rgba(255, 255, 255, 0.78)';
    const dimColor = 'rgba(72, 70, 72, 0.88)';

    rows.forEach((row, idx) => {
      const textSpan = row.querySelector<HTMLElement>('.lyric-text');
      const dist = activeIdx === -1 ? idx : Math.abs(idx - activeIdx);

      row.classList.toggle('is-active', idx === activeIdx);
      row.classList.toggle('is-past', activeIdx !== -1 && idx < activeIdx);

      if (idx === activeIdx && segs[idx]) {
        row.style.opacity = '0.72';
        row.style.filter = 'blur(0.9px)';
        row.style.color = activeColor;
        row.style.textShadow = '0 0 12px rgba(255, 255, 255, 0.16)';
        const seg = segs[idx];
        const dur = Math.max(0.5, seg.end - seg.start);
        const pct = Math.max(0, Math.min(100, ((nowSec - seg.start) / dur) * 100));
        if (textSpan) {
          textSpan.style.color = activeColor;
          textSpan.style.setProperty('--sweep', `${pct.toFixed(1)}%`);
        }
      } else {
        const visibleOpacity = Math.max(0.45, 0.82 - dist * 0.06);
        const blurPx = Math.min(2.0, 0.8 + dist * 0.25);
        row.style.opacity = visibleOpacity.toFixed(2);
        row.style.filter = `blur(${blurPx.toFixed(2)}px)`;
        row.style.color = dimColor;
        row.style.textShadow = 'none';
        if (textSpan) {
          textSpan.style.color = dimColor;
          textSpan.style.removeProperty('--sweep');
        }
      }
    });
  }, []);

  const scrollToActiveLine = useCallback((idx: number, force = false) => {
    if ((userScrollingRef.current && !force) || idx < 0) return;
    const container = lyricsContainerRef.current;
    if (!container) return;
    const row = container.querySelector<HTMLElement>(`[data-idx="${idx}"]`);
    if (!row) return;
    const targetTop = row.offsetTop - container.clientHeight * 0.16;
    container.scrollTo({
      top: Math.max(0, targetTop),
      behavior: 'smooth',
    });
  }, []);

  const seekTo = useCallback(
    (sec: number, autoPlay = false) => {
      const audio = audioRef.current;
      const maxDur = durationRef.current || audio?.duration || sec;
      const clamped = Math.max(0, Math.min(sec, maxDur || sec));

      if (audio) {
        audio.currentTime = clamped;
        if (autoPlay) {
          audio.play().catch(() => {});
        }
      }
      setCurrentTime(clamped);

      const segs = transcriptRef.current;
      const newIdx = segs.findIndex((s) => clamped >= s.start && clamped < s.end);
      activeIdxRef.current = newIdx;
      applyDepthStyles(newIdx, clamped);
      if (newIdx !== -1) {
        scrollToActiveLine(newIdx, true);
      }
    },
    [applyDepthStyles, scrollToActiveLine]
  );

  const applyPendingRandomSegmentIfReady = useCallback(
    (segs: TranscriptSegment[], audioDur: number) => {
      if (!pendingRandomStartRef.current.active) return;
      const shouldPlay = pendingRandomStartRef.current.autoPlay;
      const targetSec = pendingRandomStartRef.current.fromStart
        ? Math.max(0, segs[0]?.start ?? 0)
        : pickRandomSegmentStart(segs, audioDur);
      pendingRandomStartRef.current = { active: false, autoPlay: false, fromStart: false };
      userScrollingRef.current = false;
      setShowResumeScroll(false);
      seekTo(targetSec, shouldPlay);
    },
    [seekTo]
  );

  useEffect(() => {
    async function loadData() {
      try {
        const [rssRes, indexRes] = await Promise.all([
          fetch('/api/rss'),
          fetch('/transcripts/index.json'),
        ]);
        const rssData = await rssRes.json();
        const availableTitles: string[] = indexRes.ok ? await indexRes.json() : [];
        const allEpisodes: Episode[] = Array.isArray(rssData) ? rssData : rssData.episodes || [];

        const titleSet = new Set(availableTitles.map((t) => t.trim()));
        const filtered = allEpisodes.filter((ep) => titleSet.has(ep.title.trim()));

        setEpisodes(filtered);
        const epParam = new URLSearchParams(window.location.search).get('ep')?.trim();
        const sharedEp = epParam
          ? filtered.find((ep) => ep.title.trim() === epParam)
          : undefined;
        const picked = sharedEp || pickInitialEpisode(filtered);
        if (picked) {
          pendingRandomStartRef.current = {
            active: true,
            autoPlay: false,
            fromStart: Boolean(sharedEp),
          };
          setCurrentEp(picked);
        }
      } catch (err) {
        console.error('Failed to load episodes:', err);
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, []);

  useEffect(() => {
    if (!currentEp) return;
    const nextUrl = `${window.location.pathname}?ep=${encodeURIComponent(currentEp.title.trim())}`;
    window.history.replaceState(null, '', nextUrl);
    setTranscript([]);
    setCurrentTime(0);
    setDuration(0);
    activeIdxRef.current = -1;
    userScrollingRef.current = false;
    setShowResumeScroll(false);

    fetch(`/transcripts/${encodeURIComponent(currentEp.title.trim())}.json`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        const normalized = normalizeTranscript(data, durationRef.current);
        setTranscript(normalized);
        if (normalized.length > 0 && pendingRandomStartRef.current.active) {
          applyPendingRandomSegmentIfReady(normalized, durationRef.current);
        }
      })
      .catch(() => setTranscript([]));

    const audio = audioRef.current;
    if (audio && currentEp.audioUrl) {
      audio.src = currentEp.audioUrl;
      audio.volume = 1;
      audio.playbackRate = SPEEDS[speedIdx];
      audio.load();
      if (!pendingRandomStartRef.current.active && pendingRandomStartRef.current.autoPlay) {
        audio.play().catch(() => {});
      }
    }
  }, [currentEp, speedIdx, applyPendingRandomSegmentIfReady]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = 1;
      audioRef.current.playbackRate = SPEEDS[speedIdx];
    }
  }, [speedIdx]);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !audio.src) {
      showToast('ยังไม่มีไฟล์เสียงสำหรับตอนนี้');
      return;
    }
    audio.volume = 1;
    if (isPlayingRef.current) {
      audio.pause();
    } else {
      audio.play().catch(() => showToast('กรุณากดเล่นอีกครั้ง'));
    }
  }, [showToast]);

  const jumpSegment = useCallback(
    (delta: number) => {
      const segs = transcriptRef.current;
      if (!segs.length) return;
      const cur = activeIdxRef.current;
      const baseIdx = cur === -1 ? 0 : cur;
      const targetIdx = Math.max(0, Math.min(segs.length - 1, baseIdx + delta));
      userScrollingRef.current = false;
      setShowResumeScroll(false);
      seekTo(segs[targetIdx].start, true);
    },
    [seekTo]
  );

  const handleShareEpisode = useCallback(async () => {
    if (!currentEp) return;
    const shareUrl = `${window.location.origin}${window.location.pathname}?ep=${encodeURIComponent(
      currentEp.title.trim()
    )}`;
    const shareTitle = currentEp.title;
    const shareText = `รับฟังโอวาท: ${currentEp.title} — พระมงคลเทพมุนี`;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: shareTitle, text: shareText, url: shareUrl });
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const ta = document.createElement('textarea');
        ta.value = shareUrl;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      showToast('คัดลอกลิงก์แชร์ตอนแล้ว');
    } catch {
      showToast('ไม่สามารถคัดลอกลิงก์ได้');
    }
  }, [currentEp, showToast]);

  const cycleLayoutMode = useCallback(() => {
    setLayoutMode((prev) => {
      const idx = LAYOUT_MODES.findIndex((m) => m.id === prev);
      const next = LAYOUT_MODES[(idx + 1) % LAYOUT_MODES.length];
      showToast(`รูปแบบ: ${next.label}`);
      return next.id;
    });
  }, [showToast]);

  const cycleColorTheme = useCallback(() => {
    if (useAutoColor && autoTheme) {
      setUseAutoColor(false);
      setThemeIdx(0);
      showToast(`ธีม: ${THEMES[0].label}`);
      return;
    }
    const nextIdx = themeIdx + 1;
    if (nextIdx >= THEMES.length && autoTheme) {
      setUseAutoColor(true);
      showToast(`ธีม: ${autoTheme.label}`);
    } else {
      setUseAutoColor(false);
      const wrapped = nextIdx % THEMES.length;
      setThemeIdx(wrapped);
      showToast(`ธีม: ${THEMES[wrapped].label}`);
    }
  }, [useAutoColor, autoTheme, themeIdx, showToast]);

  const cyclePortraitPhoto = useCallback(() => {
    setUseAutoColor(true);
    setPhotoIdx((prev) => {
      const next = (prev + 1) % PORTRAIT_PHOTOS.length;
      showToast(`รูปหลวงปู่ (${next + 1}/${PORTRAIT_PHOTOS.length})`);
      return next;
    });
  }, [showToast]);

  const switchRandomColorTheme = useCallback(() => {
    if (THEMES.length <= 1) return;
    let nextIdx = Math.floor(Math.random() * THEMES.length);
    if (!useAutoColor && nextIdx === themeIdx) {
      nextIdx = (themeIdx + 1) % THEMES.length;
    }
    setUseAutoColor(false);
    setThemeIdx(nextIdx);
  }, [useAutoColor, themeIdx]);

  const handleSelectEpisode = useCallback(
    (ep: Episode) => {
      pendingRandomStartRef.current = { active: false, autoPlay: true };
      setCurrentEp(ep);
      switchRandomColorTheme();
      setIsDrawerOpen(false);
    },
    [switchRandomColorTheme]
  );

  const handleRandomDhamma = useCallback(() => {
    if (episodes.length === 0) {
      showToast('ยังไม่มีรายการคำสอน');
      return;
    }
    const nextEp = pickRandomEpisodeExcluding(episodes, currentEp?.title);
    if (!nextEp) return;

    setUseAutoColor(true);
    if (PORTRAIT_PHOTOS.length > 1) {
      setPhotoIdx((prev) => {
        let next = Math.floor(Math.random() * PORTRAIT_PHOTOS.length);
        if (next === prev) next = (prev + 1) % PORTRAIT_PHOTOS.length;
        return next;
      });
    }
    const isSameEpisode = nextEp.title.trim() === (currentEp?.title || '').trim();

    if (!isSameEpisode) {
      pendingRandomStartRef.current = { active: true, autoPlay: true, fromStart: true };
      setCurrentEp(nextEp);
      showToast(`สุ่มรับฟังโอวาท: ${nextEp.title}`);
    } else {
      const targetSec = Math.max(0, transcriptRef.current[0]?.start ?? 0);
      userScrollingRef.current = false;
      setShowResumeScroll(false);
      seekTo(targetSec, true);
      showToast(`เริ่มฟังตั้งแต่ต้น: ${nextEp.title}`);
    }
  }, [episodes, currentEp, seekTo, showToast]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const scale = 0.5;
    let canvasW = Math.max(320, Math.floor(window.innerWidth * scale));
    let canvasH = Math.max(240, Math.floor(window.innerHeight * scale));
    canvas.width = canvasW;
    canvas.height = canvasH;

    const handleResize = () => {
      canvasW = Math.max(320, Math.floor(window.innerWidth * scale));
      canvasH = Math.max(240, Math.floor(window.innerHeight * scale));
      canvas.width = canvasW;
      canvas.height = canvasH;
    };
    window.addEventListener('resize', handleResize);

    let fluidTime = 0;
    let lastTs = performance.now();
    let rafId = 0;

    const currentColors = {
      base: [...THEMES[0].base] as [number, number, number],
      orbs: THEMES[0].orbs.map((c) => [...c] as [number, number, number]),
    };

    const tick = (nowTs: number) => {
      const dt = Math.min(0.05, (nowTs - lastTs) / 1000);
      lastTs = nowTs;

      const playBoost = isPlayingRef.current ? 1.2 : 1.0;
      fluidTime += dt * playBoost;

      const targetTheme = activeThemeRef.current || THEMES[0];
      const colorLerp = Math.min(1, dt * 3.5);
      for (let i = 0; i < 3; i++) {
        currentColors.base[i] = lerp(currentColors.base[i], targetTheme.base[i], colorLerp);
      }
      for (let k = 0; k < FLUID_ORBS_CONFIG.length; k++) {
        for (let i = 0; i < 3; i++) {
          currentColors.orbs[k][i] = lerp(currentColors.orbs[k][i], targetTheme.orbs[k][i], colorLerp);
        }
      }

      const [br, bg, bb] = currentColors.base;
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = `rgb(${br | 0}, ${bg | 0}, ${bb | 0})`;
      ctx.fillRect(0, 0, canvasW, canvasH);

      const maxDim = Math.max(canvasW, canvasH);
      for (let i = 0; i < FLUID_ORBS_CONFIG.length; i++) {
        const orb = FLUID_ORBS_CONFIG[i];
        const x = (orb.cx + Math.sin(fluidTime * orb.sx + orb.phase) * orb.rx) * canvasW;
        const y = (orb.cy + Math.cos(fluidTime * orb.sy + orb.phase * 1.3) * orb.ry) * canvasH;
        const breathe = 1 + 0.16 * Math.sin(fluidTime * 0.75 + orb.phase);
        const radius = orb.size * maxDim * breathe;

        const [r, g, b] = currentColors.orbs[i];
        const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
        grad.addColorStop(0, `rgba(${r | 0}, ${g | 0}, ${b | 0}, ${orb.alpha})`);
        grad.addColorStop(0.55, `rgba(${r | 0}, ${g | 0}, ${b | 0}, ${(orb.alpha * 0.45).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${r | 0}, ${g | 0}, ${b | 0}, 0)`);

        ctx.globalCompositeOperation = orb.isShadow ? 'source-over' : 'screen';
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      const audio = audioRef.current;
      if (isPlayingRef.current && !isScrubbingRef.current && audio) {
        const now = audio.currentTime || 0;
        setCurrentTime(now);

        const segs = transcriptRef.current;

        const newIdx = segs.findIndex((s) => now >= s.start && now < s.end);
        if (newIdx !== activeIdxRef.current) {
          activeIdxRef.current = newIdx;
          if (newIdx !== -1) {
            scrollToActiveLine(newIdx, false);
          }
        }
        applyDepthStyles(activeIdxRef.current, now);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
    };
  }, [applyDepthStyles, scrollToActiveLine, seekTo]);

  useEffect(() => {
    applyDepthStyles(activeIdxRef.current, currentTime);
  }, [transcript, currentTime, layoutMode, fontScale, activeTheme, applyDepthStyles]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput = target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA';
      if (e.key === 'Escape') {
        setIsDrawerOpen(false);
        return;
      }
      if (inInput) return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        jumpSegment(-1);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        jumpSegment(1);
      } else if (e.key.toLowerCase() === 'v') {
        e.preventDefault();
        cycleLayoutMode();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [togglePlay, jumpSegment, cycleLayoutMode]);

  const handleUserScroll = () => {
    userScrollingRef.current = true;
    if (activeIdxRef.current !== -1) {
      setShowResumeScroll(true);
    }
    if (userScrollTimerRef.current) clearTimeout(userScrollTimerRef.current);
    userScrollTimerRef.current = setTimeout(() => {
      userScrollingRef.current = false;
      setShowResumeScroll(false);
    }, 4500);
  };

  const handleCopyLine = (seg: TranscriptSegment) => {
    const shareText = `“${seg.text}” [${formatTime(seg.start)}]\n— พระมงคลเทพมุนี (${currentEp?.title || ''})`;
    try {
      const ta = document.createElement('textarea');
      ta.value = shareText;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showToast('คัดลอกคำสอนพร้อมเวลาแล้ว');
    } catch {
      showToast('ไม่สามารถคัดลอกได้');
    }
  };

  const activeLayoutLabel = LAYOUT_MODES.find((m) => m.id === layoutMode)?.label || 'กลืนฉากหลัง';
  const activeSpeed = SPEEDS[speedIdx] ?? 1.0;
  const displayTitle = currentEp?.title || 'คำสอนพระมงคลเทพมุนี';
  const hasPortrait = !portraitFailed;

  const filteredEpisodes = episodes.filter((ep) =>
    ep.title.toLowerCase().includes(episodeSearch.toLowerCase())
  );

  const effectiveScale = layoutMode === 'off' ? fontScale * 1.08 : fontScale;

  return (
    <div className="relative min-h-screen w-full overflow-hidden text-white antialiased selection:bg-white/25 selection:text-white">
      <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 h-screen w-screen" />

      {hasPortrait && layoutMode !== 'off' && (
        <div
          className={`pointer-events-none fixed z-[1] flex items-center justify-center overflow-hidden transition-all duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            layoutMode === 'blend'
              ? 'left-1/2 top-3 w-52 -translate-x-1/2 opacity-35 md:inset-y-0 md:left-0 md:top-0 md:w-[56%] md:translate-x-0 md:px-4 md:opacity-75'
              : layoutMode === 'left'
              ? 'inset-y-0 left-0 w-[50%] translate-x-0 pb-36 opacity-80 md:w-[46%] md:px-4 md:pb-24 md:opacity-90'
              : 'inset-y-0 left-[50%] w-[50%] translate-x-0 pb-36 opacity-80 md:left-[54%] md:w-[46%] md:px-4 md:pb-24 md:opacity-90'
          }`}
        >
          <div
            className={`relative flex items-center justify-center overflow-hidden ${
              layoutMode === 'left' || layoutMode === 'right'
                ? 'h-[62vh] w-full md:aspect-square md:h-auto md:max-h-[78vh]'
                : 'w-full'
            }`}
            style={
              layoutMode === 'blend'
                ? {
                    WebkitMaskImage:
                      'radial-gradient(ellipse 48% 45% at 50% 50%, rgba(0,0,0,1) 28%, rgba(0,0,0,0.45) 65%, rgba(0,0,0,0) 98%)',
                    maskImage:
                      'radial-gradient(ellipse 48% 45% at 50% 50%, rgba(0,0,0,1) 28%, rgba(0,0,0,0.45) 65%, rgba(0,0,0,0) 98%)',
                  }
                : {
                    WebkitMaskImage:
                      'radial-gradient(ellipse 48% 46% at 50% 50%, rgba(0,0,0,1) 25%, rgba(0,0,0,0.5) 60%, rgba(0,0,0,0) 96%)',
                    maskImage:
                      'radial-gradient(ellipse 48% 46% at 50% 50%, rgba(0,0,0,1) 25%, rgba(0,0,0,0.5) 60%, rgba(0,0,0,0) 96%)',
                  }
            }
          >
            <img
              src={activePortraitSrc}
              alt="พระมงคลเทพมุนี"
              onError={() => setPortraitFailed(true)}
              className={`transition-all duration-700 ${
                layoutMode === 'blend'
                  ? 'h-auto w-full object-contain mix-blend-luminosity contrast-110'
                  : 'h-full w-auto max-w-none object-center mix-blend-luminosity contrast-110 md:w-full md:max-w-full md:object-cover'
              }`}
            />
          </div>
        </div>
      )}

      <div className="ambient-diffusion" aria-hidden="true" />
      <div className="film-grain" aria-hidden="true" />

      <audio
        ref={audioRef}
        onLoadedMetadata={(e) => {
          const dur = e.currentTarget.duration || 0;
          setDuration(dur);
          const normalized =
            transcriptRef.current.length > 0
              ? normalizeTranscript(transcriptRef.current, dur)
              : [];
          if (normalized.length > 0) {
            setTranscript(normalized);
          }
          if (pendingRandomStartRef.current.active) {
            applyPendingRandomSegmentIfReady(normalized, dur);
          }
        }}
        onTimeUpdate={(e) => {
          if (!isScrubbingRef.current) {
            setCurrentTime(e.currentTarget.currentTime || 0);
          }
        }}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => setIsPlaying(false)}
      />

      {isLoading ? (
        <div className="relative z-10 flex min-h-screen items-center justify-center text-white/70">
          กำลังสุ่มเลือกคำสอน...
        </div>
      ) : !currentEp ? (
        <div className="relative z-10 flex min-h-screen flex-col items-center justify-center gap-2 px-6 text-center text-white/75">
          <p className="text-lg font-medium">ยังไม่พบตอนที่มีไฟล์ซับไตเติล</p>
          <p className="text-sm text-white/55">ตรวจสอบไฟล์ใน public/transcripts/ และ index.json</p>
        </div>
      ) : (
        <main
          className={`relative z-10 mx-auto flex min-h-screen w-full max-w-[1440px] flex-col justify-start pb-48 transition-all duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)] md:justify-center md:px-12 md:pb-24 ${
            layoutMode === 'left' || layoutMode === 'right'
              ? 'flex-row items-center px-3 pt-6 md:px-12 md:pt-10'
              : 'px-6 pt-28 md:flex-row md:items-center md:pt-10'
          }`}
        >
          <section
            className={`relative flex flex-col justify-start transition-all duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)] md:justify-center ${
              layoutMode === 'off'
                ? 'mx-auto h-[52vh] w-full max-w-4xl md:h-[70vh]'
                : layoutMode === 'left'
                ? 'ml-[46%] h-[66vh] w-[54%] md:h-[70vh]'
                : layoutMode === 'right'
                ? 'ml-0 h-[66vh] w-[54%] md:h-[70vh]'
                : 'ml-0 h-[48vh] w-full md:ml-[44%] md:h-[70vh] md:w-[56%] lg:ml-[46%] lg:w-[54%]'
            }`}
          >
            {showResumeScroll && (
              <button
                type="button"
                onClick={() => {
                  userScrollingRef.current = false;
                  setShowResumeScroll(false);
                  if (activeIdxRef.current !== -1) {
                    scrollToActiveLine(activeIdxRef.current, true);
                  }
                }}
                className="absolute bottom-2 left-1/2 z-20 -translate-x-1/2 rounded-full bg-white/85 px-3.5 py-1 text-xs font-medium text-black shadow backdrop-blur-md transition hover:bg-white"
              >
                กลับไปท่อนปัจจุบัน
              </button>
            )}

            <div
              ref={lyricsContainerRef}
              onWheel={handleUserScroll}
              onTouchMove={handleUserScroll}
              className="lyrics-scroll-area h-full w-full space-y-5 overflow-y-auto scroll-smooth px-1 pb-32 pt-1 sm:space-y-6 md:px-4 md:py-[20vh]"
            >
              {transcript.map((seg, idx) => (
                <div
                  key={`${seg.start}-${idx}`}
                  data-idx={idx}
                  onClick={() => {
                    userScrollingRef.current = false;
                    setShowResumeScroll(false);
                    seekTo(seg.start, true);
                  }}
                  className="lyric-line group relative flex cursor-pointer items-start justify-between gap-3 rounded-xl py-1 transition-all duration-300"
                >
                  <div
                    style={{
                      fontSize: `calc(${
                        layoutMode === 'left' || layoutMode === 'right'
                          ? 'clamp(1.08rem, 3.2vw, 1.45rem)'
                          : '1.45rem'
                      } * ${effectiveScale})`,
                    }}
                    className="flex-1 font-medium leading-[1.45] tracking-tight transition-[font-size] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  >
                    <span className="lyric-text">{seg.text}</span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCopyLine(seg);
                    }}
                    title="คัดลอกคำสอนพร้อมเวลา"
                    className="btn-copy-line mt-1.5 shrink-0 rounded-full bg-white/10 p-1.5 text-white/80 opacity-0 transition hover:bg-white/20 group-hover:opacity-100"
                  >
                    <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
                      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                    </svg>
                  </button>
                </div>
              ))}
            </div>
          </section>
        </main>
      )}

      {/* แผงควบคุมด้านล่าง */}
      <footer className="fixed inset-x-0 bottom-0 z-20 px-5 pb-4 pt-6 md:px-10 md:pb-5">
        <div className="max-w-2xl">
          <p className="truncate text-sm font-bold text-white/95 sm:text-base">{displayTitle}</p>
          <p className="text-xs text-white/65">พระมงคลเทพมุนี</p>

          <div className="mt-2 flex items-center gap-2.5">
            <span className="text-[10px] tabular-nums text-white/65">{formatTime(currentTime)}</span>
            <input
              type="range"
              min={0}
              max={duration || 100}
              step={0.1}
              value={currentTime}
              onChange={(e) => {
                isScrubbingRef.current = true;
                setCurrentTime(parseFloat(e.target.value));
              }}
              onMouseUp={(e) => {
                isScrubbingRef.current = false;
                seekTo(parseFloat(e.currentTarget.value), isPlaying);
              }}
              onTouchEnd={(e) => {
                isScrubbingRef.current = false;
                seekTo(parseFloat(e.currentTarget.value), isPlaying);
              }}
              className="spicy-progress h-1 flex-1"
              aria-label="แถบเวลา"
            />
            <span className="text-[10px] tabular-nums text-white/65">{formatTime(duration)}</span>
          </div>

          {/* แถวบน: ย้อนท่อน | เล่น/หยุด | ข้ามท่อน | วนซ้ำท่อน | สุ่มรับฟังโอวาท ♥ */}
          <div className="mt-2.5 flex flex-wrap items-center gap-3 text-white/85">
            <button
              type="button"
              onClick={() => jumpSegment(-1)}
              title="ย้อนท่อนก่อนหน้า"
              className="p-1 text-white/80 transition hover:text-white"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor">
                <path d="M6 6h2v12H6zm3.5 6 8.5 6V6z" />
              </svg>
            </button>

            <button
              type="button"
              onClick={togglePlay}
              title="เล่น / หยุด (Spacebar)"
              className="flex h-7 w-7 items-center justify-center rounded-full bg-white/85 text-black transition hover:bg-white"
            >
              {isPlaying ? (
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor">
                  <rect x="6" y="4" width="4" height="16" rx="1" />
                  <rect x="14" y="4" width="4" height="16" rx="1" />
                </svg>
              ) : (
                <svg className="ml-0.5 h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor">
                  <polygon points="6 3 20 12 6 21 6 3" />
                </svg>
              )}
            </button>

            <button
              type="button"
              onClick={() => jumpSegment(1)}
              title="ข้ามท่อนถัดไป"
              className="p-1 text-white/80 transition hover:text-white"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor">
                <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" />
              </svg>
            </button>

            <button
              type="button"
              onClick={handleShareEpisode}
              title="แชร์ตอนนี้"
              aria-label="แชร์ตอนนี้"
              className="p-1 text-white/75 transition hover:text-white"
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <circle cx="18" cy="5" r="3" />
                <circle cx="6" cy="12" r="3" />
                <circle cx="18" cy="19" r="3" />
                <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
              </svg>
            </button>

            {/* ปุ่มใสโปร่งแสงมุมมนทุกด้าน: สุ่มรับฟังโอวาท ♥ */}
            <button
              type="button"
              onClick={handleRandomDhamma}
              title="สุ่มรับฟังโอวาท"
              aria-label="สุ่มรับฟังโอวาท"
              className="inline-flex items-center gap-1.5 rounded-2xl border border-white/25 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white/95 shadow-[0_6px_24px_rgba(0,0,0,0.2)] backdrop-blur-md transition-all duration-300 hover:border-white/45 hover:bg-white/20 hover:text-white active:scale-95"
            >
              <span>สุ่มรับฟังโอวาท</span>
              <svg className="h-3.5 w-3.5 text-rose-200/90" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
              </svg>
            </button>
          </div>

          {/* แถวล่าง: A-/A+ -> ความเร็ว 1x -> ไอคอนเพลย์ลิสต์ -> ไอคอนเลเอาต์ -> ไอคอนจานสี */}
          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-white/85">
            <div className="flex items-center gap-0.5 rounded-full bg-white/10 px-2 py-1 text-[11px] text-white/85 backdrop-blur-md">
              <button
                type="button"
                onClick={() => setFontScale((s) => Math.max(0.75, Number((s - 0.1).toFixed(2))))}
                title="ลดขนาดฟอนต์"
                className="rounded-full px-1 py-0.5 transition hover:bg-white/15 hover:text-white"
              >
                A-
              </button>
              <button
                type="button"
                onClick={() => setFontScale((s) => Math.min(1.6, Number((s + 0.1).toFixed(2))))}
                title="เพิ่มขนาดฟอนต์"
                className="rounded-full px-1 py-0.5 transition hover:bg-white/15 hover:text-white"
              >
                A+
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                const next = (speedIdx + 1) % SPEEDS.length;
                setSpeedIdx(next);
                showToast(`ความเร็ว ${SPEEDS[next]}x`);
              }}
              title="ความเร็วเสียง"
              className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white/85 backdrop-blur-md transition hover:bg-white/20 hover:text-white"
            >
              {activeSpeed}x
            </button>

            <button
              type="button"
              onClick={() => setIsDrawerOpen(true)}
              title={`เปิดเพลย์ลิสต์ (${episodes.length} ตอน)`}
              aria-label="เปิดเพลย์ลิสต์"
              className="rounded-full bg-white/10 p-2 text-white/85 backdrop-blur-md transition hover:bg-white/20 hover:text-white"
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="8" y1="13" x2="16" y2="13" />
                <line x1="8" y1="17" x2="13" y2="17" />
              </svg>
            </button>

            <button
              type="button"
              onClick={cycleLayoutMode}
              title={`รูปแบบการแสดงผล: ${activeLayoutLabel} (V)`}
              aria-label="เปลี่ยนรูปแบบการแสดงผล"
              className="rounded-full bg-white/10 p-2 text-white/85 backdrop-blur-md transition hover:bg-white/20 hover:text-white"
            >
              <LayoutModeIcon mode={layoutMode} />
            </button>

            <button
              type="button"
              onClick={cyclePortraitPhoto}
              title={`เปลี่ยนรูปหลวงปู่ (${photoIdx + 1}/${PORTRAIT_PHOTOS.length})`}
              aria-label="เปลี่ยนรูปหลวงปู่"
              className="rounded-full bg-white/10 p-2 text-white/85 backdrop-blur-md transition hover:bg-white/20 hover:text-white"
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="3" width="18" height="18" rx="3" />
                <circle cx="9" cy="9" r="2" />
                <path d="m21 15-3.5-3.5a2 2 0 0 0-2.8 0L6 21" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>

            <button
              type="button"
              onClick={cycleColorTheme}
              title={`เปลี่ยนสี (${activeTheme.label})`}
              aria-label="เปลี่ยนสีพื้นหลัง"
              className="rounded-full bg-white/10 p-2 text-white/85 backdrop-blur-md transition hover:bg-white/20 hover:text-white"
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="13.5" cy="6.5" r=".5" fill="currentColor" />
                <circle cx="17.5" cy="10.5" r=".5" fill="currentColor" />
                <circle cx="8.5" cy="7.5" r=".5" fill="currentColor" />
                <circle cx="6.5" cy="12.5" r=".5" fill="currentColor" />
                <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z" />
              </svg>
            </button>
          </div>
        </div>
      </footer>

      {/* Drawer เพลย์ลิสต์ */}
      {isDrawerOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsDrawerOpen(false);
          }}
          className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm"
        >
          <div className="flex h-full w-full max-w-md flex-col border-l border-white/10 bg-zinc-900/95 p-6 shadow-2xl backdrop-blur-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">เพลย์ลิสต์คำสอน ({episodes.length})</h2>
              <button
                type="button"
                onClick={() => setIsDrawerOpen(false)}
                className="rounded-full p-2 text-white/60 hover:bg-white/10 hover:text-white"
              >
                ✕
              </button>
            </div>

            <input
              type="text"
              value={episodeSearch}
              onChange={(e) => setEpisodeSearch(e.target.value)}
              placeholder="กรองชื่อตอน..."
              className="mb-4 w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white placeholder-white/40 outline-none focus:border-amber-400/60"
            />

            <div className="no-scrollbar flex-1 space-y-2 overflow-y-auto">
              {filteredEpisodes.map((ep) => {
                const isSelected = currentEp?.title === ep.title;
                return (
                  <button
                    key={ep.title}
                    type="button"
                    onClick={() => handleSelectEpisode(ep)}
                    className={`flex w-full items-center gap-3 rounded-xl p-3 text-left transition ${
                      isSelected
                        ? 'border border-amber-400/40 bg-amber-400/15 text-white'
                        : 'border border-transparent bg-white/5 text-white/80 hover:bg-white/10'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{ep.title}</p>
                      <p className="mt-0.5 text-xs text-amber-300/80">กดเพื่อเล่นทันที</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <div
        className={`pointer-events-none fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
          toastMsg ? 'translate-y-0 opacity-100' : '-translate-y-full opacity-0'
        }`}
      >
        <div className="w-full border-b border-white/15 bg-black/65 px-4 py-1.5 text-center text-xs font-medium text-white/95 backdrop-blur-xl">
          <span className="block truncate">{toastMsg || ''}</span>
        </div>
      </div>
    </div>
  );
}