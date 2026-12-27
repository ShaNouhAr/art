package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"strings"
	"testing"
)

func bancClub(t *testing.T) (http.Handler, []*http.Cookie) {
	t.Helper()
	s, _, e := nouveau(t.TempDir())
	if e != nil {
		t.Fatal(e)
	}
	var cs []*http.Cookie
	for _, n := range []string{"alice", "bob", "charles"} {
		a := entree{ID: alea(), Email: n + "@example.org"}
		s.liste = append(s.liste, a)
		w := httptest.NewRecorder()
		s.ouvrir(w, httptest.NewRequest("GET", "/", nil), session{ID: a.ID, Email: a.Email})
		cs = append(cs, w.Result().Cookies()[0])
	}
	return s.routes(), cs
}
func TestClub(t *testing.T) {
	h, cookies := bancClub(t)
	req := func(user int, method, path, body, rev string, status int) string {
		r := httptest.NewRequest(method, "http://art.test/auth/club/"+path, strings.NewReader(body))
		if user >= 0 {
			r.AddCookie(cookies[user])
		}
		r.Header.Set("Origin", "http://art.test")
		r.Header.Set("X-Revision", rev)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Code != status {
			t.Fatalf("%s %s attendu %d, reçu %d %s", method, path, status, w.Code, w.Body.String())
		}
		return w.Body.String()
	}
	req(-1, "GET", "", "", "", 401)
	req(0, "PUT", "coffre", "ARTSAUV1test", "vide", 204)
	req(0, "PUT", "coffre", "ARTSAUV1conflit", "vide", 409)
	req(1, "GET", "coffre", "", "", 404)
	if req(0, "GET", "coffre", "", "", 200) != "ARTSAUV1test" {
		t.Fatal("archive")
	}
	for i, n := range []string{"Alice", "Bob"} {
		req(i, "POST", "", `{"Action":"profil","Nom":"`+n+`"}`, "", 200)
	}
	var id map[string]string
	json.Unmarshal([]byte(req(0, "POST", "", `{"Action":"groupe","Genre":"equipe","Nom":"Privé"}`, "", 200)), &id)
	req(1, "POST", "", `{"Action":"membre","ID":"`+id["id"]+`"}`, "", 403)
	req(0, "POST", "", `{"Action":"publication","Nom":"Secret","Genre":"recette","Etapes":[{}],"Groupe":"`+id["id"]+`"}`, "", 200)
	r := req(1, "GET", "", "", "", 200)
	if strings.Contains(r, "Privé") || strings.Contains(r, "Secret") || strings.Contains(r, "example.org") {
		t.Fatal("Fuite de contenu")
	}
}
func TestClubNavigateur(t *testing.T) {
	if os.Getenv("ART_TEST_CLUB") != "1" {
		t.Skip()
	}
	h, cs := bancClub(t)
	m := http.NewServeMux()
	m.Handle("/auth/", h)
	m.Handle("/", http.FileServer(http.Dir("../dev")))
	srv := httptest.NewServer(m)
	defer srv.Close()
	cmd := exec.Command("node", "../test/club.cjs", srv.URL)
	b, _ := json.Marshal(cs)
	cmd.Env = append(os.Environ(), "ART_FIXTURES="+string(b))
	cmd.Stdout = os.Stdout
	cmd.Stderr = os.Stderr
	if e := cmd.Run(); e != nil {
		t.Fatal(e)
	}
}
