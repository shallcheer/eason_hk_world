import React from 'react';
import { HongKongCanvas } from './scene/HongKongCanvas';
import { TitleOverlay } from './components/TitleOverlay';
import { GameHUD } from './components/GameHUD';
import { PocketPhone } from './components/PocketPhone';
import { StoryVenueModal } from './components/StoryVenueModal';
import { DirectorOverlay } from './components/DirectorOverlay';
import { HongKongMapModal } from './components/HongKongMapModal';
import { TransitOverlay } from './components/TransitOverlay';
import { AlbumModal, NewJourneyModal, SaveSlotsModal, SettingsModal } from './components/Modals';
import { useGameStore } from './store/gameStore';
import { useDirectorStore } from './store/directorStore';

export const App: React.FC = () => {
  const { screen, modal, settings } = useGameStore();
  const { directorOpen, hideWorldHudInDirector } = useDirectorStore();

  const [cleanView, setCleanView] = React.useState(false);
  const suppressHud = cleanView || (directorOpen && hideWorldHudInDirector);
  React.useEffect(() => {
    if (screen !== 'playing') {
      setCleanView(false);
      return;
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.code === 'KeyH' && !event.repeat && !event.metaKey && !event.ctrlKey &&
          modal === 'none' && !(event.target instanceof HTMLInputElement)) {
        setCleanView(value => !value);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, modal]);

  return (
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

      {/* Cinema Director, 24fps Replay & Safe-Frame Studio (Tasks O01-O09) */}
      {screen === 'playing' && <DirectorOverlay />}

      {/* Interactive Modals */}
      {modal === 'new_journey' && <NewJourneyModal />}
      {modal === 'saves' && <SaveSlotsModal />}
      {modal === 'settings' && <SettingsModal />}
      {modal === 'map' && <HongKongMapModal />}
      {modal === 'album' && <AlbumModal />}

      {/* Cinematic Transit Cutscene Overlay */}
      <TransitOverlay />
    </div>
  );
};

export default App;
