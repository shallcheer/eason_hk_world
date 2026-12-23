import { create } from 'zustand';
import { hkSoundscape } from '../audio/hkSoundscape';
import { useGameStore } from './gameStore';
import { formatDecimalHour } from '../scene/hkAstronomy';

export type DeviceEra = '1998_pager' | '2003_flip' | '2026_smartphone';
export type PhoneAppTab = 'home' | 'chat' | 'calls' | 'octopus' | 'go' | 'album' | 'daily' | 'music' | 'settings';
export type PaymentMedium = 'mobile_octopus' | 'physical_card' | 'single_ticket';

export interface ChatMessage {
  id: string;
  sender: 'me' | 'them' | 'system';
  text: string;
  time: string;
  photoDataUrl?: string;
  locationLabel?: string;
  read?: boolean;
}

export interface StoryContact {
  id: string;
  name: string;
  role: string;
  avatarColor: string;
  unlocked: boolean;
  voicemail: string;
  quickReplies: string[];
  contextualReply: (userText: string, hasPhoto: boolean, hasLoc: boolean) => string;
}

export interface TransitTransaction {
  id: string;
  txKey: string;
  time: string;
  operator: '港鐵 MTR' | '專營巴士' | '香港電車' | '天星小輪' | '山頂纜車' | '紅的士' | '八達通增值';
  detail: string;
  amount: number;
  medium: PaymentMedium;
  balanceAfter: number;
}

export interface WalletPass {
  id: string;
  title: string;
  subtitle: string;
  detail: string;
}

export interface ActiveMtrTrip {
  entryStation: string;
  medium: PaymentMedium;
  enteredAt: string;
}

export interface DailyAgendaItem {
  id: string;
  dateLabel: string;
  title: string;
  location: string;
  targetXZ: [number, number];
  done: boolean;
}

export interface PhoneNotification {
  id: string;
  app: string;
  title: string;
  body: string;
  time: string;
}

export interface RadioTrack {
  id: string;
  title: string;
  mood: string;
  duration: string;
  lyricHint: string;
  districtTag: string;
}

export const RADIO_TRACKS: RadioTrack[] = [
  {
    id: 'trk_01',
    title: '維港晚風 · 35mm 膠片底噪',
    mood: '黃昏海濱 · Lo-Fi Ambient',
    duration: '03:42',
    lyricHint: '「其實我每日都經過七號碼頭，只係今日先記得抬頭睇鐘樓。」',
    districtTag: '中環海濱',
  },
  {
    id: 'trk_02',
    title: '畢打街微雨 · 叮叮鋼軌聲',
    mood: '雨夜中環 · Jazz Piano Mood',
    duration: '04:15',
    lyricHint: '「十面埋伏喺街角擦肩，手機打好嘅字最後都係刪咗。」',
    districtTag: '畢打街 × 德輔道中',
  },
  {
    id: 'trk_03',
    title: '平安夜皇后像廣場 · 暖金燈海',
    mood: '冬日節慶 · Warm Cinema Strings',
    duration: '03:58',
    lyricHint: '「聖誕樹下人潮散去之後，維港對岸 ICC 仲未熄燈。」',
    districtTag: '遮打道',
  },
  {
    id: 'trk_04',
    title: '凌晨一時半 · 舊山頂道濃霧',
    mood: '深夜獨行 · Minimal Nocturne',
    duration: '04:30',
    lyricHint: '「尾班巴士走咗，行上去定截架紅的，都係同一片霧。」',
    districtTag: '太平山道',
  },
];

interface PhonePayState {
  era: DeviceEra;
  phoneOpen: boolean;
  phoneLocked: boolean;
  doNotDisturb: boolean;
  activeApp: PhoneAppTab;
  activeContactId: string;
  typingContactId: string | null;
  wallpaperPhotoId: string | null;
  favoritePhotoIds: string[];
  developedPhotoIds: string[];
  soundMuted: boolean;
  activeCall: { contactId: string; status: 'incoming' | 'ringing' | 'connected' | 'voicemail' | 'tunnel_dropped'; seconds: number } | null;
  contacts: StoryContact[];
  messages: Record<string, ChatMessage[]>;
  drafts: Record<string, string>;
  notifications: PhoneNotification[];
  agenda: DailyAgendaItem[];
  memos: string[];
  walletPasses: WalletPass[];

