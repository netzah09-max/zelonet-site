'use strict';

/* ================= Store settings — edit these ================= */

// Products, prices, photos, payment links and promo codes are in products.js.

const maxQuantity = 99;

// WhatsApp number in international format, digits only, no + or leading 0.
// Example for 050-123-4567: '972501234567'. When set, the cart shows an
// "Order on WhatsApp" button with the order pre-filled, and the FAQ shows a
// "Chat with us" button. Leave empty to hide both.
const whatsappNumber = '972547284329'; // 054-728-4329

/* =============================================================== */

const cartKey = 'bowl-on.cart';
const legacyCartKey = 'bowl-on.feeder-quantity';
const languageKey = 'bowl-on.language';
const promoKey = 'bowl-on.promo';
const promoUsedKey = 'bowl-on.promo-sent';
const promoPendingKey = 'bowl-on.promo-pending';
// Earlier versions marked a code as used before the order was really sent.
const legacyPromoUsedKey = 'bowl-on.promo-used';
const defaultLanguage = document.documentElement.lang;

const productsById = new Map(storeProducts.map((p) => [p.id, p]));
const mainProduct = productsById.get('feeder') ?? storeProducts[0];

const cart = document.querySelector('#cart-dialog');
const viewer = document.querySelector('#product-dialog');
const cartTrigger = document.querySelector('[data-open-cart]');
const cartCount = document.querySelector('[data-cart-count]');
const emptyState = cart.querySelector('[data-cart-empty]');
const cartItems = cart.querySelector('[data-cart-items]');
const itemTemplate = cart.querySelector('[data-cart-item-template]');
const perks = cart.querySelector('[data-cart-perks]');
const total = cart.querySelector('[data-cart-total]');
const subtotal = cart.querySelector('[data-subtotal]');
const checkoutLink = cart.querySelector('[data-checkout-link]');
const whatsappOrder = cart.querySelector('[data-whatsapp-order]');
const checkoutDisabled = cart.querySelector('[data-checkout-disabled]');
const checkoutNote = cart.querySelector('[data-checkout-note]');
const cartStatus = cart.querySelector('[data-cart-status]');
const promoForm = cart.querySelector('[data-promo-form]');
const promoInput = cart.querySelector('[data-promo-input]');
const promoError = cart.querySelector('[data-promo-error]');
const promoApplied = cart.querySelector('[data-promo-applied]');
const promoConfirm = cart.querySelector('[data-promo-confirm]');
const discountLabel = cart.querySelector('[data-discount-label]');
const discountValue = cart.querySelector('[data-discount]');
const grandTotalRow = cart.querySelector('[data-grand-total-row]');
const grandTotal = cart.querySelector('[data-grand-total]');
const emptyMessage = emptyState.querySelector('p');
const unitAmounts = document.querySelectorAll('[data-unit-amount]');
const languagePicker = document.querySelector('[data-language-picker]');
const languageTrigger = languagePicker.querySelector('summary');
const languageLabel = languagePicker.querySelector('[data-current-language]');
const languageOptions = [...languagePicker.querySelectorAll('button')];
const productsMenu = document.querySelector('[data-products-menu]');
const productsMenuList = productsMenu.querySelector('[data-products-menu-list]');
const shopGrid = document.querySelector('[data-shop-grid]');
const translationTargets = [...document.querySelectorAll('[data-i18n]')].map((element) => {
  const { i18n: key, i18nAttr: attribute } = element.dataset;
  return { element, key, attribute, fallback: attribute ? element.getAttribute(attribute) : element.textContent };
});
const hasWhatsapp = /^\d{8,15}$/.test(whatsappNumber);
const whatsappUrl = (text) => `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(text)}`;

let language;
let languageSettings;
let shekels;
let numbers;
let viewingId = null;
let viewingColor = null;
let heroColor = null;
const shopColors = {};

// Text helpers: product fields are { he, en, ru, ar }; missing languages fall back to Hebrew.
const pick = (field) => (field && (field[language] ?? field.he)) ?? '';
const msg = (key, fallback = '') => languageSettings.copy[key] ?? storefrontLocales.he.copy[key] ?? fallback;

function normalizeQuantity(value) {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? Math.max(0, Math.min(maxQuantity, parsed)) : 0;
}

/* ---------------- Colors ---------------- */

const colorsOf = (product) => product.colors ?? [];
const findColor = (product, colorId) => colorsOf(product).find((c) => c.id === colorId);
const imageOf = (product, colorId) => (findColor(product, colorId) ?? colorsOf(product)[0])?.image ?? product.image;

/* ---------------- Cart state ---------------- */

// Cart lines: { 'productId' or 'productId:colorId': quantity }
let cartState = {};

const lineKey = (id, colorId) => (colorId ? `${id}:${colorId}` : id);

