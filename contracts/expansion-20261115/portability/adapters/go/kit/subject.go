// Sentinel Subject v2 JSON Lines server for Go libraries (portability kit v1).
//
// Copy this file next to one binding file (see ../hypermeow/binding.go) in a `package main`
// directory inside the library module, then build with -ldflags
// "-X main.libraryCommit=<40-hex> -X main.adapterSourceSHA256=<64-hex>". The binding registers
// observation-only handlers; expected values and assertion code never reach this process.
package main

import (
	"bufio"
	"bytes"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math"
	"os"
	"regexp"
	"runtime"
	"runtime/debug"
	"sort"
	"strconv"
	"time"
	"unicode/utf8"
)

var libraryCommit string
var adapterSourceSHA256 string

// Kind identifies one portable value form; tagged forms stay distinct from plain JSON.
type Kind int

const (
	KNull Kind = iota
	KBool
	KString
	KNumber
	KArray
	KObject
	KBytes
	KInt64
	KUint64
	KFloat64
	KAbsent
)

type Value struct {
	Kind  Kind
	Bool  bool
	Str   string
	Num   float64
	Bytes []byte
	I64   int64
	U64   uint64
	F64   string
	Items []Value
	Keys  []string
	Field map[string]Value
}

// OpError is an observed native rejection, reported as {error:{code,message},evidence}.
type OpError struct{ Code, Message string }

// BindingUnavailable marks an explicitly unsupported input domain (-32004 with a reason).
type BindingUnavailable struct{ Reason string }

func (b BindingUnavailable) Error() string { return "Binding unavailable: " + b.Reason }

type Handler func(input Value) (any, *OpError, error)

// Filled by exactly one binding file's init().
var bindingOperations = map[string]Handler{}
var bindingIdentity = struct {
	ID, Repository string
	Limitations    []string
	Evidence       map[string]any
}{}

var operationPattern = regexp.MustCompile(`^[a-z][a-z0-9.-]+@[1-9][0-9]*$`)
var decimalPattern = regexp.MustCompile(`^(?:0|-?[1-9][0-9]*)$`)
var reasonPattern = regexp.MustCompile(`^[a-z0-9][a-z0-9.-]{0,159}$`)

type frameError struct{ msg string }

func (e frameError) Error() string { return e.msg }

// decodeFrame parses one JSON text preserving key order, number text and duplicate detection.
func decodeFrame(line []byte) (Value, error) {
	dec := json.NewDecoder(bytes.NewReader(line))
	dec.UseNumber()
	nodes := 0
	v, err := decodeAny(dec, 0, &nodes)
	if err != nil {
		return Value{}, err
	}
	if _, err := dec.Token(); err != io.EOF {
		return Value{}, frameError{"trailing JSON"}
	}
	return v, nil
}

func decodeAny(dec *json.Decoder, depth int, nodes *int) (Value, error) {
	*nodes++
	if *nodes > 40000 || depth > 40 {
		return Value{}, frameError{"frame budget exceeded"}
	}
	tok, err := dec.Token()
	if err != nil {
		return Value{}, frameError{"malformed JSON"}
	}
	switch t := tok.(type) {
	case nil:
		return Value{Kind: KNull}, nil
	case bool:
		return Value{Kind: KBool, Bool: t}, nil
	case string:
		return Value{Kind: KString, Str: t}, nil
	case json.Number:
		// Numbers are validated where they are used, so a bad input keeps its request identity.
		return Value{Kind: KNumber, Str: string(t)}, nil
	case json.Delim:
		if t == '[' {
			out := Value{Kind: KArray, Items: []Value{}}
			for dec.More() {
				item, err := decodeAny(dec, depth+1, nodes)
				if err != nil {
					return Value{}, err
				}
				out.Items = append(out.Items, item)
			}
			if _, err := dec.Token(); err != nil {
				return Value{}, frameError{"malformed array"}
			}
			return out, nil
		}
		out := Value{Kind: KObject, Keys: []string{}, Field: map[string]Value{}}
		for dec.More() {
			key, err := dec.Token()
			name, ok := key.(string)
			if err != nil || !ok {
				return Value{}, frameError{"malformed object"}
			}
			if _, dup := out.Field[name]; dup {
				return Value{}, frameError{"duplicate object key"}
			}
			item, err := decodeAny(dec, depth+1, nodes)
			if err != nil {
				return Value{}, err
			}
			out.Keys = append(out.Keys, name)
			out.Field[name] = item
		}
		if _, err := dec.Token(); err != nil {
			return Value{}, frameError{"malformed object"}
		}
		return out, nil
	}
	return Value{}, frameError{"unknown token"}
}