  // Music Player (M08)
  musicPlaying: boolean;
  currentTrackIndex: number;

  // N01-N07 Transit Wallet & Octopus Ledger
  medium: PaymentMedium;
  balance: number;
  activeMtrTrip: ActiveMtrTrip | null;
  transactions: TransitTransaction[];
  lastTapFeedback: { ok: boolean; message: string; balance: number } | null;

  // Actions
  setEra: (era: DeviceEra) => void;
  togglePhone: (force?: boolean) => void;
  unlockPhone: () => void;
  lockPhone: () => void;
  toggleDnd: () => void;
  setActiveApp: (app: PhoneAppTab) => void;
  setActiveContact: (id: string) => void;
  setDraft: (contactId: string, text: string) => void;
  sendChatMessage: (contactId: string, text: string, extra?: { photoDataUrl?: string; locationLabel?: string }) => void;
  startCall: (contactId: string) => void;
  triggerIncomingCall: (contactId: string) => void;
  simulateTunnelDrop: () => void;
  answerCall: () => void;
  hangupCall: () => void;
  playVoicemail: (contactId: string) => void;
  setWallpaper: (photoId: string | null) => void;
  toggleFavoritePhoto: (photoId: string) => void;
  developFilmPhoto: (photoId: string) => void;
  toggleSoundMute: () => void;
  addMemo: (note: string) => void;
  deleteMemo: (index: number) => void;
  toggleAgendaDone: (id: string) => void;
  addPass: (pass: WalletPass) => void;
  toggleMusicPlay: () => void;
  stepMusicTrack: (delta: number) => void;

  // Transit Pay Actions (idempotent txKey protection)
  setMedium: (m: PaymentMedium) => void;
  topUpOctopus: (amount: number) => void;
  tapMtrGate: (station: string, isExit: boolean, destinationFare?: number) => { ok: boolean; message: string };
  tapBusFare: (route: string, fare: number, rebate?: number) => { ok: boolean; message: string };
  tapTramExit: (stopName: string) => { ok: boolean; message: string };
  tapFerryOrOther: (
    operator: '天星小輪' | '山頂纜車' | '紅的士',
    detail: string,
    fare: number
  ) => { ok: boolean; message: string };
  buyFriendSingleTicket: (detail: string) => { ok: boolean; message: string };
  resetMtrGateAtCustomerService: () => void;
}

const STORAGE_KEY = 'eason_hk_phone_pay_v2';

