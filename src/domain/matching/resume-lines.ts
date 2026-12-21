import type { ParsedResume } from '../resume/resume';

/** Where a line of the resume came from, so the highlighted resume can show its section. */
export type ResumeSection =
  'basics' | 'work' | 'education' | 'skills' | 'languages' | 'projects' | 'certificates' | 'other';

export interface ResumeLine {
  readonly section: ResumeSection;
  readonly text: string;
}

/**
 * The parsed resume as plain lines, in reading order. This is what the job's terms are looked
 * for in, and what the highlighter paints, so a match always points at text the user can see.
 * Text the parser could not place (`unclassified`) is included: a skill there still counts.
 */
export function resumeToLines({ resume, unclassified }: ParsedResume): ResumeLine[] {
  const lines: ResumeLine[] = [];
  const push = (section: ResumeSection, ...parts: (string | undefined)[]) => {
    const text = parts.filter(Boolean).join(' · ');
    if (text) lines.push({ section, text });
  };

  const { basics } = resume;
  push('basics', basics.name);
  push('basics', basics.label);
  for (const paragraph of basics.summary?.split('\n') ?? []) push('basics', paragraph);

  for (const job of resume.work) {
    push('work', job.position, job.name);
    for (const paragraph of job.summary?.split('\n') ?? []) push('work', paragraph);
    for (const highlight of job.highlights) push('work', highlight);
  }
  for (const course of resume.education) {
    push('education', course.studyType, course.area, course.institution);
    for (const detail of course.courses ?? []) push('education', detail);
  }
  for (const skill of resume.skills) {
    push('skills', [skill.name, skill.keywords.join(', ')].filter(Boolean).join(': '));
  }
  for (const language of resume.languages) push('languages', language.language, language.fluency);
  for (const project of resume.projects) {
    push('projects', project.name);
    push('projects', project.description);
    for (const highlight of project.highlights) push('projects', highlight);
  }
  for (const certificate of resume.certificates) {
    push('certificates', certificate.name, certificate.issuer);
  }
  for (const block of unclassified) {
    push('other', block.heading);
    for (const line of block.lines) push('other', line);
  }
  return lines;
}