// Returns { product, color } for a cart line, or null if it no longer exists.
function readLine(key) {
  const [id, colorId] = key.split(':');
  const product = productsById.get(id);
  if (!product) return null;
  if (!colorsOf(product).length) return colorId ? null : { product, color: null };
  const color = colorId ? findColor(product, colorId) : colorsOf(product)[0];
  return color ? { product, color } : null;
}

function parseCart(raw) {
  const next = {};
  try {
    const data = JSON.parse(raw);
    if (data && typeof data === 'object') {
      for (const [key, qty] of Object.entries(data)) {
        const q = normalizeQuantity(qty);
        const line = readLine(key);
        if (!line || q <= 0) continue;
        // Older carts saved products without a color: they get the first color.
        const clean = lineKey(line.product.id, line.color?.id);
        next[clean] = normalizeQuantity((next[clean] ?? 0) + q);
      }
    }
  } catch {
    // Ignore unreadable saved carts.
  }
  return next;
}

let savedLanguage;
let appliedPromo = null;
let usedPromos = [];
// True after WhatsApp was opened, until the customer says if they sent the order.
let promoPending = false;

function loadPromo() {
  try {
    const savedUsed = JSON.parse(localStorage.getItem(promoUsedKey) ?? '[]');
    usedPromos = Array.isArray(savedUsed) ? savedUsed.filter((c) => typeof c === 'string') : [];
    const savedPromo = localStorage.getItem(promoKey);
    appliedPromo = savedPromo && Object.hasOwn(promoCodes, savedPromo) && !usedPromos.includes(savedPromo)
      ? savedPromo : null;
    promoPending = Boolean(appliedPromo) && localStorage.getItem(promoPendingKey) === '1';
    localStorage.removeItem(legacyPromoUsedKey);
  } catch {
    // Promo codes still work for this page visit.
  }
}
loadPromo();

try {
  cartState = parseCart(localStorage.getItem(cartKey));
  // Carry over a cart saved by the earlier single-product version of the site.
  const legacy = normalizeQuantity(localStorage.getItem(legacyCartKey));
  const legacyKey = mainProduct && lineKey(mainProduct.id, colorsOf(mainProduct)[0]?.id);
  if (legacy > 0 && legacyKey && !cartState[legacyKey]) cartState[legacyKey] = legacy;
  localStorage.removeItem(legacyCartKey);
  savedLanguage = localStorage.getItem(languageKey);
} catch {
  // The cart and language picker still work in memory without site storage.
}

const cartTotalCount = () => Object.values(cartState).reduce((a, b) => a + b, 0);
const cartTotalPrice = () => Object.entries(cartState)
  .reduce((sum, [key, qty]) => sum + readLine(key).product.price * qty, 0);

const promoPercent = () => (appliedPromo ? promoCodes[appliedPromo] : 0);
const discountAmount = () => (appliedPromo ? promoDiscount(cartTotalPrice(), appliedPromo) : 0);

function savePromo() {
  try {
    if (appliedPromo) localStorage.setItem(promoKey, appliedPromo);
    else localStorage.removeItem(promoKey);
    if (promoPending) localStorage.setItem(promoPendingKey, '1');
    else localStorage.removeItem(promoPendingKey);
    localStorage.setItem(promoUsedKey, JSON.stringify(usedPromos));
  } catch {
    // Keep the promo for this page visit.
  }
}

// When an order is cancelled after it was sent, the store can send the customer
// https://zelonet.site/?restore=OUT10 to let them use the code again.
{
  const url = new URL(location.href);
  const restore = url.searchParams.get('restore')?.toUpperCase();
  if (restore) {
    usedPromos = usedPromos.filter((code) => code !== restore);
    savePromo();
    url.searchParams.delete('restore');
    history.replaceState(null, '', url);
  }
}

// The order check link lists products and quantities but no price, so the
// store sees the real total even if the WhatsApp text was edited.
function orderCheckUrl() {
  const url = new URL('order.html', location.href);
  const items = Object.entries(cartState).map(([key, qty]) => {
    const { product, color } = readLine(key);
    return `${product.id}.${color?.id ?? ''}.${qty}`;
  }).join(',');
  url.search = `?i=${items}${appliedPromo ? `&p=${encodeURIComponent(appliedPromo)}` : ''}`;
  url.hash = '';
  return url.href;
}

function saveCart() {
  try {
    localStorage.setItem(cartKey, JSON.stringify(cartState));
  } catch {
    // Keep the cart for this page visit.
  }
}

function setQuantity(key, nextQuantity) {
  const focusWasInList = cartItems.contains(document.activeElement);
  const q = normalizeQuantity(nextQuantity);
  if (q > 0) cartState[key] = q; else delete cartState[key];
  saveCart();
  renderCart(true);
  if (focusWasInList && !cartItems.contains(document.activeElement)) {
    (cartItems.querySelector('button') ?? emptyState.querySelector('button')).focus();
  }
}

