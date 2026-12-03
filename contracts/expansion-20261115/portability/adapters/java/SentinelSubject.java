// Sentinel Subject v2 JSON Lines server for JVM libraries (portability kit v1), JDK 21, no deps.
// Run: java -Dsentinel.library=<id> -Dsentinel.commit=<40-hex> -Dsentinel.adapterSha256=<64-hex>
//      SentinelSubject.java
// It binds portability.value-shape@1 and portability.provenance@1. A library binding (for
// example Cobalt) registers more handlers in BINDINGS; expected values never reach this process.
import java.io.*;
import java.math.BigInteger;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
import java.util.function.Function;

public final class SentinelSubject {
  sealed interface V permits VNull, VBool, VStr, VNum, VArr, VObj, VBytes, VI64, VU64, VF64, VAbsent {}
  record VNull() implements V {}
  record VBool(boolean b) implements V {}
  record VStr(String s) implements V {}
  record VNum(double d) implements V {}
  record VArr(List<V> items) implements V {}
  record VObj(LinkedHashMap<String, V> fields) implements V {}
  record VBytes(byte[] data) implements V {}
  record VI64(long value) implements V {}
  /** Unsigned 64-bit value held in a long; render with Long.toUnsignedString. */
  record VU64(long bits) implements V {}
  record VF64(String name) implements V {}
  record VAbsent() implements V {}

  static final class Fault extends Exception { Fault(String m) { super(m); } }
  static final class Unavailable extends Exception {
    final String reason;
    Unavailable(String reason) { super("Binding unavailable: " + reason); this.reason = reason; }
  }
  /** An observed native rejection from the library. */
  static final class Rejected extends Exception {
    final String code;
    Rejected(String code, String message) { super(message); this.code = code; }
  }
  interface Handler { Object apply(V input) throws Exception; }
  static final Map<String, Handler> BINDINGS = new TreeMap<>();

  // ---- Minimal JSON reader keeping number text, key order and duplicate detection ----
  static final class Reader {
    final String s; int i = 0, nodes = 0;
    Reader(String s) { this.s = s; }
    Object read(int depth) throws Fault {
      if (++nodes > 40000 || depth > 40) throw new Fault("frame budget exceeded");
      ws();
      if (i >= s.length()) throw new Fault("malformed JSON");
      char c = s.charAt(i);
      if (c == '{') {
        i++; LinkedHashMap<String, Object> m = new LinkedHashMap<>(); ws();
        if (peek('}')) { i++; return m; }
        while (true) {
          ws(); String k = string(); ws(); expect(':');
          if (m.containsKey(k)) throw new Fault("duplicate object key");
          m.put(k, read(depth + 1)); ws();
          if (peek(',')) { i++; continue; }
          expect('}'); return m;
        }
      }
      if (c == '[') {
        i++; List<Object> a = new ArrayList<>(); ws();
        if (peek(']')) { i++; return a; }
        while (true) { a.add(read(depth + 1)); ws(); if (peek(',')) { i++; continue; } expect(']'); return a; }
      }
      if (c == '"') return string();
      if (s.startsWith("true", i)) { i += 4; return Boolean.TRUE; }
      if (s.startsWith("false", i)) { i += 5; return Boolean.FALSE; }
      if (s.startsWith("null", i)) { i += 4; return JSONNull.NULL; }
      int start = i;
      while (i < s.length() && "+-0123456789.eE".indexOf(s.charAt(i)) >= 0) i++;
      if (start == i) throw new Fault("malformed JSON");
      return new NumberText(s.substring(start, i));
    }
    boolean peek(char c) { return i < s.length() && s.charAt(i) == c; }
    void expect(char c) throws Fault { if (!peek(c)) throw new Fault("malformed JSON"); i++; }
    void ws() { while (i < s.length() && " \t\r\n".indexOf(s.charAt(i)) >= 0) i++; }
    String string() throws Fault {
      expect('"'); StringBuilder b = new StringBuilder();
      while (true) {
        if (i >= s.length()) throw new Fault("malformed string");
        char c = s.charAt(i++);
        if (c == '"') return b.toString();
        if (c != '\\') { b.append(c); continue; }
        char e = s.charAt(i++);
        switch (e) {
          case '"', '\\', '/' -> b.append(e);
          case 'b' -> b.append('\b'); case 'f' -> b.append('\f');
          case 'n' -> b.append('\n'); case 'r' -> b.append('\r'); case 't' -> b.append('\t');
          case 'u' -> { b.append((char) Integer.parseInt(s.substring(i, i + 4), 16)); i += 4; }
          default -> throw new Fault("bad escape");
        }
      }
    }
  }
  enum JSONNull { NULL }
  record NumberText(String text) {}

