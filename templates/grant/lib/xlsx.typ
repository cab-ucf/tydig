// A workbook's values, as Excel (or tydig) last saved them: a formula a
// program wrote and nothing computed is none. Built from xlsx/ (Rust).
//   #let wb = xlsx(read("docs/budget-filled.xlsx", encoding: none))
//   #cell(wb, "'PI 1 Name'!E62")  or  wb.at("PI 1 Name").at(61).at(4)
#let p = plugin("xlsx.wasm")
#let xlsx(bytes) = json(p.sheets(bytes))
#let cell(wb, ref) = {
  let (s, c, r) = ref.match(regex("^'?(.+?)'?!\$?([A-Z]+)\$?(\d+)$")).captures
  let col = c.clusters().fold(0, (n, x) => n * 26 + x.to-unicode() - 64)
  wb.at(s).at(int(r) - 1, default: ()).at(col - 1, default: none)
}
