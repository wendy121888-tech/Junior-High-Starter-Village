// Executable projection of the public educational-theories.json catalog.
// The contract test checks the exact rule IDs, theory IDs, owners and source schema version.
export const transitionRuleset = {
  version: '2b.2',
  knowledgeSchemaVersion: '3.0.0',
  knowledgeSha256: 'd447ad07a9e30069e36016c34e162716feb329260cdfaed67c0ad4c82df9ddb4',
  theories: [
    'school_transition_stage_env_fit',
    'growth_mindset',
    'self_efficacy',
    'self_regulated_learning',
    'scaffolding',
    'social_emotional_learning',
  ],
  ruleOwners: {
    'rule-safety-crisis-override': null,
    'rule-transition-academic-load': 'school_transition_stage_env_fit',
    'rule-transition-family-expectation': 'school_transition_stage_env_fit',
    'rule-mindset-fixed-attribution': 'growth_mindset',
    'rule-efficacy-mastery-evidence': 'self_efficacy',
    'rule-efficacy-cold-start': 'self_efficacy',
    'rule-srl-time-sleep-balance': 'self_regulated_learning',
    'rule-scaffolding-decompose': 'scaffolding',
    'rule-sel-empathy-first': 'social_emotional_learning',
    'rule-sel-peer-teacher-help': 'social_emotional_learning',
  },
} as const;

Object.freeze(transitionRuleset.theories);
Object.freeze(transitionRuleset.ruleOwners);
Object.freeze(transitionRuleset);
