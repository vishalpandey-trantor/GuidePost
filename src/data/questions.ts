export interface Question {
  id: string;
  key: string;
  kind: 'mcq' | 'scenario' | 'written';
  prompt: string;
  options?: string[];
  correctIndex?: number;
  rubric?: { label: string; pattern: string }[];
}

export const QUESTIONS: Question[] = [
  {
    id: 'q-routing',
    key: 'routing',
    kind: 'mcq',
    prompt: 'A customer wants a branch subnet to reach applications hosted in their own data center. Which connection type is the best fit for the branch itself?',
    options: [
      'A remote network for the branch, plus a service connection onward to the data center',
      'A service connection at every branch, and no remote network',
      'Only a client VPN on the branch firewall, with no cloud onboarding',
      'A public website certificate on the branch router',
    ],
    correctIndex: 0,
  },
  {
    id: 'q-arch',
    key: 'architecture',
    kind: 'mcq',
    prompt: 'Which statement best describes the sample Prisma Access architecture used in this pilot?',
    options: [
      'Users and sites connect through the service, and policy is enforced before traffic continues to applications',
      'Each branch must host the full control plane',
      'The service replaces every local switch and wireless access point',
      'Traffic never returns to the customer’s own applications',
    ],
    correctIndex: 0,
  },
  {
    id: 'q-policy',
    key: 'policy',
    kind: 'scenario',
    prompt: 'A customer asks you to “allow all applications for now and tighten policy later”. What is the better response?',
    options: [
      'Start from the applications they actually need, write an explicit allow, and agree how the rule will be tested',
      'Accept the any-any rule so onboarding is not delayed',
      'Refuse to discuss policy until a separate project starts',
      'Turn logging off so early mistakes are not visible',
    ],
    correctIndex: 0,
  },
  {
    id: 'q-traffic',
    key: 'traffic',
    kind: 'scenario',
    prompt: 'Users at a branch can bring the tunnel up, but a data-center application still fails. What should you trace first?',
    options: [
      'The forward path and the return path, then the security policy that applies to that flow',
      'Only the laptop operating system version',
      'The office badge-access system',
      'Whether the customer’s logo is on the slide',
    ],
    correctIndex: 0,
  },
  {
    id: 'q-trouble',
    key: 'troubleshooting',
    kind: 'scenario',
    prompt: 'A tunnel shows up, but one application times out. Which isolation step is the most useful?',
    options: [
      'Separate tunnel health, routing, security policy and the application itself, and test one change at a time',
      'Rebuild the entire branch configuration immediately',
      'Ask the customer to replace all endpoints',
      'Mark the activity complete because the tunnel is green',
    ],
    correctIndex: 0,
  },
  {
    id: 'q-config',
    key: 'configuration',
    kind: 'mcq',
    prompt: 'Before a sample cut-over, which checklist item is essential?',
    options: [
      'Confirm the intended routes, the policy to be tested, and how success will be validated',
      'Skip validation if the diagram looks tidy',
      'Change production and the lab at the same time with no record',
      'Disable logs so the change window stays quiet',
    ],
    correctIndex: 0,
  },
  {
    id: 'q-explain',
    key: 'explanation',
    kind: 'written',
    prompt: 'In a short paragraph, explain to a non-specialist customer how a branch reaches a private application, and how you would confirm it works. This is a sample exercise, not a script for a live customer.',
    rubric: [
      { label: 'the branch or remote network', pattern: 'branch|remote network|site' },
      { label: 'the service or a service connection toward the application', pattern: 'prisma|service connection|data cent|application' },
      { label: 'security policy or inspection', pattern: 'policy|security|inspect' },
      { label: 'a validation step', pattern: 'test|validate|confirm|log|pilot' },
    ],
  },
  {
    id: 'q-engage',
    key: 'engagement',
    kind: 'mcq',
    prompt: 'Sample process question: what belongs in the kickoff of a services engagement?',
    options: [
      'Outcomes, owners, the access you need, and the first milestone',
      'A promise that every technical gap is already closed',
      'The customer’s production passwords in the chat channel',
      'A decision that the buddy is no longer required',
    ],
    correctIndex: 0,
  },
  {
    id: 'q-docs',
    key: 'documentation',
    kind: 'scenario',
    prompt: 'Sample: a delivery note is most useful when it does which of the following?',
    options: [
      'Records what was decided, what was tested, and what is still open',
      'Repeats the slide title with no evidence',
      'Includes credentials so the next person can log in faster',
      'States that training completion equals sign-off',
    ],
    correctIndex: 0,
  },
  {
    id: 'q-time',
    key: 'time',
    kind: 'mcq',
    prompt: 'Sample tools question: how should time be recorded?',
    options: [
      'Against the agreed billable or non-billable category for the work actually done',
      'All as billable, because onboarding feels like customer work',
      'At the end of the month from memory',
      'Only when a manager asks',
    ],
    correctIndex: 0,
  },
];

export function scoreAnswer(question: Question, response: { choice?: number; text?: string }) {
  if (question.kind === 'written') {
    const text = (response.text || '').trim();
    const groups = question.rubric || [];
    if (text.length < 20) {
      return { score: 20, feedback: 'The answer is too short to show the idea. A useful explanation names the path and how you would test it.' };
    }
    const hits = groups.filter((group) => new RegExp(group.pattern, 'i').test(text));
    const missed = groups.filter((group) => !hits.includes(group));
    const score = groups.length ? Math.round((hits.length / groups.length) * 100) : 0;
    const feedback = missed.length
      ? `Covered ${hits.length} of ${groups.length}. Still missing: ${missed.map((group) => group.label).join(', ')}.`
      : 'The written answer covered the expected ideas.';
    return { score, feedback };
  }
  const correct = response.choice === question.correctIndex;
  const answer = question.options?.[question.correctIndex ?? 0] ?? '';
  return {
    score: correct ? 100 : 25,
    feedback: correct ? 'Correct.' : `A stronger answer is: ${answer}`,
  };
}