  static double number(Object o) throws Fault {
    if (!(o instanceof NumberText n)) throw new Fault("number required");
    double d;
    try { d = Double.parseDouble(n.text()); } catch (NumberFormatException e) { throw new Fault("nonfinite number"); }
    if (Double.isInfinite(d) || Double.isNaN(d)) throw new Fault("nonfinite number");
    if (d == 0 && Double.doubleToRawLongBits(d) != 0) throw new Fault("negative zero requires a float64 tag");
    if (d == Math.rint(d) && Math.abs(d) > 9007199254740991.0) throw new Fault("unsafe integer requires a tag");
    return d;
  }
  static final java.util.regex.Pattern DECIMAL = java.util.regex.Pattern.compile("0|-?[1-9][0-9]*");

  @SuppressWarnings("unchecked")
  static V portable(Object o, int depth, int[] nodes) throws Fault {
    if (++nodes[0] > 20000 || depth > 32) throw new Fault("portable value budget exceeded");
    if (o == JSONNull.NULL) return new VNull();
    if (o instanceof Boolean b) return new VBool(b);
    if (o instanceof String s) return new VStr(s);
    if (o instanceof NumberText) return new VNum(number(o));
    if (o instanceof List<?> l) {
      List<V> out = new ArrayList<>();
      for (Object item : l) out.add(portable(item, depth + 1, nodes));
      return new VArr(out);
    }
    LinkedHashMap<String, Object> m = (LinkedHashMap<String, Object>) o;
    LinkedHashMap<String, V> out = new LinkedHashMap<>();
    for (var e : m.entrySet()) out.put(e.getKey(), portable(e.getValue(), depth + 1, nodes));
    if (!m.containsKey("$type")) return new VObj(out);
    Object tag = m.get("$type");
    String t = tag instanceof String s ? s : "";
    switch (t) {
      case "bytes" -> {
        if (m.size() != 2 || !(m.get("base64") instanceof String b) || b.length() > 100000) throw new Fault("invalid bytes");
        byte[] data;
        try { data = Base64.getDecoder().decode(b); } catch (IllegalArgumentException e) { throw new Fault("noncanonical base64"); }
        if (!Base64.getEncoder().encodeToString(data).equals(b)) throw new Fault("noncanonical base64");
        return new VBytes(data);
      }
      case "int64", "uint64" -> {
        if (m.size() != 2 || !(m.get("decimal") instanceof String d) || d.length() > 21 || !DECIMAL.matcher(d).matches())
          throw new Fault("canonical decimal required");
        BigInteger n = new BigInteger(d);
        if (t.equals("int64")) {
          if (n.bitLength() > 63) throw new Fault("int64 range");
          return new VI64(n.longValueExact());
        }
        if (n.signum() < 0 || n.bitLength() > 64) throw new Fault("uint64 range");
        return new VU64(n.longValue());
      }
      case "float64" -> {
        Object v = m.get("value");
        if (m.size() == 2 && v instanceof String s && List.of("nan", "infinity", "-infinity", "-0").contains(s)) return new VF64(s);
        throw new Fault("invalid float64");
      }
      case "absent" -> { if (m.size() == 1) return new VAbsent(); throw new Fault("invalid absent"); }
      default -> throw new Fault("unknown portable type");
    }
  }

  // ---- Output ----
  static Map<String, Object> obj(Object... kv) {
    LinkedHashMap<String, Object> m = new LinkedHashMap<>();
    for (int i = 0; i < kv.length; i += 2) m.put((String) kv[i], kv[i + 1]);
    return m;
  }
  static Object bytes(byte[] b) { return obj("$type", "bytes", "base64", Base64.getEncoder().encodeToString(b)); }
  static Object uint64(long bits) { return obj("$type", "uint64", "decimal", Long.toUnsignedString(bits)); }
  static byte[] sha256(byte[] b) throws Exception { return MessageDigest.getInstance("SHA-256").digest(b); }

