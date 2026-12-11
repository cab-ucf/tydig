// Narrative, specific aims and references in one source so @citations
// resolve across them; `make` cuts each section() into its own PDF.
// The RFP gives the narrative seven pages and recommends: Research
// Questions / Hypothesis / Aims (1), Background (1-2), Innovation (1),
// Approach (3). Those are the headings below.
#import "/lib/fbcf.typ": *
#show: fbcf

#section("narrative", none)[
  = Research questions, hypothesis and specific aims

  The question, the hypothesis it tests, and the aims that address it.
  Every design choice carries its reason inline: not "we will use X" but
  "X, because Y would otherwise Z."

  = Background

  The scientific premise, with preliminary data cited where it exists.
  Grade the mechanism privately and name the weak link; do not print the
  grading. A reviewer who sees "Solid." stops reading.

  = Innovation

  What the status quo is, by citation, and how this differs from it.
  Narrow the novelty claim until it survives: bolus administration may be
  published while a programmed-release formulation is not. Check patent
  claim language, not titles.

  = Approach

  Experimental design in enough detail to show feasibility, the statistical
  plan with power analysis, the limitations and what is done about them, the
  plan for biospecimens / animals / data, and a timeline that includes
  IACUC or IRB approval.

  = Novelty, and what we do not claim

  An explicit non-claim paragraph stops the reviewer inventing a weaker
  version of the argument on your behalf. Do the arithmetic on every
  mechanistic claim before a reviewer does.

  #criterion("Impact")[What FBCF scores first: how this would be
  transformative, not merely useful.]

  #criterion("Research question")[Why the area is underexplored and of
  critical significance.]

  #criterion("New investigator and team")[First three years of a
  tenure-track appointment, and expertise from at least two disciplines.]
]

#section("aims", "Specific Aims")[
  One page. The aims from grant.yaml, each with its rationale and the
  decision it produces.
]

#section("strategy", "Research Strategy")[
  Where a funder wants the strategy as its own attachment.
]

#section("references", "References")[
  #bibliography("refs.bib", title: none, style: "nature")
]
