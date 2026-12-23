export const LEGAL_PENDING_STATUS = "Реквизиты уточняются до коммерческого запуска";

export const LEGAL_CONFIG = {
  brandName: "LEKALO ZHIIDE",
  jurisdiction: "Кыргызская Республика",
  city: "г. Бишкек",
  support: {
    email: "mataikizijide1990@gmail.com",
    phone: "+996 707 900 627",
    hours: "Пн–Пт, 10:00 – 19:00 (KGT / UTC+6)",
  },
  social: {
    instagram: "https://www.instagram.com/lekalo_zhiide/",
    // wa.me/t.me принимают номер без ведущего "+" и пробелов.
    whatsapp: "https://wa.me/996707900627",
    telegram: "https://t.me/+996707900627",
  },
  seller: {
    isVerifiedForLaunch: false,
    legalName: LEGAL_PENDING_STATUS,
    inn: LEGAL_PENDING_STATUS,
    okpo: LEGAL_PENDING_STATUS,
    legalAddress: LEGAL_PENDING_STATUS,
    bankDetails: LEGAL_PENDING_STATUS,
  },
  routes: {
    about: "/about",
    payment: "/payment",
    terms: "/terms",
    privacy: "/privacy",
    returns: "/returns",
    contacts: "/contacts",
  },
} as const;
