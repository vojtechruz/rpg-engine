import type { Skill, SkillGroup, Universe } from '@rpg-engine/content-schema';

export interface SkillGroupView {
  group: SkillGroup;
  skills: Skill[];
}

/** The universe's skills by group, in group order; a skill whose group has no entry gets a plain one at the end. */
export function skillGroups(u: Universe | undefined): SkillGroupView[] {
  if (!u) return [];
  const groups: SkillGroup[] = [...u.skillGroups].sort((a, b) => a.order - b.order);
  const known = new Set(groups.map((g) => g.id));
  for (const s of u.skills) {
    if (!known.has(s.group)) {
      known.add(s.group);
      groups.push({ id: s.group, name: s.group, order: 99 });
    }
  }
  return groups.map((group) => ({ group, skills: u.skills.filter((s) => s.group === group.id) })).filter((g) => g.skills.length > 0);
}
