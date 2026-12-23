import React, { useState } from 'react';
import {
  Bell,
  Car,
  CheckCircle2,
  Ship,
  Smartphone,
  Train,
  TramFront,
  X,
} from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { usePhonePayStore } from '../store/phonePayStore';

export type RideMode = 'taxi' | 'mtr' | 'bus' | 'tram' | 'ferry';

interface DestinationOption {
  id: string;
  name: string;
  subtitle: string;
  xz: [number, number];
  yaw: number;
  fare: number;
  etaSec: number;
}

const CENTRAL_DESTINATIONS: DestinationOption[] = [
  { id: 'pier7', name: '中環七號天星碼頭', subtitle: '鐘樓海濱 · 往尖沙咀渡輪', xz: [154, -506], yaw: 0.15, fare: 29, etaSec: 4 },
  { id: 'gpo', name: '康樂廣場 · 郵政總局', subtitle: '《十面埋伏》掛號回執', xz: [35.1, -152.8], yaw: 0.4, fare: 29, etaSec: 3 },
  { id: 'pedder', name: '畢打街 × 德輔道中', subtitle: '港鐵中環站 D1/G 口', xz: [-149.6, 24.2], yaw: 0.0, fare: 29, etaSec: 3 },
  { id: 'statue', name: '皇后像廣場 · 遮打道', subtitle: '中環聖誕樹與終審法院', xz: [82, -26], yaw: -0.35, fare: 29, etaSec: 3 },
  { id: 'lkf', name: '蘭桂坊 · 德己立街', subtitle: '斜坡夜色街區', xz: [-345, 96], yaw: -1.1, fare: 34, etaSec: 5 },
  { id: 'wheel', name: '香港摩天輪 · 九號碼頭', subtitle: '海濱玻璃拱頂長廊', xz: [267, -264], yaw: 0.6, fare: 31, etaSec: 4 },
];

interface TransitRideModalProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Tasks G06, G07, G08, G09, G10, G11, M09:
 * Interactive in-Central Hong Kong Transit Boarding & Ride Experience:
 * - Red Taxi Cantonese driver dialogue, fare quote, cancel free, kerbside drop-off (G07, G08)
 * - Double-decker Bus (upper/lower deck + press bell), Tram (rear board / front tap), Star Ferry, MTR (G06, G09-G11)
 * - Task M09: Open & browse PocketPhone while seated on board without cancelling the ride!
 */