// Products with colors open the viewer first so the shopper picks a color.
function addToCart(id, colorId, preferredColor) {
  const product = productsById.get(id);
  if (!product) return;
  if (colorsOf(product).length && !findColor(product, colorId)) {
    openViewer(id, { chooseColor: true, color: preferredColor });
    return;
  }
  const key = lineKey(id, colorId);
  if (viewer.open) viewer.close();
  openDialog(cart);
  setQuantity(key, (cartState[key] ?? 0) + 1);
  cartTrigger.classList.remove('bump');
  void cartTrigger.offsetWidth;
  cartTrigger.classList.add('bump');
}

/* ---------------- Language ---------------- */

function setLanguage(preferredLanguage) {
  const nextLanguage = Object.hasOwn(storefrontLocales, preferredLanguage) ? preferredLanguage : defaultLanguage;
  if (nextLanguage === language) return;

  language = nextLanguage;
  languageSettings = storefrontLocales[language];
  const { locale, dir, copy } = languageSettings;
  document.documentElement.lang = language;
  document.documentElement.dir = dir;
  shekels = new Intl.NumberFormat(locale, {
    style: 'currency', currency: 'ILS', minimumFractionDigits: 0, maximumFractionDigits: 0,
  });
  numbers = new Intl.NumberFormat(locale);

  for (const { element, key, attribute, fallback } of translationTargets) {
    const message = copy[key] ?? fallback;
    if (attribute) element.setAttribute(attribute, message);
    else element.textContent = message;
  }
  if (mainProduct) unitAmounts.forEach((amount) => { amount.textContent = shekels.format(mainProduct.price); });

  for (const option of languageOptions) {
    const selected = option.value === language;
    option.setAttribute('aria-pressed', String(selected));
    if (selected) {
      languageLabel.textContent = option.textContent;
      languageLabel.lang = language;
      languageLabel.dir = dir;
    }
  }

  if (hasWhatsapp) {
    document.querySelectorAll('[data-whatsapp-contact]').forEach((link) => { link.href = whatsappUrl(languageSettings.whatsappContact); });
  }

  cartStatus.textContent = '';
  renderProductsMenu();
  renderShop();
  renderHeroColors();
  if (viewingId) renderViewer(viewingId, viewingColor);
  if (galleryDialog?.open) showPhoto(galleryIndex);
  renderCart();
  renderPlanner();
}

/* ---------------- Products menu, shop grid, viewer ---------------- */

function makeImage(product, className, src = imageOf(product)) {
  const img = document.createElement('img');
  img.src = src;
  img.alt = pick(product.name);
  img.width = 600;
  img.height = 600;
  img.loading = 'lazy';
  img.decoding = 'async';
  if (className) img.className = className;
  return img;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function soonIcon() {
  const span = el('span');
  span.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#icon-sparkle"/></svg>';
  return span;
}

function renderProductsMenu() {
  const items = storeProducts.map((product) => {
    const li = el('li');
    const button = el('button', 'panel-item');
    button.type = 'button';
    const text = el('span');
    const price = el('bdi', '', shekels.format(product.price));
    text.append(el('strong', '', pick(product.name)), price);
    const img = makeImage(product);
    img.alt = '';
    button.append(img, text);
    button.addEventListener('click', () => {
      productsMenu.open = false;
      openViewer(product.id);
    });
    li.append(button);
    return li;
  });
  if (storeProducts.length < 3) {
    const soon = el('li', 'panel-soon');
    soon.append(soonIcon(), el('span', '', msg('comingSoonTitle')));
    items.push(soon);
  }
  productsMenuList.replaceChildren(...items);
}

function renderShop() {
  shopGrid.classList.toggle('featured', storeProducts.length === 1);
  const cards = storeProducts.map((product) => {
    const card = el('article', 'shop-card');
    const media = el('button', 'shop-card-media');
    media.type = 'button';
    media.setAttribute('aria-label', `${msg('viewProduct')}: ${pick(product.name)}`);
    const cardImage = makeImage(product, '', imageOf(product, shopColors[product.id]));
    media.append(cardImage);
    if (product.badge) media.append(el('span', 'pd-badge', pick(product.badge)));
    media.addEventListener('click', () => openViewer(product.id, { color: shopColors[product.id] }));

    const body = el('div', 'shop-card-body');
    const price = el('p', 'shop-card-price');
    price.append(el('bdi', '', shekels.format(product.price)));
    const colors = colorsOf(product);
    let dots;
    if (colors.length > 1) {
      dots = el('div', 'shop-card-colors');
      dots.setAttribute('role', 'group');
      dots.setAttribute('aria-label', msg('chooseColor'));
      const current = shopColors[product.id] ?? colors[0].id;
      for (const color of colors) {
        const dot = el('button', 'swatch-button');
        dot.type = 'button';
        dot.title = pick(color.name);
        dot.setAttribute('aria-label', pick(color.name));
        dot.setAttribute('aria-pressed', String(color.id === current));
        const swatch = el('span', 'swatch');
        swatch.style.setProperty('--swatch', color.swatch);
        dot.append(swatch);
        dot.addEventListener('click', () => {
          shopColors[product.id] = color.id;
          dots.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === dot)));
          swapImage(cardImage, color.image);
        });
        dots.append(dot);
      }
      dots.append(el('span', 'shop-card-colors-count', msg('colorsCount').replace('{n}', numbers.format(colors.length))));
    }
    const actions = el('div', 'shop-card-actions');
    const view = el('button', 'button outline', msg('viewProduct'));
    view.type = 'button';
    view.addEventListener('click', () => openViewer(product.id, { color: shopColors[product.id] }));
    const add = el('button', 'button primary', msg('addShort'));
    add.type = 'button';
    add.addEventListener('click', () => addToCart(product.id, undefined, shopColors[product.id]));
    actions.append(view, add);
    const features = el('ul', 'checklist shop-card-features');
    features.append(...(pick(product.features) || []).map((text) => {
      const li = el('li');
      li.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#icon-check"/></svg>';
      li.append(el('span', '', text));
      return li;
    }));
    body.append(el('h3', '', pick(product.name)), el('p', 'shop-card-desc', pick(product.description)), features, price);
    if (dots) body.append(dots);
    body.append(actions);
    card.append(media, body);
    return card;
  });
  if (storeProducts.length < 3) {
    const soon = el('div', 'shop-soon');
    const icon = el('span', 'scenario-icon');
    icon.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#icon-sparkle"/></svg>';
    soon.append(icon, el('h3', '', msg('comingSoonTitle')), el('p', '', msg('comingSoonBody')));
    cards.push(soon);
  }
  shopGrid.replaceChildren(...cards);
}

