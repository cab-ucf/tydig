// General Audience Abstract: the project, the applicant organization and the
// Corresponding PI, for a literate lay reader.
#import "/lib/fdh.typ": *
#show: fdh
#section("summary", "General Audience Abstract")[
  #grid(columns: (auto, 1fr), row-gutter: 4pt, column-gutter: 8pt,
    [*Title:*], G.title,
    [*Principal Investigator:*], name(pi),
    [*Organization:*], G.institution.name,
    [*Eligibility:*], G.institution.eligibility,
    [*Grant category:*], G.category,
    [*Research priority:*], G.priority,
    [*Cancer:*], G.cancer,
    [*Keywords:*], G.keywords.join(", "))
  #v(0.6em)
  #lorem(140)
]
