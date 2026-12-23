import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BatteryCharging,
  BellOff,
  Calendar,
  Camera,
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Film,
  Heart,
  Lock,
  MapPin,
  MessageSquare,
  Music,
  Navigation,
  Pause,
  Phone,
  PhoneCall,
  PhoneIncoming,
  PhoneOff,
  Play,
  Search,
  Send,
  Settings,
  Signal,
  SkipBack,
  SkipForward,
  Sparkles,
  Ticket,
  Trash2,
  Volume2,
  VolumeX,
  Wifi,
  X,
} from 'lucide-react';
import {
  DeviceEra,
  PaymentMedium,
  PhoneAppTab,
  RADIO_TRACKS,
  usePhonePayStore,
} from '../store/phonePayStore';
import { useGameStore } from '../store/gameStore';
import { useStoryStore } from '../store/storyStore';
import { formatDecimalHour } from '../scene/hkAstronomy';
import { DISTRICTS } from '../data/worldData';
import { t, UI_TEXT } from '../i18n/translations';
import { computeWalkingRoute } from '../scene/navigation';
import { hkSoundscape } from '../audio/hkSoundscape';
import { buildBuildingSearchCorpus, getReliableBuildingName, matchesNormalizedQuery } from '../data/buildingAliases';
import { CENTRAL_BUILDINGS } from '../data/realCentralGIS';

const ERA_LABELS: Record<DeviceEra, string> = {
  '1998_pager': '1998 傳呼/按鍵機（回憶章）',
  '2003_flip': '2003 翻蓋按鍵機（回憶章）',
  '2026_smartphone': '2026 現代智能手機（主線）',
};

const QUICK_SPOTS = [
  { name: '中環七號碼頭入口', sub: '天星小輪末班 23:30', xz: [154, -506] as [number, number] },
  { name: '香港郵政總局', sub: '康樂廣場二號 · 18:00 截郵', xz: [35.1, -152.8] as [number, number] },
  { name: '老周二手相機行', sub: '畢打街支路 · 35mm 暗房沖印', xz: [-168, 48] as [number, number] },
  { name: '畢打街港鐵口 (D1/G)', sub: '港島線末班 00:54', xz: [-149.6, 24.2] as [number, number] },
  { name: '皇后像廣場', sub: '遮打道 · 聖誕燈飾', xz: [82, -26] as [number, number] },
  { name: '九號碼頭玻璃長廊', sub: '公眾碼頭海濱夜風', xz: [319, -418.4] as [number, number] },
  { name: '香港摩天輪廣場', sub: '民光街 33 號', xz: [267, -264] as [number, number] },
  { name: '蘭桂坊 · 德己立街', sub: '中環夜步斜坡', xz: [-350, 100] as [number, number] },
];