const INITIAL_CONTACTS: StoryContact[] = [
  {
    id: 'miss_chan',
    name: '陳小姐',
    role: '郵政總局 · 舊日來信',
    avatarColor: '#c98a5b',
    unlocked: true,
    voicemail: '「喂，我喺康樂廣場郵局門口等咗陣，如果你拎完相機仲趕得切，七點半天星七號碼頭見啦。」',
    quickReplies: ['我喺畢打街行緊過嚟，五分鐘到', '剛拎咗郵局回執，你在七號碼頭邊個位？', '今晚好似落雨，喺連廊下等我'],
    contextualReply: (txt, hasPhoto, hasLoc) => {
      if (hasPhoto) return '影得好有感覺！對岸尖沙咀燈火都映喺水面度，我喺鐘樓下望到你嗰邊啦。';
      if (hasLoc) return '收到定位啦！你沿住民耀街天橋過嚟最快，唔會淋濕。';
      if (txt.includes('郵局') || txt.includes('回執')) return '太好啦你搵到張回執！七點半我會喺七號碼頭鐘樓下等一陣。';
      if (txt.includes('雨') || txt.includes('連廊')) return '我有帶遮呀，喺天星碼頭上層連廊出口等你啦。';
      return '收到啦！我剛到中環海濱長廊，慢慢行過嚟唔使急。';
    },
  },
  {
    id: 'ah_ming',
    name: '阿明',
    role: '中環舊同事',
    avatarColor: '#4f8ea8',
    unlocked: true,
    voicemail: '「收工未呀？畢打街落緊微雨，一陣去唔去蘭桂坊飲杯嘢，定係返屋企食冬至飯？」',
    quickReplies: ['八達通差啲唔夠錢', '冬至要早啲返屋企食飯', '一陣搭叮叮去海濱影相'],
    contextualReply: (txt, hasPhoto) => {
      if (hasPhoto) return '嘩呢張構圖好正喎，35mm 味出晒嚟！';
      if (txt.includes('八達通') || txt.includes('錢')) return '唔緊要啦，港鐵口見我幫你撳張單程飛先！';
      if (txt.includes('冬至') || txt.includes('飯')) return '明嘅，做節緊要！記得去買埋手信先搭地鐵。';
      return '得閒一齊搭叮叮！中環今晚微涼好啱行海濱。';
    },
  },
  {
    id: 'uncle_chow',
    name: '老周相機行',
    role: '二手 35mm 菲林機鋪',
    avatarColor: '#7b6b53',
    unlocked: true,
    voicemail: '「後生仔，你留嗰部 35mm 旁軸機調好測光啦，過嚟拎機順便試影一卷 500T。」',
    quickReplies: ['我影完菲林想送過嚟沖印', '部旁軸機仲留緊俾我？'],
    contextualReply: (txt) => {
      if (txt.includes('沖印') || txt.includes('菲林')) return '攞過嚟畢打街支路鋪頭啦，或者直接喺劇本點「老周相機行」暗房即時沖印！';
      return '留緊俾你！鋪頭開到九點半，隨時過嚟試機。';
    },
  },
  {
    id: 'hk_taxi',
    name: '中環紅的士電召台',
    role: '夜間上落客點接載',
    avatarColor: '#b84242',
    unlocked: true,
    voicemail: '「中環上車請講明街口，半夜上太平山請留意霧燈路段。」',
    quickReplies: ['畢打街口上車去太平山', '七號碼頭叫車去蘭桂坊'],
    contextualReply: (txt) => {
      if (txt.includes('太平山') || txt.includes('山頂')) return '收到！師傅已接單，凌晨上山預計 14 分鐘，落車支援現金或八達通。';
      return '司機已接單，預計 3 分鐘到達你附近安全上落客點。';
    },
  },
];

const INITIAL_MESSAGES: Record<string, ChatMessage[]> = {
  miss_chan: [
    {
      id: 'm1',
      sender: 'them',
      text: '剛寄出咗封信，喺康樂廣場郵政總局。你收工行去七號碼頭會經過。',
      time: '17:42',
      read: true,
    },
  ],
  ah_ming: [
    {
      id: 'm2',
      sender: 'them',
      text: '今晚維港天色幾靚，落班記住影返張相！',
      time: '18:05',
      read: true,
    },
  ],
  uncle_chow: [
    {
      id: 'm3',
      sender: 'them',
      text: 'Kodak Vision3 500T 菲林到貨，按 V 鍵隨時試 35mm 取景器。',
      time: '15:18',
      read: true,
    },
  ],
  hk_taxi: [],
};

const INITIAL_AGENDA: DailyAgendaItem[] = [
  {
    id: 'ag_gpo',
    dateLabel: '今日 18:00 前',
    title: '郵政總局取回執（《十面埋伏》線索）',
    location: '康樂廣場二號 · 郵政總局',
    targetXZ: [35.1, -152.8],
    done: false,
  },
  {
    id: 'ag_pier7',
    dateLabel: '今日 19:30',
    title: '中環七號碼頭鐘樓下會合',
    location: '中環天星碼頭海濱長廊',
    targetXZ: [154, -506],
    done: false,
  },
  {
    id: 'ag_wintersolstice',
    dateLabel: '12月21日 · 冬至',
    title: '冬至晚飯（切記提早離場買餸）',
    location: '畢打街 × 德輔道中港鐵口',
    targetXZ: [-149.6, 24.2],
    done: false,
  },
  {
    id: 'ag_xmas',
    dateLabel: '12月24日 · 平安夜',
    title: '平安夜維港燈飾巡禮',
    location: '皇后像廣場 · 遮打道',
    targetXZ: [82, -26],
    done: false,
  },
];

