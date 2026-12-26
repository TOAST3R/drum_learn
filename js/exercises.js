// p: R derecha, L izquierda, K bombo, - silencio. acc: índices acentuados. sub: golpes por pulso. goals: ppm de bronce, plata y oro.
const EXERCISES = [
  { id: 'single', name: 'Golpes simples', p: 'RLRL', acc: [0], sub: 4, goals: [70, 100, 130] },
  { id: 'double', name: 'Golpes dobles', p: 'RRLL', acc: [], sub: 4, goals: [60, 85, 110] },
  { id: 'double-l', name: 'Dobles desde la izquierda', p: 'LLRR', acc: [], sub: 4, goals: [60, 85, 110] },
  { id: 'triplets', name: 'Tresillos simples', p: 'RLRLRL', acc: [0, 3], sub: 3, goals: [80, 115, 150] },
  { id: 'paradiddle', name: 'Paradiddle', p: 'RLRRLRLL', acc: [0, 4], sub: 4, goals: [60, 90, 120] },
  { id: 'paradiddle-inv', name: 'Paradiddle invertido', p: 'RLLRLRRL', acc: [0, 4], sub: 4, goals: [60, 85, 110] },
  { id: 'paradiddle-double', name: 'Paradiddle doble', p: 'RLRLRRLRLRLL', acc: [0, 6], sub: 6, goals: [45, 65, 85] },
  { id: 'paradiddle-triple', name: 'Paradiddle triple', p: 'RLRLRLRRLRLRLRLL', acc: [0, 8], sub: 4, goals: [60, 90, 120] },
  { id: 'paradiddle-diddle', name: 'Paradiddle-diddle', p: 'RLRRLL', acc: [0], sub: 6, goals: [45, 65, 85] },
  { id: 'six', name: 'Redoble de seis', p: 'RLLRRL', acc: [0, 5], sub: 6, goals: [45, 65, 85] },
  { id: 'triple', name: 'Golpes triples', p: 'RRRLLL', acc: [0, 3], sub: 3, goals: [60, 85, 110] },
  { id: 'accents', name: 'Acento que se desplaza', p: 'RLRLRLRLRLRLRLRL', acc: [0, 5, 10, 15], sub: 4, goals: [60, 90, 120] },
  { id: 'linear', name: 'Manos y bombo', p: 'RLKRLK', acc: [0, 3], sub: 3, goals: [60, 85, 110] },
  { id: 'linear4', name: 'Manos y bombo en semicorcheas', p: 'RLRRLLKK', acc: [0], sub: 4, goals: [50, 75, 100] },
];
