'use strict';

/*
  ============================ PRODUCT LIST ============================
  Every product in the store lives here. The products menu (top of the
  page), the "Our products" section, the product viewer and the cart are
  all built from this list.

  TO ADD A NEW PRODUCT:
    1. Put its photo in the assets folder (square photos look best),
       e.g. assets/water-fountain.jpg
    2. Copy the example block at the bottom of this file, remove the
       comment marks around it, and fill in the details.
    3. "id" must be unique, lowercase, no spaces (e.g. 'water-fountain').
    4. "price" is in shekels (₪), numbers only.
    5. Write the name and description in each language. If you skip a
       language, the Hebrew text is shown instead.
    6. Optional: "checkoutLinks" — HTTPS payment links for each quantity,
       used when the cart holds only this product (in one color), e.g.
       checkoutLinks: { 1: 'https://pay.example.com/a', 2: 'https://...' }
       A color can have its own checkoutLinks too; they win over the product's.
    7. Optional: "colors" — if the product comes in several colors, list
       them like the feeder below. Shoppers then pick a color before the
       item goes in the cart. Leave it out for a product with one look.
  ======================================================================
*/

const storeProducts = [
  {
    id: 'feeder',
    price: 299,
    image: 'assets/smart-pet-feeder.jpg',
    name: {
      he: 'מאכיל חכם לחיות מחמד',
      en: 'Smart Wi-Fi Pet Feeder',
      ru: 'Умная кормушка с Wi-Fi',
      ar: 'موزّع طعام ذكي للحيوانات الأليفة',
    },
    description: {
      he: 'האכילו את חיית המחמד מהטלפון, גם כשאתם מחוץ לבית. קבעו את זמני הארוחות באפליקציה והמאכיל יגיש את האוכל אוטומטית.',
      en: 'Feed your pet from your phone, even when you’re away. Set mealtimes in the app and the feeder dispenses food automatically.',
      ru: 'Кормите питомца с телефона, даже когда вас нет дома. Задайте время кормлений в приложении, и кормушка подаст корм автоматически.',
      ar: 'قدّم الطعام لحيوانك الأليف من هاتفك حتى وأنت خارج المنزل. حدّد أوقات الوجبات في التطبيق وسيقدّم الموزّع الطعام تلقائيًا.',
    },
    features: {
      he: ['חיבור ל־Wi-Fi', 'האכלה מהטלפון', 'תזמון ארוחות'],
      en: ['Wi-Fi connected', 'Feed from your phone', 'Schedule meals'],
      ru: ['Подключение к Wi-Fi', 'Кормление с телефона', 'Кормление по расписанию'],
      ar: ['اتصال بالواي فاي', 'إطعام من الهاتف', 'جدولة الوجبات'],
    },
    // Color options. The first color is selected by default. Each color has
    // its own photo; "swatch" is the dot color shown on the button.
    colors: [
      {
        id: 'black',
        swatch: '#2a2a2a',
        image: 'assets/smart-pet-feeder.jpg',
        name: { he: 'שחור', en: 'Black', ru: 'Чёрный', ar: 'أسود' },
      },
      {
        id: 'white',
        swatch: '#f6f6f3',
        image: 'assets/smart-pet-feeder-white.jpg',
        name: { he: 'לבן', en: 'White', ru: 'Белый', ar: 'أبيض' },
      },
    ],
    checkoutLinks: {},
  },

  /* ---------- EXAMPLE: copy this block to add a product ----------
  {
    id: 'water-fountain',
    price: 149,
    image: 'assets/water-fountain.jpg',
    badge: { he: 'חדש', en: 'New', ru: 'Новинка', ar: 'جديد' },   // optional, delete the line for no badge
    name: {
      he: 'מזרקת מים לחיות מחמד',
      en: 'Pet Water Fountain',
      ru: 'Фонтанчик для питомцев',
      ar: 'نافورة مياه للحيوانات الأليفة',
    },
    description: {
      he: 'תיאור קצר של המוצר.',
      en: 'A short product description.',
      ru: 'Краткое описание товара.',
      ar: 'وصف قصير للمنتج.',
    },
    features: {
      he: ['תכונה 1', 'תכונה 2'],
      en: ['Feature 1', 'Feature 2'],
    },
    checkoutLinks: {},
  },
  ---------------------------------------------------------------- */
];

// Promo codes: CODE → percent off. Customers type them in the cart. Each code
// works once per customer (remembered on their device).
const promoCodes = { OUT10: 10 };

// Used by both the cart and the order check page, so their totals always match.
const promoDiscount = (amount, code) => Math.round(amount * promoCodes[code] / 100);
