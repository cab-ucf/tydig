// Specific Aims, the Research Strategy, the Long-term Goals and References in
// one document, so @citations resolve; `make` cuts it into four PDFs. Paste
// the prose of each into its portal field, or upload the PDF where asked.
// Reviewers score innovation, 12-month feasibility, starting on day one,
// follow-on funding and impact in Florida (FOA 12): say each plainly.
#import "/lib/fdh.typ": *
#show: fdh

#section("aims", "Specific Aims")[
  #lorem(60) @siegel2026

  *Hypothesis.* #lorem(20)

  #for (i, a) in G.aims.enumerate() [
    *Aim #(i + 1). #a.title.* #a.summary \
  ]

  *Expected outcomes in 12 months.* #lorem(30)
]

#section("strategy", "Research Strategy")[
  = Significance
  #lorem(80)

  = Innovation
  #todo[the breakthrough, not the increment] #lorem(50)

  = Approach
  #lorem(100)

  = Feasibility in 12 months
  #todo[approvals in hand, partners committed, the team's record: ready on
  day one of the contract] #lorem(40)

  = Impact on cancer care in Florida
  #todo[who benefits, statewide, and how soon; rural or underserved reach]
  #lorem(40)
]

#section("goals", "Long-term Goals and Return on Investment")[
  = Future direction
  #lorem(60)

  = Follow-on applications
  #table(columns: (1fr, 1fr, auto), inset: 5pt, stroke: 0.4pt,
    table.header([*Funder*], [*Mechanism*], [*Submitted by*]),
    ..G.at("followon", default: ()).map(f => (f.funder, f.mechanism, f.date)).flatten())

  = Return on Florida's investment
  #todo[publications, follow-on dollars, patients reached, savings, licenses]
  #lorem(40)
]

#section("references", "References Cited")[
  #bibliography("/refs.bib", title: none, style: "american-medical-association")
]
