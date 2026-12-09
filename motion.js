const timing = Object.freeze({ startDelay: 2000, turn: 2000, pause: 4000, morph: 900, hold: 1500 });
const sprite = { path: 'assets/alice-turn.svg', frameSize: 40, steps: 60 };
const mix = (start, end, progress) => start + (end - start) * progress;
const ease = progress => progress * progress * (3 - 2 * progress);
const letterTilt = progress => 12 * Math.sin(Math.PI * progress);
const bubbleTilt = 60;
const bubbleFormation = 0.6;
const aliceViolet = [122, 85, 255];
const wait = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

function styleMorph(layer, accentProgress, tilt) {
  const tint = ease(Math.min(1, accentProgress / 0.18));
  const color = aliceViolet.map(channel => Math.round(channel * tint)).join(', ');
  layer.style.color = `rgb(${color})`;
  layer.style.transform = `rotate(${tilt.toFixed(2)}deg)`;
}

function animateFrames(duration, draw) {
  draw(0);
  const start = document.timeline.currentTime;
  return new Promise(resolve => {
    function frame(time) {
      const progress = Math.min(1, Math.max(0, (time - start) / duration));
      draw(progress);
      if (progress === 1) resolve();
      else requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  });
}

function playBubbleMorph(drawBubble, from, to) {
  return animateFrames(timing.morph, progress => {
    // Let the outline reach its target shape before the turn settles back.
    const forming = ease(Math.min(1, progress / bubbleFormation));
    const settling = ease(Math.max(0, (progress - bubbleFormation) / (1 - bubbleFormation)));
    const tilt = (to - from) * bubbleTilt * (forming - settling);
    drawBubble(mix(from, to, forming), tilt, mix(from, to, ease(progress)));
  });
}

function playTurn(icon) {
  const turn = icon.querySelector('.alice-turn');
  const outline = icon.querySelector('.alice-static');
  const options = { delay: timing.startDelay, duration: timing.turn, iterations: 1 };
  const showTurn = turn.animate([{ opacity: 1 }, { opacity: 1 }], options);
  const hideOutline = outline.animate([{ opacity: 0 }, { opacity: 0 }], options);
  const frames = turn.animate([
    { backgroundPositionX: '0px' },
    { backgroundPositionX: `${-sprite.frameSize * sprite.steps}px` },
  ], { ...options, easing: `steps(${sprite.steps}, end)` });

  const startTime = document.timeline.currentTime;
  for (const animation of [showTurn, hideOutline, frames]) animation.startTime = startTime;
  return frames.finished;
}

function makeLogoStrokeSampler(contour) {
  const length = contour.getTotalLength();
  const transform = contour.transform.baseVal.getItem(0).matrix;
  const boundary = fraction => {
    const clockwise = 1 - fraction;
    return contour.getPointAtLength((clockwise - Math.floor(clockwise)) * length);
  };

  return fraction => {
    const point = boundary(fraction);
    const before = boundary(fraction - 0.002);
    const after = boundary(fraction + 0.002);
    const dx = after.x - before.x;
    const dy = after.y - before.y;
    // Sample the middle of the original 1.7 px inner stroke.
    const inset = 0.85 / Math.hypot(dx, dy);
    return [point.x + transform.e - dy * inset, point.y + transform.f + dx * inset];
  };
}

function interpolatePath(samples, progress) {
  const points = samples.map(({ from, to }) => from.map((value, axis) =>
    mix(value, to[axis], progress).toFixed(3)).join(' '));
  return `M${points.join('L')}`;
}

function makeLetterMorph(icon, sampleLogoStroke) {
  const lettering = icon.querySelector('.alice-lettering');
  const strokes = [...lettering.querySelectorAll('path')].map(path => {
    const [start, end] = path.dataset.contour.split(' ').map(Number);
    const [x1, y1, x2, y2] = path.dataset.letter.split(' ').map(Number);
    const samples = Array.from({ length: 25 }, (_, index) => {
      const progress = index / 24;
      return {
        from: sampleLogoStroke(mix(start, end, progress)),
        to: [mix(x1, x2, progress), mix(y1, y2, progress)],
      };
    });
    return { path, samples };
  });

  return (progress, tilt) => {
    for (const { path, samples } of strokes) {
      path.setAttribute('d', interpolatePath(samples, progress));
    }
    styleMorph(lettering, progress, tilt);
  };
}

function makeBubbleMorph(icon, sampleLogoStroke) {
  const bubble = icon.querySelector('.alice-bubble');
  const target = bubble.querySelector('#alice-message-outline');
  const stroke = bubble.querySelector('.alice-bubble-stroke');
  const finalShape = target.getAttribute('d');
  const length = target.getTotalLength();
  const sampleCount = 128;
  const samples = Array.from({ length: sampleCount }, (_, index) => {
    const fraction = index / sampleCount;
    const point = target.getPointAtLength(length * (1 - fraction));
    return { from: sampleLogoStroke(fraction), to: [point.x, point.y] };
  });

  return (progress, tilt, accentProgress) => {
    const shape = progress === 1 ? finalShape : `${interpolatePath(samples, progress)}Z`;
    stroke.setAttribute('d', shape);
    styleMorph(bubble, accentProgress, tilt);
  };
}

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
  const sampleLogoStroke = makeLogoStrokeSampler(icon.querySelector('#alice-outline'));
  const drawLetters = makeLetterMorph(icon, sampleLogoStroke);
  const drawBubble = makeBubbleMorph(icon, sampleLogoStroke);

  await playTurn(icon);
  await wait(timing.pause);
  const toAI = animateFrames(timing.morph, progress => drawLetters(ease(progress), letterTilt(progress)));
  icon.classList.add('shows-lettering');
  await toAI;
  icon.setAttribute('aria-label', 'Алиса, AI');

  await wait(timing.hold);
  await animateFrames(timing.morph, progress => drawLetters(1 - ease(progress), -letterTilt(progress)));
  icon.classList.remove('shows-lettering');
  icon.setAttribute('aria-label', 'Алиса');
  await wait(timing.pause);
  const toBubble = playBubbleMorph(drawBubble, 0, 1);
  icon.classList.add('shows-bubble');
  await toBubble;
  icon.setAttribute('aria-label', 'Алиса, сообщение');

  await wait(timing.hold);
  await playBubbleMorph(drawBubble, 1, 0);
  icon.classList.remove('shows-bubble');
  icon.setAttribute('aria-label', 'Алиса');
}

void playAlice();