export const TransitRideModal: React.FC<TransitRideModalProps> = ({ open, onClose }) => {
  const { teleportInDistrict, showToast } = useGameStore();
  const {
    balance,
    togglePhone,
    tapMtrGate,
    tapBusFare,
    tapTramExit,
    tapFerryOrOther,
    activeMtrTrip,
  } = usePhonePayStore();

  const [mode, setMode] = useState<RideMode>('taxi');
  const [selectedDest, setSelectedDest] = useState<DestinationOption>(CENTRAL_DESTINATIONS[0]);
  const [deck, setDeck] = useState<'upper' | 'lower'>('upper');
  const [bellPressed, setBellPressed] = useState(false);
  const [ridePhase, setRidePhase] = useState<'dialogue' | 'riding' | 'arrived'>('dialogue');
  const [driverLine, setDriverLine] = useState('「後生仔，去邊度呀？中環呢帶塞唔塞都幫你兜最近安全落客位。」');

  if (!open) return null;

  const startRide = () => {
    setBellPressed(false);
    setRidePhase('riding');
    if (mode === 'taxi') {
      setDriverLine(`「好！去${selectedDest.name}，車費大約 HK$${selectedDest.fare}，扣好安全帶開車啦。」`);
    } else if (mode === 'mtr') {
      if (!activeMtrTrip) tapMtrGate('中環站', false);
      setDriverLine('「請勿靠近車門 · Please stand back from the doors. 列車正駛往下一站。」');
    } else if (mode === 'bus') {
      tapBusFare('中環循環線', 6.4, 1.2);
      setDriverLine(`「已上車拍卡，坐喺${deck === 'upper' ? '上層車頭睇維港' : '下層近落車門'}，落車前記得撳鐘！」`);
    } else if (mode === 'tram') {
      setDriverLine('「叮叮！後門登車免拍卡，坐穩欣賞德輔道中街景，前門落車先嘟八達通 HK$3.0。」');
    } else {
      tapFerryOrOther('天星小輪', deck === 'upper' ? '七號上層甲板' : '七號下層機艙', deck === 'upper' ? 5.0 : 4.0);
      setDriverLine('「嗚——天星小輪離岸中，可翻式木椅隨海浪微晃，維港兩岸燈火正徐徐展開。」');
    }
  };

  const completeArrival = () => {
    if (mode === 'taxi') {
      tapFerryOrOther('紅的士', `安全路邊落客 · ${selectedDest.name}`, selectedDest.fare);
    } else if (mode === 'tram') {
      tapTramExit(selectedDest.name);
    } else if (mode === 'mtr') {
      tapMtrGate(selectedDest.name, true, 5.5);
    }
    teleportInDistrict([selectedDest.xz[0], 0, selectedDest.xz[1]], selectedDest.yaw, selectedDest.name);
    setRidePhase('arrived');
    showToast(`已安全落車抵達：${selectedDest.name}（隨身物品與相機已保留）`);
  };

  const resetAndClose = () => {
    setRidePhase('dialogue');
    setBellPressed(false);
    onClose();
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 62,
        background: 'rgba(3, 6, 12, 0.76)',
        backdropFilter: 'blur(10px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 18,
      }}
      onClick={resetAndClose}
    >
      <div
        className="hk-glass-strong"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(660px, 94vw)',
          borderRadius: 16,
          border: '1px solid rgba(217,167,96,0.48)',
          padding: '16px 20px',
          color: '#f4efe6',
          display: 'flex',
          flexDirection: 'column',
          gap: 13,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontFamily: 'var(--font-serif)', fontSize: 17, fontWeight: 600, color: '#f8d493' }}>
              香港交通接駁 · 截的士 / 搭叮叮 / 巴士 / 渡輪（G06–G11 · M09）
            </div>
            <div style={{ fontSize: 11, color: '#9da6b5', marginTop: 2 }}>
              八達通餘額 HK${balance.toFixed(1)} · 乘車期間可隨時掏出手機刷訊息（M09）
            </div>
          </div>
          <button onClick={resetAndClose} style={iconBtn}><X size={15} /></button>
        </div>

        {/* Transit Mode Selector */}
        {ridePhase === 'dialogue' && (
          <>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {(
                [
                  { id: 'taxi', label: '紅的士對話', icon: <Car size={13} /> },
                  { id: 'tram', label: '港島叮叮車', icon: <TramFront size={13} /> },
                  { id: 'bus', label: '雙層巴士', icon: <Bell size={13} /> },
                  { id: 'ferry', label: '天星小輪', icon: <Ship size={13} /> },
                  { id: 'mtr', label: '港鐵 MTR', icon: <Train size={13} /> },
                ] as { id: RideMode; label: string; icon: React.ReactNode }[]
              ).map((m) => (
                <button
                  key={m.id}
                  onClick={() => setMode(m.id)}
                  style={{
                    ...chipBtn,
                    borderColor: mode === m.id ? '#f5c67a' : 'rgba(255,255,255,0.14)',
                    background: mode === m.id ? 'rgba(217,167,96,0.22)' : 'rgba(255,255,255,0.05)',
                    color: mode === m.id ? '#fde68a' : '#e2e8f0',
                  }}
                >
                  {m.icon} {m.label}
                </button>
              ))}
            </div>

            {(mode === 'bus' || mode === 'ferry' || mode === 'tram') && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
                <span style={{ color: '#9da6b5' }}>選擇艙層／樓層：</span>
                <button onClick={() => setDeck('upper')} style={deck === 'upper' ? activeBtn : chipBtn}>
                  上層觀景座
                </button>
                <button onClick={() => setDeck('lower')} style={deck === 'lower' ? activeBtn : chipBtn}>
                  下層近落車門
                </button>
              </div>
            )}

            <div style={{ padding: '10px 12px', borderRadius: 10, background: 'rgba(255,255,255,0.04)', fontSize: 12.5, color: '#fde68a' }}>
              {driverLine}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {CENTRAL_DESTINATIONS.map((d) => (
                <button
                  key={d.id}
                  onClick={() => setSelectedDest(d)}
                  style={{
                    textAlign: 'left',
                    padding: '9px 11px',
                    borderRadius: 10,
                    border: selectedDest.id === d.id ? '1px solid #f5c67a' : '1px solid rgba(255,255,255,0.12)',
                    background: selectedDest.id === d.id ? 'rgba(217,167,96,0.18)' : 'rgba(255,255,255,0.04)',
                    color: '#f4efe6',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ fontSize: 12.5, fontWeight: 600 }}>{d.name}</div>
                  <div style={{ fontSize: 10.5, color: '#9da6b5', marginTop: 2 }}>{d.subtitle}</div>
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button onClick={resetAndClose} style={chipBtn}>取消（不扣款）</button>
              <button onClick={startRide} style={activeBtn}>
                確認上車 · 前往「{selectedDest.name}」
              </button>
            </div>
          </>
        )}

        {/* IN-TRANSIT CABIN VIEW (Supports M09 browsing PocketPhone while riding!) */}
        {ridePhase === 'riding' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div
              style={{
                padding: 16,
                borderRadius: 12,
                background: 'linear-gradient(135deg, rgba(16, 36, 56, 0.75), rgba(8, 13, 24, 0.9))',
                border: '1px solid rgba(91, 232, 169, 0.35)',
              }}
            >
              <div style={{ fontSize: 11, color: '#6ee7b7', letterSpacing: '0.1em' }}>
                行駛中 · 目的地：{selectedDest.name}（{deck === 'upper' ? '上層' : '下層'}）
              </div>
              <div style={{ fontSize: 13.5, marginTop: 6, lineHeight: 1.6 }}>{driverLine}</div>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                onClick={() => togglePhone(true)}
                style={{ ...chipBtn, color: '#fde68a', borderColor: 'rgba(217,167,96,0.45)' }}
              >
                <Smartphone size={13} /> 乘車刷手機（看訊息／聽電台）
              </button>
              {mode === 'bus' && (
                <button
                  onClick={() => {
                    setBellPressed(true);
                    showToast('叮噹！已按落車鐘，下一站停穩後開門');
                  }}
                  style={bellPressed ? activeBtn : chipBtn}
                >
                  <Bell size={13} /> {bellPressed ? '已按落車鐘（準備停站）' : '按巴士落車鐘'}
                </button>
              )}
              <button onClick={completeArrival} style={{ ...activeBtn, marginLeft: 'auto' }}>
                <CheckCircle2 size={13} /> 車停穩 · 結算並安全落車
              </button>
            </div>
          </div>
        )}

        {ridePhase === 'arrived' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'center', padding: '14px 0' }}>
            <CheckCircle2 size={30} color="#6ee7b7" />
            <div style={{ fontSize: 15, fontWeight: 600 }}>已抵達 {selectedDest.name}</div>
            <div style={{ fontSize: 12, color: '#9da6b5' }}>
              已停靠安全行人路並完成車費結算，隨身手機與相機狀態完好保留。
            </div>
            <button onClick={resetAndClose} style={activeBtn}>步出車廂繼續探索</button>
          </div>
        )}
      </div>
    </div>
  );
};

const iconBtn: React.CSSProperties = {
  width: 30,
  height: 30,
  borderRadius: 8,
  border: '1px solid rgba(244,239,230,0.16)',
  background: 'rgba(255,255,255,0.06)',
  color: '#f4efe6',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
};

const chipBtn: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 5,
  padding: '7px 11px',
  borderRadius: 9,
  border: '1px solid rgba(255,255,255,0.14)',
  background: 'rgba(255,255,255,0.06)',
  color: '#e2e8f0',
  fontSize: 12,
  cursor: 'pointer',
};

const activeBtn: React.CSSProperties = {
  ...chipBtn,
  borderColor: 'rgba(217,167,96,0.58)',
  background: 'rgba(217,167,96,0.24)',
  color: '#fde68a',
};
