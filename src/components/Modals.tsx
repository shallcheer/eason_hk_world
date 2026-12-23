import React from 'react';
import {
  Camera,
  Check,
  Compass,
  Download,
  Film,
  FolderOpen,
  Save,
  Shuffle,
  Sliders,
  Trash2,
  X,
} from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { Language, t, UI_TEXT } from '../i18n/translations';
import { DISTRICTS, SPAWN_PRESETS } from '../data/worldData';

const ModalShell: React.FC<{
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  maxWidth?: number;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ title, subtitle, icon, maxWidth = 760, onClose, children }) => (
  <div
    style={{
      position: 'fixed',
      inset: 0,
      zIndex: 55,
      background: 'rgba(4, 7, 14, 0.78)',
      backdropFilter: 'blur(12px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 24,
    }}
    onClick={onClose}
  >
    <div
      className="hk-glass-strong"
      style={{
        width: '100%',
        maxWidth,
        maxHeight: '86vh',
        borderRadius: 16,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        borderColor: 'rgba(217, 167, 96, 0.28)',
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <div
        style={{
          padding: '18px 24px',
          borderBottom: '1px solid rgba(244, 239, 230, 0.1)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 9,
              background: 'rgba(217, 167, 96, 0.14)',
              border: '1px solid rgba(217, 167, 96, 0.35)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#f5c67a',
            }}
          >
            {icon}
          </div>
          <div>
            <h2
              style={{
                margin: 0,
                fontFamily: 'var(--font-serif)',
                fontSize: 20,
                fontWeight: 500,
                letterSpacing: '0.12em',
                color: '#f4efe6',
              }}
            >
              {title}
            </h2>
            {subtitle && (
              <p style={{ margin: '3px 0 0', fontSize: 12, color: 'rgba(244, 239, 230, 0.56)' }}>
                {subtitle}
              </p>
            )}
          </div>
        </div>
        <button
          onClick={onClose}
          style={{
            width: 34,
            height: 34,
            borderRadius: 9,
            border: '1px solid rgba(244, 239, 230, 0.14)',
            background: 'rgba(255, 255, 255, 0.04)',
            color: '#f4efe6',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <X size={16} />
        </button>
      </div>
      <div style={{ padding: 24, overflowY: 'auto' }}>{children}</div>
    </div>
  </div>
);

export const NewJourneyModal: React.FC = () => {
  const { settings, setModal, startNewJourney } = useGameStore();
  const lang = settings.language;

  return (
    <ModalShell
      title={t(UI_TEXT.spawn.title, lang)}
      subtitle={t(UI_TEXT.spawn.subtitle, lang)}
      icon={<Compass size={17} />}
      maxWidth={820}
      onClose={() => setModal('none')}
    >
      {/* Featured Random Fate Spawn Card */}
      <button
        onClick={() => startNewJourney()}
        style={{
          width: '100%',
          textAlign: 'left',
          borderRadius: 14,
          padding: '20px 22px',
          cursor: 'pointer',
          border: '1px solid rgba(217, 167, 96, 0.5)',
          background:
            'linear-gradient(115deg, rgba(217, 167, 96, 0.22) 0%, rgba(16, 48, 56, 0.45) 100%)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
          marginBottom: 22,
          color: '#f4efe6',
        }}
      >
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 9,
              fontFamily: 'var(--font-serif)',
              fontSize: 18,
              fontWeight: 600,
              letterSpacing: '0.12em',
              color: '#f8d493',
            }}
          >
            <Shuffle size={18} />
            <span>{t(UI_TEXT.spawn.randomBtn, lang)}</span>
          </div>
          <div style={{ fontSize: 12.5, color: 'rgba(244, 239, 230, 0.72)', marginTop: 6 }}>
            {t(UI_TEXT.spawn.randomHint, lang)}
          </div>
        </div>
        <span
          style={{
            padding: '7px 14px',
            borderRadius: 999,
            background: 'rgba(217, 167, 96, 0.24)',
            border: '1px solid rgba(217, 167, 96, 0.55)',
            fontSize: 12,
            letterSpacing: '0.1em',
            color: '#f8d493',
            whiteSpace: 'nowrap',
          }}
        >
          {t(UI_TEXT.menu.confirm, lang)} →
        </span>
      </button>

      {/* Manual Preset Selection */}
      <div
        style={{
          fontSize: 11.5,
          letterSpacing: '0.16em',
          color: 'rgba(244, 239, 230, 0.52)',
          marginBottom: 12,
          textTransform: 'uppercase',
        }}
      >
        {t(UI_TEXT.spawn.pickManual, lang)}
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: 12,
        }}
      >
        {SPAWN_PRESETS.map((preset) => {
          const d = DISTRICTS[preset.district];
          return (
            <button
              key={preset.id}
              onClick={() => startNewJourney(preset)}
              style={{
                textAlign: 'left',
                borderRadius: 12,
                padding: '15px 16px',
                cursor: 'pointer',
                background: 'rgba(255, 255, 255, 0.03)',
                border: '1px solid rgba(244, 239, 230, 0.12)',
                color: '#f4efe6',
                display: 'flex',
                flexDirection: 'column',
                gap: 7,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span
                  style={{
                    fontFamily: 'var(--font-serif)',
                    fontSize: 15.5,
                    fontWeight: 500,
                    letterSpacing: '0.08em',
                  }}
                >
                  {t(preset.title, lang)}
                </span>
                <span
                  style={{
                    fontSize: 10.5,
                    padding: '2px 8px',
                    borderRadius: 999,
                    background: 'rgba(217, 167, 96, 0.14)',
                    color: '#f5c67a',
                  }}
                >
                  {t(d.name, lang)}
                </span>
              </div>
              <p
                style={{
                  margin: 0,
                  fontSize: 12,
                  lineHeight: 1.55,
                  color: 'rgba(244, 239, 230, 0.64)',
                }}
              >
                {t(preset.flavor, lang)}
              </p>
              <div
                style={{
                  fontSize: 11,
                  color: 'rgba(124, 236, 213, 0.78)',
                  marginTop: 2,
                }}
              >
                {t(UI_TEXT.timeOfDay[preset.timeOfDay], lang)} · {t(UI_TEXT.weather[preset.weather], lang)}
              </div>
            </button>
          );
        })}
      </div>
    </ModalShell>
  );
};

export const SaveSlotsModal: React.FC = () => {
  const {
    screen,
    settings,
    saves,
    activeSlotId,
    setModal,
    loadSaveSlot,
    saveToSlot,
    deleteSaveSlot,
    showToast,
  } = useGameStore();
  const lang = settings.language;

  return (
    <ModalShell
      title={t(UI_TEXT.saves.title, lang)}
      icon={<FolderOpen size={17} />}
      maxWidth={660}
      onClose={() => setModal('none')}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {saves.map((slot, idx) => (
          <div
            key={idx}
            style={{
              borderRadius: 12,
              padding: '16px 18px',
              background:
                activeSlotId === idx && screen === 'playing'
                  ? 'rgba(217, 167, 96, 0.11)'
                  : 'rgba(255, 255, 255, 0.03)',
              border:
                activeSlotId === idx && screen === 'playing'
                  ? '1px solid rgba(217, 167, 96, 0.42)'
                  : '1px solid rgba(244, 239, 230, 0.12)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 16,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 10,
                  background: 'rgba(8, 13, 22, 0.75)',
                  border: '1px solid rgba(217, 167, 96, 0.3)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#f5c67a',
                  fontFamily: 'var(--font-display)',
                  fontSize: 15,
                }}
              >
                0{idx + 1}
              </div>
              <div>
                <div style={{ fontSize: 14.5, fontFamily: 'var(--font-serif)', letterSpacing: '0.08em' }}>
                  {slot
                    ? `${t(DISTRICTS[slot.district].name, lang)} · ${slot.spawnLabel}`
                    : `${t(UI_TEXT.saves.slot, lang)} 0${idx + 1} — ${t(UI_TEXT.saves.empty, lang)}`}
                </div>
                {slot && (
                  <div style={{ fontSize: 11.5, color: 'rgba(244, 239, 230, 0.56)', marginTop: 4 }}>
                    {t(UI_TEXT.timeOfDay[slot.timeOfDay], lang)} · {t(UI_TEXT.weather[slot.weather], lang)} · {slot.savedAt}
                  </div>
                )}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {screen === 'playing' && (
                <button
                  onClick={() => {
                    saveToSlot(idx);
                    showToast(t(UI_TEXT.saves.savedToast, lang));
                  }}
                  style={{
                    padding: '7px 12px',
                    borderRadius: 8,
                    border: '1px solid rgba(217, 167, 96, 0.45)',
                    background: 'rgba(217, 167, 96, 0.18)',
                    color: '#f8d493',
                    fontSize: 12,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  <Save size={13} />
                  {t(UI_TEXT.saves.saveNow, lang)}
                </button>
              )}
              {slot && (
                <>
                  <button
                    onClick={() => loadSaveSlot(idx)}
                    style={{
                      padding: '7px 13px',
                      borderRadius: 8,
                      border: '1px solid rgba(91, 200, 178, 0.4)',
                      background: 'rgba(91, 200, 178, 0.16)',
                      color: '#88f2dc',
                      fontSize: 12,
                      cursor: 'pointer',
                    }}
                  >
                    {t(UI_TEXT.saves.load, lang)}
                  </button>
                  <button
                    onClick={() => deleteSaveSlot(idx)}
                    title={t(UI_TEXT.saves.delete, lang)}
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 8,
                      border: '1px solid rgba(244, 114, 128, 0.3)',
                      background: 'rgba(244, 114, 128, 0.1)',
                      color: '#fca5a5',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    <Trash2 size={13} />
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
    </ModalShell>
  );
};

export const SettingsModal: React.FC = () => {
  const { settings, updateSettings, setModal } = useGameStore();
  const lang = settings.language;

  const langChoices: { code: Language; label: string }[] = [
    { code: 'zh-HK', label: '繁體中文（香港／粵語）' },
    { code: 'zh-CN', label: '简体中文' },
    { code: 'en', label: 'English' },
  ];

  const ToggleRow: React.FC<{ label: string; checked: boolean; onToggle: () => void }> = ({
    label,
    checked,
    onToggle,
  }) => (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '13px 0',
        borderBottom: '1px solid rgba(244, 239, 230, 0.08)',
      }}
    >
      <span style={{ fontSize: 13.5, letterSpacing: '0.05em', color: '#f4efe6' }}>{label}</span>
      <button
        onClick={onToggle}
        style={{
          minWidth: 74,
          padding: '6px 12px',
          borderRadius: 999,
          border: checked
            ? '1px solid rgba(217, 167, 96, 0.55)'
            : '1px solid rgba(244, 239, 230, 0.16)',
          background: checked ? 'rgba(217, 167, 96, 0.24)' : 'rgba(255, 255, 255, 0.04)',
          color: checked ? '#f8d493' : 'rgba(244, 239, 230, 0.55)',
          fontSize: 11.5,
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 5,
        }}
      >
        {checked && <Check size={12} />}
        <span>{checked ? t(UI_TEXT.settings.on, lang) : t(UI_TEXT.settings.off, lang)}</span>
      </button>
    </div>
  );

  return (
    <ModalShell
      title={t(UI_TEXT.settings.title, lang)}
      icon={<Sliders size={17} />}
      maxWidth={580}
      onClose={() => setModal('none')}
    >
      {/* Language */}
      <div style={{ marginBottom: 18 }}>
        <div style={{ fontSize: 12, color: 'rgba(244, 239, 230, 0.6)', marginBottom: 10 }}>
          {t(UI_TEXT.settings.language, lang)}
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {langChoices.map((item) => {
            const active = settings.language === item.code;
            return (
              <button
                key={item.code}
                onClick={() => updateSettings({ language: item.code })}
                style={{
                  padding: '8px 14px',
                  borderRadius: 9,
                  border: active
                    ? '1px solid rgba(217, 167, 96, 0.6)'
                    : '1px solid rgba(244, 239, 230, 0.14)',
                  background: active ? 'rgba(217, 167, 96, 0.22)' : 'rgba(255, 255, 255, 0.03)',
                  color: active ? '#f8d493' : 'rgba(244, 239, 230, 0.72)',
                  fontSize: 12.5,
                  cursor: 'pointer',
                }}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <ToggleRow
        label={t(UI_TEXT.settings.filmGrain, lang)}
        checked={settings.filmGrain}
        onToggle={() => updateSettings({ filmGrain: !settings.filmGrain })}
      />
      <ToggleRow
        label={t(UI_TEXT.settings.letterbox, lang)}
        checked={settings.letterbox}
        onToggle={() => updateSettings({ letterbox: !settings.letterbox })}
      />
      <ToggleRow
        label={t(UI_TEXT.settings.bloom, lang)}
        checked={settings.bloom}
        onToggle={() => updateSettings({ bloom: !settings.bloom })}
      />
      <ToggleRow
        label={lang === 'en' ? 'Reduce Camera Motion' : '減少鏡頭晃動（無障礙）'}
        checked={settings.reduceMotion}
        onToggle={() => updateSettings({ reduceMotion: !settings.reduceMotion })}
      />
      <ToggleRow
        label={lang === 'en' ? 'Large HUD Text' : '大字體介面提示（無障礙）'}
        checked={settings.largeText}
        onToggle={() => updateSettings({ largeText: !settings.largeText })}
      />
      <ToggleRow
        label={lang === 'en' ? 'Colorblind High-Contrast Waypoints' : '色弱高對比導航提示'}
        checked={settings.colorblindHints}
        onToggle={() => updateSettings({ colorblindHints: !settings.colorblindHints })}
      />
      <ToggleRow
        label={lang === 'en' ? 'Empty-City Mode (Hide Crowds & Traffic)' : '空城攝影模式（隱藏行人與車流）'}
        checked={settings.emptyCityMode}
        onToggle={() => updateSettings({ emptyCityMode: !settings.emptyCityMode })}
      />

      {/* Camera Sensitivity */}
      <div style={{ paddingTop: 16 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: 13,
            marginBottom: 8,
            color: '#f4efe6',
          }}
        >
          <span>{t(UI_TEXT.settings.sensitivity, lang)}</span>
          <span style={{ color: '#f5c67a', fontFamily: 'monospace' }}>
            {settings.cameraSensitivity.toFixed(1)}×
          </span>
        </div>
        <input
          type="range"
          min={0.4}
          max={2.0}
          step={0.1}
          value={settings.cameraSensitivity}
          onChange={(e) => updateSettings({ cameraSensitivity: parseFloat(e.target.value) })}
          style={{ width: '100%', accentColor: '#d9a760', cursor: 'pointer' }}
        />
      </div>

      {/* Task Q03: Data Sources & Open Map Attribution */}
      <div
        style={{
          marginTop: 18,
          paddingTop: 12,
          borderTop: '1px solid rgba(244, 239, 230, 0.08)',
          fontSize: 11,
          lineHeight: 1.6,
          color: 'rgba(244, 239, 230, 0.52)',
        }}
      >
        <div>數據來源（Q03）：© OpenStreetMap contributors (ODbL) · 香港地政總署 Lands Department Building & 5m DTM (EPSG:2326)</div>
      </div>
    </ModalShell>
  );
};

export const AlbumModal: React.FC = () => {
  const { settings, photos, setModal } = useGameStore();
  const lang = settings.language;

  // Task J10: Export photo storyboard & shot-list manifest (JSON with location, focal length, EV & timecode)
  const handleExportStoryboardManifest = () => {
    const manifest = photos.map((p, idx) => ({
      shotNo: idx + 1,
      id: p.id,
      district: p.district,
      location: p.streetLabel || DISTRICTS[p.district].name[lang],
      coordsXZ: p.coordsXZ,
      focalLengthMm: p.focalLengthMm ?? 35,
      exposureBiasEV: p.exposureBias ?? 0,
      timeLabel: p.timeLabel,
      season: p.season,
      weather: p.weather,
      timestamp: p.timestamp,
    }));
    const blob = new Blob([JSON.stringify({ project: 'Eason HK World', shots: manifest }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `eason_hk_storyboard_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <ModalShell
      title={`${t(UI_TEXT.album.title, lang)} (${photos.length})`}
      icon={<Camera size={17} />}
      maxWidth={880}
      onClose={() => setModal('none')}
    >
      {photos.length > 0 && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
          <button
            onClick={handleExportStoryboardManifest}
            style={{
              padding: '6px 12px',
              borderRadius: 8,
              border: '1px solid rgba(217, 167, 96, 0.45)',
              background: 'rgba(217, 167, 96, 0.16)',
              color: '#f8d493',
              fontSize: 11.5,
              cursor: 'pointer',
            }}
          >
            {lang === 'en' ? 'Export Shot-List Manifest (JSON)' : '導出分鏡場記清單 (JSON)'}
          </button>
        </div>
      )}
      {photos.length === 0 ? (
        <div
          style={{
            padding: '48px 20px',
            textAlign: 'center',
            color: 'rgba(244, 239, 230, 0.56)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <Film size={28} color="#d9a760" />
          <p style={{ margin: 0, fontSize: 13.5 }}>{t(UI_TEXT.album.empty, lang)}</p>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: 16,
          }}
        >
          {photos.map((photo) => (
            <div
              key={photo.id}
              style={{
                borderRadius: 12,
                overflow: 'hidden',
                background: 'rgba(8, 12, 20, 0.85)',
                border: '1px solid rgba(244, 239, 230, 0.14)',
              }}
            >
              <img
                src={photo.dataUrl}
                alt={photo.id}
                style={{ width: '100%', aspectRatio: '16 / 9', objectFit: 'cover', display: 'block' }}
              />
              <div
                style={{
                  padding: '10px 14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <div style={{ fontSize: 11.5, color: 'rgba(244, 239, 230, 0.78)' }}>
                  <div>
                    {photo.streetLabel || t(DISTRICTS[photo.district].name, lang)} · {photo.focalLengthMm ?? 35}mm
                  </div>
                  <div style={{ fontSize: 10.5, color: 'rgba(244, 239, 230, 0.45)', marginTop: 2 }}>
                    {photo.timeLabel} · {t(UI_TEXT.seasons[photo.season], lang)} · {t(UI_TEXT.weather[photo.weather], lang)}
                    {photo.coordsXZ ? ` · X${photo.coordsXZ[0]} Z${photo.coordsXZ[1]}` : ''}
                  </div>
                </div>
                <a
                  href={photo.dataUrl}
                  download={`eason_hk_${photo.id}.png`}
                  style={{
                    padding: '6px 10px',
                    borderRadius: 8,
                    border: '1px solid rgba(217, 167, 96, 0.4)',
                    background: 'rgba(217, 167, 96, 0.14)',
                    color: '#f8d493',
                    fontSize: 11.5,
                    textDecoration: 'none',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  <Download size={12} />
                  {t(UI_TEXT.album.download, lang)}
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </ModalShell>
  );
};
