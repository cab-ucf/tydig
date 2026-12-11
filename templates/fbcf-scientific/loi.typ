// The LOI exactly as the RFP specifies it: the two-page ProposalCentral form
// (cover fields, then the scientific abstract sheet). The RFP limits the LOI
// to names, affiliations, title, a 2,000-character scientific abstract and
// 3-5 keywords NOT found in the title -- so the narrative draft in main.typ
// is not the LOI; it is the seed of the 7-page February narrative.
#import "/lib/fbcf.typ": *
#show: fbcf

#let field(k, v) = ([*#k*], v)
#let TODO = text(fill: red)[*[confirm]*]

#let abstract = [
State the problem, the validated mechanism, and why the obvious fix has not
worked. Then the hypothesis and what the project joins together to test it.
Then why this state, with one number the group already holds.

Keep it inside the character limit the RFP states (FBCF: 2,000 with spaces);
scripts/abstract.py counts it and writes abstract.md. Do not commit to an
aim-by-aim method list here --- the LOI is non-binding and is used to pick
reviewers, so name the capabilities, not the protocol.

]

#section("loi", "Letter of Intent")[
  #align(center)[
    #text(13pt, weight: "bold")[Letter of Intent]
    #v(0.1em)
    #text(10.5pt)[Breast Cancer Research Grant Request for Funding
      #sym.dot.c #G.program]
  ]
  #v(0.4em)
  #set par(justify: false)
  #grid(columns: (10em, 1fr), row-gutter: 6pt, column-gutter: 8pt,
    ..field("Project Director:", [#name(pi), #pi.title,
      #G.institution.department]),
    ..field("Project Title:", G.title),
    ..field("Organization:", G.institution.name),
    ..field("Address:", G.institution.address),
    ..field("EIN:", TODO),
    ..field("Phone:", TODO),
    ..field("Email:", TODO),
    ..field("Co-Investigators:", G.investigators.slice(1).map(p =>
      name(p) + ", " + p.title + ", " + G.institution.department
        + " (" + p.at("discipline", default: "") + ")").join("; ")),
    ..field("Collaborators:", [TODO]),
    ..field("Priority Area(s):", enum(..G.at("priority-areas"))),
    ..field("Special Emphasis Area(s):", G.at("emphasis-areas").join("; ")),
    ..field("Multi Team:", [*Y*]),
    ..field("New Investigator:", [*Y* --- #name(pi) is in the first three
      years of a tenure-track appointment.]),
    ..field("Total Funding Requested:", [*\$99,700*] + [ (direct \$83,083;
      indirect \$16,617 at 20%)]),
    ..field("Grant Period:", [July 1, 2027 --- June 30, 2028]),
  )

  #pagebreak()

  #align(center)[#text(13pt, weight: "bold")[Scientific Abstract Sheet]]
  #v(0.4em)
  #grid(columns: (10em, 1fr), row-gutter: 6pt, column-gutter: 8pt,
    ..field("Project Director:", name(pi)),
    ..field("Project Title:", G.title),
    ..field("Organization:", G.institution.name),
    ..field("Target Population Served:", [Who the work serves, framed by
      the tangible factor the project can act on rather than by
      demographic proxy for it.]),
  )
  #v(0.6em)
  #set par(justify: true)
  #abstract
  #v(0.6em)
  #set par(justify: false)
  *Keywords:* #G.keywords.join(", ")
]
