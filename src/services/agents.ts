import { SCENARIOS } from '../data/content';
import type { AgentContext, AgentType } from '../models/types';

export interface VoiceLine {
  label: string;
  text: string;
  quality: 'strong' | 'partial' | 'weak';
}

export interface VoicePrompt {
  id: string;
  spoken: string;
  suggestions: VoiceLine[];
  groups: { label: string; pattern: string }[];
}

export interface VoiceScript {
  agent: AgentType;
  name: string;
  role: string;
  when: string;
  sample: string;
  objective: string;
  prompts: VoicePrompt[];
}

const ROUTING_GROUPS = [
  { label: 'the branch connection', pattern: 'remote network|branch|site' },
  { label: 'the path to the private application', pattern: 'service connection|data cent|application' },
  { label: 'the return path or a check', pattern: 'return|policy|log|test|validate' },
];

export function voiceScript(agent: Exclude<AgentType, 'virtual-learning-manager'>, ctx: AgentContext): VoiceScript {
  const scenario = SCENARIOS.find((item) => item.id === ctx.scenarioId) ?? SCENARIOS[0];
  const focus = ctx.focusName;
  const score = ctx.focusCurrent == null ? 'not yet assessed' : `${ctx.focusCurrent}%`;

  if (agent === 'technical-tutor') {
    return {
      agent,
      name: 'Technical Tutor',
      role: 'Explains a concept, then asks you to say it back.',
      when: 'Use this when a competency is below target and you want a guided explanation.',
      sample: `${ctx.employeeName.split(' ')[0]}, your ${focus} evidence is ${score} against ${ctx.focusTarget}%. Let’s talk that through.`,
      objective: `Clarify ${focus} without treating the conversation as a pass mark.`,
      prompts: [
        {
          id: 'tutor-1',
          spoken: `${ctx.employeeName.split(' ')[0]}, I’m your technical tutor. This is a mock voice session, so I’ll speak and you can answer out loud or by text. ${focus} is ${score}, with a target of ${ctx.focusTarget}%. In your own words, how does a branch reach a private application, and what would you check if the tunnel is up but the application still fails?`,
          suggestions: [
            {
              label: 'Strong explanation',
              quality: 'strong',
              text: 'The branch joins with a remote network. Traffic continues over a service connection to the application in the data center. If the tunnel is up but the app fails, I check the return path and the security policy log, then retest that one flow.',
            },
            {
              label: 'Partial explanation',
              quality: 'partial',
              text: 'The branch connects with a tunnel. If it is up, the application should work, so I would reconnect it.',
            },
            {
              label: 'Unclear explanation',
              quality: 'weak',
              text: 'I would tell the customer the product is cloud based and ask them to wait.',
            },
          ],
          groups: ROUTING_GROUPS,
        },
        {
          id: 'tutor-2',
          spoken: 'Good, stay with that example. Suppose the policy log shows a deny for the inventory application. What do you say and what do you change?',
          suggestions: [
            {
              label: 'Specific next step',
              quality: 'strong',
              text: 'I would tell them the tunnel is not the fault. The policy denied the inventory application. I would adjust that allow rule and validate again with the same user and the same application.',
            },
            {
              label: 'Vague next step',
              quality: 'partial',
              text: 'I would look at the configuration and try a few changes until it works.',
            },
            {
              label: 'Skips the evidence',
              quality: 'weak',
              text: 'I would rebuild the whole branch immediately.',
            },
          ],
          groups: [
            { label: 'the policy decision', pattern: 'policy|deny|allow' },
            { label: 'a single change', pattern: 'rule|adjust|change' },
            { label: 'a retest', pattern: 'test|validate|again|retest' },
          ],
        },
      ],
    };
  }

  if (agent === 'simulated-customer') {
    return {
      agent,
      name: 'Simulated Customer',
      role: 'Plays a fictional customer and reacts to what you say.',
      when: 'Use this to practise discovery before a real customer conversation.',
      sample: scenario.opening,
      objective: scenario.summary,
      prompts: [
        {
          id: 'customer-1',
          spoken: `Hi, I’m standing in for a fictional customer. Nothing here is a real account. ${scenario.opening}`,
          suggestions: [
            {
              label: 'Discovery first',
              quality: 'strong',
              text: 'Before I recommend a design I need the branch count, where the applications live, and which traffic has to work on day one. I would then pilot one site and validate that flow.',
            },
            {
              label: 'Jumps to a product pitch',
              quality: 'partial',
              text: 'You should deploy Prisma Access at every site. It will fix the connectivity.',
            },
            {
              label: 'No question',
              quality: 'weak',
              text: 'That sounds frustrating. We can send a slide later.',
            },
          ],
          groups: scenario.groups.map(({ label, pattern }) => ({ label, pattern })),
        },
        {
          id: 'customer-2',
          spoken: scenario.follow,
          suggestions: [
            {
              label: 'Names a check',
              quality: 'strong',
              text: 'I would pick the inventory application, confirm the return path and the policy, and run one validation test from a pilot branch before changing anything else.',
            },
            {
              label: 'Stays general',
              quality: 'partial',
              text: 'We should schedule a workshop and review the architecture.',
            },
            {
              label: 'Overpromises',
              quality: 'weak',
              text: 'It will all be fine after go-live. No test is needed.',
            },
          ],
          groups: [
            { label: 'a named application or flow', pattern: 'application|inventory|flow|traffic' },
            { label: 'routing or policy', pattern: 'return|policy|route' },
            { label: 'a pilot or test', pattern: 'pilot|test|validate' },
          ],
        },
      ],
    };
  }

  if (agent === 'oral-examiner') {
    return {
      agent,
      name: 'Oral Examiner',
      role: 'Asks a rubric question and scores the answer. It does not coach mid-answer.',
      when: 'Use this when you want oral evidence kept separate from course completion.',
      sample: `This is an oral check on ${focus}. I will ask two questions and then score what I heard.`,
      objective: `Collect oral evidence for ${focus}.`,
      prompts: [
        {
          id: 'oral-1',
          spoken: `This is a mock oral exam, ${ctx.employeeName.split(' ')[0]}. I will not hint. Explain how a branch reaches a private application, including the return path. Your ${focus} score is currently ${score}.`,
          suggestions: [
            {
              label: 'Complete answer',
              quality: 'strong',
              text: 'A remote network brings the branch into the service. A service connection carries traffic to the private application. The return path has to be valid, and I would confirm it with a policy log and a user test.',
            },
            {
              label: 'Half answer',
              quality: 'partial',
              text: 'The branch uses a tunnel into the cloud. Security is handled automatically.',
            },
            {
              label: 'Off target',
              quality: 'weak',
              text: 'I completed the training module, so the design is ready.',
            },
          ],
          groups: ROUTING_GROUPS,
        },
        {
          id: 'oral-2',
          spoken: 'Second question. The tunnel is up and one application times out. What do you isolate, in order?',
          suggestions: [
            {
              label: 'Ordered isolation',
              quality: 'strong',
              text: 'I separate tunnel health, routing and return path, then the security policy, then the application. I change one thing and retest.',
            },
            {
              label: 'One layer only',
              quality: 'partial',
              text: 'I would restart the tunnel and ask the user to try again.',
            },
            {
              label: 'No method',
              quality: 'weak',
              text: 'I would escalate immediately without looking at the log.',
            },
          ],
          groups: [
            { label: 'more than one layer', pattern: 'tunnel|route|policy|application' },
            { label: 'a log or observation', pattern: 'log|observe|symptom' },
            { label: 'one change at a time', pattern: 'one|retest|again|isolate' },
          ],
        },
      ],
    };
  }

  return {
    agent: 'learning-mentor',
    name: 'Learning Mentor',
    role: 'Helps you choose the next piece of work. A mentor conversation does not raise a technical score.',
    when: 'Use this when you feel stuck or want help sequencing the week.',
    sample: `You’re on day ${ctx.day} of ${ctx.duration}. The next useful step is ${ctx.nextTitle ?? 'your next assigned activity'}.`,
    objective: 'Choose a next step and keep the buddy in the plan.',
    prompts: [
      {
        id: 'mentor-1',
        spoken: `${ctx.employeeName.split(' ')[0]}, it’s day ${ctx.day} of ${ctx.duration}. ${focus} is the widest gap I can see. What feels hardest, and what would you like to tackle next?`,
        suggestions: [
          {
            label: 'Names the gap and a step',
            quality: 'strong',
            text: 'Routing still feels shaky. I want to do the tutor session and then the lab, and I’ll ask my buddy if I am still stuck after that.',
          },
          {
            label: 'Names a feeling only',
            quality: 'partial',
            text: 'I am tired and not sure where to start.',
          },
          {
            label: 'Avoids the plan',
            quality: 'weak',
            text: 'I would rather skip the technical work and wait for the final review.',
          },
        ],
        groups: [
          { label: 'the difficult topic', pattern: 'routing|gap|hard|trouble|policy|architect' },
          { label: 'a next activity', pattern: 'tutor|lab|next|session|practice' },
          { label: 'a person to ask', pattern: 'buddy|manager|ask' },
        ],
      },
      {
        id: 'mentor-2',
        spoken: `Your plan currently points at “${ctx.nextTitle ?? 'the next activity'}”. What evidence would tell you that gap has actually moved?`,
        suggestions: [
          {
            label: 'Evidence, not attendance',
            quality: 'strong',
            text: 'I would treat it as moved only after a lab or oral check, not just because I opened the module. My buddy can sit in on the check.',
          },
          {
            label: 'Completion only',
            quality: 'partial',
            text: 'If I finish the videos this week I should be ready.',
          },
          {
            label: 'No evidence',
            quality: 'weak',
            text: 'I will just feel more confident.',
          },
        ],
        groups: [
          { label: 'a practical or oral check', pattern: 'lab|oral|check|test' },
          { label: 'not attendance alone', pattern: 'not just|opened|module|video' },
          { label: 'the buddy or manager', pattern: 'buddy|manager' },
        ],
      },
    ],
  };
}

