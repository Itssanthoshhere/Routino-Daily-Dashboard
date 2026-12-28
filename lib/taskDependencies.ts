import type { Task } from "@/types/dashboard";
export function dependencyOverview(tasks: Task[]) {
  const map = new Map(tasks.map((task) => [task.id, task]));
  const cycle = (start: string) => {
    const path = new Set<string>(),
      done = new Set<string>(),
      stack: { id: string; exit: boolean }[] = [{ id: start, exit: false }];
    while (stack.length) {
      const node = stack.pop()!;
      if (node.exit) {
        path.delete(node.id);
        done.add(node.id);
        continue;
      }
      if (path.has(node.id)) return true;
      if (done.has(node.id)) continue;
      path.add(node.id);
      stack.push({ id: node.id, exit: true });
      for (const id of map.get(node.id)?.dependsOn || []) {
        const target = map.get(id);
        if (!target || !target.checked || target.skipped) stack.push({ id, exit: false });
      }
    }
    return false;
  };
  return tasks
    .filter((t) => !t.checked && !t.skipped)
    .map((task) => ({
      task,
      blockers: Array.from(new Set(task.dependsOn || []))
        .map((id) => ({ id, task: map.get(id) }))
        .filter((b) => !b.task || !b.task.checked || b.task.skipped),
      cycle: cycle(task.id),
    }))
    .filter((row) => row.blockers.length > 0);
}
