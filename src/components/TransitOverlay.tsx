import React from 'react';
import { Car, Plane, Ship, Train, TramFront } from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { DISTRICTS } from '../data/worldData';
import { t, UI_TEXT } from '../i18n/translations';

export const TransitOverlay: React.FC = () => {
  const { transit, settings } = useGameStore();
  if (!transit || !transit.active) return null;

  const lang = settings.language;
  const fromDistrict = DISTRICTS[transit.from];
  const toDistrict = DISTRICTS[transit.to];

  const iconMap = {
    mtr: <Train size={24} color="#e04f5f" />,
    taxi: <Car size={24} color="#f59e0b" />,
    ferry: <Ship size={24} color="#2dd4bf" />,
    tram: <TramFront size={24} color="#34d399" />,
    flight: <Plane size={24} color="#60a5fa" />,
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 80,
        background: '#05080f',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      {/* Bespoke Visual Backdrop per Transit Mode */}
      {transit.mode === 'mtr' && (
        <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', opacity: 0.55 }}>
          {[18, 34, 52, 68, 82].map((top, i) => (
            <div
              key={i}
              className="tunnel-streak"
              style={{
                position: 'absolute',
                top: `${top}%`,
                width: `${180 + i * 70}px`,
                height: i % 2 === 0 ? 3 : 2,
                background: i % 2 === 0 ? '#e04f5f' : '#d9a760',
                boxShadow: `0 0 18px ${i % 2 === 0 ? '#e04f5f' : '#d9a760'}`,
                animationDelay: `${i * 0.16}s`,
              }}
            />
          ))}
        </div>
      )}

      {transit.mode === 'taxi' && (
        <div style={{ position: 'absolute', inset: 0, opacity: 0.45 }}>
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'radial-gradient(circle at 25% 35%, rgba(224,79,95,0.35), transparent 40%), radial-gradient(circle at 75% 40%, rgba(45,212,191,0.3), transparent 42%)',
            }}
          />
          <div
            className="wiper-sweep"
            style={{
              position: 'absolute',
              bottom: -20,
              left: '50%',
              width: 4,
              height: '58vh',
              background: 'rgba(255,255,255,0.22)',
            }}
          />
        </div>
      )}

      {transit.mode === 'ferry' && (
        <div
          className="wave-float"
          style={{
            position: 'absolute',
            bottom: '16%',
            left: 0,
            right: 0,
            height: 2,
            background: 'linear-gradient(90deg, transparent, #2dd4bf, #d9a760, transparent)',
            boxShadow: '0 0 28px rgba(45,212,191,0.65)',
          }}
        />
      )}

      {/* Cinema Center Announcement Card */}
      <div
        className="animate-fade-slow"
        style={{
          position: 'relative',
          zIndex: 2,
          textAlign: 'center',
          padding: '36px 52px',
          borderTop: '1px solid rgba(217,167,96,0.32)',
          borderBottom: '1px solid rgba(217,167,96,0.32)',
          background: 'rgba(6, 10, 18, 0.72)',
          backdropFilter: 'blur(12px)',
          minWidth: 440,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 14 }}>
          {iconMap[transit.mode]}
        </div>
        <div
          style={{
            fontSize: 11,
            letterSpacing: '0.28em',
            color: '#d9a760',
            textTransform: 'uppercase',
            marginBottom: 12,
          }}
        >
          {t(UI_TEXT.transit[transit.mode], lang)}
        </div>

        <div
          className="font-serif-hk"
          style={{
            fontSize: 28,
            letterSpacing: '0.18em',
            color: '#f8f4ec',
            marginBottom: 12,
          }}
        >
          {t(UI_TEXT.transit.nextStop, lang)}：{t(toDistrict.name, lang)}
        </div>

        <div style={{ fontSize: 12, color: '#9da6b5', letterSpacing: '0.12em' }}>
          {t(fromDistrict.name, lang)} &nbsp; ───────► &nbsp; {t(toDistrict.name, lang)}
        </div>
        <div style={{ fontSize: 11, color: 'rgba(244,239,230,0.45)', marginTop: 10 }}>
          {toDistrict.name.en.toUpperCase()}
        </div>
      </div>
    </div>
  );
};
