// Project Summary: one page, in three parts NSF names (PAPPG II.D.2.b); the
// Overview ends in at most five keywords (NSF 27-504; keywords: in
// grant.yaml). It goes into Research.gov's three boxes.
#import "/lib/nsf.typ": *
#show: nsf
#let k = G.at("keywords", default: ())

#section("summary", "Project Summary", limit: 1)[
  == Overview
  #todo[The materials, the property sought, and how theory, computation, experiment and data
  find them faster, in plain terms.]
  This project pursues #G.aims.len() aims:
  #G.aims.enumerate().map(((i, a)) => [(#(i + 1)) #lower(a.title.first())#a.title.slice(a.title.first().len())]).join("; ", last: "; and ").

  #if k.len() < 1 or k.len() > 5 { box(fill: red, inset: 2pt, text(white)[keywords: 1 to 5, not #k.len()]) }
  Keywords: #k.join("; ")

  == Intellectual Merit
  #todo[The design rule or understanding gained, and why it matters to materials science.]

  == Broader Impacts
  #todo[The benefit to society, the people trained across the loop, and the data left open.]
]
