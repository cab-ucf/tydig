// Lay abstract: FBCF's audience includes advocates and donors, so this is
// read by a literate non-specialist. No jargon that is not unpacked.
#import "/lib/fbcf.typ": *
#show: fbcf
#section("summary", "Lay Abstract")[
  #grid(columns: (auto, 1fr), row-gutter: 4pt, column-gutter: 8pt,
    [*Title:*], G.title,
    [*Principal Investigator:*], name(pi),
    [*Organization:*], G.institution.name,
    [*Cancer:*], G.cancer,
    [*Keywords:*], G.keywords.join(", "))
  #v(0.6em)

  What the problem is, what is already known, what this project will try,
  and what would change if it works. Maximum 2,000 characters with spaces
  in the full application.
]