  static Object shape(V v) throws Exception {
    return switch (v) {
      case VNull n -> obj("kind", "null");
      case VBool b -> obj("kind", "boolean", "value", b.b());
      case VStr s -> obj("kind", "string", "utf8", bytes(s.s().getBytes(StandardCharsets.UTF_8)), "scalars", s.s().codePointCount(0, s.s().length()));
      case VNum n -> obj("kind", "number", "bits", uint64(Double.doubleToRawLongBits(n.d())));
      case VArr a -> { List<Object> items = new ArrayList<>(); for (V i : a.items()) items.add(shape(i)); yield obj("kind", "array", "items", items); }
      case VObj o -> {
        List<String> keys = new ArrayList<>(o.fields().keySet());
        keys.sort((x, y) -> Arrays.compareUnsigned(x.getBytes(StandardCharsets.UTF_8), y.getBytes(StandardCharsets.UTF_8)));
        List<Object> entries = new ArrayList<>();
        for (String k : keys) entries.add(obj("key", bytes(k.getBytes(StandardCharsets.UTF_8)), "value", shape(o.fields().get(k))));
        yield obj("kind", "object", "entries", entries);
      }
      case VBytes b -> obj("kind", "bytes", "length", b.data().length, "sha256", bytes(sha256(b.data())));
      case VI64 i -> obj("kind", "int64", "bigEndian", bytes(ByteBuffer.allocate(8).putLong(i.value()).array()));
      case VU64 u -> obj("kind", "uint64", "bigEndian", bytes(ByteBuffer.allocate(8).putLong(u.bits()).array()));
      case VF64 f -> f.name().equals("nan") ? obj("kind", "float64", "class", "nan")
          : obj("kind", "float64", "class", f.name(), "bits", uint64(Double.doubleToRawLongBits(
              f.name().equals("infinity") ? Double.POSITIVE_INFINITY : f.name().equals("-infinity") ? Double.NEGATIVE_INFINITY : -0.0)));
      case VAbsent a -> obj("kind", "absent");
    };
  }

  static String write(Object o) {
    StringBuilder b = new StringBuilder(); write(o, b); return b.toString();
  }
  static void write(Object o, StringBuilder b) {
    if (o == null) b.append("null");
    else if (o instanceof String s) {
      b.append('"');
      for (char c : s.toCharArray()) {
        switch (c) {
          case '"' -> b.append("\\\""); case '\\' -> b.append("\\\\");
          case '\n' -> b.append("\\n"); case '\r' -> b.append("\\r"); case '\t' -> b.append("\\t");
          default -> { if (c < 0x20) b.append(String.format("\\u%04x", (int) c)); else b.append(c); }
        }
      }
      b.append('"');
    } else if (o instanceof Boolean || o instanceof Integer || o instanceof Long) b.append(o);
    else if (o instanceof Map<?, ?> m) {
      b.append('{'); boolean first = true;
      for (var e : m.entrySet()) { if (!first) b.append(','); first = false; write(e.getKey(), b); b.append(':'); write(e.getValue(), b); }
      b.append('}');
    } else if (o instanceof List<?> l) {
      b.append('['); for (int i = 0; i < l.size(); i++) { if (i > 0) b.append(','); write(l.get(i), b); } b.append(']');
    } else throw new IllegalStateException("unwritable output");
  }

  // ---- Protocol server ----
  final Set<String> seen = new HashSet<>();
  String session; int calls; boolean closed;
  final String library = System.getProperty("sentinel.library", ""), commit = System.getProperty("sentinel.commit", ""),
      adapter = System.getProperty("sentinel.adapterSha256", "");
  final Map<String, Handler> ops = new TreeMap<>();
  SentinelSubject() {
    ops.put("portability.value-shape@1", in -> {
      if (!(in instanceof VObj o) || !(o.fields().get("values") instanceof VArr a)) throw new Fault("values array required");
      List<Object> shapes = new ArrayList<>(); for (V v : a.items()) shapes.add(shape(v));
      return obj("shapes", shapes);
    });
    ops.put("portability.provenance@1", in -> obj(
        "library", obj("id", library, "repository", System.getProperty("sentinel.repository", ""), "commit", commit),
        "adapter", obj("language", "java", "sourceSha256", adapter),
        "runtime", obj("name", "java", "version", System.getProperty("java.version"), "os", System.getProperty("os.name"), "arch", System.getProperty("os.arch")),
        "dependencies", List.of()));
    ops.putAll(BINDINGS);
  }
  Map<String, Object> error(String id, int code, String message, Object data) {
    Map<String, Object> e = obj("code", code, "message", message);
    if (data != null) e.put("data", data);
    return obj("jsonrpc", "2.0", "id", id, "error", e);
  }
  static boolean exact(Map<?, ?> m, String... keys) { return m.size() == keys.length && Arrays.stream(keys).allMatch(m::containsKey); }