func exactKeys(v Value, keys ...string) bool {
	if v.Kind != KObject || len(v.Keys) != len(keys) {
		return false
	}
	for _, k := range keys {
		if _, ok := v.Field[k]; !ok {
			return false
		}
	}
	return true
}

// number applies the portable number rules: finite, safe when integral, never negative zero.
func number(v Value) (float64, error) {
	if v.Kind != KNumber {
		return 0, frameError{"number required"}
	}
	f, err := strconv.ParseFloat(v.Str, 64)
	if err != nil || math.IsInf(f, 0) || math.IsNaN(f) {
		return 0, frameError{"nonfinite number"}
	}
	if f == 0 && math.Signbit(f) {
		return 0, frameError{"negative zero requires a float64 tag"}
	}
	if f == math.Trunc(f) && math.Abs(f) > 9007199254740991 {
		return 0, frameError{"unsafe integer requires a tag"}
	}
	return f, nil
}

// portable interprets $type tags with the Subject v2 value rules and budgets.
func portable(v Value, depth int, nodes *int) (Value, error) {
	*nodes++
	if *nodes > 20000 || depth > 32 {
		return Value{}, frameError{"portable value budget exceeded"}
	}
	switch v.Kind {
	case KNumber:
		f, err := number(v)
		if err != nil {
			return Value{}, err
		}
		return Value{Kind: KNumber, Num: f}, nil
	case KArray:
		out := Value{Kind: KArray, Items: make([]Value, len(v.Items))}
		for i, item := range v.Items {
			p, err := portable(item, depth+1, nodes)
			if err != nil {
				return Value{}, err
			}
			out.Items[i] = p
		}
		return out, nil
	case KObject:
		out := Value{Kind: KObject, Keys: v.Keys, Field: map[string]Value{}}
		for _, k := range v.Keys {
			p, err := portable(v.Field[k], depth+1, nodes)
			if err != nil {
				return Value{}, err
			}
			out.Field[k] = p
		}
		tag, tagged := out.Field["$type"]
		if !tagged {
			return out, nil
		}
		if tag.Kind != KString {
			return Value{}, frameError{"invalid tag"}
		}
		switch tag.Str {
		case "bytes":
			b, ok := out.Field["base64"]
			if !exactKeys(out, "$type", "base64") || !ok || b.Kind != KString || len(b.Str) > 100000 {
				return Value{}, frameError{"invalid bytes"}
			}
			data, err := base64.StdEncoding.Strict().DecodeString(b.Str)
			if err != nil || base64.StdEncoding.EncodeToString(data) != b.Str {
				return Value{}, frameError{"noncanonical base64"}
			}
			if data == nil {
				data = []byte{}
			}
			return Value{Kind: KBytes, Bytes: data}, nil
		case "int64", "uint64":
			d, ok := out.Field["decimal"]
			if !exactKeys(out, "$type", "decimal") || !ok || d.Kind != KString || len(d.Str) > 21 ||
				!decimalPattern.MatchString(d.Str) {
				return Value{}, frameError{"canonical decimal required"}
			}
			if tag.Str == "int64" {
				n, err := strconv.ParseInt(d.Str, 10, 64)
				if err != nil {
					return Value{}, frameError{"int64 range"}
				}
				return Value{Kind: KInt64, I64: n}, nil
			}
			n, err := strconv.ParseUint(d.Str, 10, 64)
			if err != nil {
				return Value{}, frameError{"uint64 range"}
			}
			return Value{Kind: KUint64, U64: n}, nil
		case "float64":
			f, ok := out.Field["value"]
			if !exactKeys(out, "$type", "value") || !ok || f.Kind != KString {
				return Value{}, frameError{"invalid float64"}
			}
			switch f.Str {
			case "nan", "infinity", "-infinity", "-0":
				return Value{Kind: KFloat64, F64: f.Str}, nil
			}
			return Value{}, frameError{"invalid float64"}
		case "absent":
			if len(out.Keys) != 1 {
				return Value{}, frameError{"invalid absent"}
			}
			return Value{Kind: KAbsent}, nil
		}
		return Value{}, frameError{"unknown portable type"}
	}
	return v, nil
}

