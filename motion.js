const timing = Object.freeze({
  startDelay: 500,
  turn: 2000,
  pause: 8000,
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
  const turn = icon.querySelector('.alice-turn');
  const outline = icon.querySelector('.alice-static');
  const shine = icon.querySelector('.alice-shine');
  const cycle = timing.turn + timing.pause + timing.shineTravel + timing.pause;
  const turnEnd = timing.turn / cycle;
  const shineStart = (timing.turn + timing.pause) / cycle;
  const shineEnd = (timing.turn + timing.pause + timing.shineTravel) / cycle;
  const from = 'translate(-27px, 27px) rotate(-45deg)';
  const to = 'translate(27px, -27px) rotate(-45deg)';
  const endOfStrip = `${-sprite.frameSize * sprite.steps}px`;
  const options = {
    delay: timing.startDelay,
    duration: cycle,
    iterations: Infinity,
  };

  // Both layers switch on the same timeline sample, with no cross-fade.
  const visibility = (duringTurn, atRest) => [
    { offset: 0, opacity: duringTurn, easing: 'step-end' },
    { offset: turnEnd, opacity: atRest },
    { offset: 1, opacity: atRest },
  ];
  const animations = [
    turn.animate(visibility(1, 0), options),
    outline.animate(visibility(0, 1), options),
    turn.animate([
      { offset: 0, backgroundPositionX: '0px', easing: `steps(${sprite.steps}, end)` },
      { offset: turnEnd, backgroundPositionX: endOfStrip },
      { offset: 1, backgroundPositionX: endOfStrip },
    ], options),
    shine.animate([
      { offset: 0, transform: from },
      { offset: shineStart, transform: from },
      { offset: shineEnd, transform: to },
      { offset: 1, transform: to },
    ], options),
  ];
  const startTime = document.timeline.currentTime;
  for (const animation of animations) animation.startTime = startTime;
}

void playAlice();
