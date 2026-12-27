package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

type bancEsp struct {
	t  *testing.T
	s  *service
	h  http.Handler
	cs []*http.Cookie
}

// Quatre comptes ; le premier est administrateur.
func nouvelEsp(t *testing.T) *bancEsp {
	s, _, e := nouveau(t.TempDir())
	if e != nil {
		t.Fatal(e)
	}
	b := &bancEsp{t: t, s: s, h: s.routes()}
	for i, n := range []string{"alice", "bob", "charles", "dora"} {
		a := entree{ID: alea()[:12], Email: n + "@example.org", Admin: i == 0, Ajoute: time.Now()}
		s.liste = append(s.liste, a)
		w := httptest.NewRecorder()
		s.ouvrir(w, httptest.NewRequest("GET", "/", nil), session{ID: a.ID, Email: a.Email})
		b.cs = append(b.cs, w.Result().Cookies()[0])
	}
	return b
}
func (b *bancEsp) req(i int, m, p, corps string, veut int) *httptest.ResponseRecorder {
	b.t.Helper()
	r := httptest.NewRequest(m, "http://art.test/auth/"+p, strings.NewReader(corps))
	r.AddCookie(b.cs[i])
	r.Header.Set("Origin", "http://art.test")
	r.Header.Set("Content-Type", "application/json")
	r.Header.Set("X-Revision", "vide")
	w := httptest.NewRecorder()
	b.h.ServeHTTP(w, r)
	if w.Code != veut {
		b.t.Fatalf("%d %s %s %s : attendu %d, reçu %d %s", i, m, p, corps, veut, w.Code, w.Body)
	}
	return w
}
func (b *bancEsp) club(i int, corps string, veut int) string {
	b.t.Helper()
	var v map[string]string
	json.Unmarshal(b.req(i, "POST", "club/", corps, veut).Body.Bytes(), &v)
	return v["id"]
}

func TestCampagnes(t *testing.T) {
	b := nouvelEsp(t)
	moi := []string{}
	for i, n := range []string{"Alice", "Bob", "Charles", "Dora"} {
		b.club(i, `{"Action":"profil","Nom":"`+n+`"}`, 200)
		moi = append(moi, b.s.idClub(b.s.liste[i]))
	}
	fin, passe := time.Now().Add(72*time.Hour).Format("2006-01-02"), time.Now().Add(-72*time.Hour).Format("2006-01-02")
	for _, x := range []string{`"Budget":0,"Places":1,"Fin":"` + fin + `"`, `"Budget":50,"Places":0,"Fin":"` + fin + `"`, `"Budget":50,"Places":1,"Fin":"` + passe + `"`, `"Budget":50,"Places":1,"Fin":"demain"`} {
		b.club(1, `{"Action":"campagne","Nom":"X","Texte":"Y",`+x+`}`, 400)
	}
	id := b.club(1, `{"Action":"campagne","Nom":"Café Lune","Texte":"Trois photos","Budget":150,"Places":1,"Fin":"`+fin+`"}`, 200)
	b.club(1, `{"Action":"postuler","ID":"`+id+`","Texte":"moi"}`, 403)
	b.club(2, `{"Action":"postuler","ID":"`+id+`"}`, 403)
	b.club(2, `{"Action":"postuler","ID":"`+id+`","Texte":"secret de charles"}`, 200)
	b.club(2, `{"Action":"postuler","ID":"`+id+`","Texte":"encore"}`, 403)
	b.club(3, `{"Action":"postuler","ID":"`+id+`","Texte":"dora"}`, 200)
	if s := b.req(3, "GET", "club/", "", 200).Body.String(); strings.Contains(s, "secret de charles") || !strings.Contains(s, `"Nombre":2`) {
		t.Fatal("candidature visible par un autre", s)
	}
	juge := func(qui int, cible, genre, texte string, veut int) {
		t.Helper()
		b.club(qui, `{"Action":"juger","ID":"`+id+`","Cible":"`+cible+`","Genre":"`+genre+`","Texte":"`+texte+`"}`, veut)
	}
	livre := func(qui int, cible, texte string, veut int) {
		t.Helper()
		b.club(qui, `{"Action":"livrer","ID":"`+id+`","Cible":"`+cible+`","Texte":"`+texte+`"}`, veut)
	}
	juge(2, moi[2], "retenu", "", 403) // on ne se retient pas soi-même
	juge(1, moi[2], "paye", "", 403)   // pas d'étape sautée
	livre(2, "", "https://exemple.fr/a", 403)
	juge(1, moi[2], "retenu", "", 200)
	juge(1, moi[3], "retenu", "", 403) // une seule place
	livre(2, "", "javascript:alert(1)", 403)
	autre := b.club(3, `{"Action":"publication","Nom":"À Dora","Genre":"recette","Etapes":[{}]}`, 200)
	livre(2, autre, "", 403)
	mien := b.club(2, `{"Action":"publication","Nom":"À Charles","Genre":"recette","Etapes":[{}]}`, 200)
	livre(2, mien, "", 200)
	juge(1, moi[2], "retenu", "", 403) // demander une retouche se justifie
	juge(1, moi[2], "retenu", "Plus de lumière", 200)
	livre(2, "", "https://exemple.fr/v2", 200)
	juge(1, moi[2], "valide", "", 200)
	b.club(2, `{"Action":"desister","ID":"`+id+`"}`, 403)
	b.club(2, `{"Action":"recu","ID":"`+id+`"}`, 403)
	juge(1, moi[2], "paye", "", 200)
	b.club(1, `{"Action":"recu","ID":"`+id+`"}`, 403)
	b.club(2, `{"Action":"recu","ID":"`+id+`"}`, 200)
	b.club(3, `{"Action":"clore","ID":"`+id+`"}`, 403)
	b.club(1, `{"Action":"clore","ID":"`+id+`"}`, 200)
	b.club(0, `{"Action":"postuler","ID":"`+id+`","Texte":"trop tard"}`, 403)
}

