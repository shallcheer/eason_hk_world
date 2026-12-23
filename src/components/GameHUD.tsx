import React from 'react';
import {
  BookOpen,
  Camera,
  Car,
  Clapperboard,
  Clock,
  Cloud,
  CloudFog,
  Droplets,
  CloudLightning,
  CloudRain,
  Compass,
  Eye,
  Film,
  Home,
  Images,
  Map as MapIcon,
  Moon,
  Save,
  Settings,
  SlidersHorizontal,
  Smartphone,
  Sun,
  Sunrise,
  Sunset,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { usePhonePayStore } from '../store/phonePayStore';
import { useStoryStore } from '../store/storyStore';
import { useDirectorStore } from '../store/directorStore';
import { CENTRAL_STORY_VENUES, WORLD_TRANSIT_GATES } from '../data/storyTimeline';
import { t, UI_TEXT } from '../i18n/translations';
import { DISTRICTS, TimeOfDay, WeatherType } from '../data/worldData';
import { formatDecimalHour, SeasonType } from '../scene/hkAstronomy';
import { GTAMinimap } from './GTAMinimap';

const SEASON_OPTIONS: { id: SeasonType; badge: string }[] = [
  { id: 'spring', badge: '春' },
  { id: 'summer', badge: '夏' },
  { id: 'autumn', badge: '秋' },
  { id: 'winter', badge: '冬' },
];

const WEATHER_OPTIONS: { id: WeatherType; icon: React.ReactNode }[] = [
  { id: 'clear', icon: <Cloud size={12} /> },
  { id: 'overcast', icon: <Cloud size={12} /> },
  { id: 'damp', icon: <Droplets size={12} /> },
  { id: 'mist', icon: <CloudFog size={12} /> },
  { id: 'rain', icon: <CloudRain size={12} /> },
  { id: 'storm', icon: <CloudLightning size={12} /> },
];

function getCompassLabel(yaw: number): { dir: string; isNorth: boolean; deg: number } {
  const forwardX = -Math.sin(yaw);
  const forwardZ = -Math.cos(yaw);
  let deg = (Math.atan2(forwardX, -forwardZ) * 180) / Math.PI;
  if (deg < 0) deg += 360;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const idx = Math.round(deg / 45) % 8;
  const isNorth = deg <= 40 || deg >= 320;
  return { dir: dirs[idx], isNorth, deg };
}

export const GameHUD: React.FC = () => {
  const {
    settings,
    currentDistrict,
    hourOfDay,
    liveTimeSync,
    season,
    hkDateString,
    solarInfo,
    weather,
    cameraMode,
    playerPosition,
    playerYaw,
    floorLayer,
    playerPosture,
    walkPace,
    nearbySeatLabel,
    nearbyLandmark,
    currentStreet,
    inspectedLandmark,
    photos,
    toastMessage,
    activeSlotId,
    setTimeOfDay,
    setHourOfDay,
    useLiveHongKongTime,
    setSeason,
    setWeather,
    cycleCameraMode,
    toggleCameraShoulder,
    updateSettings,
    setInspectedLandmark,
    requestPhotoCapture,
    openMap,
    setModal,
    saveToSlot,
    showToast,
    returnToTitle,
  } = useGameStore();

  const [showAtmoPanel, setShowAtmoPanel] = React.useState(false);
  const { phoneOpen, togglePhone, soundMuted, toggleSoundMute, balance, activeMtrTrip, tapMtrGate, tapFerryOrOther, tapTramExit, tapBusFare } = usePhonePayStore();
  const { nearbyVenueId, nearbyGateId, setActiveVenueModal, setRideModalOpen, rideModalOpen, storyClockActive, storyDateLabel } = useStoryStore();
  const { directorOpen, toggleDirector } = useDirectorStore();

  const lang = settings.language;
  const district = DISTRICTS[currentDistrict];
  const compass = getCompassLabel(playerYaw);
  const textScale = settings.largeText ? 1.15 : 1.0;

  const safeTop = settings.letterbox ? 52 : 20;
  const safeBottom = settings.letterbox ? 52 : 20;

  const timePresets: { id: TimeOfDay; icon: React.ReactNode; label: string }[] = [
    { id: 'dawn', icon: <Sunrise size={12} />, label: solarInfo.sunriseString },
    { id: 'afternoon', icon: <Sun size={12} />, label: '15:30' },
    { id: 'sunset', icon: <Sunset size={12} />, label: solarInfo.sunsetString },
    { id: 'night', icon: <Moon size={12} />, label: '20:30' },
  ];

  const handleQuickSave = () => {
    saveToSlot(activeSlotId);
    showToast(t(UI_TEXT.saves.savedToast, lang));
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 25,
        pointerEvents: 'none',
      }}
    >
      {/* 1st-Person 35mm Leica Viewfinder Overlay */}
      {cameraMode === 'first' && (
        <div
          style={{
            position: 'fixed',
            inset: settings.letterbox ? '52px 40px' : '24px 40px',
            pointerEvents: 'none',
          }}
        >
          {[
            { top: 0, left: 0, borderTop: '1.5px solid rgba(244,239,230,0.45)', borderLeft: '1.5px solid rgba(244,239,230,0.45)' },
            { top: 0, right: 0, borderTop: '1.5px solid rgba(244,239,230,0.45)', borderRight: '1.5px solid rgba(244,239,230,0.45)' },
            { bottom: 0, left: 0, borderBottom: '1.5px solid rgba(244,239,230,0.45)', borderLeft: '1.5px solid rgba(244,239,230,0.45)' },
            { bottom: 0, right: 0, borderBottom: '1.5px solid rgba(244,239,230,0.45)', borderRight: '1.5px solid rgba(244,239,230,0.45)' },
          ].map((corner, i) => (
            <div key={i} style={{ position: 'absolute', width: 24, height: 24, ...corner }} />
          ))}
          <div
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              width: 34,
              height: 34,
              borderRadius: '50%',
              border: '1px solid rgba(244, 239, 230, 0.35)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <div style={{ width: 12, height: 1, background: 'rgba(217,167,96,0.7)' }} />
          </div>
          <div
            style={{
              position: 'absolute',
              bottom: 54,
              right: 18,
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              pointerEvents: 'auto',
              fontFamily: 'monospace',
              fontSize: 11,
              letterSpacing: '0.14em',
              color: 'rgba(245, 198, 122, 0.86)',
            }}
          >
            <span>
              KODAK VISION3 500T · 35MM · {formatDecimalHour(hourOfDay)} HKT · EV{' '}
              {settings.exposureBias >= 0 ? `+${settings.exposureBias.toFixed(1)}` : settings.exposureBias.toFixed(1)}
            </span>
            <button
              onClick={() => updateSettings({ exposureBias: Math.max(-1.5, Math.round((settings.exposureBias - 0.3) * 10) / 10) })}
              className="hk-glass"
              style={{ padding: '2px 7px', borderRadius: 5, color: '#f8d493', cursor: 'pointer', fontSize: 11 }}
              title="降低曝光鎖 (EV-)"
            >
              -
            </button>
            <button
              onClick={() => updateSettings({ exposureBias: 0 })}
              className="hk-glass"
              style={{ padding: '2px 7px', borderRadius: 5, color: '#f4efe6', cursor: 'pointer', fontSize: 10 }}
              title="重設曝光鎖 (EV 0)"
            >
              AE
            </button>
            <button
              onClick={() => updateSettings({ exposureBias: Math.min(1.5, Math.round((settings.exposureBias + 0.3) * 10) / 10) })}
              className="hk-glass"
              style={{ padding: '2px 7px', borderRadius: 5, color: '#f8d493', cursor: 'pointer', fontSize: 11 }}
              title="提高曝光鎖 (EV+)"
            >
              +
            </button>
          </div>
        </div>
      )}

      {/* TOP BAR */}
      <div
        style={{
          position: 'fixed',
          top: safeTop,
          left: 24,
          right: 24,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: 14,
        }}
      >
        {/* Top-Left: District Identity + Live Hong Kong Date/Solar Ephemeris + Compass */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 7, pointerEvents: 'auto', flexShrink: 0 }}>
          <div
            className="hk-glass"
            style={{
              borderRadius: 12,
              padding: '10px 15px',
              display: 'flex',
              alignItems: 'center',
              gap: 13,
              whiteSpace: 'nowrap',
            }}
          >
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 8,
                background: 'rgba(217, 167, 96, 0.14)',
                border: '1px solid rgba(217, 167, 96, 0.38)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: 'var(--font-display)',
                fontSize: 15,
                color: '#f5c67a',
                fontWeight: 600,
              }}
            >
              {district.number}
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
                <span
                  style={{
                    fontFamily: 'var(--font-serif)',
                    fontSize: 15.5,
                    fontWeight: 600,
                    letterSpacing: '0.12em',
                    color: '#f4efe6',
                  }}
                >
                  {t(district.name, lang)}
                </span>
                <span style={{ fontSize: 11, fontFamily: 'monospace', color: '#f5c67a' }}>
                  {formatDecimalHour(hourOfDay)} HKT
                </span>
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: 'rgba(244, 239, 230, 0.62)',
                  letterSpacing: '0.04em',
                  marginTop: 2,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 7,
                }}
              >
                <span>{storyClockActive ? storyDateLabel : hkDateString}</span>
                <span>·</span>
                <span>{t(UI_TEXT.seasons[season], lang)}</span>
                <span>·</span>
                <span>{t(UI_TEXT.weather[weather], lang)}</span>
                <span>·</span>
                <span style={{ color: compass.isNorth ? '#f5c67a' : 'rgba(244,239,230,0.78)' }}>
                  <Compass size={11} style={{ display: 'inline', verticalAlign: '-1px', marginRight: 3 }} />
                  {compass.dir} {Math.round(compass.deg)}°
                </span>
                <span>·</span>
                <span style={{ color: floorLayer === 'bridge' ? '#2dd4bf' : 'rgba(244,239,230,0.72)' }}>
                  {floorLayer === 'bridge'
                    ? lang === 'en'
                      ? 'L2 Footbridge'
                      : 'L2 天橋連廊'
                    : lang === 'en'
                      ? 'L1 Street'
                      : 'L1 地面'}
                </span>
                <span>·</span>
                <span>{walkPace === 'slow' ? '1.0m/s' : walkPace === 'brisk' ? '1.9m/s' : '1.4m/s'}</span>
              </div>
            </div>
          </div>

          {/* Real Today's Hong Kong Sunrise / Sunset Astronomical Bar */}
          <div
            className="hk-glass"
            style={{
              borderRadius: 999,
              padding: '4px 12px',
              fontSize: 11,
              color: 'rgba(244, 239, 230, 0.72)',
              width: 'fit-content',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              whiteSpace: 'nowrap',
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#f8c382' }}>
              <Sunrise size={12} />
              {t(UI_TEXT.hud.sunrise, lang)} {solarInfo.sunriseString}
            </span>
            <span style={{ opacity: 0.35 }}>|</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#f59e8b' }}>
              <Sunset size={12} />
              {t(UI_TEXT.hud.sunset, lang)} {solarInfo.sunsetString}
            </span>
          </div>

          {/* Facing North Kowloon Skyline Indicator (only near waterfront, never deep inside Pedder/Chater!) */}
          {compass.isNorth && playerPosition[2] < -310 && (
            <div
              className="hk-glass"
              style={{
                borderRadius: 999,
                padding: '4px 12px',
                fontSize: 11,
                color: '#f5c67a',
                borderColor: 'rgba(217, 167, 96, 0.36)',
                width: 'fit-content',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                whiteSpace: 'nowrap',
              }}
            >
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: '#f5c67a',
                  boxShadow: '0 0 8px #f5c67a',
                }}
              />
              {t(UI_TEXT.hud.lookingNorth, lang)}
            </div>
          )}

          {/* Nearby Real Central Street & Landmark Badge */}
          {(currentStreet || nearbyLandmark) && (
            <div
              className="hk-glass-strong"
              style={{
                borderRadius: 9,
                padding: '6px 13px',
                fontSize: 12,
                color: '#e8f5ee',
                borderColor: 'rgba(91, 232, 169, 0.42)',
                width: 'fit-content',
                display: 'flex',
                alignItems: 'center',
                gap: 7,
                whiteSpace: 'nowrap',
              }}
            >
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: '#5be8a9',
                  boxShadow: '0 0 9px #5be8a9',
                }}
              />
              <span>
                {currentStreet ? `${currentStreet}` : ''}
                {currentStreet && nearbyLandmark ? ' · ' : ''}
                {nearbyLandmark || ''}
              </span>
            </div>
          )}
        </div>

        {/* Top-Right: Actions + 4 Seasons + Live HK Time & 24h Solar Scrubber + Weather */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-end',
            gap: 6,
            pointerEvents: 'auto',
          }}
        >
          {/* Row 1: Compact Action Toolbar (Task L01: Weather/Time collapsed by default to keep Clock Tower unobstructed!) */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            <HudButton
              accent
              icon={<MapIcon size={13} />}
              label={t(UI_TEXT.hud.mapBtn, lang)}
              onClick={() => openMap('district')}
            />
            <HudButton
              icon={<Eye size={13} />}
              label={t(UI_TEXT.hud.viewModes[cameraMode], lang)}
              onClick={cycleCameraMode}
            />
            <HudButton
              icon={<Camera size={13} />}
              label={t(UI_TEXT.hud.photoBtn, lang)}
              onClick={requestPhotoCapture}
            />
            <HudButton
              icon={<SlidersHorizontal size={13} />}
              label={lang === 'en' ? 'Sky' : '天色'}
              accent={showAtmoPanel}
              onClick={() => setShowAtmoPanel((v) => !v)}
            />
            <HudButton
              icon={<Smartphone size={13} />}
              accent={phoneOpen}
              label={lang === 'en' ? `Phone [P]` : `手機 [P] · $${Math.round(balance)}`}
              onClick={() => togglePhone()}
            />
            <HudButton
              icon={<Car size={13} />}
              accent={rideModalOpen}
              label={lang === 'en' ? 'Ride [T]' : '截車 [T]'}
              onClick={() => setRideModalOpen(!rideModalOpen)}
            />
            <HudButton
              icon={<BookOpen size={13} />}
              accent={storyClockActive}
              label={lang === 'en' ? 'Story [J]' : '劇情 [J]'}
              onClick={() => setActiveVenueModal('story_hub')}
            />
            <HudButton
              icon={<Clapperboard size={13} />}
              accent={directorOpen}
              label={lang === 'en' ? 'Director [O]' : '導演 [O]'}
              onClick={() => toggleDirector()}
            />
            <HudButton
              icon={<Images size={13} />}
              label={`${t(UI_TEXT.hud.albumBtn, lang)}${photos.length > 0 ? ` (${photos.length})` : ''}`}
              onClick={() => setModal('album')}
            />
            <HudButton icon={<Save size={13} />} label={t(UI_TEXT.hud.saveBtn, lang)} onClick={handleQuickSave} />
            <HudIconButton
              title={soundMuted ? '開啟香港環境聲' : '靜音環境聲'}
              onClick={toggleSoundMute}
            >
              {soundMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
            </HudIconButton>
            <HudIconButton
              title={lang === 'en' ? 'Switch Shoulder [Q]' : '切換左右肩鏡頭 [Q]'}
              onClick={toggleCameraShoulder}
            >
              <span style={{ fontSize: 10, fontFamily: 'monospace' }}>{settings.cameraShoulder === 1 ? 'R' : 'L'}</span>
            </HudIconButton>
            <HudIconButton title={t(UI_TEXT.menu.settings, lang)} onClick={() => setModal('settings')}>
              <Settings size={14} />
            </HudIconButton>
            <HudIconButton title={t(UI_TEXT.menu.backToTitle, lang)} onClick={returnToTitle}>
              <Home size={14} />
            </HudIconButton>
          </div>

          {/* Collapsible Row 2 & Row 3: Four Seasons + Weather + 24h Solar Scrubber (Task L01) */}
          {showAtmoPanel && (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                <div
                  className="hk-glass"
                  style={{ borderRadius: 999, padding: '3px 4px', display: 'flex', alignItems: 'center', gap: 2 }}
                >
                  {SEASON_OPTIONS.map((s) => {
                    const active = season === s.id;
                    return (
                      <button
                        key={s.id}
                        onClick={() => setSeason(s.id)}
                        title={t(UI_TEXT.seasons[s.id], lang)}
                        style={{
                          border: 'none',
                          borderRadius: 999,
                          padding: '3px 9px',
                          fontSize: 11,
                          cursor: 'pointer',
                          fontFamily: 'var(--font-serif)',
                          background: active ? 'rgba(217, 167, 96, 0.3)' : 'transparent',
                          color: active ? '#f8d493' : 'rgba(244, 239, 230, 0.6)',
                        }}
                      >
                        {lang === 'en' ? t(UI_TEXT.seasons[s.id], lang) : s.badge}
                      </button>
                    );
                  })}
                </div>

                <div
                  className="hk-glass"
                  style={{ borderRadius: 999, padding: '3px 4px', display: 'flex', alignItems: 'center', gap: 2 }}
                >
                  {WEATHER_OPTIONS.map((opt) => {
                    const active = weather === opt.id;
                    return (
                      <button
                        key={opt.id}
                        onClick={() => setWeather(opt.id)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 4,
                          border: 'none',
                          borderRadius: 999,
                          padding: '3px 8px',
                          fontSize: 11,
                          cursor: 'pointer',
                          background: active ? 'rgba(91, 200, 178, 0.25)' : 'transparent',
                          color: active ? '#7cecd5' : 'rgba(244, 239, 230, 0.62)',
                        }}
                      >
                        {opt.icon}
                        <span>{t(UI_TEXT.weather[opt.id], lang)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div
                className="hk-glass"
                style={{
                  borderRadius: 999,
                  padding: '4px 10px 4px 5px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <button
                  onClick={useLiveHongKongTime}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                    border: 'none',
                    borderRadius: 999,
                    padding: '3px 9px',
                    fontSize: 11,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                    background: liveTimeSync ? 'rgba(91, 232, 169, 0.24)' : 'rgba(255,255,255,0.04)',
                    color: liveTimeSync ? '#7ef3c0' : 'rgba(244, 239, 230, 0.68)',
                  }}
                >
                  <Clock size={11} />
                  <span>{t(UI_TEXT.hud.liveHKTime, lang)}</span>
                </button>

                {timePresets.map((tp) => (
                  <button
                    key={tp.id}
                    onClick={() => setTimeOfDay(tp.id)}
                    title={t(UI_TEXT.timeOfDay[tp.id], lang)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 3,
                      border: 'none',
                      borderRadius: 999,
                      padding: '3px 7px',
                      fontSize: 10.5,
                      cursor: 'pointer',
                      background: 'transparent',
                      color: 'rgba(244, 239, 230, 0.72)',
                    }}
                  >
                    {tp.icon}
                    <span>{tp.label}</span>
                  </button>
                ))}

                <input
                  type="range"
                  min={0}
                  max={23.95}
                  step={0.08}
                  value={hourOfDay}
                  onChange={(e) => setHourOfDay(parseFloat(e.target.value))}
                  aria-label="Hong Kong 24h Solar Clock"
                  style={{ width: 92, accentColor: '#d9a760', cursor: 'pointer' }}
                />
              </div>
            </>
          )}
        </div>
      </div>

      {/* BOTTOM-LEFT: Real GTA V Tactical GIS Radar Minimap */}
      <div
        style={{
          position: 'fixed',
          bottom: safeBottom,
          left: 24,
          pointerEvents: 'auto',
        }}
      >
        <GTAMinimap />
      </div>

      {/* BOTTOM-CENTER: Interactive Sit Prompt, Toast & Controls Hint */}
      <div
        style={{
          position: 'fixed',
          bottom: safeBottom,
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 8,
          maxWidth: '72vw',
        }}
      >
        {(nearbySeatLabel || playerPosture === 'sit') && (
          <div
            className="hk-glass-strong"
            style={{
              borderRadius: 999,
              padding: '6px 16px',
              fontSize: 12,
              letterSpacing: '0.07em',
              color: '#a7f3d0',
              borderColor: 'rgba(91, 232, 169, 0.48)',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <span
              style={{
                padding: '1px 6px',
                borderRadius: 4,
                background: 'rgba(91, 232, 169, 0.22)',
                border: '1px solid rgba(91, 232, 169, 0.5)',
                fontFamily: 'monospace',
                fontSize: 11,
                fontWeight: 700,
              }}
            >
              E
            </span>
            <span>
              {playerPosture === 'sit'
                ? lang === 'en'
                  ? 'Stand Up (E / Space / WASD)'
                  : '起身繼續漫步（按 E / 空格 / 方向鍵）'
                : lang === 'en'
                  ? `Sit on ${nearbySeatLabel}`
                  : `坐下歇息 · ${nearbySeatLabel}`}
            </span>
          </div>
        )}

        {!nearbySeatLabel && playerPosture !== 'sit' && nearbyVenueId && (() => {
          const venue = CENTRAL_STORY_VENUES.find((v) => v.id === nearbyVenueId);
          if (!venue) return null;
          return (
            <button
              onClick={() => setActiveVenueModal(venue.id)}
              className="hk-glass-strong"
              style={{
                borderRadius: 999,
                padding: '7px 16px',
                fontSize: 12,
                color: '#fde68a',
                borderColor: 'rgba(217, 167, 96, 0.55)',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                pointerEvents: 'auto',
                cursor: 'pointer',
              }}
            >
              <span style={{ padding: '1px 6px', borderRadius: 4, background: 'rgba(217,167,96,0.28)', fontFamily: 'monospace', fontWeight: 700 }}>E</span>
              <span>進入劇情點 · {venue.title}</span>
            </button>
          );
        })()}

        {!nearbySeatLabel && playerPosture !== 'sit' && !nearbyVenueId && nearbyGateId && (() => {
          const gate = WORLD_TRANSIT_GATES.find((g) => g.id === nearbyGateId);
          if (!gate) return null;
          const handleGateTap = () => {
            let res: { ok: boolean; message: string };
            if (gate.kind === 'mtr_entry') {
              res = activeMtrTrip ? tapMtrGate(gate.station, true, gate.fare) : tapMtrGate(gate.station, false);
            } else if (gate.kind === 'ferry') {
              res = tapFerryOrOther('天星小輪', '七號上層閘口', gate.fare);
            } else if (gate.kind === 'tram') {
              res = tapTramExit(gate.station);
            } else {
              res = tapBusFare(gate.station, gate.fare, 2.0);
            }
            showToast(res.message);
          };
          return (
            <button
              onClick={handleGateTap}
              className="hk-glass-strong"
              style={{
                borderRadius: 999,
                padding: '7px 16px',
                fontSize: 12,
                color: '#7ef3c0',
                borderColor: 'rgba(91, 232, 169, 0.52)',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                pointerEvents: 'auto',
                cursor: 'pointer',
              }}
            >
              <span style={{ padding: '1px 6px', borderRadius: 4, background: 'rgba(91,232,169,0.24)', fontFamily: 'monospace', fontWeight: 700 }}>E</span>
              <span>拍八達通 · {gate.label}</span>
            </button>
          );
        })()}

        {toastMessage && (
          <div
            className="hk-glass-strong"
            style={{
              borderRadius: 999,
              padding: '7px 17px',
              fontSize: 12.5,
              letterSpacing: '0.08em',
              color: '#f8d493',
              borderColor: 'rgba(217, 167, 96, 0.45)',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <Film size={13} />
            <span>{toastMessage}</span>
          </div>
        )}

        <div
          className="hk-glass"
          style={{
            borderRadius: 999,
            padding: '5px 15px',
            fontSize: 11 * textScale,
            color: 'rgba(244, 239, 230, 0.64)',
            letterSpacing: '0.05em',
            whiteSpace: 'nowrap',
          }}
        >
          {t(UI_TEXT.hud.controlsHint, lang)} · Q 換肩 · Z 步速 · 點擊樓宇查資料
        </div>
      </div>

      {/* BOTTOM-RIGHT: Task A08 3D Raycast Landmark Info Card (opens on click, ESC/X closes cleanly) */}
      {inspectedLandmark && (
        <div
          className="hk-glass-strong"
          style={{
            position: 'fixed',
            bottom: safeBottom,
            right: 24,
            width: 316,
            borderRadius: 12,
            padding: '14px 16px',
            borderColor: 'rgba(217, 167, 96, 0.48)',
            pointerEvents: 'auto',
            boxShadow: '0 18px 44px rgba(0, 0, 0, 0.65)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
            <div>
              <div style={{ fontFamily: 'var(--font-serif)', fontSize: 15.5 * textScale, color: '#f8d493', fontWeight: 600 }}>
                {lang === 'en' ? inspectedLandmark.nameEn : inspectedLandmark.nameZh}
              </div>
              <div style={{ fontSize: 11 * textScale, color: 'rgba(244,239,230,0.62)', marginTop: 2 }}>
                {lang === 'en' ? inspectedLandmark.nameZh : inspectedLandmark.nameEn}
                {inspectedLandmark.heightMeters ? ` · ${inspectedLandmark.heightMeters}m` : ''}
              </div>
            </div>
            <button
              onClick={() => setInspectedLandmark(null)}
              title="關閉 [ESC]"
              style={{
                border: '1px solid rgba(244,239,230,0.16)',
                background: 'rgba(255,255,255,0.06)',
                color: '#f4efe6',
                borderRadius: 6,
                width: 24,
                height: 24,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              <X size={13} />
            </button>
          </div>
          <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 5, fontSize: 11.5 * textScale, lineHeight: 1.5, color: 'rgba(244,239,230,0.82)' }}>
            <div><span style={{ color: '#9da6b5' }}>用途：</span>{inspectedLandmark.usage}</div>
            <div><span style={{ color: '#9da6b5' }}>年代：</span>{inspectedLandmark.era}</div>
            <div><span style={{ color: '#9da6b5' }}>取景：</span>{inspectedLandmark.photoTip}</div>
            <div style={{ fontSize: 10, color: 'rgba(244,239,230,0.48)', marginTop: 3 }}>
              來源：{inspectedLandmark.source}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface HudButtonProps {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  accent?: boolean;
}

const HudButton: React.FC<HudButtonProps> = ({ icon, label, onClick, accent }) => (
  <button
    onClick={onClick}
    className="hk-glass"
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: 5,
      padding: '6px 11px',
      borderRadius: 8,
      cursor: 'pointer',
      fontSize: 11.5,
      letterSpacing: '0.04em',
      color: accent ? '#f8d493' : '#f4efe6',
      borderColor: accent ? 'rgba(217, 167, 96, 0.48)' : 'rgba(244, 239, 230, 0.14)',
      background: accent ? 'rgba(217, 167, 96, 0.16)' : undefined,
    }}
  >
    {icon}
    <span>{label}</span>
  </button>
);

const HudIconButton: React.FC<{
  title: string;
  onClick: () => void;
  children: React.ReactNode;
}> = ({ title, onClick, children }) => (
  <button
    onClick={onClick}
    title={title}
    className="hk-glass"
    style={{
      width: 31,
      height: 31,
      borderRadius: 8,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      color: 'rgba(244, 239, 230, 0.8)',
      cursor: 'pointer',
    }}
  >
    {children}
  </button>
);
