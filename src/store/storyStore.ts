import { create } from 'zustand';
import { STORY_CHAPTERS } from '../data/storyTimeline';
import { useGameStore } from './gameStore';
import { usePhonePayStore } from './phonePayStore';

export type FestivalMode = 'none' | 'pre_xmas' | 'xmas_eve' | 'post_xmas';
export type SolsticeChoice = 'undecided' | 'early_help_cook' | 'on_time_dinner' | 'late_apology' | 'absent_work';
export type VenueModalId =
  | null
  | 'story_hub'
  | 'camera_shop'
  | 'post_office'
  | 'winter_solstice'
  | 'christmas'
  | 'midnight_peak'
  | 'ten_sided_ambush';

interface StoryState {
  // Task J01: Separate Story Clock vs Real HK Clock
  storyClockActive: boolean;
  activeChapterId: string;
  storyYear: number;
  storyDateLabel: string;

  // Task J02: Camera Shop
  has35mmCamera: boolean;
  filmRollsRemaining: number;
  cameraShopTested: boolean;

  // Task J03: General Post Office
  postOfficeReceiptCollected: boolean;
  postOfficeParcelSent: boolean;
  postOfficeClosedClueFound: boolean;
  postOfficeRecipient: string;

  // Task J04: Winter Solstice
  winterSolsticeChoice: SolsticeChoice;
  winterSolsticeDishNote: string;

  // Task J05: Christmas / Eve / Post-holiday 3-phase Central decorations
  festivalMode: FestivalMode;

  // Task J06: Midnight Peak (01:30 fork)
  midnightPeakFork: 'undecided' | 'old_peak_road' | 'lugard_mist';
  midnightTransportFallback: 'none' | 'walk' | 'red_taxi';
  midnightFogPreserved: boolean;

  // Task J07: Ten-Sided Ambush playable sample chapter
  ambushBeat: 0 | 1 | 2 | 3 | 4;
  ambushArrivalTiming: 'unstarted' | 'early' | 'on_time' | 'late';
  ambushDraftDeleted: boolean;
  ambushPhotoReviewed: boolean;

  // UI & proximity state
  activeVenueModal: VenueModalId;
  rideModalOpen: boolean;
  nearbyVenueId: Exclude<VenueModalId, null | 'story_hub'> | null;
  nearbyGateId: string | null;

  // Actions
  setActiveVenueModal: (modal: VenueModalId) => void;
  setRideModalOpen: (open: boolean) => void;
  setNearbyVenueId: (id: Exclude<VenueModalId, null | 'story_hub'> | null) => void;
  setNearbyGateId: (id: string | null) => void;
  enterStoryChapter: (chapterId: string) => void;
  returnToRealHKClock: () => void;

  // Venue actions
  purchase35mmCamera: () => { ok: boolean; message: string };
  developAllFilmAtShop: () => number;
  interactPostOffice: (action: 'inquiry' | 'send_parcel' | 'collect_receipt' | 'closed_mailbox') => string;
  chooseWinterSolstice: (choice: SolsticeChoice, dishNote: string) => void;
  setFestivalMode: (mode: FestivalMode) => void;
  startMidnightPeakRun: (transport: 'walk' | 'red_taxi') => void;
  chooseMidnightPeakFork: (fork: 'old_peak_road' | 'lugard_mist') => void;
  startAmbushRun: (timing: 'early' | 'on_time' | 'late') => void;
  advanceAmbushBeat: (beat: 1 | 2 | 3 | 4) => void;
  markAmbushDraftDeleted: () => void;
  markAmbushPhotoReviewed: () => void;
}

const STORAGE_KEY = 'eason_hk_story_v1';

function loadPersisted(): Partial<StoryState> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function savePersisted(s: StoryState) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        storyClockActive: s.storyClockActive,
        activeChapterId: s.activeChapterId,
        storyYear: s.storyYear,
        storyDateLabel: s.storyDateLabel,
        has35mmCamera: s.has35mmCamera,
        filmRollsRemaining: s.filmRollsRemaining,
        cameraShopTested: s.cameraShopTested,
        postOfficeReceiptCollected: s.postOfficeReceiptCollected,
        postOfficeParcelSent: s.postOfficeParcelSent,
        postOfficeClosedClueFound: s.postOfficeClosedClueFound,
        postOfficeRecipient: s.postOfficeRecipient,
        winterSolsticeChoice: s.winterSolsticeChoice,
        winterSolsticeDishNote: s.winterSolsticeDishNote,
        festivalMode: s.festivalMode,
        midnightPeakFork: s.midnightPeakFork,
        midnightTransportFallback: s.midnightTransportFallback,
        midnightFogPreserved: s.midnightFogPreserved,
        ambushBeat: s.ambushBeat,
        ambushArrivalTiming: s.ambushArrivalTiming,
        ambushDraftDeleted: s.ambushDraftDeleted,
        ambushPhotoReviewed: s.ambushPhotoReviewed,
      })
    );
  } catch {
    // ignore quota
  }
}