const INITIAL_PASSES: WalletPass[] = [
  {
    id: 'pass_star_ferry_note',
    title: '天星小輪 · 中環 ⇄ 尖沙咀',
    subtitle: '七號碼頭上層 $5.0 · 下層 $4.0',
    detail: '末班船 23:30，支援手機及實體八達通',
  },
];

function storyClockHHMM(): string {
  try {
    return formatDecimalHour(useGameStore.getState().hourOfDay);
  } catch {
    return '18:30';
  }
}

function loadPersisted(): Partial<PhonePayState> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('eason_hk_phone_pay_v1');
    if (!raw) return {};
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function savePersisted(s: PhonePayState) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        era: s.era,
        doNotDisturb: s.doNotDisturb,
        wallpaperPhotoId: s.wallpaperPhotoId,
        favoritePhotoIds: s.favoritePhotoIds,
        developedPhotoIds: s.developedPhotoIds,
        messages: s.messages,
        drafts: s.drafts,
        agenda: s.agenda,
        memos: s.memos,
        walletPasses: s.walletPasses,
        medium: s.medium,
        balance: s.balance,
        activeMtrTrip: s.activeMtrTrip,
        transactions: s.transactions.slice(0, 40),
      })
    );
  } catch {
    // ignore storage quota
  }
}

const persisted = loadPersisted();

