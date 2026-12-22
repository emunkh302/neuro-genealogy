// Command server is the entry point for Project Neuro-Genealogy's Go Graph Engine.
// Exposes internal HTTP endpoints for:
//   - GET  /healthz
//   - POST /v1/lineage/validate      (Section III.1 Proof of Lineage)
//   - POST /v1/consensus/evaluate    (Section III.2 Weighted Consensus Engine)
//
// Next step (Week 2): attach Neo4j Go driver for live DAG cycle checks,
// 9-generation consanguinity shortest-path / LCA traversal, and :ParentageFact writes.
package main

import (
	"encoding/json"
	"log"
	"net/http"
	"os"

	"github.com/neuro-genealogy/graph-engine/internal/consensus"
	"github.com/neuro-genealogy/graph-engine/internal/lineage"
)

type lineageRequest struct {
	CurrentYear     int `json:"currentYear"`
	HistoricalYear  int `json:"historicalYear"`
	GenerationCount int `json:"generationCount"`
}

func main() {
	port := os.Getenv("GRAPH_ENGINE_PORT")
	if port == "" {
		port = "8081"
	}

	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, http.StatusOK, map[string]string{"status": "ok", "service": "graph-engine"})
	})

	mux.HandleFunc("POST /v1/lineage/validate", func(w http.ResponseWriter, r *http.Request) {
		var req lineageRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid json payload"})
			return
		}
		res, err := lineage.Validate(req.CurrentYear, req.HistoricalYear, req.GenerationCount)
		if err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
			return
		}
		writeJSON(w, http.StatusOK, res)
	})

	mux.HandleFunc("POST /v1/consensus/evaluate", func(w http.ResponseWriter, r *http.Request) {
		var in consensus.Input
		if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid json payload"})
			return
		}
		out, err := consensus.Evaluate(in, consensus.DefaultConfig())
		if err != nil {
			writeJSON(w, http.StatusUnprocessableEntity, map[string]string{"error": err.Error()})
			return
		}
		writeJSON(w, http.StatusOK, out)
	})

	log.Printf("graph-engine listening on :%s", port)
	if err := http.ListenAndServe(":"+port, mux); err != nil {
		log.Fatal(err)
	}
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}
