// Relax Box — the catalogue. Order here = shelf order for games never played.
// Adding a game: one entry here + games/<id>/ + call the shared module from its page.
// Paths are relative to the site root.

export const GAMES = [
  {
    id: 'purrdozer',
    box: 'assets/boxes/purrdozer.webp',
    color: '#c97b6b', // fallback box colour if the box image is missing
    name: {
      en: 'Purrdozer', es: 'Purrdozer', fr: 'Purrdozer',
      ja: 'Purrdozer', 'zh-Hans': 'Purrdozer', 'zh-Hant': 'Purrdozer',
    },
    desc: {
      en: 'Push oceans of gems into the crusher and watch them pour out as gold.',
      es: 'Empuja océanos de gemas a la trituradora y míralas convertirse en oro.',
      fr: 'Poussez des océans de gemmes dans le broyeur et regardez l’or se déverser.',
      ja: '宝石の海をクラッシャーへ押しこんで、金貨があふれ出すのを眺めよう。',
      'zh-Hans': '把成片的宝石推进粉碎机，看金币哗啦啦涌出来。',
      'zh-Hant': '把成片的寶石推進粉碎機，看金幣嘩啦啦湧出來。',
    },
  },
  {
    id: 'coin-matsuri',
    box: 'assets/boxes/coin-matsuri.webp',
    color: '#e98a7a',
    name: {
      en: 'Coin Matsuri', es: 'Coin Matsuri', fr: 'Coin Matsuri',
      ja: 'コインまつり', 'zh-Hans': '代币祭', 'zh-Hant': '代幣祭',
    },
    desc: {
      en: 'Endless medal pusher, topple tall coin towers and hit the jackpot.',
      es: 'Empujador de medallas infinito: derriba altas torres de monedas y consigue el jackpot.',
      fr: 'Un pousse-pièces sans fin : faites tomber de hautes tours de pièces et décrochez le jackpot.',
      ja: '終わらないメダルプッシャー。高いメダルタワーを崩して、ジャックポットを当てよう。',
      'zh-Hans': '永不停歇的推币机：推倒高高的代币塔，赢下大奖。',
      'zh-Hant': '永不停歇的推幣機：推倒高高的代幣塔，贏下大獎。',
    },
  },
];
