const E='scripts/sandbox/learning-intelligence/r681/',L='scripts/sandbox/learning-space-v2/',R=L+'replay/';
// Explicit allowlist. No live launch, paid provider, DB or reset commands.
export const suites=[
 'scripts/myway-foundation/foundation-selftest.mjs',
 'scripts/sandbox/creative-studio/selftest.mjs',
 'scripts/sandbox/creative-studio/motion-selftest.mjs',
 'scripts/sandbox/creative-studio/cinema-selftest.mjs',
 'scripts/sandbox/creative-studio/expanded-selftest.mjs',
 'scripts/sandbox/creative-studio/style-lab-selftest.mjs',
 'scripts/sandbox/creative-studio/film-agent-selftest.mjs',
 'scripts/sandbox/sphere-design/selftest.mjs',
 'scripts/sandbox/sphere-design/research-selftest.mjs',
 'scripts/sandbox/sphere-design/surface-selftest.mjs',
 'scripts/sandbox/sphere-design/surface-research-selftest.mjs',
 L+'selftest.mjs',L+'sidebar-selftest.mjs',
 ...['spatial-state','delivery-recovery','journey','clean-start','discovery-integration','discovery-journey','learner-observability','journey-history','chapter-thumbnail','artwork','artwork-continuity','artwork-lifecycle','live-artwork'].map(s=>R+s+'-selftest.mjs'),
 ...['sol-defaults','unified-creator','unified-prompt','journey-intelligence','unified-recovery','creator-inspection','clarification','grounded-discovery','discovery-executable','discovery-reliability','discovery','discovery-live','learner-memory','investigative-memory','adaptive','continuation-resume','continuity-reliability','lifecycle','open-live','narration-reliability','revision-reliability','revision-adaptive','composition','delivery','evidence-context','experience-context','exploration','interaction','recovery','rate'].map(s=>E+s+'-selftest.mjs'),
 'scripts/sandbox/learning-intelligence/s16b60-selftest.mjs',
];
export const windowsSuite=L+'server-lifecycle-selftest.mjs';
