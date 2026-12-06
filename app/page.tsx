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

type LayoutMode = 'blend' | 'compact' | 'floating' | 'off';

const PORTRAIT_SRC = '/luangpu.jpg';

const LAYOUT_MODES: { id: LayoutMode; label: string }[] = [
  { id: 'blend', label: 'กลืนฉากหลัง' },
  { id: 'compact', label: 'หัวเล็กอ่านยาว' },
  { id: 'floating', label: 'การ์ดลอย' },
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
];

const MOTION_MODES = [
  { id: 'normal', label: 'แสงเงา: ปกติ', speed: 1.0 },
  { id: 'slow', label: 'แสงเงา: ช้า', speed: 0.35 },
  { id: 'off', label: 'แสงเงา: ปิด', speed: 0.0 },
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

function parseTimestamp(ts: string): number {
  const p = ts.trim().replace(',', '.').split(':').map(Number);
  if (p.length === 3) return p[0] * 3600 + p[1] * 60 + p[2];
  if (p.length === 2) return p[0] * 60 + p[1];
  return 0;
}

function parseSRT(content: string): TranscriptSegment[] {
  const blocks = content.replace(/\r/g, '').trim().split(/\n\s*\n/);
  const items: TranscriptSegment[] = [];
  for (const block of blocks) {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    const idx = lines.findIndex((l) => l.includes('-->'));
    if (idx === -1) continue;
    const [s, e] = lines[idx].split('-->');
    const text = lines.slice(idx + 1).join(' ').replace(/<[^>]+>/g, '');
    if (text) items.push({ start: parseTimestamp(s), end: parseTimestamp(e.split(' ')[0]), text });
  }
  return items;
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

export default function DhammaPlayerPage() {
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [currentEp, setCurrentEp] = useState<Episode | null>(null);
  const [transcript, setTranscript] = useState<TranscriptSegment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [portraitFailed, setPortraitFailed] = useState(false);

  const [sourceMode, setSourceMode] = useState<'stream' | 'local'>('stream');
  const [localAudioName, setLocalAudioName] = useState('ยังไม่ได้เลือกไฟล์');
  const [localSrtName, setLocalSrtName] = useState('ใช้ซับไตเติลของตอนที่เลือก');
  const [customTitle, setCustomTitle] = useState<string | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(85);
  const [speedIdx, setSpeedIdx] = useState(1);
  const [loopSegment, setLoopSegment] = useState(false);

  const [layoutMode, setLayoutMode] = useState<LayoutMode>('blend');
  const [fontScale, setFontScale] = useState(1.22); // ค่าเริ่มต้นใหญ่ขึ้นกว่าเดิมราว 22%
  const [autoTheme, setAutoTheme] = useState<ThemePalette | null>(null);
  const [useAutoColor, setUseAutoColor] = useState(true);
  const [themeIdx, setThemeIdx] = useState(0);
  const [motionIdx, setMotionIdx] = useState(0);

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isSourceModalOpen, setIsSourceModalOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [episodeSearch, setEpisodeSearch] = useState('');
  const [showResumeScroll, setShowResumeScroll] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lyricsContainerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const localObjectUrlRef = useRef<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const userScrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isScrubbingRef = useRef(false);
  const userScrollingRef = useRef(false);
  const activeIdxRef = useRef(-1);

  const isPlayingRef = useRef(false);
  const motionIdxRef = useRef(0);
  const activeThemeRef = useRef<ThemePalette>(THEMES[0]);
  const loopSegmentRef = useRef(false);
  const transcriptRef = useRef<TranscriptSegment[]>([]);
  const durationRef = useRef(0);

  const activeTheme: ThemePalette =
    useAutoColor && autoTheme ? autoTheme : THEMES[themeIdx] || THEMES[0];

  isPlayingRef.current = isPlaying;
  motionIdxRef.current = motionIdx;
  activeThemeRef.current = activeTheme;
  loopSegmentRef.current = loopSegment;
  transcriptRef.current = transcript;
  durationRef.current = duration;

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMsg(null);
    }, 2200);
  }, []);

  useEffect(() => {
    extractPaletteFromImage(PORTRAIT_SRC).then((pal) => {
      if (pal) setAutoTheme(pal);
    });
  }, []);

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

  useEffect(() => {
    if (!currentEp) return;
    setCustomTitle(null);
    setTranscript([]);
    setCurrentTime(0);
    setDuration(0);
    setIsPlaying(false);
    activeIdxRef.current = -1;
    userScrollingRef.current = false;
    setShowResumeScroll(false);

    if (sourceMode === 'stream') {
      fetch(`/transcripts/${encodeURIComponent(currentEp.title.trim())}.json`)
        .then((res) => (res.ok ? res.json() : []))
        .then((data) => {
          setTranscript(normalizeTranscript(data, 0));
        })
        .catch(() => setTranscript([]));
    }
  }, [currentEp, sourceMode]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume / 100;
      audioRef.current.playbackRate = SPEEDS[speedIdx];
    }
  }, [volume, speedIdx]);

  useEffect(() => {
    return () => {
      if (localObjectUrlRef.current) {
        URL.revokeObjectURL(localObjectUrlRef.current);
      }
    };
  }, []);

  const applyDepthStyles = useCallback((activeIdx: number, nowSec: number) => {
    const container = lyricsContainerRef.current;
    if (!container) return;
    const rows = container.querySelectorAll<HTMLElement>('.lyric-line');
    const segs = transcriptRef.current;

    rows.forEach((row, idx) => {
      const textSpan = row.querySelector<HTMLElement>('.lyric-text');
      const dist = activeIdx === -1 ? idx : Math.abs(idx - activeIdx);

      row.classList.toggle('is-active', idx === activeIdx);
      row.classList.toggle('is-past', activeIdx !== -1 && idx < activeIdx);

      if (idx === activeIdx && segs[idx]) {
        row.style.opacity = '1';
        row.style.filter = 'blur(0px)';
        const seg = segs[idx];
        const dur = Math.max(0.5, seg.end - seg.start);
        const pct = Math.max(0, Math.min(100, ((nowSec - seg.start) / dur) * 100));
        if (textSpan) {
          textSpan.style.setProperty('--sweep', `${pct.toFixed(1)}%`);
        }
      } else {
        const opacity = Math.max(0.24, 0.66 - dist * 0.11);
        const blurPx = Math.min(3.2, dist * 0.75);
        row.style.opacity = opacity.toFixed(2);
        row.style.filter = `blur(${blurPx.toFixed(2)}px)`;
        if (textSpan) {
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
    const targetTop = row.offsetTop - container.clientHeight * 0.38;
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

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!audio.src) {
      setIsSourceModalOpen(true);
      showToast('กรุณาเลือกไฟล์เสียงจากเครื่องก่อน');
      return;
    }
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

  const toggleLoop = useCallback(() => {
    setLoopSegment((prev) => {
      const next = !prev;
      showToast(next ? 'เปิดโหมดวนซ้ำท่อนปัจจุบัน' : 'ปิดโหมดวนซ้ำ');
      return next;
    });
  }, [showToast]);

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

      const motionSpeed = MOTION_MODES[motionIdxRef.current]?.speed ?? 1.0;
      const playBoost = isPlayingRef.current ? 1.2 : 1.0;
      fluidTime += dt * motionSpeed * playBoost;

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
        if (loopSegmentRef.current && activeIdxRef.current !== -1 && segs[activeIdxRef.current]) {
          const activeSeg = segs[activeIdxRef.current];
          if (now >= activeSeg.end - 0.12) {
            seekTo(activeSeg.start, true);
            rafId = requestAnimationFrame(tick);
            return;
          }
        }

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
  }, [transcript, currentTime, layoutMode, fontScale, applyDepthStyles]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const inInput = document.activeElement === searchInputRef.current;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchQuery('');
        setIsSearchOpen(true);
        setTimeout(() => searchInputRef.current?.focus(), 40);
        return;
      }
      if (e.key === '/' && !inInput) {
        e.preventDefault();
        setSearchQuery('');
        setIsSearchOpen(true);
        setTimeout(() => searchInputRef.current?.focus(), 40);
        return;
      }
      if (e.key === 'Escape') {
        setIsSearchOpen(false);
        setIsSourceModalOpen(false);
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
      } else if (e.key.toLowerCase() === 'l') {
        e.preventDefault();
        toggleLoop();
      } else if (e.key.toLowerCase() === 'v') {
        e.preventDefault();
        cycleLayoutMode();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [togglePlay, jumpSegment, toggleLoop, cycleLayoutMode]);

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
    const shareText = `“${seg.text}” [${formatTime(seg.start)}]\n— พระมงคลเทพมุนี (${customTitle || currentEp?.title || ''})`;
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

  const handleLocalAudioChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (localObjectUrlRef.current) {
      URL.revokeObjectURL(localObjectUrlRef.current);
    }
    const url = URL.createObjectURL(file);
    localObjectUrlRef.current = url;
    if (audioRef.current) {
      audioRef.current.src = url;
      audioRef.current.volume = volume / 100;
      audioRef.current.playbackRate = SPEEDS[speedIdx];
    }
    setLocalAudioName(file.name);
    setSourceMode('local');
    setIsSourceModalOpen(false);
    showToast(`พร้อมเล่นไฟล์ "${file.name}"`);
    e.target.value = '';
  };

  const handleLocalSrtChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const content = typeof ev.target?.result === 'string' ? ev.target.result : '';
      const parsed = parseSRT(content);
      if (parsed.length > 0) {
        setTranscript(parsed);
        activeIdxRef.current = -1;
        setLocalSrtName(`${file.name} (${parsed.length} ท่อน)`);
        setCustomTitle(file.name.replace(/\.(srt|vtt)$/i, ''));
        showToast(`โหลดซับไตเติล ${parsed.length} ท่อนแล้ว`);
      }
    };
    reader.readAsText(file, 'UTF-8');
    e.target.value = '';
  };

  const activeMotion = MOTION_MODES[motionIdx] || MOTION_MODES[0];
  const activeSpeed = SPEEDS[speedIdx] ?? 1.0;
  const displayTitle = customTitle || currentEp?.title || 'คลังคำสอนพระมงคลเทพมุนี';
  const hasPortrait = !portraitFailed;

  const filteredEpisodes = episodes.filter((ep) =>
    ep.title.toLowerCase().includes(episodeSearch.toLowerCase())
  );

  const searchMatches = transcript.filter(
    (seg) => !searchQuery.trim() || seg.text.toLowerCase().includes(searchQuery.trim().toLowerCase())
  );

  const renderHighlightedText = (text: string, q: string) => {
    const trimmed = q.trim();
    if (!trimmed) return text;
    const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
    return parts.map((part, i) =>
      part.toLowerCase() === trimmed.toLowerCase() ? (
        <mark key={i} className="rounded bg-amber-300/35 px-0.5 text-white">
          {part}
        </mark>
      ) : (
        <React.Fragment key={i}>{part}</React.Fragment>
      )
    );
  };

  const effectiveScale =
    layoutMode === 'compact' ? fontScale * 1.06 : layoutMode === 'off' ? fontScale * 1.12 : fontScale;

  return (
    <div className="relative min-h-screen w-full overflow-hidden text-white antialiased selection:bg-white/25 selection:text-white">
      <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 h-screen w-screen" />

      {/* รูปหลวงปู่แบบเต็มสัดส่วนสี่เหลี่ยมผืนผ้า ไม่โดนตัดขอบ */}
      {hasPortrait && (
        <div
          className={`pointer-events-none fixed z-[1] flex items-center justify-center overflow-hidden transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            layoutMode === 'blend'
              ? 'inset-y-0 left-0 hidden w-[56%] px-4 opacity-75 scale-100 md:flex'
              : layoutMode === 'compact'
              ? 'left-6 top-14 h-20 w-36 rounded-2xl opacity-90 scale-100 shadow-lg md:left-10 md:top-16'
              : layoutMode === 'floating'
              ? 'left-1/2 top-14 h-36 w-64 -translate-x-1/2 rounded-3xl opacity-95 scale-100 shadow-2xl'
              : 'inset-y-0 left-0 hidden w-[56%] opacity-0 scale-95 md:flex'
          }`}
        >
          <div
            className="relative w-full"
            style={
              layoutMode === 'blend'
                ? {
                    WebkitMaskImage:
                      'radial-gradient(ellipse 48% 45% at 50% 50%, rgba(0,0,0,1) 30%, rgba(0,0,0,0.5) 65%, rgba(0,0,0,0) 98%)',
                    maskImage:
                      'radial-gradient(ellipse 48% 45% at 50% 50%, rgba(0,0,0,1) 30%, rgba(0,0,0,0.5) 65%, rgba(0,0,0,0) 98%)',
                  }
                : undefined
            }
          >
            <img
              src={PORTRAIT_SRC}
              alt="พระมงคลเทพมุนี"
              onError={() => setPortraitFailed(true)}
              className={`w-full transition-all duration-700 ${
                layoutMode === 'blend'
                  ? 'h-auto object-contain mix-blend-luminosity contrast-110'
                  : 'h-full object-cover object-center contrast-105'
              }`}
            />
          </div>
        </div>
      )}

      <div className="ambient-diffusion" aria-hidden="true" />
      <div className="film-grain" aria-hidden="true" />

      <audio
        ref={audioRef}
        src={sourceMode === 'stream' ? currentEp?.audioUrl : undefined}
        onLoadedMetadata={(e) => {
          const dur = e.currentTarget.duration || 0;
          setDuration(dur);
          if (transcriptRef.current.length > 0) {
            setTranscript((prev) => normalizeTranscript(prev, dur));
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

      {/* แถบปุ่มมุมบนซ้าย: เลือกรูปแบบ + ขยาย/ย่อฟอนต์ + ธีม + ตอน */}
      <div className="fixed left-5 top-4 z-30 flex flex-wrap items-center gap-1.5 rounded-full border border-white/10 bg-black/25 px-2.5 py-1.5 backdrop-blur-md">
        <button
          type="button"
          onClick={() => setIsSourceModalOpen(true)}
          title="เลือกแหล่งเสียงหรือไฟล์จากเครื่อง"
          className="rounded-full p-1.5 text-white/75 transition hover:bg-white/10 hover:text-white"
        >
          <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M9 18V5l12-2v13" />
            <circle cx="6" cy="18" r="3" />
            <circle cx="18" cy="16" r="3" />
          </svg>
        </button>

        <button
          type="button"
          onClick={cycleColorTheme}
          title="เปลี่ยนโทนสีพื้นหลัง"
          className="rounded-full px-2 py-0.5 text-[11px] font-medium text-white/80 transition hover:bg-white/10 hover:text-white"
        >
          {activeTheme.label}
        </button>

        <div className="flex items-center gap-0.5 rounded-full bg-white/5 p-0.5">
          {LAYOUT_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setLayoutMode(m.id);
                showToast(`รูปแบบ: ${m.label}`);
              }}
              className={`rounded-full px-2 py-0.5 text-[11px] font-medium transition-all duration-300 ${
                layoutMode === m.id
                  ? 'bg-white/85 text-black shadow-sm'
                  : 'text-white/70 hover:bg-white/10 hover:text-white'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* ปุ่มย่อ-ขยายฟอนต์ */}
        <div className="flex items-center gap-0.5 rounded-full bg-white/5 px-1 py-0.5 text-[11px] text-white/80">
          <button
            type="button"
            onClick={() => setFontScale((s) => Math.max(0.9, Number((s - 0.1).toFixed(2))))}
            title="ลดขนาดฟอนต์"
            className="rounded-full px-1.5 py-0.5 transition hover:bg-white/15 hover:text-white"
          >
            A-
          </button>
          <button
            type="button"
            onClick={() => setFontScale((s) => Math.min(1.8, Number((s + 0.1).toFixed(2))))}
            title="เพิ่มขนาดฟอนต์"
            className="rounded-full px-1.5 py-0.5 transition hover:bg-white/15 hover:text-white"
          >
            A+
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            const next = (motionIdx + 1) % MOTION_MODES.length;
            setMotionIdx(next);
            showToast(MOTION_MODES[next].label);
          }}
          title="ปรับการเคลื่อนไหวพื้นหลัง"
          className={`rounded-full p-1.5 transition ${
            activeMotion.id !== 'off' ? 'text-white/90 hover:bg-white/10' : 'text-white/40 hover:bg-white/10'
          }`}
        >
          <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M2 12c2-4 5-6 10-6s8 2 10 6c-2 4-5 6-10 6s-8-2-10-6Z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        </button>

        <button
          type="button"
          onClick={() => {
            setSearchQuery('');
            setIsSearchOpen(true);
            setTimeout(() => searchInputRef.current?.focus(), 40);
          }}
          title="ค้นหาคำสอน (Ctrl+K)"
          className="rounded-full p-1.5 text-white/75 transition hover:bg-white/10 hover:text-white"
        >
          <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
        </button>

        <button
          type="button"
          onClick={() => {
            const next = (speedIdx + 1) % SPEEDS.length;
            setSpeedIdx(next);
            showToast(`ความเร็ว ${SPEEDS[next]}x`);
          }}
          title="ความเร็วเสียง"
          className="rounded-full px-2 py-0.5 text-[11px] font-medium text-white/75 transition hover:bg-white/10 hover:text-white"
        >
          {activeSpeed}x
        </button>

        <button
          type="button"
          onClick={() => setIsDrawerOpen(true)}
          title="เลือกตอนที่มีคำบรรยาย"
          className="rounded-full px-2.5 py-0.5 text-[11px] font-medium text-white/80 transition hover:bg-white/10 hover:text-white"
        >
          ตอน ({episodes.length})
        </button>
      </div>

      {isLoading ? (
        <div className="relative z-10 flex min-h-screen items-center justify-center text-white/70">
          กำลังโหลดคลังคำสอน...
        </div>
      ) : !currentEp && sourceMode === 'stream' ? (
        <div className="relative z-10 flex min-h-screen flex-col items-center justify-center gap-2 px-6 text-center text-white/75">
          <p className="text-lg font-medium">ยังไม่พบตอนที่มีไฟล์ซับไตเติล</p>
          <p className="text-sm text-white/55">ตรวจสอบไฟล์ใน public/transcripts/ และ index.json</p>
        </div>
      ) : (
        <main
          className={`relative z-10 mx-auto flex min-h-screen w-full max-w-[1440px] flex-col justify-between px-6 pb-28 transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] md:px-12 md:pb-8 ${
            layoutMode === 'compact'
              ? 'pt-36 md:pt-40'
              : layoutMode === 'floating'
              ? 'pt-52 md:pt-56'
              : 'pt-16 md:flex-row md:items-center md:pt-8'
          }`}
        >
          {/* คอลัมน์ซ้ายสำหรับโหมดกลืนฉากหลังหรือปิดรูป */}
          {layoutMode === 'blend' || layoutMode === 'off' ? (
            <div
              className={`hidden transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] md:block ${
                layoutMode === 'off' ? 'w-0 opacity-0' : 'w-[44%] opacity-100 lg:w-[46%]'
              }`}
            />
          ) : null}

          {/* คอลัมน์ข้อความคำสอน (ย้ายตำแหน่งและขยายขนาดตามโหมดด้วย transition) */}
          <section
            className={`relative flex flex-col justify-center transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              layoutMode === 'compact'
                ? 'mx-auto h-[64vh] w-full max-w-4xl md:h-[72vh]'
                : layoutMode === 'floating'
                ? 'mx-auto h-[56vh] w-full max-w-4xl md:h-[62vh]'
                : layoutMode === 'off'
                ? 'mx-auto h-[72vh] w-full max-w-4xl md:h-[88vh]'
                : 'h-[66vh] w-full md:h-[88vh] md:w-[56%] lg:w-[54%]'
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
              className="lyrics-scroll-area h-full w-full space-y-6 overflow-y-auto scroll-smooth px-1 py-[24vh] sm:space-y-7 md:px-4"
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
                    style={{ fontSize: `calc(1.875rem * ${effectiveScale})` }}
                    className="flex-1 font-semibold leading-[1.45] tracking-tight transition-[font-size] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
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

      {/* แผงควบคุมด้านล่างแบบเรียบๆ ไม่แย่งซีน */}
      <footer className="fixed inset-x-0 bottom-0 z-20 px-6 pb-4 pt-6 md:px-10 md:pb-5">
        <div className="max-w-md">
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

          <div className="mt-2 flex items-center gap-3 text-white/80">
            <button
              type="button"
              onClick={() => jumpSegment(-1)}
              title="ย้อนท่อนก่อนหน้า"
              className="p-1 text-white/75 transition hover:text-white"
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
              className="p-1 text-white/75 transition hover:text-white"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor">
                <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" />
              </svg>
            </button>

            <button
              type="button"
              onClick={toggleLoop}
              title="วนซ้ำท่อนปัจจุบัน (L)"
              className={`p-1 transition ${loopSegment ? 'text-white' : 'text-white/55 hover:text-white'}`}
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="m17 2 4 4-4 4" />
                <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
                <path d="m7 22-4-4 4-4" />
                <path d="M21 13v1a4 4 0 0 1-4 4H3" />
              </svg>
            </button>

            <div className="ml-1 flex items-center gap-1.5">
              <svg className="h-3.5 w-3.5 text-white/60" viewBox="0 0 24 24" fill="currentColor">
                <path d="M11 5L6 9H2v6h4l5 4V5zm4.5 7c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02z" />
              </svg>
              <input
                type="range"
                min={0}
                max={100}
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                className="spicy-progress h-1 w-16"
                aria-label="ระดับเสียง"
              />
            </div>
          </div>
        </div>
      </footer>

      {isSourceModalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsSourceModalOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-md"
        >
          <div className="w-full max-w-md rounded-3xl border border-white/15 bg-[#18100c]/90 p-6 shadow-2xl backdrop-blur-2xl">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">แหล่งเสียงและไฟล์ซับไตเติล</h2>
              <button
                type="button"
                onClick={() => setIsSourceModalOpen(false)}
                className="rounded-full bg-white/10 p-1.5 text-white/75 hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="mb-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setSourceMode('stream');
                  setIsSourceModalOpen(false);
                  showToast('โหมดสตรีมคำสอน');
                }}
                className={`rounded-2xl border px-4 py-3 text-sm font-semibold transition ${
                  sourceMode === 'stream'
                    ? 'border-white bg-white text-black'
                    : 'border-white/15 bg-white/5 text-white hover:bg-white/10'
                }`}
              >
                สตรีมคำสอน
              </button>
              <button
                type="button"
                onClick={() => {
                  setSourceMode('local');
                  showToast('โหมดไฟล์จากเครื่อง');
                }}
                className={`rounded-2xl border px-4 py-3 text-sm font-semibold transition ${
                  sourceMode === 'local'
                    ? 'border-white bg-white text-black'
                    : 'border-white/15 bg-white/5 text-white hover:bg-white/10'
                }`}
              >
                ไฟล์จากเครื่อง
              </button>
            </div>

            <div className="space-y-3">
              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 p-3.5 transition hover:bg-white/10">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white">เลือกไฟล์เสียง (.m4a, .mp3, .wav)</p>
                  <p className="mt-0.5 truncate text-xs text-white/55">{localAudioName}</p>
                </div>
                <span className="shrink-0 rounded-xl bg-white/15 px-3 py-1.5 text-xs font-medium">เลือกไฟล์</span>
                <input type="file" accept="audio/*,video/mp4,.m4a" onChange={handleLocalAudioChange} className="hidden" />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 p-3.5 transition hover:bg-white/10">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white">เลือกไฟล์ซับไตเติล (.srt / .vtt)</p>
                  <p className="mt-0.5 truncate text-xs text-white/55">{localSrtName}</p>
                </div>
                <span className="shrink-0 rounded-xl bg-white/15 px-3 py-1.5 text-xs font-medium">เลือกซับ</span>
                <input type="file" accept=".srt,.vtt" onChange={handleLocalSrtChange} className="hidden" />
              </label>
            </div>
          </div>
        </div>
      )}

      {isSearchOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsSearchOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 px-4 pt-16 backdrop-blur-md sm:pt-24"
        >
          <div className="w-full max-w-xl overflow-hidden rounded-3xl border border-white/15 bg-[#18100c]/90 shadow-2xl backdrop-blur-2xl">
            <div className="flex items-center gap-3 border-b border-white/10 px-5 py-4">
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาคำสอนในตอนนี้..."
                className="w-full bg-transparent text-base text-white placeholder-white/45 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setIsSearchOpen(false)}
                className="rounded-lg bg-white/10 px-2 py-1 text-xs text-white/75 hover:text-white"
              >
                ESC
              </button>
            </div>
            <div className="max-h-[55vh] space-y-1.5 overflow-y-auto p-3">
              {searchMatches.length === 0 ? (
                <div className="py-8 text-center text-sm text-white/50">
                  ไม่พบคำสอนที่ตรงกับ &ldquo;{searchQuery}&rdquo;
                </div>
              ) : (
                searchMatches.map((seg, idx) => (
                  <button
                    key={`${seg.start}-${idx}`}
                    type="button"
                    onClick={() => {
                      userScrollingRef.current = false;
                      setShowResumeScroll(false);
                      seekTo(seg.start, true);
                      setIsSearchOpen(false);
                    }}
                    className="flex w-full items-start gap-3 rounded-2xl px-4 py-3 text-left transition hover:bg-white/10"
                  >
                    <span className="mt-0.5 shrink-0 rounded-md bg-white/10 px-2 py-0.5 font-mono text-xs text-amber-200">
                      {formatTime(seg.start)}
                    </span>
                    <span className="text-sm leading-relaxed text-white/90">
                      {renderHighlightedText(seg.text, searchQuery)}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {isDrawerOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsDrawerOpen(false);
          }}
          className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm"
        >
          <div className="flex h-full w-full max-w-md flex-col border-l border-white/10 bg-zinc-900/95 p-6 shadow-2xl backdrop-blur-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">ตอนที่มีซับไตเติล</h2>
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
              placeholder="ค้นหาชื่อตอน..."
              className="mb-4 w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white placeholder-white/40 outline-none focus:border-amber-400/60"
            />

            <div className="no-scrollbar flex-1 space-y-2 overflow-y-auto">
              {filteredEpisodes.map((ep) => {
                const isSelected = currentEp?.title === ep.title;
                return (
                  <button
                    key={ep.title}
                    type="button"
                    onClick={() => {
                      setSourceMode('stream');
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

      <div
        className={`pointer-events-none fixed left-1/2 top-6 z-50 -translate-x-1/2 transition-all duration-300 ${
          toastMsg ? 'translate-y-0 opacity-100' : '-translate-y-2 opacity-0'
        }`}
      >
        <div className="rounded-full border border-white/15 bg-black/75 px-4 py-1.5 text-xs font-medium text-white shadow-xl backdrop-blur-xl">
          <span>{toastMsg || ''}</span>
        </div>
      </div>
    </div>
  );
}