export function scoreUtterance(text: string, groups: { label: string; pattern: string }[]) {
  const hits = groups.filter((group) => new RegExp(group.pattern, 'i').test(text));
  const missed = groups.filter((group) => !hits.includes(group));
  const score = groups.length ? Math.round((hits.length / groups.length) * 100) : 0;
  return { score, hits, missed };
}

export function spokenFeedback(agent: VoiceScript['agent'], score: number, missed: { label: string }[], finalTurn: boolean) {
  const gap = missed[0]?.label;
  if (agent === 'learning-mentor') {
    if (score >= 70) return finalTurn ? 'That is a sound plan. I am not changing a technical score from this chat. End the session and the note will be on your record.' : 'That gives us something to aim at. One more question.';
    return finalTurn ? 'Let’s keep the next step small, and involve your buddy. This conversation is encouragement, not a competency mark.' : 'Tell me the next action, not only how it feels.';
  }
  if (agent === 'oral-examiner') {
    if (score >= 70) return finalTurn ? 'That answer meets the rubric. I will record it as oral evidence, not as a completed course.' : 'Noted. Second question.';
    return finalTurn ? `The rubric still needs ${gap ?? 'a clearer explanation'}. I will record the oral result as it stands.` : `I did not hear ${gap ?? 'enough of the rubric'}. Continue with the next question.`;
  }
  if (agent === 'simulated-customer') {
    if (score >= 70) return finalTurn ? 'That I can repeat to my team. Thank you. The score will reflect discovery and the check you offered.' : 'All right. Stay specific on the next point.';
    return finalTurn ? `I’m still missing ${gap ?? 'a concrete next step'}. I’ll mark this as a practice conversation, not a pass.` : `Can you be more specific about ${gap ?? 'what you need from me'}?`;
  }
  if (score >= 70) return finalTurn ? 'That’s a clear explanation. I’ll add a small amount of knowledge evidence. It does not, by itself, clear the target.' : 'Yes. Build on that for the next question.';
  return finalTurn ? `Let’s leave the score where the rubric landed. Revisit ${gap ?? 'the missing idea'} in the module, then try the lab.` : `Add ${gap ?? 'the missing idea'}, then we’ll try one application of it.`;
}