const persisted = loadPersisted();

export const useStoryStore = create<StoryState>((set, get) => {
  const commit = (partial: Partial<StoryState>) => {
    set(partial);
    savePersisted(get());
  };

  return {
    storyClockActive: Boolean(persisted.storyClockActive),
    activeChapterId: persisted.activeChapterId ?? 'ch_03_ambush',
    storyYear: persisted.storyYear ?? 2026,
    storyDateLabel: persisted.storyDateLabel ?? '2026年12月20日',

    has35mmCamera: Boolean(persisted.has35mmCamera),
    filmRollsRemaining: typeof persisted.filmRollsRemaining === 'number' ? persisted.filmRollsRemaining : 36,
    cameraShopTested: Boolean(persisted.cameraShopTested),

    postOfficeReceiptCollected: Boolean(persisted.postOfficeReceiptCollected),
    postOfficeParcelSent: Boolean(persisted.postOfficeParcelSent),
    postOfficeClosedClueFound: Boolean(persisted.postOfficeClosedClueFound),
    postOfficeRecipient: persisted.postOfficeRecipient ?? '陳小姐（康樂廣場郵局存局候領）',

    winterSolsticeChoice: persisted.winterSolsticeChoice ?? 'undecided',
    winterSolsticeDishNote: persisted.winterSolsticeDishNote ?? '老火湯＋白切雞＋臘味糯米飯',

    festivalMode: persisted.festivalMode ?? 'xmas_eve',

    midnightPeakFork: persisted.midnightPeakFork ?? 'undecided',
    midnightTransportFallback: persisted.midnightTransportFallback ?? 'none',
    midnightFogPreserved: Boolean(persisted.midnightFogPreserved),

    ambushBeat: persisted.ambushBeat ?? 0,
    ambushArrivalTiming: persisted.ambushArrivalTiming ?? 'unstarted',
    ambushDraftDeleted: Boolean(persisted.ambushDraftDeleted),
    ambushPhotoReviewed: Boolean(persisted.ambushPhotoReviewed),

    activeVenueModal: null,
    rideModalOpen: false,
    nearbyVenueId: null,
    nearbyGateId: null,

    setActiveVenueModal: (activeVenueModal) => set({ activeVenueModal }),
    setRideModalOpen: (rideModalOpen) => set({ rideModalOpen }),
    setNearbyVenueId: (nearbyVenueId) => set({ nearbyVenueId }),
    setNearbyGateId: (nearbyGateId) => set({ nearbyGateId }),

    enterStoryChapter: (chapterId) => {
      const ch = STORY_CHAPTERS.find((c) => c.id === chapterId);
      if (!ch) return;
      const gs = useGameStore.getState();
      gs.setHourOfDay(ch.defaultHour);
      gs.setWeather(ch.defaultWeather);
      gs.setSeason('winter');
      // Automatically sync phone era to chapter year (Task M01 & J01)
      usePhonePayStore.getState().setEra(ch.era);
      commit({
        storyClockActive: true,
        activeChapterId: ch.id,
        storyYear: ch.year,
        storyDateLabel: ch.dateLabel,
        festivalMode: ch.id === 'ch_05_christmas' ? 'xmas_eve' : get().festivalMode,
      });
      gs.showToast(`進入劇情章節：《${ch.songTitle}》· ${ch.dateLabel}`);
    },

    returnToRealHKClock: () => {
      useGameStore.getState().useLiveHongKongTime();
      usePhonePayStore.getState().setEra('2026_smartphone');
      commit({ storyClockActive: false, storyYear: 2026 });
      useGameStore.getState().showToast('已切回現實香港即時時鐘（2026 自由漫遊）');
    },

    purchase35mmCamera: () => {
      const st = get();
      if (st.has35mmCamera) {
        return { ok: true, message: '你已擁有老周調校的 35mm 旁軸相機（不會重複發放）。' };
      }
      commit({ has35mmCamera: true, filmRollsRemaining: 36, cameraShopTested: true });
      usePhonePayStore.getState().addPass({
        id: 'pass_camera_warranty',
        title: '老周相機行保修單',
        subtitle: '35mm Rangefinder · Kodak 500T',
        detail: '憑單免費暗房沖印首卷菲林',
      });
      useGameStore.getState().showToast('已取得 35mm 旁軸相機與 500T 底片！');
      return { ok: true, message: '成交！老周把調好測光的 35mm 旁軸機交給你，並贈送首卷 36 張 500T 底片。' };
    },

    developAllFilmAtShop: () => {
      const photos = useGameStore.getState().photos;
      const pStore = usePhonePayStore.getState();
      let count = 0;
      for (const ph of photos) {
        if (!pStore.developedPhotoIds.includes(ph.id)) {
          pStore.developFilmPhoto(ph.id);
          count += 1;
        }
      }
      if (count > 0) {
        useGameStore.getState().showToast(`老周暗房已沖印 ${count} 張 35mm 底片，現可在手機相簿查看原片！`);
      }
      return count;
    },

    interactPostOffice: (action) => {
      if (action === 'inquiry') {
        return '職員查閱櫃檯記錄：「陳小姐 17:40 寄出過一封掛號信，留咗回執俾你，記得 18:00 截郵前拎。」';
      }
      if (action === 'send_parcel') {
        commit({ postOfficeParcelSent: true });
        return '已於 3 號櫃檯寄出快件並蓋上「中環 · 郵政總局」當日郵戳，信件狀態跨章保留。';
      }
      if (action === 'collect_receipt') {
        commit({ postOfficeReceiptCollected: true, ambushBeat: Math.max(get().ambushBeat, 1) as 0 | 1 | 2 | 3 | 4 });
        usePhonePayStore.getState().addPass({
          id: 'pass_gpo_receipt',
          title: '郵政總局掛號回執',
          subtitle: 'HK-GPO-20261220-07',
          detail: '背面鉛筆寫著：「七點半 · 天星七號鐘樓下」',
        });
        return '領取掛號回執成功！背面有行鉛筆字：「七點半，天星七號鐘樓下見。」（已存入錢包票夾）';
      }
      commit({ postOfficeClosedClueFound: true, ambushBeat: Math.max(get().ambushBeat, 1) as 0 | 1 | 2 | 3 | 4 });
      return '郵政總局大門已過 18:00 落閘，但你在綠色郵筒旁找到保安代收的便條：「信已寄出，七點半天星七號等。」';
    },

    chooseWinterSolstice: (choice, dishNote) => {
      commit({ winterSolsticeChoice: choice, winterSolsticeDishNote: dishNote });
      useGameStore.getState().showToast('冬至晚飯選擇已記錄，飯桌狀態與對白將跨章保留');
    },

    setFestivalMode: (festivalMode) => {
      commit({ festivalMode });
      const labels: Record<FestivalMode, string> = {
        none: '日常平日模式（無節日燈飾）',
        pre_xmas: '節前試燈模式（皇后像廣場初亮）',
        xmas_eve: '12月24日 平安夜全亮模式（中環節慶燈海）',
        post_xmas: '節後卸裝模式（拆棚復原）',
      };
      useGameStore.getState().showToast(`已切換：${labels[festivalMode]}`);
    },

    startMidnightPeakRun: (transport) => {
      const gs = useGameStore.getState();
      gs.setHourOfDay(1.5);
      gs.setWeather('mist');
      commit({
        storyClockActive: true,
        storyDateLabel: '2026年12月25日 · 01:30',
        midnightTransportFallback: transport,
        midnightFogPreserved: true,
      });
      gs.showToast(
        transport === 'red_taxi'
          ? '01:30 末班巴士已停運，已電召紅的士前往山道岔口（濃霧已鎖定保存）'
          : '01:30 末班車已停運，沿花園道步行上山（濃霧與時刻已保存）'
      );
    },

    chooseMidnightPeakFork: (fork) => {
      commit({ midnightPeakFork: fork, midnightFogPreserved: true });
      useGameStore.getState().showToast(
        fork === 'old_peak_road' ? '已選擇舊山頂道陡徑：直上觀景台俯瞰維港夜霧' : '已選擇盧吉道環山霧徑：沿崖邊燈柱折返下山'
      );
    },

    startAmbushRun: (timing) => {
      const hour = timing === 'early' ? 19.05 : timing === 'on_time' ? 19.45 : 19.85;
      const gs = useGameStore.getState();
      gs.setHourOfDay(hour);
      gs.setWeather('damp');
      commit({
        storyClockActive: true,
        activeChapterId: 'ch_03_ambush',
        storyDateLabel: '2026年12月20日 · 《十面埋伏》',
        ambushArrivalTiming: timing,
        ambushBeat: 1,
      });
      gs.showToast(
        timing === 'early'
          ? '《十面埋伏》提早抵達線（19:03）：先去郵局拿回執再到七號碼頭'
          : timing === 'on_time'
            ? '《十面埋伏》準點赴約線（19:27）：街口人潮與叮叮車剛好遮擋視線'
            : '《十面埋伏》遲到錯過線（19:51）：船剛離岸，仍可憑留言與底片推進'
      );
    },

    advanceAmbushBeat: (beat) => {
      commit({ ambushBeat: beat });
    },

    markAmbushDraftDeleted: () => {
      if (!get().ambushDraftDeleted) {
        commit({ ambushDraftDeleted: true, ambushBeat: Math.max(get().ambushBeat, 2) as 0 | 1 | 2 | 3 | 4 });
        useGameStore.getState().showToast('《十面埋伏》演出觸發：你在碼頭前打好訊息又逐字刪掉…');
      }
    },

    markAmbushPhotoReviewed: () => {
      commit({ ambushPhotoReviewed: true, ambushBeat: 4 });
    },
  };
});
