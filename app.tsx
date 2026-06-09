import React, { useState, useEffect, useRef, useMemo } from 'react';
import gsap from 'gsap';

// --- MINIMALIST MODERN CSS ---
const globalStyles = `
  @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&display=swap');

  :root {
    --bg-base: #000000;
    --panel-bg: rgba(10, 10, 12, 0.65);
    --panel-border: rgba(255, 255, 255, 0.08);
    --text-main: #f3f3f3;
    --text-muted: #999999;
    --accent: #ffffff;
    --accent-hover: rgba(255, 255, 255, 0.1);
    --glass-blur: blur(24px);
  }

  body {
    background-color: var(--bg-base);
    color: var(--text-main);
    font-family: 'Outfit', sans-serif;
    margin: 0;
    overflow: hidden; 
  }

  ::-webkit-scrollbar { width: 6px; height: 6px; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.15); border-radius: 10px; }
  ::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.3); }

  .glass-panel {
    background: var(--panel-bg);
    backdrop-filter: var(--glass-blur);
    -webkit-backdrop-filter: var(--glass-blur);
    border-right: 1px solid var(--panel-border);
    display: flex;
    flex-direction: column;
    height: 100vh;
  }

  .resizer {
    position: absolute;
    right: -4px;
    top: 0;
    bottom: 0;
    width: 8px;
    cursor: col-resize;
    z-index: 50;
    transition: background 0.2s;
  }
  .resizer:hover, .resizer.dragging {
    background: rgba(255, 255, 255, 0.2);
  }

  .input-minimal {
    background: rgba(255, 255, 255, 0.05);
    border: 1px solid rgba(255, 255, 255, 0.1);
    color: var(--text-main);
    border-radius: 8px;
    padding: 10px 14px;
    outline: none;
    transition: all 0.2s ease;
  }
  .input-minimal:focus {
    background: rgba(255, 255, 255, 0.08);
    border-color: rgba(255, 255, 255, 0.3);
  }

  .channel-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
    gap: 8px;
    padding-bottom: 20px;
  }

  .channel-card {
    border-radius: 8px;
    transition: all 0.15s ease-out;
    border: 1px solid rgba(255, 255, 255, 0.03);
    background: rgba(255, 255, 255, 0.02);
  }
  .channel-card:hover {
    background: var(--accent-hover);
    border-color: rgba(255, 255, 255, 0.1);
  }
  .channel-card.active {
    background: rgba(255, 255, 255, 0.15);
    border-color: rgba(255, 255, 255, 0.4);
    box-shadow: 0 4px 20px rgba(0,0,0,0.5);
  }
  
  .channel-card.focused {
    border-color: rgba(255, 255, 255, 0.8);
    transform: scale(1.02);
    background: rgba(255, 255, 255, 0.1);
    z-index: 10;
  }

  .ui-layer {
    transition: opacity 0.5s ease, transform 0.5s ease;
  }
  .ui-idle .ui-layer {
    opacity: 0;
    transform: translateX(-20px);
    pointer-events: none;
  }

  .loader-spinner {
    width: 20px;
    height: 20px;
    border: 2px solid rgba(255,255,255,0.2);
    border-bottom-color: #fff;
    border-radius: 50%;
    animation: spin 1s linear infinite;
  }
  @keyframes spin { to { transform: rotate(360deg); } }

  .toggle-switch {
    appearance: none; width: 34px; height: 18px; background: rgba(255,255,255,0.2); 
    border-radius: 9px; position: relative; cursor: pointer; outline: none; transition: 0.2s;
  }
  .toggle-switch:checked { background: #4ade80; }
  .toggle-switch::after {
    content: ''; position: absolute; top: 2px; left: 2px; width: 14px; height: 14px; 
    background: #fff; border-radius: 50%; transition: 0.2s;
  }
  .toggle-switch:checked::after { left: 18px; background: #000; }

  /* Custom Range Slider for Volume */
  .vol-slider {
    -webkit-appearance: none;
    height: 4px;
    background: rgba(255, 255, 255, 0.2);
    border-radius: 2px;
    outline: none;
  }
  .vol-slider::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: #fff;
    cursor: pointer;
    transition: transform 0.1s;
  }
  .vol-slider::-webkit-slider-thumb:hover {
    transform: scale(1.3);
  }
`;

const HLS_URL = 'https://cdn.jsdelivr.net/npm/hls.js@1.4.12/dist/hls.min.js';

// We load sources purely dynamically from IPTV-Org Open API if empty.

const RENDER_LIMIT = 400;

// Advanced Persistence Utilities (LocalStorage > Cookie)
const setCookie = (name: string, value: any) => {
  try {
    localStorage.setItem(name, JSON.stringify(value));
  } catch (e) {
    console.warn('Storage exceeded', e);
  }
  // Clear old legacy cookies if they exist
  document.cookie = name + "=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
};

const getCookie = (name: string, defaultValue: any = null) => {
  try {
    const item = localStorage.getItem(name);
    if (item !== null) return JSON.parse(item);
  } catch(e) {}

  // Fallback map migrating strictly from old cookies
  const cname = name + "=";
  const decodedCookie = decodeURIComponent(document.cookie);
  const ca = decodedCookie.split(';');
  for (let i = 0; i < ca.length; i++) {
    let c = ca[i];
    while (c.charAt(0) === ' ') {
      c = c.substring(1);
    }
    if (c.indexOf(cname) === 0) {
      try {
        const val = JSON.parse(c.substring(cname.length, c.length));
        localStorage.setItem(name, JSON.stringify(val)); // migrate
        return val;
      } catch(e) {
        return c.substring(cname.length, c.length);
      }
    }
  }
  return defaultValue;
};

// Robust Country Decoder & Name Mapper
const getCountryDetails = (code) => {
  if (!code || typeof code !== 'string') return { flagCode: null, flag: '🌐', name: 'Global / Int.' };
  let cleanCode = code.trim().toUpperCase();

  if (cleanCode.length === 2) {
    const flag = String.fromCodePoint(cleanCode.charCodeAt(0) + 127397, cleanCode.charCodeAt(1) + 127397);
    const flagCode = cleanCode.toLowerCase();
    try {
      // Precise Emoji conversion using Regional Indicator Symbols
      const name = new Intl.DisplayNames(['en'], { type: 'region' }).of(cleanCode);
      return { flagCode, flag, name: name || cleanCode };
    } catch (e) {
      return { flagCode, flag, name: cleanCode };
    }
  }
  // Fallback for non-standard country tags
  return { flagCode: null, flag: '📺', name: code.charAt(0).toUpperCase() + code.slice(1).toLowerCase() };
};

// --- COMPONENTS ---

const Icons = {
  Menu: () => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>,
  Search: (props: any) => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>,
  ChevronDown: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>,
  TV: () => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="7" width="20" height="15" rx="2" ry="2"></rect><polyline points="17 2 12 7 7 2"></polyline></svg>,
  Filter: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon></svg>,
  Settings: () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>,
  Camera: () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path><circle cx="12" cy="13" r="4"></circle></svg>,
  Close: () => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>,
  Trash: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>,
  Play: () => <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>,
  Pause: () => <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>,
  Volume: () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>,
  Mute: () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>,
  MenuDots: () => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="1"></circle><circle cx="12" cy="5" r="1"></circle><circle cx="12" cy="19" r="1"></circle></svg>,
  Database: () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"></ellipse><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"></path><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"></path></svg>,
  Folder: () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>,
  Globe: () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>,
  Type: () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="4 7 4 4 20 4 20 7"></polyline><line x1="9" y1="20" x2="15" y2="20"></line><line x1="12" y1="4" x2="12" y2="20"></line></svg>,
  Radio: () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="2"></circle><path d="M16.24 7.76a6 6 0 0 1 0 8.49m-8.48 0a6 6 0 0 1 0-8.49m11.31-2.82a10 10 0 0 1 0 14.14m-14.14 0a10 10 0 0 1 0-14.14"></path></svg>,
  PiP: () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><rect x="13" y="13" width="6" height="4"></rect></svg>,
  Cast: () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 16.1A5 5 0 0 1 5.9 20M2 12.05A9 9 0 0 1 9.95 20M2 8V6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6"></path><line x1="2" y1="20" x2="2.01" y2="20"></line></svg>,
  Check: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>,
  Lock: () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>,
  Unlock: () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 9.9-1"></path></svg>,
  Fullscreen: () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"></path></svg>,
  Pin: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="17" x2="12" y2="22"></line><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"></path></svg>,
  Download: () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>,
  Copy: (props: any) => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>,
};

  const VideoPlayer = ({ channel, onStatus, setAvailableQualities, currentQuality, videoRef, setIsPlaying, dataSaver, videoFit }: any) => {
  const hlsRef = useRef(null);
  const [indicator, setIndicator] = useState<{type: 'play'|'pause', id: number} | null>(null);
  const [buffering, setBuffering] = useState(false);

  useEffect(() => {
    if (!(window as any).Hls) {
      const script = document.createElement('script');
      script.src = HLS_URL;
      script.async = true;
      script.onload = initPlayer;
      document.head.appendChild(script);
    } else {
      initPlayer();
    }

    function initPlayer() {
      if (!channel || !channel.url) {
        onStatus('STANDBY');
        return;
      }

      const video = videoRef.current;
      if (!video) return;

      onStatus('BUFFERING');
      setBuffering(true);
      setAvailableQualities([]);

      if (hlsRef.current) hlsRef.current.destroy();

      if ((window as any).Hls && (window as any).Hls.isSupported()) {
        const Hls = (window as any).Hls;
        const hls = new Hls({
          enableWorker: true,
          lowLatencyMode: false,
          backbufferLength: Infinity,
          maxBufferLength: 60,
          maxMaxBufferLength: 120,
          maxBufferSize: 120 * 1000 * 1000,
          maxBufferHole: 1,
          startLevel: 0,
          startFragPrefetch: true,
          liveSyncDuration: 30,
          liveMaxLatencyDuration: 60,
          fragLoadingTimeOut: 30000,
          manifestLoadingTimeOut: 30000,
          levelLoadingTimeOut: 30000,
          enableSoftwareAES: true,
          abrEwmaFastLive: 3,
          abrEwmaSlowLive: 9,
          abrEwmaFastVod: 3,
          abrEwmaSlowVod: 9,
          abrBandWidthUpFactor: 0.5,
          abrBandWidthDownFactor: 0.5,
          abrMaxWithRealBitrate: true,
          maxStarvationDelay: 10,
          maxLoadingDelay: 10,
        });
        hlsRef.current = hls;

        hls.loadSource(channel.url);
        hls.attachMedia(video);

        let stallRetries = 0;

        hls.on(Hls.Events.MANIFEST_PARSED, (e: any, data: any) => {
          const startLevel = dataSaver ? 0 : 0;
          hls.currentLevel = startLevel;

          setBuffering(false);
          video.play().then(() => {
            onStatus('PLAYING');
            setIsPlaying(true);
          }).catch(() => {
            onStatus('PAUSED - CLICK TO PLAY');
            setIsPlaying(false);
          });

          if (dataSaver && data.levels && data.levels.length > 0) {
            hls.autoLevelCapping = 0;
          }

          const levels = data.levels.map((l, idx) => ({
            id: idx,
            label: l.height ? `${l.height}p (${Math.round(l.bitrate / 1000)} kbps)` : `${Math.round(l.bitrate / 1000)} kbps`
          }));
          setAvailableQualities([{ id: -1, label: 'Auto (Adaptive)' }, ...levels]);
        });

        const handleBufferStall = () => {
          onStatus('BUFFERING');
          if (stallRetries < 3) {
            stallRetries++;
            const newLevel = Math.max(0, (hls.currentLevel || 0) - 1);
            hls.currentLevel = newLevel;
            if (video.buffered.length > 0) {
              const end = video.buffered.end(video.buffered.length - 1);
              if (video.currentTime < end - 0.5) {
                video.currentTime = end - 0.5;
              }
            }
          } else {
            hls.startLoad();
          }
        };

        hls.on(Hls.Events.ERROR, (event: any, data: any) => {
          if (data.type === Hls.ErrorTypes.BUFFER_ERROR) {
            if (data.details === 'buffer-stalled' || data.details === 'buffer-nothing-to-offer') {
              handleBufferStall();
              return;
            }
          }
          if (data.fatal) {
            switch (data.type) {
              case Hls.ErrorTypes.NETWORK_ERROR:
                console.warn('Network error, reloading...');
                hls.startLoad();
                break;
              case Hls.ErrorTypes.MEDIA_ERROR:
                console.warn('Media error, recovering...');
                hls.recoverMediaError();
                break;
              default:
                onStatus('STREAM UNAVAILABLE');
                hls.destroy();
                break;
            }
          } else if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
            hls.startLoad();
          }
        });

        hls.on(Hls.Events.FRAG_BUFFERED, () => {
          stallRetries = 0;
          setBuffering(false);
        });
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = channel.url;
        video.addEventListener('loadedmetadata', () => {
          setBuffering(false);
          video.play().then(() => {
            onStatus('PLAYING');
            setIsPlaying(true);
          }).catch(() => {
            onStatus('PAUSED - CLICK TO PLAY');
            setIsPlaying(false);
          });
        });
      }
    }

    return () => { 
      if (hlsRef.current) {
        hlsRef.current.destroy(); 
        hlsRef.current = null;
      }
    };
  }, [channel, onStatus, setAvailableQualities, videoRef, setIsPlaying, dataSaver]);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    const handlePlay = () => { 
       setIsPlaying(true); 
       onStatus('PLAYING'); 
       setBuffering(false);
       setIndicator({type: 'play', id: Date.now()}); 
       setTimeout(() => setIndicator(null), 600);
    };
    const handlePause = () => { 
       setIsPlaying(false); 
       onStatus('PAUSED'); 
       setIndicator({type: 'pause', id: Date.now()}); 
       setTimeout(() => setIndicator(null), 600);
    };
    const handleWaiting = () => { setBuffering(true); onStatus('BUFFERING'); };
    const handleCanPlay = () => { setBuffering(false); };
    vid.addEventListener('play', handlePlay);
    vid.addEventListener('pause', handlePause);
    vid.addEventListener('waiting', handleWaiting);
    vid.addEventListener('canplay', handleCanPlay);
    return () => {
      vid.removeEventListener('play', handlePlay);
      vid.removeEventListener('pause', handlePause);
      vid.removeEventListener('waiting', handleWaiting);
      vid.removeEventListener('canplay', handleCanPlay);
    }
  }, [videoRef, setIsPlaying, onStatus]);

  useEffect(() => {
    if (hlsRef.current && currentQuality !== undefined) {
      hlsRef.current.currentLevel = parseInt(currentQuality);
    }
  }, [currentQuality]);

  return (
    <>
      <video
        ref={videoRef}
        className={`w-full h-full absolute inset-0 bg-black ${dataSaver ? 'z-[1]' : 'z-0'} ${videoFit === 'cover' ? 'object-cover' : 'object-contain'}`}
        crossOrigin="anonymous"
        autoPlay
        playsInline
        preload="auto"
        onClick={(e) => {
          const target = e.target as HTMLVideoElement;
          target.paused ? target.play() : target.pause()
        }}
      />
      {indicator && (
        <div key={indicator.id} className="absolute inset-0 flex items-center justify-center pointer-events-none z-[100] animate-in zoom-in slide-in-from-bottom-2 fade-in duration-300">
          <div className="w-24 h-24 bg-black/50 backdrop-blur-xl border border-white/10 rounded-full flex items-center justify-center text-white scale-110 shadow-[0_0_50px_rgba(0,0,0,0.5)] opacity-0 animate-[ping_0.6s_ease-out_forwards]">
             {indicator.type === 'play' ? <Icons.Play /> : <Icons.Pause />}
          </div>
        </div>
      )}
      {buffering && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-[90]">
          <div className="flex flex-col items-center gap-3">
            <div className="w-10 h-10 border-2 border-white/20 border-t-white rounded-full animate-spin" />
            <span className="text-xs text-white/60 font-medium tracking-wider uppercase">Buffering...</span>
          </div>
        </div>
      )}
    </>
  );
};

