// Coin Matsuri — strings for the six Relax Box languages.
export const STR = {
  en: {
    hint: 'Tap or hold to drop coins', winnings: 'Winnings',
  },
  es: {
    hint: 'Toca o mantén pulsado para soltar monedas', winnings: 'Ganancias',
  },
  fr: {
    hint: 'Touchez ou maintenez pour lâcher des pièces', winnings: 'Gains',
  },
  ja: {
    hint: 'タップ・長押しでメダルを投入', winnings: '獲得メダル',
  },
  'zh-Hans': {
    hint: '点击或按住投入代币', winnings: '已赢得',
  },
  'zh-Hant': {
    hint: '點擊或按住投入代幣', winnings: '已贏得',
  },
};
let lang = 'en';
export function setLang(l) { lang = STR[l] ? l : 'en'; }
export function getLang() { return lang; }
export function tr(k) { return (STR[lang] && STR[lang][k]) ?? STR.en[k] ?? k; }
