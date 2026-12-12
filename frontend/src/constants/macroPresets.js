// Macro Weight Presets for Requisitions & Candidate Scoring
// Aligned with docs/designs.md and docs/DesignDecisions.md (DD03 Macro Weight Sliders)

export const MACRO_PRESETS = {
  balanced: {
    key: 'balanced',
    name: 'Balanced (Standard)',
    description: 'Standard engineering role weights',
    weights: { skills: 35, experience: 30, projects: 20, proof_of_work: 15 },
  },
  early_career_hacker: {
    key: 'early_career_hacker',
    name: 'Early Career Builders',
    description: 'High-output early-career candidates with less tenure but strong projects',
    weights: { skills: 25, experience: 5, projects: 35, proof_of_work: 35 },
  },
  enterprise_staff: {
    key: 'enterprise_staff',
    name: 'Enterprise / Closed-Source',
    description: 'Senior/Staff/Principal engineers from closed-source teams with strict NDAs',
    weights: { skills: 30, experience: 45, projects: 20, proof_of_work: 5 },
  },
  open_source_specialist: {
    key: 'open_source_specialist',
    name: 'Open Source Specialist',
    description: 'DevRel, OSS maintainers, and engineers with public open-source contributions',
    weights: { skills: 25, experience: 15, projects: 25, proof_of_work: 35 },
  },
  deep_tech_r_and_d: {
    key: 'deep_tech_r_and_d',
    name: 'AI & Systems Engineering',
    description: 'Applied AI, ML systems, and R&D engineers with high project complexity',
    weights: { skills: 40, experience: 15, projects: 35, proof_of_work: 10 },
  },
  custom: {
    key: 'custom',
    name: 'Custom Weights',
    description: 'Custom weights set for this role',
    weights: { skills: 35, experience: 30, projects: 20, proof_of_work: 15 },
  },
}
