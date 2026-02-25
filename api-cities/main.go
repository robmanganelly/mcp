package main

import (
	_ "embed"
	"encoding/json"
	"log"
	"net/http"
	"strconv"
	"strings"
	"sync"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
)

//go:embed admin2.json
var admin2Data []byte

type City struct {
	Code     string `json:"code"`
	Name     string `json:"name"`
	Favorite *bool  `json:"favorite,omitempty"`
}

var (
	mu      sync.RWMutex
	cityMap map[string]*City
	codes   []string
)

func loadCities() {
	var raw []struct {
		Code string `json:"code"`
		Name string `json:"name"`
	}
	if err := json.Unmarshal(admin2Data, &raw); err != nil {
		log.Fatalf("failed to parse admin2.json: %v", err)
	}
	cityMap = make(map[string]*City, len(raw))
	codes = make([]string, 0, len(raw))
	for _, r := range raw {
		city := &City{Code: r.Code, Name: r.Name}
		cityMap[r.Code] = city
		codes = append(codes, r.Code)
	}
	log.Printf("loaded %d cities", len(codes))
}

func jsonError(w http.ResponseWriter, msg string, status int) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(map[string]string{"error": msg})
}

func listCities(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()

	limit := 50
	page := 0

	if l := q.Get("limit"); l != "" {
		if v, err := strconv.Atoi(l); err == nil && v > 0 {
			limit = v
		}
	}
	if p := q.Get("page"); p != "" {
		if v, err := strconv.Atoi(p); err == nil && v >= 0 {
			page = v
		}
	}

	nameFilter := strings.ToLower(q.Get("name"))

	var favoriteFilter *bool
	if fav := q.Get("favorite"); fav != "" {
		b := fav == "true"
		favoriteFilter = &b
	}

	mu.RLock()
	defer mu.RUnlock()

	filtered := make([]City, 0)
	for _, code := range codes {
		c := cityMap[code]

		if nameFilter != "" && !strings.Contains(strings.ToLower(c.Name), nameFilter) {
			continue
		}

		if favoriteFilter != nil {
			if *favoriteFilter {
				// must be explicitly set to true
				if c.Favorite == nil || !*c.Favorite {
					continue
				}
			} else {
				// false matches: favorite=false OR favorite not set
				if c.Favorite != nil && *c.Favorite {
					continue
				}
			}
		}

		filtered = append(filtered, *c)
	}

	start := page * limit
	if start >= len(filtered) {
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode([]City{})
		return
	}

	end := start + limit
	if end > len(filtered) {
		end = len(filtered)
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(filtered[start:end])
}

func getCity(w http.ResponseWriter, r *http.Request) {
	code := chi.URLParam(r, "code")

	mu.RLock()
	city, ok := cityMap[code]
	mu.RUnlock()

	if !ok {
		jsonError(w, "city not found", http.StatusNotFound)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(city)
}

func deleteCity(w http.ResponseWriter, r *http.Request) {
	code := chi.URLParam(r, "code")

	mu.Lock()
	defer mu.Unlock()

	if _, ok := cityMap[code]; !ok {
		jsonError(w, "city not found", http.StatusNotFound)
		return
	}

	delete(cityMap, code)
	for i, c := range codes {
		if c == code {
			codes = append(codes[:i], codes[i+1:]...)
			break
		}
	}

	w.WriteHeader(http.StatusNoContent)
}

func updateCity(w http.ResponseWriter, r *http.Request) {
	code := chi.URLParam(r, "code")

	var body struct {
		Favorite bool `json:"favorite"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		jsonError(w, "invalid request body", http.StatusBadRequest)
		return
	}

	mu.Lock()
	defer mu.Unlock()

	city, ok := cityMap[code]
	if !ok {
		jsonError(w, "city not found", http.StatusNotFound)
		return
	}

	fav := body.Favorite
	city.Favorite = &fav

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(city)
}

func main() {
	loadCities()

	r := chi.NewRouter()
	r.Use(middleware.Logger)
	r.Use(middleware.Recoverer)

	r.Get("/cities", listCities)
	r.Get("/cities/{code}", getCity)
	r.Delete("/cities/{code}", deleteCity)
	r.Put("/cities/{code}", updateCity)

	log.Println("starting server on :8080")
	if err := http.ListenAndServe(":8080", r); err != nil {
		log.Fatalf("server error: %v", err)
	}
}
