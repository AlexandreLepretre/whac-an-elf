// English / Korean. Elements opt in with data-i18n (text), data-i18n-title and data-i18n-aria.
const STRINGS = {
  en: {
    title: 'Advent Calendar Studio',
    'toolbox': 'Toolbox',
    'back': '← Back to painting',
    'undo': '↶ Undo', 'undo.title': 'Undo (Ctrl/⌘+Z)',
    'redo': '↷ Redo', 'redo.title': 'Redo (Ctrl/⌘+Shift+Z)',
    'clear': 'Clear',
    'download': 'Download PNG',
    'next': 'Next ➜', 'next.title': 'Finished painting? Play the elf game',
    'tools': 'Tools',
    'tool.brush': 'Brush', 'tool.pencil': 'Pencil', 'tool.spray': 'Spray', 'tool.fill': 'Fill',
    'tool.eraser': 'Eraser', 'tool.picker': 'Picker', 'tool.line': 'Line', 'tool.rect': 'Box',
    'tool.ellipse': 'Oval', 'tool.stamp': 'Stamp',
    'stamps': 'Stamps',
    'colour': 'Colour', 'custom': 'Custom',
    'options': 'Options', 'size': 'Size', 'opacity': 'Opacity', 'solid': 'Solid shapes',
    'canvas': 'Advent calendar painting area',
    'santa': 'Santa hugging a huddle of elves',
    'lives': 'Lives left',
    'language': 'Language',
    'start.title': 'Catch the elves!',
    'start.text': "Tap an elf when it pops out of a window. Every catch makes them faster. Let 3 escape and it's over.",
    'start.button': 'Start',
    'over.title': 'Game over!',
    'over.caught': 'You caught {n} elves.',
    'over.record': ' New record! 🎉',
    'over.best': ' Best: {n}.',
    'over.button': 'Play again',
    'confirm.clear': 'Clear all your paint? You can still undo this.',
  },
  ko: {
    title: '어드벤트 캘린더 스튜디오',
    'toolbox': '도구 상자',
    'back': '← 그림으로 돌아가기',
    'undo': '↶ 되돌리기', 'undo.title': '되돌리기 (Ctrl/⌘+Z)',
    'redo': '↷ 다시 실행', 'redo.title': '다시 실행 (Ctrl/⌘+Shift+Z)',
    'clear': '모두 지우기',
    'download': 'PNG 다운로드',
    'next': '다음 ➜', 'next.title': '색칠을 다 했나요? 요정 게임을 해 보세요',
    'tools': '도구',
    'tool.brush': '붓', 'tool.pencil': '연필', 'tool.spray': '스프레이', 'tool.fill': '채우기',
    'tool.eraser': '지우개', 'tool.picker': '스포이트', 'tool.line': '직선', 'tool.rect': '사각형',
    'tool.ellipse': '원', 'tool.stamp': '스탬프',
    'stamps': '스탬프',
    'colour': '색상', 'custom': '직접 고르기',
    'options': '옵션', 'size': '크기', 'opacity': '불투명도', 'solid': '속이 찬 도형',
    'canvas': '어드벤트 캘린더 그리기 영역',
    'santa': '요정들을 꼭 안아 주는 산타',
    'lives': '남은 목숨',
    'language': '언어',
    'start.title': '요정을 잡아라!',
    'start.text': '창문에서 요정이 쏙 나오면 톡 눌러 잡으세요. 잡을 때마다 요정이 점점 빨라져요. 세 명이 도망가면 게임이 끝나요.',
    'start.button': '시작',
    'over.title': '게임 끝!',
    'over.caught': '요정 {n}명을 잡았어요.',
    'over.record': ' 신기록! 🎉',
    'over.best': ' 최고 기록: {n}명.',
    'over.button': '다시 하기',
    'confirm.clear': '그림을 모두 지울까요? 되돌리기로 다시 살릴 수 있어요.',
  },
};

let lang = localStorage.getItem('lang') || (navigator.language?.startsWith('ko') ? 'ko' : 'en');

const t = (key, vars = {}) =>
  (STRINGS[lang][key] ?? STRINGS.en[key] ?? key).replace(/\{(\w+)\}/g, (_, k) => vars[k]);

function applyLanguage() {
  document.documentElement.lang = lang;
  document.title = t('title');
  for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of document.querySelectorAll('[data-i18n-title]')) el.title = t(el.dataset.i18nTitle);
  for (const el of document.querySelectorAll('[data-i18n-aria]')) el.setAttribute('aria-label', t(el.dataset.i18nAria));
  for (const b of document.querySelectorAll('.lang button')) b.setAttribute('aria-pressed', b.dataset.lang === lang);
  document.dispatchEvent(new Event('languagechange'));   // lets the game redraw its own text
}

function setLanguage(next) {
  lang = next;
  localStorage.setItem('lang', lang);
  applyLanguage();
}
