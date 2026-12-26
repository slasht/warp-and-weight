import { session, json, hevy, pageParam } from '../_lib.js';
export async function onRequestGet({ request, env }) {
  const s = await session(request, env);
  if (!s) return json({ error: 'signed_out' }, 401);
  const page = pageParam(request.url);
  if (!page) return json({ error: 'bad_page' }, 400);
  const { data, error } = await hevy(s.t, `/v1/exercise_templates?page=${page}&pageSize=100`);
  if (error) return error;
  return json({
    page: data.page, page_count: data.page_count,
    exercise_templates: (data.exercise_templates || []).map((t) => ({ id: t.id, type: t.type, primary_muscle_group: t.primary_muscle_group })),
  });
}
