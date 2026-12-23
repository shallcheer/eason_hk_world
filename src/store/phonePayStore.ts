import { create } from 'zustand';
import { hkSoundscape } from '../audio/hkSoundscape';

export type DeviceEra = '1998_pager' | '2003_flip' | '2026_smartphone';
export type PhoneAppTab = 'home' | 'chat' | 'calls' | 'octopus' | 'go' | 'album' | 'daily';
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
  unlocked: boolean;
  voicemail: string;
  autoReply: string;
}

export interface TransitTransaction {
  id: string;
  txKey: string;
  time: string;
  operator: '港鐵 MTR' | '專營巴士' | '香港電車' | '天星小輪' | '山頂纜車' | '紅的士' | '八達通增值';
  detail: string;
  amount: number; // negative = fare deduction, positive = top-up / rebate
  medium: PaymentMedium;
  balanceAfter: number;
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

interface PhonePayState {
  // M01-M08 Pocket Phone
  era: DeviceEra;
  phoneOpen: boolean;
  phoneLocked: boolean;
  doNotDisturb: boolean;
  activeApp: PhoneAppTab;
  activeContactId: string;
  wallpaperPhotoId: string | null;
  favoritePhotoIds: string[];
  developedPhotoIds: string[];
  soundMuted: boolean;
  activeCall: { contactId: string; status: 'ringing' | 'connected' | 'voicemail' | 'tunnel_dropped'; seconds: number } | null;
  contacts: StoryContact[];
  messages: Record<string, ChatMessage[]>;
  drafts: Record<string, string>;
  notifications: PhoneNotification[];
  agenda: DailyAgendaItem[];
  memos: string[];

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
  answerCall: () => void;
  hangupCall: () => void;
  playVoicemail: (contactId: string) => void;
  setWallpaper: (photoId: string | null) => void;
  toggleFavoritePhoto: (photoId: string) => void;
  developFilmPhoto: (photoId: string) => void;
  toggleSoundMute: () => void;
  addMemo: (note: string) => void;
  toggleAgendaDone: (id: string) => void;