function renderViewer(id, colorId) {
  const product = productsById.get(id);
  if (!product) return;
  viewingId = id;
  const colors = colorsOf(product);
  viewingColor = (findColor(product, colorId) ?? colors[0])?.id ?? null;
  const image = viewer.querySelector('[data-pd-image]');
  const src = imageOf(product, viewingColor);
  if (image.getAttribute('src') !== src) {
    image.src = src;
    image.style.animation = 'none';
    void image.offsetWidth;
    image.style.animation = '';
  }
  const color = findColor(product, viewingColor);
  image.alt = color ? `${pick(product.name)} – ${pick(color.name)}` : pick(product.name);

  const colorsWrap = viewer.querySelector('[data-pd-colors-wrap]');
  colorsWrap.hidden = colors.length < 2;
  viewer.querySelector('[data-pd-color-name]').textContent = color ? pick(color.name) : '';
  viewer.querySelector('[data-pd-colors]').replaceChildren(...colors.map((option) => {
    const button = el('button', 'pd-color');
    button.type = 'button';
    button.setAttribute('aria-pressed', String(option.id === viewingColor));
    const thumb = makeImage(product, '', option.image);
    thumb.alt = '';
    const dot = el('span', 'swatch');
    dot.style.setProperty('--swatch', option.swatch);
    const label = el('span', 'pd-color-label');
    label.append(dot, el('span', '', pick(option.name)));
    button.append(thumb, label);
    button.addEventListener('click', () => {
      colorsWrap.classList.remove('attention');
      renderViewer(id, option.id);
      viewer.querySelector(`[data-pd-colors] button:nth-child(${colors.indexOf(option) + 1})`).focus();
    });
    return button;
  }));

  const badge = viewer.querySelector('[data-pd-badge]');
  badge.hidden = !product.badge;
  badge.textContent = pick(product.badge);
  viewer.querySelector('[data-pd-name]').textContent = pick(product.name);
  viewer.querySelector('[data-pd-price]').textContent = shekels.format(product.price);
  viewer.querySelector('[data-pd-description]').textContent = pick(product.description);
  const features = pick(product.features) || [];
  viewer.querySelector('[data-pd-features]').replaceChildren(...features.map((text) => {
    const li = el('li');
    li.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#icon-check"/></svg>';
    li.append(el('span', '', text));
    return li;
  }));

  const switcherWrap = viewer.querySelector('[data-pd-switcher-wrap]');
  switcherWrap.hidden = storeProducts.length < 2;
  viewer.querySelector('[data-pd-switcher]').replaceChildren(...storeProducts.map((other) => {
    const button = el('button');
    button.type = 'button';
    button.setAttribute('aria-label', pick(other.name));
    button.setAttribute('aria-current', String(other.id === id));
    const img = makeImage(other);
    img.alt = '';
    button.append(img);
    button.addEventListener('click', () => renderViewer(other.id));
    return button;
  }));
}

function openViewer(id, { chooseColor = false, color } = {}) {
  renderViewer(id, color);
  openDialog(viewer);
  const colorsWrap = viewer.querySelector('[data-pd-colors-wrap]');
  colorsWrap.classList.remove('attention');
  if (chooseColor && !colorsWrap.hidden) {
    void colorsWrap.offsetWidth;
    colorsWrap.classList.add('attention');
    colorsWrap.querySelector('[aria-pressed="true"]').focus();
  }
}

