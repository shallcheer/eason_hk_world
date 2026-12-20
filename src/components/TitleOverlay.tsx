import React from 'react';
import { Compass, Film, FolderOpen, Settings, Sparkles } from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { Language, t, UI_TEXT } from '../i18n/translations';
import { TimeOfDay, WeatherType } from '../data/worldData';
import { formatDecimalHour, SeasonType } from '../scene/hkAstronomy';

const LANGS: { code: Language; label: string }[] = [
  { code: 'zh-HK', label: '繁體' },
  { code: 'zh-CN', label: '简体' },
  { code: 'en', label: 'EN' },
];

export const TitleOverlay: React.FC = () => {
  const {
    settings,
    saves,
    timeOfDay,
    hourOfDay,
    season,
    hkDateString,
    solarInfo,
    weather,
    updateSettings,
    setModal,
    continueLatestSave,
    setTimeOfDay,
    setSeason,
    setWeather,
  } = useGameStore();
  const lang = settings.language;
  const hasAnySave = saves.some((s) => s !== null);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 30,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: settings.letterbox ? '68px 56px' : '40px 56px',
        pointerEvents: 'none',
        background:
          'linear-gradient(90deg, rgba(4,7,14,0.82) 0%, rgba(4,7,14,0.38) 44%, rgba(4,7,14,0.08) 100%)',
      }}
    >
      {/* Top Bar: Film Reel Stamp & Language + Cover Atmosphere Switcher */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          pointerEvents: 'auto',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            fontSize: 11,
            letterSpacing: '0.24em',
            color: 'rgba(244, 239, 230, 0.65)',
            textTransform: 'uppercase',
          }}
        >
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: '50%',
              background: '#d9a760',
              boxShadow: '0 0 12px #d9a760',
            }}
          />
          <span>
            VICTORIA HARBOUR · {hkDateString} {formatDecimalHour(hourOfDay)} HKT · {t(UI_TEXT.hud.sunrise, lang)}{' '}
            {solarInfo.sunriseString} / {t(UI_TEXT.hud.sunset, lang)} {solarInfo.sunsetString}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {/* Quick Cover Season + Time/Weather Preview */}
          <div
            className="hk-glass"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 3,
              padding: '4px 6px',
              borderRadius: 999,
            }}
          >
            {(['spring', 'summer', 'autumn', 'winter'] as SeasonType[]).map((s) => (
              <button
                key={s}
                onClick={() => setSeason(s)}
                style={{
                  border: 'none',
                  cursor: 'pointer',
                  padding: '4px 8px',
                  borderRadius: 999,
                  fontSize: 11,
                  background: season === s ? 'rgba(217,167,96,0.28)' : 'transparent',
                  color: season === s ? '#f6d89e' : 'rgba(244,239,230,0.58)',
                }}
              >
                {lang === 'en' ? s.slice(0, 3).toUpperCase() : t(UI_TEXT.seasons[s], lang).slice(0, 1)}
              </button>
            ))}
            <span style={{ width: 1, height: 12, background: 'rgba(255,255,255,0.14)', margin: '0 2px' }} />
            {(['sunset', 'night', 'dawn'] as TimeOfDay[]).map((tod) => (
              <button
                key={tod}
                onClick={() => setTimeOfDay(tod)}
                style={{
                  border: 'none',
                  cursor: 'pointer',
                  padding: '4px 10px',
                  borderRadius: 999,
                  fontSize: 11,
                  background: timeOfDay === tod ? 'rgba(217,167,96,0.24)' : 'transparent',
                  color: timeOfDay === tod ? '#f4d399' : 'rgba(244,239,230,0.62)',
                  transition: 'all 0.2s',
                }}
              >
                {t(UI_TEXT.timeOfDay[tod], lang).split(' ')[1] || t(UI_TEXT.timeOfDay[tod], lang)}
              </button>
            ))}
            <span style={{ width: 1, height: 12, background: 'rgba(255,255,255,0.14)', margin: '0 2px' }} />
            {(['clear', 'rain'] as WeatherType[]).map((w) => (
              <button
                key={w}
                onClick={() => setWeather(w)}
                style={{
                  border: 'none',
                  cursor: 'pointer',
                  padding: '4px 10px',
                  borderRadius: 999,
                  fontSize: 11,
                  background: weather === w ? 'rgba(45,212,191,0.22)' : 'transparent',
                  color: weather === w ? '#7df0df' : 'rgba(244,239,230,0.62)',
                  transition: 'all 0.2s',
                }}
              >
                {t(UI_TEXT.weather[w], lang)}
              </button>
            ))}
          </div>

          {/* Language Switcher */}
          <div
            className="hk-glass"
            style={{
              display: 'flex',
              padding: 3,
              borderRadius: 999,
              gap: 2,
            }}
          >
            {LANGS.map((item) => (
              <button
                key={item.code}
                onClick={() => updateSettings({ language: item.code })}
                style={{
                  border: 'none',
                  cursor: 'pointer',
                  padding: '4px 11px',
                  borderRadius: 999,
                  fontSize: 11,
                  fontWeight: settings.language === item.code ? 600 : 400,
                  background:
                    settings.language === item.code ? 'rgba(244,239,230,0.92)' : 'transparent',
                  color: settings.language === item.code ? '#080c14' : 'rgba(244,239,230,0.72)',
                  transition: 'all 0.2s',
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Editorial Title & Vertical Cinema Menu */}
      <div
        className="animate-fade-slow"
        style={{
          maxWidth: 520,
          pointerEvents: 'auto',
          marginTop: 'auto',
          marginBottom: 'auto',
        }}
      >
        <div
          style={{
            fontSize: 11,
            letterSpacing: '0.32em',
            color: '#d9a760',
            marginBottom: 14,
            fontWeight: 500,
          }}
        >
          {t(UI_TEXT.gameSubtitle, lang)}
        </div>

        <h1
          className="font-serif-hk"
          style={{
            fontSize: lang === 'en' ? 54 : 68,
            fontWeight: 500,
            letterSpacing: lang === 'en' ? '0.08em' : '0.24em',
            lineHeight: 1.08,
            color: '#f8f4ec',
            textShadow: '0 8px 36px rgba(0, 0, 0, 0.72)',
            marginBottom: 18,
          }}
        >
          {t(UI_TEXT.gameTitle, lang)}
        </h1>

        <div
          style={{
            width: 72,
            height: 1,
            background: 'linear-gradient(90deg, #d9a760, transparent)',
            marginBottom: 18,
          }}
        />

        <p
          className="font-serif-hk"
          style={{
            fontSize: 14,
            lineHeight: 1.75,
            color: 'rgba(244, 239, 230, 0.78)',
            marginBottom: 38,
            maxWidth: 440,
          }}
        >
          {t(UI_TEXT.tagline, lang)}
        </p>

        {/* Vertical Minimalist Cinema Menu */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, width: 276 }}>
          {hasAnySave && (
            <MenuButton
              primary
              icon={<Sparkles size={15} />}
              label={t(UI_TEXT.menu.continue, lang)}
              onClick={continueLatestSave}
            />
          )}
          <MenuButton
            primary={!hasAnySave}
            icon={<Compass size={15} />}
            label={t(UI_TEXT.menu.newJourney, lang)}
            onClick={() => setModal('new_journey')}
          />
          <MenuButton
            icon={<FolderOpen size={15} />}
            label={t(UI_TEXT.menu.saves, lang)}
            onClick={() => setModal('saves')}
          />
          <MenuButton
            icon={<Settings size={15} />}
            label={t(UI_TEXT.menu.settings, lang)}
            onClick={() => setModal('settings')}
          />
        </div>
      </div>

      {/* Bottom Film Strip Credits */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontSize: 11,
          letterSpacing: '0.18em',
          color: 'rgba(244, 239, 230, 0.48)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Film size={13} color="#d9a760" />
          <span>KODAK VISION3 500T · REAL-TIME 3D HARBOUR ENGINE</span>
        </div>
        <span>30 SONGS CANTO-UNIVERSE · v0.2 · CENTRAL</span>
      </div>
    </div>
  );
};

interface MenuButtonProps {
  label: string;
  icon: React.ReactNode;
  primary?: boolean;
  onClick: () => void;
}

const MenuButton: React.FC<MenuButtonProps> = ({ label, icon, primary, onClick }) => {
  const [hovered, setHovered] = React.useState(false);

  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '13px 20px',
        cursor: 'pointer',
        borderRadius: 4,
        border: primary
          ? '1px solid rgba(217, 167, 96, 0.72)'
          : '1px solid rgba(244, 239, 230, 0.16)',
        background: primary
          ? hovered
            ? 'rgba(217, 167, 96, 0.28)'
            : 'rgba(217, 167, 96, 0.14)'
          : hovered
            ? 'rgba(244, 239, 230, 0.11)'
            : 'rgba(10, 15, 24, 0.55)',
        backdropFilter: 'blur(12px)',
        color: primary ? '#fae2b8' : '#f4efe6',
        fontSize: 14,
        letterSpacing: '0.16em',
        fontFamily: 'var(--font-serif)',
        transform: hovered ? 'translateX(6px)' : 'translateX(0)',
        transition: 'all 0.22s cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    >
      <span style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
        <span style={{ color: primary ? '#e8bc74' : 'rgba(244,239,230,0.65)' }}>{icon}</span>
        {label}
      </span>
      <span style={{ fontSize: 12, opacity: hovered ? 1 : 0.4 }}>→</span>
    </button>
  );
};