// Output helpers. Plain maps are fine: object key order carries no protocol meaning.
func BytesValue(b []byte) any {
	return map[string]any{"$type": "bytes", "base64": base64.StdEncoding.EncodeToString(b)}
}
func Uint64Value(u uint64) any {
	return map[string]any{"$type": "uint64", "decimal": strconv.FormatUint(u, 10)}
}
func AbsentValue() any { return map[string]any{"$type": "absent"} }

// Field reads one required field; absence is an adapter input fault, never a native result.
func Field(v Value, key string) (Value, error) {
	if v.Kind != KObject {
		return Value{}, frameError{"expected object for " + key}
	}
	f, ok := v.Field[key]
	if !ok {
		return Value{}, frameError{"missing field " + key}
	}
	return f, nil
}

// Shape implements portability.value-shape@1 from native values only.
func Shape(v Value) any {
	switch v.Kind {
	case KNull:
		return map[string]any{"kind": "null"}
	case KBool:
		return map[string]any{"kind": "boolean", "value": v.Bool}
	case KString:
		return map[string]any{
			"kind": "string", "utf8": BytesValue([]byte(v.Str)), "scalars": utf8.RuneCountInString(v.Str),
		}
	case KNumber:
		return map[string]any{"kind": "number", "bits": Uint64Value(math.Float64bits(v.Num))}
	case KArray:
		items := make([]any, len(v.Items))
		for i, item := range v.Items {
			items[i] = Shape(item)
		}
		return map[string]any{"kind": "array", "items": items}
	case KObject:
		keys := append([]string(nil), v.Keys...)
		sort.Strings(keys) // Go string order is unsigned UTF-8 byte order.
		entries := make([]any, len(keys))
		for i, k := range keys {
			entries[i] = map[string]any{"key": BytesValue([]byte(k)), "value": Shape(v.Field[k])}
		}
		return map[string]any{"kind": "object", "entries": entries}
	case KBytes:
		sum := sha256.Sum256(v.Bytes)
		return map[string]any{"kind": "bytes", "length": len(v.Bytes), "sha256": BytesValue(sum[:])}
	case KInt64, KUint64:
		buf := make([]byte, 8)
		name := "uint64"
		if v.Kind == KInt64 {
			binary.BigEndian.PutUint64(buf, uint64(v.I64))
			name = "int64"
		} else {
			binary.BigEndian.PutUint64(buf, v.U64)
		}
		return map[string]any{"kind": name, "bigEndian": BytesValue(buf)}
	case KFloat64:
		if v.F64 == "nan" {
			return map[string]any{"kind": "float64", "class": "nan"}
		}
		f := math.Copysign(0, -1)
		if v.F64 == "infinity" {
			f = math.Inf(1)
		} else if v.F64 == "-infinity" {
			f = math.Inf(-1)
		}
		return map[string]any{"kind": "float64", "class": v.F64, "bits": Uint64Value(math.Float64bits(f))}
	}
	return map[string]any{"kind": "absent"}
}

func valueShape(input Value) (any, *OpError, error) {
	values, err := Field(input, "values")
	if err != nil || values.Kind != KArray {
		return nil, nil, frameError{"values array required"}
	}
	shapes := make([]any, len(values.Items))
	for i, item := range values.Items {
		shapes[i] = Shape(item)
	}
	return map[string]any{"shapes": shapes}, nil, nil
}

func provenance(Value) (any, *OpError, error) {
	deps := []any{}
	mainModule := map[string]any{}
	if info, ok := debug.ReadBuildInfo(); ok {
		mainModule = map[string]any{"path": info.Main.Path, "version": info.Main.Version}
		for _, d := range info.Deps {
			row := map[string]any{"name": d.Path, "version": d.Version, "checksum": AbsentValue()}
			if d.Sum != "" {
				row["checksum"] = d.Sum
			}
			if d.Replace != nil {
				row["replacedBy"] = d.Replace.Path + "@" + d.Replace.Version
			}
			deps = append(deps, row)
		}
	}
	return map[string]any{
		"library": map[string]any{
			"id": bindingIdentity.ID, "repository": bindingIdentity.Repository, "commit": libraryCommit,
			"module": mainModule,
		},
		"adapter":      map[string]any{"language": "go", "sourceSha256": adapterSourceSHA256},
		"runtime":      map[string]any{"name": "go", "version": runtime.Version(), "os": runtime.GOOS, "arch": runtime.GOARCH},
		"dependencies": deps,
	}, nil, nil
}

