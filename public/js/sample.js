// A made-up lifter. Same shape as the Hevy API, so the rug code cannot tell the difference. Always labelled as a sample.
import { monday, addDays } from './weave.js';
const T = {
  squat: ['Squat (Barbell)', 'quadriceps', 90], rdl: ['Romanian Deadlift (Barbell)', 'hamstrings', 80], press: ['Leg Press (Machine)', 'quadriceps', 150], calf: ['Seated Calf Raise', 'calves', 45],
  bench: ['Bench Press (Barbell)', 'chest', 70], incline: ['Incline Bench Press (Dumbbell)', 'chest', 24], fly: ['Cable Fly Crossovers', 'chest', 15],
  row: ['Bent Over Row (Barbell)', 'upper_back', 60], pull: ['Lat Pulldown (Cable)', 'lats', 55], dead: ['Deadlift (Barbell)', 'lower_back', 110],
  ohp: ['Overhead Press (Barbell)', 'shoulders', 42], lat: ['Lateral Raise (Dumbbell)', 'shoulders', 9],
  curl: ['Bicep Curl (Dumbbell)', 'biceps', 14], tri: ['Triceps Pushdown', 'triceps', 25], plank: ['Hanging Leg Raise', 'abdominals', 0], crunch: ['Cable Crunch', 'abdominals', 35],
};
export const sampleTemplates = Object.fromEntries(Object.entries(T).map(([k, v]) => [k, { muscle: v[1], type: v[2] ? 'weight_reps' : 'reps_only' }]));
export function sampleWorkouts(today = new Date()) {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const first = addDays(monday(today), -52 * 7), out = [];
  const days = {
    push: ['Push', [['bench', 4], ['incline', 3], ['ohp', 3], ['lat', 3], ['tri', 3]]],
    pull: ['Pull', [['dead', 3], ['row', 4], ['pull', 4], ['curl', 3], ['plank', 2]]],
    legs: ['Legs', [['squat', 5], ['rdl', 3], ['press', 3], ['calf', 4], ['crunch', 3]]],
    upper: ['Upper', [['bench', 3], ['row', 3], ['lat', 4], ['fly', 3], ['curl', 3], ['tri', 3]]],
  };
  for (let w = 0; w < 53; w++) {
    let plan = [['push', 0], ['pull', 2], ['legs', 4]];
    if (w > 10) plan.push(['upper', 5]);
    if (w >= 17 && w <= 22) plan = plan.filter((p) => p[0] !== 'legs');       // a sore knee
    if (w === 30 || w === 31) plan = [];                                       // a holiday
    if (w === 32) plan = [['upper', 2]];
    if (w % 8 === 7) plan = plan.slice(0, 2);                                  // an easy week
    if (w > 38) plan.push(['pull', 6]);                                        // back became a priority
    for (const [kind, day] of plan) {
      if (rnd() < 0.09) continue;
      const at = addDays(first, w * 7 + day); at.setHours(18, Math.floor(rnd() * 50));
      if (at > today) continue;
      const [title, list] = days[kind];
      out.push({
        id: `s${w}${kind}${day}`, title, start_time: at.toISOString(), end_time: new Date(+at + (52 + rnd() * 25) * 6e4).toISOString(),
        exercises: list.map(([id, n]) => {
          const base = T[id][2] * (1 + 0.0042 * w - (w > 31 ? 0.05 : 0)), kg = base ? Math.round((base * (0.97 + rnd() * 0.05)) / 2.5) * 2.5 : null;
          const sets = Array.from({ length: n }, () => ({ type: 'normal', weight_kg: kg, reps: 6 + Math.floor(rnd() * 4) }));
          if (n >= 4) sets.unshift({ type: 'warmup', weight_kg: kg / 2, reps: 10 });
          return { title: T[id][0], exercise_template_id: id, sets };
        }),
      });
    }
  }
  return out;
}