export const usePhonePayStore = create<PhonePayState>((set, get) => {
  const commit = (partial: Partial<PhonePayState>) => {
    set(partial);
    savePersisted(get());
  };

  let lastTxKey = '';
  let lastTxAt = 0;

  const recordDeduplicatedTx = (
    txKey: string,
    operator: TransitTransaction['operator'],
    detail: string,
    amount: number,
    medium: PaymentMedium
  ): { ok: boolean; message: string } => {
    const now = Date.now();
    if (txKey === lastTxKey && now - lastTxAt < 1800) {
      return { ok: true, message: '已感應同一筆交易（防重複扣費）' };
    }
    const st = get();
    if (amount < 0 && st.balance + amount < -35) {
      hkSoundscape.playOctopusBeep(false);
      const msg = `餘額不足（現有 HK$${st.balance.toFixed(1)}），請增值或選「阿明代買單程票」`;
      set({ lastTapFeedback: { ok: false, message: msg, balance: st.balance } });
      return { ok: false, message: msg };
    }
    lastTxKey = txKey;
    lastTxAt = now;
    const nextBal = Math.round((st.balance + amount) * 10) / 10;
    const tx: TransitTransaction = {
      id: `tx_${now}`,
      txKey,
      time: storyClockHHMM(),
      operator,
      detail,
      amount,
      medium,
      balanceAfter: nextBal,
    };
    hkSoundscape.playOctopusBeep(true);
    const msg =
      amount < 0
        ? `嘟！${operator} ${detail} · 扣款 HK$${Math.abs(amount).toFixed(1)}（餘額 HK$${nextBal.toFixed(1)}）`
        : `嘟！${operator} ${detail} · +HK$${amount.toFixed(1)}（餘額 HK$${nextBal.toFixed(1)}）`;
    commit({
      balance: nextBal,
      transactions: [tx, ...st.transactions].slice(0, 40),
      lastTapFeedback: { ok: true, message: msg, balance: nextBal },
    });
    return { ok: true, message: msg };
  };

  return {
    era: (persisted.era as DeviceEra) || '2026_smartphone',
    phoneOpen: false,
    phoneLocked: true,
    doNotDisturb: Boolean(persisted.doNotDisturb),
    activeApp: 'home',
    activeContactId: 'miss_chan',
    typingContactId: null,
    wallpaperPhotoId: persisted.wallpaperPhotoId ?? null,
    favoritePhotoIds: persisted.favoritePhotoIds ?? [],
    developedPhotoIds: persisted.developedPhotoIds ?? [],
    soundMuted: false,
    activeCall: null,
    contacts: INITIAL_CONTACTS,
    messages: persisted.messages ?? INITIAL_MESSAGES,
    drafts: persisted.drafts ?? { miss_chan: '我啱啱喺畢打街收工，好快到...' },
    notifications: [
      {
        id: 'n1',
        app: '訊息',
        title: '陳小姐',
        body: '剛寄出咗封信，喺康樂廣場郵政總局。',
        time: '17:42',
      },
      {
        id: 'n2',
        app: '出行',
        title: '天星小輪末班提醒',
        body: '中環七號碼頭往尖沙咀末班船 23:30 開出。',
        time: '18:00',
      },
    ],
    agenda: persisted.agenda ?? INITIAL_AGENDA,
    memos: persisted.memos ?? ['畢打街轉角影 35mm 叮叮車', '七號碼頭鐘樓望九龍 ICC'],
    walletPasses: persisted.walletPasses ?? INITIAL_PASSES,
    musicPlaying: false,
    currentTrackIndex: 0,

    medium: (persisted.medium as PaymentMedium) || 'mobile_octopus',
    balance: typeof persisted.balance === 'number' ? persisted.balance : 68.5,
    activeMtrTrip: persisted.activeMtrTrip ?? null,
    transactions: persisted.transactions ?? [],
    lastTapFeedback: null,

    setEra: (era) => {
      const nextMedium = era === '2026_smartphone' ? get().medium : 'physical_card';
      commit({ era, medium: nextMedium });
    },

    togglePhone: (force) => {
      const next = typeof force === 'boolean' ? force : !get().phoneOpen;
      set({ phoneOpen: next });
      hkSoundscape.setDialogueDucking(next && get().activeCall !== null);
    },

    unlockPhone: () => set({ phoneLocked: false, activeApp: 'home' }),
    lockPhone: () => set({ phoneLocked: true, activeApp: 'home' }),
    toggleDnd: () => commit({ doNotDisturb: !get().doNotDisturb }),
    setActiveApp: (activeApp) => set({ activeApp, phoneLocked: false }),
    setActiveContact: (activeContactId) => set({ activeContactId }),
    setDraft: (contactId, text) => commit({ drafts: { ...get().drafts, [contactId]: text } }),

    sendChatMessage: (contactId, rawText, extra) => {
      const text = rawText.trim();
      if (!text && !extra?.photoDataUrl && !extra?.locationLabel) return;
      const st = get();
      const time = storyClockHHMM();
      const msg: ChatMessage = {
        id: `msg_${Date.now()}`,
        sender: 'me',
        text: text || (extra?.locationLabel ? `📍 分享位置：${extra.locationLabel}` : '📷 傳送了一張現場照片'),
        time,
        photoDataUrl: extra?.photoDataUrl,
        locationLabel: extra?.locationLabel,
        read: false,
      };
      const thread = [...(st.messages[contactId] ?? []), msg];
      const nextDrafts = { ...st.drafts, [contactId]: '' };
      commit({
        messages: { ...st.messages, [contactId]: thread },
        drafts: nextDrafts,
        typingContactId: contactId,
      });

      const contact = st.contacts.find((c) => c.id === contactId);
      if (contact) {
        window.setTimeout(() => {
          const cur = get();
          const replyText = contact.contextualReply(text, Boolean(extra?.photoDataUrl), Boolean(extra?.locationLabel));
          const replyTime = storyClockHHMM();
          const curThread = (cur.messages[contactId] ?? []).map((m) =>
            m.id === msg.id ? { ...m, read: true } : m
          );
          const reply: ChatMessage = {
            id: `rep_${Date.now()}`,
            sender: 'them',
            text: replyText,
            time: replyTime,
            read: true,
          };
          if (!cur.doNotDisturb) hkSoundscape.playPhoneChime('msg');
          commit({
            typingContactId: cur.typingContactId === contactId ? null : cur.typingContactId,
            messages: { ...cur.messages, [contactId]: [...curThread, reply] },
            notifications: [
              { id: `nt_${Date.now()}`, app: '訊息', title: contact.name, body: replyText, time: replyTime },
              ...cur.notifications.slice(0, 7),
            ],
          });
        }, 1500);
      }
    },

    startCall: (contactId) => {
      hkSoundscape.playPhoneChime('call');
      hkSoundscape.setDialogueDucking(true);
      set({ activeCall: { contactId, status: 'ringing', seconds: 0 }, activeApp: 'calls', phoneLocked: false });
      window.setTimeout(() => {
        const cur = get().activeCall;
        if (cur && cur.contactId === contactId && cur.status === 'ringing') {
          set({ activeCall: { ...cur, status: 'connected' } });
        }
      }, 1100);
    },

    triggerIncomingCall: (contactId) => {
      if (!get().doNotDisturb) hkSoundscape.playPhoneChime('call');
      set({
        phoneOpen: true,
        activeCall: { contactId, status: 'incoming', seconds: 0 },
      });
    },

    simulateTunnelDrop: () => {
      const cur = get().activeCall;
      if (!cur) return;
      set({ activeCall: { ...cur, status: 'tunnel_dropped' } });
      hkSoundscape.setDialogueDucking(false);
    },

    answerCall: () => {
      const cur = get().activeCall;
      if (!cur) return;
      hkSoundscape.setDialogueDucking(true);
      set({ activeCall: { ...cur, status: 'connected' }, activeApp: 'calls', phoneLocked: false });
    },

    hangupCall: () => {
      hkSoundscape.setDialogueDucking(false);
      set({ activeCall: null });
    },

    playVoicemail: (contactId) => {
      hkSoundscape.setDialogueDucking(true);
      set({ activeCall: { contactId, status: 'voicemail', seconds: 0 }, activeApp: 'calls', phoneLocked: false });
    },

    setWallpaper: (wallpaperPhotoId) => commit({ wallpaperPhotoId }),

    toggleFavoritePhoto: (photoId) => {
      const favs = get().favoritePhotoIds;
      const next = favs.includes(photoId) ? favs.filter((id) => id !== photoId) : [...favs, photoId];
      commit({ favoritePhotoIds: next });
    },

    developFilmPhoto: (photoId) => {
      const dev = get().developedPhotoIds;
      if (!dev.includes(photoId)) commit({ developedPhotoIds: [...dev, photoId] });
    },

    toggleSoundMute: () => {
      const next = !get().soundMuted;
      hkSoundscape.setMuted(next);
      set({ soundMuted: next });
    },

    addMemo: (note) => {
      const trimmed = note.trim();
      if (!trimmed) return;
      commit({ memos: [trimmed, ...get().memos].slice(0, 20) });
    },

    deleteMemo: (index) => {
      commit({ memos: get().memos.filter((_, i) => i !== index) });
    },

    toggleAgendaDone: (id) => {
      commit({
        agenda: get().agenda.map((a) => (a.id === id ? { ...a, done: !a.done } : a)),
      });
    },

    addPass: (pass) => {
      const existing = get().walletPasses;
      if (existing.some((p) => p.id === pass.id)) return;
      commit({ walletPasses: [pass, ...existing].slice(0, 12) });
    },

    toggleMusicPlay: () => set({ musicPlaying: !get().musicPlaying }),
    stepMusicTrack: (delta) => {
      const len = RADIO_TRACKS.length;
      const next = (get().currentTrackIndex + delta + len) % len;
      set({ currentTrackIndex: next, musicPlaying: true });
    },

    setMedium: (medium) => {
      if (medium === 'mobile_octopus' && get().era !== '2026_smartphone') return;
      commit({ medium });
    },

    topUpOctopus: (amount) => {
      recordDeduplicatedTx(`topup_${Date.now()}`, '八達通增值', '模擬櫃檯增值', amount, get().medium);
    },

    tapMtrGate: (station, isExit, destinationFare = 10.5) => {
      const st = get();
      if (!isExit) {
        if (st.activeMtrTrip) {
          hkSoundscape.playOctopusBeep(false);
          const msg = `已在閘內（起點：${st.activeMtrTrip.entryStation}），請先出閘或到客務中心處理`;
          set({ lastTapFeedback: { ok: false, message: msg, balance: st.balance } });
          return { ok: false, message: msg };
        }
        hkSoundscape.playOctopusBeep(true);
        const msg = `嘟！港鐵入閘成功 · ${station}（介質：${st.medium === 'mobile_octopus' ? '手機八達通' : st.medium === 'physical_card' ? '實體八達通' : '單程票'}）`;
        commit({
          activeMtrTrip: { entryStation: station, medium: st.medium, enteredAt: storyClockHHMM() },
          lastTapFeedback: { ok: true, message: msg, balance: st.balance },
        });
        return { ok: true, message: msg };
      }

      if (!st.activeMtrTrip) {
        hkSoundscape.playOctopusBeep(false);
        const msg = '未偵測到入閘紀錄（漏拍），請使用「客務中心重設」入口';
        set({ lastTapFeedback: { ok: false, message: msg, balance: st.balance } });
        return { ok: false, message: msg };
      }
      if (st.activeMtrTrip.medium !== st.medium) {
        hkSoundscape.playOctopusBeep(false);
        const msg = '刷錯介質不開閘！出閘須使用與入閘相同的八達通／單程票';
        set({ lastTapFeedback: { ok: false, message: msg, balance: st.balance } });
        return { ok: false, message: msg };
      }
      const res = recordDeduplicatedTx(
        `mtr_${st.activeMtrTrip.entryStation}_${station}_${st.activeMtrTrip.enteredAt}`,
        '港鐵 MTR',
        `${st.activeMtrTrip.entryStation} → ${station}`,
        -destinationFare,
        st.medium
      );
      if (res.ok) commit({ activeMtrTrip: null });
      return res;
    },

    tapBusFare: (route, fare, rebate = 0) => {
      return recordDeduplicatedTx(
        `bus_${route}_${Math.floor(Date.now() / 3000)}`,
        '專營巴士',
        rebate > 0 ? `${route}（分段回贈 -HK$${rebate.toFixed(1)}）` : `${route} 上車拍卡`,
        -(fare - rebate),
        get().medium
      );
    },

    tapTramExit: (stopName) => {
      return recordDeduplicatedTx(
        `tram_exit_${stopName}_${Math.floor(Date.now() / 3000)}`,
        '香港電車',
        `前門落車拍卡 · ${stopName}`,
        -3.0,
        get().medium
      );
    },

    tapFerryOrOther: (operator, detail, fare) => {
      return recordDeduplicatedTx(
        `other_${operator}_${detail}_${Math.floor(Date.now() / 3000)}`,
        operator,
        detail,
        -fare,
        get().medium
      );
    },

    buyFriendSingleTicket: (detail) => {
      hkSoundscape.playOctopusBeep(true);
      const st = get();
      const tx: TransitTransaction = {
        id: `tx_friend_${Date.now()}`,
        txKey: `friend_${Date.now()}`,
        time: storyClockHHMM(),
        operator: '港鐵 MTR',
        detail: `朋友阿明代買單程票 · ${detail}`,
        amount: 0,
        medium: 'single_ticket',
        balanceAfter: st.balance,
      };
      const msg = `阿明幫你買咗張單程票（${detail}），唔會鎖死行程！`;
      commit({
        transactions: [tx, ...st.transactions].slice(0, 40),
        lastTapFeedback: { ok: true, message: msg, balance: st.balance },
      });
      return { ok: true, message: msg };
    },

    resetMtrGateAtCustomerService: () => {
      hkSoundscape.playOctopusBeep(true);
      commit({
        activeMtrTrip: null,
        lastTapFeedback: { ok: true, message: '港鐵客務中心已重設異常閘機紀錄，可重新拍卡出入', balance: get().balance },
      });
    },
  };
});
