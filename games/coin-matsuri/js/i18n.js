// Coin Matsuri — strings for the six Relax Box languages.
export const STR = {
  en: {
    hint: 'Tap or hold to drop coins', winnings: 'Winnings', reach: 'REACH!', tower: 'New tower!',
    chance: 'Jackpot chance!', jackpot: 'JACKPOT!', shower: 'Coin shower', big: 'Big shower!', spins: 'spins',
  },
  es: {
    hint: 'Toca o mantén pulsado para soltar monedas', winnings: 'Ganancias', reach: '¡CASI!', tower: '¡Nueva torre!',
    chance: '¡Oportunidad de jackpot!', jackpot: '¡JACKPOT!', shower: 'Lluvia de monedas', big: '¡Gran lluvia!', spins: 'tiradas',
  },
  fr: {
    hint: 'Touchez ou maintenez pour lâcher des pièces', winnings: 'Gains', reach: 'PRESQUE !', tower: 'Nouvelle tour !',
    chance: 'Chance de jackpot !', jackpot: 'JACKPOT !', shower: 'Pluie de pièces', big: 'Grosse pluie !', spins: 'tours',
  },
  ja: {
    hint: 'タップ・長押しでメダルを投入', winnings: '獲得メダル', reach: 'リーチ！', tower: 'タワー出現！',
    chance: 'ジャックポットチャンス！', jackpot: 'ジャックポット！', shower: 'メダルシャワー', big: 'ビッグシャワー！', spins: '回',
  },
  'zh-Hans': {
    hint: '点击或按住投入代币', winnings: '已赢得', reach: '就差一个！', tower: '新的代币塔！',
    chance: '大奖机会！', jackpot: '大奖！', shower: '代币雨', big: '大代币雨！', spins: '次',
  },
  'zh-Hant': {
    hint: '點擊或按住投入代幣', winnings: '已贏得', reach: '就差一個！', tower: '新的代幣塔！',
    chance: '大獎機會！', jackpot: '大獎！', shower: '代幣雨', big: '大代幣雨！', spins: '次',
  },
};
let lang = 'en';
export function setLang(l) { lang = STR[l] ? l : 'en'; }
export function getLang() { return lang; }
export function tr(k) { return (STR[lang] && STR[lang][k]) ?? STR.en[k] ?? k; }