type server struct {
	seen           map[string]bool
	session        string
	calls          int
	closed         bool
	exitAfterClose bool
	target         map[string]any
	ops            map[string]Handler
}

func newServer() *server {
	ops := map[string]Handler{"portability.value-shape@1": valueShape, "portability.provenance@1": provenance}
	for k, h := range bindingOperations {
		ops[k] = h
	}
	names := make([]string, 0, len(ops))
	for k := range ops {
		if !operationPattern.MatchString(k) {
			panic("invalid operation id " + k)
		}
		names = append(names, k)
	}
	sort.Strings(names)
	h := sha256.Sum256([]byte(adapterSourceSHA256 + "\n" + libraryCommit + "\n" + fmt.Sprint(names)))
	limitations := append([]string{"process-model:process-per-session"}, bindingIdentity.Limitations...)
	return &server{
		seen: map[string]bool{},
		ops:  ops,
		target: map[string]any{
			"id": bindingIdentity.ID, "kind": "library",
			"pin":           bindingIdentity.ID + "@" + libraryCommit + "+portability-go1",
			"bindingSha256": hex.EncodeToString(h[:]), "operations": names, "limitations": limitations,
		},
	}
}

func rpcError(id string, code int, msg string, data any) map[string]any {
	e := map[string]any{"code": code, "message": msg}
	if data != nil {
		e["data"] = data
	}
	return map[string]any{"jsonrpc": "2.0", "id": id, "error": e}
}

func (s *server) handle(line []byte) map[string]any {
	frame, err := decodeFrame(line)
	id := "invalid"
	if err == nil && frame.Kind == KObject {
		if v, ok := frame.Field["id"]; ok && v.Kind == KString && v.Str != "" {
			id = v.Str
		}
	}
	if err != nil {
		return rpcError(id, -32602, err.Error(), nil)
	}
	result, code, msg, data := s.dispatch(frame, id)
	if code != 0 {
		return rpcError(id, code, msg, data)
	}
	return map[string]any{"jsonrpc": "2.0", "id": id, "result": result}
}