  @SuppressWarnings("unchecked")
  Map<String, Object> handle(String line) throws Exception {
    Object parsed;
    try { Reader r = new Reader(line); parsed = r.read(0); r.ws(); if (r.i != line.length()) throw new Fault("trailing JSON"); }
    catch (Fault | RuntimeException e) { return error("invalid", -32602, "malformed JSON", null); }
    if (!(parsed instanceof LinkedHashMap<?, ?> f)) return error("invalid", -32602, "malformed JSON", null);
    String id = f.get("id") instanceof String s && !s.isEmpty() ? s : "invalid";
    if (!exact(f, "jsonrpc", "id", "method", "params") || !"2.0".equals(f.get("jsonrpc")) || id.equals("invalid")
        || id.length() > 100 || seen.contains(id) || seen.size() >= 512)
      return error(id, -32602, "Invalid or reused request identity", null);
    seen.add(id);
    if (closed) return error(id, -32602, "Connection closed", null);
    if (!(f.get("params") instanceof LinkedHashMap<?, ?> p) || !(f.get("method") instanceof String method))
      return error(id, -32602, "Unknown or missing protocol fields", null);
    boolean sessionOk = session != null && session.equals(p.get("session"));
    Object result;
    switch (method) {
      case "subject.describe" -> {
        if (!exact(p)) return error(id, -32602, "Unknown or missing protocol fields", null);
        String binding = HexFormat.of().formatHex(sha256((adapter + "\n" + commit + "\n" + String.join(",", ops.keySet())).getBytes(StandardCharsets.UTF_8)));
        result = obj("protocol", "sentinel-subject-v2", "target", obj("id", library, "kind", "library",
            "pin", library + "@" + commit + "+portability-java1", "bindingSha256", binding,
            "operations", new ArrayList<>(ops.keySet()), "limitations", List.of("process-model:process-per-session")));
      }
      case "subject.open" -> {
        if (!exact(p, "profile") || !"offline-stateless@1".equals(p.get("profile")) || session != null)
          return error(id, -32602, "Unsupported profile or duplicate session", null);
        session = UUID.randomUUID().toString();
        result = obj("session", session, "profile", "offline-stateless@1");
      }
      case "subject.invoke" -> {
        if (!exact(p, "session", "operation", "input", "timeoutMs") || !sessionOk || calls >= 64)
          return error(id, -32602, "Session, concurrency or invocation budget invalid", null);
        double timeout;
        try { timeout = number(p.get("timeoutMs")); } catch (Fault e) { return error(id, -32602, e.getMessage(), null); }
        if (timeout != Math.rint(timeout) || timeout < 1 || timeout > 45000)
          return error(id, -32602, "Session, concurrency or invocation budget invalid", null);
        Handler h = p.get("operation") instanceof String op ? ops.get(op) : null;
        if (h == null) return error(id, -32004, "Binding unavailable", obj("status", "binding-unavailable"));
        V input;
        try { input = portable(p.get("input"), 0, new int[] {0}); } catch (Fault e) { return error(id, -32602, e.getMessage(), null); }
        calls++;
        Map<String, Object> evidence = obj("expectedValuesReceived", false, "libraryCommit", commit, "processModel", "process-per-session");
        try { result = obj("value", h.apply(input), "evidence", evidence); }
        catch (Rejected r) { result = obj("error", obj("code", r.code, "message", r.getMessage()), "evidence", evidence); }
        catch (Unavailable u) { return error(id, -32004, u.getMessage(), obj("status", "binding-unavailable", "reason", u.reason)); }
        catch (Exception | Error e) { closed = true; return error(id, -32602, "native fault: " + e.getClass().getSimpleName(), null); }
      }
      case "subject.observe" -> {
        double after;
        try { after = number(p.get("after")); } catch (Fault e) { return error(id, -32602, "Invalid observation cursor", null); }
        if (!exact(p, "session", "after") || !sessionOk || after != 0) return error(id, -32602, "Invalid observation cursor", null);
        result = obj("events", List.of(), "next", 0, "scope", "offline-stateless-no-events");
      }
      case "subject.close" -> {
        if (!exact(p, "session") || !sessionOk) return error(id, -32602, "Invalid close", null);
        session = null; closed = true;
        result = obj("closed", true, "scope", "adapter-session-only");
      }
      default -> { return error(id, -32601, "Unknown Subject method", null); }
    }
    return obj("jsonrpc", "2.0", "id", id, "result", result);
  }

  public static void main(String[] args) throws Exception {
    SentinelSubject server = new SentinelSubject();
    if (!server.commit.matches("[0-9a-f]{40}") || !server.adapter.matches("[0-9a-f]{64}") || server.library.isEmpty()) {
      System.err.println("build identity missing");
      System.exit(3);
    }
    BufferedReader in = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.UTF_8));
    PrintStream out = new PrintStream(new FileOutputStream(FileDescriptor.out), true, StandardCharsets.UTF_8);
    String line;
    while ((line = in.readLine()) != null) {
      if (line.length() > 256000) System.exit(2);
      Map<String, Object> response = server.handle(line);
      String text = write(response);
      if (text.length() > 512000) System.exit(2);
      out.println(text);
      if (server.closed && server.session == null && response.get("result") instanceof Map<?, ?> r && Boolean.TRUE.equals(r.get("closed"))) return;
    }
  }
}
