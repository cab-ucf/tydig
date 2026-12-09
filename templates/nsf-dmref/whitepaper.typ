// The white paper for the institution's limited-submission competition:
// NSF 27-504 lets an organization lead at most five DMREF proposals, so it
// chooses them first, by an earlier deadline (internal: in grant.yaml).
// Sent there, not to NSF; check the call for its own format and length.
#import "/lib/nsf.typ": *
#show: nsf
#set text(10pt)

#section("whitepaper", "White paper", limit: 1)[
  #align(center)[
    #text(12pt, weight: "bold", G.title) \
    PI: #name(pi). Co-PIs: #G.investigators.slice(1).map(name).join(", "). #G.institution.name \
    #text(9pt)[For the #G.nofo internal competition, via #G.internal.portal, due #G.internal.deadline]
  ]

  *Vision.* #todo[The materials and property no equilibrium route reaches, and why it matters.]

  *Approach.* #for (i, a) in G.aims.enumerate() [(#(i + 1)) #a.summary ]
  #todo[The design rule sought, and how it will be tested.]

  *The loop and its team.* #G.investigators.map(p => [*#p.name.split(" ").last()*: #p.at("does", default: todo[role])]).join("; ").
  #todo[How each result changes what is made, measured or computed next.]

  *DMREF fit.* #todo[How it serves each of the three objectives, and why this team could win.]

  *Broader impacts.* #todo[Training, broadening participation, open data and software.]
]
