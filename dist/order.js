'use strict';

// Order check page. The link holds only products, quantities and a promo code,
// never a price: totals are always worked out from products.js.
// Example: order.html?i=feeder.black.1&p=OUT10
(() => {
  const find = (name) => document.querySelector(`[data-order-${name}]`);
  const money = new Intl.NumberFormat('he-IL', {
    style: 'currency', currency: 'ILS', minimumFractionDigits: 0, maximumFractionDigits: 0,
  });
  const warn = (text) => {
    find('error').textContent = text;
    find('error').hidden = false;
  };

  const params = new URLSearchParams(location.search);
  const lines = (params.get('i') ?? '').split(',').map((part) => {
    const [id, colorId, qtyText] = part.split('.');
    const product = storeProducts.find((p) => p.id === id);
    const colors = product?.colors ?? [];
    const color = colors.find((c) => c.id === colorId);
    const validColor = colors.length ? Boolean(color) : colorId === '';
    const valid = product && validColor && /^[1-9]\d?$/.test(qtyText ?? '');
    return valid ? { product, color, qty: Number(qtyText) } : null;
  });
  if (lines.includes(null)) {
    warn('הקישור לא תקין או שונה. בקשו מהלקוח לשלוח הזמנה חדשה מהאתר. / This order link is invalid or was changed. Ask for a new order from the site.');
    return;
  }

  find('lines').replaceChildren(...lines.map(({ product, color, qty }) => {
    const item = document.createElement('li');
    const image = document.createElement('img');
    image.src = color?.image ?? product.image;
    image.alt = '';
    const name = document.createElement('span');
    name.textContent = `${qty} × ${product.name.he}${color ? ` (${color.name.he})` : ''}`;
    const price = document.createElement('bdi');
    price.textContent = money.format(product.price * qty);
    item.append(image, name, price);
    return item;
  }));

  const subtotal = lines.reduce((sum, { product, qty }) => sum + product.price * qty, 0);
  const code = params.get('p');
  const knownCode = code !== null && Object.hasOwn(promoCodes, code);
  const discount = knownCode ? promoDiscount(subtotal, code) : 0;
  if (code !== null && !knownCode) {
    warn('קוד ההנחה לא קיים, ולכן לא ניתנה הנחה. / Unknown promo code, so no discount was given.');
  }
  find('subtotal').textContent = money.format(subtotal);
  if (knownCode) {
    find('discount-row').hidden = false;
    find('discount-label').textContent = `הנחה ${promoCodes[code]}% (${code})`;
    find('discount').textContent = money.format(-discount);
  }
  find('total').textContent = money.format(subtotal - discount);
  find('body').hidden = false;
})();