func TestEspaces(t *testing.T) {
	b := nouvelEsp(t)
	bob := func(champs string, veut int) *httptest.ResponseRecorder {
		t.Helper()
		return b.req(0, "PATCH", "liste", `{"email":"bob@example.org"`+champs+`}`, veut)
	}
	b.req(1, "PATCH", "liste", `{"email":"dora@example.org","suspendu":true}`, 403)
	b.req(0, "PATCH", "liste", `{"email":"alice@example.org","suspendu":true}`, 409)
	bob(`,"nom":"Bob du studio","quota":16`, 200)
	bob(`,"quota":4000`, 400)
	bob(`,"fin":"bientôt"`, 400)
	if s := b.req(1, "GET", "espace", "", 200).Body.String(); !strings.Contains(s, "Bob du studio") || !strings.Contains(s, `"quota":16777216`) {
		t.Fatal(s)
	}
	b.req(1, "PUT", "club/coffre", "ARTSAUV1"+strings.Repeat("x", 17<<20), 413)
	b.req(1, "PUT", "club/coffre", "ARTSAUV1petit", 204)
	// Suspendre ferme la session en cours ; rouvrir la rend, réglages gardés.
	bob(`,"suspendu":true`, 200)
	b.req(1, "GET", "verif", "", 401)
	b.req(1, "GET", "club/", "", 401)
	bob(`,"suspendu":false`, 200)
	b.req(1, "GET", "verif", "", 204)
	bob(`,"fin":"2020-01-01"`, 200)
	b.req(1, "GET", "verif", "", 401)
	bob(`,"fin":""`, 200)
	b.req(1, "GET", "verif", "", 204)
	if e, _ := b.s.acces("bob@example.org"); e.Nom != "Bob du studio" || e.Admin {
		t.Fatal("réglages perdus", e)
	}
	// Fermer les autres sessions garde le Club et la session courante.
	avant, vieux := b.s.idClub(b.s.liste[1]), b.cs[1]
	w := b.req(1, "POST", "deconnecter", "", 204)
	b.req(1, "GET", "verif", "", 401)
	b.cs[1] = w.Result().Cookies()[0]
	b.req(1, "GET", "verif", "", 204)
	if b.cs[1].Value == vieux.Value || b.s.idClub(b.s.liste[1]) != avant {
		t.Fatal("identité du Club changée")
	}
	b.req(1, "GET", "moi", "", 200)
	if e, _ := b.s.acces("bob@example.org"); e.Vu == nil {
		t.Fatal("dernière visite absente")
	}
	// Retrait avec effacement des données en ligne.
	b.club(1, `{"Action":"profil","Nom":"Bob"}`, 200)
	b.club(2, `{"Action":"profil","Nom":"Charles"}`, 200)
	g := b.club(1, `{"Action":"groupe","Genre":"espace","Nom":"Partagé"}`, 200)
	b.club(2, `{"Action":"membre","ID":"`+g+`"}`, 200)
	b.club(1, `{"Action":"publication","Nom":"De Bob","Genre":"recette","Etapes":[{}]}`, 200)
	b.club(2, `{"Action":"publication","Nom":"De Charles","Genre":"recette","Etapes":[{}],"Groupe":"`+g+`"}`, 200)
	b.req(0, "DELETE", "liste", `{"email":"bob@example.org","donnees":true}`, 200)
	s := b.req(2, "GET", "club/", "", 200).Body.String()
	if strings.Contains(s, "De Bob") || strings.Contains(s, avant) || !strings.Contains(s, "De Charles") || !strings.Contains(s, "Partagé") {
		t.Fatal("effacement incomplet ou trop large", s)
	}
	if _, e := os.Stat(filepath.Join(b.s.dossier, "archive-"+avant)); !os.IsNotExist(e) {
		t.Fatal("archive restante")
	}
	// Sans l'option, les données restent.
	b.req(0, "DELETE", "liste", `{"email":"charles@example.org"}`, 200)
	if s := b.req(3, "GET", "club/", "", 200).Body.String(); !strings.Contains(s, "De Charles") {
		t.Fatal("données effacées sans demande")
	}
}

// Parcours complet dans Chromium : ART_TEST_CLUB=1 go test -run TestEspacesNavigateur.
func TestEspacesNavigateur(t *testing.T) {
	if os.Getenv("ART_TEST_CLUB") != "1" {
		t.Skip()
	}
	b := nouvelEsp(t)
	m := http.NewServeMux()
	m.Handle("/auth/", b.h)
	m.Handle("/", http.FileServer(http.Dir("../dev")))
	srv := httptest.NewServer(m)
	defer srv.Close()
	cmd := exec.Command("node", "../test/espaces.cjs", srv.URL)
	j, _ := json.Marshal(b.cs)
	cmd.Env = append(os.Environ(), "ART_FIXTURES="+string(j))
	cmd.Stdout, cmd.Stderr = os.Stdout, os.Stderr
	if e := cmd.Run(); e != nil {
		t.Fatal(e)
	}
}
