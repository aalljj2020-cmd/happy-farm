/**
 * ============================================================================
 * Happy Farm (المزرعة السعيدة) — Vector SVG Art Registry (v2)
 * ============================================================================
 * DEVELOPER HANDOFF NOTES:
 * - Scalable inline SVG artwork for crops, orchard fruit trees, animals,
 *   artisan products, fertilizers, decorations, and plot issues.
 * - Zero external image assets -> instant load, offline-ready, tiny APK size.
 * ============================================================================
 */
(function (HF) {
  'use strict';

  const ITEM_SVGS = {
    wheat: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <path d="M32 56 V16" stroke="#b9831e" stroke-width="3.5" stroke-linecap="round"/>
        <ellipse cx="25" cy="24" rx="5" ry="9" transform="rotate(-28 25 24)" fill="#f4c542" stroke="#b9831e" stroke-width="1.8"/>
        <ellipse cx="39" cy="24" rx="5" ry="9" transform="rotate(28 39 24)" fill="#f4c542" stroke="#b9831e" stroke-width="1.8"/>
        <ellipse cx="24" cy="36" rx="5" ry="9" transform="rotate(-32 24 36)" fill="#f7d35c" stroke="#b9831e" stroke-width="1.8"/>
        <ellipse cx="40" cy="36" rx="5" ry="9" transform="rotate(32 40 36)" fill="#f7d35c" stroke="#b9831e" stroke-width="1.8"/>
        <ellipse cx="32" cy="14" rx="4.5" ry="8" fill="#ffe074" stroke="#b9831e" stroke-width="1.8"/>
      </svg>`,
    corn: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <ellipse cx="32" cy="31" rx="11" ry="19" fill="#ffd43b" stroke="#c88a12" stroke-width="2.2"/>
        <path d="M24 22 H40 M22 30 H42 M23 38 H41 M29 14 V48 M35 14 V48" stroke="#e09f1f" stroke-width="1.4" opacity="0.7"/>
        <path d="M20 34 Q14 48 32 54 Q26 42 23 32 Z" fill="#5eb846" stroke="#367a26" stroke-width="2"/>
        <path d="M44 34 Q50 48 32 54 Q38 42 41 32 Z" fill="#67c74d" stroke="#367a26" stroke-width="2"/>
      </svg>`,
    carrot: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <path d="M32 22 C24 10 18 14 26 22 M32 22 C32 8 38 8 34 22 M32 22 C42 12 46 18 36 23" fill="none" stroke="#3f9e35" stroke-width="3.5" stroke-linecap="round"/>
        <path d="M22 23 Q32 19 42 23 L34 54 Q32 58 30 54 Z" fill="#f77f24" stroke="#bd4e0c" stroke-width="2.2"/>
        <path d="M26 30 H34 M28 38 H35" stroke="#bd4e0c" stroke-width="1.8" stroke-linecap="round" opacity="0.65"/>
      </svg>`,
    tomato: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <circle cx="32" cy="36" r="18" fill="#eb4636" stroke="#9e2217" stroke-width="2.2"/>
        <ellipse cx="25" cy="29" rx="5" ry="3" transform="rotate(-25 25 29)" fill="#ff8f85" opacity="0.7"/>
        <path d="M32 19 L25 13 L30 18 L32 11 L34 18 L40 13 Z" fill="#46a339" stroke="#2c6e23" stroke-width="1.5" stroke-linejoin="round"/>
      </svg>`,
    strawberry: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <path d="M18 26 Q32 18 46 26 Q47 46 32 54 Q17 46 18 26 Z" fill="#e83254" stroke="#961530" stroke-width="2.2"/>
        <path d="M22 23 Q32 14 42 23 L36 25 L32 20 L28 25 Z" fill="#49ad3b" stroke="#296e20" stroke-width="1.6"/>
        <circle cx="27" cy="33" r="1.4" fill="#ffe17d"/>
        <circle cx="37" cy="33" r="1.4" fill="#ffe17d"/>
        <circle cx="32" cy="40" r="1.4" fill="#ffe17d"/>
        <circle cx="27" cy="44" r="1.4" fill="#ffe17d"/>
        <circle cx="37" cy="44" r="1.4" fill="#ffe17d"/>
      </svg>`,
    eggplant: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <path d="M32 18 C22 18 19 31 20 42 C21 51 28 56 35 55 C44 53 47 41 42 29 C39 22 36 18 32 18 Z" fill="#7c33a8" stroke="#471866" stroke-width="2.2"/>
        <path d="M25 21 Q32 13 39 21 L35 23 L32 15 L29 23 Z" fill="#4aa83b" stroke="#296b1f" stroke-width="1.5"/>
        <ellipse cx="27" cy="32" rx="3" ry="7" transform="rotate(-12 27 32)" fill="#b36ee0" opacity="0.45"/>
      </svg>`,
    sunflower: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <path d="M32 36 V58" stroke="#449936" stroke-width="4" stroke-linecap="round"/>
        <g fill="#ffcf33" stroke="#d4930d" stroke-width="1.3">
          <ellipse cx="32" cy="12" rx="4.5" ry="8"/>
          <ellipse cx="32" cy="44" rx="4.5" ry="8"/>
          <ellipse cx="16" cy="28" rx="8" ry="4.5"/>
          <ellipse cx="48" cy="28" rx="8" ry="4.5"/>
          <ellipse cx="21" cy="17" rx="4.5" ry="8" transform="rotate(-45 21 17)"/>
          <ellipse cx="43" cy="39" rx="4.5" ry="8" transform="rotate(-45 43 39)"/>
          <ellipse cx="43" cy="17" rx="4.5" ry="8" transform="rotate(45 43 17)"/>
          <ellipse cx="21" cy="39" rx="4.5" ry="8" transform="rotate(45 21 39)"/>
        </g>
        <circle cx="32" cy="28" r="10" fill="#6e3f1d" stroke="#472710" stroke-width="2"/>
      </svg>`,
    pumpkin: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <path d="M32 14 Q36 10 38 14 L35 22 H29 Z" fill="#4e8f35" stroke="#2d5b1c" stroke-width="1.8"/>
        <ellipse cx="22" cy="37" rx="11" ry="15" fill="#e86f1c" stroke="#9e4206" stroke-width="2"/>
        <ellipse cx="42" cy="37" rx="11" ry="15" fill="#e86f1c" stroke="#9e4206" stroke-width="2"/>
        <ellipse cx="32" cy="37" rx="11" ry="16" fill="#f78928" stroke="#9e4206" stroke-width="2"/>
      </svg>`,
    watermelon: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <circle cx="32" cy="34" r="19" fill="#329e47" stroke="#1b6129" stroke-width="2.2"/>
        <path d="M23 17 Q18 34 23 51 M32 15 V53 M41 17 Q46 34 41 51" fill="none" stroke="#1b6129" stroke-width="3" stroke-linecap="round"/>
        <ellipse cx="25" cy="25" rx="4" ry="2.5" transform="rotate(-30 25 25)" fill="#7ee38d" opacity="0.6"/>
      </svg>`,
    apple: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <path d="M32 20 C20 14 14 27 17 40 C20 51 28 55 32 52 C36 55 44 51 47 40 C50 27 44 14 32 20 Z" fill="#e63935" stroke="#8f1815" stroke-width="2.2"/>
        <path d="M32 20 Q34 11 39 10" fill="none" stroke="#6b3e1b" stroke-width="3" stroke-linecap="round"/>
        <ellipse cx="25" cy="14" rx="6" ry="3.2" transform="rotate(-25 25 14)" fill="#54b842" stroke="#2d7321" stroke-width="1.4"/>
      </svg>`,
    orange: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <circle cx="32" cy="35" r="18" fill="#ff981a" stroke="#b55d00" stroke-width="2.2"/>
        <ellipse cx="37" cy="15" rx="7" ry="3.5" transform="rotate(-20 37 15)" fill="#4ead3d" stroke="#296e1d" stroke-width="1.4"/>
        <circle cx="25" cy="28" r="2.2" fill="#ffd28a" opacity="0.7"/>
      </svg>`,
    lemon: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <ellipse cx="32" cy="34" rx="20" ry="14" transform="rotate(-15 32 34)" fill="#ffe033" stroke="#b89606" stroke-width="2.2"/>
        <ellipse cx="26" cy="28" rx="6" ry="2.5" transform="rotate(-15 26 28)" fill="#fff7b2" opacity="0.7"/>
      </svg>`,
    olive: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <ellipse cx="26" cy="37" rx="9" ry="13" transform="rotate(-15 26 37)" fill="#6d992d" stroke="#3c5c11" stroke-width="2"/>
        <ellipse cx="40" cy="35" rx="9" ry="13" transform="rotate(15 40 35)" fill="#7dad36" stroke="#3c5c11" stroke-width="2"/>
        <path d="M26 24 L33 14 L40 22" fill="none" stroke="#477a24" stroke-width="2.5" stroke-linecap="round"/>
      </svg>`,
    apple_tree: treeSvg('#e63935'),
    orange_tree: treeSvg('#ff981a'),
    lemon_tree: treeSvg('#ffe033'),
    olive_tree: treeSvg('#6d992d'),
    egg: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <path d="M32 12 C44 12 49 30 49 41 C49 51 41 55 32 55 C23 55 15 51 15 41 C15 30 20 12 32 12 Z" fill="#fff7e6" stroke="#c9b28d" stroke-width="2.2"/>
        <ellipse cx="26" cy="25" rx="3.5" ry="6" transform="rotate(15 26 25)" fill="#ffffff"/>
      </svg>`,
    milk: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <path d="M25 13 H39 L43 24 V52 A4 4 0 0 1 39 56 H25 A4 4 0 0 1 21 52 V24 Z" fill="#f5fbff" stroke="#7aa4c4" stroke-width="2.2"/>
        <rect x="24" y="9" width="16" height="6" rx="2" fill="#4f95d6" stroke="#2d689e" stroke-width="1.8"/>
        <rect x="21" y="31" width="22" height="12" fill="#6ab1f0" opacity="0.35"/>
      </svg>`,
    wool: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <circle cx="24" cy="30" r="11" fill="#fffaf0" stroke="#c7bba4" stroke-width="2"/>
        <circle cx="40" cy="30" r="11" fill="#fffaf0" stroke="#c7bba4" stroke-width="2"/>
        <circle cx="32" cy="22" r="11" fill="#fffaf0" stroke="#c7bba4" stroke-width="2"/>
        <circle cx="32" cy="38" r="12" fill="#fffaf0" stroke="#c7bba4" stroke-width="2"/>
        <circle cx="32" cy="31" r="10" fill="#ffffff"/>
      </svg>`,
    honey: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <rect x="18" y="21" width="28" height="33" rx="10" fill="#f7a81b" stroke="#9e6206" stroke-width="2.2"/>
        <rect x="21" y="13" width="22" height="8" rx="3" fill="#ffe29a" stroke="#9e6206" stroke-width="2"/>
        <path d="M24 21 Q27 30 30 21 Q33 32 36 21" fill="#ffd257"/>
      </svg>`,
    bread: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <path d="M12 38 C12 22 24 18 32 18 C40 18 52 22 52 38 C52 46 46 48 32 48 C18 48 12 46 12 38 Z" fill="#dfa052" stroke="#8f5518" stroke-width="2.2"/>
        <path d="M23 24 L27 32 M32 22 L35 31 M41 24 L43 32" stroke="#8f5518" stroke-width="2.2" stroke-linecap="round"/>
      </svg>`,
    cornbread: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <rect x="14" y="22" width="36" height="26" rx="8" fill="#f3c442" stroke="#a6730e" stroke-width="2.2"/>
        <path d="M22 28 H42 M22 36 H42" stroke="#d1931b" stroke-width="2" stroke-linecap="round"/>
      </svg>`,
    cheese: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <path d="M12 44 L36 18 L52 32 V48 H12 Z" fill="#ffd942" stroke="#b58609" stroke-width="2.2" stroke-linejoin="round"/>
        <circle cx="29" cy="39" r="3.5" fill="#e0a614"/>
        <circle cx="42" cy="37" r="2.8" fill="#e0a614"/>
        <circle cx="37" cy="29" r="2.2" fill="#e0a614"/>
      </svg>`,
    apple_pie: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <ellipse cx="32" cy="38" rx="22" ry="13" fill="#dfa25c" stroke="#8c541c" stroke-width="2.2"/>
        <ellipse cx="32" cy="35" rx="17" ry="9" fill="#e05638"/>
        <path d="M19 32 L45 38 M19 38 L45 32" stroke="#f5c989" stroke-width="3" stroke-linecap="round"/>
      </svg>`,
    orange_juice: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <path d="M22 20 H42 L39 54 H25 Z" fill="#ff9f24" stroke="#b86504" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M36 20 L44 10" stroke="#e64e3d" stroke-width="3" stroke-linecap="round"/>
        <circle cx="42" cy="22" r="6" fill="#ffd257" stroke="#b86504" stroke-width="1.5"/>
      </svg>`,
    strawberry_jam: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <rect x="19" y="22" width="26" height="32" rx="6" fill="#d92b4c" stroke="#7d1125" stroke-width="2.2"/>
        <rect x="17" y="14" width="30" height="8" rx="3" fill="#fff0d6" stroke="#a67c52" stroke-width="2"/>
        <rect x="23" y="31" width="18" height="14" rx="3" fill="#fff7ea"/>
        <circle cx="32" cy="38" r="4" fill="#e83254"/>
      </svg>`,
    lemonade: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <path d="M21 20 H43 L40 54 H24 Z" fill="#fff066" stroke="#b59e12" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M36 20 L43 9" stroke="#48ad3b" stroke-width="3" stroke-linecap="round"/>
      </svg>`,
    olive_oil: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <path d="M27 12 H37 L42 26 V52 A4 4 0 0 1 38 56 H26 A4 4 0 0 1 22 52 V26 Z" fill="#c7d93b" stroke="#6d7d14" stroke-width="2.2"/>
        <rect x="28" y="8" width="8" height="5" rx="2" fill="#9c622e"/>
      </svg>`,
    pumpkin_pie: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <ellipse cx="32" cy="38" rx="22" ry="13" fill="#d99d59" stroke="#8c541c" stroke-width="2.2"/>
        <ellipse cx="32" cy="36" rx="18" ry="10" fill="#e87420"/>
        <circle cx="32" cy="35" r="4.5" fill="#fff9eb"/>
      </svg>`,
    chicken: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <ellipse cx="32" cy="39" rx="16" ry="14" fill="#fff8e8" stroke="#bfa782" stroke-width="2.2"/>
        <circle cx="38" cy="24" r="9" fill="#fff8e8" stroke="#bfa782" stroke-width="2.2"/>
        <path d="M35 15 Q38 9 42 15 Q45 11 46 17" fill="#e64235" stroke="#992017" stroke-width="1.5"/>
        <polygon points="46,23 53,26 46,29" fill="#f59e1d"/>
        <circle cx="40" cy="23" r="1.8" fill="#2d241c"/>
      </svg>`,
    cow: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <rect x="16" y="22" width="32" height="28" rx="11" fill="#ffffff" stroke="#5e5347" stroke-width="2.2"/>
        <circle cx="24" cy="27" r="4.5" fill="#473e35"/>
        <ellipse cx="32" cy="42" rx="12" ry="7" fill="#ffb8c2" stroke="#c97a86" stroke-width="1.8"/>
        <circle cx="26" cy="30" r="2" fill="#2b241d"/>
        <circle cx="38" cy="30" r="2" fill="#2b241d"/>
        <path d="M20 20 Q14 14 19 13 M44 20 Q50 14 45 13" fill="none" stroke="#d9c6a5" stroke-width="3.5" stroke-linecap="round"/>
      </svg>`,
    sheep: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <circle cx="24" cy="32" r="11" fill="#fffcf5" stroke="#c2b6a1" stroke-width="2"/>
        <circle cx="40" cy="32" r="11" fill="#fffcf5" stroke="#c2b6a1" stroke-width="2"/>
        <circle cx="32" cy="24" r="12" fill="#fffcf5" stroke="#c2b6a1" stroke-width="2"/>
        <ellipse cx="32" cy="36" rx="10" ry="11" fill="#4f4339"/>
        <circle cx="28" cy="34" r="1.8" fill="#ffffff"/>
        <circle cx="36" cy="34" r="1.8" fill="#ffffff"/>
      </svg>`,
    bee: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <ellipse cx="25" cy="23" rx="8" ry="6" transform="rotate(-20 25 23)" fill="#d6f4ff" stroke="#7ab8d1" stroke-width="1.8"/>
        <ellipse cx="39" cy="23" rx="8" ry="6" transform="rotate(20 39 23)" fill="#d6f4ff" stroke="#7ab8d1" stroke-width="1.8"/>
        <ellipse cx="32" cy="36" rx="14" ry="11" fill="#ffd22b" stroke="#523b08" stroke-width="2.2"/>
        <path d="M26 26 V46 M34 25 V47" stroke="#3d2d0a" stroke-width="3.5"/>
        <circle cx="41" cy="34" r="1.8" fill="#2b2007"/>
      </svg>`,
    scarecrow: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <path d="M32 22 V56 M16 32 H48" stroke="#9e632b" stroke-width="4" stroke-linecap="round"/>
        <rect x="23" y="28" width="18" height="16" rx="3" fill="#4a8cd4" stroke="#24578f" stroke-width="1.8"/>
        <circle cx="32" cy="20" r="8" fill="#f5cf86" stroke="#a67a28" stroke-width="1.8"/>
        <path d="M20 15 H44 L38 7 H26 Z" fill="#b57a35" stroke="#6e4414" stroke-width="1.8"/>
      </svg>`,
    well: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <rect x="18" y="36" width="28" height="18" rx="4" fill="#9ea6b0" stroke="#535c66" stroke-width="2"/>
        <path d="M20 36 V18 M44 36 V18" stroke="#7d4a22" stroke-width="3.5"/>
        <path d="M13 20 L32 8 L51 20 Z" fill="#c94b38" stroke="#7a2518" stroke-width="2"/>
      </svg>`,
    windmill: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <path d="M23 54 L28 24 H36 L41 54 Z" fill="#fff4df" stroke="#8f5b34" stroke-width="2.2"/>
        <path d="M16 14 L48 38 M48 14 L16 38" stroke="#c9853b" stroke-width="4" stroke-linecap="round"/>
        <circle cx="32" cy="26" r="4" fill="#d94436"/>
      </svg>`,
    doghouse: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <path d="M16 32 L32 18 L48 32 V54 H16 Z" fill="#d48844" stroke="#7a4619" stroke-width="2.2"/>
        <path d="M26 54 V40 A6 6 0 0 1 38 40 V54 Z" fill="#4a2b10"/>
        <circle cx="32" cy="46" r="5" fill="#d99a5b"/>
      </svg>`,
  };

  function treeSvg(fruitColor) {
    return `
      <svg viewBox="0 0 64 64" class="art-svg">
        <rect x="27" y="38" width="10" height="18" rx="2" fill="#8c5327" stroke="#522c10" stroke-width="1.8"/>
        <circle cx="22" cy="27" r="13" fill="#4aa63c" stroke="#296e1f" stroke-width="2"/>
        <circle cx="42" cy="27" r="13" fill="#52b543" stroke="#296e1f" stroke-width="2"/>
        <circle cx="32" cy="18" r="14" fill="#5cc74c" stroke="#296e1f" stroke-width="2"/>
        <circle cx="23" cy="25" r="4" fill="${fruitColor}"/>
        <circle cx="39" cy="22" r="4" fill="${fruitColor}"/>
        <circle cx="32" cy="31" r="4" fill="${fruitColor}"/>
      </svg>`;
  }

  function getItemSvg(id) {
    return ITEM_SVGS[id] || `
      <svg viewBox="0 0 64 64" class="art-svg">
        <circle cx="32" cy="32" r="18" fill="#8fd16a" stroke="#478029" stroke-width="2.5"/>
      </svg>`;
  }

  function getPlotPlantSvg(cropId, progressRatio, isReady) {
    if (isReady) {
      return getItemSvg(cropId);
    }
    if (progressRatio < 0.35) {
      return `
        <svg viewBox="0 0 64 64" class="art-svg stage-seed">
          <ellipse cx="24" cy="42" rx="4" ry="2.5" fill="#d9b26f" stroke="#7d5924" stroke-width="1.2"/>
          <ellipse cx="38" cy="40" rx="4" ry="2.5" fill="#d9b26f" stroke="#7d5924" stroke-width="1.2"/>
          <ellipse cx="31" cy="47" rx="4" ry="2.5" fill="#e6c280" stroke="#7d5924" stroke-width="1.2"/>
        </svg>`;
    }
    if (progressRatio < 0.75) {
      return `
        <svg viewBox="0 0 64 64" class="art-svg stage-sprout">
          <path d="M32 50 V31" stroke="#499c38" stroke-width="3.5" stroke-linecap="round"/>
          <ellipse cx="25" cy="31" rx="8" ry="4.5" transform="rotate(-25 25 31)" fill="#6ed156" stroke="#397d29" stroke-width="1.8"/>
          <ellipse cx="39" cy="31" rx="8" ry="4.5" transform="rotate(25 39 31)" fill="#7ee065" stroke="#397d29" stroke-width="1.8"/>
        </svg>`;
    }
    const crop = HF.Data.CROPS[cropId];
    const tint = crop ? crop.color : '#ffd43b';
    return `
      <svg viewBox="0 0 64 64" class="art-svg stage-leafy">
        <path d="M32 52 V24" stroke="#3d8f2f" stroke-width="4" stroke-linecap="round"/>
        <ellipse cx="22" cy="36" rx="10" ry="5" transform="rotate(-30 22 36)" fill="#5ec248" stroke="#2f7521" stroke-width="1.8"/>
        <ellipse cx="42" cy="36" rx="10" ry="5" transform="rotate(30 42 36)" fill="#5ec248" stroke="#2f7521" stroke-width="1.8"/>
        <circle cx="32" cy="23" r="6" fill="${tint}" stroke="#2f7521" stroke-width="1.8"/>
      </svg>`;
  }

  HF.Art = {
    getItemSvg,
    getPlotPlantSvg,
  };
})(window.HappyFarm = window.HappyFarm || {});
