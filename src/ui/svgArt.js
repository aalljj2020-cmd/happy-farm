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
    normal: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <path d="M18 22 Q32 16 46 22 L49 50 Q49 56 42 56 H22 Q15 56 15 50 Z" fill="#63b847" stroke="#2d6e1d" stroke-width="2.2"/>
        <path d="M22 22 L19 13 Q32 9 45 13 L42 22 Z" fill="#84d466" stroke="#2d6e1d" stroke-width="2"/>
        <path d="M19 22 H45" stroke="#d99a26" stroke-width="3"/>
        <path d="M32 30 C26 30 24 38 32 45 C40 38 38 30 32 30 Z" fill="#e8ffba" stroke="#2d6e1d" stroke-width="1.5"/>
        <text x="32" y="53" text-anchor="middle" font-size="9" font-weight="900" fill="#fff">25%</text>
      </svg>`,
    super: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <path d="M18 22 Q32 16 46 22 L49 50 Q49 56 42 56 H22 Q15 56 15 50 Z" fill="#f5a623" stroke="#995409" stroke-width="2.2"/>
        <path d="M22 22 L19 13 Q32 9 45 13 L42 22 Z" fill="#ffd25a" stroke="#995409" stroke-width="2"/>
        <path d="M19 22 H45" stroke="#d93829" stroke-width="3"/>
        <polygon points="34,26 24,39 32,39 29,49 41,35 33,35" fill="#fff9c4" stroke="#995409" stroke-width="1.4" stroke-linejoin="round"/>
      </svg>`,
    tree_normal: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <path d="M20 26 H42 L45 50 Q45 55 39 55 H23 Q17 55 17 50 Z" fill="#3da4e8" stroke="#1d5b8a" stroke-width="2.2"/>
        <path d="M22 26 Q31 12 40 26" fill="none" stroke="#1d5b8a" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M42 36 L55 28 L57 32 L44 43 Z" fill="#5ec0fa" stroke="#1d5b8a" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M31 33 C26 39 26 46 31 46 C36 46 36 39 31 33 Z" fill="#dff6ff"/>
      </svg>`,
    tree_super: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <path d="M20 26 H42 L45 50 Q45 55 39 55 H23 Q17 55 17 50 Z" fill="#8b4de8" stroke="#4a1e8a" stroke-width="2.2"/>
        <path d="M22 26 Q31 12 40 26" fill="none" stroke="#f5c842" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M42 36 L55 28 L57 32 L44 43 Z" fill="#b480ff" stroke="#4a1e8a" stroke-width="1.8" stroke-linejoin="round"/>
        <polygon points="33,30 25,40 31,40 28,49 38,38 32,38" fill="#ffe66d" stroke="#4a1e8a" stroke-width="1.2" stroke-linejoin="round"/>
      </svg>`,
    clover: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <path d="M32 54 Q32 40 32 30" fill="none" stroke="#2f7d24" stroke-width="3.5" stroke-linecap="round"/>
        <circle cx="24" cy="28" r="10" fill="#52c445" stroke="#296e20" stroke-width="2"/>
        <circle cx="40" cy="28" r="10" fill="#5fd152" stroke="#296e20" stroke-width="2"/>
        <circle cx="32" cy="18" r="10" fill="#6de060" stroke="#296e20" stroke-width="2"/>
        <circle cx="32" cy="27" r="3" fill="#b7f59c"/>
      </svg>`,
    flour: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <path d="M18 22 Q32 16 46 22 L49 49 Q49 55 42 55 H22 Q15 55 15 49 Z" fill="#f7eed7" stroke="#a68a5b" stroke-width="2.2"/>
        <path d="M22 22 L19 13 Q32 10 45 13 L42 22 Z" fill="#e8d6b3" stroke="#a68a5b" stroke-width="2"/>
        <path d="M19 22 H45" stroke="#c96b2c" stroke-width="3"/>
        <ellipse cx="32" cy="39" rx="10" ry="7" fill="#fffdf6" stroke="#d4bc8e" stroke-width="1.5"/>
        <path d="M27 39 H37 M32 34 V44" stroke="#c9952c" stroke-width="2" stroke-linecap="round"/>
      </svg>`,
    mill: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <path d="M22 54 L26 22 H38 L42 54 Z" fill="#d9a66c" stroke="#6e451e" stroke-width="2.2"/>
        <polygon points="24,22 32,12 40,22" fill="#c94b34" stroke="#752416" stroke-width="2"/>
        <rect x="29" y="40" width="6" height="14" rx="2" fill="#6e451e"/>
        <path d="M32 24 L14 14 M32 24 L50 34 M32 24 L44 8 M32 24 L20 40" stroke="#fff4d6" stroke-width="3.2" stroke-linecap="round"/>
        <circle cx="32" cy="24" r="3.5" fill="#752416"/>
      </svg>`,
    cheese_maker: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <rect x="14" y="24" width="36" height="30" rx="6" fill="#5da9d9" stroke="#295d82" stroke-width="2.2"/>
        <path d="M20 24 V16 H44 V24" fill="#d8ecf7" stroke="#295d82" stroke-width="2"/>
        <polygon points="22,46 42,46 39,34 25,34" fill="#ffd43b" stroke="#b8840c" stroke-width="1.8"/>
        <circle cx="29" cy="41" r="2" fill="#d99a0b"/>
        <circle cx="36" cy="42" r="1.6" fill="#d99a0b"/>
      </svg>`,
    bakery: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <rect x="12" y="24" width="40" height="30" rx="5" fill="#d97543" stroke="#7d3616" stroke-width="2.2"/>
        <path d="M10 26 Q32 10 54 26 Z" fill="#b84425" stroke="#6e2210" stroke-width="2"/>
        <path d="M22 54 V39 Q32 31 42 39 V54 Z" fill="#3b2012"/>
        <path d="M25 51 Q32 42 39 51 Z" fill="#ff9824"/>
        <rect x="42" y="10" width="6" height="13" fill="#8f4528" stroke="#592613" stroke-width="1.6"/>
      </svg>`,
    juicer: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <rect x="16" y="28" width="32" height="26" rx="6" fill="#e86548" stroke="#8f2d18" stroke-width="2.2"/>
        <ellipse cx="32" cy="24" rx="14" ry="8" fill="#ffe066" stroke="#b8840c" stroke-width="2"/>
        <circle cx="27" cy="21" r="5" fill="#ff981a"/>
        <circle cx="36" cy="21" r="5" fill="#e63935"/>
        <rect x="26" y="36" width="12" height="14" rx="3" fill="#fff5d6" stroke="#8f2d18" stroke-width="1.5"/>
        <rect x="28" y="42" width="8" height="7" rx="1.5" fill="#ff981a"/>
      </svg>`,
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
    grapes: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <path d="M18 54 V18 M46 54 V18 M14 20 H50" stroke="#7c4a1e" stroke-width="3.2" stroke-linecap="round"/>
        <ellipse cx="32" cy="20" rx="18" ry="7" fill="#4d9e22" stroke="#2d6612" stroke-width="1.8"/>
        <circle cx="26" cy="30" r="5.2" fill="#7e22ce" stroke="#4c1080" stroke-width="1.3"/>
        <circle cx="38" cy="30" r="5.2" fill="#7e22ce" stroke="#4c1080" stroke-width="1.3"/>
        <circle cx="32" cy="32" r="5.4" fill="#9333ea" stroke="#4c1080" stroke-width="1.3"/>
        <circle cx="28" cy="39" r="5" fill="#7e22ce" stroke="#4c1080" stroke-width="1.3"/>
        <circle cx="36" cy="39" r="5" fill="#7e22ce" stroke="#4c1080" stroke-width="1.3"/>
        <circle cx="32" cy="46" r="4.8" fill="#6b21a8" stroke="#4c1080" stroke-width="1.3"/>
      </svg>`,
    duck: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <ellipse cx="34" cy="42" rx="17" ry="11" fill="#ffffff" stroke="#8595a8" stroke-width="2"/>
        <circle cx="21" cy="26" r="10" fill="#ffffff" stroke="#8595a8" stroke-width="2"/>
        <ellipse cx="11" cy="28" rx="6.5" ry="3.5" fill="#f97316" stroke="#b45309" stroke-width="1.4"/>
        <circle cx="19" cy="24" r="2" fill="#1e293b"/>
        <ellipse cx="37" cy="41" rx="8" ry="4.5" fill="#e2e8f0"/>
      </svg>`,
    feather: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <path d="M16 50 Q26 22 50 12 Q46 36 22 48 Z" fill="#f8fafc" stroke="#64748b" stroke-width="2"/>
        <path d="M14 52 Q30 34 48 14" stroke="#94a3b8" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      </svg>`,
    goat: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <ellipse cx="36" cy="41" rx="16" ry="11" fill="#f5e8d0" stroke="#8c7258" stroke-width="2"/>
        <ellipse cx="20" cy="30" rx="9" ry="7.5" fill="#f5e8d0" stroke="#8c7258" stroke-width="2"/>
        <path d="M22 23 Q27 12 34 17" fill="none" stroke="#78716c" stroke-width="3" stroke-linecap="round"/>
        <path d="M14 35 L16 42 L20 36 Z" fill="#e2cfa9" stroke="#8c7258" stroke-width="1.2"/>
        <circle cx="18" cy="29" r="1.8" fill="#1e293b"/>
      </svg>`,
    goat_milk: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <path d="M24 14 H40 L44 26 V52 A4 4 0 0 1 40 56 H24 A4 4 0 0 1 20 52 V26 Z" fill="#fffdf5" stroke="#6d8ea6" stroke-width="2.2"/>
        <rect x="25" y="10" width="14" height="6" rx="2" fill="#60a5fa" stroke="#2563eb" stroke-width="1.5"/>
        <rect x="22" y="31" width="20" height="12" rx="3" fill="#dbeafe"/>
        <circle cx="32" cy="37" r="3.5" fill="#3b82f6"/>
      </svg>`,
    loom: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <rect x="12" y="14" width="40" height="38" rx="4" fill="none" stroke="#7c4a1d" stroke-width="4.5"/>
        <rect x="18" y="22" width="28" height="18" rx="2" fill="#f43f5e" stroke="#9f1239" stroke-width="1.6"/>
        <path d="M18 28 H46 M18 34 H46" stroke="#fda4af" stroke-width="1.6"/>
        <rect x="25" y="29" width="14" height="5" rx="2" fill="#fbbf24" stroke="#92400e" stroke-width="1.2"/>
      </svg>`,
    scarf: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <path d="M16 24 Q32 16 48 24 Q48 34 32 34 Q16 34 16 24 Z" fill="#e11d48" stroke="#881337" stroke-width="2"/>
        <path d="M34 32 V52 H44 V30 Z" fill="#f43f5e" stroke="#881337" stroke-width="2"/>
        <path d="M34 40 H44 M34 46 H44" stroke="#fde047" stroke-width="2.4"/>
      </svg>`,
    flower_bed: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <ellipse cx="32" cy="42" rx="22" ry="12" fill="#4aa63c" stroke="#296e1f" stroke-width="2"/>
        <circle cx="22" cy="36" r="6" fill="#f43f5e"/><circle cx="22" cy="36" r="2.2" fill="#fef08a"/>
        <circle cx="34" cy="32" r="6.5" fill="#fbbf24"/><circle cx="34" cy="32" r="2.2" fill="#fff"/>
        <circle cx="43" cy="38" r="5.8" fill="#a855f7"/><circle cx="43" cy="38" r="2.2" fill="#fef08a"/>
        <circle cx="29" cy="44" r="5.5" fill="#38bdf8"/><circle cx="29" cy="44" r="2" fill="#fef08a"/>
      </svg>`,
    hay_bale: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <rect x="12" y="24" width="40" height="24" rx="6" fill="#eab308" stroke="#a16207" stroke-width="2.2"/>
        <path d="M23 24 V48 M41 24 V48" stroke="#78350f" stroke-width="2.8"/>
        <path d="M16 32 H48 M16 40 H48" stroke="#fef08a" stroke-width="1.6" stroke-dasharray="5 4"/>
      </svg>`,
    stone_well: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <ellipse cx="32" cy="46" rx="18" ry="10" fill="#94a3b8" stroke="#475569" stroke-width="2"/>
        <ellipse cx="32" cy="44" rx="12" ry="6" fill="#38bdf8"/>
        <path d="M20 42 V22 M44 42 V22" stroke="#7c4a1d" stroke-width="3.5"/>
        <polygon points="12,24 32,10 52,24" fill="#c2410c" stroke="#7c2d12" stroke-width="2"/>
      </svg>`,
    village_fountain: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <ellipse cx="32" cy="46" rx="22" ry="11" fill="#cbd5e1" stroke="#64748b" stroke-width="2"/>
        <ellipse cx="32" cy="44" rx="16" ry="7.5" fill="#38bdf8"/>
        <rect x="29" y="28" width="6" height="16" rx="2" fill="#94a3b8" stroke="#475569" stroke-width="1.5"/>
        <path d="M32 28 Q20 14 18 42 M32 28 Q44 14 46 42" fill="none" stroke="#bae6fd" stroke-width="3" stroke-linecap="round"/>
      </svg>`,
  };

  const TREE_FRUIT_COLORS = {
    apple_tree: '#e6392e',
    orange_tree: '#f58b1f',
    lemon_tree: '#f5d727',
    olive_tree: '#4a5e23',
  };

  function getTreeSvg(treeTypeId, isReady) {
    const fruitColor = TREE_FRUIT_COLORS[treeTypeId] || '#e6392e';
    const fruits = isReady ? `
      <circle cx="21" cy="28" r="3.6" fill="${fruitColor}" stroke="#fff5d6" stroke-width="0.9"/>
      <circle cx="32" cy="20" r="3.6" fill="${fruitColor}" stroke="#fff5d6" stroke-width="0.9"/>
      <circle cx="43" cy="28" r="3.6" fill="${fruitColor}" stroke="#fff5d6" stroke-width="0.9"/>
      <circle cx="27" cy="34" r="3.5" fill="${fruitColor}" stroke="#fff5d6" stroke-width="0.9"/>
      <circle cx="38" cy="35" r="3.5" fill="${fruitColor}" stroke="#fff5d6" stroke-width="0.9"/>
    ` : '';
    // Dynamic 1/9 soil-area base footprint: linear 1/3 of TILE_W x TILE_H
    // Automatically scales whenever TILE_W or TILE_H changes in GAME_CONFIG!
    const gc = (HF.Data && HF.Data.GAME_CONFIG) || { TILE_W: 56, TILE_H: 32, TREE_BASE_SCALE: 1 / 3 };
    const scale = gc.TREE_BASE_SCALE || (1 / 3);
    const halfBaseW = ((gc.TILE_W || 56) * scale) / 2;
    const halfBaseH = ((gc.TILE_H || 32) * scale) / 2;
    const cx = 32;
    const cy = 58;
    const basePts = `${cx},${(cy - halfBaseH).toFixed(2)} ${(cx + halfBaseW).toFixed(2)},${cy} ${cx},${(cy + halfBaseH).toFixed(2)} ${(cx - halfBaseW).toFixed(2)},${cy}`;
    return `
      <svg viewBox="0 0 64 72" class="art-svg tree-iso-svg">
        <polygon points="${basePts}" fill="#9bc952" stroke="#5d8c2a" stroke-width="1.2"/>
        <ellipse cx="${cx}" cy="${cy}" rx="${(halfBaseW * 0.62).toFixed(2)}" ry="${(halfBaseH * 0.62).toFixed(2)}" fill="#779636"/>
        <ellipse cx="${cx}" cy="${(cy - 0.3).toFixed(2)}" rx="${(halfBaseW * 0.42).toFixed(2)}" ry="${(halfBaseH * 0.42).toFixed(2)}" fill="#6b4423"/>
        <path d="M29.4,57.5 L29.8,38 L34.2,38 L34.6,57.5 Q32,59 29.4,57.5 Z" fill="#7c4b23" stroke="#4f2d11" stroke-width="1.3"/>
        <ellipse cx="22" cy="31" rx="13" ry="11" fill="#4f9937"/>
        <ellipse cx="42" cy="31" rx="13" ry="11" fill="#59a83f"/>
        <ellipse cx="32" cy="23" rx="15" ry="13" fill="#69ba4a"/>
        <ellipse cx="26" cy="27" rx="9" ry="7" fill="#7acc57"/>
        <ellipse cx="37" cy="24" rx="8" ry="6.5" fill="#84d660"/>
        ${fruits}
      </svg>`;
  }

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

  function buildCoopHenSvg(cx, cy, scale, flipX, delayClass) {
    const sx = flipX ? -scale : scale;
    return `
      <g class="coop-hen ${delayClass}" transform="translate(${cx}, ${cy})">
        <g class="coop-hen-anim">
          <g transform="scale(${sx}, ${scale})">
            <ellipse cx="0" cy="8.2" rx="7.2" ry="2.6" fill="rgba(42,26,10,.26)"/>
            <path d="M-3,6 L-4,9.2 M2.2,6 L3.2,9.2" stroke="#d97706" stroke-width="1.3" stroke-linecap="round"/>
            <ellipse cx="-1" cy="2.2" rx="7.6" ry="5.6" fill="#fffaf0" stroke="#9e8462" stroke-width="1.2"/>
            <path d="M-7.5,0.5 L-11,-3 L-7.2,-2.2 L-10,-5.2 L-5.2,-2.4 Z" fill="#f7ebd2" stroke="#9e8462" stroke-width="0.9" stroke-linejoin="round"/>
            <ellipse class="coop-hen-wing" cx="-2" cy="2.5" rx="4.4" ry="2.6" fill="#f3e4c6" stroke="#b39770" stroke-width="0.9"/>
            <g class="coop-hen-head">
              <circle cx="5.4" cy="-3.5" r="4.5" fill="#fffdf7" stroke="#9e8462" stroke-width="1.15"/>
              <path d="M3.2,-7.6 Q4.8,-11 6.3,-7.8 Q7.8,-10.2 8.4,-6.8 Q6.2,-6.4 3.2,-7.6 Z" fill="#e63935" stroke="#991b1b" stroke-width="0.6"/>
              <polygon points="9.2,-4.2 13.4,-2.6 9.2,-1.1" fill="#f97316" stroke="#b45309" stroke-width="0.7" stroke-linejoin="round"/>
              <ellipse cx="8.6" cy="-0.4" rx="1.4" ry="1.8" fill="#dc2626"/>
              <circle class="animal-eye" cx="6.8" cy="-4.2" r="1.2" fill="#1e1b18"/>
              <circle cx="7.2" cy="-4.6" r="0.38" fill="#ffffff"/>
            </g>
          </g>
        </g>
      </g>`;
  }

  // User-designed transparent PNG animal & product sprites (./assets/animals/*.png)
  const ANIMAL_SPRITES = {
    cow: {
      pen: './assets/animals/cow_pen.png',
      idle: './assets/animals/cow_idle.png',
      eat: './assets/animals/cow_eat.png',
      happy: './assets/animals/cow_happy.png',
    },
    chicken: {
      pen: './assets/animals/chicken_pen.png',
      idle: './assets/animals/chicken_idle.png',
      eat: './assets/animals/chicken_eat.png',
      happy: './assets/animals/chicken_happy.png',
      nest: './assets/animals/chicken_nest.png',
    },
    sheep: {
      pen: './assets/animals/sheep_pen.png',
      idle: './assets/animals/sheep_idle.png',
      eat: './assets/animals/sheep_eat.png',
      happy: './assets/animals/sheep_happy.png',
    },
    bee: {
      pen: './assets/animals/bee_pen.png',
      idle: './assets/animals/bee_idle.png',
      eat: './assets/animals/bee_eat.png',
      happy: './assets/animals/bee_happy.png',
    },
  };

  function getAnimalPenSvg(animalTypeId, status) {
    const customEntitySrc = ENTITY_CUSTOM_IMAGES[animalTypeId];
    if (customEntitySrc) {
      return `<img class="entity-custom-img" src="${customEntitySrc}" alt="${animalTypeId}" draggable="false" />`;
    }
    const spr = ANIMAL_SPRITES[animalTypeId];
    if (spr) {
      const mode = status === 'producing' ? 'eat' : (status === 'ready' ? 'happy' : 'idle');
      const poseSrc = spr[mode] || spr.idle;
      let creaturesHtml = '';
      if (animalTypeId === 'cow') {
        creaturesHtml =
          `<img class="pen-creature cow-main" src="${poseSrc}" alt="cow" draggable="false" />`;
      } else if (animalTypeId === 'chicken') {
        if (mode === 'happy' && spr.nest) {
          creaturesHtml =
            `<img class="pen-creature hen-p1" src="${spr.happy}" alt="chicken" draggable="false" />` +
            `<img class="pen-creature hen-p2" src="${spr.nest}" alt="chicken" draggable="false" />` +
            `<img class="pen-creature hen-p3 flip-x" src="${spr.happy}" alt="chicken" draggable="false" />`;
        } else {
          creaturesHtml =
            `<img class="pen-creature hen-p1" src="${poseSrc}" alt="chicken" draggable="false" />` +
            `<img class="pen-creature hen-p2 flip-x" src="${poseSrc}" alt="chicken" draggable="false" />` +
            `<img class="pen-creature hen-p3" src="${poseSrc}" alt="chicken" draggable="false" />`;
        }
      } else if (animalTypeId === 'sheep') {
        creaturesHtml =
          `<img class="pen-creature sheep-p1" src="${poseSrc}" alt="sheep" draggable="false" />` +
          `<img class="pen-creature sheep-p2 flip-x" src="${poseSrc}" alt="sheep" draggable="false" />`;
      } else if (animalTypeId === 'bee') {
        creaturesHtml =
          `<img class="pen-creature bee-p1" src="${poseSrc}" alt="bee" draggable="false" />` +
          `<img class="pen-creature bee-p2 flip-x" src="${spr.idle}" alt="bee" draggable="false" />` +
          `<img class="pen-creature bee-p3" src="${mode === 'happy' ? spr.happy : spr.eat}" alt="bee" draggable="false" />`;
      }
      return `
        <div class="animal-pen-layered pen-${animalTypeId} pen-state-${mode}">
          <img class="pen-bg-img" src="${spr.pen}" alt="${animalTypeId}" draggable="false" />
          <div class="pen-creatures-layer">${creaturesHtml}</div>
        </div>`;
    }
    const zzz = status === 'hungry'
      ? '<text x="64" y="24" font-size="11" font-weight="900" fill="#4f6d9a" stroke="#fff" stroke-width="2" paint-order="stroke">Zzz</text>'
      : '';
    let creature = '';
    if (animalTypeId === 'duck') {
      creature = `
        <ellipse cx="56" cy="52" rx="22" ry="9" fill="#7dd3fc" opacity="0.65"/>
        <g class="animal-body-bob">
          <ellipse cx="57" cy="47" rx="14" ry="9" fill="#ffffff" stroke="#8595a8" stroke-width="1.7"/>
          <ellipse cx="59" cy="46" rx="7" ry="4" fill="#e2e8f0"/>
          <circle cx="45" cy="37" r="7.5" fill="#ffffff" stroke="#8595a8" stroke-width="1.7"/>
          <ellipse cx="37" cy="38" rx="5.2" ry="2.6" fill="#f97316" stroke="#b45309" stroke-width="1.1"/>
          <circle class="animal-eye" cx="43.5" cy="35.5" r="1.5" fill="#1e293b"/>
        </g>`;
    } else if (animalTypeId === 'goat') {
      creature = `
        <g class="animal-body-bob">
          <rect x="43" y="48" width="3" height="9" fill="#78716c"/>
          <rect x="50" y="49" width="3" height="8" fill="#78716c"/>
          <rect x="61" y="49" width="3" height="8" fill="#78716c"/>
          <rect x="67" y="48" width="3" height="9" fill="#78716c"/>
          <ellipse cx="57" cy="43" rx="16" ry="10" fill="#f5e8d0" stroke="#8c7258" stroke-width="1.8"/>
          <ellipse cx="42" cy="35" rx="7.5" ry="6" fill="#f5e8d0" stroke="#8c7258" stroke-width="1.8"/>
          <path d="M44,30 Q47,21 53,25" fill="none" stroke="#78716c" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M36,39 L38,44 L41,40 Z" fill="#e2cfa9"/>
          <circle class="animal-eye" cx="40" cy="34" r="1.5" fill="#1e293b"/>
        </g>`;
    } else {
      creature = `
        <g class="animal-body-bob">
          <ellipse cx="56" cy="44" rx="14" ry="13" fill="#f5b82e" stroke="#8f5b14" stroke-width="1.8"/>
          <path d="M44,40 H68 M43,46 H69" stroke="#9e6418" stroke-width="2.2"/>
          <ellipse cx="56" cy="50" rx="4" ry="3" fill="#422a0a"/>
          <circle class="bee-orbiter" cx="45" cy="30" r="3.5" fill="#ffd22b" stroke="#523b08" stroke-width="1.2"/>
          <circle class="bee-orbiter" cx="68" cy="33" r="3.5" fill="#ffd22b" stroke="#523b08" stroke-width="1.2"/>
        </g>`;
    }
    return `
      <svg viewBox="0 0 112 76" class="art-svg animal-pen-svg">
        <polygon points="56,12 108,42 56,72 4,42" fill="#e8c87a" stroke="#b38840" stroke-width="2"/>
        <polygon points="56,16 101,42 56,68 11,42" fill="#d9b968"/>
        <path d="M56,12 L108,42 M56,12 L4,42" stroke="#9e632b" stroke-width="3" stroke-linecap="round"/>
        ${creature}
        <path d="M4,42 L56,72 L108,42" fill="none" stroke="#9e632b" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M4,35 L4,42 M30,50 L30,57 M56,65 L56,72 M82,50 L82,57 M108,35 L108,42" stroke="#7d4a1d" stroke-width="3" stroke-linecap="round"/>
        ${zzz}
      </svg>`;
  }

  // User-designed transparent PNG crop & growth-stage sprites (./assets/crops/*.png)
  const CROP_STAGE_IMAGES = {
    plowed: './assets/crops/stage_plowed.png',
    sprout: './assets/crops/stage_sprout.png',
    early: './assets/crops/stage_early.png',
    flowering: './assets/crops/stage_flowering.png',
    fruiting: './assets/crops/stage_fruiting.png',
  };

  const CROP_PLOT_IMAGES = {
    clover: './assets/crops/clover.png',
    wheat: './assets/crops/wheat.png',
    corn: './assets/crops/corn.png',
    carrot: './assets/crops/carrot.png',
    tomato: './assets/crops/tomato.png',
    strawberry: './assets/crops/strawberry.png',
    eggplant: './assets/crops/eggplant.png',
    sunflower: './assets/crops/sunflower.png',
    grapes: './assets/crops/grapes.png',
    pumpkin: './assets/crops/pumpkin.png',
    watermelon: './assets/crops/watermelon.png',
  };

  const CROP_ICON_IMAGES = Object.assign({}, CROP_PLOT_IMAGES, {
    clover: './assets/crops/clover_item.png',
    cow: './assets/animals/cow_idle.png',
    chicken: './assets/animals/chicken_idle.png',
    sheep: './assets/animals/sheep_idle.png',
    bee: './assets/animals/bee_idle.png',
    milk: './assets/animals/milk_item.png',
    egg: './assets/animals/egg_item.png',
    wool: './assets/animals/wool_item.png',
    honey: './assets/animals/honey_item.png',
  });

  function getItemSvg(id) {
    if (CROP_ICON_IMAGES[id]) {
      return `<img class="art-svg art-img crop-icon-img" src="${CROP_ICON_IMAGES[id]}" alt="${id}" draggable="false" />`;
    }
    return ITEM_SVGS[id] || `
      <svg viewBox="0 0 64 64" class="art-svg">
        <circle cx="32" cy="32" r="18" fill="#8fd16a" stroke="#478029" stroke-width="2.5"/>
      </svg>`;
  }

  function getPlotPlantSvg(cropId, progressRatio, isReady) {
    if (isReady) {
      const readySrc = CROP_PLOT_IMAGES[cropId];
      if (readySrc) {
        return `<span class="crop-sway ready"><img class="art-svg crop-sprite-img" src="${readySrc}" alt="${cropId}" draggable="false" /></span>`;
      }
      return '<span class="crop-sway ready">' + getItemSvg(cropId) + '</span>';
    }
    if (progressRatio < 0.25) {
      return `<span class="crop-sway stage-sprout"><img class="art-svg crop-sprite-img stage-img-sm" src="${CROP_STAGE_IMAGES.sprout}" alt="sprout" draggable="false" /></span>`;
    }
    if (progressRatio < 0.50) {
      return `<span class="crop-sway stage-early"><img class="art-svg crop-sprite-img stage-img-md" src="${CROP_STAGE_IMAGES.early}" alt="early" draggable="false" /></span>`;
    }
    if (progressRatio < 0.75) {
      return `<span class="crop-sway stage-flowering"><img class="art-svg crop-sprite-img" src="${CROP_STAGE_IMAGES.flowering}" alt="flowering" draggable="false" /></span>`;
    }
    return `<span class="crop-sway stage-fruiting"><img class="art-svg crop-sprite-img" src="${CROP_STAGE_IMAGES.fruiting}" alt="fruiting" draggable="false" /></span>`;
  }

  function getMachineSvg(machineTypeId, status) {
    const working = status === 'crafting';
    const busyBadge = working
      ? '<circle cx="88" cy="20" r="8" fill="#fff" stroke="#2f7d24" stroke-width="2"/><text x="88" y="24" text-anchor="middle" font-size="10">⚙️</text>'
      : '';
    let body = '';
    if (machineTypeId === 'mill') {
      const dust = working ? `
        <circle class="mill-flour-puff puff-1" cx="74" cy="46" r="4.2" fill="#fffdf0"/>
        <circle class="mill-flour-puff puff-2" cx="80" cy="40" r="3.4" fill="#fff9db"/>
        <circle class="mill-flour-puff puff-3" cx="70" cy="36" r="3" fill="#ffffff"/>` : '';
      body = `
        <path d="M40,56 L46,20 H66 L72,56 Z" fill="#e6b87c" stroke="#75491c" stroke-width="2"/>
        <polygon points="43,20 56,8 69,20" fill="#c94b34" stroke="#752416" stroke-width="2"/>
        <rect x="52" y="42" width="8" height="14" rx="2" fill="#6b3e18"/>
        <g class="mill-sails ${working ? 'fast' : 'idle'}">
          <g stroke="#fff8e0" stroke-width="3.6" stroke-linecap="round">
            <line x1="56" y1="24" x2="36" y2="12"/><line x1="56" y1="24" x2="76" y2="36"/>
            <line x1="56" y1="24" x2="68" y2="6"/><line x1="56" y1="24" x2="44" y2="42"/>
          </g>
          <rect x="40" y="13" width="12" height="5" rx="1" fill="#fff4cf" stroke="#8c5a2b" stroke-width="0.9" transform="rotate(30 46 15)"/>
          <rect x="60" y="30" width="12" height="5" rx="1" fill="#fff4cf" stroke="#8c5a2b" stroke-width="0.9" transform="rotate(30 66 32)"/>
          <circle cx="56" cy="24" r="4" fill="#752416"/>
        </g>
        ${dust}`;
    } else if (machineTypeId === 'cheese_maker') {
      body = `
        <g class="cheese-body ${working ? 'working' : ''}">
          <rect x="34" y="24" width="44" height="32" rx="7" fill="#5eaede" stroke="#265a7d" stroke-width="2"/>
          <rect x="42" y="14" width="28" height="12" rx="3" fill="#e0f2fc" stroke="#265a7d" stroke-width="1.8"/>
          <polygon points="44,48 68,48 64,34 48,34" fill="#ffd43b" stroke="#b8840c" stroke-width="1.8"/>
          <circle cx="52" cy="42" r="2.2" fill="#d99a0b"/><circle cx="60" cy="43" r="1.8" fill="#d99a0b"/>
        </g>`;
    } else if (machineTypeId === 'bakery') {
      const fire = working ? `
        <g class="bakery-fire">
          <path d="M48,54 Q56,38 64,54 Z" fill="#ff6b00"/>
          <path d="M51,54 Q56,43 61,54 Z" fill="#fde047"/>
        </g>
        <circle class="bakery-smoke smoke-1" cx="70" cy="7" r="4" fill="#fff"/>
        <circle class="bakery-smoke smoke-2" cx="73" cy="2" r="3" fill="#f1f5f9"/>` : '<path d="M49,53 Q56,46 63,53 Z" fill="#7c2d12"/>';
      body = `
        <rect x="32" y="24" width="48" height="32" rx="6" fill="#d97543" stroke="#753112" stroke-width="2"/>
        <path d="M29,26 Q56,8 83,26 Z" fill="#b84222" stroke="#691f0c" stroke-width="2"/>
        <rect x="66" y="10" width="8" height="14" fill="#8f4528" stroke="#592613" stroke-width="1.8"/>
        <path d="M46,56 V40 Q56,31 66,40 V56 Z" fill="#3b2012"/>
        ${fire}`;
    } else if (machineTypeId === 'loom') {
      body = `
        <rect x="34" y="20" width="44" height="35" rx="4" fill="none" stroke="#7c4a1d" stroke-width="4"/>
        <rect x="39" y="26" width="34" height="20" rx="2" fill="#f43f5e" stroke="#9f1239" stroke-width="1.5"/>
        <path d="M39,32 H73 M39,39 H73" stroke="#fda4af" stroke-width="1.5"/>
        <rect class="loom-shuttle ${working ? 'working' : ''}" x="49" y="33" width="14" height="5.5" rx="2.5" fill="#fbbf24" stroke="#92400e" stroke-width="1.2"/>`;
    } else {
      const bubbles = working ? `
        <circle class="juicer-bubble b1" cx="48" cy="18" r="3.4" fill="#fda4af"/>
        <circle class="juicer-bubble b2" cx="58" cy="16" r="2.8" fill="#fde047"/>
        <circle class="juicer-bubble b3" cx="65" cy="19" r="3" fill="#fb7185"/>` : '';
      body = `
        <rect x="35" y="27" width="42" height="29" rx="7" fill="#e86548" stroke="#8f2d18" stroke-width="2"/>
        <ellipse cx="56" cy="23" rx="18" ry="9" fill="#ffe066" stroke="#b8840c" stroke-width="2"/>
        <circle cx="50" cy="20" r="6" fill="#ff981a"/><circle cx="62" cy="20" r="6" fill="#e63935"/>
        <rect x="49" y="37" width="14" height="15" rx="3" fill="#fff5d6" stroke="#8f2d18" stroke-width="1.5"/>
        <rect x="51" y="43" width="10" height="8" rx="1.5" fill="#ff981a"/>
        ${bubbles}`;
    }
    return `
      <svg viewBox="0 0 112 76" class="art-svg machine-iso-svg">
        <polygon points="56,12 108,42 56,72 4,42" fill="#c9b58d" stroke="#8c754d" stroke-width="2"/>
        <polygon points="56,17 100,42 56,67 12,42" fill="#dfd0b0"/>
        ${body}
        ${busyBadge}
      </svg>`;
  }

  function getPlacedDecorSvg(decorTypeId) {
    let art = '';
    if (decorTypeId === 'flower_bed') {
      art = `
        <ellipse cx="32" cy="40" rx="19" ry="10" fill="#4aa63c" stroke="#296e1f" stroke-width="1.6"/>
        <circle cx="22" cy="36" r="5" fill="#f43f5e"/><circle cx="22" cy="36" r="1.8" fill="#fef08a"/>
        <circle cx="33" cy="32" r="5.5" fill="#fbbf24"/><circle cx="33" cy="32" r="1.9" fill="#fff"/>
        <circle cx="42" cy="37" r="5" fill="#a855f7"/><circle cx="42" cy="37" r="1.8" fill="#fef08a"/>
        <circle cx="30" cy="42" r="4.8" fill="#38bdf8"/><circle cx="30" cy="42" r="1.7" fill="#fef08a"/>`;
    } else if (decorTypeId === 'hay_bale') {
      art = `
        <ellipse cx="32" cy="46" rx="18" ry="8" fill="rgba(25,50,15,.22)"/>
        <rect x="15" y="25" width="34" height="21" rx="5" fill="#eab308" stroke="#a16207" stroke-width="2"/>
        <path d="M24,25 V46 M40,25 V46" stroke="#78350f" stroke-width="2.4"/>
        <path d="M18,32 H46 M18,39 H46" stroke="#fef08a" stroke-width="1.4" stroke-dasharray="4 3"/>`;
    } else if (decorTypeId === 'stone_well') {
      art = `
        <ellipse cx="32" cy="46" rx="17" ry="8.5" fill="#94a3b8" stroke="#475569" stroke-width="1.8"/>
        <ellipse cx="32" cy="44" rx="11.5" ry="5.5" fill="#38bdf8"/>
        <path d="M21,42 V22 M43,42 V22" stroke="#7c4a1d" stroke-width="3.2"/>
        <polygon points="13,24 32,10 51,24" fill="#c2410c" stroke="#7c2d12" stroke-width="1.8"/>`;
    } else {
      art = `
        <ellipse cx="32" cy="46" rx="20" ry="10" fill="#cbd5e1" stroke="#64748b" stroke-width="1.8"/>
        <ellipse cx="32" cy="44" rx="14.5" ry="7" fill="#38bdf8"/>
        <rect x="29.5" y="28" width="5" height="15" rx="2" fill="#94a3b8" stroke="#475569" stroke-width="1.3"/>
        <path class="fountain-jet" d="M32,28 Q21,12 19,42 M32,28 Q43,12 45,42" fill="none" stroke="#e0f2fe" stroke-width="2.8" stroke-linecap="round"/>`;
    }
    return `
      <svg viewBox="0 0 64 64" class="art-svg decor-iso-svg">
        <polygon points="32,32 60,47 32,62 4,47" fill="#98c953" stroke="#6d9c34" stroke-width="1.4"/>
        ${art}
      </svg>`;
  }

  function getSupplySvg(supplyTypeId) {
    return getItemSvg(supplyTypeId);
  }

  // Custom image registries for individual output/input units & full entities (e.g., chicken coop).
  // Drop your own image file locally into ./assets/ and bind it anytime:
  //   HF.Art.ENTITY_CUSTOM_IMAGES.chicken = './assets/animals/chicken_coop.png';
  //   HF.Art.OUTPUT_ITEM_IMAGES.flour = './assets/items/flour_sack.png';
  //   HF.Art.OUTPUT_ITEM_IMAGES.egg   = './assets/items/egg.png';
  const ENTITY_CUSTOM_IMAGES = {};
  const OUTPUT_ITEM_IMAGES = {};
  const INPUT_ITEM_IMAGES = {};

  function getOutputUnitHtml(productId) {
    const customSrc = OUTPUT_ITEM_IMAGES[productId];
    if (customSrc) {
      return `<img class="output-unit-img" src="${customSrc}" alt="${productId}" draggable="false" />`;
    }
    return `<span class="output-unit-icon" data-unit-product="${productId}">${getItemSvg(productId)}</span>`;
  }

  function getInputUnitHtml(itemId) {
    const customSrc = INPUT_ITEM_IMAGES[itemId];
    if (customSrc) {
      return `<img class="input-unit-img" src="${customSrc}" alt="${itemId}" draggable="false" />`;
    }
    return `<span class="input-unit-icon" data-unit-item="${itemId}">${getItemSvg(itemId)}</span>`;
  }

  HF.Art = {
    ANIMAL_SPRITES,
    CROP_STAGE_IMAGES,
    CROP_PLOT_IMAGES,
    CROP_ICON_IMAGES,
    ENTITY_CUSTOM_IMAGES,
    OUTPUT_ITEM_IMAGES,
    INPUT_ITEM_IMAGES,
    getItemSvg,
    getOutputUnitHtml,
    getInputUnitHtml,
    getPlotPlantSvg,
    getTreeSvg,
    getAnimalPenSvg,
    getMachineSvg,
    getPlacedDecorSvg,
    getSupplySvg,
  };
})(window.HappyFarm = window.HappyFarm || {});
