// HyperMeow observation-only binding for the Go portability kit. Each handler calls the real
// library API and projects its native result; it never receives expected values.
package main

import (
	"context"
	"database/sql"
	"os"
	"path/filepath"

	"github.com/polymorfa/hypermeow/binary"
	"github.com/polymorfa/hypermeow/proto/waAdv"
	"github.com/polymorfa/hypermeow/store/sqlstore"
	"github.com/polymorfa/hypermeow/types"
	"github.com/polymorfa/hypermeow/util/keys"
	waLog "github.com/polymorfa/hypermeow/util/log"
	"github.com/polymorfa/libsignal-protocol-go/kdf"
	_ "modernc.org/sqlite"
)

func init() {
	bindingIdentity.ID = "hypermeow"
	bindingIdentity.Repository = "https://github.com/polymorfa/hypermeow"
	bindingIdentity.Limitations = []string{
		"wa.node.*: zero or one string attribute and null/byte content; other shapes are BindingUnavailable.",
		"wa.crypto.x25519-*: util/keys and libsignal kdf take [32]byte; other lengths are BindingUnavailable.",
		"store: real sqlstore.SQLStore session methods on modernc.org/sqlite files under /work; DeleteAllSessions and migrations are not bound.",
	}
	bindingIdentity.Evidence = map[string]any{
		"implementation": "native-hypermeow-exports",
		"api":            "binary.Marshal/Unpack/Unmarshal; util/keys.NewKeyPairFromPrivateKey; libsignal kdf.CalculateSharedSecret; sqlstore.SQLStore sessions",
		"processModel":   "process-per-session",
	}
	bindingOperations["wa.node.encode@1"] = nodeEncode
	bindingOperations["wa.node.decode@1"] = nodeDecode
	bindingOperations["wa.crypto.x25519-public@1"] = x25519Public
	bindingOperations["wa.crypto.x25519-agreement@1"] = x25519Agreement
	bindingOperations["library.signal-session-store.sequence@1"] = storeSequence
}

func reject(err error) (any, *OpError, error) {
	return nil, &OpError{Code: "hypermeow-native-rejected", Message: err.Error()}, nil
}

func nodeEncode(input Value) (any, *OpError, error) {
	nodeValue, err := Field(input, "node")
	if err != nil {
		return nil, nil, err
	}
	tag, _ := Field(nodeValue, "tag")
	attrs, _ := Field(nodeValue, "attrs")
	content, err := Field(nodeValue, "content")
	if err != nil || tag.Kind != KString || attrs.Kind != KArray {
		return nil, nil, frameError{"node shape"}
	}
	if len(attrs.Items) > 1 {
		return nil, nil, BindingUnavailable{"node-attribute-count-domain"}
	}
	n := binary.Node{Tag: tag.Str, Attrs: binary.Attrs{}}
	for _, pair := range attrs.Items {
		if pair.Kind != KArray || len(pair.Items) != 2 || pair.Items[0].Kind != KString || pair.Items[1].Kind != KString {
			return nil, nil, frameError{"attribute pair shape"}
		}
		n.Attrs[pair.Items[0].Str] = pair.Items[1].Str
	}
	switch content.Kind {
	case KNull:
	case KBytes:
		n.Content = content.Bytes // non-nil, even when empty
	default:
		return nil, nil, BindingUnavailable{"node-content-domain"}
	}
	data, err := binary.Marshal(n)
	if err != nil {
		return reject(err)
	}
	return BytesValue(data), nil, nil
}

func nodeDecode(input Value) (any, *OpError, error) {
	b, err := Field(input, "bytes")
	if err != nil || b.Kind != KBytes {
		return nil, nil, frameError{"bytes required"}
	}
	raw, err := binary.Unpack(b.Bytes)
	if err != nil {
		return reject(err)
	}
	n, err := binary.Unmarshal(raw)
	if err != nil {
		return reject(err)
	}
	if len(n.Attrs) > 1 {
		return nil, nil, BindingUnavailable{"node-output-attribute-count-domain"}
	}
	attrs := []any{}
	for k, v := range n.Attrs {
		switch value := v.(type) {
		case string:
			attrs = append(attrs, []any{k, value})
		case types.JID:
			attrs = append(attrs, []any{k, value.String()})
		default:
			return nil, nil, BindingUnavailable{"node-output-attribute-type-domain"}
		}
	}
	var content any
	if n.Content != nil {
		data, ok := n.Content.([]byte)
		if !ok {
			return nil, nil, BindingUnavailable{"node-output-content-domain"}
		}
		content = BytesValue(data)
	}
	return map[string]any{"tag": n.Tag, "attrs": attrs, "content": content}, nil, nil
}

func key32(input Value, name string) ([32]byte, error) {
	var out [32]byte
	v, err := Field(input, name)
	if err != nil || v.Kind != KBytes {
		return out, frameError{name + " bytes required"}
	}
	if len(v.Bytes) != 32 {
		return out, BindingUnavailable{"x25519-fixed-32-byte-domain"}
	}
	copy(out[:], v.Bytes)
	return out, nil
}

func x25519Public(input Value) (any, *OpError, error) {
	priv, err := key32(input, "privateKey")
	if err != nil {
		return nil, nil, err
	}
	return BytesValue(keys.NewKeyPairFromPrivateKey(priv).Pub[:]), nil, nil
}

