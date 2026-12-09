const timing = Object.freeze({
  startDelay: 500,
  turn: 2000,
  pauseAfterTurn: 1000,
  shineEvery: 8000,
  shineTravel: 1250,
});

const sprite = { path: 'assets/alice-turn.svg', frameSize: 40, steps: 60 };

async function playAlice() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const image = new Image();
  image.src = sprite.path;
  try {
    await image.decode();
  } catch {
    return;
  }

  const icon = document.querySelector('#alice');
  const art = icon.querySelector('.alice-art');
  const shine = icon.querySelector('.alice-shine');
  const from = 'translate(-27px, 27px) rotate(-45deg)';
  const to = 'translate(27px, -27px) rotate(-45deg)';

  icon.classList.add('is-ready');
  art.animate([
    { backgroundPositionX: '0px' },
    { backgroundPositionX: `${-sprite.frameSize * sprite.steps}px` },
  ], {
    delay: timing.startDelay,
    duration: timing.turn,
    easing: `steps(${sprite.steps}, end)`,
    fill: 'both',
    iterations: 1,
  });

  shine.animate([
    { offset: 0, transform: from },
    { offset: timing.shineTravel / timing.shineEvery, transform: to },
    { offset: 1, transform: to },
  ], {
    delay: timing.startDelay + timing.turn + timing.pauseAfterTurn,
    duration: timing.shineEvery,
    iterations: Infinity,
  });
}

void playAlice();