export const AGENT_ORDER: Exclude<AgentType, 'virtual-learning-manager'>[] = [
  'technical-tutor',
  'simulated-customer',
  'oral-examiner',
  'learning-mentor',
];

export function assistantReply(ctx: AgentContext, text: string) {
  const q = text.toLowerCase();
  const focus = ctx.focusCurrent == null
    ? `${ctx.focusName} has no assessed score yet.`
    : `${ctx.focusName} is ${ctx.focusCurrent}% against a target of ${ctx.focusTarget}%.`;
  let reply: string;
  if (/voice|speak|tutor|microphone|mic\b/.test(q)) {
    reply = `Start a mock voice session with the technical tutor. I can speak through this browser, and you can answer on the microphone or by typing. ${focus}`;
  } else if (/next|what should|recommend/.test(q)) {
    reply = `The next useful step is “${ctx.nextTitle ?? 'the baseline assessment'}”. ${ctx.nextReason ?? ''} ${focus}`;
  } else if (/ready|readiness|approve/.test(q)) {
    reply = `The current recommendation is ${ctx.readinessLabel}. ${ctx.readinessReasons[0] ?? ''} Only your manager can record the final decision.`;
  } else if (/routing|tunnel|return path|branch/.test(q)) {
    reply = 'A branch usually joins through a remote network. A private application still needs a path onward, and the reply has to come back. If the tunnel is up and the application fails, check the return path and the policy log before changing anything else.';
  } else if (/buddy|support|stuck|help/.test(q)) {
    reply = `Your buddy is ${ctx.buddyName}, and your manager is ${ctx.managerName}. I can log a support request. I don’t replace either of them. ${focus}`;
  } else {
    reply = `I’m the Virtual Learning Manager in this prototype. Responses are chosen from the learner record, not from a live model. ${focus} Next on the plan: “${ctx.nextTitle ?? 'finish the baseline'}”.`;
  }
  return { reply, requestSupport: /request support|ask my buddy|need (a )?buddy|log a support/.test(q) };
}
