const timing = Object.freeze({ startDelay: 2000, turn: 2000, pause: 3000, morph: 900, holdAI: 2000, counterTurn: 1600 });
const sprite = { path: 'assets/alice-turn.svg', frameSize: 40, steps: 60 };
const mix = (start, end, progress) => start + (end - start) * progress;
const ease = progress => progress * progress * (3 - 2 * progress);
const wait = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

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

function makeLetterMorph(icon, contour) {
  const length = contour.getTotalLength();
  const transform = contour.transform.baseVal.getItem(0).matrix;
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

  return progress => {
    for (const { path, samples } of strokes) {
      const points = samples.map(({ from, to }) => from.map((value, axis) =>
        mix(value, to[axis], progress).toFixed(3)).join(' '));
      path.setAttribute('d', `M${points.join('L')}`);
    }
  };
}

function makeCounterTurn(icon, contour) {
  const tau = 2 * Math.PI;
  const center = 20;
  const resolution = 120;
  const length = contour.getTotalLength();
  const transform = contour.transform.baseVal.getItem(0).matrix;
  const wrap = angle => (angle + tau) % tau;
  const samples = Array.from({ length: resolution }, (_, index) => {
    const point = contour.getPointAtLength(length * index / resolution);
    const x = point.x + transform.e - center;
    const y = point.y + transform.f - center;
    return { angle: wrap(Math.atan2(y, x)), radius: Math.hypot(x, y) };
  }).sort((a, b) => a.angle - b.angle);

  // Extend the radial profile across the angular seam before resampling it.
  const first = samples[0];
  const last = samples.at(-1);
  samples.unshift({ angle: last.angle - tau, radius: last.radius });
  samples.push({ angle: first.angle + tau, radius: first.radius });
  let next = 1;
  const angles = Array.from({ length: resolution }, (_, index) => tau * index / resolution);
  const radii = angles.map(angle => {
    while (samples[next].angle < angle) next++;
    const a = samples[next - 1];
    const b = samples[next];
    return mix(a.radius, b.radius, (angle - a.angle) / (b.angle - a.angle));
  });

  function radiusAt(angle) {
    const position = wrap(angle) * resolution / tau;
    const sample = Math.floor(position);
    const index = sample % resolution;
    return mix(radii[index], radii[(index + 1) % resolution], position - sample);
  }

  const band = icon.querySelector('.alice-band');
  const core = icon.querySelector('.alice-core');
  const pointAt = (radius, angle) => `${(center + radius * Math.cos(angle)).toFixed(2)} ${(center + radius * Math.sin(angle)).toFixed(2)}`;

  return progress => {
    const rotation = tau * ease(progress);
    const strength = ease(Math.min(1, progress / 0.18, (1 - progress) / 0.18));
    const innerPoints = [];
    const outerPoints = [];
    for (const angle of angles) {
      const inner = radiusAt(angle + rotation) - mix(1.7, 1.3, strength);
      const base = radiusAt(angle - rotation) + 0.45 * strength;
      const clearance = inner + 0.85;

      // Round the places where the inner triangle pushes past the rotating outline.
      const softness = 1.35;
      const join = Math.max(0, softness - Math.abs(base - clearance));
      const outer = Math.max(base, clearance) + strength * join * join / (4 * softness);
      innerPoints.push(pointAt(inner, angle));
      outerPoints.push(pointAt(outer, angle));
    }
    const innerPath = `M${innerPoints.join('L')}Z`;
    band.setAttribute('d', `M${outerPoints.join('L')}Z${innerPath}`);
    core.setAttribute('d', innerPath);
    core.setAttribute('opacity', strength.toFixed(3));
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
  const contour = icon.querySelector('#alice-outline');
  const drawLetters = makeLetterMorph(icon, contour);
  const drawCounterTurn = makeCounterTurn(icon, contour);

  await playTurn(icon);
  await wait(timing.pause);
  const toAI = animateFrames(timing.morph, progress => drawLetters(ease(progress)));
  icon.classList.add('shows-lettering');
  await toAI;
  icon.setAttribute('aria-label', 'Алиса, AI');

  await wait(timing.holdAI);
  await animateFrames(timing.morph, progress => drawLetters(1 - ease(progress)));
  icon.setAttribute('aria-label', 'Алиса');
  const counterTurn = animateFrames(timing.counterTurn, drawCounterTurn);
  icon.classList.replace('shows-lettering', 'shows-counterturn');
  await counterTurn;
  icon.classList.remove('shows-counterturn');
}

void playAlice();