  // Transit Pay Actions (idempotent txKey protection!)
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

const STORAGE_KEY = 'eason_hk_phone_pay_v1';

const INITIAL_CONTACTS: StoryContact[] = [
  {
    id: 'miss_chan',
    name: '陳小姐',
    role: '郵政總局 · 舊日來信',
    unlocked: true,
    voicemail: '「喂，我喺康樂廣場郵局門口等咗陣，如果你拎完相機仲趕得切，七點半天星七號碼頭見啦。」',
    autoReply: '收到啦！我剛到中環海濱長廊，慢慢行過嚟唔使急。',
  },
  {
    id: 'ah_ming',
    name: '阿明',
    role: '中環舊同事',
    unlocked: true,
    voicemail: '「收工未呀？畢打街落緊微雨，一陣去唔去蘭桂坊飲杯嘢，定係返屋企食冬至飯？」',
    autoReply: '得閒一齊搭叮叮去銅鑼灣！如果八達通唔夠錢我幫你買張單程飛先。',
  },
  {
    id: 'uncle_chow',
    name: '老周相機行',
    role: '二手 35mm 菲林機鋪',
    unlocked: true,
    voicemail: '「後生仔，你留嗰部 35mm 旁軸機調好測光啦，過嚟拎機順便試影一卷 500T。」',
    autoReply: '鋪頭開到九點半，影完底片記得拎過嚟顯影！',
  },
  {
    id: 'hk_taxi',
    name: '中環紅的士電召台',
    role: '夜間上落客點接載',
    unlocked: true,
    voicemail: '「中環上車請講明街口，半夜上太平山請留意霧燈路段。」',
    autoReply: '司機已接單，預計 3 分鐘到達畢打街口上落客點。',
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
    dateLabel: '今日 18:30',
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
    location: '香港摩天輪 · 海濱廣場',
    targetXZ: [267, -264],
    done: false,
  },
];

function nowHHMM(): string {
  return new Date().toLocaleTimeString('zh-HK', { hour: '2-digit', minute: '2-digit', hour12: false });
}

function loadPersisted(): Partial<PhonePayState> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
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
    // Task N01: Idempotent guard prevents double charge on frame drops / rapid re-taps
    if (txKey === lastTxKey && now - lastTxAt < 1800) {
      return { ok: true, message: '已感應同一筆交易（防重複扣費）' };
    }
    const st = get();
    if (amount < 0 && st.balance + amount < -35) {
      hkSoundscape.playOctopusBeep(false);
      const msg = `餘額不足（現有 HK$${st.balance.toFixed(1)}），請增值或選「朋友代買單程票」`;
      set({ lastTapFeedback: { ok: false, message: msg, balance: st.balance } });
      return { ok: false, message: msg };
    }
    lastTxKey = txKey;
    lastTxAt = now;
    const nextBal = Math.round((st.balance + amount) * 10) / 10;
    const tx: TransitTransaction = {
      id: `tx_${now}`,
      txKey,
      time: nowHHMM(),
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

    medium: (persisted.medium as PaymentMedium) || 'mobile_octopus',
    balance: typeof persisted.balance === 'number' ? persisted.balance : 68.5,
    activeMtrTrip: persisted.activeMtrTrip ?? null,
    transactions: persisted.transactions ?? [],
    lastTapFeedback: null,

    setEra: (era) => {
      // Task M01: Older eras do not have mobile wallet — switch to physical card automatically
      const nextMedium = era === '2026_smartphone' ? get().medium : 'physical_card';
      commit({ era, medium: nextMedium });
    },

    togglePhone: (force) => {
      const next = typeof force === 'boolean' ? force : !get().phoneOpen;
      set({ phoneOpen: next });
      hkSoundscape.setDialogueDucking(next && get().activeCall !== null);
    },

    unlockPhone: () => set({ phoneLocked: false }),
    lockPhone: () => set({ phoneLocked: true, activeApp: 'home' }),
    toggleDnd: () => commit({ doNotDisturb: !get().doNotDisturb }),
    setActiveApp: (activeApp) => set({ activeApp, phoneLocked: false }),
    setActiveContact: (activeContactId) => set({ activeContactId }),
    setDraft: (contactId, text) => commit({ drafts: { ...get().drafts, [contactId]: text } }),

    sendChatMessage: (contactId, rawText, extra) => {
      const text = rawText.trim();
      if (!text && !extra?.photoDataUrl && !extra?.locationLabel) return;
      const st = get();
      const msg: ChatMessage = {
        id: `msg_${Date.now()}`,
        sender: 'me',
        text: text || (extra?.locationLabel ? `📍 分享位置：${extra.locationLabel}` : '📷 傳送了一張現場照片'),
        time: nowHHMM(),
        photoDataUrl: extra?.photoDataUrl,
        locationLabel: extra?.locationLabel,
        read: false,
      };
      const thread = [...(st.messages[contactId] ?? []), msg];
      const nextDrafts = { ...st.drafts, [contactId]: '' };
      commit({ messages: { ...st.messages, [contactId]: thread }, drafts: nextDrafts });

      // Realistic read delay + character schedule reply (Task M05)
      const contact = st.contacts.find((c) => c.id === contactId);
      if (contact) {
        window.setTimeout(() => {
          const cur = get();
          const curThread = (cur.messages[contactId] ?? []).map((m) =>
            m.id === msg.id ? { ...m, read: true } : m
          );
          const reply: ChatMessage = {
            id: `rep_${Date.now()}`,
            sender: 'them',
            text: contact.autoReply,
            time: nowHHMM(),
            read: true,
          };
          if (!cur.doNotDisturb) hkSoundscape.playPhoneChime('msg');
          commit({
            messages: { ...cur.messages, [contactId]: [...curThread, reply] },
            notifications: [
              { id: `nt_${Date.now()}`, app: '訊息', title: contact.name, body: contact.autoReply, time: nowHHMM() },
              ...cur.notifications.slice(0, 7),
            ],
          });
        }, 1600);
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
      }, 1200);
    },

    answerCall: () => {
      const cur = get().activeCall;
      if (!cur) return;
      hkSoundscape.setDialogueDucking(true);
      set({ activeCall: { ...cur, status: 'connected' } });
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

    toggleAgendaDone: (id) => {
      commit({
        agenda: get().agenda.map((a) => (a.id === id ? { ...a, done: !a.done } : a)),
      });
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
          activeMtrTrip: { entryStation: station, medium: st.medium, enteredAt: nowHHMM() },
          lastTapFeedback: { ok: true, message: msg, balance: st.balance },
        });
        return { ok: true, message: msg };
      }

      if (!st.activeMtrTrip) {
        hkSoundscape.playOctopusBeep(false);
        const msg = '未偵測到入閘紀錄（漏拍），請使用下方「客務中心補辦」入口';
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
      const res = recordDeduplicatedTx(
        `bus_${route}_${Math.floor(Date.now() / 3000)}`,
        '專營巴士',
        rebate > 0 ? `${route}（分段回贈 -HK$${rebate.toFixed(1)}）` : `${route} 上車拍卡`,
        -(fare - rebate),
        get().medium
      );
      return res;
    },

    tapTramExit: (stopName) => {
      // Task N05: Hong Kong Tramways — board at rear (no tap), tap once at front door exit (HK$3.0)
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
        time: nowHHMM(),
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
