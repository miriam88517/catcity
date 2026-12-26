import React from 'react';
import { getCatBreedById } from '../../data/catBreeds';
import { CatBreedId } from '../../types';

interface CatAvatarProps {
  breedId: CatBreedId;
  size?: number;
  equippedItems?: string[];
}

const OUTLINE_COLOR = '#4A2C2A'; // 深咖啡粗描邊（kawaii 貼紙風）

/**
 * 統一 SVG 貓咪骨架：Q 版 kawaii 貼紙風（頭大身小、麻糬臉、深咖啡粗描邊、圓形粉腮紅、小圓點眼、w 嘴）
 * 並依毛長（長毛／中長毛／短毛／捲毛）呈現一眼可辨的輪廓差異
 */
export const CatAvatar: React.FC<CatAvatarProps> = ({ breedId, size = 96, equippedItems = [] }) => {
  const breed = getCatBreedById(breedId);
  const scale = breed.isLarge ? 1.08 : 1;
  const isLong = breed.coatLength === 'long';
  const isMedLong = breed.coatLength === 'medium_long';
  const isCurly = breed.coatLength === 'curly';
  const tailColor = breed.pattern === 'pointed' ? breed.secondaryColor : breed.primaryColor;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      aria-label={breed.name}
      style={{ overflow: 'visible', transform: `scale(${scale})` }}
    >
      {/* 尾巴：長毛/中長毛為羽毛蓬尾，短毛/捲毛為細短尾 */}
      {isLong || isMedLong ? (
        <path
          d="M 80 90 Q 112 82 106 52 Q 98 44 90 58 Q 86 72 78 82 Z"
          fill={tailColor}
          stroke={OUTLINE_COLOR}
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
      ) : (
        <path
          d="M 80 88 Q 104 82 100 62"
          fill="none"
          stroke={tailColor}
          strokeWidth="9"
          strokeLinecap="round"
        />
      )}
      {!isLong && !isMedLong && (
        <path
          d="M 80 88 Q 104 82 100 62"
          fill="none"
          stroke={OUTLINE_COLOR}
          strokeWidth="3.2"
          strokeLinecap="round"
        />
      )}

      {/* 長毛：雲朵蓬鬆外層輪廓 */}
      {isLong && (
        <path
          d="M 28 74 Q 20 84 28 96 Q 36 106 60 105 Q 84 106 92 96 Q 100 84 92 74 Z"
          fill={breed.primaryColor}
          stroke={OUTLINE_COLOR}
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
      )}

      {/* 捲毛：全身波浪捲邊輪廓 */}
      {isCurly && (
        <path
          d="M 32 74 Q 25 80 31 87 Q 27 95 36 99 Q 44 105 53 102 Q 60 106 67 102 Q 76 105 84 99 Q 93 95 89 87 Q 95 80 88 74 Z"
          fill={breed.primaryColor}
          stroke={OUTLINE_COLOR}
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
      )}

      {/* 身體（頭大身小 Q 版比例） */}
      {!isLong && !isCurly && (
        <ellipse
          cx="60"
          cy="86"
          rx={isMedLong ? 26 : 23}
          ry="19"
          fill={breed.primaryColor}
          stroke={OUTLINE_COLOR}
          strokeWidth="3.2"
        />
      )}

      {/* 雙色／白肚肚 */}
      {(breed.pattern === 'bicolor' || breed.pattern === 'tabby') && (
        <ellipse cx="60" cy="88" rx="13" ry="12" fill={breed.secondaryColor} />
      )}

      {/* 三花斑塊 */}
      {breed.pattern === 'calico' && (
        <>
          <circle cx="46" cy="84" r="7" fill="#F29F58" />
          <circle cx="73" cy="88" r="6" fill="#4A3B32" />
        </>
      )}

      {/* 長毛胸前圍脖 / 緬因鬃毛領 */}
      {(isLong || isMedLong) && (
        <path
          d="M 38 68 Q 48 79 60 76 Q 72 79 82 68 Q 74 62 60 64 Q 46 62 38 68 Z"
          fill={breed.secondaryColor === breed.primaryColor ? '#FFFFFF' : breed.secondaryColor}
          stroke={OUTLINE_COLOR}
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
      )}

      {/* 左耳與右耳（捲毛貓大耳朵） */}
      <polygon
        points={isCurly ? '24,46 28,10 50,32' : '27,44 33,14 51,32'}
        fill={breed.pattern === 'pointed' ? breed.secondaryColor : breed.earColor}
        stroke={OUTLINE_COLOR}
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <polygon
        points={isCurly ? '96,46 92,10 70,32' : '93,44 87,14 69,32'}
        fill={breed.pattern === 'pointed' ? breed.secondaryColor : breed.earColor}
        stroke={OUTLINE_COLOR}
        strokeWidth="3.2"
        strokeLinejoin="round"
      />

      {/* 緬因貓耳尖毛束 */}
      {isMedLong && (
        <>
          <path d="M 33 14 L 28 5" stroke={OUTLINE_COLOR} strokeWidth="3.2" strokeLinecap="round" />
          <path d="M 87 14 L 92 5" stroke={OUTLINE_COLOR} strokeWidth="3.2" strokeLinecap="round" />
        </>
      )}

      {/* 頭部：麻糬臉（頭大身小） */}
      <ellipse
        cx="60"
        cy="47"
        rx={isLong ? 35 : 33}
        ry="27"
        fill={breed.primaryColor}
        stroke={OUTLINE_COLOR}
        strokeWidth="3.2"
      />

      {/* 長毛兩側頰毛 */}
      {isLong && (
        <>
          <path d="M 24 46 Q 19 52 26 57" fill="none" stroke={OUTLINE_COLOR} strokeWidth="3" strokeLinecap="round" />
          <path d="M 96 46 Q 101 52 94 57" fill="none" stroke={OUTLINE_COLOR} strokeWidth="3" strokeLinecap="round" />
        </>
      )}

      {/* 重點色臉部（喜馬拉雅／暹羅） */}
      {breed.pattern === 'pointed' && (
        <ellipse cx="60" cy="50" rx="17" ry="13" fill={breed.secondaryColor} opacity="0.9" />
      )}

      {/* 虎斑額頭條紋 */}
      {breed.pattern === 'tabby' && (
        <g stroke={OUTLINE_COLOR} strokeWidth="2.4" strokeLinecap="round">
          <line x1="54" y1="25" x2="54" y2="32" />
          <line x1="60" y1="23" x2="60" y2="32" />
          <line x1="66" y1="25" x2="66" y2="32" />
        </g>
      )}

      {/* 小圓點眼（黑貓為金黃圓眼） */}
      <circle cx="46" cy="46" r={breed.id === 'black_cat' ? 4.8 : 3.8} fill={breed.eyeColor} />
      <circle cx="74" cy="46" r={breed.id === 'black_cat' ? 4.8 : 3.8} fill={breed.eyeColor} />
      <circle cx="47.2" cy="44.5" r="1.3" fill="#FFFFFF" />
      <circle cx="75.2" cy="44.5" r="1.3" fill="#FFFFFF" />

      {/* 圓形粉腮紅 */}
      <circle cx="35" cy="53" r="4.5" fill="#FF9E9E" opacity="0.75" />
      <circle cx="85" cy="53" r="4.5" fill="#FF9E9E" opacity="0.75" />

      {/* 小鼻子與 w 嘴 */}
      <polygon points="57,51 63,51 60,55" fill="#F28482" />
      <path
        d="M 52 57 Q 56 62 60 56 Q 64 62 68 57"
        fill="none"
        stroke={breed.id === 'black_cat' ? '#FFFFFF' : OUTLINE_COLOR}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* 衣櫃換裝即時顯示 */}
      {equippedItems.includes('glasses_round') && (
        <g fill="none" stroke={OUTLINE_COLOR} strokeWidth="2.4">
          <circle cx="46" cy="46" r="9" />
          <circle cx="74" cy="46" r="9" />
          <line x1="55" y1="46" x2="65" y2="46" />
        </g>
      )}
      {equippedItems.includes('hat_beret') && (
        <g>
          <ellipse cx="60" cy="21" rx="22" ry="8" fill="#F7A8B8" stroke={OUTLINE_COLOR} strokeWidth="2.8" />
          <line x1="60" y1="10" x2="60" y2="14" stroke={OUTLINE_COLOR} strokeWidth="3" strokeLinecap="round" />
        </g>
      )}
      {equippedItems.includes('hat_crown') && (
        <polygon
          points="42,24 46,8 55,18 60,6 65,18 74,8 78,24"
          fill="#FFD166"
          stroke={OUTLINE_COLOR}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
      )}
      {equippedItems.includes('scarf_mint') && (
        <g>
          <rect x="38" y="69" width="44" height="9" rx="4" fill="#A8E6CF" stroke={OUTLINE_COLOR} strokeWidth="2.4" />
          <rect x="66" y="74" width="9" height="16" rx="3" fill="#A8E6CF" stroke={OUTLINE_COLOR} strokeWidth="2.4" />
        </g>
      )}
      {equippedItems.includes('bowtie_coral') && (
        <g fill="#FF9E7D" stroke={OUTLINE_COLOR} strokeWidth="2.2">
          <polygon points="50,70 60,75 50,80" />
          <polygon points="70,70 60,75 70,80" />
          <circle cx="60" cy="75" r="3" />
        </g>
      )}
      {equippedItems.includes('bag_travel') && (
        <rect x="80" y="76" width="14" height="18" rx="4" fill="#89CFF0" stroke={OUTLINE_COLOR} strokeWidth="2.4" />
      )}
      {equippedItems.includes('costume_santa') && (
        <path
          d="M 34 74 Q 60 82 86 74 L 90 96 Q 60 102 30 96 Z"
          fill="#E56B6F"
          opacity="0.85"
          stroke={OUTLINE_COLOR}
          strokeWidth="2.6"
        />
      )}
    </svg>
  );
};
