import React, { useRef, useState } from 'react';
import { Sparkles, Home, Shirt } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CAT_BREEDS, getCatBreedById } from '../data/catBreeds';
import { FLOORS, FURNITURE_CATALOG, WALLPAPERS, WARDROBE_ITEMS } from '../data/wardrobeAndRoom';
import { CatAvatar } from '../components/cats/CatAvatar';
import { CelebrationOverlay } from '../components/common/CelebrationOverlay';

export const CatPage: React.FC = () => {
  const { state, buyOrToggleWardrobe, updateRoomStyle, updateFurniturePosition, addFurniture } = useApp();
  const [celebration, setCelebration] = useState<{ title: string; subtitle: string } | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const roomRef = useRef<HTMLDivElement | null>(null);

  const breed = getCatBreedById(state.settings.catBreed);

  const handleWardrobeClick = (itemId: string, name: string, price: number) => {
    const ok = buyOrToggleWardrobe(itemId, price);
    if (!ok) return;
    setCelebration({
      title: '換裝完成！',
      subtitle: `${state.settings.catName} 穿上了「${name}」，看起來超可愛！`,
    });
  };

  const handleRoomPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingId || !roomRef.current) return;
    const rect = roomRef.current.getBoundingClientRect();
    const x = Math.max(5, Math.min(88, Math.round(((e.clientX - rect.left) / rect.width) * 100)));
    const y = Math.max(10, Math.min(82, Math.round(((e.clientY - rect.top) / rect.height) * 100)));
    updateFurniturePosition(draggingId, x, y);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {celebration && (
        <CelebrationOverlay
          title={celebration.title}
          subtitle={celebration.subtitle}
          breedId={state.settings.catBreed}
          equippedItems={state.equippedWardrobe}
          onClose={() => setCelebration(null)}
        />
      )}

      {/* 貓咪個人檔案與即時換裝預覽 */}
      <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
        <CatAvatar breedId={state.settings.catBreed} size={120} equippedItems={state.equippedWardrobe} />
        <div style={{ flex: 1, minWidth: 220 }}>
          <h1 style={{ margin: '0 0 4px', fontSize: '1.5rem' }}>{state.settings.catName}</h1>
          <div className="badge" style={{ marginBottom: 8 }}>
            {breed.name} · {breed.subtitle}
          </div>
          <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>
            <div>個性：{breed.personality}</div>
            <div>專屬能力：{breed.ability}</div>
          </div>
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() =>
            setCelebration({
              title: '重播慶祝動畫！',
              subtitle: `${state.settings.catName} 每天都陪你一起守住預算！`,
            })
          }
        >
          <Sparkles size={16} />
          重播慶祝動畫
        </button>
      </div>

      {/* 衣櫃換裝 */}
      <div className="card">
        <h3 style={{ margin: '0 0 12px' }}>
          <Shirt size={17} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          衣櫃換裝（目前金幣：🪙 {state.resources.coins}）
        </h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 10 }}>
          {WARDROBE_ITEMS.map((item) => {
            const unlocked = state.unlockedWardrobe.includes(item.id);
            const equipped = state.equippedWardrobe.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleWardrobeClick(item.id, item.name, item.price)}
                disabled={!unlocked && state.resources.coins < item.price}
                style={{
                  padding: 12,
                  borderRadius: 'var(--radius-md)',
                  border: equipped ? '2px solid var(--coral)' : '1.5px solid var(--border-soft)',
                  background: equipped ? '#FFF5F0' : '#FFFFFF',
                  cursor: unlocked || state.resources.coins >= item.price ? 'pointer' : 'not-allowed',
                  textAlign: 'center',
                }}
              >
                <div style={{ fontSize: '1.8rem' }}>{item.icon}</div>
                <div style={{ fontWeight: 700, marginTop: 4 }}>{item.name}</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 4 }}>
                  {equipped ? '穿戴中（點擊脫下）' : unlocked ? '已擁有（點擊穿戴）' : `🪙 ${item.price} 購買`}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 貓的小屋（拖放家具與壁紙地板） */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <h3 style={{ margin: 0 }}>
            <Home size={17} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            {state.settings.catName} 的小屋（可拖放家具）
          </h3>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {WALLPAPERS.map((wp) => (
              <button
                key={wp.id}
                type="button"
                className="btn btn-secondary"
                style={{ padding: '4px 10px', fontSize: '0.78rem', background: wp.id }}
                onClick={() => updateRoomStyle(wp.id, state.roomFloor)}
              >
                壁紙：{wp.name}
              </button>
            ))}
            {FLOORS.map((fl) => (
              <button
                key={fl.id}
                type="button"
                className="btn btn-secondary"
                style={{ padding: '4px 10px', fontSize: '0.78rem', background: fl.id }}
                onClick={() => updateRoomStyle(state.roomWallpaper, fl.id)}
              >
                地板：{fl.name}
              </button>
            ))}
          </div>
        </div>

        {/* 小屋畫布 */}
        <div
          ref={roomRef}
          onPointerMove={handleRoomPointerMove}
          onPointerUp={() => setDraggingId(null)}
          onPointerLeave={() => setDraggingId(null)}
          style={{
            position: 'relative',
            height: 260,
            borderRadius: 'var(--radius-md)',
            border: '2px solid var(--border-soft)',
            background: `linear-gradient(180deg, ${state.roomWallpaper} 0%, ${state.roomWallpaper} 62%, ${state.roomFloor} 62%, ${state.roomFloor} 100%)`,
            overflow: 'hidden',
            userSelect: 'none',
            touchAction: 'none',
          }}
        >
          {/* 貓咪站在小屋中央 */}
          <div style={{ position: 'absolute', left: '44%', top: '34%', pointerEvents: 'none' }}>
            <CatAvatar breedId={state.settings.catBreed} size={86} equippedItems={state.equippedWardrobe} />
          </div>

          {/* 可拖放家具 */}
          {state.roomFurniture.map((f) => (
            <div
              key={f.id}
              onPointerDown={() => setDraggingId(f.id)}
              title={`${f.name}（拖曳移動）`}
              style={{
                position: 'absolute',
                left: `${f.x}%`,
                top: `${f.y}%`,
                fontSize: '2rem',
                cursor: 'grab',
                transform: 'translate(-50%, -50%)',
              }}
            >
              {f.icon}
            </div>
          ))}
        </div>

        {/* 新增家具按鈕 */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
          {FURNITURE_CATALOG.map((cat) => (
            <button
              key={cat.id}
              type="button"
              className="btn btn-secondary"
              style={{ padding: '6px 12px', fontSize: '0.82rem' }}
              onClick={() =>
                addFurniture({
                  id: `${cat.id}_${Date.now()}`,
                  name: cat.name,
                  icon: cat.icon,
                  x: 20 + Math.round(Math.random() * 60),
                  y: 62 + Math.round(Math.random() * 15),
                })
              }
            >
              + {cat.icon} {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* 11 種貓咪圖鑑一覽 */}
      <div className="card">
        <h3 style={{ margin: '0 0 10px' }}>11 種貓咪圖鑑（毛長與輪廓差異一覽）</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 10 }}>
          {CAT_BREEDS.map((b) => (
            <div key={b.id} style={{ textAlign: 'center', padding: 8, background: 'var(--bg-soft)', borderRadius: 'var(--radius-sm)' }}>
              <CatAvatar breedId={b.id} size={68} />
              <div style={{ fontWeight: 700, fontSize: '0.82rem', marginTop: 4 }}>{b.name}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
