# Bowl On

This is the complete source for Bowl On, a standalone single-product pet feeder storefront. The feeder costs 299 ILS and ships within Israel only. The site uses plain HTML, CSS, and JavaScript. There is no build step or package installation.

## Preview locally

From this extracted bowl-on folder, run:

```sh
python -m http.server 4173 --bind 127.0.0.1 --directory dist
```

Open http://127.0.0.1:4173/. On systems where Python 3 is named python3, use python3 in the command.

## Where to make changes

- dist/index.html contains the page structure and default Hebrew copy.
- dist/locales.js contains the English, Russian, and Arabic copy and the dynamic cart messages. The header language picker remembers the visitor's language. Hebrew and Arabic use right-to-left layout.
- dist/style.css contains the responsive styling, including the latest fix that keeps the cart thumbnail proportional.
- dist/store.js handles the language picker, cart, totals, saved quantities, and checkout links.
- dist/assets contains the original product photo, the generated lifestyle photo, and the favicon.

## Checkout and hosting

The cart works in the browser. Taking payments and placing orders still require a payment provider. The checkoutLinks configuration in dist/store.js is empty. Hosted checkout links must charge in ILS for the correct quantity and restrict delivery addresses to Israel.

The existing private preview is at https://bowl-on-feeder.netzah09.chatgpt.site/. The included .openai/hosting.json identifies its ChatGPT Sites project. Deploying updates to that preview requires authorized access to the project. For a different static host, serve or publish the dist folder.

## Redesign (December 2026)

- New sections: hero with highlights, "why" scenarios, an interactive meal planner (phone mock-up), 3-step how-it-works, regular-bowl comparison, expanded FAQ, and a final call to action.
- Sticky "Add to cart" bar on scroll, slide-in cart drawer, scroll animations (disabled for reduced-motion users), product structured data for Google.
- **Taking orders right away:** set `whatsappNumber` at the top of dist/store.js (e.g. `'972501234567'`). The cart then shows an "Order on WhatsApp" button with the order pre-filled, and the FAQ shows a chat button. Card payments still use `checkoutLinks`.
- The original site is saved in dist-original-backup/.

## Products menu (multiple items)

- All products are listed in **dist/products.js**. The products menu in the header, the "Choose your product" section, the product viewer (photo + details) and the cart are all built from that list.
- To add an item: put its photo in dist/assets, then copy the example block at the bottom of products.js and fill it in. Instructions are at the top of that file.
- While there are fewer than 3 products, a "More products coming soon" card is shown.
- The cart now holds several different products. Payment links are set per product (`checkoutLinks` in products.js) and are used when the cart holds one kind of product; WhatsApp ordering (`whatsappNumber` in store.js) works for any mix.

## Colors

The feeder comes in black and white. Colors are listed under `colors` in
`dist/products.js`, and each color has its own photo
(`assets/smart-pet-feeder.jpg` for black, `assets/smart-pet-feeder-white.jpg`
for white). Every "Add to cart" button opens the product window, where the
shopper picks a color first. The cart shows each color as its own line, and the
WhatsApp order message names the color. To add colors to another product, copy
the feeder's `colors` block.

## Design polish (December 2026)

Added a black/white switch under the top product photo, a moving banner of
features, a large featured card in the shop (with color dots), a scroll
progress line, hover effects, subtle background texture and a large footer
wordmark. The version before this pass is saved in `dist-backup-before-polish/`.

## Photo gallery

The "ככה זה נראה בבית" section (`#gallery`, linked as "תמונות" in the header)
shows four photos from `dist/assets/` (`feeder-meal-schedule.jpg`,
`feeder-control-panel.jpg`, `feeder-easy-clean.jpg`, `feeder-with-cat.jpg`).
Clicking a photo opens a full-screen viewer with arrows, keyboard arrows and swipe.
Captions are in `index.html` (Hebrew) and `locales.js` (keys `g1Title` … `g4Body`).

## Orders, payment and contact

- WhatsApp number: `whatsappNumber` in `dist/store.js` is set to 054-728-4329
  (`972547284329`). The cart's blue "תשלום עם PayBox / דרך וואטסאפ" button sends the full order
  (items, colors, total, "PayBox", and blank name/address lines to fill in).
- Payment: PayBox payment request, sent by you after the WhatsApp order.
  The cart and a new FAQ question ("איך משלמים?") explain this to customers.
- Contact: the FAQ and the footer show the number, marked "WhatsApp only, no calls".
- The number also appears as text in `dist/index.html` (FAQ and footer). If it
  changes, update it there too.
- No Apple Pay, Google Pay or card checkout for now (they need a paid payment provider).

## Hosting (zelonet.site)

- Code: https://github.com/netzah09-max/zelonet-site (public).
- Every push to `main` publishes `dist/` to GitHub Pages
  (`.github/workflows/deploy.yml`). To update the live site:
  `git add -A && git commit -m "Update" && git push`.
- Domain: zelonet.site at Namecheap → Advanced DNS has 4 A records for `@`
  (185.199.108.153, .109.153, .110.153, .111.153) and a CNAME `www` →
  `netzah09-max.github.io.`. `dist/CNAME` holds the domain name.

## Promo codes

- Codes are at the bottom of `dist/products.js`: `const promoCodes = { OUT10: 10 };`
  (code → percent off). Add one like `SUMMER15: 15`, remove one to end it.
- Each code works once per customer. After opening WhatsApp, the cart asks
  whether the order was sent. "Yes" uses up the code and empties the cart;
  "No" keeps the code available.
- Order cancelled after it was sent? Send the customer
  `https://zelonet.site/?restore=OUT10` and the code works for them again.
- The site only remembers this per browser, so also check the customer's phone
  number in WhatsApp before giving the discount.

## Checking the price of an order

Customers can edit the WhatsApp text. Every order includes a link to
`https://zelonet.site/order.html?...`, which holds products and quantities but
no price. Open it and charge and ship exactly what that page shows, ignoring
the typed text. If the link is missing, broken or not on zelonet.site, ask for
a new order from the site. Changing prices or codes in `products.js` also
changes what older order links show.