const AmbilightEngine = ({ videoRef, active }: any) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!active || !videoRef.current) return;
    let animId: number;
    
    const draw = () => {
      if (canvasRef.current && videoRef.current && videoRef.current.readyState >= 2) {
        const ctx = canvasRef.current.getContext('2d');
        if (ctx) {
          ctx.drawImage(videoRef.current, 0, 0, canvasRef.current.width, canvasRef.current.height);
        }
      }
      animId = requestAnimationFrame(draw);
    };
    
    draw();
    return () => cancelAnimationFrame(animId);
  }, [active, videoRef]);

  if (!active) return null;
  
  return (
    <canvas 
      ref={canvasRef} 
      width="64" height="64" 
      className="absolute inset-0 w-full h-full object-cover opacity-80 blur-[80px] saturate-[2.5] mix-blend-screen scale-110 pointer-events-none ui-layer transition-opacity duration-1000 z-[-1]"
    />
  );
};

const SearchableSelect = ({ options, value, onChange, placeholder, icon }: any) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const wrapperRef = useRef(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen && listRef.current) {
      setTimeout(() => {
        const selectedEl = listRef.current?.querySelector('.selected-option-marker');
        if (selectedEl) selectedEl.scrollIntoView({ block: 'center' });
      }, 10);
    }
  }, [isOpen]);

  useEffect(() => {
    function handleClickOutside(event) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) setIsOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredOptions = options.filter(opt => {
    const term = opt.searchLabel || (typeof opt.label === 'string' ? opt.label : '');
    return term.toLowerCase().includes(search.toLowerCase());
  });

  const selectedOpt = options.find((o: any) => o.value === value);

  return (
    <div className={`relative w-full text-sm ${isOpen ? 'z-50' : 'z-10'}`} ref={wrapperRef}>
      <div
        className="input-minimal w-full flex justify-between items-center cursor-pointer select-none gap-2"
        onClick={() => setIsOpen(!isOpen)}
      >
        <div className="flex items-center gap-2 truncate text-gray-300">
          {icon}
          <span className="truncate">{selectedOpt ? selectedOpt.label : placeholder}</span>
        </div>
        <Icons.ChevronDown />
      </div>

      {isOpen && (
        <div className="absolute z-50 w-full mt-1 bg-[#1a1a1c] border border-[rgba(255,255,255,0.1)] rounded-lg shadow-2xl overflow-hidden backdrop-blur-xl">
          <div className="p-2 border-b border-[rgba(255,255,255,0.05)] sticky top-0 bg-[#1a1a1c]">
            <input
              type="text"
              className="w-full bg-black/50 border border-[rgba(255,255,255,0.1)] rounded px-3 py-2 text-white text-sm outline-none focus:border-white/30"
              placeholder="Filter list..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onClick={(e) => e.stopPropagation()}
              autoFocus
            />
          </div>
          <div className="max-h-60 overflow-y-auto p-1 custom-scrollbar" ref={listRef}>
            <div
              className={`px-3 py-2 cursor-pointer rounded hover:bg-white/10 ${value === '' ? 'bg-white/10 text-white selected-option-marker' : 'text-gray-400'}`}
              onClick={() => { onChange(''); setIsOpen(false); setSearch(''); }}
            >
              [ Reset Filter ]
            </div>
            {filteredOptions.map((opt, i) => (
              <div
                key={i}
                className={`px-3 py-2 cursor-pointer rounded hover:bg-white/10 truncate ${value === opt.value ? 'bg-white/10 text-white selected-option-marker' : 'text-gray-300'}`}
                onClick={() => { onChange(opt.value); setIsOpen(false); setSearch(''); }}
              >
                {opt.label}
              </div>
            ))}
            {filteredOptions.length === 0 && <div className="p-3 text-center text-gray-500">No matches found</div>}
          </div>
        </div>
      )}
    </div>
  );
};

