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

type ViewMode = 'full' | 'clean' | 'compact' | 'floating';

const VIEW_MODES: { id: ViewMode; label: string }[] = [
  { id: 'full', label: 'ปกเต็ม+ควบคุม' },
  { id: 'clean', label: 'ปกคลีน' },
  { id: 'compact', label: 'หัวเล็กอ่านยาว' },
  { id: 'floating', label: 'การ์ดลอย' },
];

const THEMES: ThemePalette[] = [
  {
    id: 'amber',
    label: 'อำพันอบอุ่น',
    base: [38, 12, 3],
    orbs: [
      [232, 92, 16],
      [184, 52, 6],
      [250, 140, 38],
      [18, 4, 1],
      [125, 30, 5],
      [12, 3, 1],
    ],
  },
  {
    id: 'midnight',
    label: 'รัตติกาลสงบ',
    base: [7, 11, 26],
    orbs: [
      [37, 88, 186],
      [22, 52, 128],
      [78, 134, 232],
      [4, 6, 16],
      [50, 42, 145],
      [3, 5, 14],
    ],
  },
  {
    id: 'jade',
    label: 'หยกพนา',
    base: [5, 22, 15],
    orbs: [
      [20, 132, 86],
      [11, 82, 56],
      [52, 178, 120],
      [3, 12, 8],
      [16, 108, 88],
      [2, 10, 7],
    ],
  },
  {
    id: 'lotus',
    label: 'กลีบบัว',
    base: [28, 7, 18],
    orbs: [
      [190, 48, 104],
      [118, 22, 66],
      [232, 96, 138],
      [14, 3, 9],
      [145, 36, 98],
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
  { cx: 0.22, cy: 0.28, rx: 0.26, ry: 0.22, sx: 0.42, sy: 0.31, phase: 0.0, size: 0.56, alpha: 0.88, isShadow: false },
  { cx: 0.78, cy: 0.72, rx: 0.28, ry: 0.24, sx: -0.36, sy: 0.44, phase: 1.4, size: 0.62, alpha: 0.82, isShadow: false },
  { cx: 0.52, cy: 0.35, rx: 0.3, ry: 0.25, sx: 0.51, sy: -0.39, phase: 2.7, size: 0.48, alpha: 0.72, isShadow: false },
  { cx: 0.3, cy: 0.75, rx: 0.25, ry: 0.28, sx: -0.46, sy: -0.33, phase: 4.1, size: 0.54, alpha: 0.9, isShadow: true },
  { cx: 0.75, cy: 0.25, rx: 0.24, ry: 0.26, sx: 0.38, sy: 0.48, phase: 5.2, size: 0.52, alpha: 0.78, isShadow: false },
  { cx: 0.5, cy: 0.55, rx: 0.32, ry: 0.22, sx: -0.54, sy: 0.29, phase: 3.3, size: 0.5, alpha: 0.86, isShadow: true },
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

export default function DhammaPlayerPage() {
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [currentEp, setCurrentEp] = useState<Episode | null>(null);
  const [transcript, setTranscript] = useState<TranscriptSegment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [coverFailed, setCoverFailed] = useState(false);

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

  const [viewMode, setViewMode] = useState<ViewMode>('full');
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
  const themeIdxRef = useRef(0);
  const loopSegmentRef = useRef(false);
  const transcriptRef = useRef<TranscriptSegment[]>([]);
  const durationRef = useRef(0);

  isPlayingRef.current = isPlaying;
  motionIdxRef.current = motionIdx;
  themeIdxRef.current = themeIdx;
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
    setCoverFailed(false);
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
        const opacity = Math.max(0.2, 0.62 - dist * 0.11);
        const blurPx = Math.min(3.5, dist * 0.85);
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
    const targetTop = row.offsetTop - container.clientHeight * 0.36;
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

  const cycleViewMode = useCallback(() => {
    setViewMode((prev) => {
      const idx = VIEW_MODES.findIndex((m) => m.id === prev);
      const nextMode = VIEW_MODES[(idx + 1) % VIEW_MODES.length];
      showToast(`มุมมอง: ${nextMode.label}`);
      return nextMode.id;
    });
  }, [showToast]);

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

      const targetTheme = THEMES[themeIdxRef.current] || THEMES[0];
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
  }, [transcript, currentTime, viewMode, applyDepthStyles]);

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
        cycleViewMode();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [togglePlay, jumpSegment, toggleLoop, cycleViewMode]);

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

  const activeTheme = THEMES[themeIdx] || THEMES[0];
  const activeMotion = MOTION_MODES[motionIdx] || MOTION_MODES[0];
  const activeSpeed = SPEEDS[speedIdx] ?? 1.0;

  const displayTitle = customTitle || currentEp?.title || 'คลังคำสอนพระมงคลเทพมุนี';
  const coverSrc = currentEp?.image || '';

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
        <mark key={i} className="rounded bg-amber-400/35 px-0.5 text-amber-100">
          {part}
        </mark>
      ) : (
        <React.Fragment key={i}>{part}</React.Fragment>
      )
    );
  };

  const renderCoverArt = (sizeClass = 'h-full w-full') => {
    if (!coverFailed && coverSrc) {
      return (
        <img
          src={coverSrc}
          alt={displayTitle}
          onError={() => setCoverFailed(true)}
          className={`absolute inset-0 ${sizeClass} scale-[1.03] object-cover transition-transform duration-700 group-hover:scale-[1.06]`}
        />
      );
    }
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#5c2309] via-[#2b0e04] to-[#120502] p-6 text-center">
        <div className="relative flex h-28 w-28 items-center justify-center">
          <div className="absolute inset-0 animate-pulse rounded-full bg-amber-400/25 blur-2xl" />
          <svg
            className="h-20 w-20 text-amber-100/90 drop-shadow-[0_0_24px_rgba(255,215,140,0.5)]"
            viewBox="0 0 120 120"
            fill="none"
          >
            <path
              d="M60 18C50 38 45 55 45 72C45 81 51.7 88 60 88C68.3 88 75 81 75 72C75 55 70 38 60 18Z"
              fill="currentColor"
              fillOpacity="0.9"
            />
            <path
              d="M60 88C42 88 26 76 18 56C33 52 49 58 60 72C71 58 87 52 102 56C94 76 78 88 60 88Z"
              fill="currentColor"
              fillOpacity="0.55"
            />
            <circle cx="60" cy="54" r="5" fill="#fff" />
          </svg>
        </div>
      </div>
    );
  };

  const renderTopFloatingBar = () => (
    <div className="absolute inset-x-0 top-3.5 z-20 flex justify-center px-3">
      <div className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/45 px-2 py-1.5 shadow-lg backdrop-blur-xl">
        <button
          type="button"
          onClick={() => setIsSourceModalOpen(true)}
          title="เลือกแหล่งเสียงหรือไฟล์จากเครื่อง"
          className="rounded-full p-2 text-white/85 transition hover:bg-white/15 hover:text-white"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 18V5l12-2v13" />
            <circle cx="6" cy="18" r="3" />
            <circle cx="18" cy="16" r="3" />
          </svg>
        </button>

        <button
          type="button"
          onClick={() => {
            const next = (themeIdx + 1) % THEMES.length;
            setThemeIdx(next);
            showToast(`ธีมพื้นหลัง: ${THEMES[next].label}`);
          }}
          title="เปลี่ยนโทนสีพื้นหลัง (4 โทน)"
          className="rounded-full p-2 text-white/85 transition hover:bg-white/15 hover:text-white"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="13.5" cy="6.5" r=".5" fill="currentColor" />
            <circle cx="17.5" cy="10.5" r=".5" fill="currentColor" />
            <circle cx="8.5" cy="7.5" r=".5" fill="currentColor" />
            <circle cx="6.5" cy="12.5" r=".5" fill="currentColor" />
            <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z" />
          </svg>
        </button>

        <button
          type="button"
          onClick={() => {
            const next = (motionIdx + 1) % MOTION_MODES.length;
            setMotionIdx(next);
            showToast(MOTION_MODES[next].label);
          }}
          title="ปรับการเคลื่อนไหวพื้นหลัง (ปกติ / ช้า / ปิด)"
          className={`rounded-full p-2 transition ${
            activeMotion.id !== 'off'
              ? 'bg-white/20 text-white hover:bg-white/30'
              : 'text-white/50 hover:bg-white/15'
          }`}
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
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
          title="ค้นหาคำสอน (Ctrl+K หรือ /)"
          className="rounded-full bg-white p-2 text-black shadow-sm transition hover:scale-105"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
        </button>

        <button
          type="button"
          onClick={() => {
            const next = (speedIdx + 1) % SPEEDS.length;
            setSpeedIdx(next);
            showToast(`ความเร็วเสียง ${SPEEDS[next]}x`);
          }}
          title="ปรับความเร็วเสียง (0.75x - 1.5x)"
          className="min-w-[42px] rounded-full px-2.5 py-1 text-[11px] font-semibold text-white/95 transition hover:bg-white/15"
        >
          {activeSpeed}x
        </button>
      </div>
    </div>
  );

  const renderVerticalVolume = () => (
    <div className="absolute right-3 top-1/2 z-20 flex -translate-y-1/2 flex-col items-center gap-1.5 opacity-90 transition group-hover:opacity-100">
      <div className="volume-track-wrap" title="ปรับระดับเสียง">
        <div className="volume-fill" style={{ height: `${volume}%` }} />
        <input
          type="range"
          min={0}
          max={100}
          value={volume}
          onChange={(e) => setVolume(Number(e.target.value))}
          className="volume-input-vertical"
          aria-label="ระดับเสียง"
        />
      </div>
      <svg className="h-3.5 w-3.5 text-white/85 drop-shadow" viewBox="0 0 24 24" fill="currentColor">
        <path d="M11 5L6 9H2v6h4l5 4V5zm4.5 7c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02z" />
      </svg>
    </div>
  );

  const renderTransportControls = (compactSize = false) => (
    <div className="flex items-center justify-center gap-4 px-2">
      <button
        type="button"
        onClick={() => seekTo(currentTime - 15, isPlaying)}
        title="ย้อนหลัง 15 วินาที"
        className="rounded-full p-1.5 text-xs font-semibold text-white/80 transition hover:bg-white/15 hover:text-white"
      >
        -15s
      </button>

      <button
        type="button"
        onClick={() => jumpSegment(-1)}
        title="ย้อนท่อนก่อนหน้า (ลูกศรขึ้น)"
        className="rounded-full p-1.5 text-white/95 transition hover:scale-110 hover:text-white active:scale-95"
      >
        <svg className={compactSize ? 'h-5 w-5' : 'h-6 w-6'} viewBox="0 0 24 24" fill="currentColor">
          <path d="M6 6h2v12H6zm3.5 6 8.5 6V6z" />
        </svg>
      </button>

      <button
        type="button"
        onClick={togglePlay}
        title="เล่น / หยุด (Spacebar)"
        aria-label="เล่นหรือหยุดชั่วคราว"
        className={`flex items-center justify-center rounded-full bg-white/95 text-black shadow-[0_0_26px_rgba(255,255,255,0.45)] transition hover:scale-105 hover:bg-white active:scale-95 ${
          compactSize ? 'p-2.5' : 'p-3.5'
        }`}
      >
        {isPlaying ? (
          <svg className={compactSize ? 'h-5 w-5' : 'h-6 w-6'} viewBox="0 0 24 24" fill="currentColor">
            <rect x="6" y="4" width="4" height="16" rx="1" />
            <rect x="14" y="4" width="4" height="16" rx="1" />
          </svg>
        ) : (
          <svg className={`ml-0.5 ${compactSize ? 'h-5 w-5' : 'h-6 w-6'}`} viewBox="0 0 24 24" fill="currentColor">
            <polygon points="6 3 20 12 6 21 6 3" />
          </svg>
        )}
      </button>

      <button
        type="button"
        onClick={() => jumpSegment(1)}
        title="ข้ามท่อนถัดไป (ลูกศรลง)"
        className="rounded-full p-1.5 text-white/95 transition hover:scale-110 hover:text-white active:scale-95"
      >
        <svg className={compactSize ? 'h-5 w-5' : 'h-6 w-6'} viewBox="0 0 24 24" fill="currentColor">
          <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" />
        </svg>
      </button>

      <button
        type="button"
        onClick={toggleLoop}
        title="วนซ้ำท่อนปัจจุบัน (กด L)"
        className={`rounded-full p-1.5 transition ${
          loopSegment
            ? 'bg-white text-black'
            : 'text-white/80 hover:bg-white/15 hover:text-white'
        }`}
      >
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="m17 2 4 4-4 4" />
          <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
          <path d="m7 22-4-4 4-4" />
          <path d="M21 13v1a4 4 0 0 1-4 4H3" />
        </svg>
      </button>
    </div>
  );

  const renderProgressBar = () => (
    <div className="flex w-full items-center gap-3">
      <span className="w-10 text-right text-[11px] font-medium tabular-nums text-white/80">
        {formatTime(currentTime)}
      </span>
      <div className="relative flex flex-1 items-center">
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
          className="spicy-progress w-full"
          aria-label="แถบเวลา"
        />
      </div>
      <span className="w-10 text-[11px] font-medium tabular-nums text-white/80">
        {formatTime(duration)}
      </span>
    </div>
  );

  const renderLyricsPane = (extraClass = '') => (
    <section className={`relative flex w-full flex-col justify-center ${extraClass}`}>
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
          className="absolute bottom-3 left-1/2 z-20 -translate-x-1/2 rounded-full bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-black shadow-lg transition hover:scale-105"
        >
          กลับไปท่อนที่กำลังพูด
        </button>
      )}

      <div
        ref={lyricsContainerRef}
        onWheel={handleUserScroll}
        onTouchMove={handleUserScroll}
        className="lyrics-scroll-area h-full w-full space-y-6 overflow-y-auto scroll-smooth px-2 py-[24vh] sm:space-y-7 sm:px-6"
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
            className="lyric-line group relative flex cursor-pointer items-start justify-between gap-4 rounded-2xl py-1.5"
          >
            <div className="flex-1 text-2xl font-semibold leading-[1.45] tracking-tight sm:text-3xl lg:text-[2.1rem]">
              <span className="lyric-text">{seg.text}</span>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleCopyLine(seg);
              }}
              title="คัดลอกคำสอนพร้อมเวลาท่อนนี้"
              className="btn-copy-line mt-1.5 shrink-0 rounded-full bg-white/10 p-2 text-white/90 opacity-0 transition hover:bg-white/25 group-hover:opacity-100"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
                <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
              </svg>
            </button>
          </div>
        ))}
      </div>
    </section>
  );

  return (
    <div className="relative min-h-screen w-full text-white antialiased selection:bg-white/25 selection:text-white">
      <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 h-screen w-screen" />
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

      {/* Top Bar: Episode Count + 4 View Mode Switcher + Episode Drawer */}
      <div className="relative z-20 mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-5 pt-4 sm:px-8 lg:px-14">
        <span className="text-xs font-medium text-white/65">
          คลังคำสอน • {episodes.length} ตอนพร้อมคำบรรยาย
        </span>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/40 p-1 backdrop-blur-xl">
            {VIEW_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setViewMode(m.id);
                  showToast(`มุมมอง: ${m.label}`);
                }}
                className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                  viewMode === m.id
                    ? 'bg-white text-black shadow-sm'
                    : 'text-white/75 hover:bg-white/10 hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setIsDrawerOpen(true)}
            className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/40 px-3.5 py-1.5 text-xs font-medium text-white/90 backdrop-blur-xl transition hover:bg-black/60"
          >
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M4 6h16M4 12h16M4 18h10" />
            </svg>
            <span>เลือกตอน ({episodes.length})</span>
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="relative z-10 flex min-h-[75vh] items-center justify-center text-white/70">
          กำลังโหลดคลังคำสอน...
        </div>
      ) : !currentEp && sourceMode === 'stream' ? (
        <div className="relative z-10 flex min-h-[75vh] flex-col items-center justify-center gap-2 px-6 text-center text-white/75">
          <p className="text-lg font-medium">ยังไม่พบตอนที่มีไฟล์ซับไตเติล</p>
          <p className="text-sm text-white/55">ตรวจสอบไฟล์ใน public/transcripts/ และ index.json</p>
        </div>
      ) : viewMode === 'compact' ? (
        /* แบบที่ 3: หัวเล็กอ่านยาว (คล้าย 03.jpg) */
        <main className="relative z-10 mx-auto flex min-h-[calc(100vh-56px)] w-full max-w-[1160px] flex-col px-5 py-6 sm:px-8 lg:px-12">
          <div className="mb-4 flex flex-col justify-between gap-4 rounded-3xl border border-white/15 bg-black/35 p-4 backdrop-blur-xl sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-white/15 bg-black/50">
                {renderCoverArt()}
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-bold text-white sm:text-xl">{displayTitle}</h1>
                <p className="text-xs text-white/70">พระมงคลเทพมุนี (หลวงปู่วัดปากน้ำ)</p>
                <div className="mt-2">{renderProgressBar()}</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {renderTransportControls(true)}
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setIsSearchOpen(true);
                  setTimeout(() => searchInputRef.current?.focus(), 40);
                }}
                className="rounded-full bg-white/15 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/25"
              >
                ค้นหา
              </button>
              <button
                type="button"
                onClick={() => setIsSourceModalOpen(true)}
                className="rounded-full bg-white/15 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/25"
              >
                แหล่งเสียง
              </button>
            </div>
          </div>

          {renderLyricsPane('h-[66vh] flex-1')}
        </main>
      ) : viewMode === 'floating' ? (
        /* แบบที่ 4: การ์ดลอยเหนือเนื้อเพลง (คล้าย 04.jpg) */
        <main className="relative z-10 mx-auto flex min-h-[calc(100vh-56px)] w-full max-w-[1280px] flex-col items-center px-5 py-4 sm:px-8">
          <div className="relative z-20 mb-4 w-full max-w-[340px] rounded-3xl border border-white/15 bg-black/55 p-4 shadow-[0_24px_64px_rgba(0,0,0,0.65)] backdrop-blur-2xl">
            <div className="group relative aspect-square w-full overflow-hidden rounded-2xl border border-white/10">
              {renderCoverArt()}
              {renderTopFloatingBar()}
              {renderVerticalVolume()}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-24 bg-gradient-to-t from-black/85 to-transparent" />
              <div className="absolute inset-x-0 bottom-3 z-20">{renderTransportControls(true)}</div>
            </div>
            <div className="mt-3">{renderProgressBar()}</div>
            <div className="mt-2 text-center">
              <h1 className="truncate text-base font-bold text-white">{displayTitle}</h1>
              <p className="text-xs text-white/70">พระมงคลเทพมุนี • {activeTheme.label}</p>
            </div>
          </div>

          {renderLyricsPane('h-[48vh] max-w-4xl')}
        </main>
      ) : (
        /* แบบที่ 1 (ปกเต็ม+ควบคุม คล้าย 01.jpg) และ แบบที่ 2 (ปกคลีน คล้าย 02.jpg) */
        <main className="relative z-10 mx-auto flex min-h-[calc(100vh-56px)] w-full max-w-[1440px] flex-col items-center justify-center gap-8 px-5 py-6 sm:px-8 lg:flex-row lg:gap-16 lg:px-14 lg:py-0">
          <section className="flex w-full max-w-[360px] shrink-0 flex-col items-center sm:max-w-[400px] lg:w-[410px]">
            <div className="group relative aspect-square w-full select-none overflow-hidden rounded-[28px] border border-white/15 bg-black/50 shadow-[0_32px_80px_rgba(0,0,0,0.62)]">
              {renderCoverArt()}

              {viewMode === 'full' && (
                <>
                  <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-28 bg-gradient-to-b from-black/70 via-black/25 to-transparent" />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-36 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />
                  {renderTopFloatingBar()}
                  {renderVerticalVolume()}
                  <div className="absolute inset-x-0 bottom-4 z-20 px-4">
                    {renderTransportControls(false)}
                  </div>
                </>
              )}
            </div>

            <div className="mt-5 w-full">{renderProgressBar()}</div>

            <div className="mt-3 w-full text-center">
              <h1 className="text-xl font-bold tracking-tight text-white drop-shadow-sm sm:text-2xl">
                {displayTitle}
              </h1>
              <p className="mt-1 text-sm font-normal text-white/75">
                พระมงคลเทพมุนี (หลวงปู่วัดปากน้ำ)
              </p>

              {viewMode === 'clean' ? (
                <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={togglePlay}
                    className="rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-black shadow transition hover:scale-105"
                  >
                    {isPlaying ? 'หยุดชั่วคราว' : 'เล่นคำสอน'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = (themeIdx + 1) % THEMES.length;
                      setThemeIdx(next);
                      showToast(`ธีมพื้นหลัง: ${THEMES[next].label}`);
                    }}
                    className="rounded-full border border-white/15 bg-black/35 px-3 py-1.5 text-xs text-white/85 backdrop-blur-md hover:bg-black/55"
                  >
                    ธีม: {activeTheme.label}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setIsSearchOpen(true);
                      setTimeout(() => searchInputRef.current?.focus(), 40);
                    }}
                    className="rounded-full border border-white/15 bg-black/35 px-3 py-1.5 text-xs text-white/85 backdrop-blur-md hover:bg-black/55"
                  >
                    ค้นหา
                  </button>
                </div>
              ) : (
                <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-white/70">
                  <span className="rounded-full border border-white/10 bg-black/30 px-2.5 py-0.5 backdrop-blur-md">
                    {sourceMode === 'stream' ? 'สตรีมคำสอน' : 'ไฟล์จากเครื่อง'}
                  </span>
                  <span className="rounded-full border border-white/10 bg-black/30 px-2.5 py-0.5 backdrop-blur-md">
                    {activeTheme.label}
                  </span>
                  <span className="rounded-full border border-white/10 bg-black/30 px-2.5 py-0.5 backdrop-blur-md">
                    {activeMotion.label}
                  </span>
                </div>
              )}
            </div>
          </section>

          {renderLyricsPane('h-[54vh] lg:h-[85vh] lg:flex-1')}
        </main>
      )}

      {isSourceModalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsSourceModalOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-md"
        >
          <div className="w-full max-w-md rounded-3xl border border-white/15 bg-[#18100c]/90 p-6 shadow-[0_30px_80px_rgba(0,0,0,0.7)] backdrop-blur-2xl">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">แหล่งเสียงและไฟล์ซับไตเติล</h2>
              <button
                type="button"
                onClick={() => setIsSourceModalOpen(false)}
                className="rounded-full bg-white/10 p-1.5 text-white/75 transition hover:text-white"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="mb-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setSourceMode('stream');
                  setIsSourceModalOpen(false);
                  showToast('สลับเป็นโหมดสตรีมคำสอน');
                }}
                className={`flex flex-col items-center gap-1.5 rounded-2xl border px-4 py-3 text-sm font-semibold transition ${
                  sourceMode === 'stream'
                    ? 'border-white bg-white text-black'
                    : 'border-white/15 bg-white/5 text-white hover:bg-white/10'
                }`}
              >
                <span>สตรีมคำสอน</span>
                <span className="text-[11px] font-normal opacity-70">RSS + JSON</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSourceMode('local');
                  showToast('โหมดไฟล์จากเครื่อง — เลือกไฟล์ด้านล่างได้เลย');
                }}
                className={`flex flex-col items-center gap-1.5 rounded-2xl border px-4 py-3 text-sm font-semibold transition ${
                  sourceMode === 'local'
                    ? 'border-white bg-white text-black'
                    : 'border-white/15 bg-white/5 text-white hover:bg-white/10'
                }`}
              >
                <span>ไฟล์จากเครื่อง</span>
                <span className="text-[11px] font-normal opacity-70">.m4a / .mp3 / .srt</span>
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
          <div className="w-full max-w-xl overflow-hidden rounded-3xl border border-white/15 bg-[#18100c]/90 shadow-[0_30px_80px_rgba(0,0,0,0.7)] backdrop-blur-2xl">
            <div className="flex items-center gap-3 border-b border-white/10 px-5 py-4">
              <svg className="h-5 w-5 shrink-0 text-white/60" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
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
                className="rounded-lg bg-white/10 px-2 py-1 text-xs text-white/75 transition hover:text-white"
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
                    <span className="mt-0.5 shrink-0 rounded-md bg-white/10 px-2 py-0.5 font-mono text-xs text-amber-300">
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
                className="rounded-full p-2 text-white/60 transition hover:bg-white/10 hover:text-white"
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
        <div className="rounded-full border border-white/15 bg-black/80 px-4 py-2 text-xs font-medium text-white shadow-xl backdrop-blur-xl sm:text-sm">
          <span>{toastMsg || ''}</span>
        </div>
      </div>
    </div>
  );
}