viewer.querySelector('[data-pd-add]').addEventListener('click', () => addToCart(viewingId, viewingColor));
viewer.addEventListener('close', () => { viewingId = null; viewingColor = null; });

function swapImage(img, src) {
  if (img.getAttribute('src') === src) return;
  img.classList.add('swapping');
  const next = new Image();
  next.src = src;
  const apply = () => {
    img.src = src;
    requestAnimationFrame(() => img.classList.remove('swapping'));
  };
  next.decode().then(apply, apply);
}

const heroColors = document.querySelector('[data-hero-colors]');
const heroImage = document.querySelector('[data-hero-image]');

function renderHeroColors() {
  const colors = mainProduct ? colorsOf(mainProduct) : [];
  heroColors.hidden = colors.length < 2;
  if (heroColors.hidden) return;
  heroColor ??= colors[0].id;
  heroColors.setAttribute('aria-label', msg('chooseColor'));
  heroColors.querySelector('[data-hero-colors-label]').textContent = msg('colorsCount').replace('{n}', numbers.format(colors.length));
  heroColors.querySelector('[data-hero-colors-options]').replaceChildren(...colors.map((color) => {
    const button = el('button', 'hero-color');
    button.type = 'button';
    button.setAttribute('aria-pressed', String(color.id === heroColor));
    const swatch = el('span', 'swatch');
    swatch.style.setProperty('--swatch', color.swatch);
    button.append(swatch, el('span', '', pick(color.name)));
    button.addEventListener('click', () => {
      heroColor = color.id;
      heroColors.querySelectorAll('.hero-color').forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
      swapImage(heroImage, color.image);
    });
    return button;
  }));
}

/* ---------------- Cart rendering ---------------- */

function renderCart(announce = false) {
  const count = cartTotalCount();
  const empty = count === 0;
  const itemCount = numbers.format(count);
  cartCount.textContent = itemCount;
  cartTrigger.setAttribute('aria-label', languageSettings.cartLabel.replace('{count}', itemCount));
  emptyState.hidden = !empty;
  perks.hidden = empty;
  total.hidden = empty;
  subtotal.textContent = shekels.format(cartTotalPrice());

  // Emptying the cart cancels an order that was not confirmed as sent.
  if (empty && promoPending) {
    promoPending = false;
    savePromo();
  }
  promoConfirm.hidden = !promoPending;
  const percent = numbers.format(promoPercent());
  const payable = shekels.format(cartTotalPrice() - discountAmount());
  promoForm.hidden = Boolean(appliedPromo);
  promoApplied.hidden = !appliedPromo;
  grandTotalRow.hidden = !appliedPromo;
  if (appliedPromo) {
    promoError.hidden = true;
    discountLabel.textContent = msg('discountLabel', 'הנחה {percent}% ({code})')
      .replace('{percent}', percent).replace('{code}', appliedPromo);
    discountValue.textContent = shekels.format(-discountAmount());
    grandTotal.textContent = payable;
  }

  cartItems.replaceChildren(...Object.entries(cartState).map(([id, qty]) => {
    const { product, color } = readLine(id);
    const item = itemTemplate.content.firstElementChild.cloneNode(true);
    item.querySelector('[data-item-image]').src = imageOf(product, color?.id);
    item.querySelector('[data-item-name]').textContent = pick(product.name);
    if (color) {
      item.querySelector('[data-item-color]').hidden = false;
      item.querySelector('[data-item-swatch]').style.setProperty('--swatch', color.swatch);
      item.querySelector('[data-item-color-name]').textContent = `${msg('colorLabel')}: ${pick(color.name)}`;
    }
    const fullName = color ? `${pick(product.name)} (${pick(color.name)})` : pick(product.name);
    item.querySelector('[data-item-price]').textContent = shekels.format(product.price);
    item.querySelector('[data-item-each]').textContent = msg('each');
    item.querySelector('[data-item-quantity-group]').setAttribute('aria-label', msg('quantity'));
    item.querySelector('[data-item-quantity]').value = numbers.format(qty);
    const [minus, plus] = item.querySelectorAll('[data-quantity-change]');
    minus.setAttribute('aria-label', `${msg('decrease')}: ${fullName}`);
    plus.setAttribute('aria-label', `${msg('increase')}: ${fullName}`);
    plus.disabled = qty >= maxQuantity;
    minus.addEventListener('click', () => setQuantity(id, qty - 1));
    plus.addEventListener('click', () => setQuantity(id, qty + 1));
    const remove = item.querySelector('[data-remove]');
    remove.textContent = msg('remove');
    remove.addEventListener('click', () => setQuantity(id, 0));
    return item;
  }));

  // Card payment links work when the cart holds a single kind of product (in one color).
  const keys = Object.keys(cartState);
  let configuredLink;
  if (keys.length === 1) {
    const { product, color } = readLine(keys[0]);
    configuredLink = (color?.checkoutLinks ?? product.checkoutLinks)?.[cartState[keys[0]]];
  }
  const canCheckout = typeof configuredLink === 'string' && configuredLink.startsWith('https://');
  checkoutLink.hidden = !canCheckout;
  if (canCheckout) checkoutLink.href = configuredLink;
  else checkoutLink.removeAttribute('href');

  whatsappOrder.hidden = !hasWhatsapp;
  if (hasWhatsapp) {
    const lines = Object.entries(cartState)
      .map(([key, qty]) => {
        const { product, color } = readLine(key);
        const name = color ? `${pick(product.name)} (${pick(color.name)})` : pick(product.name);
        return `${numbers.format(qty)} × ${name}`;
      }).join('\n');
    const promoText = appliedPromo
      ? `\n${msg('promoLine', 'קוד הנחה: {code} ({percent}%-)').replace('{code}', appliedPromo).replace('{percent}', percent)}`
      : '';
    whatsappOrder.href = whatsappUrl(languageSettings.whatsappOrder
      .replace('{items}', lines + promoText).replace('{subtotal}', payable).replace('{link}', orderCheckUrl()));
  }

  const canOrder = canCheckout || hasWhatsapp;
  checkoutDisabled.hidden = canOrder;
  checkoutNote.hidden = canOrder;

  if (announce && cart.open) {
    cartStatus.textContent = empty ? emptyMessage.textContent : languageSettings.cartStatus
      .replace('{count}', itemCount).replace('{subtotal}', payable);
  }
}

