//! Sentinel Subject v2 JSON Lines server for Rust libraries (portability kit v1), with a
//! whatsapp-rust `wacore-binary` binding for `wa.node.encode@1` / `wa.node.decode@1`.
//! Observation-only: expected values and assertion code never reach this process.
//! Build identity comes from SENTINEL_LIBRARY_COMMIT and SENTINEL_ADAPTER_SHA256 at compile time.
use base64::{Engine as _, engine::general_purpose::STANDARD};
use serde_json::{Map, Number, Value as Json, json};
use sha2::{Digest, Sha256};
use std::collections::HashSet;
use std::io::{BufRead, Write};

const LIBRARY_COMMIT: &str = env!("SENTINEL_LIBRARY_COMMIT");
const ADAPTER_SHA256: &str = env!("SENTINEL_ADAPTER_SHA256");

/// Portable values with tagged forms kept distinct from plain JSON.
#[derive(Debug, Clone)]
enum Value {
    Null,
    Bool(bool),
    Str(String),
    Num(f64),
    Array(Vec<Value>),
    Object(Vec<(String, Value)>),
    Bytes(Vec<u8>),
    I64(i64),
    U64(u64),
    F64(&'static str),
    Absent,
}

enum Outcome {
    Value(Json),
    Rejected(String, String),
    Unavailable(&'static str),
    Fault(String),
}

fn frame(msg: &str) -> String {
    msg.to_string()
}

fn number(n: &Number) -> Result<f64, String> {
    let text = n.to_string();
    let f: f64 = text.parse().map_err(|_| frame("nonfinite number"))?;
    if !f.is_finite() {
        return Err(frame("nonfinite number"));
    }
    if f == 0.0 && f.is_sign_negative() {
        return Err(frame("negative zero requires a float64 tag"));
    }
    if f.fract() == 0.0 && f.abs() > 9007199254740991.0 {
        return Err(frame("unsafe integer requires a tag"));
    }
    Ok(f)
}

fn canonical_decimal(s: &str) -> bool {
    s.len() <= 21
        && (s == "0"
            || {
                let digits = s.strip_prefix('-').unwrap_or(s);
                !digits.is_empty()
                    && !digits.starts_with('0')
                    && digits.bytes().all(|b| b.is_ascii_digit())
            })
}

fn portable(v: &Json, depth: usize, nodes: &mut usize) -> Result<Value, String> {
    *nodes += 1;
    if *nodes > 20000 || depth > 32 {
        return Err(frame("portable value budget exceeded"));
    }
    Ok(match v {
        Json::Null => Value::Null,
        Json::Bool(b) => Value::Bool(*b),
        Json::String(s) => Value::Str(s.clone()),
        Json::Number(n) => Value::Num(number(n)?),
        Json::Array(items) => Value::Array(
            items.iter().map(|i| portable(i, depth + 1, nodes)).collect::<Result<_, _>>()?,
        ),
        Json::Object(map) => {
            let mut out = Vec::with_capacity(map.len());
            for (k, item) in map {
                out.push((k.clone(), portable(item, depth + 1, nodes)?));
            }
            let Some(tag) = map.get("$type") else { return Ok(Value::Object(out)) };
            let keys: Vec<&str> = map.keys().map(|k| k.as_str()).collect();
            match tag.as_str() {
                Some("bytes") => {
                    let b64 = map.get("base64").and_then(|b| b.as_str());
                    let (Some(b64), true) = (b64, keys.len() == 2) else {
                        return Err(frame("invalid bytes"));
                    };
                    let data = STANDARD.decode(b64).map_err(|_| frame("noncanonical base64"))?;
                    if b64.len() > 100000 || STANDARD.encode(&data) != b64 {
                        return Err(frame("noncanonical base64"));
                    }
                    Value::Bytes(data)
                }
                Some(kind @ ("int64" | "uint64")) => {
                    let d = map.get("decimal").and_then(|d| d.as_str()).unwrap_or("");
                    if keys.len() != 2 || !canonical_decimal(d) {
                        return Err(frame("canonical decimal required"));
                    }
                    if kind == "int64" {
                        Value::I64(d.parse().map_err(|_| frame("int64 range"))?)
                    } else {
                        Value::U64(d.parse().map_err(|_| frame("uint64 range"))?)
                    }
                }
                Some("float64") => match map.get("value").and_then(|d| d.as_str()) {
                    Some("nan") if keys.len() == 2 => Value::F64("nan"),
                    Some("infinity") if keys.len() == 2 => Value::F64("infinity"),
                    Some("-infinity") if keys.len() == 2 => Value::F64("-infinity"),
                    Some("-0") if keys.len() == 2 => Value::F64("-0"),
                    _ => return Err(frame("invalid float64")),
                },
                Some("absent") if keys.len() == 1 => Value::Absent,
                _ => return Err(frame("unknown portable type")),
            }
        }
    })
}

fn bytes(b: &[u8]) -> Json {
    json!({"$type": "bytes", "base64": STANDARD.encode(b)})
}
fn uint64(u: u64) -> Json {
    json!({"$type": "uint64", "decimal": u.to_string()})
}

/// portability.value-shape@1 from native Rust values.
fn shape(v: &Value) -> Json {
    match v {
        Value::Null => json!({"kind": "null"}),
        Value::Bool(b) => json!({"kind": "boolean", "value": b}),
        Value::Str(s) => json!({"kind": "string", "utf8": bytes(s.as_bytes()), "scalars": s.chars().count()}),
        Value::Num(f) => json!({"kind": "number", "bits": uint64(f.to_bits())}),
        Value::Array(items) => json!({"kind": "array", "items": items.iter().map(shape).collect::<Vec<_>>()}),
        Value::Object(entries) => {
            let mut sorted: Vec<&(String, Value)> = entries.iter().collect();
            sorted.sort_by(|a, b| a.0.as_bytes().cmp(b.0.as_bytes()));
            let rows: Vec<Json> = sorted
                .iter()
                .map(|(k, v)| json!({"key": bytes(k.as_bytes()), "value": shape(v)}))
                .collect();
            json!({"kind": "object", "entries": rows})
        }
        Value::Bytes(b) => json!({"kind": "bytes", "length": b.len(), "sha256": bytes(&Sha256::digest(b))}),
        Value::I64(i) => json!({"kind": "int64", "bigEndian": bytes(&i.to_be_bytes())}),
        Value::U64(u) => json!({"kind": "uint64", "bigEndian": bytes(&u.to_be_bytes())}),
        Value::F64("nan") => json!({"kind": "float64", "class": "nan"}),
        Value::F64(name) => {
            let f = match *name {
                "infinity" => f64::INFINITY,
                "-infinity" => f64::NEG_INFINITY,
                _ => -0.0_f64,
            };
            json!({"kind": "float64", "class": name, "bits": uint64(f.to_bits())})
        }
        Value::Absent => json!({"kind": "absent"}),
    }
}

fn field<'a>(v: &'a Value, key: &str) -> Result<&'a Value, String> {
    match v {
        Value::Object(entries) => entries
            .iter()
            .find(|(k, _)| k == key)
            .map(|(_, v)| v)
            .ok_or_else(|| frame(&format!("missing {key}"))),
        _ => Err(frame(&format!("expected object for {key}"))),
    }
}

