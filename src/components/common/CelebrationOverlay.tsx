import React, { useEffect } from 'react';
import { CatAvatar } from '../cats/CatAvatar';
import { CatBreedId } from '../../types';

interface CelebrationOverlayProps {
  title: string;
  subtitle: string;
  breedId: CatBreedId;
  equippedItems: string[];
  onClose: () => void;
}

/**
 * 3-5 秒可跳過的獎勵慶祝動畫（CSS + SVG）
 */
export const CelebrationOverlay: React.FC<CelebrationOverlayProps> = ({
  title,
  subtitle,
  breedId,
  equippedItems,
  onClose,
}) => {
  useEffect(() => {
    const timer = setTimeout(onClose, 3800);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(61, 53, 46, 0.55)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 80,
        padding: 16,
      }}
    >
      <div
        className="card"
        style={{
          maxWidth: 380,
          width: '100%',
          textAlign: 'center',
          background: 'linear-gradient(180deg, #FFFDF7 0%, #FFF3E0 100%)',
          padding: '28px 20px',
        }}
      >
        <div style={{ fontSize: '2rem', marginBottom: 8 }}>🎉✨🎊</div>
        <div style={{ display: 'flex', justifyContent: 'center', margin: '8px 0 12px' }}>
          <CatAvatar breedId={breedId} size={120} equippedItems={equippedItems} />
        </div>
        <h2 style={{ margin: '0 0 6px', color: 'var(--coral-dark)' }}>{title}</h2>
        <p style={{ margin: '0 0 18px', color: 'var(--text-muted)' }}>{subtitle}</p>
        <button type="button" className="btn btn-primary" onClick={onClose}>
          跳過動畫
        </button>
      </div>
    </div>
  );
};
