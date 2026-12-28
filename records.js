// 架上的唱片。全部是虛構的樂團與專輯。
// label：圓標顏色；ink：圓標文字顏色；vinyl：膠片顏色
// root：主音的 MIDI 音高；chords：每小節的和弦（相對主音的半音）；tone：音色
export const RECORDS = [
  {
    id: 'rain', year: 1978, bpm: 62, key: { zh: 'D 小調', en: 'D minor' },
    title: { zh: '雨停以前', en: 'Before the Rain Stops' }, band: { zh: '屋簷三重奏', en: 'The Eaves Trio' },
    note: { zh: '鋼琴、低音提琴和刷子鼓，速度慢得像等一場雨停。', en: 'Piano, double bass and brushes, moving at the pace of someone waiting out the rain.' },
    label: '#e8432a', ink: '#17120e', vinyl: '#0c0b0b',
    root: 50, chords: [[0, 3, 7, 10], [5, 8, 12, 15], [-2, 2, 5, 9], [-5, -1, 2, 7]], tone: 'keys',
    cover: `<rect width="100" height="100" fill="#1f3f49"/><circle cx="62" cy="58" r="23" fill="#e8432a"/><g stroke="#eadfc9" stroke-width="1.5">${Array.from({ length: 34 }, (_, i) => { const x = (i * 37) % 118, y = (i * 23) % 88, l = 9 + (i * 7) % 12; return Math.hypot(x - 4 - 62, y + 7 - 58) < 32 ? '' : `<path d="M${x} ${y}l${-l * .42} ${l}"/>` }).join('')}</g>`,
  },
  {
    id: 'harbour', year: 1971, bpm: 96, key: { zh: 'G 大調', en: 'G major' },
    title: { zh: '港口收音機', en: 'Harbour Radio' }, band: { zh: '霧笛五人組', en: 'Foghorn Five' },
    note: { zh: '從漁船收音機裡飄出來的搖擺樂，適合下午第一杯茶。', en: 'Swing drifting out of a fishing boat radio. Good with the first tea of the afternoon.' },
    label: '#e9ad2f', ink: '#17120e', vinyl: '#0c0b0b',
    root: 55, chords: [[0, 4, 7, 9], [-3, 0, 4, 7], [2, 5, 9, 12], [-5, -1, 2, 5]], tone: 'reed',
    cover: `<rect width="100" height="100" fill="#e9ad2f"/><path d="M50 14a34 34 0 0 1 34 34H16a34 34 0 0 1 34-34z" fill="#17120e"/><g stroke="#e9ad2f" stroke-width="1.600">${Array.from({ length: 11 }, (_, i) => { const a = Math.PI * (i + .5) / 11; return `<path d="M${50 - Math.cos(a) * 29} ${48 - Math.sin(a) * 29}L${50 - Math.cos(a) * 23} ${48 - Math.sin(a) * 23}"/>` }).join('')}</g><path d="M50 48 66 27" stroke="#e8432a" stroke-width="2.500"/>${[56, 67, 78, 89].map((y, i) => `<path d="M0 ${y}${Array.from({ length: 5 }, () => 'q5 -5 10 0t10 0').join('')}" fill="none" stroke="#1f5a63" stroke-width="${3 + i}"/>`).join('')}`,
  },
  {
    id: 'room', year: 1984, bpm: 54, key: { zh: 'A 小調', en: 'A minor' },
    title: { zh: '空房間練習曲', en: 'Studies for an Empty Room' }, band: { zh: '白牆', en: 'White Wall' },
    note: { zh: '一台直立鋼琴，一個沒有家具的房間。留白也是音樂。', en: 'One upright piano in a room with no furniture. The gaps are part of the music.' },
    label: '#d8d3ca', ink: '#17120e', vinyl: '#0c0b0b',
    root: 57, chords: [[0, 7, 12, 15], [-4, 3, 8, 12], [-9, 3, 7, 10], [-2, 5, 10, 14]], tone: 'bell',
    cover: `<rect width="100" height="100" fill="#c9c3b8"/><path d="M0 0 30 26V70L0 100z" fill="#b1aa9e"/><path d="M100 0 70 26V70l30 30z" fill="#dcd7cd"/><path d="M0 100 30 70h40l30 30z" fill="#7d766b"/><path d="M44 38h13v32H44z" fill="#fff6dc"/><path d="M44 70h13l16 30H34z" fill="#f3dfae"/>`,
  },
  {
    id: 'train', year: 1976, bpm: 84, key: { zh: 'E 小調', en: 'E minor' },
    title: { zh: '慢車往東', en: 'Slow Train East' }, band: { zh: '月台二', en: 'Platform Two' },
    note: { zh: '吉他一直往前走，窗外從隧道變成海。', en: 'The guitar keeps walking while the window turns from tunnel to sea.' },
    label: '#3f8f86', ink: '#17120e', vinyl: '#0c0b0b',
    root: 52, chords: [[0, 3, 7, 12], [3, 7, 10, 15], [-2, 2, 5, 10], [0, 3, 7, 10]], tone: 'pluck',
    cover: `<rect width="100" height="100" fill="#143b3d"/><rect y="48" width="100" height="52" fill="#3f8f86"/><rect y="48" width="100" height="5" fill="#eadfc9"/><path d="M0 28h86q10 0 14 16v20H0z" fill="#e8432a"/><g fill="#eadfc9">${[4, 21, 38, 55].map(x => `<rect x="${x}" y="34" width="12" height="12" rx="1.500"/>`).join('')}<path d="M72 34h13q5 2 8 12H72z"/></g>${[72, 80, 88, 96].map((y, i) => `<path d="M${i * 9 + 6} ${y}h${46 - i * 6}M${70 - i * 7} ${y}h${18 + i * 4}" stroke="#eadfc9" stroke-width="1.300"/>`).join('')}`,
  },
  {
    id: 'neon', year: 1986, bpm: 104, key: { zh: '升 F 小調', en: 'F# minor' },
    title: { zh: '霓虹睡著了', en: 'Neon, Asleep' }, band: { zh: '夜班合成', en: 'Night Shift Synth' },
    note: { zh: '招牌一塊一塊關掉以後，剩下的合成器還亮著。', en: 'The signs go out one by one. The synthesisers stay lit.' },
    label: '#e87fa6', ink: '#17120e', vinyl: '#47142c',
    root: 54, chords: [[0, 3, 7, 14], [-4, 0, 3, 8], [-7, 0, 5, 8], [-2, 2, 5, 10]], tone: 'synth',
    cover: `<rect width="100" height="100" fill="#3a1029"/><g fill="none" stroke-linecap="round" stroke-width="3.500"><path d="M14 46q14 18 30 0M56 46q14 18 30 0" stroke="#e87fa6"/><path d="M18 54l-4 6M29 57v7M40 54l4 6M60 54l-4 6M71 57v7M82 54l4 6" stroke="#e87fa6"/><path d="M40 82q10 6 20 0" stroke="#e9ad2f"/></g><g fill="none" stroke="#e9ad2f" stroke-width="2.200"><path d="M64 14h9l-9 10h9M80 7h7l-7 8h7"/></g>`,
  },
  {
    id: 'mountain', year: 1969, bpm: 72, key: { zh: 'C 大調', en: 'C major' },
    title: { zh: '山的背面', en: 'The Far Side of the Hill' }, band: { zh: '四根弦', en: 'Four Strings' },
    note: { zh: '弦樂四重奏翻過一座山。最好的旋律藏在 B 面。', en: 'A string quartet crosses a mountain. The best tune is on side B.' },
    label: '#8fa45a', ink: '#17120e', vinyl: '#0c0b0b',
    root: 48, chords: [[0, 7, 12, 16], [-3, 7, 12, 16], [5, 9, 12, 17], [-5, 7, 11, 14]], tone: 'string',
    cover: `<rect width="100" height="100" fill="#eadfc9"/><circle cx="70" cy="25" r="10" fill="#e8432a"/>${['#c3cb98', '#8fa45a', '#5d7440', '#2c3d2a'].map((c, i) => `<path d="M${-22 + i * 7} 100 ${34 + i * 9} ${27 + i * 14} ${92 + i * 9} 100z" fill="${c}"/>`).join('')}`,
  },
];