fn node_encode(input: &Value) -> Outcome {
    use wacore_binary::{Attrs, Node, NodeContent};
    let parsed = (|| -> Result<Node, Result<&'static str, String>> {
        let node = field(input, "node").map_err(Err)?;
        let Value::Str(tag) = field(node, "tag").map_err(Err)? else { return Err(Err(frame("tag"))) };
        let Value::Array(pairs) = field(node, "attrs").map_err(Err)? else { return Err(Err(frame("attrs"))) };
        if pairs.len() > 1 {
            return Err(Ok("node-attribute-count-domain"));
        }
        let mut attrs = Attrs::new();
        for pair in pairs {
            let Value::Array(kv) = pair else { return Err(Err(frame("pair"))) };
            let (Some(Value::Str(k)), Some(Value::Str(v)), 2) = (kv.first(), kv.get(1), kv.len()) else {
                return Err(Err(frame("pair")));
            };
            attrs.insert(k.clone(), v.as_str());
        }
        let content = match field(node, "content").map_err(Err)? {
            Value::Null => None,
            Value::Bytes(b) => Some(NodeContent::Bytes(b.clone())),
            _ => return Err(Ok("node-content-domain")),
        };
        Ok(Node::new(tag.clone(), attrs, content))
    })();
    match parsed {
        Err(Ok(reason)) => Outcome::Unavailable(reason),
        Err(Err(fault)) => Outcome::Fault(fault),
        Ok(node) => match wacore_binary::marshal(&node) {
            Ok(data) => Outcome::Value(bytes(&data)),
            Err(e) => Outcome::Rejected("whatsapp-rust-native-rejected".into(), e.to_string()),
        },
    }
}

