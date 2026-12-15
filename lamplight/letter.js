'use strict';

const byId = id => document.getElementById(id);
const question = byId('question');
const chapter = byId('chapter');
const detail = byId('detail');
const viewTitle = byId('view-title');
const choices = byId('choices');
const buttons = [...choices.querySelectorAll('button')];

const stories = {
  watch: {
    chapter: chapter.textContent,
    question: question.textContent,
    detail: detail.textContent,
    view: viewTitle.textContent,
    choices: [
      ['bakery', 'loaf', 'Mum at the bakery'],
      ['yard', 'sail', 'Kit at the boatyard']
    ]
  },
  bakery: {
    route: 'bakery',
    chapter: 'Mum’s bakery',
    question: 'What do you write?',
    detail: 'Mum’s already kneading dough. You used to stand on a flour tin to reach her counter.',
    view: 'The boat turns left. Light spills out from under the striped bakery awning.',
    choices: [
      ['heel', 'loaf', '“Save me the heel.”'],
      ['recipe', 'page', '“Send me the recipe.”']
    ]
  },
  yard: {
    route: 'yard',
    chapter: 'Kit’s boatyard',
    question: 'What do you write?',
    detail: 'Your brother is finishing the skiff you built together. He’s left the nameplate blank.',
    view: 'The boat turns right. The boatyard lights up around an unfinished skiff.',
    choices: [
      ['arthur', 'sail', '“Name her after Dad.”'],
      ['brush', 'paint', '“Wait till I’m back.”']
    ]
  },
  heel: {
    route: 'bakery',
    chapter: 'A reply from Mum',
    question: 'The best bit',
    detail: 'The boat comes back with a heel of warm bread. The butter has soaked a little sun into the paper.',
    view: 'A golden piece of buttered bread rides in the paper boat.'
  },
  recipe: {
    route: 'bakery',
    chapter: 'A reply from Mum',
    question: 'In her own hand',
    detail: 'You know the recipe by heart. Now you have it in Mum’s looping handwriting, floury thumbprint and all.',
    view: 'The boat carries a handwritten recipe with a little ear of wheat at the top.'
  },
  arthur: {
    route: 'yard',
    chapter: 'A reply from Kit',
    question: 'Arthur',
    detail: 'Kit sends back a tiny wooden skiff. On the bow, in your brother’s careful capitals, is your father’s name.',
    view: 'The paper boat carries a model skiff with Arthur painted in gold on its bow.'
  },
  brush: {
    route: 'yard',
    chapter: 'A reply from Kit',
    question: 'See you in spring',
    detail: 'Kit sends back a brush wrapped in a strip of sailcloth. He’s saved the first stroke of blue for you.',
    view: 'A little paintbrush with blue bristles rests in the paper boat.'
  }
};

function show(key, initial = false) {
  const story = stories[key];
  document.body.dataset.scene = key;
  if (story.route) document.body.dataset.route = story.route;
  else delete document.body.dataset.route;
  document.body.toggleAttribute('data-ending', !story.choices);
  chapter.textContent = story.chapter;
  question.textContent = story.question;
  detail.textContent = story.detail;
  viewTitle.textContent = story.view;

  const options = story.choices || [['watch', 'again', 'Fold another boat']];
  buttons.forEach((button, index) => {
    const option = options[index];
    button.hidden = !option;
    if (!option) return;
    const [next, icon, label] = option;
    button.querySelector('use').setAttribute('href', '#' + icon);
    button.querySelector('span').textContent = label;
    button.onclick = () => show(next);
  });
  choices.hidden = false;
  if (!initial) question.focus({ preventScroll: true });
}

// A fixed seed keeps each pinprick of light in the same place on every visit.
let seed = 2166;
function random() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return seed / 4294967296;
}

function mark(layer, name, attributes) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  byId(layer).append(node);
}

function paintHarbour() {
  for (let i = 0; i < 165; i++) {
    const x = Math.round(random() * 900);
    const y = Math.round(random() * 312);
    if (x < 420 && y < 155 && y > 41) continue;
    mark('stars', 'circle', { cx: x, cy: y, r: .6 + random() * 1.7, opacity: .26 + random() * .7 });
  }
  for (let i = 0; i < 23; i++) {
    const x = Math.round(315 + random() * 246);
    if (x > 383 && x < 475) continue;
    mark('far-lights', 'rect', { x, y: 451 + random() * 12, width: 4, height: 3 + random() * 4 });
  }

  // Alternating broken strokes grow longer toward the viewer.
  const ink = ['#80b8af', '#092c43', '#2c756f', '#0a2639', '#65a3a7'];
  for (let i = 0; i < 295; i++) {
    const depth = random();
    const x = Math.round(random() * 900);
    const y = Math.round(470 + depth * 281);
    const w = Math.round(5 + random() * (33 + depth * 57));
    const h = Math.round(1 + depth * 4);
    mark('ripples', 'path', {
      d: `M${x} ${y}l${w} -2 -${Math.round(w * .75)} ${h + 2}Z`,
      opacity: .17 + random() * .47,
      fill: ink[i % ink.length]
    });
  }

  for (const [centre, start, length] of [[164, 516, 121], [262, 508, 66], [457, 472, 67], [589, 501, 56], [759, 532, 83]]) {
    for (let i = 0; i < 26; i++) {
      const depth = i / 26;
      const x = Math.round(centre + (random() - .5) * (30 + depth * 86));
      const y = Math.round(start + length * depth);
      const w = Math.round(6 + random() * 41);
      mark('gold', 'path', {
        d: `M${x - w / 2} ${y}l${w} -1 -${w / 3} 4Z`,
        opacity: .98 - depth * .7
      });
    }
  }
}

function printTexture() {
  const grain = document.createElement('canvas');
  grain.width = grain.height = 180;
  const pen = grain.getContext('2d');
  if (!pen) return;
  const dots = pen.createImageData(180, 180);
  for (let p = 0; p < dots.data.length; p += 4) {
    const shade = random() < .5 ? 255 : 0;
    dots.data[p] = dots.data[p + 1] = dots.data[p + 2] = shade;
    dots.data[p + 3] = 255;
  }
  pen.putImageData(dots, 0, 0);
  document.body.style.setProperty('--grain', 'url(' + grain.toDataURL() + ')');
}

show('watch', true);
paintHarbour();
printTexture();