export default function App() {
  const [sources, setSources] = useState<any[]>(() => {
    const saved = getCookie('streamos_sources');
    return saved || [];
  });

  const [sourceCache, setSourceCache] = useState<any>(() => {
    const cached = getCookie('streamos_sourceCache', null);
    if (cached && typeof cached === 'object' && !Array.isArray(cached)) return cached;
    return {};
  });
  const [loadingState, setLoadingState] = useState(false);
  const [filters, setFilters] = useState(() => getCookie('streamos_filters', { type: 'all', value: '', search: '' }));
  const [activeChannel, setActiveChannel] = useState<any>(() => {
    const willAutoResume = getCookie('streamos_autoResume', true);
    return willAutoResume ? getCookie('streamos_activeChannel', null) : null;
  });
  const [playerStatus, setPlayerStatus] = useState('STANDBY');

  const [isIdle, setIsIdle] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(() => getCookie('streamos_sidebarWidth', 480));
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  const [countryMap, setCountryMap] = useState<any>({});
  const [worldCountriesList, setWorldCountriesList] = useState<any[]>([]);

  useEffect(() => {
    fetch('https://restcountries.com/v3.1/all?fields=cca2,cca3,name,timezones')
      .then(res => res.json())
      .then(data => {
        const map: any = {};
        const list: any[] = [];
        data.forEach((c: any) => {
          const cca2 = c.cca2?.toUpperCase();
          if (!cca2) return;
          const name = c.name?.common;
          const tz = c.timezones && c.timezones.length > 0 ? c.timezones[0] : null;
          if (c.cca3) map[c.cca3.toUpperCase()] = cca2;
          if (name) map[name.toUpperCase()] = cca2;
          list.push({ code: cca2, name: name, tz });
        });
        setCountryMap(map);
        setWorldCountriesList(list);
      })
      .catch(console.error);
  }, []);

  // Startup cache corruption auto-recovery
  useEffect(() => {
    const STORAGE_KEYS = [
      'streamos_sources', 'streamos_sourceCache', 'streamos_filters',
      'streamos_activeChannel', 'streamos_channelProfiles', 'streamos_pinned',
      'streamos_blocked', 'streamos_working', 'streamos_failed',
      'streamos_sourceHealth', 'streamos_profiles'
    ];
    const crashed = localStorage.getItem('streamos_crash_marker');
    if (crashed === 'true') {
      console.warn('[StreamOS] Previous crash detected, clearing corrupt cache entries...');
      STORAGE_KEYS.forEach(key => {
        try {
          const val = localStorage.getItem(key);
          if (val !== null) {
            JSON.parse(val);
          }
        } catch {
          console.warn('[StreamOS] Removing corrupt cache:', key);
          localStorage.removeItem(key);
        }
      });
      localStorage.removeItem('streamos_crash_marker');
    }
    // Mark startup, clear on success after render
    localStorage.setItem('streamos_crash_marker', 'true');
    Promise.resolve().then(() => {
      localStorage.removeItem('streamos_crash_marker');
    });
  }, []);

  useEffect(() => {
    // Dynamic open-source playlist fetching if the user has no sources configured
    const savedSources = getCookie('streamos_sources');
    const isFirstTimeOrEmpty = !savedSources || (Array.isArray(savedSources) && savedSources.length === 0);

    if (sources.length === 0 && isFirstTimeOrEmpty) {
      fetch('https://iptv-org.github.io/api/categories.json')
        .then(r => r.json())
        .then(data => {
           const openSourceLists = data.filter((c:any) => c.name).map((cat: any) => ({
              id: `iptv_${cat.id}`,
              label: `IPTV-Org (${cat.name})`,
              url: `https://iptv-org.github.io/iptv/categories/${cat.id}.m3u`,
              active: cat.id !== 'xxx', // Default Adult to OFF
              custom: false
           }));
           openSourceLists.unshift(
             { id: 'iptv_global', label: 'IPTV-Org (Global Master)', url: 'https://iptv-org.github.io/iptv/index.m3u', active: true, custom: false },
             { id: 'f_main', label: 'Free-TV (Master Playlist)', url: 'https://raw.githubusercontent.com/Free-TV/IPTV/master/playlist.m3u8', active: true, custom: false },
             { id: 'p_all', label: 'Pluto TV (Global Aggregation)', url: 'https://i.mjh.nz/PlutoTV/all.m3u8', active: true, custom: false },
             { id: 'plex_all', label: 'Plex Live TV (Global Aggregation)', url: 'https://i.mjh.nz/Plex/all.m3u8', active: true, custom: false },
             { id: 's_all', label: 'Samsung TV Plus (Global Aggregation)', url: 'https://i.mjh.nz/SamsungTVPlus/all.m3u8', active: true, custom: false },
             { id: 'roku_all', label: 'Roku Channel (Global Aggregation)', url: 'https://i.mjh.nz/Roku/all.m3u8', active: true, custom: false },
             { id: 'tubi_all', label: 'Tubi TV (Global Aggregation)', url: 'https://i.mjh.nz/Tubi/all.m3u8', active: true, custom: false },
             { id: 'stirr_all', label: 'Stirr TV (Global Aggregation)', url: 'https://i.mjh.nz/Stirr/all.m3u8', active: true, custom: false }
           );
           setSources(openSourceLists);
        })
        .catch(console.error);
    }
  }, [sources.length]);

  const calculateLocalTime = (tzString: string) => {
    if (!tzString || !tzString.includes('UTC')) return '';
    if (tzString === 'UTC') return new Date().toLocaleTimeString([], {timeZone: 'UTC', hour:'2-digit', minute:'2-digit'});
    const match = tzString.match(/UTC([+-])(\d{2}):(\d{2})/);
    if (!match) return '';
    const sign = match[1] === '+' ? 1 : -1;
    const offsetMs = sign * ((parseInt(match[2], 10) * 60) + parseInt(match[3], 10)) * 60 * 1000;
    
    const now = new Date();
    const utcTime = now.getTime() + (now.getTimezoneOffset() * 60000);
    return new Date(utcTime + offsetMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  useEffect(() => {
    let lastWidth = window.innerWidth;
    const handleResize = () => {
      const currentWidth = window.innerWidth;
      const isMobileNow = currentWidth < 768;
      setIsMobile(isMobileNow);
      
      // Only auto-collapse if the width ACTUALLY crosses the mobile threshold horizontally
      // This prevents the mobile keyboard opening (vertically) from causing a frantic UI collapse
      if (currentWidth !== lastWidth) {
         if (isMobileNow && lastWidth >= 768) setSidebarCollapsed(true);
         lastWidth = currentWidth;
      }
    };
    if (window.innerWidth < 768) setSidebarCollapsed(true);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // TV Mode Detection
  const isTvMode = useMemo(() => {
    return !!((window as any).electronAPI?.isElectron)
      || /SMART-TV|WebTV|Tizen|WebOS|NetCast|PlayStation|Xbox|BRAVIA|LGTV|Viera/i.test(navigator.userAgent);
  }, []);

  // Settings & Tools States
  const [showSettings, setShowSettings] = useState(false);
  const [availableQualities, setAvailableQualities] = useState<any>([]);
  const [selectedQuality, setSelectedQuality] = useState(() => getCookie('streamos_selectedQuality', -1));
  const [screenshotMsg, setScreenshotMsg] = useState('');
  const [newSourceLabel, setNewSourceLabel] = useState('');
  const [newSourceUrl, setNewSourceUrl] = useState('');
  const [settingsTab, setSettingsTab] = useState('sources');
  const [copiedStreamId, setCopiedStreamId] = useState<string | null>(null);

  // Video Controls State
  const videoRef = useRef<HTMLVideoElement>(null);
  const [controlsExpanded, setControlsExpanded] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(() => getCookie('streamos_volume', 1));
  const [isMuted, setIsMuted] = useState(() => getCookie('streamos_isMuted', false));
  const [autoResume, setAutoResume] = useState(() => getCookie('streamos_autoResume', true));
  const [dataSaver, setDataSaver] = useState(() => getCookie('streamos_dataSaver', false));
  const [videoFit, setVideoFit] = useState(() => getCookie('streamos_videoFit', 'contain'));
  const [bufferPercent, setBufferPercent] = useState(0);
  const [isLiveStream, setIsLiveStream] = useState(false);
  const [healthCache, setHealthCache] = useState<any>({});
  const [blockedChannels, setBlockedChannels] = useState<Set<string>>(() => { try { return (getCookie('streamos_blocked', []) || []).reduce((set: Set<string>, id: string) => { set.add(id); return set; }, new Set<string>()); } catch { return new Set(); } });
  const [hideGeoBlocked, setHideGeoBlocked] = useState(() => getCookie('streamos_hideBlocked', true));
  const PROFILE_NAMES_DEFAULTS = ['Brendan TV', 'Claudia TV', 'Gia TV', 'Aurelio TV'];
  const [profileNames, setProfileNames] = useState<string[]>(() => getCookie('streamos_profiles', PROFILE_NAMES_DEFAULTS));

  // channelId -> { profiles: string[], name: string }
  // name is stored alongside profiles so pins survive playlist changes
  const [channelProfiles, setChannelProfiles] = useState<Record<string, { profiles: string[], name: string }>>(() => {
    try {
      const existing = getCookie('streamos_channelProfiles', null);
      if (existing && typeof existing === 'object' && !Array.isArray(existing)) {
        const values = Object.values(existing);
        if (values.length > 0) {
          const first = values[0];
          if (Array.isArray(first)) {
            const migrated: Record<string, { profiles: string[], name: string }> = {};
            for (const [id, profiles] of Object.entries(existing)) {
              migrated[id] = { profiles: profiles as string[], name: '' };
            }
            return migrated;
          }
          return existing as Record<string, { profiles: string[], name: string }>;
        }
      }
    } catch (e) {
      console.warn('[StreamOS] Corrupt channelProfiles data detected, resetting:', e);
      localStorage.removeItem('streamos_channelProfiles');
    }
    try {
      const oldPinned: string[] = getCookie('streamos_pinned', []);
      if (oldPinned.length > 0) {
        const m: Record<string, { profiles: string[], name: string }> = {};
        for (const id of oldPinned) m[id] = { profiles: [PROFILE_NAMES_DEFAULTS[0]], name: '' };
        return m;
      }
    } catch (e) {
      console.warn('[StreamOS] Corrupt pinned data detected, resetting:', e);
      localStorage.removeItem('streamos_pinned');
    }
    return {};
  });
  console.log('[StreamOS] Loaded channelProfiles:', Object.keys(channelProfiles).length, 'entries');

  const pinnedChannels = useMemo(() => {
    return new Set(Object.keys(channelProfiles).filter(id => (channelProfiles[id]?.profiles?.length ?? 0) > 0));
  }, [channelProfiles]);
  const [workingChannels, setWorkingChannels] = useState<Set<string>>(() => new Set(getCookie('streamos_working', [])));
  const [failedSources, setFailedSources] = useState<Set<string>>(() => new Set(getCookie('streamos_failed', [])));
  const [sourceErrors, setSourceErrors] = useState<Record<string, string>>(() => ({}));
  const [sourceHealth, setSourceHealth] = useState<Record<string, boolean>>(() => {
    const saved = getCookie('streamos_sourceHealth', null);
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  });
  const [isValidating, setIsValidating] = useState(false);
  const initialValidationDone = useRef(false);
  
  // Pin Profile Popover State
  const [pinPopover, setPinPopover] = useState<{ id: string; name: string; top: number; left: number } | null>(null);
  const pinPopoverRef = useRef<HTMLDivElement>(null);
  const [showNewProfile, setShowNewProfile] = useState(false);
  const [newProfileInput, setNewProfileInput] = useState('');

  // EPG (Electronic Program Guide) State
  const [epgCache, setEpgCache] = useState<Record<string, any[]>>({});
  const [epgLoading, setEpgLoading] = useState(false);
  const EPG_URL = 'https://raw.githubusercontent.com/acidjesuz/EPGTalk/master/UK_guide.xml.gz';

  // Mobile Features State
  const [isScreenLocked, setIsScreenLocked] = useState(false);
  const lastTapRef = useRef<{time: number, x: number}>({time: 0, x: 0});
  const touchStartRef = useRef<{y: number, startVol: number} | null>(null);

  const vibrate = (ms = 20) => {
    if (typeof navigator !== 'undefined' && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) {}
  };

  const idleTimer = useRef<any>(null);
  const isDragging = useRef(false);

  useEffect(() => {
    const styleSheet = document.createElement("style");
    styleSheet.innerText = globalStyles;
    document.head.appendChild(styleSheet);
    // Remove default mobile touch highlights & selection
    document.head.insertAdjacentHTML('beforeend', `<style> 
      * { -webkit-tap-highlight-color: transparent; } 
      .prevent-select { -webkit-user-select: none; user-select: none; }
    </style>`);
    // EPG bar styles
    const epgStyle = document.createElement('style');
    epgStyle.textContent = `
      @keyframes epg-progress { from { width: 0%; } to { width: 100%; } }
      .epg-bar {
        background: linear-gradient(180deg, rgba(0,0,0,0.2) 0%, rgba(0,0,0,0.85) 100%);
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        border-top: 1px solid rgba(255,255,255,0.06);
      }
      .epg-progress-track {
        background: rgba(255,255,255,0.08);
        border-radius: 2px;
        overflow: hidden;
        height: 3px;
      }
      .epg-progress-fill {
        height: 100%;
        background: linear-gradient(90deg, #4ade80, #22d3ee);
        border-radius: 2px;
        transition: width 1s linear;
      }
    `;
    document.head.appendChild(epgStyle);
    return () => { document.head.removeChild(styleSheet); document.head.removeChild(epgStyle); };
  }, []);

  // Pre-load HLS.js library eagerly so it's ready when user selects a channel
  useEffect(() => {
    if (!(window as any).Hls && !document.querySelector(`script[src="${HLS_URL}"]`)) {
      const script = document.createElement('script');
      script.src = HLS_URL;
      script.async = true;
      document.head.appendChild(script);
    }
  }, []);

  // Normalize channel name for EPG matching
  const normalizeEPGName = (name: string): string => {
    return name
      .replace(/\s*(HD|FHD|UHD|4K|UK|US)\s*$/i, '')
      .replace(/\[.*?\]/g, '')
      .replace(/\(.*?\)/g, '')
      .trim();
  };

  // Fetch EPG data on mount
  useEffect(() => {
    const fetchEPG = async () => {
      try {
        setEpgLoading(true);
        const response = await fetch(EPG_URL);
        if (!response.ok) throw new Error(`EPG fetch failed: ${response.status}`);
        const blob = await response.blob();
        let text: string;
        try {
          const ds = new DecompressionStream('gzip');
          const stream = blob.stream().pipeThrough(ds);
          text = await new Response(stream).text();
        } catch {
          text = await blob.text();
        }
        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(text, 'text/xml');
        const channelElements = xmlDoc.querySelectorAll('channel');
        const programmeElements = xmlDoc.querySelectorAll('programme');
        const channelIdToNames: Record<string, string[]> = {};
        channelElements.forEach(ch => {
          const id = ch.getAttribute('id');
          if (id) {
            channelIdToNames[id] = [];
            ch.querySelectorAll('display-name').forEach(dn => {
              const name = dn.textContent?.trim();
              if (name) channelIdToNames[id].push(name);
            });
          }
        });
        const parseXMLTVDate = (str: string): number => {
          const m = str.match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})\s*([+-]\d{4})?/);
          if (!m) return NaN;
          const ds = `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}${m[7] ? m[7].slice(0, 3) + ':' + m[7].slice(3) : ''}`;
          return new Date(ds).getTime();
        };
        const epg: Record<string, any[]> = {};
        programmeElements.forEach(prog => {
          const channelId = prog.getAttribute('channel');
          const startStr = prog.getAttribute('start');
          const stopStr = prog.getAttribute('stop');
          const titleEl = prog.querySelector('title');
          const descEl = prog.querySelector('desc');
          if (!channelId || !startStr || !titleEl) return;
          const title = titleEl.textContent?.trim() || 'Unknown';
          const desc = descEl?.textContent?.trim() || '';
          const start = parseXMLTVDate(startStr);
          const stop = stopStr ? parseXMLTVDate(stopStr) : start + 3600000;
          if (isNaN(start)) return;
          const names = channelIdToNames[channelId];
          if (names) {
            names.forEach(n => {
              const key = normalizeEPGName(n);
              if (!epg[key]) epg[key] = [];
              epg[key].push({ title, desc, start, stop });
            });
          }
        });
        Object.keys(epg).forEach(key => { epg[key].sort((a, b) => a.start - b.start); });
        setEpgCache(epg);
        setEpgLoading(false);
      } catch (e) {
        console.error('EPG load error:', e);
        setEpgLoading(false);
      }
    };
    fetchEPG();
  }, []);

  // Track buffer progress from video element
  useEffect(() => {
    setBufferPercent(0);
    setIsLiveStream(false);
    const vid = videoRef.current;
    if (!vid || !activeChannel) return;
    const updateBuffer = () => {
      if (!vid.buffered || vid.buffered.length === 0) return;
      const end = vid.buffered.end(vid.buffered.length - 1);
      const live = !isFinite(vid.duration) || vid.duration <= 0;
      setIsLiveStream(live);
      if (!live) {
        setBufferPercent(Math.round((end / vid.duration) * 100));
      } else {
        const secs = Math.round(end - vid.currentTime);
        if (secs >= 0) setBufferPercent(Math.min(secs, 999));
      }
    };
    vid.addEventListener('progress', updateBuffer);
    const interval = setInterval(updateBuffer, 1000);
    return () => { vid.removeEventListener('progress', updateBuffer); clearInterval(interval); };
  }, [activeChannel]);

  useEffect(() => { setCookie('streamos_sources', sources); }, [sources]);
  useEffect(() => { setCookie('streamos_filters', filters); }, [filters]);
  useEffect(() => { setCookie('streamos_sidebarWidth', sidebarWidth); }, [sidebarWidth]);
  useEffect(() => { setCookie('streamos_volume', volume); }, [volume]);
  useEffect(() => { setCookie('streamos_isMuted', isMuted); }, [isMuted]);
  useEffect(() => { setCookie('streamos_autoResume', autoResume); }, [autoResume]);
  useEffect(() => { setCookie('streamos_dataSaver', dataSaver); }, [dataSaver]);
  useEffect(() => { setCookie('streamos_videoFit', videoFit); }, [videoFit]);
  useEffect(() => { setCookie('streamos_activeChannel', activeChannel); }, [activeChannel]);
  useEffect(() => { setCookie('streamos_selectedQuality', selectedQuality); }, [selectedQuality]);
  useEffect(() => { setCookie('streamos_blocked', Array.from(blockedChannels)); }, [blockedChannels]);
  useEffect(() => { setCookie('streamos_hideBlocked', hideGeoBlocked); }, [hideGeoBlocked]);
  useEffect(() => { setCookie('streamos_profiles', profileNames); }, [profileNames]);
  useEffect(() => { setCookie('streamos_channelProfiles', channelProfiles); }, [channelProfiles]);
  useEffect(() => { setCookie('streamos_working', Array.from(workingChannels)); }, [workingChannels]);
  useEffect(() => { setCookie('streamos_failed', Array.from(failedSources)); }, [failedSources]);
  useEffect(() => { setCookie('streamos_sourceCache', sourceCache); }, [sourceCache]);
  useEffect(() => { setCookie('streamos_sourceHealth', sourceHealth); }, [sourceHealth]);

  // Close pin popover on outside click
  useEffect(() => {
    if (!pinPopover) return;
    const handler = (e: MouseEvent) => {
      if (pinPopoverRef.current && !pinPopoverRef.current.contains(e.target as Node)) {
        setPinPopover(null);
        setShowNewProfile(false);
        setNewProfileInput('');
      }
    };
    document.addEventListener('click', handler, true);
    return () => document.removeEventListener('click', handler, true);
  }, [pinPopover]);

  useEffect(() => {
    if (playerStatus === 'PLAYING' && activeChannel) {
      setWorkingChannels(prev => {
        if (prev.has(activeChannel.id)) return prev;
        const next = new Set(prev);
        next.add(activeChannel.id);
        return next;
      });
    }
    if (playerStatus === 'STREAM UNAVAILABLE' && activeChannel) {
      setBlockedChannels(prev => {
        if (prev.has(activeChannel.id)) return prev;
        const next = new Set(prev);
        next.add(activeChannel.id);
        return next;
      });
    }
  }, [playerStatus, activeChannel]);

  // Purge blocked channels from cache on mount
  useEffect(() => {
    if (blockedChannels.size > 0 && Object.keys(sourceCache).length > 0) {
      const blocked = blockedChannels;
      const newCache = { ...sourceCache };
      let didPurge = false;
      Object.keys(newCache).forEach(srcId => {
        const before = newCache[srcId].length;
        newCache[srcId] = newCache[srcId].filter((ch: any) => !blocked.has(ch.id));
        if (newCache[srcId].length !== before) didPurge = true;
      });
      if (didPurge) {
        setSourceCache(newCache);
        setBlockedChannels(new Set());
        if (activeChannel && blocked.has(activeChannel.id)) {
          setActiveChannel(null);
        }
      }
    }
  }, []);

  const fetchWithFallback = async (url: string) => {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.text();
    } catch (err) {
      console.warn(`Direct fetch failed for ${url}, trying proxy...`);
    }
    try {
      const proxyUrl = `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`;
      const proxyRes = await fetch(proxyUrl);
      if (proxyRes.ok) return await proxyRes.text();
    } catch (proxyErr) { }
    throw new Error(`Failed to load data from ${url}`);
  };

  const syncPlaylistsRef = useRef(false);
  useEffect(() => {
    const syncPlaylists = async () => {
      if (syncPlaylistsRef.current) return;
      syncPlaylistsRef.current = true;

      const activeSources = sources.filter(s => s.active);
      const toFetch = activeSources.filter(s => !sourceCache[s.id] && !failedSources.has(s.id));
      if (toFetch.length === 0) { syncPlaylistsRef.current = false; return; }

      setLoadingState(true);
      const newCacheData = {};
      const newFailed = new Set(failedSources);
      const newErrors = { ...sourceErrors };

      await Promise.all(toFetch.map(async (source) => {
        try {
          const text = await fetchWithFallback(source.url);
          const lines = text.split(/\r?\n/);
          const parsedChannels = [];
          let currentChan = null;

          for (let i = 0; i < lines.length; i++) {
            const line = lines[i].trim();
            if (line.startsWith('#EXTINF:')) {
              const name = line.split(',').pop().trim() || 'Unknown';

              const countryMatch = line.match(/tvg-country="([^"]*)"/i);
              const categoryMatch = line.match(/group-title="([^"]*)"/i);
              const logoMatch = line.match(/tvg-logo="([^"]*)"/i);
              const languageMatch = line.match(/tvg-language="([^"]*)"/i);
              const tvgIdMatch = line.match(/tvg-id="([^"]*)"/i);
              const tvgNameMatch = line.match(/tvg-name="([^"]*)"/i);

              let rawCode = countryMatch ? countryMatch[1].split(/[,;]/)[0].trim().toUpperCase() : '';
              if (!rawCode && categoryMatch) {
                const groupTitle = categoryMatch[1].trim().toUpperCase();
                if (groupTitle.length === 2 && /^[A-Z]{2}$/.test(groupTitle)) {
                  rawCode = groupTitle;
                }
              }

              const category = categoryMatch ? categoryMatch[1].trim() : '';
              const language = languageMatch ? languageMatch[1].trim() : '';
              const logo = logoMatch ? logoMatch[1].trim() : null;

              currentChan = {
                id: `${source.id}-${i}`,
                sourceId: source.id,
                name,
                rawCode,
                category,
                language,
                logo,
                tvgId: tvgIdMatch ? tvgIdMatch[1].trim() : null,
                tvgName: tvgNameMatch ? tvgNameMatch[1].trim() : null,
              };
            } else if (line && !line.startsWith('#')) {
              if (currentChan) {
                currentChan.url = line.trim();
                parsedChannels.push(currentChan);
                currentChan = null;
              }
            }
          }
          if (parsedChannels.length > 0) {
            newCacheData[source.id] = parsedChannels;
            delete newErrors[source.id];
          } else {
            newFailed.add(source.id);
            newErrors[source.id] = 'M3U parsed but no channels found';
          }
        } catch (e: any) {
          console.error(`Error processing source ${source.label}:`, e);
          newFailed.add(source.id);
          newErrors[source.id] = e?.message || e?.toString() || 'Unknown fetch error';
        }
      }));

      if (Object.keys(newCacheData).length > 0) {
        setSourceCache(prev => ({ ...prev, ...newCacheData }));
      }
      setFailedSources(newFailed);
      setSourceErrors(newErrors);
      setLoadingState(false);
      syncPlaylistsRef.current = false;
    };

    syncPlaylists();
  }, [sources, failedSources]);

  const allChannels = useMemo(() => {
    return sources
      .filter(s => s.active && Array.isArray(sourceCache[s.id]) && sourceCache[s.id].length > 0 && !failedSources.has(s.id))
      .flatMap(s => sourceCache[s.id].map(c => {
         const fallbackMap: any = { 'UK': 'GB', 'USA': 'US', 'GLOBAL': 'INT' };
         // Dynamic mapping with fetched map
         const finalCode = fallbackMap[c.rawCode] || countryMap[c.rawCode] || c.rawCode;
         return { ...c, countryCode: finalCode };
      }));
  }, [sources, sourceCache, countryMap, failedSources]);

  // Stream validation: auto-detect sources with no working streams
  useEffect(() => {
    if (initialValidationDone.current) return;
    if (allChannels.length === 0) return;

    const unvalidated = sources.filter(
      (s: any) => s.active && sourceCache[s.id]?.length > 0 && sourceHealth[s.id] === undefined
    );
    if (unvalidated.length === 0) {
      initialValidationDone.current = true;
      return;
    }

    initialValidationDone.current = true;
    setIsValidating(true);

    const validate = async () => {
      const newHealth = { ...sourceHealth };
      let changed = false;

      for (const src of unvalidated) {
        const channels = sourceCache[src.id];
        const sample = channels.slice(0, Math.min(10, channels.length));
        let found = false;

        for (const ch of sample) {
          try {
            const ctrl = new AbortController();
            const tm = setTimeout(() => ctrl.abort(), 8000);
            await fetch(ch.url, { method: 'HEAD', mode: 'no-cors', signal: ctrl.signal });
            clearTimeout(tm);
            newHealth[src.id] = true;
            found = true;
            console.log(`[StreamOS] Source valid: ${src.label} (${ch.name} responded)`);
            break;
          } catch {
            continue;
          }
        }

        if (!found) {
          newHealth[src.id] = false;
          changed = true;
          console.log(`[StreamOS] Source dead: ${src.label} - no working streams found`);
        }
      }

      if (changed) {
        setSourceHealth(newHealth);
        setSources((prev: any[]) =>
          prev.map((s: any) =>
            s.active && newHealth[s.id] === false ? { ...s, active: false } : s
          )
        );
      }
      setIsValidating(false);
    };

    validate();
  }, [allChannels.length, sources, sourceCache, sourceHealth]);

  // Migrate pins by name when channel IDs change (playlist updates)
  useEffect(() => {
    if (allChannels.length === 0 || Object.keys(channelProfiles).length === 0) return;
    let changed = false;
    const updated = { ...channelProfiles };
    for (const savedId of Object.keys(updated)) {
      const stillExists = allChannels.some((c: any) => c.id === savedId);
      if (stillExists) continue;
      const entry = updated[savedId];
      if (entry.name) {
        const nameMatch = allChannels.find((c: any) => c.name === entry.name);
        if (nameMatch && !updated[nameMatch.id]) {
          updated[nameMatch.id] = entry;
          delete updated[savedId];
          changed = true;
          console.log(`[StreamOS] Migrated pin by name: "${entry.name}" (${savedId} -> ${nameMatch.id})`);
        }
      }
    }
    if (changed) setChannelProfiles(updated);
  }, [allChannels, channelProfiles]);

  const meta = useMemo(() => {
    const uniqueCountryCodes = new Set();
    const uniqueCategories = new Set();
    const uniqueLanguages = new Set();
    const uniqueSources = new Set();

    allChannels.forEach((c: any) => {
      if (c.countryCode) uniqueCountryCodes.add(c.countryCode);
      if (c.category) uniqueCategories.add(c.category);
      if (c.language) uniqueLanguages.add(c.language);
      if (c.sourceId) uniqueSources.add(c.sourceId);
    });

    const baseCountries = new Set(uniqueCountryCodes);
    worldCountriesList.forEach(wc => baseCountries.add(wc.code));

    const processedCountries = Array.from(baseCountries)
      .map((code: any) => {
        const details = getCountryDetails(code);
        return { 
          value: code, 
          searchLabel: `${details.name} ${code}`,
          label: (
            <div className="flex items-center gap-2">
              {details.flagCode ? <img src={`https://flagcdn.com/w20/${details.flagCode}.png`} alt={details.name} className="w-4 h-auto rounded-[1px]" /> : <span>{details.flag}</span>}
              <span className="truncate">{details.name}</span>
            </div>
          )
        };
      })
      .sort((a: any, b: any) => a.searchLabel.localeCompare(b.searchLabel));

    const processedCategories = Array.from(uniqueCategories)
      .filter(c => c)
      .map(c => ({ value: c, label: c as string }))
      .sort((a: any, b: any) => a.label.localeCompare(b.label));

    const processedLanguages = Array.from(uniqueLanguages)
      .filter(l => l)
      .map(l => ({ value: l, label: l as string }))
      .sort((a: any, b: any) => a.label.localeCompare(b.label));

    const processedSources = Array.from(uniqueSources)
      .map((s: any) => {
        const srcObj = sources.find((src: any) => src.id === s);
        return { value: s, label: srcObj ? srcObj.label : s as string };
      })
      .sort((a: any, b: any) => a.label.localeCompare(b.label));

    return { 
      countries: processedCountries, 
      categories: processedCategories,
      languages: processedLanguages,
      sources: processedSources
    };
  }, [allChannels, sources]);

  const filteredChannels = useMemo(() => {
    if (allChannels.length === 0) return [];
    return allChannels.filter((c: any) => {
      // Hide geo-blocked/unavailable streams
      if (hideGeoBlocked && blockedChannels.has(c.id)) return false;

      // Pinned Only filter
      if (filters.type === 'pinned' && !pinnedChannels.has(c.id)) return false;

      // Dynamic Match Filters
      if (filters.type === 'custom') {
        const srcObj = sources.find((s: any) => s.id === c.sourceId);
        if (!srcObj || !srcObj.custom) return false;
      }
      if (filters.type === 'category' && filters.value && c.category !== filters.value) return false;
      if (filters.type === 'country' && filters.value && c.countryCode !== filters.value) return false;
      if (filters.type === 'language' && filters.value && c.language !== filters.value) return false;
      if (filters.type === 'source' && filters.value && c.sourceId !== filters.value) return false;

      if (filters.search) {
        const term = filters.search.toLowerCase();
        const countryName = getCountryDetails(c.countryCode).name.toLowerCase();

        const matchName = c.name.toLowerCase().includes(term);
        const matchCat = c.category.toLowerCase().includes(term);
        const matchCountryCode = c.countryCode.toLowerCase().includes(term);
        const matchCountryName = countryName.includes(term);

        if (!matchName && !matchCat && !matchCountryCode && !matchCountryName) return false;
      }
      return true;
    });
  }, [allChannels, filters, hideGeoBlocked, blockedChannels, sources, pinnedChannels]);

  const displayedChannels = useMemo(() => {
    const sorted = [...filteredChannels].sort((a, b) => {
      const aPinned = pinnedChannels.has(a.id) ? 1 : 0;
      const bPinned = pinnedChannels.has(b.id) ? 1 : 0;
      if (aPinned !== bPinned) return bPinned - aPinned;
      const aWorking = workingChannels.has(a.id) ? 1 : 0;
      const bWorking = workingChannels.has(b.id) ? 1 : 0;
      return bWorking - aWorking;
    });
    const limit = filters.type === 'custom' ? Infinity : RENDER_LIMIT;
    return sorted.slice(0, limit);
  }, [filteredChannels, pinnedChannels, workingChannels]);

  const getEPGKey = (ch: any): string | null => {
    if (!ch) return null;
    const name = ch.tvgName || ch.name;
    return normalizeEPGName(name);
  };

  const currentProgram = useMemo(() => {
    if (!activeChannel || Object.keys(epgCache).length === 0) return null;
    const key = getEPGKey(activeChannel);
    if (!key || !epgCache[key]) return null;
    const now = Date.now();
    const programs = epgCache[key];
    for (let i = 0; i < programs.length; i++) {
      if (now >= programs[i].start && now < programs[i].stop) return { ...programs[i], index: i };
    }
    return null;
  }, [activeChannel, epgCache]);

  const nextProgram = useMemo(() => {
    if (!activeChannel || !currentProgram || Object.keys(epgCache).length === 0) return null;
    const key = getEPGKey(activeChannel);
    if (!key || !epgCache[key]) return null;
    const programs = epgCache[key];
    const nextIdx = currentProgram.index + 1;
    if (nextIdx < programs.length) return programs[nextIdx];
    return null;
  }, [activeChannel, currentProgram, epgCache]);

  const epgProgress = useMemo(() => {
    if (!currentProgram) return 0;
    const total = currentProgram.stop - currentProgram.start;
    const elapsed = Date.now() - currentProgram.start;
    return Math.min(100, Math.max(0, (elapsed / total) * 100));
  }, [currentProgram]);

  const formatProgTime = (ts: number): string => {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  };

  const channelListRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (channelListRef.current && displayedChannels.length > 0 && !loadingState) {
      gsap.fromTo(
        channelListRef.current.children,
        { opacity: 0, y: 10, scale: 0.98 },
        { opacity: 1, y: 0, scale: 1, duration: 0.3, stagger: 0.02, ease: "power2.out", overwrite: true }
      );
    }
  }, [displayedChannels, loadingState]);

  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!isDragging.current) return;
      let newWidth = e.clientX;
      if (newWidth < 320) newWidth = 320;
      if (newWidth > window.innerWidth * 0.8) newWidth = window.innerWidth * 0.8;
      setSidebarWidth(newWidth);
    };
    const handleMouseUp = () => {
      isDragging.current = false;
      document.body.style.cursor = 'default';
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  useEffect(() => {
    const resetIdle = () => {
      if (isDragging.current || showSettings || controlsExpanded) return;
      setIsIdle(false);
      clearTimeout(idleTimer.current);
      if (activeChannel && playerStatus === 'PLAYING') {
        idleTimer.current = setTimeout(() => setIsIdle(true), 5000);
      }
    };

    window.addEventListener('mousemove', resetIdle);
    window.addEventListener('keydown', resetIdle);
    window.addEventListener('click', resetIdle);

    resetIdle();
    return () => {
      window.removeEventListener('mousemove', resetIdle);
      window.removeEventListener('keydown', resetIdle);
      window.removeEventListener('click', resetIdle);
      clearTimeout(idleTimer.current);
    };
  }, [activeChannel, playerStatus, showSettings, controlsExpanded]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (showSettings) return;
      const tag = document.activeElement.tagName;
      if (tag === 'INPUT' || tag === 'SELECT') return;

      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
        e.preventDefault();
        setIsIdle(false);
        setFocusedIndex(prev => {
          const next = Math.min(prev + 1, displayedChannels.length - 1);
          document.getElementById(`channel-${next}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          return next;
        });
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
        e.preventDefault();
        setIsIdle(false);
        setFocusedIndex(prev => {
          const next = Math.max(prev - 1, 0);
          document.getElementById(`channel-${next}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          return next;
        });
      } else if (e.key === 'Enter' && focusedIndex >= 0) {
        e.preventDefault();
        setActiveChannel(displayedChannels[focusedIndex]);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [displayedChannels, focusedIndex, showSettings]);

  // Auto-fullscreen in Electron TV mode
  useEffect(() => {
    if ((window as any).electronAPI?.isElectron) {
      const elem = document.documentElement;
      if (elem.requestFullscreen) {
        elem.requestFullscreen().catch(() => {});
      }
    }
  }, []);

  const togglePlay = () => {
    vibrate(25);
    if (videoRef.current) {
      if (videoRef.current.paused) videoRef.current.play();
      else videoRef.current.pause();
    }
  };

  const toggleMute = () => {
    vibrate(15);
    if (videoRef.current) {
      videoRef.current.muted = !isMuted;
      setIsMuted(!isMuted);
    }
  };

  const handleVolumeChange = (e) => {
    const val = parseFloat(e.target.value);
    setVolume(val);
    if (videoRef.current) {
      videoRef.current.volume = val;
      if (val > 0 && isMuted) {
        videoRef.current.muted = false;
        setIsMuted(false);
      }
    }
  };

  const handleVideoTouchStart = (e: any) => {
    if (isScreenLocked) return;
    const touch = e.touches[0];
    const now = Date.now();
    const isRightHalf = touch.clientX > window.innerWidth / 2;
    
    // Double Tap to Seek
    if (now - lastTapRef.current.time < 300 && Math.abs(touch.clientX - lastTapRef.current.x) < 40) {
      if (videoRef.current) {
        vibrate(40); // Harder vibration on double tap
        videoRef.current.currentTime += isRightHalf ? 10 : -10;
        setScreenshotMsg(isRightHalf ? '⏭️ +10s' : '⏮️ -10s');
        setTimeout(() => setScreenshotMsg(''), 1000);
      }
    }
    lastTapRef.current = { time: now, x: touch.clientX };

    // Volume Swipe Init
    if (isRightHalf) {
      touchStartRef.current = { y: touch.clientY, startVol: volume };
    }
  };

  const handleVideoTouchMove = (e: any) => {
    if (isScreenLocked || !touchStartRef.current || !isMobile) return;
    const touch = e.touches[0];
    
    const deltaY = touchStartRef.current.y - touch.clientY;
    // 300px swipe = 100% volume change
    let newVol = touchStartRef.current.startVol + (deltaY / 300);
    newVol = Math.max(0, Math.min(1, newVol));
    
    setVolume(newVol);
    if (videoRef.current) {
      videoRef.current.volume = newVol;
      if (newVol > 0 && isMuted) {
         videoRef.current.muted = false;
         setIsMuted(false);
      }
    }
    setScreenshotMsg(`Volume: ${Math.round(newVol * 100)}%`);
  };

  const handleVideoTouchEnd = () => {
    if (touchStartRef.current) {
      touchStartRef.current = null;
      setTimeout(() => setScreenshotMsg(''), 1000);
    }
  };

  const handleScreenshot = () => {
    const video = videoRef.current;
    if (!video || playerStatus !== 'PLAYING') {
      setScreenshotMsg('No active stream playing.');
      return;
    }
    try {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = `StreamOS_Capture_${Date.now()}.png`;
      a.click();
      setScreenshotMsg('Screenshot saved successfully!');
    } catch (err) {
      console.error(err);
      setScreenshotMsg('CORS Error: Stream provider blocks canvas capture.');
    }
    setTimeout(() => setScreenshotMsg(''), 4000);
  };

  const handleDownload = async () => {
    if (!activeChannel) {
      setScreenshotMsg('No active stream to download.');
      setTimeout(() => setScreenshotMsg(''), 3000);
      return;
    }
    const streamUrl = activeChannel.url;
    const safeName = (activeChannel.name || 'stream').replace(/[^a-zA-Z0-9]/g, '_');
    const isElectron = !!(window as any).electronAPI?.isElectron;

    if (isElectron) {
      const filePath = await (window as any).electronAPI.getFilePath(`${safeName}.m3u8`);
      if (!filePath) return;
      const result = await (window as any).electronAPI.downloadStream({ url: streamUrl, filename: `${safeName}.m3u8` });
      setScreenshotMsg(result.success ? `Downloaded to ${result.path}` : `Download failed: ${result.reason}`);
    } else {
      const a = document.createElement('a');
      a.href = streamUrl;
      a.download = `${safeName}.m3u8`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setScreenshotMsg('Stream URL saved as .m3u8');
    }
    setTimeout(() => setScreenshotMsg(''), 4000);
  };

  const togglePiP = async () => {
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (videoRef.current && (videoRef.current as any).requestPictureInPicture) {
        await (videoRef.current as any).requestPictureInPicture();
      }
    } catch(err) {
      console.error(err);
      setScreenshotMsg('PiP not supported or blocked.');
      setTimeout(() => setScreenshotMsg(''), 4000);
    }
  };

  const requestCast = () => {
    if (!videoRef.current) return;
    if ((videoRef.current as any).webkitShowPlaybackTargetPicker) {
      (videoRef.current as any).webkitShowPlaybackTargetPicker();
    } else {
       setScreenshotMsg('Native Cast requires Safari / Chrome extension.');
       setTimeout(() => setScreenshotMsg(''), 4000);
    }
  };

  const toggleFullscreen = () => {
    vibrate(20);
    const elem = videoRef.current;
    if (!elem) return;
    
    if (!document.fullscreenElement) {
      if (elem.requestFullscreen) {
        elem.requestFullscreen().catch(() => {});
      } else if ((elem as any).webkitRequestFullscreen) { /* Safari */
        (elem as any).webkitRequestFullscreen();
      } else if ((elem as any).msRequestFullscreen) { /* IE11 */
        (elem as any).msRequestFullscreen();
      }
      
      // Attempt to force landscape orientation if supported
      try {
        if (screen.orientation && (screen.orientation as any).lock) {
          (screen.orientation as any).lock('landscape').catch(() => {});
        }
      } catch (e) {}
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      } else if ((document as any).webkitExitFullscreen) { /* Safari */
        (document as any).webkitExitFullscreen();
      } else if ((document as any).msExitFullscreen) { /* IE11 */
        (document as any).msExitFullscreen();
      }

      // Unlock orientation
      try {
        if (screen.orientation && screen.orientation.unlock) {
          screen.orientation.unlock();
        }
      } catch (e) {}
    }
  };

  const pingHealth = async (e: any, channel: any) => {
    e.stopPropagation();
    if (healthCache[channel.id] === 'checking') return;
    
    setHealthCache((prev: any) => ({...prev, [channel.id]: 'checking'}));
    try {
      await fetch(channel.url, { method: 'HEAD', mode: 'no-cors' });
      setHealthCache((prev: any) => ({...prev, [channel.id]: 'online'}));
      setWorkingChannels(prev => {
        if (prev.has(channel.id)) return prev;
        const next = new Set(prev);
        next.add(channel.id);
        return next;
      });
    } catch (err) {
      setHealthCache((prev: any) => ({...prev, [channel.id]: 'offline'}));
    }
  };

  const toggleSource = (id) => {
    setSources(sources.map(s => s.id === id ? { ...s, active: !s.active } : s));
    // Clear health and allow re-validation when re-activating a dead source
    const src = sources.find(s => s.id === id);
    if (src && !src.active && sourceHealth[id] === false) {
      setSourceHealth(prev => { const n = { ...prev }; delete n[id]; return n; });
      initialValidationDone.current = false;
    }
  };

  const [retryingSources, setRetryingSources] = useState<Set<string>>(() => new Set());

  const retrySource = async (src: any) => {
    setRetryingSources(prev => { const next = new Set(prev); next.add(src.id); return next; });
    setFailedSources(prev => { const next = new Set(prev); next.delete(src.id); return next; });
    setSourceErrors(prev => { const next = { ...prev }; delete next[src.id]; return next; });
    try {
      const text = await fetchWithFallback(src.url);
      const lines = text.split(/\r?\n/);
      const parsedChannels = [];
      let currentChan = null;
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (line.startsWith('#EXTINF:')) {
          const name = line.split(',').pop().trim() || 'Unknown';
          const countryMatch = line.match(/tvg-country="([^"]*)"/i);
          const categoryMatch = line.match(/group-title="([^"]*)"/i);
          const logoMatch = line.match(/tvg-logo="([^"]*)"/i);
          const languageMatch = line.match(/tvg-language="([^"]*)"/i);
          const tvgIdMatch = line.match(/tvg-id="([^"]*)"/i);
          const tvgNameMatch = line.match(/tvg-name="([^"]*)"/i);
          let rawCode = countryMatch ? countryMatch[1].split(/[,;]/)[0].trim().toUpperCase() : '';
          if (!rawCode && categoryMatch) {
            const groupTitle = categoryMatch[1].trim().toUpperCase();
            if (groupTitle.length === 2 && /^[A-Z]{2}$/.test(groupTitle)) rawCode = groupTitle;
          }
          currentChan = {
            id: `${src.id}-${i}`, sourceId: src.id, name,
            rawCode, category: categoryMatch ? categoryMatch[1].trim() : '',
            language: languageMatch ? languageMatch[1].trim() : '',
            logo: logoMatch ? logoMatch[1].trim() : null,
            tvgId: tvgIdMatch ? tvgIdMatch[1].trim() : null,
            tvgName: tvgNameMatch ? tvgNameMatch[1].trim() : null,
          };
        } else if (line && !line.startsWith('#')) {
          if (currentChan) { currentChan.url = line.trim(); parsedChannels.push(currentChan); currentChan = null; }
        }
      }
      if (parsedChannels.length > 0) {
        setSourceCache(prev => ({ ...prev, [src.id]: parsedChannels }));
      } else {
        setFailedSources(prev => { const next = new Set(prev); next.add(src.id); return next; });
        setSourceErrors(prev => ({ ...prev, [src.id]: 'M3U parsed but no channels found' }));
      }
    } catch (e: any) {
      console.error(`Error retrying source ${src.label}:`, e);
      setFailedSources(prev => { const next = new Set(prev); next.add(src.id); return next; });
      setSourceErrors(prev => ({ ...prev, [src.id]: e?.message || e?.toString() || 'Unknown fetch error' }));
    }
    setRetryingSources(prev => { const next = new Set(prev); next.delete(src.id); return next; });
  };

  const deleteSource = (id) => {
    setSources(sources.filter(s => s.id !== id));
    setSourceCache(prev => {
      const nc = { ...prev };
      delete nc[id];
      return nc;
    });
  };

  const addManualSource = (e) => {
    e.preventDefault();
    if (!newSourceUrl || !newSourceLabel) return;
    const newSrc = {
      id: `custom_${Date.now()}`,
      label: newSourceLabel,
      url: newSourceUrl,
      active: true,
      custom: true
    };
    setSources([...sources, newSrc]);
    setNewSourceLabel('');
    setNewSourceUrl('');
  };

  const activeSourceCount = sources.filter((s: any) => s.active).length;

  const typeOptions = [
    { value: 'all', label: 'All Channels' },
    { value: 'pinned', label: 'Pinned Only' },
    { value: 'custom', label: 'Custom Sources' },
    { value: 'category', label: 'By Category' },
    { value: 'language', label: 'By Language' },
    { value: 'country', label: 'By Country' },
    { value: 'source', label: 'By Source' }
  ];

  const getOptionsForType = () => {
    switch(filters.type) {
      case 'category': return meta.categories;
      case 'language': return meta.languages;
      case 'country': return meta.countries;
      case 'source': return meta.sources;
      case 'custom': return [{ value: 'true', label: 'Custom Sources Only' }];
      case 'pinned': return [{ value: 'true', label: 'Show All Pinned' }];
      default: return [];
    }
  };

  const getIconForType = (typeVal: string) => {
     switch(typeVal) {
       case 'category': return <Icons.Folder />;
       case 'language': return <Icons.Type />;
       case 'country': return <Icons.Globe />;
       case 'source': return <Icons.Radio />;
       case 'custom': return <Icons.Database />;
       case 'pinned': return <Icons.Pin />;
       default: return <Icons.Database />;
     }
  };

  return (
    <div className={`w-screen h-screen relative bg-black flex ${isIdle && !isScreenLocked ? 'ui-idle' : ''}`}>

      {/* Mobile Screen Lock Overlay */}
      {isScreenLocked && isMobile && (
        <div className="absolute inset-0 z-[100] flex items-end justify-center pb-12">
           <button 
             onClick={() => { vibrate(30); setIsScreenLocked(false); }}
             className="w-16 h-16 rounded-full bg-white/10 backdrop-blur-xl border border-white/20 text-white flex items-center justify-center shadow-[0_0_30px_rgba(0,0,0,0.8)] animate-pulse active:bg-white/30 transition-all"
           >
             <Icons.Lock />
           </button>
        </div>
      )}

      {/* 1. BACKGROUND VIDEO LAYER */}
      <div 
        className={`absolute inset-0 overflow-hidden flex items-center justify-center p-0 md:p-8 ${isScreenLocked ? 'pointer-events-none' : ''}`}
        onTouchStart={handleVideoTouchStart}
        onTouchMove={handleVideoTouchMove}
        onTouchEnd={handleVideoTouchEnd}
      >
        <div className={`relative w-full h-full ${isMobile ? '' : 'rounded-md overflow-hidden shadow-[0_0_50px_rgba(0,0,0,0.8)]'}`}>
          <AmbilightEngine videoRef={videoRef} active={!isMobile && playerStatus === 'PLAYING'} />
          <VideoPlayer
            channel={activeChannel}
            onStatus={setPlayerStatus}
            setAvailableQualities={setAvailableQualities}
            currentQuality={selectedQuality}
            videoRef={videoRef}
            setIsPlaying={setIsPlaying}
            dataSaver={dataSaver}
            videoFit={videoFit}
          />
        </div>
      </div>

      <div className={`absolute inset-0 bg-gradient-to-r from-black/90 via-black/30 to-transparent pointer-events-none z-0 transition-opacity duration-300 ${sidebarCollapsed ? 'opacity-0' : 'opacity-100'}`}></div>

      {/* Main Status OSD */}
      {!activeChannel ? (
        <div className="absolute inset-0 flex items-center justify-center z-0 pointer-events-none prevent-select flex-col gap-4">
          <div className="flex items-center">
            <Icons.TV />
            <span className="ml-4 text-3xl font-light tracking-wide opacity-50">Select a stream</span>
          </div>
          {isTvMode && (
            <div className="flex items-center gap-3 text-sm text-white/30 tracking-wider">
              <span className="flex items-center gap-1"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6"></polyline></svg> Navigate</span>
              <span className="w-1 h-1 rounded-full bg-white/20"></span>
              <span className="flex items-center gap-1"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="9 18 15 12 9 6"></polyline></svg> Select</span>
              <span className="w-1 h-1 rounded-full bg-white/20"></span>
              <span className="flex items-center gap-1">Enter Watch</span>
            </div>
          )}
        </div>
      ) : (
        <div className={`absolute z-10 flex flex-col items-end pointer-events-none drop-shadow-lg ui-layer ${isMobile ? 'top-6 right-6' : 'top-8 right-8'}`}>
          <div className="text-3xl font-medium shadow-black drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">{activeChannel.name}</div>
          <div className="text-sm uppercase tracking-widest flex items-center gap-2 mt-2 drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)] text-white/90">
            {activeChannel.countryCode && worldCountriesList.find(c => c.code === activeChannel.countryCode)?.tz && (
               <span className="mr-2 px-2.5 py-1 bg-black/60 backdrop-blur-md rounded-full text-xs border border-white/10 shadow-lg flex items-center" title={`${activeChannel.name}'s Local Time`}>
                 <Icons.Globe />
                 <span className="ml-1.5 font-medium tracking-wider">
                   {calculateLocalTime(worldCountriesList.find(c => c.code === activeChannel.countryCode)?.tz)} (CH)
                 </span>
               </span>
            )}
            {(playerStatus === 'PLAYING' || playerStatus === 'PAUSED') && <span className="w-2.5 h-2.5 rounded-full bg-green-400 animate-pulse shadow-[0_0_10px_rgba(74,222,128,1)]" title="Stream is Live"></span>}
            {bufferPercent > 0 && (playerStatus === 'PLAYING' || playerStatus === 'BUFFERING') && (
              <span className={`text-xs font-mono font-bold tracking-tight tabular-nums ${playerStatus === 'BUFFERING' ? 'text-yellow-400' : 'text-green-400'}`}>
                {isLiveStream ? `${bufferPercent}s` : `${bufferPercent}%`}
              </span>
            )}
            <span className={`font-bold tracking-widest ${playerStatus === 'STREAM UNAVAILABLE' ? 'text-red-400 drop-shadow-[0_0_8px_rgba(248,113,113,0.8)]' : 'text-white'}`}>{playerStatus === 'PAUSED - CLICK TO PLAY' ? 'PAUSED' : playerStatus}</span>
          </div>
        </div>
      )}

      {/* Floating Minimal Controls (Bottom Right) */}
      {activeChannel && (
        <div
          className={`absolute bottom-8 right-8 z-40 flex flex-row-reverse items-center gap-3 transition-all duration-700 ${isIdle && !controlsExpanded ? 'opacity-0 translate-y-8 pointer-events-none' : 'opacity-100 translate-y-0'}`}
          onMouseEnter={() => { clearTimeout(idleTimer.current); setIsIdle(false); }}
          onMouseLeave={() => {
            if (playerStatus === 'PLAYING' && !controlsExpanded) {
              idleTimer.current = setTimeout(() => setIsIdle(true), 5000);
            }
          }}
        >
          <button
            onClick={() => setControlsExpanded(!controlsExpanded)}
            className={`w-12 h-12 rounded-full backdrop-blur-xl border flex items-center justify-center text-white shadow-2xl transition-all duration-300 hover:scale-105 active:scale-95 ${controlsExpanded ? 'bg-white/20 border-white/30 rotate-90' : 'bg-black/50 border-white/10 rotate-0'}`}
            title="Video Controls"
          >
            <Icons.MenuDots />
          </button>

          <div className={`flex items-center bg-black/60 backdrop-blur-2xl border border-white/10 py-3 rounded-full shadow-2xl transition-all duration-500 overflow-hidden ${controlsExpanded ? 'opacity-100 translate-x-0 px-6 gap-5 max-w-[500px]' : 'opacity-0 translate-x-12 px-0 gap-0 max-w-0 border-transparent pointer-events-none'}`}>
            {isMobile && (
               <button onClick={() => { vibrate(20); setIsScreenLocked(true); setControlsExpanded(false); }} className="text-white hover:text-red-400 transition transform hover:scale-110" title="Lock Screen">
                 <Icons.Unlock />
               </button>
            )}
            
            <button onClick={togglePlay} className="text-white hover:text-green-400 transition transform hover:scale-110">
              {isPlaying ? <Icons.Pause /> : <Icons.Play />}
            </button>

            <div className={`w-px h-5 bg-white/20 ${isMobile ? 'hidden' : 'block'}`}></div>

            <div className={`flex items-center gap-3 group ${isMobile ? 'hidden' : 'flex'}`}>
              <button onClick={toggleMute} className="text-white hover:text-blue-400 transition transform hover:scale-110">
                {isMuted || volume === 0 ? <Icons.Mute /> : <Icons.Volume />}
              </button>
              <input
                type="range"
                min="0" max="1" step="0.05"
                value={isMuted ? 0 : volume}
                onChange={handleVolumeChange}
                className="vol-slider w-24 opacity-60 hover:opacity-100 transition-opacity"
              />
            </div>

            <div className={`w-px h-6 bg-white/20 mx-2 ${isMobile ? 'hidden' : 'block'}`}></div>

            <button onClick={togglePiP} className="text-white hover:text-yellow-400 transition transform hover:scale-110 active:scale-90" title="Picture-in-Picture">
              <Icons.PiP />
            </button>
            {isMobile ? (
              <button onClick={toggleFullscreen} className="text-white hover:text-cyan-400 transition transform hover:scale-110 active:scale-90" title="Fullscreen / Landscape Mode">
                <Icons.Fullscreen />
              </button>
            ) : (
              <button onClick={requestCast} className="text-white hover:text-cyan-400 transition transform hover:scale-110 active:scale-90" title="AirPlay / Cast">
                <Icons.Cast />
              </button>
            )}

            <button onClick={handleScreenshot} className="text-white hover:text-purple-400 transition transform hover:scale-110 active:scale-90" title="Take Screenshot">
              <Icons.Camera />
            </button>
            <button onClick={handleDownload} className="text-white hover:text-green-400 transition transform hover:scale-110 active:scale-90" title="Download Stream URL">
              <Icons.Download />
            </button>
          </div>
        </div>
      )}

      {/* EPG Bar - Current & Next Program */}
      {activeChannel && currentProgram && (
        <div className={`absolute bottom-0 left-0 right-0 z-20 ui-layer transition-all duration-700 ${isIdle ? 'opacity-0 translate-y-4 pointer-events-none' : 'opacity-100 translate-y-0'}`}>
          <div className="epg-bar px-6 py-3">
            <div className="max-w-3xl">
              <div className="flex items-center gap-2 text-xs text-gray-400 uppercase tracking-widest mb-1.5">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="4" width="20" height="16" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>
                Now Playing
              </div>
              <div className="flex items-end justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="text-base font-medium text-white truncate">{currentProgram.title}</div>
                  <div className="text-[11px] text-gray-400 mt-0.5">
                    {formatProgTime(currentProgram.start)} – {formatProgTime(currentProgram.stop)}
                    {currentProgram.desc && <span className="ml-3 text-gray-500 truncate inline-block max-w-[400px] align-bottom">{currentProgram.desc}</span>}
                  </div>
                  <div className="epg-progress-track mt-2 max-w-[400px]">
                    <div className="epg-progress-fill" style={{ width: `${epgProgress}%` }}></div>
                  </div>
                </div>
                {nextProgram && (
                  <div className="text-right shrink-0 hidden sm:block">
                    <div className="text-[10px] text-gray-500 uppercase tracking-widest mb-1">Next</div>
                    <div className="text-sm text-gray-300 truncate max-w-[250px]">{nextProgram.title}</div>
                    <div className="text-[10px] text-gray-500 mt-0.5">{formatProgTime(nextProgram.start)}</div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Window Control Buttons (Electron) */}
      {(window as any).electronAPI?.isElectron && (
        <div className="absolute top-0 right-0 z-[60] flex gap-1 p-2">
          <button
            onClick={() => (window as any).electronAPI.minimizeWindow()}
            className="w-10 h-10 flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 rounded-lg transition"
            title="Minimize"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="5" y1="12" x2="19" y2="12"></line></svg>
          </button>
          <button
            onClick={() => (window as any).electronAPI.closeWindow()}
            className="w-10 h-10 flex items-center justify-center text-white/60 hover:text-red-400 hover:bg-red-500/20 rounded-lg transition"
            title="Close"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>
      )}

      {/* Sidebar Open Button (Mobile floating toggle & Desktop) */}
      {sidebarCollapsed && (
        <button 
          onClick={() => setSidebarCollapsed(false)}
          className={`absolute z-50 p-3 rounded-xl bg-black/60 backdrop-blur-xl border border-white/20 text-white hover:bg-white/20 transition-all shadow-2xl ui-layer top-6 ${isMobile ? 'left-4' : 'left-6'} active:scale-95`}
        >
          <Icons.Menu />
        </button>
      )}

      {/* Mobile Swipe-to-Close Overlay */}
      {isMobile && !sidebarCollapsed && (
        <div 
          className="absolute inset-0 z-30 bg-black/60 backdrop-blur-sm animate-in fade-in" 
          onClick={() => setSidebarCollapsed(true)}
        ></div>
      )}

      {/* 2. FOREGROUND UI LAYER (SIDEBAR) */}
      <div
        className={`glass-panel z-40 relative ui-layer shadow-[20px_0_40px_rgba(0,0,0,0.5)] transition-transform duration-300 ${sidebarCollapsed || isScreenLocked ? '-translate-x-full absolute' : 'translate-x-0 absolute md:relative'}`}
        style={!isMobile ? { width: `${sidebarWidth}px`, minWidth: '320px' } : { width: '100%' }}
      >
        {!isMobile && (
          <div
            className={`resizer ${isDragging.current ? 'dragging' : ''}`}
            onMouseDown={() => {
              isDragging.current = true;
              document.body.style.cursor = 'col-resize';
            }}
          />
        )}

        {/* Condensed Header */}
        <div className="p-6 border-b border-[rgba(255,255,255,0.05)] shrink-0 flex justify-between items-center bg-black/30 md:bg-transparent">
          <div className="flex items-center gap-4">
            <button 
              className="p-2 -ml-2 rounded-xl bg-white/5 hover:bg-white/15 transition text-white border border-[rgba(255,255,255,0.1)] active:scale-95"
              onClick={() => setSidebarCollapsed(true)}
              title="Collapse Sidebar"
            >
              <Icons.Menu />
            </button>
            <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-black shadow-[0_0_15px_rgba(255,255,255,0.2)]">
              <Icons.TV />
            </div>
            <div className="flex flex-col">
              <h1 className="text-xl md:text-2xl font-bold tracking-wide leading-none">StreamOS</h1>
              <div className="text-[10px] text-[var(--text-muted)] flex items-center gap-1.5 mt-1 font-semibold tracking-widest uppercase">
                {activeSourceCount > 0 ? (
                  <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse shadow-[0_0_5px_#4ade80]"></span>
                ) : (
                  <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>
                )}
                {activeSourceCount} ACTIVE SOURCES
              </div>
            </div>
          </div>

          <button
            className="p-3 rounded-xl bg-white/5 hover:bg-white/15 transition text-white border border-[rgba(255,255,255,0.1)] active:scale-95"
            onClick={() => setShowSettings(true)}
            title="Settings & Sources"
          >
            <Icons.Settings />
          </button>
        </div>

        {/* Filters */}
        <div className="p-4 px-6 border-b border-[rgba(255,255,255,0.03)] space-y-3 shrink-0 bg-black/20 relative z-20">
          <div className="relative">
            <Icons.Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <input
              type="text"
              style={{ paddingLeft: '36px' }}
              placeholder="Search by name, category, or country..."
              className="input-minimal w-full pr-8 bg-white/5 border-transparent focus:bg-white/10"
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
            />
            {filters.search && (
              <button 
                onClick={() => setFilters({ ...filters, search: '' })}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-white"
                title="Clear Search"
              >
                <Icons.Close />
              </button>
            )}
          </div>

          <div className="flex flex-col gap-4">
             <div className="flex flex-col gap-1.5">
               <label className="text-[11px] text-[var(--text-muted)] font-medium uppercase tracking-wider pl-1">Playlist Type</label>
               <SearchableSelect 
                 icon={getIconForType(filters.type)}
                 placeholder="Select Type"
                 options={typeOptions}
                 value={filters.type}
                 onChange={(val: any) => setFilters({...filters, type: val || 'all', value: ''})}
               />
             </div>
             
              <div className={`flex flex-col gap-1.5 transition-opacity duration-300 ${filters.type === 'all' || filters.type === 'custom' || filters.type === 'pinned' ? 'opacity-30 pointer-events-none' : 'opacity-100'}`}>
                <label className="text-[11px] text-[var(--text-muted)] font-medium uppercase tracking-wider pl-1">Filter</label>
                <SearchableSelect 
                  icon={<Icons.Filter />}
                  placeholder={filters.type === 'all' || filters.type === 'custom' || filters.type === 'pinned' ? "All" : "Select Filter..."}
                  options={filters.type === 'all' || filters.type === 'custom' ? [{value: '', label: 'All'}] : getOptionsForType()}
                  value={filters.value}
                 onChange={(val: any) => setFilters({...filters, value: val})}
               />
             </div>
          </div>

          <div className="text-[11px] text-[var(--text-muted)] pt-1 flex justify-between items-center uppercase tracking-wider font-semibold">
            <span>{filteredChannels.length} Streams Indexed{pinnedChannels.size > 0 ? ` \u00B7 ${pinnedChannels.size} Pinned` : ''}</span>
            <div className="flex items-center gap-3">
              {blockedChannels.size > 0 && (
                <button
                  onClick={() => setHideGeoBlocked(!hideGeoBlocked)}
                  className={`flex items-center gap-1.5 text-[10px] transition ${hideGeoBlocked ? 'text-red-400' : 'text-gray-500 hover:text-white'}`}
                  title={hideGeoBlocked ? `${blockedChannels.size} blocked streams hidden - click to reveal` : 'Click to hide blocked streams'}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${hideGeoBlocked ? 'bg-red-400 animate-pulse' : 'bg-gray-500'}`}></span>
                  {blockedChannels.size} Blocked
                </button>
              )}
              {isValidating && <span className="text-[10px] text-yellow-400 animate-pulse font-bold">Validating...</span>}
              {loadingState && <div className="loader-spinner w-3 h-3 border-2"></div>}
            </div>
          </div>
        </div>

        {/* Channel Grid/List */}
        <div className="flex-1 overflow-y-auto p-2 md:p-4 px-4 md:px-6 relative custom-scrollbar">
          {loadingState && allChannels.length === 0 ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-[var(--text-muted)] animate-in fade-in">
              <div className="loader-spinner mb-4 border-t-white"></div>
              <span className="tracking-widest uppercase text-[10px] font-bold">Synchronizing Database...</span>
            </div>
          ) : displayedChannels.length === 0 ? (
            <div className="text-center p-8 text-[var(--text-muted)] border border-dashed border-[rgba(255,255,255,0.1)] rounded-xl mt-4 bg-black/30">
              No streams match your criteria, or no sources enabled.
            </div>
          ) : (
            <div className="channel-grid" ref={channelListRef}>
              {displayedChannels.map((channel, idx) => {
                const countryDetails = getCountryDetails(channel.countryCode);
                const isFocused = focusedIndex === idx;

                return (
                  <button
                    key={channel.id}
                    id={`channel-${idx}`}
                    onMouseEnter={() => setFocusedIndex(idx)}
                    onClick={() => setActiveChannel(channel)}
                    className={`channel-card p-2.5 flex items-center gap-3 text-left w-full 
                      ${activeChannel?.id === channel.id ? 'active' : ''} 
                      ${isFocused ? 'focused' : ''}`}
                    title={channel.name}
                  >
                    {/* Smart HD Logo / Initial Fallback */}
                    <div className="w-10 h-10 rounded bg-black/60 border border-[rgba(255,255,255,0.05)] flex items-center justify-center overflow-hidden shrink-0">
                      {channel.logo ? (
                        <img src={channel.logo} alt="" className="w-full h-full object-contain p-1" onError={(e) => {
                          (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(channel.name.trim())}&background=random&color=fff&size=64&bold=true`;
                        }} />
                      ) : (
                        <img src={`https://ui-avatars.com/api/?name=${encodeURIComponent(channel.name.trim())}&background=random&color=fff&size=64&bold=true`} alt="" className="w-full h-full object-cover" />
                      )}
                    </div>

                    {/* Compact Info */}
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-[13px] truncate leading-tight mb-1 text-white/90 flex justify-between items-center pr-2 gap-1">
                        <span className="truncate flex items-center gap-1.5 min-w-0">
                          {activeChannel?.id === channel.id && playerStatus === 'PLAYING' && (
                            <span className="flex items-end gap-[2px] h-3 w-3 shrink-0">
                              <span className="w-[2px] bg-green-400 animate-[bounce_0.8s_infinite] h-full"></span>
                              <span className="w-[2px] bg-green-400 animate-[bounce_1.2s_infinite] h-2/3"></span>
                              <span className="w-[2px] bg-green-400 animate-[bounce_1s_infinite] h-4/5"></span>
                            </span>
                          )}
                          {workingChannels.has(channel.id) && !(activeChannel?.id === channel.id && playerStatus === 'PLAYING') && (
                            <span className="w-2 h-2 rounded-full bg-green-500 shrink-0 shadow-[0_0_6px_rgba(74,222,128,0.8)]" title="Verified working"></span>
                          )}
                          {pinnedChannels.has(channel.id) && (
                            <span className="text-yellow-500 shrink-0" title="Pinned"><Icons.Pin /></span>
                          )}
                          <span className="truncate">{channel.name}</span>
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          {!activeChannel && (
                            <button
                              onClick={(e) => { e.stopPropagation(); setActiveChannel(channel); }}
                              className="rounded flex items-center justify-center text-green-400 hover:text-green-300 transition animate-pulse"
                              title="Watch this channel"
                            >
                              <Icons.Play />
                            </button>
                          )}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                              setPinPopover(prev => prev?.id === channel.id ? null : { id: channel.id, name: channel.name, top: rect.bottom + 4, left: Math.max(4, rect.left - 80) });
                              setShowNewProfile(false);
                              setNewProfileInput('');
                            }}
                            className={`rounded flex items-center justify-center transition ${pinnedChannels.has(channel.id) ? 'text-yellow-500 hover:text-yellow-400' : 'text-white/10 hover:text-white/40'}`}
                            title={pinnedChannels.has(channel.id) ? 'Edit profiles' : 'Save to profile'}
                          >
                            <Icons.Pin />
                          </button>
                          <button 
                            onClick={(e) => pingHealth(e, channel)}
                            className={`rounded flex items-center justify-center transition
                              ${healthCache[channel.id] === 'online' ? 'text-green-400' : 
                                healthCache[channel.id] === 'offline' ? 'text-red-500' : 
                                healthCache[channel.id] === 'checking' ? 'text-yellow-400 animate-pulse' : 
                                'text-white/10 hover:text-white/40'}`}
                            title="Ping Stream Health"
                          >
                            <Icons.Check />
                          </button>
                        </div>
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)] flex items-center gap-1.5 truncate uppercase tracking-wide">
                        {countryDetails.flagCode ? (
                          <img src={`https://flagcdn.com/w20/${countryDetails.flagCode}.png`} alt={countryDetails.name} className="w-3.5 h-auto inline-block relative -top-[1px] opacity-80" />
                        ) : (
                          <span title={countryDetails.name} className="text-[12px]">{countryDetails.flag}</span>
                        )}
                        <span className="truncate max-w-[80px]">{countryDetails.name}</span>
                        {channel.category && (
                          <>
                            <span className="w-[3px] h-[3px] rounded-full bg-[rgba(255,255,255,0.3)] shrink-0"></span>
                            <span className="truncate">{channel.category}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          )}

          {filteredChannels.length > RENDER_LIMIT && (
            <div className="p-4 text-center text-xs text-[var(--text-muted)] border-t border-[rgba(255,255,255,0.05)] mt-4">
              + {filteredChannels.length - RENDER_LIMIT} more streams.<br />Refine your search or filters to see them.
            </div>
          )}
        </div>
      </div>

      {/* 3. SETTINGS MODAL */}
      {showSettings && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in duration-300">
          <div className="bg-[#101014]/90 backdrop-blur-xl border border-[rgba(255,255,255,0.1)] w-full max-w-2xl rounded-2xl shadow-[0_30px_60px_rgba(0,0,0,0.9)] flex flex-col overflow-hidden">
            
            <div className="p-6 border-b border-[rgba(255,255,255,0.05)] flex justify-between items-center bg-white/[0.02]">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-white/10 rounded-lg text-white"><Icons.Settings /></div>
                <div>
                  <h2 className="text-xl font-bold tracking-wide flex items-center gap-3">
                    Configuration
                    <span className="text-[9px] bg-blue-500/20 border border-blue-500/30 text-blue-400 px-2 py-0.5 rounded tracking-widest font-mono uppercase" title="Your Auto-Detected Timezone">Your TZ: {Intl.DateTimeFormat().resolvedOptions().timeZone}</span>
                  </h2>
                  <p className="text-[11px] text-gray-500 uppercase tracking-widest mt-0.5">Customize your StreamOS Experience</p>
                </div>
              </div>
              <button
                onClick={() => setShowSettings(false)}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/15 hover:rotate-90 transition-all text-white border border-white/5"
              >
                <Icons.Close />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-[rgba(255,255,255,0.05)] bg-[#15151a]/50 px-6 pt-4 gap-6">
              <button 
                onClick={() => setSettingsTab('sources')}
                className={`pb-3 text-sm font-medium transition-all ${settingsTab === 'sources' ? 'text-white border-b-2 border-white' : 'text-gray-500 hover:text-gray-300'}`}
              >
                Stream Sources
              </button>
              <button 
                onClick={() => setSettingsTab('playback')}
                className={`pb-3 text-sm font-medium transition-all ${settingsTab === 'playback' ? 'text-white border-b-2 border-white' : 'text-gray-500 hover:text-gray-300'}`}
              >
                Playback & General
              </button>
              <button 
                onClick={() => setSettingsTab('streams')}
                className={`pb-3 text-sm font-medium transition-all ${settingsTab === 'streams' ? 'text-white border-b-2 border-white' : 'text-gray-500 hover:text-gray-300'}`}
              >
                Stream Addresses
              </button>
            </div>

            {/* Scrollable Settings Content */}
            <div className="p-6 overflow-y-auto max-h-[60vh] custom-scrollbar space-y-8 bg-[#101014]/50">

              {settingsTab === 'sources' && (
                <div className="space-y-6 animate-in slide-in-from-left-4 duration-300">
                  <div>
                    <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-1 flex items-center gap-2">
                       Active Stream Directories <span className="px-2 py-0.5 bg-white/10 rounded-full text-[10px]">{sources.length}</span>
                    </h3>
                    <p className="text-xs text-gray-500">Toggle stream providers to include them in your unified list.</p>
                  </div>

                  <div className="space-y-2 bg-black/40 rounded-xl p-2 border border-[rgba(255,255,255,0.03)] overflow-hidden">
                    {sources.map(src => (
                      <div key={src.id} className="flex justify-between items-center p-3 hover:bg-white/5 rounded-lg transition-colors group">
                        <div className="flex-1 min-w-0 pr-4">
                          <div className={`text-sm font-medium truncate transition flex items-center gap-2 ${src.active ? 'text-white' : 'text-gray-600'}`}>
                            {sourceHealth[src.id] === true && <span className="w-1.5 h-1.5 rounded-full bg-green-500 shrink-0" title="Verified working"></span>}
                            {sourceHealth[src.id] === false && <span className="w-1.5 h-1.5 rounded-full bg-red-500 shrink-0" title="No working streams"></span>}
                            {src.label} {src.custom && <span className="text-[9px] bg-blue-500/20 text-blue-400 px-1.5 py-0.5 rounded tracking-widest uppercase align-middle">Custom</span>}
                            {sourceHealth[src.id] === false && <span className="text-[9px] bg-red-500/20 text-red-400 px-1.5 py-0.5 rounded tracking-widest uppercase align-middle">Dead</span>}
                          </div>
                          <div className={`text-[10px] truncate mt-0.5 transition ${src.active ? 'text-gray-400' : 'text-gray-700'}`}>{src.url}</div>
                          {sourceErrors[src.id] && (
                            <div className="text-[9px] text-red-400/80 truncate mt-0.5" title={sourceErrors[src.id]}>{sourceErrors[src.id]}</div>
                          )}
                        </div>
                        <div className="flex items-center gap-4 shrink-0">
                          {retryingSources.has(src.id) ? (
                            <span className="text-yellow-400 text-[10px] font-bold uppercase tracking-wider whitespace-nowrap animate-pulse">Loading...</span>
                          ) : failedSources.has(src.id) ? (
                            <button
                              onClick={() => retrySource(src)}
                              className="px-2 py-1 bg-red-500/20 hover:bg-green-500/20 text-red-400 hover:text-green-400 rounded-lg transition text-[10px] font-bold uppercase tracking-wider whitespace-nowrap border border-red-500/30 hover:border-green-500/30"
                              title="Retry this source"
                            >
                              Retry
                            </button>
                          ) : null}
                          {src.custom && (
                            <button onClick={() => deleteSource(src.id)} className="text-gray-600 opacity-0 group-hover:opacity-100 hover:text-red-400 transition" title="Delete Source">
                              <Icons.Trash />
                            </button>
                          )}
                          <input
                            type="checkbox"
                            className="toggle-switch shadow-inner"
                            checked={src.active}
                            onChange={() => toggleSource(src.id)}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-8 pt-6 border-t border-white/5">
                    <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-2">Import Custom M3U</h3>
                    <form onSubmit={addManualSource} className="flex gap-3 items-end">
                      <div className="flex-1 grid grid-cols-2 gap-3">
                        <input
                          type="text"
                          placeholder="e.g. My Premium IPTV"
                          className="input-minimal w-full text-sm py-2.5 bg-black/50 border-white/10"
                          value={newSourceLabel}
                          onChange={e => setNewSourceLabel(e.target.value)}
                        />
                        <input
                          type="url"
                          placeholder="https://.../list.m3u8"
                          className="input-minimal w-full text-sm py-2.5 bg-black/50 border-white/10"
                          value={newSourceUrl}
                          onChange={e => setNewSourceUrl(e.target.value)}
                        />
                      </div>
                      <button type="submit" className="bg-white text-black px-6 py-2.5 rounded-lg text-sm font-bold hover:bg-gray-200 transition shadow-lg h-fit">
                        Add
                      </button>
                    </form>
                  </div>
                </div>
              )}

              {settingsTab === 'playback' && (
                <div className="space-y-8 animate-in slide-in-from-right-4 duration-300">
                  <div className="space-y-3">
                    <label className="text-sm font-bold text-white uppercase tracking-wider block">Stream Resolution (Bitrate)</label>
                    <div className="relative">
                      <select
                        className={`input-minimal w-full appearance-none bg-black/50 border-white/10 py-3 pl-4 pr-10 text-white ${availableQualities.length <= 1 ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:border-white/30'}`}
                        value={selectedQuality}
                        onChange={(e) => setSelectedQuality(Number(e.target.value))}
                        disabled={availableQualities.length <= 1}
                      >
                        {availableQualities.length > 1
                          ? availableQualities.map(q => <option key={q.id} value={q.id} className="bg-[#1a1a20] text-white">{q.label}</option>)
                          : <option value="-1" className="bg-[#1a1a20] text-gray-400">Locked / Single Source Bitrate</option>
                        }
                      </select>
                      <div className={`absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none ${availableQualities.length <= 1 ? 'text-gray-700' : 'text-gray-500'}`}>
                        <Icons.ChevronDown />
                      </div>
                    </div>
                    <p className="text-xs text-gray-500">Force a specific resolution if the stream is buffering on Auto mode.</p>
                  </div>

                  <div className="space-y-3 pt-6 border-t border-white/5">
                    <label className="text-sm font-bold text-white uppercase tracking-wider block">Playback Automation</label>
                    
                    <div className="flex justify-between items-center bg-black/40 rounded-xl p-3 border border-[rgba(255,255,255,0.03)] hover:bg-white/5 transition">
                      <div className="pr-4">
                        <div className="text-sm font-medium text-white">Auto-Play Last Stream</div>
                        <div className="text-[10px] text-gray-500 mt-1">Automatically resume your last watched stream on startup.</div>
                      </div>
                      <input
                        type="checkbox"
                        className="toggle-switch shadow-inner shrink-0"
                        checked={autoResume}
                        onChange={() => setAutoResume(!autoResume)}
                      />
                    </div>

                    <div className="flex justify-between items-center bg-black/40 rounded-xl p-3 border border-[rgba(255,255,255,0.03)] hover:bg-white/5 transition">
                      <div className="pr-4">
                        <div className="text-sm font-medium text-white flex items-center gap-2">Data Saver Mode <span className="bg-green-500/20 text-green-400 px-1.5 py-0.5 rounded text-[9px] uppercase tracking-widest leading-none">Mobile Friendly</span></div>
                        <div className="text-[10px] text-gray-500 mt-1">Force the player to select the lowest available bitrate to save mobile data.</div>
                      </div>
                      <input
                        type="checkbox"
                        className="toggle-switch shadow-inner shrink-0"
                        checked={dataSaver}
                        onChange={() => setDataSaver(!dataSaver)}
                      />
                    </div>

                    <div className="flex justify-between items-center bg-black/40 rounded-xl p-3 border border-[rgba(255,255,255,0.03)] hover:bg-white/5 transition">
                      <div className="pr-4">
                        <div className="text-sm font-medium text-white flex items-center gap-2">Aspect Ratio Mode <span className="bg-blue-500/20 text-blue-400 px-1.5 py-0.5 rounded text-[9px] uppercase tracking-widest leading-none">Perspective</span></div>
                        <div className="text-[10px] text-gray-500 mt-1">Select whether the stream preserves native aspect ratio or spans to completely fill the screen.</div>
                      </div>
                      
                      <div className="flex bg-black/50 border border-white/10 rounded-lg p-1 shrink-0">
                        <button 
                          title="Fit Original (Black Bars)"
                          onClick={() => setVideoFit('contain')} 
                          className={`flex items-center justify-center p-2 rounded transition-all ${videoFit === 'contain' ? 'bg-blue-500 text-white shadow-lg shadow-blue-500/30' : 'text-gray-500 hover:text-white'}`}
                        >
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="4" width="20" height="16" rx="2"/><rect x="6" y="8" width="12" height="8" rx="1" fill="currentColor"/></svg>
                        </button>
                        <button 
                          title="Span to Cover (Crop)"
                          onClick={() => setVideoFit('cover')} 
                          className={`flex items-center justify-center p-2 rounded transition-all ${videoFit === 'cover' ? 'bg-blue-500 text-white shadow-lg shadow-blue-500/30' : 'text-gray-500 hover:text-white'}`}
                        >
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="4" width="20" height="16" rx="2" strokeDasharray="4 2"/><rect x="1" y="2" width="22" height="20" rx="1" fill="currentColor"/></svg>
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3 pt-6 border-t border-white/5">
                    <label className="text-sm font-bold text-white uppercase tracking-wider block text-red-400">Geo-Blocked Streams</label>
                    <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 flex justify-between items-center">
                      <div className="pr-4">
                        <h4 className="text-sm font-medium text-white">Blocked Streams: {blockedChannels.size}</h4>
                        <p className="text-xs text-red-300/70 mt-1">Streams that failed to load (likely geo-blocked) are automatically tracked. Permanently remove them from your source cache.</p>
                      </div>
                      <button
                        onClick={() => {
                          if (blockedChannels.size === 0) return;
                          const blocked = blockedChannels;
                          const newCache = { ...sourceCache };
                          Object.keys(newCache).forEach(srcId => {
                            newCache[srcId] = newCache[srcId].filter((ch: any) => !blocked.has(ch.id));
                          });
                          setSourceCache(newCache);
                          setBlockedChannels(new Set());
                          if (activeChannel && blocked.has(activeChannel.id)) {
                            setActiveChannel(null);
                          }
                        }}
                        className={`px-4 py-2 rounded-lg text-xs font-bold transition shrink-0 ${blockedChannels.size === 0 ? 'bg-gray-800 text-gray-600 cursor-not-allowed' : 'bg-red-500/20 hover:bg-red-500/40 text-red-300 border border-red-500/30'}`}
                        disabled={blockedChannels.size === 0}
                      >
                        Remove All ({blockedChannels.size})
                      </button>
                    </div>
                    <div className="flex justify-between items-center bg-black/40 rounded-xl p-3 border border-[rgba(255,255,255,0.03)] hover:bg-white/5 transition">
                      <div className="pr-4">
                        <div className="text-sm font-medium text-white">Auto-Hide Blocked Streams</div>
                        <div className="text-[10px] text-gray-500 mt-1">When enabled, blocked streams are hidden from the channel list. Toggle off to reveal them.</div>
                      </div>
                      <input
                        type="checkbox"
                        className="toggle-switch shadow-inner shrink-0"
                        checked={hideGeoBlocked}
                        onChange={() => setHideGeoBlocked(!hideGeoBlocked)}
                      />
                    </div>
                  </div>

                  <div className="space-y-3 pt-6 border-t border-white/5">
                    <label className="text-sm font-bold text-white uppercase tracking-wider block text-red-400">Danger Zone</label>
                    <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 flex justify-between items-center">
                       <div>
                         <h4 className="text-sm font-medium text-white">Factory Reset</h4>
                         <p className="text-xs text-red-300/70 mt-1">Clear all saved filters, sources, UI states, and history.</p>
                       </div>
                       <button 
                         onClick={() => {
                             ['streamos_sources','streamos_filters','streamos_sidebarWidth','streamos_volume','streamos_isMuted','streamos_activeChannel','streamos_selectedQuality','streamos_autoResume','streamos_dataSaver','streamos_videoFit','streamos_blocked','streamos_hideBlocked','streamos_pinned','streamos_profiles','streamos_channelProfiles','streamos_working','streamos_failed','streamos_sourceHealth'].forEach(c => {
                             localStorage.removeItem(c);
                             document.cookie = c + "=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
                           });
                           window.location.reload();
                         }}
                         className="px-4 py-2 bg-red-500/20 hover:bg-red-500/40 text-red-300 border border-red-500/30 rounded-lg text-xs font-bold transition"
                       >
                         Nuke Everything
                       </button>
                    </div>
                  </div>
                </div>
              )}

              {settingsTab === 'streams' && (
                <div className="space-y-4 animate-in slide-in-from-right-4 duration-300">
                  <div>
                    <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-1 flex items-center gap-2">
                      All Stream Addresses <span className="px-2 py-0.5 bg-white/10 rounded-full text-[10px]">{allChannels.length}</span>
                    </h3>
                    <p className="text-xs text-gray-500">Click the copy button next to any stream URL to copy it for testing.</p>
                  </div>

                  <div className="space-y-1.5 max-h-[50vh] overflow-y-auto custom-scrollbar pr-1">
                    {allChannels.length === 0 ? (
                      <div className="text-center py-16 text-gray-600">
                        <Icons.TV />
                        <p className="text-sm mt-3">No streams available. Add a stream source first.</p>
                      </div>
                    ) : (
                      allChannels.map((ch: any) => (
                        <div
                          key={ch.id}
                          className="flex items-start gap-2 p-2.5 bg-black/40 rounded-lg border border-[rgba(255,255,255,0.03)] hover:bg-white/5 transition group"
                        >
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium text-white truncate">{ch.name}</div>
                            <div className="text-[11px] text-gray-500 truncate mt-0.5 font-mono select-all">{ch.url}</div>
                          </div>
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(ch.url).then(() => {
                                setCopiedStreamId(ch.id);
                                setTimeout(() => setCopiedStreamId(null), 1500);
                              }).catch(() => {});
                            }}
                            className="shrink-0 p-1.5 text-gray-500 hover:text-white hover:bg-white/10 rounded-md transition opacity-0 group-hover:opacity-100"
                            title="Copy stream address"
                          >
                            {copiedStreamId === ch.id ? <Icons.Check /> : <Icons.Copy />}
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

            </div>

            <div className="p-4 flex items-center justify-between bg-black/40 border-t border-white/5 backdrop-blur-xl">
              <p className="text-[10px] text-gray-500 font-mono tracking-widest">STREAM-OS • V4.5 TURBO</p>
              <div className="flex gap-1.5">
                <div className="w-1.5 h-1.5 rounded-full bg-white/20"></div>
                <div className="w-1.5 h-1.5 rounded-full bg-white/20"></div>
                <div className="w-1.5 h-1.5 rounded-full bg-white/50"></div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Pin Profile Popover */}
      {pinPopover && (
        <div
          ref={pinPopoverRef}
          style={{ position: 'fixed', top: pinPopover.top, left: pinPopover.left, zIndex: 9999 }}
          className="bg-[#15151f] border border-white/10 rounded-xl shadow-2xl p-3 min-w-[180px] max-w-[240px]"
          onClick={e => e.stopPropagation()}
        >
          <div className="text-[10px] font-bold text-white/50 uppercase tracking-wider mb-2 truncate">{pinPopover.name}</div>
          {profileNames.map(name => {
            const checked = (channelProfiles[pinPopover.id]?.profiles || []).includes(name);
            return (
              <label key={name} className="flex items-center gap-2 py-1 px-1 hover:bg-white/5 rounded cursor-pointer group">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => {
                    setChannelProfiles(prev => {
                      const next = { ...prev };
                      const entry = next[pinPopover.id] || { profiles: [], name: pinPopover.name };
                      const current = entry.profiles;
                      if (current.includes(name)) {
                        const filtered = current.filter((n: string) => n !== name);
                        if (filtered.length === 0) {
                          const { [pinPopover.id]: _, ...rest } = next;
                          return rest;
                        }
                        next[pinPopover.id] = { ...entry, profiles: filtered };
                      } else {
                        next[pinPopover.id] = { ...entry, profiles: [...current, name] };
                      }
                      return next;
                    });
                  }}
                  className="accent-yellow-500 w-3 h-3"
                />
                <span className="text-xs text-white/80 group-hover:text-white">{name}</span>
              </label>
            );
          })}
          <div className="mt-2 pt-2 border-t border-white/5">
            {showNewProfile ? (
              <div className="flex gap-1">
                <input
                  value={newProfileInput}
                  onChange={e => setNewProfileInput(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && newProfileInput.trim()) {
                      const trimmed = newProfileInput.trim();
                      setProfileNames((prev: string[]) => prev.includes(trimmed) ? prev : [...prev, trimmed]);
                      setChannelProfiles((prev: Record<string, { profiles: string[], name: string }>) => {
                        const entry = prev[pinPopover.id] || { profiles: [], name: pinPopover.name };
                        return { ...prev, [pinPopover.id]: { ...entry, profiles: [...entry.profiles, trimmed] } };
                      });
                      setNewProfileInput('');
                      setShowNewProfile(false);
                    }
                    if (e.key === 'Escape') { setShowNewProfile(false); setNewProfileInput(''); }
                  }}
                  placeholder="New profile..."
                  className="flex-1 bg-white/5 border border-white/10 rounded px-2 py-1 text-xs text-white outline-none focus:border-yellow-500/50"
                  autoFocus
                />
              </div>
            ) : (
              <button
                onClick={e => { e.stopPropagation(); setShowNewProfile(true); }}
                className="text-[11px] text-yellow-400/70 hover:text-yellow-300 transition"
              >
                + New Profile
              </button>
            )}
          </div>
        </div>
      )}

    </div>
  );
}