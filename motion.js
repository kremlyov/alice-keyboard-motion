const timing = Object.freeze({ startDelay: 2000, turn: 2000, pause: 3000, morph: 1800 });
const sprite = { path: 'assets/alice-turn.svg', frameSize: 40, steps: 60 };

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

function morphToAI(icon) {
  const contour = icon.querySelector('#alice-outline');
  const length = contour.getTotalLength();
  const transform = contour.transform.baseVal.getItem(0).matrix;
  const mix = (start, end, progress) => start + (end - start) * progress;
  const boundary = fraction => {
    const clockwise = 1 - fraction;
    return contour.getPointAtLength((clockwise - Math.floor(clockwise)) * length);
  };

  function centerOfStroke(fraction) {
    const point = boundary(fraction);
    const before = boundary(fraction - 0.002);
    const after = boundary(fraction + 0.002);
    const dx = after.x - before.x;
    const dy = after.y - before.y;
    // Sample the middle of the original 1.7 px inner stroke.
    const inset = 0.85 / Math.hypot(dx, dy);
    return [point.x + transform.e - dy * inset, point.y + transform.f + dx * inset];
  }

  const strokes = [...icon.querySelectorAll('.alice-lettering path')].map(path => {
    const [start, end] = path.dataset.contour.split(' ').map(Number);
    const [x1, y1, x2, y2] = path.dataset.letter.split(' ').map(Number);
    const samples = Array.from({ length: 25 }, (_, index) => {
      const progress = index / 24;
      return {
        from: centerOfStroke(mix(start, end, progress)),
        to: [mix(x1, x2, progress), mix(y1, y2, progress)],
      };
    });
    return { path, samples };
  });

  function paint(progress) {
    for (const { path, samples } of strokes) {
      const points = samples.map(({ from, to }) => from.map((value, axis) =>
        mix(value, to[axis], progress).toFixed(3)).join(' '));
      path.setAttribute('d', `M${points.join('L')}`);
    }
  }

  paint(0);
  icon.classList.add('shows-lettering');
  const start = document.timeline.currentTime;

  return new Promise(resolve => {
    function frame(time) {
      const progress = Math.min(1, Math.max(0, (time - start) / timing.morph));
      paint(progress * progress * (3 - 2 * progress));
      if (progress < 1) {
        requestAnimationFrame(frame);
      } else {
        icon.setAttribute('aria-label', 'Алиса, AI');
        resolve();
      }
    }
    requestAnimationFrame(frame);
  });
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
  await playTurn(icon);
  await new Promise(resolve => setTimeout(resolve, timing.pause));
  await morphToAI(icon);
}

void playAlice();
