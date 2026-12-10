// A Typst plugin: each sheet of an .xlsx as rows from A1, its values as the
// program that last saved it computed them (Excel, LibreOffice, tydig's IronCalc).
use calamine::{Data, Reader, Xlsx};
use serde_json::{json, Map, Value};
use std::io::Cursor;
use wasm_minimal_protocol::*;

initiate_protocol!();

fn value(d: &Data) -> Value {
    match d {
        Data::Int(i) => json!(i),
        Data::Float(f) => json!(f),
        Data::String(s) if s.is_empty() => Value::Null,
        Data::String(s) | Data::DateTimeIso(s) | Data::DurationIso(s) => json!(s),
        Data::Bool(b) => json!(b),
        Data::DateTime(t) => json!(t.as_f64()),
        Data::Error(_) | Data::Empty => Value::Null,
    }
}

#[wasm_func]
pub fn sheets(bytes: &[u8]) -> Result<Vec<u8>, String> {
    let mut wb = Xlsx::new(Cursor::new(bytes)).map_err(|e| e.to_string())?;
    let mut out = Map::new();
    for (name, range) in wb.worksheets() {
        let (h, w) = range.end().map_or((0, 0), |(r, c)| (r + 1, c + 1));
        let at = |r, c| range.get_value((r, c)).map_or(Value::Null, value);
        let rows = (0..h).map(|r| (0..w).map(|c| at(r, c)).collect()).collect();
        out.insert(name, Value::Array(rows));
    }
    serde_json::to_vec(&out).map_err(|e| e.to_string())
}
