import { session, json, hevy, pageParam } from '../_lib.js';
// Passes on only what the rug needs. Notes, photos and descriptions never leave this function.
export async function onRequestGet({ request, env }) {
  const s = await session(request, env);
  if (!s) return json({ error: 'signed_out' }, 401);
  const page = pageParam(request.url);
  if (!page) return json({ error: 'bad_page' }, 400);
  const { data, error } = await hevy(s.t, `/v1/workouts?page=${page}&pageSize=10`);
  if (error) return error;
  return json({
    page: data.page, page_count: data.page_count,
    workouts: (data.workouts || []).map((w) => ({
      id: w.id, title: w.title, start_time: w.start_time, end_time: w.end_time,
      exercises: (w.exercises || []).map((e) => ({
        title: e.title, exercise_template_id: e.exercise_template_id,
        sets: (e.sets || []).map((x) => ({ type: x.type, weight_kg: x.weight_kg, reps: x.reps })),
      })),
    })),
  });
}