fn node_decode(input: &Value) -> Outcome {
    use wacore_binary::{NodeContentRef, ValueRef};
    let Ok(Value::Bytes(data)) = field(input, "bytes") else { return Outcome::Fault(frame("bytes")) };
    let unpacked = match wacore_binary::util::unpack(data) {
        Ok(u) => u,
        Err(e) => return Outcome::Rejected("whatsapp-rust-native-rejected".into(), e.to_string()),
    };
    let node = match wacore_binary::marshal::unmarshal_ref(&unpacked) {
        Ok(n) => n,
        Err(e) => return Outcome::Rejected("whatsapp-rust-native-rejected".into(), e.to_string()),
    };
    let mut attrs = Vec::new();
    for (k, v) in node.attrs.iter() {
        match v {
            ValueRef::String(s) => attrs.push(json!([k.to_string(), s.to_string()])),
            ValueRef::Jid(_) => return Outcome::Unavailable("node-output-attribute-type-domain"),
        }
    }
    if attrs.len() > 1 {
        return Outcome::Unavailable("node-output-attribute-count-domain");
    }
    let content = match &node.content {
        None => Json::Null,
        Some(NodeContentRef::Bytes(b)) => bytes(b),
        Some(_) => return Outcome::Unavailable("node-output-content-domain"),
    };
    Outcome::Value(json!({"tag": node.tag.to_string(), "attrs": attrs, "content": content}))
}

fn dispatch(op: &str, input: &Value) -> Option<Outcome> {
    Some(match op {
        "portability.value-shape@1" => match field(input, "values") {
            Ok(Value::Array(values)) => Outcome::Value(json!({"shapes": values.iter().map(shape).collect::<Vec<_>>()})),
            _ => Outcome::Fault(frame("values array required")),
        },
        "portability.provenance@1" => Outcome::Value(json!({
            "library": {"id": "whatsapp-rust", "repository": "https://github.com/oxidezap/whatsapp-rust", "commit": LIBRARY_COMMIT},
            "adapter": {"language": "rust", "sourceSha256": ADAPTER_SHA256},
            "runtime": {"name": "rust", "version": option_env!("SENTINEL_RUSTC_VERSION").unwrap_or("unrecorded"), "os": std::env::consts::OS, "arch": std::env::consts::ARCH},
            "dependencies": [{"name": "wacore-binary", "version": "0.7.0", "checksum": {"$type": "absent"}}],
        })),
        "wa.node.encode@1" => node_encode(input),
        "wa.node.decode@1" => node_decode(input),
        _ => return None,
    })
}
const OPERATIONS: [&str; 4] = ["portability.provenance@1", "portability.value-shape@1", "wa.node.decode@1", "wa.node.encode@1"];

struct Server {
    seen: HashSet<String>,
    session: Option<String>,
    calls: u32,
    closed: bool,
}

fn exact(map: &Map<String, Json>, keys: &[&str]) -> bool {
    map.len() == keys.len() && keys.iter().all(|k| map.contains_key(*k))
}
fn err(id: &str, code: i64, message: &str, data: Option<Json>) -> Json {
    let mut e = json!({"code": code, "message": message});
    if let Some(d) = data {
        e["data"] = d;
    }
    json!({"jsonrpc": "2.0", "id": id, "error": e})
}

