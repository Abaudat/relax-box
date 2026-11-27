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
];