function openDialog(dialog) {
  if (!dialog.open) dialog.showModal();
}

/* ---------------- Dropdowns (language + products) ---------------- */

for (const option of languageOptions) {
  option.addEventListener('click', () => {
    setLanguage(option.value);
    try {
      localStorage.setItem(languageKey, language);
    } catch {
      // The selection is applied even when it cannot be saved.
    }
    languagePicker.open = false;
    languageTrigger.focus({ preventScroll: true });
  });
}

for (const dropdown of [languagePicker, productsMenu]) {
  const trigger = dropdown.querySelector('summary');
  dropdown.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !dropdown.open) return;
    event.preventDefault();
    dropdown.open = false;
    trigger.focus({ preventScroll: true });
  });
  dropdown.addEventListener('focusout', (event) => {
    if (event.relatedTarget && !dropdown.contains(event.relatedTarget)) dropdown.open = false;
  });
  dropdown.addEventListener('toggle', () => {
    if (!dropdown.open) return;
    for (const other of [languagePicker, productsMenu]) if (other !== dropdown) other.open = false;
  });
}
document.addEventListener('click', (event) => {
  for (const dropdown of [languagePicker, productsMenu]) {
    if (dropdown.open && !dropdown.contains(event.target)) dropdown.open = false;
  }
});
productsMenu.querySelector('.panel-all').addEventListener('click', () => { productsMenu.open = false; });

/* ---------------- Photo gallery ---------------- */

const galleryDialog = document.querySelector('#gallery-dialog');
const galleryItems = [...document.querySelectorAll('.gallery-item')];
const galleryImage = galleryDialog.querySelector('[data-gd-image]');
let galleryIndex = 0;

function showPhoto(index) {
  galleryIndex = (index + galleryItems.length) % galleryItems.length;
  const item = galleryItems[galleryIndex];
  const title = item.querySelector('figcaption strong').textContent;
  swapImage(galleryImage, item.querySelector('img').getAttribute('src'));
  galleryImage.alt = title;
  galleryDialog.querySelector('[data-gd-title]').textContent = title;
  galleryDialog.querySelector('[data-gd-body]').textContent = item.querySelector('figcaption span').textContent;
  galleryDialog.querySelector('[data-gd-count]').textContent =
    `${numbers.format(galleryIndex + 1)} / ${numbers.format(galleryItems.length)}`;
}

galleryItems.forEach((item, index) => {
  item.querySelector('button').addEventListener('click', () => {
    showPhoto(index);
    openDialog(galleryDialog);
  });
});
galleryDialog.querySelectorAll('[data-gd-step]').forEach((button) => {
  button.addEventListener('click', () => showPhoto(galleryIndex + Number(button.dataset.gdStep)));
});
galleryDialog.addEventListener('keydown', (event) => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  // "Next" follows reading direction: left in Hebrew/Arabic, right in English/Russian.
  const forward = (event.key === 'ArrowRight') === (document.documentElement.dir !== 'rtl');
  showPhoto(galleryIndex + (forward ? 1 : -1));
});
let touchStartX = null;
galleryDialog.addEventListener('touchstart', (event) => { touchStartX = event.touches[0].clientX; }, { passive: true });
galleryDialog.addEventListener('touchend', (event) => {
  if (touchStartX === null) return;
  const dx = event.changedTouches[0].clientX - touchStartX;
  touchStartX = null;
  if (Math.abs(dx) < 40) return;
  const forward = (dx < 0) === (document.documentElement.dir !== 'rtl');
  showPhoto(galleryIndex + (forward ? 1 : -1));
});

