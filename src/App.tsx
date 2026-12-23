import React from 'react';
import { HongKongCanvas } from './scene/HongKongCanvas';
import { TitleOverlay } from './components/TitleOverlay';
import { GameHUD } from './components/GameHUD';
import { PocketPhone } from './components/PocketPhone';
import { StoryVenueModal } from './components/StoryVenueModal';
import { DirectorOverlay } from './components/DirectorOverlay';
import { TransitRideModal } from './components/TransitRideModal';
import { QaPerfInspector } from './components/QaPerfInspector';
import { HongKongMapModal } from './components/HongKongMapModal';
import { TransitOverlay } from './components/TransitOverlay';
import { AlbumModal, NewJourneyModal, SaveSlotsModal, SettingsModal } from './components/Modals';
import { useGameStore } from './store/gameStore';
import { useDirectorStore } from './store/directorStore';
import { useStoryStore } from './store/storyStore';

/** Task J13: Release-safe Error Boundary with clean one-click recovery */
class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { errorMessage: string | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { errorMessage: null };
  }
  static getDerivedStateFromError(err: Error) {
    return { errorMessage: err?.message || '未知顯示異常' };
  }
  render() {
    if (this.state.errorMessage) {
      return (
        <div
          style={{
            width: '100vw',
            height: '100vh',
            background: '#06090e',
            color: '#f4efe6',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 14,
            padding: 24,
            textAlign: 'center',
          }}
        >
          <div style={{ fontSize: 18, color: '#f8d493' }}>浮城十載 · 畫面恢復入口</div>
          <div style={{ fontSize: 12.5, color: '#94a3b8', maxWidth: 460 }}>{this.state.errorMessage}</div>
          <button
            onClick={() => this.setState({ errorMessage: null })}
            style={{
              padding: '8px 18px',
              borderRadius: 8,
              border: '1px solid #d9a760',
              background: 'rgba(217,167,96,0.22)',
              color: '#fde68a',
              cursor: 'pointer',
            }}
          >
            重試恢復畫面
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export const App: React.FC = () => {
  const { screen, modal, settings } = useGameStore();
  const { directorOpen, hideWorldHudInDirector } = useDirectorStore();
  const { rideModalOpen, setRideModalOpen } = useStoryStore();

  const [cleanView, setCleanView] = React.useState(false);
  const [qaOpen, setQaOpen] = React.useState(false);
  const [isOffline, setIsOffline] = React.useState(typeof navigator !== 'undefined' ? !navigator.onLine : false);
  const suppressHud = cleanView || (directorOpen && hideWorldHudInDirector);

  React.useEffect(() => {
    const onOff = () => setIsOffline(true);
    const onOn = () => setIsOffline(false);
    window.addEventListener('offline', onOff);
    window.addEventListener('online', onOn);
    return () => {
      window.removeEventListener('offline', onOff);
      window.removeEventListener('online', onOn);
    };
  }, []);

  React.useEffect(() => {
    if (screen !== 'playing') {
      setCleanView(false);
      return;
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.code === 'F9' && !event.repeat) {
        event.preventDefault();
        setQaOpen((v) => !v);
        return;
      }
      if (event.code === 'KeyH' && !event.repeat && !event.metaKey && !event.ctrlKey &&
          modal === 'none' && !(event.target instanceof HTMLInputElement)) {
        setCleanView(value => !value);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, modal]);

  return (
    <AppErrorBoundary>
    <div
      style={{
        position: 'relative',
        width: '100vw',
        height: '100vh',
        overflow: 'hidden',
        background: '#06090e',
      }}
    >
      {/* Persistent Live 3D Hong Kong World & Cross-Harbour Kowloon Skyline */}
      <HongKongCanvas />

      {/* Cinema Atmosphere Layers */}
      {!cleanView && <div className="cinema-vignette" />}
      {!cleanView && settings.filmGrain && <div className="film-grain" />}

      {/* 2.35:1 Cinema Widescreen Letterbox Bars */}
      <div
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          height: !cleanView && settings.letterbox ? 40 : 0,
          background: '#020305',
          zIndex: 40,
          transition: 'height 0.45s cubic-bezier(0.22, 1, 0.36, 1)',
          pointerEvents: 'none',
        }}
      />
      <div
        style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          height: !cleanView && settings.letterbox ? 40 : 0,
          background: '#020305',
          zIndex: 40,
          transition: 'height 0.45s cubic-bezier(0.22, 1, 0.36, 1)',
          pointerEvents: 'none',
        }}
      />

      {/* Active Screen Layer */}
      {screen === 'title' ? <TitleOverlay /> : !suppressHud && <GameHUD />}

      {/* In-World Hong Kong Pocket Phone 2.0 & Octopus Transit Wallet */}
      {screen === 'playing' && !suppressHud && modal === 'none' && <PocketPhone />}

      {/* Story Timeline & Interactive Central Venues (Tasks J01-J07) */}
      {screen === 'playing' && <StoryVenueModal />}

      {/* Interactive Red Taxi / Tram / Bus / Ferry Ride Modal (Tasks G06-G11, M09) */}
      {screen === 'playing' && <TransitRideModal open={rideModalOpen} onClose={() => setRideModalOpen(false)} />}

      {/* Cinema Director, 24fps Replay & Safe-Frame Studio (Tasks O01-O09, P01-P03) */}
      {screen === 'playing' && <DirectorOverlay />}

      {/* Dual-Machine Benchmark, Ground QA & Live Evidence Recorder [F9] (Tasks B10, I08, I09, L07) */}
      {screen === 'playing' && <QaPerfInspector open={qaOpen} onClose={() => setQaOpen(false)} />}

      {/* Task I10: Resilient Offline / Slow-Cache Recovery Banner */}
      {isOffline && (
        <div
          style={{
            position: 'fixed',
            top: 8,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 90,
            padding: '6px 14px',
            borderRadius: 999,
            background: 'rgba(120, 53, 15, 0.92)',
            border: '1px solid #fbbf24',
            color: '#fef3c7',
            fontSize: 11.5,
          }}
        >
          目前處於離線快取模式 · 本地存檔與中環實景可繼續使用
        </div>
      )}

      {/* Interactive Modals */}
      {modal === 'new_journey' && <NewJourneyModal />}
      {modal === 'saves' && <SaveSlotsModal />}
      {modal === 'settings' && <SettingsModal />}
      {modal === 'map' && <HongKongMapModal />}
      {modal === 'album' && <AlbumModal />}

      {/* Cinematic Transit Cutscene Overlay */}
      <TransitOverlay />
    </div>
    </AppErrorBoundary>
  );
};

export default App;
