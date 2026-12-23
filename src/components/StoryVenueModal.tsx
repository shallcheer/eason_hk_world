import React, { useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  Compass,
  Film,
  Mail,
  Mountain,
  Sparkles,
  Utensils,
  X,
} from 'lucide-react';
import { CENTRAL_STORY_VENUES, STORY_CHAPTERS } from '../data/storyTimeline';
import { FestivalMode, SolsticeChoice, useStoryStore } from '../store/storyStore';
import { useGameStore } from '../store/gameStore';
import { usePhonePayStore } from '../store/phonePayStore';
import { formatDecimalHour } from '../scene/hkAstronomy';
import { computeWalkingRoute } from '../scene/navigation';

export const StoryVenueModal: React.FC = () => {
  const {
    activeVenueModal,
    storyClockActive,
    activeChapterId,
    storyYear,
    storyDateLabel,
    has35mmCamera,
    filmRollsRemaining,
    postOfficeReceiptCollected,
    postOfficeParcelSent,
    postOfficeClosedClueFound,
    winterSolsticeChoice,
    winterSolsticeDishNote,
    festivalMode,
    midnightPeakFork,
    midnightTransportFallback,
    ambushBeat,
    ambushArrivalTiming,
    ambushDraftDeleted,
    ambushPhotoReviewed,
    setActiveVenueModal,
    enterStoryChapter,
    returnToRealHKClock,
    purchase35mmCamera,
    developAllFilmAtShop,
    interactPostOffice,
    chooseWinterSolstice,
    setFestivalMode,
    startMidnightPeakRun,
    chooseMidnightPeakFork,
    startAmbushRun,
    advanceAmbushBeat,
    markAmbushPhotoReviewed,
  } = useStoryStore();

  const { hourOfDay, playerPosition, photos, setWaypoint, showToast, setModal } = useGameStore();
  const { developedPhotoIds, togglePhone, setActiveApp } = usePhonePayStore();

  const [feedback, setFeedback] = useState<string>('');
  const [dishNote, setDishNote] = useState<string>(winterSolsticeDishNote);

  if (!activeVenueModal) return null;

  const undevelopedCount = photos.filter((p) => !developedPhotoIds.includes(p.id)).length;
  const gpoOpen = hourOfDay >= 8 && hourOfDay < 18;

  const guideTo = (label: string, xz: [number, number]) => {
    const route = computeWalkingRoute(playerPosition[0], playerPosition[2], xz[0], xz[1]);
    setWaypoint({ x: xz[0], z: xz[1], label, category: 'entrance', route });
    setActiveVenueModal(null);
    showToast(`已設定劇情導航：${label}`);
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 65,
        background: 'rgba(3, 6, 12, 0.78)',
        backdropFilter: 'blur(12px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
      onClick={() => setActiveVenueModal(null)}
    >
      <div
        className="hk-glass-strong"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(780px, 94vw)',
          maxHeight: '86vh',
          borderRadius: 16,
          border: '1px solid rgba(217, 167, 96, 0.45)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          color: '#f4efe6',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '15px 20px',
            borderBottom: '1px solid rgba(244,239,230,0.1)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Film size={18} color="#f5c67a" />
            <div>
              <div style={{ fontFamily: 'var(--font-serif)', fontSize: 17, fontWeight: 600, color: '#f8d493' }}>
                {activeVenueModal === 'story_hub' && '浮城十載 · 劇情時間表與中環場館（J01–J07）'}
                {activeVenueModal === 'camera_shop' && '老周二手相機行 · 35mm 暗房（J02）'}
                {activeVenueModal === 'post_office' && '香港郵政總局 · 康樂廣場二號（J03）'}
                {activeVenueModal === 'winter_solstice' && '冬至晚飯 · 12月21日分支（J04）'}
                {activeVenueModal === 'christmas' && '中環聖誕與平安夜燈飾（J05）'}
                {activeVenueModal === 'midnight_peak' && '半夜上山 · 01:30 岔口（J06）'}
                {activeVenueModal === 'ten_sided_ambush' && '《十面埋伏》樣章試玩（J07）'}
              </div>
              <div style={{ fontSize: 11, color: '#9da6b5', marginTop: 2 }}>
                {storyClockActive
                  ? `劇情時鐘鎖定：${storyDateLabel} (${storyYear}) · 劇內 ${formatDecimalHour(hourOfDay)}`
                  : `現實香港自由漫遊 · ${formatDecimalHour(hourOfDay)} HKT`}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            {activeVenueModal !== 'story_hub' && (
              <button onClick={() => setActiveVenueModal('story_hub')} style={pillBtn}>
                返回劇情總表
              </button>
            )}
            <button onClick={() => setActiveVenueModal(null)} style={iconCloseBtn}>
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div style={{ padding: '16px 20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
          {feedback && (
            <div
              style={{
                padding: '10px 13px',
                borderRadius: 10,
                background: 'rgba(16, 64, 46, 0.5)',
                border: '1px solid rgba(91, 232, 169, 0.45)',
                color: '#a7f3d0',
                fontSize: 12.5,
                lineHeight: 1.55,
              }}
            >
              {feedback}
            </div>
          )}

          {/* ---- STORY HUB (J01) ---- */}
          {activeVenueModal === 'story_hub' && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div style={{ fontSize: 12, color: '#cbd5e1' }}>
                  現實香港時間與劇情時間獨立分離；進入回憶章會自動切換對應年代設備，返回自由模式即恢復 2026 智能手機。
                </div>
                <button onClick={returnToRealHKClock} style={pillBtn}>
                  <Clock size={12} /> 切回現實香港時鐘
                </button>
              </div>

              {/* 6 Playable Central Story Venues */}
              <div style={{ fontSize: 12, color: '#f5c67a', fontWeight: 600 }}>中環可互動劇情點（直接開啟或導航步行前往）</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(225px, 1fr))', gap: 10 }}>
                {CENTRAL_STORY_VENUES.map((v) => (
                  <div
                    key={v.id}
                    style={{
                      padding: 12,
                      borderRadius: 12,
                      background: 'rgba(255,255,255,0.04)',
                      border: '1px solid rgba(244,239,230,0.12)',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: 8,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 600, color: '#f8d493' }}>{v.title}</div>
                      <div style={{ fontSize: 11, color: '#cbd5e1', marginTop: 2 }}>{v.subtitle}</div>
                      <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 3 }}>{v.locationLabel}</div>
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button onClick={() => { setFeedback(''); setActiveVenueModal(v.id); }} style={{ ...accentBtn, flex: 1 }}>
                        進入場館
                      </button>
                      <button onClick={() => guideTo(v.title, v.xz)} style={pillBtn}>
                        <Compass size={11} /> 步行
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Narrative Chapter Timeline Table */}
              <div style={{ fontSize: 12, color: '#f5c67a', fontWeight: 600, marginTop: 4 }}>
                全劇章節時間線（當下 2026 主線 + 1998/2003 回憶章）
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {STORY_CHAPTERS.map((ch) => {
                  const active = ch.id === activeChapterId && storyClockActive;
                  return (
                    <div
                      key={ch.id}
                      style={{
                        padding: '9px 12px',
                        borderRadius: 10,
                        background: active ? 'rgba(217,167,96,0.16)' : 'rgba(255,255,255,0.03)',
                        border: active ? '1px solid rgba(217,167,96,0.5)' : '1px solid rgba(255,255,255,0.08)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 10,
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 12.5, fontWeight: 600 }}>
                          #{String(ch.index).padStart(2, '0')} 《{ch.songTitle}》 ·{' '}
                          <span style={{ color: '#f5c67a' }}>{ch.dateLabel}</span>
                        </div>
                        <div style={{ fontSize: 11, color: '#9da6b5', marginTop: 2 }}>{ch.brief}</div>
                        <div style={{ fontSize: 10, color: '#64748b', marginTop: 2 }}>
                          必需道具：{ch.requiredProps.join('、')} · 終端：{ch.era}
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          enterStoryChapter(ch.id);
                          if (ch.playableVenueId) setActiveVenueModal(ch.playableVenueId);
                        }}
                        style={pillBtn}
                      >
                        切換此章
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* ---- CAMERA SHOP (J02) ---- */}
          {activeVenueModal === 'camera_shop' && (
            <>
              <p style={descStyle}>
                中環畢打街支路二樓的二手菲林相機鋪。玻璃櫃擺滿 Leica M6、FM2 與 Kodak Vision3 500T 分裝卷。購買前劇情無相機，成交後不會重複發放，且與自由攝影獨立。
              </p>
              <div style={infoGrid}>
                <div style={statBox}>
                  <div style={statLabel}>35mm 旁軸機狀態</div>
                  <div style={statVal}>{has35mmCamera ? '已持有（測光已校準）' : '尚未領取'}</div>
                </div>
                <div style={statBox}>
                  <div style={statLabel}>待沖印暗房底片</div>
                  <div style={statVal}>{undevelopedCount} 張（剩餘 {filmRollsRemaining} 格）</div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  onClick={() => setFeedback(purchase35mmCamera().message)}
                  style={accentBtn}
                >
                  <Camera size={13} /> {has35mmCamera ? '複查保修單（不重複發放）' : '買入／領取 35mm 旁軸機'}
                </button>
                <button
                  onClick={() => {
                    const n = developAllFilmAtShop();
                    setFeedback(n > 0 ? `暗房沖印完成：共 ${n} 張 500T 底片已顯影並同步到手機相簿！` : '目前沒有未沖印底片，按 C 拍幾張再來吧。');
                  }}
                  style={pillBtn}
                >
                  <Sparkles size={13} /> 暗房沖印全部底片（{undevelopedCount}）
                </button>
                <button
                  onClick={() => {
                    setActiveVenueModal(null);
                    togglePhone(true);
                    setActiveApp('album');
                  }}
                  style={pillBtn}
                >
                  打開手機相簿檢查
                </button>
              </div>
            </>
          )}

          {/* ---- GENERAL POST OFFICE (J03) ---- */}
          {activeVenueModal === 'post_office' && (
            <>
              <p style={descStyle}>
                康樂廣場二號香港郵政總局。營業時間 08:00–18:00；現時劇內時間 {formatDecimalHour(hourOfDay)}（
                <strong style={{ color: gpoOpen ? '#6ee7b7' : '#fca5a5' }}>{gpoOpen ? '大堂營業中' : '已逾 18:00 落閘'}</strong>
                ）。即使閉店仍可於門外綠色郵筒取得替代線索，信件狀態跨章保留。
              </p>
              <div style={infoGrid}>
                <div style={statBox}>
                  <div style={statLabel}>掛號回執</div>
                  <div style={statVal}>{postOfficeReceiptCollected ? '已領取（存入手機票夾）' : '未領取'}</div>
                </div>
                <div style={statBox}>
                  <div style={statLabel}>寄件 / 閉門線索</div>
                  <div style={statVal}>
                    {postOfficeParcelSent ? '已寄出' : '未寄件'} · {postOfficeClosedClueFound ? '已獲郵筒便條' : '無'}
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {gpoOpen ? (
                  <>
                    <button onClick={() => setFeedback(interactPostOffice('inquiry'))} style={pillBtn}>
                      <Mail size={13} /> 窗口問訊
                    </button>
                    <button onClick={() => setFeedback(interactPostOffice('collect_receipt'))} style={accentBtn}>
                      <CheckCircle2 size={13} /> 領取陳小姐掛號回執
                    </button>
                    <button onClick={() => setFeedback(interactPostOffice('send_parcel'))} style={pillBtn}>
                      櫃檯寄件蓋郵戳
                    </button>
                  </>
                ) : (
                  <button onClick={() => setFeedback(interactPostOffice('closed_mailbox'))} style={accentBtn}>
                    <Mail size={13} /> 查看閉門替代事件（綠色郵筒便條）
                  </button>
                )}
                <button onClick={() => guideTo('中環七號碼頭鐘樓', [154, -506])} style={pillBtn}>
                  前往下一站：七號碼頭 →
                </button>
              </div>
            </>
          )}

          {/* ---- WINTER SOLSTICE (J04) ---- */}
          {activeVenueModal === 'winter_solstice' && (
            <>
              <p style={descStyle}>
                12月21日冬至大過年。你在中環放工，決定點樣趕返屋企食冬至飯？桌上菜式與家人座位會記住你的選擇。
              </p>
              <input
                value={dishNote}
                onChange={(e) => setDishNote(e.target.value)}
                placeholder="自訂今晚冬至菜式記憶..."
                style={{
                  padding: '8px 11px',
                  borderRadius: 9,
                  border: '1px solid rgba(255,255,255,0.16)',
                  background: 'rgba(255,255,255,0.05)',
                  color: '#fff',
                  fontSize: 12.5,
                }}
              />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                {(
                  [
                    { id: 'early_help_cook', title: '17:00 早走買餸幫手', sub: '屋企廚房齊齊煲湯，滿座溫馨結局' },
                    { id: 'on_time_dinner', title: '19:00 準時搭港鐵入席', sub: '剛好趕上開飯，留著熱湯與對白分支' },
                    { id: 'late_apology', title: '21:15 遲到致歉', sub: '飯菜已溫熱兩次，飯桌留有你的碗筷' },
                    { id: 'absent_work', title: '缺席留守中環海濱', sub: '餐桌空位留影，觸發獨自過冬線' },
                  ] as { id: SolsticeChoice; title: string; sub: string }[]
                ).map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => {
                      chooseWinterSolstice(opt.id, dishNote);
                      setFeedback(`已記錄冬至結果：「${opt.title}」· 菜式記憶：${dishNote}`);
                    }}
                    style={{
                      textAlign: 'left',
                      padding: 11,
                      borderRadius: 11,
                      border: winterSolsticeChoice === opt.id ? '1px solid #f5c67a' : '1px solid rgba(255,255,255,0.12)',
                      background: winterSolsticeChoice === opt.id ? 'rgba(217,167,96,0.2)' : 'rgba(255,255,255,0.04)',
                      color: '#f4efe6',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ fontSize: 12.5, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Utensils size={12} color="#f5c67a" /> {opt.title}
                    </div>
                    <div style={{ fontSize: 10.5, color: '#9da6b5', marginTop: 3 }}>{opt.sub}</div>
                  </button>
                ))}
              </div>
            </>
          )}

          {/* ---- CHRISTMAS 3-PHASE LIGHTING (J05) ---- */}
          {activeVenueModal === 'christmas' && (
            <>
              <p style={descStyle}>
                即時切換中環皇后像廣場與海濱的三套節慶燈飾佈置（節前試燈 / 12月24日平安夜全亮 / 節後卸裝），3D 實景內的聖誕樹與暖金燈串會立即跟隨更新，且不遮擋任何路牌。
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                {(
                  [
                    { id: 'pre_xmas', label: '節前試燈（12月初）', desc: '皇后像廣場初亮暖金樹燈' },
                    { id: 'xmas_eve', label: '12月24日 平安夜全亮', desc: '海濱連廊與遮打道全線聖誕燈海' },
                    { id: 'post_xmas', label: '節後卸裝（1月初）', desc: '拆除聖誕樹燈串，恢復日常夜景' },
                    { id: 'none', label: '平日無節日模式', desc: '純淨中環常態燈光' },
                  ] as { id: FestivalMode; label: string; desc: string }[]
                ).map((m) => (
                  <button
                    key={m.id}
                    onClick={() => {
                      setFestivalMode(m.id);
                      setFeedback(`3D 中環節慶燈飾已切換為：${m.label}`);
                    }}
                    style={{
                      textAlign: 'left',
                      padding: 11,
                      borderRadius: 11,
                      border: festivalMode === m.id ? '1px solid #f5c67a' : '1px solid rgba(255,255,255,0.12)',
                      background: festivalMode === m.id ? 'rgba(217,167,96,0.22)' : 'rgba(255,255,255,0.04)',
                      color: '#f4efe6',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ fontSize: 12.5, fontWeight: 600 }}>{m.label}</div>
                    <div style={{ fontSize: 10.5, color: '#9da6b5', marginTop: 2 }}>{m.desc}</div>
                  </button>
                ))}
              </div>
            </>
          )}

          {/* ---- MIDNIGHT PEAK (J06) ---- */}
          {activeVenueModal === 'midnight_peak' && (
            <>
              <p style={descStyle}>
                凌晨 01:30 太平山道岔口。末班纜車與 15 號巴士已停運，可選擇「沿舊山頂道步行」或「電召紅的士」抵達岔口，並在兩條濃霧山徑作抉擇（讀檔保留 01:30 時刻與濃霧）。
              </p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button onClick={() => { startMidnightPeakRun('walk'); setFeedback('已進入 01:30 濃霧深夜，沿山道步行抵達岔口。'); }} style={accentBtn}>
                  <Mountain size={13} /> 01:30 步行上山（{midnightTransportFallback === 'walk' ? '已選' : '停運替代'}）
                </button>
                <button onClick={() => { startMidnightPeakRun('red_taxi'); setFeedback('已電召紅的士直達 01:30 山道岔口（霧燈已開啟）。'); }} style={pillBtn}>
                  01:30 電召紅的士（{midnightTransportFallback === 'red_taxi' ? '已選' : '停運替代'}）
                </button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <button
                  onClick={() => { chooseMidnightPeakFork('old_peak_road'); setFeedback('已選路線 A：舊山頂道陡徑觀景位，可安全折返下山。'); }}
                  style={{ ...statBox, cursor: 'pointer', borderColor: midnightPeakFork === 'old_peak_road' ? '#f5c67a' : undefined }}
                >
                  <div style={statLabel}>岔口路線 A</div>
                  <div style={statVal}>舊山頂道陡徑 · 維港霧海觀景位</div>
                </button>
                <button
                  onClick={() => { chooseMidnightPeakFork('lugard_mist'); setFeedback('已選路線 B：盧吉道環山霧徑，路燈引導安全下山。'); }}
                  style={{ ...statBox, cursor: 'pointer', borderColor: midnightPeakFork === 'lugard_mist' ? '#f5c67a' : undefined }}
                >
                  <div style={statLabel}>岔口路線 B</div>
                  <div style={statVal}>盧吉道環山燈柱 · 濃霧返程線</div>
                </button>
              </div>
            </>
          )}

          {/* ---- TEN-SIDED AMBUSH PLAYABLE SAMPLE (J07) ---- */}
          {activeVenueModal === 'ten_sided_ambush' && (
            <>
              <p style={descStyle}>
                《十面埋伏》樣章分場排練：從郵政總局線索出發，經畢打街遮擋街口步行至七號碼頭鐘樓，體驗「提前 / 準點 / 遲到」三種錯身時機，並可在手機刪草稿與相簿回看底片。
              </p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button onClick={() => { startAmbushRun('early'); setFeedback('已切換【提前抵達 19:03】：可先去郵局取回執再到七號等她。'); }} style={ambushArrivalTiming === 'early' ? accentBtn : pillBtn}>
                  1. 提前線（19:03）
                </button>
                <button onClick={() => { startAmbushRun('on_time'); setFeedback('已切換【準點錯身 19:27】：叮叮車與人潮剛好遮住視線，差兩步擦肩。'); }} style={ambushArrivalTiming === 'on_time' ? accentBtn : pillBtn}>
                  2. 準點線（19:27）
                </button>
                <button onClick={() => { startAmbushRun('late'); setFeedback('已切換【遲到線 19:51】：船剛離岸，但仍可聽留言與看相片推進！'); }} style={ambushArrivalTiming === 'late' ? accentBtn : pillBtn}>
                  3. 遲到線（19:51）
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div style={statBox}>
                  <div style={statLabel}>分場進度（Beat {ambushBeat}/4）</div>
                  <div style={statVal}>
                    1. 郵局線索：{postOfficeReceiptCollected || postOfficeClosedClueFound ? '已完成' : '待取'}
                    <br />
                    2. 手機刪草稿：{ambushDraftDeleted ? '已觸發情緒拍點' : '去訊息刪清草稿觸發'}
                    <br />
                    3. 回看相簿：{ambushPhotoReviewed ? '已完成收尾' : '待回看'}
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <button onClick={() => guideTo('郵政總局取回執', [35.1, -152.8])} style={pillBtn}>導航至郵政總局</button>
                  <button
                    onClick={() => {
                      advanceAmbushBeat(2);
                      setActiveVenueModal(null);
                      togglePhone(true);
                      setActiveApp('chat');
                    }}
                    style={pillBtn}
                  >
                    掏出手機（對陳小姐刪草稿）
                  </button>
                  <button
                    onClick={() => {
                      markAmbushPhotoReviewed();
                      setActiveVenueModal(null);
                      setModal('album');
                    }}
                    style={accentBtn}
                  >
                    回看 35mm 相簿完成樣章
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

const descStyle: React.CSSProperties = {
  margin: 0,
  fontSize: 12.5,
  lineHeight: 1.65,
  color: 'rgba(244,239,230,0.84)',
};

const infoGrid: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: '1fr 1fr',
  gap: 10,
};

const statBox: React.CSSProperties = {
  padding: '10px 12px',
  borderRadius: 10,
  background: 'rgba(255,255,255,0.04)',
  border: '1px solid rgba(255,255,255,0.1)',
  textAlign: 'left',
  color: '#f4efe6',
};

const statLabel: React.CSSProperties = {
  fontSize: 10.5,
  color: '#9da6b5',
};

const statVal: React.CSSProperties = {
  fontSize: 12.5,
  fontWeight: 600,
  color: '#f8d493',
  marginTop: 4,
  lineHeight: 1.5,
};

const pillBtn: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 5,
  padding: '7px 11px',
  borderRadius: 8,
  border: '1px solid rgba(244,239,230,0.18)',
  background: 'rgba(255,255,255,0.06)',
  color: '#f4efe6',
  fontSize: 11.5,
  cursor: 'pointer',
};

const accentBtn: React.CSSProperties = {
  ...pillBtn,
  borderColor: 'rgba(217,167,96,0.55)',
  background: 'rgba(217,167,96,0.22)',
  color: '#fde68a',
};

const iconCloseBtn: React.CSSProperties = {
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