/* ---------------- Buttons & dialogs ---------------- */

cartTrigger.addEventListener('click', () => openDialog(cart));

/* ---------------- Promo codes ---------------- */

promoForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const code = promoInput.value.trim().toUpperCase();
  if (!code) { promoInput.focus(); return; }
  let error = '';
  if (!Object.hasOwn(promoCodes, code)) error = msg('promoInvalid', 'הקוד הזה לא קיים.');
  else if (usedPromos.includes(code)) error = msg('promoUsed', 'כבר השתמשתם בקוד הזה.');
  promoError.textContent = error;
  promoError.hidden = !error;
  if (error) { promoInput.focus(); return; }
  appliedPromo = code;
  promoInput.value = '';
  savePromo();
  renderCart();
  cartStatus.textContent = msg('promoAppliedStatus', '').replace('{code}', code)
    .replace('{percent}', numbers.format(promoCodes[code]));
  cart.querySelector('[data-promo-remove]').focus();
});
promoInput.addEventListener('input', () => { promoError.hidden = true; });
cart.querySelector('[data-promo-remove]').addEventListener('click', () => {
  appliedPromo = null;
  promoPending = false;
  savePromo();
  renderCart(true);
  promoInput.focus();
});
// Opening WhatsApp does not mean the order was sent, so ask. The code is used
// up only when the customer confirms.
whatsappOrder.addEventListener('click', () => {
  if (!appliedPromo) return;
  promoPending = true;
  savePromo();
  promoConfirm.hidden = false;
});
cart.querySelector('[data-promo-sent]').addEventListener('click', () => {
  if (appliedPromo && !usedPromos.includes(appliedPromo)) usedPromos.push(appliedPromo);
  appliedPromo = null;
  promoPending = false;
  savePromo();
  cartState = {};
  saveCart();
  renderCart(true);
  emptyState.querySelector('button').focus();
});
cart.querySelector('[data-promo-not-sent]').addEventListener('click', () => {
  promoPending = false;
  savePromo();
  renderCart();
  whatsappOrder.focus();
});
document.querySelectorAll('[data-add-to-cart]').forEach((button) => {
  button.addEventListener('click', () => {
    const id = button.dataset.addToCart || mainProduct.id;
    addToCart(id, undefined, id === mainProduct.id ? heroColor : undefined);
  });
});
document.querySelectorAll('[data-view-product]').forEach((button) => {
  const id = button.dataset.viewProduct;
  button.addEventListener('click', () => openViewer(id, { color: id === mainProduct.id ? heroColor : undefined }));
});

for (const dialog of [cart, viewer, galleryDialog]) {
  dialog.querySelectorAll('[data-close-dialog]').forEach((button) => {
    button.addEventListener('click', () => dialog.close());
  });
  let pressedOutside = false;
  const outside = (event) => {
    const bounds = dialog.getBoundingClientRect();
    return event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom;
  };
  dialog.addEventListener('pointerdown', (event) => { pressedOutside = outside(event); });
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog && pressedOutside && outside(event)) dialog.close();
    pressedOutside = false;
  });
}

window.addEventListener('storage', (event) => {
  if ([promoKey, promoUsedKey, promoPendingKey, null].includes(event.key)) {
    loadPromo();
    renderCart();
  }
  if (event.key === languageKey || event.key === null) setLanguage(event.newValue);
  if (event.key === cartKey || event.key === null) {
    cartState = parseCart(event.newValue);
    renderCart(true);
  }
});

if (hasWhatsapp) {
  document.querySelectorAll('[data-whatsapp-contact], [data-contact-only], [data-payment-note]').forEach((node) => { node.hidden = false; });
  document.querySelectorAll('[data-whatsapp-contact]').forEach((link) => {
    link.target = '_blank';
    link.rel = 'noopener';
  });
}

/* ---------------- Meal planner demo ---------------- */

const presets = {
  1: ['08:00'],
  2: ['08:00', '18:00'],
  3: ['07:00', '13:00', '19:00'],
  4: ['07:00', '11:00', '15:00', '19:00'],
};
let meals = [...presets[2]];
const mealButtons = [...document.querySelectorAll('[data-meals]')];
const mealTimes = document.querySelector('[data-meal-times]');
const timelineDots = document.querySelector('[data-timeline]');
const timelineNow = document.querySelector('[data-now]');
const nextMealOut = document.querySelector('[data-next-meal]');
const heroNext = document.querySelector('[data-hero-next]');
const countdownOut = document.querySelector('[data-countdown]');
const phoneClock = document.querySelector('[data-phone-clock]');
const feedNow = document.querySelector('[data-feed-now]');
const feedToast = document.querySelector('[data-feed-toast]');
const petBadge = document.querySelector('.phone-pet');

