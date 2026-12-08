/**
 * ============================================================================
 * Happy Farm (المزرعة السعيدة) — Vector SVG Art Registry (v2)
 * ============================================================================
 * DEVELOPER HANDOFF NOTES:
 * - Painted WebP images (images/) for crops, trees, animals, most products,
 *   decorations and some icons; inline SVG for everything not painted yet.
 * - All images are local, so the game stays offline-ready for a later APK.
 * ============================================================================
 */
(function (HF) {
  'use strict';

  const ITEM_SVGS = {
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
    cornbread: `
      <svg viewBox="0 0 64 64" class="art-svg">
        <rect x="14" y="22" width="36" height="26" rx="8" fill="#f3c442" stroke="#a6730e" stroke-width="2.2"/>
        <path d="M22 28 H42 M22 36 H42" stroke="#d1931b" stroke-width="2" stroke-linecap="round"/>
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
  };

  // ---------- Painted artwork (images/, built by tools/build_images.py) ----------
  const PAINTED = {
    products: ['egg', 'milk', 'honey', 'bread', 'cheese', 'wool', 'strawberry_jam', 'pumpkin_pie'],
    decor: ['scarecrow', 'well', 'windmill', 'doghouse'],
    icons: ['coin', 'gem', 'water', 'weed', 'bug', 'gift'],
  };
  // Animals that have a "ready" picture (add 'cow' once cow_ready.png is uploaded).
  const ANIMAL_READY = ['chicken', 'sheep', 'bee'];

  const img = (path) => `<img src="./images/${path}.webp" class="art-svg" alt="" draggable="false">`;

  /** Growth picture 25 / 50 / 75 / 100 for crops and trees. */
  function stage(progress) {
    if (progress < 0.35) return 25;
    if (progress < 0.65) return 50;
    if (progress < 0.95) return 75;
    return 100;
  }

  function getTreeImage(treeId, progress) {
    return img(`trees/${treeId}_${stage(progress)}`);
  }

  function getAnimalImage(animalId, isReady) {
    const ready = isReady && ANIMAL_READY.includes(animalId);
    return img(`animals/${animalId}_${ready ? 'ready' : 'fed'}`);
  }

  function getItemSvg(id) {
    if (HF.Data.CROPS[id]) return img(`crops/${id}_100`);
    if (HF.Data.TREES[id]) return getTreeImage(id, 1);
    if (HF.Data.ANIMALS[id]) return getAnimalImage(id, false);
    if (PAINTED.products.includes(id)) return img(`products/product_${id}`);
    if (PAINTED.decor.includes(id)) return img(`decor/decor_${id}`);
    return ITEM_SVGS[id] || `
      <svg viewBox="0 0 64 64" class="art-svg">
        <circle cx="32" cy="32" r="18" fill="#8fd16a" stroke="#478029" stroke-width="2.5"/>
      </svg>`;
  }

  function getPlotPlantSvg(cropId, progressRatio, isReady) {
    return img(`crops/${cropId}_${isReady ? 100 : stage(progressRatio)}`);
  }

  const wrap = (body, box) => `<svg viewBox="${box || '0 0 64 64'}" class="art-svg">${body}</svg>`;
  const line = 'stroke="#4a2b10" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"';

  /** UI icons (no emoji, so they look the same in every browser and WebView). */
  const ICONS = {
    coin: wrap(`<circle cx="32" cy="32" r="26" fill="#ffd23f" ${line}/><circle cx="32" cy="32" r="16" fill="none" stroke="#c98a0c" stroke-width="5"/>`),
    gem: wrap(`<path d="M18 10H46L58 26L32 56L6 26Z" fill="#4fd0ff" ${line}/><path d="M6 26H58M22 26L32 54L42 26L32 11Z" fill="none" stroke="#e5f9ff" stroke-width="2.5"/>`),
    gift: wrap(`<rect x="10" y="26" width="44" height="30" rx="3" fill="#e8493f" ${line}/><rect x="6" y="18" width="52" height="12" rx="3" fill="#ff6a5e" ${line}/><path d="M32 18V56" stroke="#ffe27a" stroke-width="8"/><path d="M32 18C14 18 18 2 32 18C46 2 50 18 32 18Z" fill="#ffe27a" ${line}/>`),
    people: wrap(`<circle cx="22" cy="22" r="10" fill="#f6c58f" ${line}/><circle cx="44" cy="24" r="9" fill="#e6a86e" ${line}/><path d="M6 54C8 32 36 32 38 54Z" fill="#4f95d6" ${line}/><path d="M32 54C34 36 56 36 58 54Z" fill="#5eb846" ${line}/>`),
    box: wrap(`<path d="M8 20L32 8L56 20V46L32 58L8 46Z" fill="#d99a52" ${line}/><path d="M8 20L32 32L56 20M32 32V58" fill="none" ${line}/>`),
    scroll: wrap(`<rect x="14" y="8" width="36" height="48" rx="6" fill="#fff0c9" ${line}/><path d="M22 22H42M22 32H42M22 42H34" ${line}/>`),
    gear: wrap(`<path d="M32 4V60M4 32H60M12 12L52 52M52 12L12 52" stroke="#cfd6de" stroke-width="9" stroke-linecap="round"/><circle cx="32" cy="32" r="18" fill="#cfd6de" ${line}/><circle cx="32" cy="32" r="7" fill="#6b4226"/>`),
    plow: wrap(`<path d="M16 54L46 12" stroke="#9e632b" stroke-width="7" stroke-linecap="round"/><path d="M36 8C50 4 60 14 58 28L46 18Z" fill="#b8c2cc" ${line}/><path d="M6 56H58" stroke="#6e3f1d" stroke-width="6" stroke-linecap="round"/>`),
    move: wrap(`<path d="M32 4L42 16H36V28H48V22L60 32L48 42V36H36V48H42L32 60L22 48H28V36H16V42L4 32L16 22V28H28V16H22Z" fill="#ffe27a" ${line}/>`),
    shop: wrap(`<rect x="12" y="28" width="40" height="28" fill="#fff0d0" ${line}/><path d="M8 28L14 10H50L56 28Z" fill="#e8493f" ${line}/><path d="M23 10L21 28M32 10V28M41 10L43 28" stroke="#fff" stroke-width="5"/><rect x="26" y="38" width="12" height="18" fill="#8c5327" ${line}/>`),
    barn: wrap(`<path d="M8 28L20 12H44L56 28V56H8Z" fill="#d9463a" ${line}/><rect x="22" y="34" width="20" height="22" fill="#fff0d0" ${line}/><path d="M22 34L42 56M42 34L22 56" ${line}/>`),
    factory: wrap(`<path d="M6 56V28L22 38V28L38 38V10H50V56Z" fill="#f0a73a" ${line}/><path d="M14 46H22M30 46H38" stroke="#fff6c9" stroke-width="7"/>`),
    water: wrap(`<path d="M32 6C42 22 50 32 50 42A18 18 0 0 1 14 42C14 32 22 22 32 6Z" fill="#42b4ff" ${line}/><path d="M22 42Q23 50 31 52" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>`),
    fert: wrap(`<path d="M18 18H46L52 56H12Z" fill="#8fd16a" ${line}/><path d="M18 18L24 8H40L46 18" fill="#c9a25c" ${line}/><path d="M32 48V34M32 36C22 36 20 28 22 26C30 26 32 30 32 36C32 30 36 26 42 26C42 32 40 36 32 36" fill="#2f7d22" stroke="#2f7d22" stroke-width="3"/>`),
    superfert: wrap(`<path d="M18 18H46L52 56H12Z" fill="#b777e8" ${line}/><path d="M18 18L24 8H40L46 18" fill="#c9a25c" ${line}/><path d="M36 22L22 40H31L27 52L43 33H34Z" fill="#ffe033" ${line}/>`),
    harvest: wrap(`<path d="M8 30H56L48 56H16Z" fill="#c9853b" ${line}/><path d="M16 30C16 4 48 4 48 30" fill="none" ${line}/><path d="M18 40H46M20 48H44M24 30L28 56M40 30L36 56" stroke="#7a4619" stroke-width="2"/>`),
    clean: wrap(`<path d="M46 8L28 36" stroke="#9e632b" stroke-width="7" stroke-linecap="round"/><path d="M18 30L38 44L28 58L6 50Z" fill="#f0c24b" ${line}/>`),
    close: wrap(`<path d="M16 16L48 48M48 16L16 48" stroke="#fff" stroke-width="9" stroke-linecap="round"/>`),
  };

  function getIcon(name) {
    if (PAINTED.icons.includes(name)) return img(`icons/icon_${name}`);
    return ICONS[name] || '';
  }

  const house = (wall, roof, extra) => wrap(`
    <ellipse cx="60" cy="102" rx="56" ry="12" fill="#000" opacity="0.16"/>
    <path d="M16 56L66 66V106L16 90Z" fill="${wall}" ${line}/>
    <path d="M66 66L104 48V88L66 106Z" fill="${wall}" ${line}/>
    <path d="M66 66L104 48V88L66 106Z" fill="#000" opacity="0.18"/>
    <path d="M10 58L40 22L68 68Z" fill="${wall}" ${line}/>
    <path d="M40 22L82 8L108 50L68 68Z" fill="${roof}" ${line}/>
    <path d="M10 58L40 22L68 68" fill="none" stroke="#fff4dc" stroke-width="5" stroke-linejoin="round"/>
    ${extra}`, '0 0 120 120');
  const door = `<path d="M30 70L48 74V100L30 94Z" fill="#7a4619" ${line}/>`;
  const windows = `<path d="M76 70L86 65V77L76 82ZM90 63L98 59V71L90 75Z" fill="#9fe0ff" ${line}/>`;

  /** Isometric buildings standing around the land. */
  const BUILDINGS = {
    barn: house('#d9463a', '#8d2b25', `<path d="M26 66L54 72V102L26 93Z" fill="#fff0d0" ${line}/><path d="M26 66L54 102M54 72L26 93" ${line}/>${windows}`),
    shop: house('#ffe7b0', '#3f9ed6', `${door}${windows}<path d="M14 62L70 74L66 84L12 71Z" fill="#e8493f" ${line}/>`),
    factory: house('#f0b25a', '#6d7785', `<path d="M84 26V2H98V34" fill="#b55a3c" ${line}/>${door}${windows}`),
    neighbors: house('#bfe3a0', '#c9632f', `${door}${windows}`),
    orders: wrap(`
      <ellipse cx="60" cy="98" rx="52" ry="10" fill="#000" opacity="0.16"/>
      <path d="M10 46L70 58V90L10 76Z" fill="#d99a52" ${line}/><path d="M10 46L34 36L92 48L70 58Z" fill="#eab873" ${line}/>
      <path d="M70 58L92 48V68L110 66V80L70 92Z" fill="#3f9ed6" ${line}/><path d="M74 60L89 53V68L74 74Z" fill="#d9f3ff" ${line}/>
      <circle cx="30" cy="84" r="10" fill="#333" ${line}/><circle cx="88" cy="86" r="10" fill="#333" ${line}/>`, '0 0 120 120'),
  };

  function getBuildingSvg(name) {
    return BUILDINGS[name] || '';
  }

  HF.Art = {
    getIcon,
    getBuildingSvg,
    getTreeImage,
    getAnimalImage,
    getItemSvg,
    getPlotPlantSvg,
  };
})(window.HappyFarm = window.HappyFarm || {});
