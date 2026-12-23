import React, { useState } from 'react';
import {
  BellOff,
  Calendar,
  Camera,
  CreditCard,
  Heart,
  Lock,
  MapPin,
  MessageSquare,
  Navigation,
  Phone,
  PhoneCall,
  PhoneOff,
  Send,
  Smartphone,
  Sparkles,
  Train,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { DeviceEra, PaymentMedium, usePhonePayStore } from '../store/phonePayStore';
import { useGameStore } from '../store/gameStore';
import { formatDecimalHour } from '../scene/hkAstronomy';
import { DISTRICTS } from '../data/worldData';
import { t, UI_TEXT } from '../i18n/translations';
import { computeWalkingRoute } from '../scene/navigation';
import { hkSoundscape } from '../audio/hkSoundscape';

const ERA_LABELS: Record<DeviceEra, string> = {
  '1998_pager': '1998 傳呼/按鍵機',
  '2003_flip': '2003 翻蓋按鍵機',
  '2026_smartphone': '2026 智能手機',
};

export const PocketPhone: React.FC = () => {
  const {
    era,
    phoneOpen,
    phoneLocked,
    doNotDisturb,
    activeApp,
    activeContactId,
    wallpaperPhotoId,
    favoritePhotoIds,
    developedPhotoIds,
    soundMuted,
    activeCall,
    contacts,
    messages,
    drafts,
    notifications,
    agenda,
    memos,
    medium,
    balance,
    activeMtrTrip,
    transactions,
    lastTapFeedback,
    setEra,
    togglePhone,
    unlockPhone,
    lockPhone,
    toggleDnd,
    setActiveApp,
    setActiveContact,
    setDraft,
    sendChatMessage,
    startCall,
    hangupCall,
    playVoicemail,
    setWallpaper,
    toggleFavoritePhoto,
    developFilmPhoto,
    toggleSoundMute,
    addMemo,
    toggleAgendaDone,
    setMedium,
    topUpOctopus,
    tapMtrGate,
    tapBusFare,
    tapTramExit,
    tapFerryOrOther,
    buyFriendSingleTicket,
    resetMtrGateAtCustomerService,
  } = usePhonePayStore();

  const {
    hourOfDay,
    weather,
    currentDistrict,
    currentStreet,
    playerPosition,
    photos,
    settings,
    setWaypoint,
    showToast,
  } = useGameStore();

  const [memoInput, setMemoInput] = useState('');
  const lang = settings.language;

  if (!phoneOpen) return null;

  const isLegacy = era !== '2026_smartphone';
  const wallpaperPhoto = photos.find((p) => p.id === wallpaperPhotoId);
  const currentContact = contacts.find((c) => c.id === activeContactId) ?? contacts[0];
  const currentThread = messages[currentContact.id] ?? [];
  const currentDraft = drafts[currentContact.id] ?? '';

  const navigateFromPhone = (label: string, target: [number, number]) => {
    const route = computeWalkingRoute(playerPosition[0], playerPosition[2], target[0], target[1]);
    setWaypoint({ x: target[0], z: target[1], label, category: 'entrance', route });
    showToast(`手機導航已設定：${label}`);
  };

  return (
    <div
      style={{
        position: 'fixed',
        right: 24,
        bottom: settings.letterbox ? 56 : 24,
        zIndex: 45,
        width: settings.largeText ? 364 : 332,
        height: 590,
        borderRadius: isLegacy ? 18 : 30,
        background: isLegacy
          ? 'linear-gradient(180deg, #1b2228 0%, #101519 100%)'
          : 'linear-gradient(180deg, #0b111c 0%, #060a12 100%)',
        border: isLegacy
          ? '3px solid rgba(148, 163, 184, 0.45)'
          : '2px solid rgba(217, 167, 96, 0.52)',
        boxShadow: '0 26px 70px rgba(0, 0, 0, 0.82)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        color: '#f4efe6',
        pointerEvents: 'auto',
      }}
    >
      {/* Top Status Bar (Time, Era Switcher, DND, Audio, Close) */}
      <div
        style={{
          padding: '9px 14px 7px',
          background: 'rgba(4, 7, 14, 0.9)',
          borderBottom: '1px solid rgba(244, 239, 230, 0.08)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: 11,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontFamily: 'monospace', color: '#f8d493' }}>
          <span>{formatDecimalHour(hourOfDay)}</span>
          <span style={{ color: 'rgba(244,239,230,0.45)' }}>HKT</span>
          {doNotDisturb && <BellOff size={11} color="#94a3b8" />}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <select
            value={era}
            onChange={(e) => setEra(e.target.value as DeviceEra)}
            aria-label="Device Era"
            style={{
              background: 'rgba(255,255,255,0.06)',
              color: '#cbd5e1',
              border: '1px solid rgba(255,255,255,0.12)',
              borderRadius: 6,
              fontSize: 10,
              padding: '2px 5px',
              cursor: 'pointer',
            }}
          >
            {(Object.keys(ERA_LABELS) as DeviceEra[]).map((k) => (
              <option key={k} value={k} style={{ background: '#0b111c' }}>
                {ERA_LABELS[k]}
              </option>
            ))}
          </select>
          <button
            onClick={toggleSoundMute}
            title={soundMuted ? '取消靜音' : '靜音環境與手機聲'}
            style={miniIconBtn}
          >
            {soundMuted ? <VolumeX size={12} /> : <Volume2 size={12} />}
          </button>
          <button onClick={() => togglePhone(false)} title="收起手機 [P]" style={miniIconBtn}>
            <X size={13} />
          </button>
        </div>
      </div>

      {/* LOCK SCREEN (Task M03) */}
      {phoneLocked ? (
        <div
          style={{
            flex: 1,
            position: 'relative',
            padding: '24px 18px 18px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            background: wallpaperPhoto
              ? `linear-gradient(180deg, rgba(6,10,18,0.58), rgba(6,10,18,0.86)), url(${wallpaperPhoto.dataUrl}) center/cover`
              : isLegacy
                ? 'linear-gradient(180deg, #1b2e26 0%, #101c18 100%)'
                : 'radial-gradient(circle at 50% 18%, #1a2c44 0%, #070d18 70%)',
          }}
        >
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 10.5, letterSpacing: '0.16em', color: 'rgba(244,239,230,0.65)' }}>
              {t(DISTRICTS[currentDistrict].name, lang)} · {t(UI_TEXT.weather[weather], lang)}
            </div>
            <div
              style={{
                fontSize: 44,
                fontWeight: 300,
                fontFamily: isLegacy ? 'monospace' : 'var(--font-serif)',
                color: isLegacy ? '#86efac' : '#f8f4ec',
                marginTop: 6,
                letterSpacing: '0.06em',
              }}
            >
              {formatDecimalHour(hourOfDay)}
            </div>
            <div style={{ fontSize: 11, color: '#f5c67a', marginTop: 2 }}>
              {isLegacy ? '舊年代通訊終端（無移動錢包）' : `八達通餘額 HK$${balance.toFixed(1)}`}
            </div>
          </div>

          {/* Lock Screen Notifications */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7, maxHeight: 240, overflowY: 'auto' }}>
            {notifications.slice(0, 3).map((n) => (
              <div
                key={n.id}
                onClick={unlockPhone}
                style={{
                  padding: '9px 11px',
                  borderRadius: 10,
                  background: 'rgba(10, 16, 26, 0.78)',
                  border: '1px solid rgba(244,239,230,0.14)',
                  cursor: 'pointer',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: '#f5c67a' }}>
                  <span>{n.app} · {n.title}</span>
                  <span>{n.time}</span>
                </div>
                <div style={{ fontSize: 11.5, color: 'rgba(244,239,230,0.82)', marginTop: 3 }}>{n.body}</div>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button
              onClick={toggleDnd}
              style={{
                padding: '9px 11px',
                borderRadius: 10,
                border: '1px solid rgba(244,239,230,0.16)',
                background: doNotDisturb ? 'rgba(148,163,184,0.22)' : 'rgba(255,255,255,0.05)',
                color: '#cbd5e1',
                fontSize: 11.5,
                cursor: 'pointer',
              }}
            >
              {doNotDisturb ? '勿擾中' : '勿擾'}
            </button>
            <button
              onClick={unlockPhone}
              style={{
                flex: 1,
                padding: '10px 14px',
                borderRadius: 10,
                border: '1px solid rgba(217, 167, 96, 0.6)',
                background: 'rgba(217, 167, 96, 0.24)',
                color: '#fff1d6',
                fontSize: 12.5,
                cursor: 'pointer',
                letterSpacing: '0.1em',
              }}
            >
              解鎖主畫面 →
            </button>
          </div>
        </div>
      ) : (
        /* UNLOCKED APP BODY */
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          {/* App Navigation Pills */}
          <div
            style={{
              display: 'flex',
              gap: 4,
              padding: '7px 8px',
              background: 'rgba(6, 10, 18, 0.92)',
              borderBottom: '1px solid rgba(244,239,230,0.08)',
              overflowX: 'auto',
            }}
          >
            {(
              [
                { id: 'chat', label: '訊息', icon: <MessageSquare size={12} /> },
                { id: 'calls', label: '電話', icon: <Phone size={12} /> },
                { id: 'octopus', label: '八達通', icon: <CreditCard size={12} /> },
                { id: 'go', label: '出行', icon: <Navigation size={12} /> },
                { id: 'album', label: '相簿', icon: <Camera size={12} /> },
                { id: 'daily', label: '日常', icon: <Calendar size={12} /> },
              ] as const
            ).map((tab) => {
              const active = activeApp === tab.id || (activeApp === 'home' && tab.id === 'chat');
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveApp(tab.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                    padding: '5px 8px',
                    borderRadius: 8,
                    border: active ? '1px solid rgba(217,167,96,0.55)' : '1px solid transparent',
                    background: active ? 'rgba(217,167,96,0.2)' : 'rgba(255,255,255,0.04)',
                    color: active ? '#f8d493' : 'rgba(244,239,230,0.68)',
                    fontSize: 11,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
            <button onClick={lockPhone} title="鎖屏" style={{ ...miniIconBtn, marginLeft: 'auto' }}>
              <Lock size={11} />
            </button>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
            {/* ---- CHAT APP (M05) ---- */}
            {(activeApp === 'home' || activeApp === 'chat') && (
              <>
                <div style={{ display: 'flex', gap: 5, overflowX: 'auto', paddingBottom: 2 }}>
                  {contacts.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => setActiveContact(c.id)}
                      style={{
                        padding: '4px 9px',
                        borderRadius: 999,
                        border: activeContactId === c.id ? '1px solid #d9a760' : '1px solid rgba(255,255,255,0.12)',
                        background: activeContactId === c.id ? 'rgba(217,167,96,0.22)' : 'rgba(255,255,255,0.03)',
                        color: activeContactId === c.id ? '#f8d493' : 'rgba(244,239,230,0.72)',
                        fontSize: 11,
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {c.name}
                    </button>
                  ))}
                </div>

                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 7, minHeight: 280 }}>
                  {currentThread.map((m) => (
                    <div
                      key={m.id}
                      style={{
                        alignSelf: m.sender === 'me' ? 'flex-end' : 'flex-start',
                        maxWidth: '84%',
                        padding: '8px 10px',
                        borderRadius: 10,
                        background: m.sender === 'me' ? 'rgba(217,167,96,0.22)' : 'rgba(255,255,255,0.06)',
                        border: m.sender === 'me' ? '1px solid rgba(217,167,96,0.4)' : '1px solid rgba(255,255,255,0.1)',
                        fontSize: 12,
                        lineHeight: 1.5,
                      }}
                    >
                      {m.photoDataUrl && (
                        <img
                          src={m.photoDataUrl}
                          alt="shared"
                          style={{ width: '100%', borderRadius: 6, marginBottom: 5, display: 'block' }}
                        />
                      )}
                      <div>{m.text}</div>
                      <div style={{ fontSize: 9.5, color: 'rgba(244,239,230,0.48)', marginTop: 3, textAlign: 'right' }}>
                        {m.time} {m.sender === 'me' ? (m.read ? '· 已讀' : '· 已送出') : ''}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Quick attach location / latest photo + draft-persisted input */}
                <div style={{ display: 'flex', gap: 5 }}>
                  <button
                    onClick={() =>
                      sendChatMessage(currentContact.id, '', {
                        locationLabel: currentStreet || t(DISTRICTS[currentDistrict].name, lang),
                      })
                    }
                    style={chipBtn}
                  >
                    <MapPin size={11} /> 發位置
                  </button>
                  {photos[0] && (
                    <button
                      onClick={() =>
                        sendChatMessage(currentContact.id, '啱啱影咗呢張俾你睇', {
                          photoDataUrl: photos[0].dataUrl,
                        })
                      }
                      style={chipBtn}
                    >
                      <Camera size={11} /> 發最新相片
                    </button>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    value={currentDraft}
                    onChange={(e) => setDraft(currentContact.id, e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') sendChatMessage(currentContact.id, currentDraft);
                    }}
                    placeholder="輸入訊息（草稿自動存檔）..."
                    style={{
                      flex: 1,
                      padding: '7px 10px',
                      borderRadius: 8,
                      border: '1px solid rgba(244,239,230,0.16)',
                      background: 'rgba(255,255,255,0.05)',
                      color: '#f4efe6',
                      fontSize: 12,
                      outline: 'none',
                    }}
                  />
                  <button
                    onClick={() => sendChatMessage(currentContact.id, currentDraft)}
                    style={{
                      padding: '0 11px',
                      borderRadius: 8,
                      border: '1px solid rgba(217,167,96,0.55)',
                      background: 'rgba(217,167,96,0.24)',
                      color: '#f8d493',
                      cursor: 'pointer',
                    }}
                  >
                    <Send size={13} />
                  </button>
                </div>
              </>
            )}

            {/* ---- CONTACTS & CALLS APP (M04) ---- */}
            {activeApp === 'calls' && (
              <>
                {activeCall && (
                  <div
                    style={{
                      padding: 12,
                      borderRadius: 12,
                      background: 'rgba(16, 48, 38, 0.55)',
                      border: '1px solid rgba(91, 232, 169, 0.48)',
                    }}
                  >
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#a7f3d0' }}>
                      {contacts.find((c) => c.id === activeCall.contactId)?.name} ·{' '}
                      {activeCall.status === 'ringing'
                        ? '撥號中...'
                        : activeCall.status === 'voicemail'
                          ? '語音留言播放中'
                          : '通話已接通（背景音已自動壓低）'}
                    </div>
                    <p style={{ fontSize: 11.5, color: '#e2e8f0', margin: '7px 0', lineHeight: 1.55 }}>
                      {contacts.find((c) => c.id === activeCall.contactId)?.voicemail}
                    </p>
                    <button
                      onClick={hangupCall}
                      style={{
                        width: '100%',
                        padding: '7px',
                        borderRadius: 8,
                        border: 'none',
                        background: '#dc2626',
                        color: '#fff',
                        fontSize: 12,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                      }}
                    >
                      <PhoneOff size={13} /> 掛斷通話
                    </button>
                  </div>
                )}

                {contacts.map((c) => (
                  <div
                    key={c.id}
                    style={{
                      padding: '10px 11px',
                      borderRadius: 10,
                      background: 'rgba(255,255,255,0.035)',
                      border: '1px solid rgba(244,239,230,0.1)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 500 }}>{c.name}</div>
                      <div style={{ fontSize: 10.5, color: 'rgba(244,239,230,0.55)' }}>{c.role}</div>
                    </div>
                    <div style={{ display: 'flex', gap: 5 }}>
                      <button onClick={() => playVoicemail(c.id)} style={chipBtn}>
                        留言
                      </button>
                      <button onClick={() => startCall(c.id)} style={{ ...chipBtn, color: '#7ef3c0' }}>
                        <PhoneCall size={11} /> 致電
                      </button>
                    </div>
                  </div>
                ))}
              </>
            )}

            {/* ---- OCTOPUS & TRANSIT WALLET APP (N01-N07) ---- */}
            {activeApp === 'octopus' && (
              <>
                <div
                  style={{
                    padding: 13,
                    borderRadius: 12,
                    background: 'linear-gradient(125deg, rgba(217,167,96,0.28), rgba(20,54,68,0.62))',
                    border: '1px solid rgba(217,167,96,0.48)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#f8d493' }}>
                    <span>模擬交通錢包（遊戲內賬本）</span>
                    <span>{activeMtrTrip ? `閘內：${activeMtrTrip.entryStation}` : '未在閘內'}</span>
                  </div>
                  <div style={{ fontSize: 28, fontWeight: 600, fontFamily: 'monospace', margin: '5px 0' }}>
                    HK$ {balance.toFixed(1)}
                  </div>
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                    {(
                      [
                        { id: 'mobile_octopus', label: '手機八達通', disabled: isLegacy },
                        { id: 'physical_card', label: '實體八達通', disabled: false },
                        { id: 'single_ticket', label: '單程紙票', disabled: false },
                      ] as { id: PaymentMedium; label: string; disabled: boolean }[]
                    ).map((m) => (
                      <button
                        key={m.id}
                        disabled={m.disabled}
                        onClick={() => setMedium(m.id)}
                        style={{
                          padding: '4px 8px',
                          borderRadius: 999,
                          fontSize: 10.5,
                          cursor: m.disabled ? 'not-allowed' : 'pointer',
                          opacity: m.disabled ? 0.35 : 1,
                          border: medium === m.id ? '1px solid #f8d493' : '1px solid rgba(255,255,255,0.16)',
                          background: medium === m.id ? 'rgba(217,167,96,0.3)' : 'rgba(0,0,0,0.22)',
                          color: '#f4efe6',
                        }}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {lastTapFeedback && (
                  <div
                    style={{
                      padding: '8px 10px',
                      borderRadius: 8,
                      fontSize: 11,
                      background: lastTapFeedback.ok ? 'rgba(16,64,46,0.5)' : 'rgba(127,29,29,0.5)',
                      border: lastTapFeedback.ok
                        ? '1px solid rgba(91,232,169,0.45)'
                        : '1px solid rgba(248,113,113,0.45)',
                      color: lastTapFeedback.ok ? '#a7f3d0' : '#fecaca',
                    }}
                  >
                    {lastTapFeedback.message}
                  </div>
                )}

                {/* Live Hong Kong Transit Tap Simulators (N03-N07) */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                  <button onClick={() => tapMtrGate('中環站', false)} style={payActionBtn}>
                    <Train size={12} /> 港鐵入閘（中環）
                  </button>
                  <button onClick={() => tapMtrGate('尖沙咀站', true, 10.5)} style={payActionBtn}>
                    <Train size={12} /> 港鐵出閘 ($10.5)
                  </button>
                  <button onClick={() => tapTramExit('畢打街電車站')} style={payActionBtn}>
                    叮叮前門落車 ($3.0)
                  </button>
                  <button onClick={() => tapBusFare('15號往山頂', 12.1, 2.0)} style={payActionBtn}>
                    巴士拍卡/回贈 ($10.1)
                  </button>
                  <button onClick={() => tapFerryOrOther('天星小輪', '中環七號上層閘口', 5.0)} style={payActionBtn}>
                    天星上層 ($5.0)
                  </button>
                  <button onClick={() => tapFerryOrOther('山頂纜車', '花園道獨立檢票', 62.0)} style={payActionBtn}>
                    山頂纜車 ($62.0)
                  </button>
                  <button onClick={() => topUpOctopus(100)} style={{ ...payActionBtn, color: '#7ef3c0' }}>
                    模擬增值 +$100
                  </button>
                  <button onClick={() => buyFriendSingleTicket('中環→尖沙咀')} style={payActionBtn}>
                    阿明代買單程票
                  </button>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 11, color: '#9da6b5' }}>交易流水（{transactions.length} 筆）</span>
                  <div style={{ display: 'flex', gap: 5 }}>
                    <button onClick={() => hkSoundscape.playOctopusBeep(true)} style={chipBtn}>
                      試聽嘟聲
                    </button>
                    {activeMtrTrip && (
                      <button onClick={resetMtrGateAtCustomerService} style={chipBtn}>
                        客務中心重設
                      </button>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {transactions.slice(0, 8).map((tx) => (
                    <div
                      key={tx.id}
                      style={{
                        padding: '6px 9px',
                        borderRadius: 7,
                        background: 'rgba(255,255,255,0.03)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: 11,
                      }}
                    >
                      <div>
                        <div style={{ color: '#f4efe6' }}>{tx.operator} · {tx.detail}</div>
                        <div style={{ fontSize: 9.5, color: 'rgba(244,239,230,0.46)' }}>
                          {tx.time} · 餘額 HK${tx.balanceAfter.toFixed(1)}
                        </div>
                      </div>
                      <span style={{ fontFamily: 'monospace', color: tx.amount < 0 ? '#fca5a5' : '#7ef3c0' }}>
                        {tx.amount < 0 ? `-HK$${Math.abs(tx.amount).toFixed(1)}` : `+HK$${tx.amount.toFixed(1)}`}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}

            {/* ---- GO / MOBILITY APP (M06) ---- */}
            {activeApp === 'go' && (
              <>
                <div style={{ fontSize: 11.5, color: '#9da6b5' }}>中環實景可達入口與末班車查詢（未開放區已屏蔽）</div>
                {[
                  { name: '中環七號碼頭入口（天星末班 23:30）', xz: [154, -506] as [number, number] },
                  { name: '郵政總局正門（康樂廣場）', xz: [35.1, -152.8] as [number, number] },
                  { name: '畢打街港鐵口（港島線末班 00:54）', xz: [-149.6, 24.2] as [number, number] },
                  { name: '九號碼頭玻璃拱頂長廊', xz: [319, -418.4] as [number, number] },
                  { name: '香港摩天輪廣場', xz: [267, -264] as [number, number] },
                  { name: '蘭桂坊 · 德己立街夜步', xz: [-350, 100] as [number, number] },
                ].map((spot) => (
                  <button
                    key={spot.name}
                    onClick={() => navigateFromPhone(spot.name.split('（')[0], spot.xz)}
                    style={{
                      textAlign: 'left',
                      padding: '9px 11px',
                      borderRadius: 9,
                      background: 'rgba(255,255,255,0.04)',
                      border: '1px solid rgba(244,239,230,0.1)',
                      color: '#f4efe6',
                      fontSize: 12,
                      cursor: 'pointer',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <span>{spot.name}</span>
                    <Navigation size={12} color="#f5c67a" />
                  </button>
                ))}
              </>
            )}

            {/* ---- PHONE ALBUM & FILM ROLL (M07) ---- */}
            {activeApp === 'album' && (
              <>
                <div style={{ fontSize: 11.5, color: '#9da6b5' }}>
                  手機相簿與 35mm 膠片底片（收藏 / 設鎖屏壁紙 / 顯影）
                </div>
                {photos.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '40px 10px', fontSize: 12, color: 'rgba(244,239,230,0.5)' }}>
                    尚未拍攝照片，按 C 鍵捕捉維港光影後會自動同步到此。
                  </div>
                ) : (
                  photos.map((p) => {
                    const isFav = favoritePhotoIds.includes(p.id);
                    const isDev = developedPhotoIds.includes(p.id);
                    return (
                      <div
                        key={p.id}
                        style={{
                          borderRadius: 10,
                          overflow: 'hidden',
                          border: '1px solid rgba(244,239,230,0.14)',
                          background: 'rgba(255,255,255,0.03)',
                        }}
                      >
                        <img
                          src={p.dataUrl}
                          alt={p.id}
                          style={{
                            width: '100%',
                            aspectRatio: '16/9',
                            objectFit: 'cover',
                            filter: isDev ? 'none' : 'sepia(0.35) contrast(0.92)',
                            display: 'block',
                          }}
                        />
                        <div style={{ padding: '7px 9px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 5 }}>
                          <span style={{ fontSize: 10.5, color: 'rgba(244,239,230,0.68)' }}>{p.timeLabel}</span>
                          <div style={{ display: 'flex', gap: 4 }}>
                            {!isDev && (
                              <button onClick={() => developFilmPhoto(p.id)} style={chipBtn}>
                                <Sparkles size={10} /> 顯影
                              </button>
                            )}
                            <button onClick={() => toggleFavoritePhoto(p.id)} style={chipBtn}>
                              <Heart size={10} fill={isFav ? '#e04f5f' : 'none'} color={isFav ? '#e04f5f' : '#cbd5e1'} />
                            </button>
                            <button onClick={() => setWallpaper(p.id)} style={chipBtn}>
                              壁紙
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </>
            )}

            {/* ---- DAILY APPS: CALENDAR & MEMOS (M08) ---- */}
            {activeApp === 'daily' && (
              <>
                <div style={{ fontSize: 11.5, color: '#f5c67a' }}>行事曆約會（點擊導航至地點）</div>
                {agenda.map((a) => (
                  <div
                    key={a.id}
                    style={{
                      padding: '8px 10px',
                      borderRadius: 9,
                      background: 'rgba(255,255,255,0.035)',
                      border: '1px solid rgba(244,239,230,0.1)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <div
                      onClick={() => toggleAgendaDone(a.id)}
                      style={{ cursor: 'pointer', opacity: a.done ? 0.5 : 1 }}
                    >
                      <div style={{ fontSize: 10, color: '#f5c67a' }}>{a.dateLabel}</div>
                      <div style={{ fontSize: 12, textDecoration: a.done ? 'line-through' : 'none' }}>{a.title}</div>
                      <div style={{ fontSize: 10, color: 'rgba(244,239,230,0.52)' }}>{a.location}</div>
                    </div>
                    <button onClick={() => navigateFromPhone(a.title, a.targetXZ)} style={chipBtn}>
                      <Navigation size={11} /> 去呢度
                    </button>
                  </div>
                ))}

                <div style={{ fontSize: 11.5, color: '#f5c67a', marginTop: 4 }}>備忘錄</div>
                <div style={{ display: 'flex', gap: 5 }}>
                  <input
                    value={memoInput}
                    onChange={(e) => setMemoInput(e.target.value)}
                    placeholder="記低線索或取景位..."
                    style={{
                      flex: 1,
                      padding: '6px 9px',
                      borderRadius: 7,
                      border: '1px solid rgba(244,239,230,0.16)',
                      background: 'rgba(255,255,255,0.05)',
                      color: '#f4efe6',
                      fontSize: 11.5,
                    }}
                  />
                  <button
                    onClick={() => {
                      addMemo(memoInput);
                      setMemoInput('');
                    }}
                    style={chipBtn}
                  >
                    記錄
                  </button>
                </div>
                {memos.map((m, idx) => (
                  <div key={idx} style={{ fontSize: 11.5, color: 'rgba(244,239,230,0.75)', paddingLeft: 6 }}>
                    · {m}
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const PocketPhoneLauncherIcon = Smartphone;

const miniIconBtn: React.CSSProperties = {
  width: 22,
  height: 22,
  borderRadius: 6,
  border: '1px solid rgba(244,239,230,0.14)',
  background: 'rgba(255,255,255,0.05)',
  color: '#cbd5e1',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
};

const chipBtn: React.CSSProperties = {
  padding: '4px 8px',
  borderRadius: 6,
  border: '1px solid rgba(244,239,230,0.16)',
  background: 'rgba(255,255,255,0.05)',
  color: '#e2e8f0',
  fontSize: 10.5,
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
};

const payActionBtn: React.CSSProperties = {
  padding: '8px 8px',
  borderRadius: 8,
  border: '1px solid rgba(244,239,230,0.14)',
  background: 'rgba(255,255,255,0.045)',
  color: '#f4efe6',
  fontSize: 11,
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 5,
};