impl Server {
    fn handle(&mut self, line: &str) -> Json {
        let Ok(Json::Object(frame_map)) = serde_json::from_str::<Json>(line) else {
            return err("invalid", -32602, "malformed JSON", None);
        };
        let id = frame_map.get("id").and_then(|v| v.as_str()).unwrap_or("invalid").to_string();
        let bad = |m: &str| err(&id, -32602, m, None);
        if !exact(&frame_map, &["jsonrpc", "id", "method", "params"])
            || frame_map["jsonrpc"] != "2.0"
            || id.is_empty()
            || id.len() > 100
            || !frame_map["id"].is_string()
            || self.seen.contains(&id)
            || self.seen.len() >= 512
        {
            return bad("Invalid or reused request identity");
        }
        self.seen.insert(id.clone());
        if self.closed {
            return bad("Connection closed");
        }
        let (Some(method), Some(Json::Object(p))) = (frame_map["method"].as_str(), frame_map.get("params")) else {
            return bad("Unknown or missing protocol fields");
        };
        let session_ok = |p: &Map<String, Json>, s: &Option<String>| {
            s.as_deref().is_some() && p.get("session").and_then(|v| v.as_str()) == s.as_deref()
        };
        let result = match method {
            "subject.describe" if exact(p, &[]) => {
                let mut h = Sha256::new();
                h.update(format!("{ADAPTER_SHA256}\n{LIBRARY_COMMIT}\n{}", OPERATIONS.join(",")));
                json!({"protocol": "sentinel-subject-v2", "target": {
                    "id": "whatsapp-rust", "kind": "library",
                    "pin": format!("whatsapp-rust@{LIBRARY_COMMIT}+portability-rust1"),
                    "bindingSha256": format!("{:x}", h.finalize()),
                    "operations": OPERATIONS,
                    "limitations": ["process-model:process-per-session", "wa.node.*: zero or one string attribute and null/byte content."],
                }})
            }
            "subject.open" if exact(p, &["profile"]) && p["profile"] == "offline-stateless@1" && self.session.is_none() => {
                let s = format!("{:x}", Sha256::digest(format!("{id}{:?}", std::time::SystemTime::now())));
                self.session = Some(s.clone());
                json!({"session": s, "profile": "offline-stateless@1"})
            }
            "subject.invoke" if exact(p, &["session", "operation", "input", "timeoutMs"]) => {
                let timeout = p["timeoutMs"].as_number().and_then(|n| number(n).ok());
                if !session_ok(p, &self.session)
                    || self.calls >= 64
                    || !matches!(timeout, Some(t) if t.fract() == 0.0 && (1.0..=45000.0).contains(&t))
                {
                    return bad("Session, concurrency or invocation budget invalid");
                }
                let op = p["operation"].as_str().unwrap_or("");
                if !OPERATIONS.contains(&op) {
                    return err(&id, -32004, "Binding unavailable", Some(json!({"status": "binding-unavailable"})));
                }
                let mut nodes = 0;
                let input = match portable(&p["input"], 0, &mut nodes) {
                    Ok(v) => v,
                    Err(m) => return bad(&m),
                };
                self.calls += 1;
                let evidence = json!({"expectedValuesReceived": false, "libraryCommit": LIBRARY_COMMIT, "implementation": "native-wacore-binary-exports", "processModel": "process-per-session"});
                match std::panic::catch_unwind(|| dispatch(op, &input)) {
                    Ok(Some(Outcome::Value(v))) => json!({"value": v, "evidence": evidence}),
                    Ok(Some(Outcome::Rejected(code, message))) => json!({"error": {"code": code, "message": message}, "evidence": evidence}),
                    Ok(Some(Outcome::Unavailable(reason))) => {
                        return err(&id, -32004, &format!("Binding unavailable: {reason}"), Some(json!({"status": "binding-unavailable", "reason": reason})));
                    }
                    Ok(Some(Outcome::Fault(m))) => return bad(&m),
                    Ok(None) => unreachable!(),
                    Err(_) => {
                        self.closed = true;
                        return bad("native panic");
                    }
                }
            }
            "subject.observe" if exact(p, &["session", "after"]) && session_ok(p, &self.session)
                && p["after"].as_number().and_then(|n| number(n).ok()) == Some(0.0) => {
                json!({"events": [], "next": 0, "scope": "offline-stateless-no-events"})
            }
            "subject.close" if exact(p, &["session"]) && session_ok(p, &self.session) => {
                self.session = None;
                self.closed = true;
                json!({"closed": true, "scope": "adapter-session-only"})
            }
            "subject.describe" | "subject.open" | "subject.invoke" | "subject.observe" | "subject.close" => {
                return bad("Unknown or missing protocol fields");
            }
            _ => return err(&id, -32601, "Unknown Subject method", None),
        };
        json!({"jsonrpc": "2.0", "id": id, "result": result})
    }
}

fn main() {
    let mut server = Server { seen: HashSet::new(), session: None, calls: 0, closed: false };
    let stdin = std::io::stdin();
    let mut out = std::io::stdout().lock();
    for line in stdin.lock().lines() {
        let Ok(line) = line else { std::process::exit(2) };
        if line.len() > 256000 {
            std::process::exit(2);
        }
        let response = server.handle(&line);
        let text = response.to_string();
        if text.len() > 512000 {
            std::process::exit(2);
        }
        let _ = writeln!(out, "{text}");
        let _ = out.flush();
        if server.closed && server.session.is_none() && response.get("result").map(|r| r["closed"] == true) == Some(true) {
            return;
        }
    }
}