const toMinutes = (time) => {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
};
const nowMinutes = () => {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
};
const pad = (n) => String(n).padStart(2, '0');

function renderPlanner() {
  if (!languageSettings) return;
  const fields = [...mealTimes.children];
  // Rebuild inputs only when the number of meals changes, so typing isn't interrupted.
  if (fields.length !== meals.length) {
    mealTimes.replaceChildren(...meals.map((time, index) => {
      const wrap = document.createElement('div');
      wrap.className = 'meal-time';
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'time';
      input.id = `meal-${index}`;
      input.value = time;
      input.dir = 'ltr';
      label.htmlFor = input.id;
      input.addEventListener('input', () => {
        if (!input.value) return;
        meals[index] = input.value;
        renderTimeline();
      });
      wrap.append(label, input);
      return wrap;
    }));
  }
  [...mealTimes.querySelectorAll('label')].forEach((label, index) => {
    label.textContent = languageSettings.mealLabel.replace('{n}', numbers.format(index + 1));
  });
  mealButtons.forEach((button) => button.setAttribute('aria-pressed', String(Number(button.dataset.meals) === meals.length)));
  renderTimeline();
}

function renderTimeline() {
  const now = nowMinutes();
  const sorted = meals.map(toMinutes).sort((a, b) => a - b);
  timelineDots.replaceChildren(...sorted.map((minutes) => {
    const dot = document.createElement('span');
    dot.style.left = `${(minutes / 1440) * 100}%`;
    if (minutes <= now) dot.className = 'past';
    return dot;
  }));
  timelineNow.style.left = `${(now / 1440) * 100}%`;

  const next = sorted.find((m) => m > now) ?? sorted[0];
  const label = `${pad(Math.floor(next / 60))}:${pad(next % 60)}`;
  nextMealOut.textContent = label;
  heroNext.textContent = label;

  const diff = (next - now + 1440) % 1440 || 1440;
  const h = Math.floor(diff / 60);
  const m = diff % 60;
  countdownOut.textContent = h > 0
    ? languageSettings.countdown.replace('{h}', numbers.format(h)).replace('{m}', numbers.format(m))
    : languageSettings.countdownMinutes.replace('{m}', numbers.format(m));
  phoneClock.textContent = `${pad(Math.floor(now / 60))}:${pad(now % 60)}`;
}

mealButtons.forEach((button) => {
  button.addEventListener('click', () => {
    meals = [...presets[button.dataset.meals]];
    mealTimes.replaceChildren();
    renderPlanner();
  });
});

let toastTimer;
feedNow.addEventListener('click', () => {
  feedToast.textContent = languageSettings.fedToast;
  petBadge.classList.remove('fed');
  void petBadge.offsetWidth;
  petBadge.classList.add('fed');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { feedToast.textContent = ''; }, 2600);
});
setInterval(renderTimeline, 30000);

/* ---------------- Scroll effects ---------------- */

const header = document.querySelector('.site-header');
const stickyBuy = document.querySelector('[data-sticky-buy]');
const stickyButton = stickyBuy.querySelector('button');
const heroPurchase = document.querySelector('.hero .purchase');
const closing = document.querySelector('.closing');
const footer = document.querySelector('.site-footer');
const offscreen = new Set();

function updateSticky() {
  const show = offscreen.has(heroPurchase) && offscreen.has(closing) && offscreen.has(footer);
  stickyBuy.classList.toggle('visible', show);
  stickyBuy.setAttribute('aria-hidden', String(!show));
  stickyButton.tabIndex = show ? 0 : -1;
}

if ('IntersectionObserver' in window) {
  // Sticky bar: visible once the hero buy button has scrolled away, hidden again near the final CTA.
  const stickyWatcher = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const above = entry.boundingClientRect.top < 0;
      if (entry.target === heroPurchase) {
        if (!entry.isIntersecting && above) offscreen.add(heroPurchase); else offscreen.delete(heroPurchase);
      } else if (entry.isIntersecting) offscreen.delete(entry.target);
      else offscreen.add(entry.target);
    }
    updateSticky();
  });
  offscreen.add(closing).add(footer);
  [heroPurchase, closing, footer].forEach((node) => stickyWatcher.observe(node));

  const revealer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('in');
      revealer.unobserve(entry.target);
    }
  }, { rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('.reveal').forEach((node, i) => {
    node.style.transitionDelay = `${(i % 3) * 80}ms`;
    revealer.observe(node);
  });
} else {
  document.querySelectorAll('.reveal').forEach((node) => node.classList.add('in'));
}

const onScroll = () => {
  header.classList.toggle('scrolled', window.scrollY > 8);
  const max = document.documentElement.scrollHeight - window.innerHeight;
  header.style.setProperty('--progress', max > 0 ? String(Math.min(1, window.scrollY / max)) : '0');
};
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

setLanguage(savedLanguage);
