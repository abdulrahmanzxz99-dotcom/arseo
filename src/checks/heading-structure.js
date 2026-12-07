import { result } from './result.js';

export default {
  id: 'heading-structure',
  weight: 6,
  run({ headingLevels }) {
    const skips = [];
    let previous = 0;
    for (const level of headingLevels) {
      if (level > previous + 1) skips.push({ from: previous, to: level });
      previous = level;
    }
    if (skips.length) return result('fail', 'رتّب العناوين دون تخطّي أي مستوى.', 'Use headings without skipping levels.', { skips });
    return result('pass', 'تتدرّج مستويات العناوين دون تخطٍّ.', 'The heading sequence has no skipped levels.', { skips });
  }
};
