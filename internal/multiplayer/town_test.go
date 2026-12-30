package multiplayer

import (
	"encoding/base64"
	"encoding/json"
	"strings"
	"testing"
)

// A single occupied town used to make the first checkpoint and every subsequent
// startup fail. Exercise the actual room VM, which has no browser globals.
func TestTownCheckpointInRoomVM(t *testing.T) {
	model := func(v any) string {
		t.Helper()
		b, err := json.Marshal(v)
		if err != nil {
			t.Fatal(err)
		}
		return string(b)
	}
	bytes := make([]byte, 259)
	for i := range bytes {
		bytes[i] = byte(i)
	}
	defenders := base64.StdEncoding.EncodeToString(bytes)
	world := model(map[string]any{
		"version": 3, "seed": 7, "id": "town-vm", "clock": 40,
		"cities": map[string]any{"c-14_16": map[string]any{"f": 1, "s": "AQEBAQE=", "c": 1, "mf": 1, "d": defenders, "ag": 7}},
	})
	archive := model(map[string]any{"v": 1, "world": world, "players": map[string]any{}})
	for round := 0; round < 2; round++ {
		e, err := newEngine()
		if err != nil {
			t.Fatal(err)
		}
		call := func(name string, args ...any) string {
			t.Helper()
			out, err := e.call(name, args...)
			if err != nil {
				e.close()
				t.Fatal(err)
			}
			return out
		}
		call("init", "town-vm", 7, 3, archive)
		hello := `{"name":"桥畔","look":{"character":"courier","skin":0,"hair":1,"accent":5}}`
		call("join", strings.Repeat("a", 64), hello, "")
		archive = call("checkpoint")
		e.close()
		var saved struct{ World string }
		if err := json.Unmarshal([]byte(archive), &saved); err != nil {
			t.Fatal(err)
		}
		var state struct {
			Cities map[string]struct {
				S, D  string
				C, Ag int
			}
		}
		if err := json.Unmarshal([]byte(saved.World), &state); err != nil {
			t.Fatal(err)
		}
		town := state.Cities["c-14_16"]
		if town.S != "AQEBAQE=" || town.D != defenders || town.C != 1 || town.Ag != 7 {
			t.Fatalf("town lost after restart %d: %+v", round, town)
		}
	}
}