export const PocketPhone: React.FC = () => {
  const {
    era,
    phoneOpen,
    phoneLocked,
    doNotDisturb,
    activeApp,
    activeContactId,
    typingContactId,
    wallpaperPhotoId,
    favoritePhotoIds,
    developedPhotoIds,
    soundMuted,
    activeCall,
    contacts,
    messages,
    drafts,
    notifications,
    agenda,
    memos,
    walletPasses,
    musicPlaying,
    currentTrackIndex,
    medium,
    balance,
    activeMtrTrip,
    transactions,
    lastTapFeedback,
    setEra,
    togglePhone,
    unlockPhone,
    lockPhone,
    toggleDnd,
    setActiveApp,
    setActiveContact,
    setDraft,
    sendChatMessage,
    startCall,
    triggerIncomingCall,
    simulateTunnelDrop,
    answerCall,
    hangupCall,
    playVoicemail,
    setWallpaper,
    toggleFavoritePhoto,
    developFilmPhoto,
    toggleSoundMute,
    addMemo,
    deleteMemo,
    toggleAgendaDone,
    toggleMusicPlay,
    stepMusicTrack,
    setMedium,
    topUpOctopus,
    tapMtrGate,
    tapBusFare,
    tapTramExit,
    tapFerryOrOther,
    buyFriendSingleTicket,
    resetMtrGateAtCustomerService,
  } = usePhonePayStore();

  const {
    hourOfDay,
    weather,
    currentDistrict,
    currentStreet,
    playerPosition,
    photos,
    settings,
    setWaypoint,
    requestPhotoCapture,
    showToast,
  } = useGameStore();

  const { setActiveVenueModal, markAmbushDraftDeleted, storyDateLabel, storyClockActive } = useStoryStore();

  const [memoInput, setMemoInput] = useState('');
  const [mapQuery, setMapQuery] = useState('');
  const [showGateSim, setShowGateSim] = useState(false);
  const [lightboxPhotoUrl, setLightboxPhotoUrl] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const prevDraftLenRef = useRef<number>(0);

  const lang = settings.language;
  const isLegacy = era !== '2026_smartphone';
  const wallpaperPhoto = photos.find((p) => p.id === wallpaperPhotoId);
  const currentContact = contacts.find((c) => c.id === activeContactId) ?? contacts[0];
  const currentThread = messages[currentContact.id] ?? [];
  const currentDraft = drafts[currentContact.id] ?? '';
  const track = RADIO_TRACKS[currentTrackIndex] ?? RADIO_TRACKS[0];

  // Auto-scroll chat to newest message
  useEffect(() => {
    if (activeApp === 'chat' && !phoneLocked) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [currentThread.length, typingContactId, activeApp, phoneLocked]);

  // Task M05 + J07: Detect emotional draft deletion for Miss Chan (typed >= 5 chars then erased to empty)
  const handleDraftChange = (nextVal: string) => {
    const prevLen = prevDraftLenRef.current;
    setDraft(currentContact.id, nextVal);
    if (currentContact.id === 'miss_chan' && prevLen >= 5 && nextVal.trim().length === 0) {
      markAmbushDraftDeleted();
    }
    prevDraftLenRef.current = nextVal.trim().length;
  };

  // Searchable HK Maps (Central spots + verified OSM buildings via TC/SC/EN alias search)
  const filteredSpots = useMemo(() => {
    const q = mapQuery.trim();
    if (!q) return QUICK_SPOTS;
    const lower = q.toLowerCase();
    const base = QUICK_SPOTS.filter((s) => s.name.toLowerCase().includes(lower) || s.sub.toLowerCase().includes(lower));
    const bldMatches: { name: string; sub: string; xz: [number, number] }[] = [];
    for (const b of CENTRAL_BUILDINGS) {
      const reliable = getReliableBuildingName(b, lang);
      if (!reliable) continue;
      if (matchesNormalizedQuery(buildBuildingSearchCorpus(b), q)) {
        bldMatches.push({
          name: reliable,
          sub: `${b.en || b.zh} · 樓高 ${Math.round(b.h)}m`,
          xz: [b.cx, b.cz],
        });
        if (bldMatches.length >= 8) break;
      }
    }
    return [...base, ...bldMatches].slice(0, 10);
  }, [mapQuery, lang]);

  const navigateFromPhone = (label: string, target: [number, number]) => {
    const route = computeWalkingRoute(playerPosition[0], playerPosition[2], target[0], target[1]);
    const distM = Math.round(Math.hypot(target[0] - playerPosition[0], target[1] - playerPosition[2]));
    const etaMin = Math.max(1, Math.round(distM / 84));
    setWaypoint({ x: target[0], z: target[1], label, category: 'entrance', route });
    showToast(`手機地圖已規劃：${label}（步行約 ${etaMin} 分鐘 · ${distM}m）`);
  };

  if (!phoneOpen) return null;

  const homeApps: { id: PhoneAppTab; label: string; bg: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'chat', label: '訊息', bg: 'linear-gradient(145deg, #25d366, #128c7e)', icon: <MessageSquare size={20} color="#fff" />, badge: notifications.length },
    { id: 'calls', label: '電話', bg: 'linear-gradient(145deg, #34d399, #059669)', icon: <Phone size={20} color="#fff" /> },
    { id: 'octopus', label: '八達通', bg: 'linear-gradient(145deg, #f59e0b, #ea580c)', icon: <CreditCard size={20} color="#fff" /> },
    { id: 'go', label: '香港地圖', bg: 'linear-gradient(145deg, #38bdf8, #2563eb)', icon: <Navigation size={20} color="#fff" /> },
    { id: 'album', label: '相簿底片', bg: 'linear-gradient(145deg, #f472b6, #db2777)', icon: <Camera size={20} color="#fff" />, badge: photos.length || undefined },
    { id: 'music', label: '浮城電台', bg: 'linear-gradient(145deg, #fb7185, #be123c)', icon: <Music size={20} color="#fff" /> },
    { id: 'daily', label: '行事曆', bg: 'linear-gradient(145deg, #fbbf24, #d97706)', icon: <Calendar size={20} color="#fff" /> },
    { id: 'settings', label: '設定', bg: 'linear-gradient(145deg, #64748b, #334155)', icon: <Settings size={20} color="#fff" /> },
  ];

  const appTitleMap: Record<PhoneAppTab, string> = {
    home: '主畫面',
    chat: '訊息',
    calls: '電話與留言',
    octopus: '八達通錢包',
    go: '香港地圖',
    album: '相簿 · 35mm 沖印',
    daily: '行事曆與備忘',
    music: '浮城電台',
    settings: '手機設定',
  };

  const islandText = activeCall
    ? activeCall.status === 'incoming'
      ? `來電：${contacts.find((c) => c.id === activeCall.contactId)?.name}`
      : activeCall.status === 'tunnel_dropped'
        ? '隧道斷訊'
        : `通話中 · ${contacts.find((c) => c.id === activeCall.contactId)?.name}`
    : musicPlaying
      ? `♫ ${track.title.slice(0, 12)}`
      : lastTapFeedback
        ? `HK$${balance.toFixed(1)}`
        : null;

  return (
    <div
      style={{
        position: 'fixed',
        right: 22,
        bottom: settings.letterbox ? 50 : 20,
        zIndex: 45,
        width: settings.largeText ? 360 : 336,
        height: 626,
        borderRadius: isLegacy ? 20 : 42,
        padding: isLegacy ? 6 : 8,
        background: isLegacy
          ? 'linear-gradient(180deg, #334155 0%, #1e293b 100%)'
          : 'linear-gradient(145deg, #3a3f4a 0%, #171a21 48%, #2e333d 100%)',
        boxShadow:
          '0 30px 80px rgba(0, 0, 0, 0.85), inset 0 0 0 1px rgba(255, 255, 255, 0.22)',
        pointerEvents: 'auto',
        transition: 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    >
      {/* Inner OLED Glass Display */}
      <div
        style={{
          width: '100%',
          height: '100%',
          borderRadius: isLegacy ? 14 : 34,
          background: isLegacy
            ? 'linear-gradient(180deg, #13221c 0%, #0b1410 100%)'
            : 'linear-gradient(180deg, #090e18 0%, #05080f 100%)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          position: 'relative',
          color: '#f5f2eb',
        }}
      >
        {/* iOS-Style Status Bar + Dynamic Island */}
        <div
          style={{
            padding: '10px 18px 6px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: 11,
            fontWeight: 600,
            zIndex: 5,
            background: phoneLocked ? 'transparent' : 'rgba(6, 10, 18, 0.84)',
            backdropFilter: 'blur(12px)',
          }}
        >
          <span style={{ fontFamily: 'system-ui, monospace', letterSpacing: '0.02em', width: 48 }}>
            {formatDecimalHour(hourOfDay)}
          </span>

          {/* Dynamic Island Pill */}
          <div
            onClick={() => {
              if (activeCall) setActiveApp('calls');
              else if (musicPlaying) setActiveApp('music');
            }}
            style={{
              minWidth: islandText ? 124 : 84,
              height: 22,
              borderRadius: 999,
              background: '#000',
              border: '1px solid rgba(255,255,255,0.12)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '0 10px',
              fontSize: 10,
              color: activeCall ? '#6ee7b7' : '#f8d493',
              cursor: islandText ? 'pointer' : 'default',
              transition: 'all 0.25s ease',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
            }}
          >
            {islandText ? (
              islandText
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#172554' }} />
                {doNotDisturb && <BellOff size={10} color="#94a3b8" />}
              </div>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 4, width: 64, justifyContent: 'flex-end' }}>
            <Signal size={11} color={activeCall?.status === 'tunnel_dropped' ? '#ef4444' : '#e2e8f0'} />
            <span style={{ fontSize: 9.5, opacity: 0.85 }}>{isLegacy ? '2G' : '5G'}</span>
            <Wifi size={11} />
            <BatteryCharging size={12} color="#86efac" />
          </div>
        </div>

        {/* Incoming Call Banner (Task M04) */}
        {activeCall?.status === 'incoming' && (
          <div
            style={{
              margin: '6px 12px',
              padding: '10px 12px',
              borderRadius: 16,
              background: 'rgba(15, 23, 42, 0.96)',
              border: '1px solid rgba(91, 232, 169, 0.5)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              zIndex: 8,
            }}
          >
            <div>
              <div style={{ fontSize: 12, fontWeight: 600, color: '#a7f3d0', display: 'flex', alignItems: 'center', gap: 5 }}>
                <PhoneIncoming size={13} /> {contacts.find((c) => c.id === activeCall.contactId)?.name} 來電
              </div>
              <div style={{ fontSize: 10, color: '#94a3b8' }}>香港流動電話</div>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button onClick={hangupCall} style={{ ...circleCallBtn, background: '#dc2626' }} title="拒接">
                <PhoneOff size={13} />
              </button>
              <button onClick={answerCall} style={{ ...circleCallBtn, background: '#16a34a' }} title="接聽">
                <PhoneCall size={13} />
              </button>
            </div>
          </div>
        )}

        {/* LOCK SCREEN (Task M03) */}
        {phoneLocked ? (
          <div
            style={{
              flex: 1,
              position: 'relative',
              padding: '18px 18px 14px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              background: wallpaperPhoto
                ? `linear-gradient(180deg, rgba(6,10,18,0.45), rgba(6,10,18,0.85)), url(${wallpaperPhoto.dataUrl}) center/cover`
                : isLegacy
                  ? 'linear-gradient(180deg, #1b2e26 0%, #0d1914 100%)'
                  : 'radial-gradient(circle at 50% 12%, #243b5e 0%, #0d1729 48%, #05080f 100%)',
            }}
          >
            <div style={{ textAlign: 'center', marginTop: 4 }}>
              <div style={{ fontSize: 11, letterSpacing: '0.1em', color: 'rgba(244,239,230,0.78)' }}>
                {storyClockActive ? storyDateLabel : '香港 · 今日'} · {t(DISTRICTS[currentDistrict].name, lang)}
              </div>
              <div
                style={{
                  fontSize: 58,
                  fontWeight: 200,
                  lineHeight: 1.05,
                  fontFamily: isLegacy ? 'monospace' : 'var(--font-serif)',
                  color: isLegacy ? '#86efac' : '#fffdf9',
                  marginTop: 4,
                  textShadow: '0 8px 26px rgba(0,0,0,0.55)',
                }}
              >
                {formatDecimalHour(hourOfDay)}
              </div>
              <div style={{ display: 'inline-flex', gap: 8, marginTop: 8, fontSize: 10.5, padding: '4px 11px', borderRadius: 999, background: 'rgba(0,0,0,0.34)', backdropFilter: 'blur(8px)', color: '#f8d493' }}>
                <span>{t(UI_TEXT.weather[weather], lang)}</span>
                <span>·</span>
                <span>{isLegacy ? '實體卡模式' : `八達通 HK$${balance.toFixed(1)}`}</span>
              </div>
            </div>

            {/* Lock Screen Mini Music Widget + Notifications */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {musicPlaying && (
                <div
                  style={{
                    padding: '9px 12px',
                    borderRadius: 16,
                    background: 'rgba(15, 23, 42, 0.72)',
                    backdropFilter: 'blur(14px)',
                    border: '1px solid rgba(255,255,255,0.14)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 11, fontWeight: 600, color: '#fff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {track.title}
                    </div>
                    <div style={{ fontSize: 9.5, color: 'rgba(244,239,230,0.6)' }}>{track.districtTag}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button onClick={toggleMusicPlay} style={miniGlassBtn}>
                      <Pause size={12} />
                    </button>
                    <button onClick={() => stepMusicTrack(1)} style={miniGlassBtn}>
                      <SkipForward size={12} />
                    </button>
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 196, overflowY: 'auto' }}>
                {notifications.slice(0, 3).map((n) => (
                  <div
                    key={n.id}
                    onClick={() => {
                      unlockPhone();
                      if (n.app === '訊息') setActiveApp('chat');
                      else if (n.app === '出行') setActiveApp('go');
                    }}
                    style={{
                      padding: '9px 12px',
                      borderRadius: 16,
                      background: 'rgba(12, 18, 30, 0.72)',
                      backdropFilter: 'blur(14px)',
                      border: '1px solid rgba(255,255,255,0.13)',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: '#f8d493' }}>
                      <span>{n.app} · {n.title}</span>
                      <span style={{ opacity: 0.7 }}>{n.time}</span>
                    </div>
                    <div style={{ fontSize: 11.5, color: 'rgba(248,245,238,0.88)', marginTop: 2 }}>{n.body}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Lock Screen Bottom Controls */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button onClick={toggleDnd} style={lockRoundBtn} title="勿擾模式">
                <BellOff size={15} color={doNotDisturb ? '#f8d493' : '#e2e8f0'} />
              </button>
              <button
                onClick={unlockPhone}
                style={{
                  flex: 1,
                  padding: '10px 14px',
                  borderRadius: 999,
                  border: '1px solid rgba(255,255,255,0.25)',
                  background: 'rgba(255,255,255,0.14)',
                  backdropFilter: 'blur(12px)',
                  color: '#fff',
                  fontSize: 12.5,
                  fontWeight: 500,
                  cursor: 'pointer',
                  letterSpacing: '0.08em',
                }}
              >
                向上輕掃解鎖
              </button>
              <button
                onClick={() => {
                  togglePhone(false);
                  requestPhotoCapture();
                }}
                style={lockRoundBtn}
                title="快速拍攝"
              >
                <Camera size={15} color="#e2e8f0" />
              </button>
            </div>
          </div>
        ) : activeApp === 'home' ? (
          /* MODERN HOME SCREEN: Widgets + 8-App Grid + Dock */
          <div
            style={{
              flex: 1,
              padding: '12px 16px 12px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              background: wallpaperPhoto
                ? `linear-gradient(180deg, rgba(6,10,18,0.68), rgba(6,10,18,0.88)), url(${wallpaperPhoto.dataUrl}) center/cover`
                : 'radial-gradient(circle at 20% 10%, #1c3150 0%, #09101d 55%, #050810 100%)',
            }}
          >
            {/* Top Widgets Row */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div
                onClick={() => setActiveApp('go')}
                style={{
                  padding: 12,
                  borderRadius: 18,
                  background: 'linear-gradient(145deg, rgba(30, 58, 138, 0.55), rgba(15, 23, 42, 0.7))',
                  backdropFilter: 'blur(12px)',
                  border: '1px solid rgba(255,255,255,0.14)',
                  cursor: 'pointer',
                }}
              >
                <div style={{ fontSize: 10, color: '#93c5fd' }}>香港天文台</div>
                <div style={{ fontSize: 16, fontWeight: 600, marginTop: 2 }}>{t(DISTRICTS[currentDistrict].name, lang)}</div>
                <div style={{ fontSize: 11, color: 'rgba(244,239,230,0.75)', marginTop: 4 }}>
                  {t(UI_TEXT.weather[weather], lang)} · 21°C
                </div>
                <div style={{ fontSize: 9.5, color: 'rgba(244,239,230,0.52)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {currentStreet || '中環海濱'}
                </div>
              </div>

              <div
                onClick={() => setActiveApp('octopus')}
                style={{
                  padding: 12,
                  borderRadius: 18,
                  background: 'linear-gradient(145deg, rgba(217, 119, 6, 0.52), rgba(124, 45, 18, 0.65))',
                  backdropFilter: 'blur(12px)',
                  border: '1px solid rgba(251, 191, 36, 0.35)',
                  cursor: 'pointer',
                }}
              >
                <div style={{ fontSize: 10, color: '#fde68a' }}>八達通 Wallet</div>
                <div style={{ fontSize: 21, fontWeight: 700, fontFamily: 'monospace', marginTop: 4 }}>
                  ${balance.toFixed(1)}
                </div>
                <div style={{ fontSize: 9.5, color: '#fef3c7', marginTop: 4 }}>
                  {activeMtrTrip ? `閘內：${activeMtrTrip.entryStation}` : medium === 'mobile_octopus' ? '手機八達通就緒' : '實體卡模式'}
                </div>
              </div>
            </div>

            {/* 8 App Icon Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '14px 10px', marginTop: 6 }}>
              {homeApps.map((app) => (
                <button
                  key={app.id}
                  onClick={() => setActiveApp(app.id)}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 5,
                    cursor: 'pointer',
                    position: 'relative',
                  }}
                >
                  <div
                    style={{
                      width: 50,
                      height: 50,
                      borderRadius: 13,
                      background: app.bg,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: '0 8px 18px rgba(0,0,0,0.45)',
                    }}
                  >
                    {app.icon}
                  </div>
                  {app.badge ? (
                    <span
                      style={{
                        position: 'absolute',
                        top: -4,
                        right: 6,
                        minWidth: 16,
                        height: 16,
                        borderRadius: 999,
                        background: '#ef4444',
                        color: '#fff',
                        fontSize: 9.5,
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '0 4px',
                      }}
                    >
                      {app.badge}
                    </span>
                  ) : null}
                  <span style={{ fontSize: 10.5, color: '#f1f5f9', textShadow: '0 1px 4px rgba(0,0,0,0.8)' }}>
                    {app.label}
                  </span>
                </button>
              ))}
            </div>

            {/* Story Chapter Quick Banner */}
            <button
              onClick={() => setActiveVenueModal('story_hub')}
              style={{
                padding: '9px 12px',
                borderRadius: 14,
                background: 'rgba(217, 167, 96, 0.16)',
                border: '1px solid rgba(217, 167, 96, 0.42)',
                color: '#f8d493',
                fontSize: 11,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                cursor: 'pointer',
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Film size={13} /> 劇情總覽 · 《十面埋伏》與中環事件
              </span>
              <span>打開 →</span>
            </button>

            {/* Bottom Glass Dock */}
            <div
              style={{
                padding: '9px 14px',
                borderRadius: 22,
                background: 'rgba(255,255,255,0.12)',
                backdropFilter: 'blur(16px)',
                border: '1px solid rgba(255,255,255,0.16)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <button onClick={() => setActiveApp('calls')} style={{ ...dockBtn, background: '#10b981' }} title="電話">
                <Phone size={18} color="#fff" />
              </button>
              <button onClick={() => setActiveApp('chat')} style={{ ...dockBtn, background: '#22c55e' }} title="訊息">
                <MessageSquare size={18} color="#fff" />
              </button>
              <button onClick={() => setActiveApp('octopus')} style={{ ...dockBtn, background: '#f59e0b' }} title="八達通">
                <CreditCard size={18} color="#fff" />
              </button>
              <button
                onClick={() => {
                  togglePhone(false);
                  requestPhotoCapture();
                }}
                style={{ ...dockBtn, background: '#334155' }}
                title="即拍即看"
              >
                <Camera size={18} color="#fff" />
              </button>
            </div>
          </div>
        ) : (
          /* INSIDE AN APP: Clean iOS Header + Scroll Body */
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
            <div
              style={{
                padding: '8px 12px',
                background: 'rgba(8, 12, 22, 0.94)',
                borderBottom: '1px solid rgba(255,255,255,0.08)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <button
                onClick={() => setActiveApp('home')}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#60a5fa',
                  fontSize: 12,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 2,
                  cursor: 'pointer',
                  padding: 0,
                }}
              >
                <ChevronLeft size={16} /> 主畫面
              </button>
              <span style={{ fontSize: 12.5, fontWeight: 600, color: '#f8fafc' }}>{appTitleMap[activeApp]}</span>
              <div style={{ display: 'flex', gap: 4 }}>
                <button onClick={lockPhone} style={miniGlassBtn} title="鎖屏">
                  <Lock size={11} />
                </button>
                <button onClick={() => togglePhone(false)} style={miniGlassBtn} title="收起 [P]">
                  <X size={12} />
                </button>
              </div>
            </div>

            <div style={{ flex: 1, overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
              {/* ---- CHAT APP (WhatsApp HK Style, M05) ---- */}
              {activeApp === 'chat' && (
                <>
                  <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 2 }}>
                    {contacts.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => {
                          setActiveContact(c.id);
                          prevDraftLenRef.current = (drafts[c.id] ?? '').trim().length;
                        }}
                        style={{
                          padding: '5px 10px',
                          borderRadius: 999,
                          border: activeContactId === c.id ? '1px solid #34d399' : '1px solid rgba(255,255,255,0.12)',
                          background: activeContactId === c.id ? 'rgba(16,185,129,0.22)' : 'rgba(255,255,255,0.04)',
                          color: activeContactId === c.id ? '#a7f3d0' : 'rgba(244,239,230,0.75)',
                          fontSize: 11,
                          cursor: 'pointer',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {c.name}
                      </button>
                    ))}
                  </div>

                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 7, minHeight: 240 }}>
                    {currentThread.map((m) => (
                      <div
                        key={m.id}
                        style={{
                          alignSelf: m.sender === 'me' ? 'flex-end' : 'flex-start',
                          maxWidth: '84%',
                          padding: '8px 11px',
                          borderRadius: m.sender === 'me' ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                          background: m.sender === 'me' ? '#075e54' : 'rgba(30, 41, 59, 0.9)',
                          border: m.sender === 'me' ? '1px solid rgba(52,211,153,0.35)' : '1px solid rgba(255,255,255,0.08)',
                          fontSize: 12,
                          lineHeight: 1.5,
                        }}
                      >
                        {m.photoDataUrl && (
                          <img
                            src={m.photoDataUrl}
                            alt="shared"
                            style={{ width: '100%', borderRadius: 8, marginBottom: 5, display: 'block' }}
                          />
                        )}
                        <div>{m.text}</div>
                        <div style={{ fontSize: 9.5, color: 'rgba(244,239,230,0.58)', marginTop: 2, textAlign: 'right' }}>
                          {m.time} {m.sender === 'me' ? (m.read ? '✓✓' : '✓') : ''}
                        </div>
                      </div>
                    ))}
                    {typingContactId === currentContact.id && (
                      <div style={{ alignSelf: 'flex-start', fontSize: 11, color: '#6ee7b7', padding: '4px 8px' }}>
                        {currentContact.name} 正在輸入…
                      </div>
                    )}
                    <div ref={chatEndRef} />
                  </div>

                  {/* Quick Story Replies */}
                  <div style={{ display: 'flex', gap: 5, overflowX: 'auto', paddingBottom: 2 }}>
                    {currentContact.quickReplies.map((qr) => (
                      <button
                        key={qr}
                        onClick={() => sendChatMessage(currentContact.id, qr)}
                        style={{ ...chipBtn, whiteSpace: 'nowrap', background: 'rgba(52,211,153,0.1)', borderColor: 'rgba(52,211,153,0.3)' }}
                      >
                        {qr}
                      </button>
                    ))}
                  </div>

                  <div style={{ display: 'flex', gap: 5 }}>
                    <button
                      onClick={() =>
                        sendChatMessage(currentContact.id, '', {
                          locationLabel: currentStreet || t(DISTRICTS[currentDistrict].name, lang),
                        })
                      }
                      style={chipBtn}
                    >
                      <MapPin size={11} /> 分享定位
                    </button>
                    {photos[0] && (
                      <button
                        onClick={() =>
                          sendChatMessage(currentContact.id, '啱啱影咗呢張俾你睇', {
                            photoDataUrl: photos[0].dataUrl,
                          })
                        }
                        style={chipBtn}
                      >
                        <Camera size={11} /> 傳最新相片
                      </button>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      value={currentDraft}
                      onChange={(e) => handleDraftChange(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') sendChatMessage(currentContact.id, currentDraft);
                      }}
                      placeholder="輸入訊息（草稿存檔；刪清可觸發猶豫演出）..."
                      style={inputStyle}
                    />
                    <button
                      onClick={() => sendChatMessage(currentContact.id, currentDraft)}
                      style={{
                        padding: '0 12px',
                        borderRadius: 10,
                        border: 'none',
                        background: '#10b981',
                        color: '#fff',
                        cursor: 'pointer',
                      }}
                    >
                      <Send size={13} />
                    </button>
                  </div>
                </>
              )}

              {/* ---- CONTACTS & CALLS (M04) ---- */}
              {activeApp === 'calls' && (
                <>
                  {activeCall && activeCall.status !== 'incoming' && (
                    <div
                      style={{
                        padding: 13,
                        borderRadius: 16,
                        background: activeCall.status === 'tunnel_dropped' ? 'rgba(127,29,29,0.5)' : 'rgba(6, 78, 59, 0.55)',
                        border: '1px solid rgba(91, 232, 169, 0.4)',
                      }}
                    >
                      <div style={{ fontSize: 13, fontWeight: 600, color: '#a7f3d0' }}>
                        {contacts.find((c) => c.id === activeCall.contactId)?.name} ·{' '}
                        {activeCall.status === 'ringing'
                          ? '正在接通…'
                          : activeCall.status === 'voicemail'
                            ? '語音留言播放中'
                            : activeCall.status === 'tunnel_dropped'
                              ? '地鐵隧道訊號中斷（出站可重撥）'
                              : '通話中（環境聲已壓低）'}
                      </div>
                      <p style={{ fontSize: 11.5, color: '#e2e8f0', margin: '8px 0', lineHeight: 1.55 }}>
                        {contacts.find((c) => c.id === activeCall.contactId)?.voicemail}
                      </p>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {activeCall.status === 'connected' && (
                          <button onClick={simulateTunnelDrop} style={{ ...chipBtn, flex: 1, justifyContent: 'center' }}>
                            模擬進隧道斷線
                          </button>
                        )}
                        <button
                          onClick={hangupCall}
                          style={{
                            flex: 1,
                            padding: '7px',
                            borderRadius: 10,
                            border: 'none',
                            background: '#dc2626',
                            color: '#fff',
                            fontSize: 12,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 5,
                          }}
                        >
                          <PhoneOff size={13} /> 掛斷
                        </button>
                      </div>
                    </div>
                  )}

                  {contacts.map((c) => (
                    <div
                      key={c.id}
                      style={{
                        padding: '10px 11px',
                        borderRadius: 14,
                        background: 'rgba(255,255,255,0.04)',
                        border: '1px solid rgba(255,255,255,0.08)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                        <div
                          style={{
                            width: 34,
                            height: 34,
                            borderRadius: '50%',
                            background: c.avatarColor,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 700,
                            fontSize: 13,
                          }}
                        >
                          {c.name[0]}
                        </div>
                        <div>
                          <div style={{ fontSize: 12.5, fontWeight: 600 }}>{c.name}</div>
                          <div style={{ fontSize: 10, color: '#94a3b8' }}>{c.role}</div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 5 }}>
                        <button onClick={() => playVoicemail(c.id)} style={chipBtn}>留言</button>
                        <button onClick={() => startCall(c.id)} style={{ ...chipBtn, color: '#6ee7b7' }}>
                          <PhoneCall size={11} /> 致電
                        </button>
                      </div>
                    </div>
                  ))}
                  <button
                    onClick={() => triggerIncomingCall('miss_chan')}
                    style={{ ...chipBtn, justifyContent: 'center', padding: '8px', marginTop: 2 }}
                  >
                    <PhoneIncoming size={12} /> 觸發劇情來電預演（陳小姐）
                  </button>
                </>
              )}

              {/* ---- APPLE WALLET OCTOPUS & PASSES (N01-N07) ---- */}
              {activeApp === 'octopus' && (
                <>
                  {/* Realistic Octopus Card Face */}
                  <div
                    style={{
                      padding: 15,
                      borderRadius: 18,
                      background:
                        medium === 'mobile_octopus'
                          ? 'linear-gradient(135deg, #f59e0b 0%, #ea580c 52%, #7c2d12 100%)'
                          : medium === 'physical_card'
                            ? 'linear-gradient(135deg, #0ea5e9 0%, #1d4ed8 60%, #1e3a8a 100%)'
                            : 'linear-gradient(135deg, #475569 0%, #1e293b 100%)',
                      boxShadow: '0 12px 26px rgba(0,0,0,0.45)',
                      position: 'relative',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, color: 'rgba(255,255,255,0.88)' }}>
                      <span>{medium === 'mobile_octopus' ? '八達通 · 手機錢包' : medium === 'physical_card' ? '八達通 · 實體卡' : '港鐵單程票'}</span>
                      <span>{activeMtrTrip ? `閘內：${activeMtrTrip.entryStation}` : 'NFC 就緒'}</span>
                    </div>
                    <div style={{ fontSize: 30, fontWeight: 700, fontFamily: 'monospace', margin: '8px 0 10px', color: '#fff' }}>
                      HK$ {balance.toFixed(1)}
                    </div>
                    <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                      {(
                        [
                          { id: 'mobile_octopus', label: '手機八達通', disabled: isLegacy },
                          { id: 'physical_card', label: '實體卡', disabled: false },
                          { id: 'single_ticket', label: '單程票', disabled: false },
                        ] as { id: PaymentMedium; label: string; disabled: boolean }[]
                      ).map((m) => (
                        <button
                          key={m.id}
                          disabled={m.disabled}
                          onClick={() => setMedium(m.id)}
                          style={{
                            padding: '4px 9px',
                            borderRadius: 999,
                            fontSize: 10,
                            cursor: m.disabled ? 'not-allowed' : 'pointer',
                            opacity: m.disabled ? 0.38 : 1,
                            border: medium === m.id ? '1px solid #fff' : '1px solid rgba(255,255,255,0.28)',
                            background: medium === m.id ? 'rgba(0,0,0,0.36)' : 'rgba(0,0,0,0.16)',
                            color: '#fff',
                          }}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 6 }}>
                    <button onClick={() => topUpOctopus(100)} style={{ ...payActionBtn, flex: 1, color: '#6ee7b7' }}>
                      + 增值 HK$100
                    </button>
                    <button onClick={() => buyFriendSingleTicket('中環→尖沙咀')} style={{ ...payActionBtn, flex: 1 }}>
                      阿明代買單程票
                    </button>
                  </div>

                  {lastTapFeedback && (
                    <div
                      style={{
                        padding: '8px 10px',
                        borderRadius: 10,
                        fontSize: 11,
                        background: lastTapFeedback.ok ? 'rgba(6,78,59,0.52)' : 'rgba(127,29,29,0.52)',
                        border: lastTapFeedback.ok ? '1px solid rgba(52,211,153,0.45)' : '1px solid rgba(248,113,113,0.45)',
                        color: lastTapFeedback.ok ? '#a7f3d0' : '#fecaca',
                      }}
                    >
                      {lastTapFeedback.message}
                    </div>
                  )}

                  {/* Electronic Passes & Receipts (M08 / J03) */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                    <div style={{ fontSize: 11, color: '#94a3b8', display: 'flex', alignItems: 'center', gap: 4 }}>
                      <Ticket size={12} /> 電子票夾與收據（{walletPasses.length}）
                    </div>
                    {walletPasses.map((p) => (
                      <div
                        key={p.id}
                        style={{
                          padding: '8px 10px',
                          borderRadius: 10,
                          background: 'rgba(217,167,96,0.1)',
                          border: '1px solid rgba(217,167,96,0.3)',
                        }}
                      >
                        <div style={{ fontSize: 11.5, fontWeight: 600, color: '#fde68a' }}>{p.title}</div>
                        <div style={{ fontSize: 10, color: '#cbd5e1' }}>{p.subtitle}</div>
                        <div style={{ fontSize: 10, color: 'rgba(244,239,230,0.68)', marginTop: 2 }}>{p.detail}</div>
                      </div>
                    ))}
                  </div>

                  {/* Collapsible Manual Gate Simulator (keeps Wallet UI authentic; 3D gates also work in-world!) */}
                  <div style={{ borderRadius: 12, border: '1px solid rgba(255,255,255,0.08)', overflow: 'hidden' }}>
                    <button
                      onClick={() => setShowGateSim((v) => !v)}
                      style={{
                        width: '100%',
                        padding: '8px 10px',
                        background: 'rgba(255,255,255,0.04)',
                        border: 'none',
                        color: '#cbd5e1',
                        fontSize: 11,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      <span>實地閘機手動拍卡測試（走近3D閘機亦可按E）</span>
                      {showGateSim ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                    </button>
                    {showGateSim && (
                      <div style={{ padding: 8, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                        <button onClick={() => tapMtrGate('中環站', false)} style={payActionBtn}>港鐵入閘（中環）</button>
                        <button onClick={() => tapMtrGate('尖沙咀站', true, 10.5)} style={payActionBtn}>港鐵出閘 ($10.5)</button>
                        <button onClick={() => tapTramExit('畢打街電車站')} style={payActionBtn}>叮叮前門落車 ($3)</button>
                        <button onClick={() => tapBusFare('15號往山頂', 12.1, 2.0)} style={payActionBtn}>巴士分段回贈</button>
                        <button onClick={() => tapFerryOrOther('天星小輪', '七號上層閘口', 5.0)} style={payActionBtn}>天星上層 ($5.0)</button>
                        <button onClick={() => tapFerryOrOther('山頂纜車', '花園道檢票', 62.0)} style={payActionBtn}>山頂纜車 ($62)</button>
                        {activeMtrTrip && (
                          <button onClick={resetMtrGateAtCustomerService} style={{ ...payActionBtn, gridColumn: 'span 2', color: '#fde68a' }}>
                            港鐵客務中心重設閘機紀錄
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Ledger */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 11, color: '#94a3b8' }}>最近交易流水（{transactions.length} 筆）</span>
                    <button onClick={() => hkSoundscape.playOctopusBeep(true)} style={chipBtn}>試聽嘟聲</button>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                    {transactions.slice(0, 6).map((tx) => (
                      <div
                        key={tx.id}
                        style={{
                          padding: '7px 9px',
                          borderRadius: 9,
                          background: 'rgba(255,255,255,0.035)',
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: 11,
                        }}
                      >
                        <div>
                          <div style={{ color: '#f8fafc' }}>{tx.operator} · {tx.detail}</div>
                          <div style={{ fontSize: 9.5, color: '#94a3b8' }}>{tx.time} · 餘額 HK${tx.balanceAfter.toFixed(1)}</div>
                        </div>
                        <span style={{ fontFamily: 'monospace', color: tx.amount < 0 ? '#fca5a5' : '#6ee7b7' }}>
                          {tx.amount < 0 ? `-$${Math.abs(tx.amount).toFixed(1)}` : `+$${tx.amount.toFixed(1)}`}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {/* ---- HK MAPS & MOBILITY (M06) ---- */}
              {activeApp === 'go' && (
                <>
                  <div style={{ position: 'relative' }}>
                    <Search size={13} style={{ position: 'absolute', left: 10, top: 10, color: '#94a3b8' }} />
                    <input
                      value={mapQuery}
                      onChange={(e) => setMapQuery(e.target.value)}
                      placeholder="搜尋中環大廈、碼頭、港鐵口..."
                      style={{ ...inputStyle, width: '100%', paddingLeft: 30, boxSizing: 'border-box' }}
                    />
                  </div>
                  <div style={{ fontSize: 10.5, color: '#94a3b8' }}>
                    現時位置：{currentStreet || '中環'}（未開放分區已自動屏蔽）
                  </div>
                  {filteredSpots.map((spot) => {
                    const dist = Math.round(Math.hypot(spot.xz[0] - playerPosition[0], spot.xz[1] - playerPosition[2]));
                    const mins = Math.max(1, Math.round(dist / 84));
                    return (
                      <button
                        key={spot.name}
                        onClick={() => navigateFromPhone(spot.name, spot.xz)}
                        style={{
                          textAlign: 'left',
                          padding: '9px 11px',
                          borderRadius: 12,
                          background: 'rgba(255,255,255,0.045)',
                          border: '1px solid rgba(255,255,255,0.08)',
                          color: '#f8fafc',
                          cursor: 'pointer',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                        }}
                      >
                        <div>
                          <div style={{ fontSize: 12, fontWeight: 500 }}>{spot.name}</div>
                          <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 2 }}>{spot.sub}</div>
                        </div>
                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                          <div style={{ fontSize: 11, color: '#60a5fa', fontWeight: 600 }}>{mins} 分鐘</div>
                          <div style={{ fontSize: 9.5, color: '#94a3b8' }}>{dist}m</div>
                        </div>
                      </button>
                    );
                  })}
                </>
              )}

              {/* ---- ALBUM & TRUE DARKROOM FILM LOCK (M07) ---- */}
              {activeApp === 'album' && (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 11, color: '#94a3b8' }}>35mm 膠片須沖印後方可預覽原片</span>
                    <button onClick={() => setActiveVenueModal('camera_shop')} style={chipBtn}>
                      去老周暗房
                    </button>
                  </div>
                  {photos.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '44px 12px', fontSize: 12, color: '#94a3b8' }}>
                      尚未拍攝照片，按 C 鍵捕捉維港光影後會自動捲片到此。
                    </div>
                  ) : (
                    photos.map((p, idx) => {
                      const isFav = favoritePhotoIds.includes(p.id);
                      const isDev = developedPhotoIds.includes(p.id);
                      return (
                        <div
                          key={p.id}
                          style={{
                            borderRadius: 14,
                            overflow: 'hidden',
                            border: '1px solid rgba(255,255,255,0.12)',
                            background: 'rgba(255,255,255,0.03)',
                          }}
                        >
                          {isDev ? (
                            <img
                              src={p.dataUrl}
                              alt={p.id}
                              onClick={() => setLightboxPhotoUrl(p.dataUrl)}
                              style={{ width: '100%', aspectRatio: '16/9', objectFit: 'cover', display: 'block', cursor: 'zoom-in' }}
                            />
                          ) : (
                            /* True Darkroom Negative Lock (Task M07: Undeveloped film cannot be previewed early!) */
                            <div
                              style={{
                                width: '100%',
                                aspectRatio: '16/9',
                                background: 'repeating-linear-gradient(90deg, #1b1510 0 18px, #120d09 18px 22px)',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 6,
                                color: '#d9a760',
                              }}
                            >
                              <Film size={20} />
                              <div style={{ fontSize: 11.5, fontFamily: 'monospace' }}>
                                KODAK 500T · FRAME #{String(photos.length - idx).padStart(2, '0')}（未顯影底片）
                              </div>
                              <button
                                onClick={() => developFilmPhoto(p.id)}
                                style={{ ...chipBtn, background: 'rgba(217,167,96,0.22)', borderColor: '#d9a760', color: '#fde68a' }}
                              >
                                <Sparkles size={11} /> 立即暗房沖印顯影
                              </button>
                            </div>
                          )}
                          <div style={{ padding: '7px 10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ fontSize: 10, color: '#cbd5e1' }}>
                              {p.timeLabel} · {p.streetLabel || '中環'}
                            </span>
                            <div style={{ display: 'flex', gap: 5 }}>
                              <button onClick={() => toggleFavoritePhoto(p.id)} style={chipBtn}>
                                <Heart size={10} fill={isFav ? '#f43f5e' : 'none'} color={isFav ? '#f43f5e' : '#cbd5e1'} />
                              </button>
                              {isDev && (
                                <button onClick={() => setWallpaper(p.id)} style={chipBtn}>
                                  設為壁紙
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </>
              )}

              {/* ---- MUSIC / FLOATING CITY RADIO (M08) ---- */}
              {activeApp === 'music' && (
                <>
                  <div
                    style={{
                      padding: 16,
                      borderRadius: 18,
                      background: 'linear-gradient(145deg, rgba(190, 18, 60, 0.45), rgba(15, 23, 42, 0.85))',
                      border: '1px solid rgba(251, 113, 133, 0.35)',
                      textAlign: 'center',
                    }}
                  >
                    <div
                      style={{
                        width: 96,
                        height: 96,
                        margin: '4px auto 12px',
                        borderRadius: 16,
                        background: 'radial-gradient(circle at 30% 30%, #fb7185, #4c0519)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        boxShadow: '0 14px 28px rgba(0,0,0,0.45)',
                      }}
                    >
                      <Music size={38} color="#ffe4e6" />
                    </div>
                    <div style={{ fontSize: 14, fontWeight: 600 }}>{track.title}</div>
                    <div style={{ fontSize: 10.5, color: '#fda4af', marginTop: 3 }}>
                      {track.mood} · {track.duration}
                    </div>
                    <p style={{ fontSize: 11, color: 'rgba(255,241,242,0.82)', margin: '10px 0 14px', lineHeight: 1.55 }}>
                      {track.lyricHint}
                    </p>
                    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 14 }}>
                      <button onClick={() => stepMusicTrack(-1)} style={lockRoundBtn}>
                        <SkipBack size={15} color="#fff" />
                      </button>
                      <button
                        onClick={toggleMusicPlay}
                        style={{ ...lockRoundBtn, width: 46, height: 46, background: '#fb7185', borderColor: '#fda4af' }}
                      >
                        {musicPlaying ? <Pause size={18} color="#fff" /> : <Play size={18} color="#fff" />}
                      </button>
                      <button onClick={() => stepMusicTrack(1)} style={lockRoundBtn}>
                        <SkipForward size={15} color="#fff" />
                      </button>
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {RADIO_TRACKS.map((trk, idx) => (
                      <button
                        key={trk.id}
                        onClick={() => stepMusicTrack(idx - currentTrackIndex)}
                        style={{
                          textAlign: 'left',
                          padding: '9px 11px',
                          borderRadius: 12,
                          background: idx === currentTrackIndex ? 'rgba(251,113,133,0.16)' : 'rgba(255,255,255,0.04)',
                          border: idx === currentTrackIndex ? '1px solid rgba(251,113,133,0.45)' : '1px solid rgba(255,255,255,0.06)',
                          color: '#f8fafc',
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ fontSize: 12, fontWeight: 500 }}>{trk.title}</div>
                        <div style={{ fontSize: 10, color: '#94a3b8' }}>{trk.districtTag} · {trk.duration}</div>
                      </button>
                    ))}
                  </div>
                </>
              )}

              {/* ---- CALENDAR & DELETABLE MEMOS (M08) ---- */}
              {activeApp === 'daily' && (
                <>
                  <div style={{ fontSize: 11, color: '#fde68a', fontWeight: 600 }}>行事曆約會（點擊勾選或直達）</div>
                  {agenda.map((a) => (
                    <div
                      key={a.id}
                      style={{
                        padding: '9px 11px',
                        borderRadius: 12,
                        background: 'rgba(255,255,255,0.04)',
                        border: '1px solid rgba(255,255,255,0.08)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <div onClick={() => toggleAgendaDone(a.id)} style={{ cursor: 'pointer', opacity: a.done ? 0.5 : 1 }}>
                        <div style={{ fontSize: 10, color: '#fbbf24' }}>{a.dateLabel}</div>
                        <div style={{ fontSize: 12, textDecoration: a.done ? 'line-through' : 'none' }}>{a.title}</div>
                        <div style={{ fontSize: 10, color: '#94a3b8' }}>{a.location}</div>
                      </div>
                      <button onClick={() => navigateFromPhone(a.title, a.targetXZ)} style={chipBtn}>
                        <Navigation size={11} /> 導航
                      </button>
                    </div>
                  ))}

                  <div style={{ fontSize: 11, color: '#fde68a', fontWeight: 600, marginTop: 4 }}>備忘錄</div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      value={memoInput}
                      onChange={(e) => setMemoInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && memoInput.trim()) {
                          addMemo(memoInput);
                          setMemoInput('');
                        }
                      }}
                      placeholder="記低線索或取景位..."
                      style={inputStyle}
                    />
                    <button
                      onClick={() => {
                        if (!memoInput.trim()) return;
                        addMemo(memoInput);
                        setMemoInput('');
                      }}
                      style={{ ...chipBtn, background: 'rgba(217,167,96,0.2)', color: '#fde68a' }}
                    >
                      新增
                    </button>
                  </div>
                  {memos.map((m, idx) => (
                    <div
                      key={`${m}_${idx}`}
                      style={{
                        padding: '7px 10px',
                        borderRadius: 10,
                        background: 'rgba(255,255,255,0.035)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontSize: 11.5,
                      }}
                    >
                      <span>• {m}</span>
                      <button onClick={() => deleteMemo(idx)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }} title="刪除備忘">
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </>
              )}

              {/* ---- PHONE SETTINGS (Clean home for Era Switcher & Audio) ---- */}
              {activeApp === 'settings' && (
                <>
                  <div style={{ padding: 12, borderRadius: 14, background: 'rgba(255,255,255,0.04)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: '#fde68a' }}>劇情年代終端（M01）</div>
                    <div style={{ fontSize: 10.5, color: '#94a3b8' }}>
                      主線默認為 2026 現代智能手機；進入 1998/2003 回憶章時會自動切換。
                    </div>
                    {(Object.keys(ERA_LABELS) as DeviceEra[]).map((k) => (
                      <button
                        key={k}
                        onClick={() => setEra(k)}
                        style={{
                          textAlign: 'left',
                          padding: '8px 10px',
                          borderRadius: 10,
                          border: era === k ? '1px solid #f59e0b' : '1px solid rgba(255,255,255,0.1)',
                          background: era === k ? 'rgba(245,158,11,0.18)' : 'rgba(255,255,255,0.03)',
                          color: '#f8fafc',
                          fontSize: 11.5,
                          cursor: 'pointer',
                        }}
                      >
                        {ERA_LABELS[k]}
                      </button>
                    ))}
                  </div>

                  <div style={{ display: 'flex', gap: 8 }}>
                    <button onClick={toggleDnd} style={{ ...payActionBtn, flex: 1 }}>
                      <BellOff size={13} /> {doNotDisturb ? '關閉勿擾模式' : '開啟勿擾模式'}
                    </button>
                    <button onClick={toggleSoundMute} style={{ ...payActionBtn, flex: 1 }}>
                      {soundMuted ? <VolumeX size={13} /> : <Volume2 size={13} />} {soundMuted ? '取消靜音' : '靜音音景'}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* Home Indicator Pill */}
        <div
          onClick={() => (phoneLocked ? unlockPhone() : setActiveApp('home'))}
          title={phoneLocked ? '點擊解鎖' : '返回主畫面'}
          style={{
            padding: '7px 0 8px',
            display: 'flex',
            justifyContent: 'center',
            background: phoneLocked ? 'transparent' : 'rgba(5, 8, 15, 0.92)',
            cursor: 'pointer',
          }}
        >
          <div style={{ width: 112, height: 4, borderRadius: 999, background: 'rgba(255,255,255,0.38)' }} />
        </div>

        {/* Fullscreen Photo Lightbox inside Phone */}
        {lightboxPhotoUrl && (
          <div
            onClick={() => setLightboxPhotoUrl(null)}
            style={{
              position: 'absolute',
              inset: 0,
              zIndex: 20,
              background: 'rgba(0,0,0,0.92)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 14,
              cursor: 'zoom-out',
            }}
          >
            <img src={lightboxPhotoUrl} alt="preview" style={{ maxWidth: '100%', maxHeight: '85%', borderRadius: 10 }} />
          </div>
        )}
      </div>
    </div>
  );
};

const miniGlassBtn: React.CSSProperties = {
  width: 24,
  height: 24,
  borderRadius: 8,
  border: '1px solid rgba(255,255,255,0.14)',
  background: 'rgba(255,255,255,0.08)',
  color: '#f1f5f9',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
};

const lockRoundBtn: React.CSSProperties = {
  width: 38,
  height: 38,
  borderRadius: '50%',
  border: '1px solid rgba(255,255,255,0.2)',
  background: 'rgba(15,23,42,0.58)',
  backdropFilter: 'blur(12px)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
};

const dockBtn: React.CSSProperties = {
  width: 46,
  height: 46,
  borderRadius: 13,
  border: 'none',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
  boxShadow: '0 6px 14px rgba(0,0,0,0.38)',
};

const circleCallBtn: React.CSSProperties = {
  width: 30,
  height: 30,
  borderRadius: '50%',
  border: 'none',
  color: '#fff',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
};

const chipBtn: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
  padding: '4px 9px',
  borderRadius: 8,
  border: '1px solid rgba(255,255,255,0.14)',
  background: 'rgba(255,255,255,0.06)',
  color: '#e2e8f0',
  fontSize: 10.5,
  cursor: 'pointer',
};

const payActionBtn: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 5,
  padding: '8px 8px',
  borderRadius: 10,
  border: '1px solid rgba(255,255,255,0.14)',
  background: 'rgba(255,255,255,0.055)',
  color: '#f8fafc',
  fontSize: 11,
  cursor: 'pointer',
};

const inputStyle: React.CSSProperties = {
  flex: 1,
  padding: '8px 10px',
  borderRadius: 10,
  border: '1px solid rgba(255,255,255,0.14)',
  background: 'rgba(255,255,255,0.06)',
  color: '#f8fafc',
  fontSize: 12,
  outline: 'none',
};