func x25519Agreement(input Value) (any, *OpError, error) {
	priv, err := key32(input, "privateKey")
	if err != nil {
		return nil, nil, err
	}
	pub, err := key32(input, "publicKey")
	if err != nil {
		return nil, nil, err
	}
	shared := kdf.CalculateSharedSecret(pub, priv)
	return BytesValue(shared[:]), nil, nil
}

type storeHandle struct {
	container *sqlstore.Container
	sessions  *sqlstore.SQLStore
}

var synthetic = types.NewJID("15550000000", types.DefaultUserServer)

func openStore(ctx context.Context, path string, create bool) (*storeHandle, error) {
	db, err := sql.Open("sqlite", "file:"+path+"?_pragma=foreign_keys(1)")
	if err != nil {
		return nil, err
	}
	db.SetMaxOpenConns(1)
	container := sqlstore.NewWithDB(db, "sqlite3", waLog.Noop)
	if err := container.Upgrade(ctx); err != nil {
		_ = container.Close()
		return nil, err
	}
	if create {
		device := container.NewDevice()
		jid := synthetic
		device.ID = &jid
		device.Account = &waAdv.ADVSignedDeviceIdentity{
			Details: []byte{}, AccountSignature: make([]byte, 64),
			AccountSignatureKey: make([]byte, 32), DeviceSignature: make([]byte, 64),
		}
		if err := container.PutDevice(ctx, device); err != nil {
			_ = container.Close()
			return nil, err
		}
	}
	return &storeHandle{container, sqlstore.NewSQLStore(container, synthetic)}, nil
}

func record(data []byte) any {
	if data == nil {
		return AbsentValue()
	}
	return BytesValue(data)
}

func stepError(op string, err error) any {
	return map[string]any{"op": op, "error": map[string]any{"code": "hypermeow-store-error", "message": err.Error()}}
}

func storeSequence(input Value) (any, *OpError, error) {
	scenarios, err := Field(input, "scenarios")
	if err != nil || scenarios.Kind != KArray {
		return nil, nil, frameError{"scenarios required"}
	}
	ctx := context.Background()
	out := []any{}
	for _, scenario := range scenarios.Items {
		steps, err := Field(scenario, "steps")
		if err != nil || steps.Kind != KArray {
			return nil, nil, frameError{"steps required"}
		}
		dir, err := os.MkdirTemp("/work", "scenario-")
		if err != nil {
			return nil, nil, err
		}
		path := filepath.Join(dir, "sessions.sqlite")
		h, err := openStore(ctx, path, true)
		if err != nil {
			_ = os.RemoveAll(dir)
			return nil, nil, err
		}
		observed := []any{}
		for _, step := range steps.Items {
			opValue, _ := Field(step, "op")
			op := opValue.Str
			address, _ := Field(step, "address")
			if h == nil {
				observed = append(observed, stepError(op, frameError{"store unavailable after failed reopen"}))
				continue
			}
			switch op {
			case "put":
				rec, err := Field(step, "record")
				if err != nil || rec.Kind != KBytes {
					return nil, nil, frameError{"record bytes required"}
				}
				if err := h.sessions.PutSession(ctx, address.Str, rec.Bytes); err != nil {
					observed = append(observed, stepError(op, err))
				} else {
					observed = append(observed, map[string]any{"op": op})
				}
			case "get":
				data, err := h.sessions.GetSession(ctx, address.Str)
				if err != nil {
					observed = append(observed, stepError(op, err))
				} else {
					observed = append(observed, map[string]any{"op": op, "record": record(data)})
				}
			case "has":
				present, err := h.sessions.HasSession(ctx, address.Str)
				if err != nil {
					observed = append(observed, stepError(op, err))
				} else {
					observed = append(observed, map[string]any{"op": op, "present": present})
				}
			case "delete":
				if err := h.sessions.DeleteSession(ctx, address.Str); err != nil {
					observed = append(observed, stepError(op, err))
				} else {
					observed = append(observed, map[string]any{"op": op})
				}
			case "get-many":
				list, err := Field(step, "addresses")
				if err != nil || list.Kind != KArray {
					return nil, nil, frameError{"addresses required"}
				}
				names := make([]string, len(list.Items))
				for i, item := range list.Items {
					names[i] = item.Str
				}
				found, err := h.sessions.GetManySessions(ctx, names)
				if err != nil {
					observed = append(observed, stepError(op, err))
					continue
				}
				rows := []any{}
				for _, name := range names {
					rows = append(rows, map[string]any{"address": name, "record": record(found[name])})
				}
				observed = append(observed, map[string]any{"op": op, "records": rows})
			case "reopen":
				err := h.container.Close()
				h = nil
				if err == nil {
					h, err = openStore(ctx, path, false)
				}
				if err != nil {
					observed = append(observed, stepError(op, err))
				} else {
					observed = append(observed, map[string]any{"op": op})
				}
			default:
				return nil, nil, frameError{"unknown store step"}
			}
		}
		if h != nil {
			_ = h.container.Close()
		}
		if err := os.RemoveAll(dir); err != nil {
			return nil, nil, err
		}
		out = append(out, map[string]any{"steps": observed})
	}
	return map[string]any{"scenarios": out}, nil, nil
}
