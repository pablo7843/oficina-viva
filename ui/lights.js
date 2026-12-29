// El semáforo: qué dicen las pruebas automáticas de GitHub (Actions) de cada rama.
const GOOD = ['success', 'skipped', 'neutral'];
/** De la respuesta de GitHub (lo más nuevo primero) a `{ rama: 'pass' | 'fail' | 'wait' }`, mirando solo su último commit. */
export function lights(text) {
  const seen = {};
  for (const run of JSON.parse(text).workflow_runs ?? []) {
    if (!run.head_branch || run.head_repository?.full_name !== run.repository?.full_name) continue; // la rama de una copia ajena puede llamarse igual
    const b = Object.hasOwn(seen, run.head_branch) ? seen[run.head_branch] : (seen[run.head_branch] = { sha: run.head_sha, flows: new Map() });
    if (run.head_sha === b.sha && !b.flows.has(run.workflow_id)) b.flows.set(run.workflow_id, run.status !== 'completed' ? 'wait' : GOOD.includes(run.conclusion) ? 'pass' : 'fail');
  }
  return Object.fromEntries(Object.entries(seen).map(([name, { flows }]) => { const all = [...flows.values()]; return [name, all.includes('fail') ? 'fail' : all.includes('wait') ? 'wait' : 'pass']; }));
}
