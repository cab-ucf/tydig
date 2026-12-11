// One biographical sketch per investigator, from grant.yaml. FBCF weights
// New Investigator status (first three years of a tenure-track or equivalent
// independent appointment): say so in the first line where it applies.
#import "/lib/fbcf.typ": *
#show: fbcf
#for p in G.investigators [
  #section("biosketch-" + lower(p.name.split(" ").last()), none)[
    #align(center, text(12pt, weight: "bold", name(p)))
    #align(center, [#p.title, #G.institution.name])
    #if p.at("new-investigator", default: false) [
      #align(center, text(style: "italic")[New Investigator])
    ]
    #v(0.5em)
    #eval(p.at("bio", default: "#todo[bio sketch]"), mode: "markup",
      scope: (todo: todo, G: G))
  ]
]