func (s *server) dispatch(frame Value, id string) (any, int, string, any) {
	bad := func(m string) (any, int, string, any) { return nil, -32602, m, nil }
	if !exactKeys(frame, "jsonrpc", "id", "method", "params") {
		return bad("Unknown or missing protocol fields")
	}
	if j := frame.Field["jsonrpc"]; j.Kind != KString || j.Str != "2.0" {
		return bad("Invalid or reused request identity")
	}
	if v := frame.Field["id"]; v.Kind != KString || v.Str == "" || len(v.Str) > 100 || s.seen[id] || len(s.seen) >= 512 {
		return bad("Invalid or reused request identity")
	}
	s.seen[id] = true
	if s.closed {
		return bad("Connection closed")
	}
	method, p := frame.Field["method"], frame.Field["params"]
	if method.Kind != KString || p.Kind != KObject {
		return bad("Unknown or missing protocol fields")
	}
	switch method.Str {
	case "subject.describe":
		if !exactKeys(p) {
			return bad("Unknown or missing protocol fields")
		}
		return map[string]any{"protocol": "sentinel-subject-v2", "target": s.target}, 0, "", nil
	case "subject.open":
		if !exactKeys(p, "profile") || p.Field["profile"].Str != "offline-stateless@1" || s.session != "" {
			return bad("Unsupported profile or duplicate session")
		}
		buf := make([]byte, 16)
		if _, err := rand.Read(buf); err != nil {
			return bad("session entropy unavailable")
		}
		s.session = hex.EncodeToString(buf)
		return map[string]any{"session": s.session, "profile": "offline-stateless@1"}, 0, "", nil
	case "subject.invoke":
		if !exactKeys(p, "session", "operation", "input", "timeoutMs") {
			return bad("Unknown or missing protocol fields")
		}
		timeout, terr := number(p.Field["timeoutMs"])
		if sess := p.Field["session"]; sess.Kind != KString || sess.Str != s.session || s.session == "" ||
			s.calls >= 64 || terr != nil || timeout != math.Trunc(timeout) || timeout < 1 || timeout > 45000 {
			return bad("Session, concurrency or invocation budget invalid")
		}
		op := p.Field["operation"]
		handler, ok := s.ops[op.Str]
		if op.Kind != KString || !ok {
			return nil, -32004, "Binding unavailable", map[string]any{"status": "binding-unavailable"}
		}
		nodes := 0
		input, err := portable(p.Field["input"], 0, &nodes)
		if err != nil {
			return bad(err.Error())
		}
		s.calls++
		type outcome struct {
			value any
			op    *OpError
			err   error
		}
		done := make(chan outcome, 1)
		go func() {
			defer func() {
				if r := recover(); r != nil {
					done <- outcome{err: fmt.Errorf("native panic: %v", r)}
				}
			}()
			v, o, e := handler(input)
			done <- outcome{v, o, e}
		}()
		var got outcome
		select {
		case got = <-done:
		case <-time.After(time.Duration(timeout) * time.Millisecond):
			s.closed = true
			return bad("Subject invocation deadline exceeded")
		}
		evidence := map[string]any{"expectedValuesReceived": false, "libraryCommit": libraryCommit}
		for k, v := range bindingIdentity.Evidence {
			evidence[k] = v
		}
		var unavailable BindingUnavailable
		if errors.As(got.err, &unavailable) && reasonPattern.MatchString(unavailable.Reason) {
			return nil, -32004, unavailable.Error(), map[string]any{"status": "binding-unavailable", "reason": unavailable.Reason}
		}
		if got.err != nil {
			s.closed = true // a native fault poisons the session; it is never an operation result
			return bad(got.err.Error())
		}
		if got.op != nil {
			return map[string]any{"error": map[string]any{"code": got.op.Code, "message": got.op.Message}, "evidence": evidence}, 0, "", nil
		}
		return map[string]any{"value": got.value, "evidence": evidence}, 0, "", nil
	case "subject.observe":
		after, aerr := number(p.Field["after"])
		if !exactKeys(p, "session", "after") || p.Field["session"].Str != s.session || s.session == "" || aerr != nil || after != 0 {
			return bad("Invalid observation cursor")
		}
		return map[string]any{"events": []any{}, "next": 0, "scope": "offline-stateless-no-events"}, 0, "", nil
	case "subject.close":
		if !exactKeys(p, "session") || p.Field["session"].Str != s.session || s.session == "" {
			return bad("Invalid close")
		}
		s.session = ""
		s.closed = true
		s.exitAfterClose = true
		return map[string]any{"closed": true, "scope": "adapter-session-only"}, 0, "", nil
	}
	return nil, -32601, "Unknown Subject method", nil
}

var errFrameBudget = errors.New("request frame budget exceeded")

// readLine copies each buffered chunk before the next read and bounds one frame.
func readLine(in *bufio.Reader) ([]byte, error) {
	var line []byte
	for {
		chunk, err := in.ReadSlice('\n')
		line = append(line, chunk...)
		if len(line) > 256001 {
			return nil, errFrameBudget
		}
		if errors.Is(err, bufio.ErrBufferFull) {
			continue
		}
		return line, err
	}
}

func main() {
	if !regexp.MustCompile(`^[0-9a-f]{40}$`).MatchString(libraryCommit) ||
		!regexp.MustCompile(`^[0-9a-f]{64}$`).MatchString(adapterSourceSHA256) || bindingIdentity.ID == "" {
		fmt.Fprintln(os.Stderr, "build identity missing: set -X main.libraryCommit and main.adapterSourceSHA256")
		os.Exit(3)
	}
	s := newServer()
	in := bufio.NewReaderSize(os.Stdin, 1<<16)
	out := bufio.NewWriter(os.Stdout)
	for {
		line, err := readLine(in)
		if err == io.EOF && len(line) == 0 {
			return
		}
		if err != nil && err != io.EOF {
			fmt.Fprintln(os.Stderr, "frame read failure or request budget exceeded")
			os.Exit(2)
		}
		response := s.handle(bytes.TrimSuffix(line, []byte("\n")))
		data, err := json.Marshal(response)
		if err != nil || len(data) > 512000 {
			fmt.Fprintln(os.Stderr, "response budget exceeded")
			os.Exit(2)
		}
		out.Write(append(data, '\n'))
		out.Flush()
		if s.exitAfterClose {
			return
		}
	}
}
