package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"
)

type banc struct {
	t      *testing.T
	s      *service
	h      http.Handler
	email  string
	change func(map[string]any)
}

func ouvrir(t *testing.T) *banc {
	b := &banc{t: t, email: "invite@gmail.com"}
	var nonce string
	g := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		r.ParseForm()
		if r.Form.Get("code_verifier") == "" || r.Form.Get("client_secret") != "sec" {
			w.WriteHeader(400)
			return
		}
		nonce = r.Form.Get("code") // le test passe le nonce dans le code
		c := map[string]any{"iss": "https://accounts.google.com", "aud": "cid", "exp": time.Now().Add(time.Hour).Unix(), "nonce": nonce, "email": b.email, "email_verified": true}
		if b.change != nil {
			b.change(c)
		}
		j, _ := json.Marshal(c)
		json.NewEncoder(w).Encode(map[string]string{"id_token": "x." + b64.EncodeToString(j) + ".y"})
	}))
	t.Cleanup(g.Close)
	for k, v := range map[string]string{"BASE": "https://art.test", "ADMIN": "le.chef@gmail.com", "DEPART": "invite@gmail.com", "GOOGLE_CLIENT_ID": "cid", "GOOGLE_CLIENT_SECRET": "sec", "URL_JETON": g.URL} {
		t.Setenv(k, v)
	}
	s, err := nouveau(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	b.s, b.h = s, s.routes()
	return b
}

func (b *banc) req(m, u, corps string, cs []*http.Cookie, origine string) *httptest.ResponseRecorder {
	r := httptest.NewRequest(m, "https://art.test"+u, strings.NewReader(corps))
	for _, c := range cs {
		r.AddCookie(c)
	}
	if origine != "" {
		r.Header.Set("Origin", origine)
	}
	w := httptest.NewRecorder()
	b.h.ServeHTTP(w, r)
	return w
}

// entrer fait tout le parcours et renvoie la destination et le cookie de session.
func (b *banc) entrer() (string, []*http.Cookie) {
	w := b.req("GET", "/auth/google", "", nil, "")
	u, _ := url.Parse(w.Header().Get("Location"))
	q := u.Query()
	w2 := b.req("GET", "/auth/retour?state="+q.Get("state")+"&code="+q.Get("nonce"), "", w.Result().Cookies(), "")
	var cs []*http.Cookie
	for _, c := range w2.Result().Cookies() {
		if c.Name == cSession {
			if !c.HttpOnly || !c.Secure || c.SameSite != http.SameSiteLaxMode {
				b.t.Error("cookie mal protégé")
			}
			cs = append(cs, c)
		}
	}
	return w2.Header().Get("Location"), cs
}

func (b *banc) verif(cs []*http.Cookie) int { return b.req("GET", "/auth/verif", "", cs, "").Code }

func TestEntree(t *testing.T) {
	b := ouvrir(t)
	ou, cs := b.entrer()
	if ou != "/" || b.verif(cs) != 204 {
		t.Fatal("invité refusé", ou)
	}
	if b.verif(nil) != 401 {
		t.Fatal("entrée sans cookie")
	}
	faux := *cs[0]
	faux.Value = "A" + faux.Value[1:]
	if b.verif([]*http.Cookie{&faux}) != 401 {
		t.Fatal("cookie modifié accepté")
	}
	p := b64.EncodeToString([]byte(`{"e":"le.chef@gmail.com","i":"admin","x":9999999999}`))
	if b.verif([]*http.Cookie{{Name: cSession, Value: p + "." + b64.EncodeToString([]byte("nimporte"))}}) != 401 {
		t.Fatal("cookie forgé accepté")
	}
	vieux := b64.EncodeToString([]byte(`{"e":"le.chef@gmail.com","i":"admin","x":1}`))
	if b.verif([]*http.Cookie{{Name: cSession, Value: vieux + "." + b.s.sceau(vieux)}}) != 401 {
		t.Fatal("cookie périmé accepté")
	}
	b.email = "inconnu@gmail.com"
	if ou, cs = b.entrer(); len(cs) != 0 || ou != "/entree.html#refus=inconnu%40gmail.com" {
		t.Fatal("inconnu", ou, cs)
	}
}

func TestJetonsRefuses(t *testing.T) {
	b := ouvrir(t)
	for n, v := range map[string]any{"iss": "https://mechant.test", "aud": "autre", "exp": 1, "nonce": "x", "email_verified": false, "email": ""} {
		b.change = func(m map[string]any) { m[n] = v }
		if ou, cs := b.entrer(); len(cs) != 0 || ou != "/entree.html#echec" {
			t.Error(n, "accepté", ou)
		}
	}
	w := b.req("GET", "/auth/google", "", nil, "")
	if l := b.req("GET", "/auth/retour?state=autre&code=x", "", w.Result().Cookies(), "").Header().Get("Location"); l != "/entree.html#expire" {
		t.Error("état non vérifié", l)
	}
	if l := b.req("GET", "/auth/retour?state=&code=x", "", nil, "").Header().Get("Location"); l != "/entree.html#expire" {
		t.Error("retour sans cookie", l)
	}
}

func TestListe(t *testing.T) {
	b := ouvrir(t)
	_, inv := b.entrer()
	b.email = "lechef@gmail.com" // même compte Gmail, sans le point
	_, adm := b.entrer()
	o := "https://art.test"
	code := func(m, c string, cs []*http.Cookie, o string) int { return b.req(m, "/auth/liste", c, cs, o).Code }
	for _, x := range []struct {
		n, m, c string
		cs      []*http.Cookie
		o       string
		veut    int
	}{
		{"anonyme", "GET", "", nil, "", 401},
		{"invité lit", "GET", "", inv, "", 403},
		{"invité ajoute", "POST", `{"email":"a@b.fr"}`, inv, o, 403},
		{"autre site", "POST", `{"email":"a@b.fr"}`, adm, "https://mechant.test", 403},
		{"sans origine", "POST", `{"email":"a@b.fr"}`, adm, "", 403},
		{"invalide", "POST", `{"email":"pas un mail"}`, adm, o, 400},
		{"sans domaine", "POST", `{"email":"a@b"}`, adm, o, 400},
		{"doublon", "POST", `{"email":"In.Vite+x@gmail.com"}`, adm, o, 409},
		{"retirer admin", "DELETE", `{"email":"le.chef@gmail.com"}`, adm, o, 409},
		{"absent", "DELETE", `{"email":"a@b.fr"}`, adm, o, 404},
		{"ajoute", "POST", `{"email":" A@B.fr "}`, adm, o, 200},
		{"retire invité", "DELETE", `{"email":"invite@gmail.com"}`, adm, o, 200},
	} {
		if g := code(x.m, x.c, x.cs, x.o); g != x.veut {
			t.Errorf("%s : %d au lieu de %d", x.n, g, x.veut)
		}
	}
	if b.verif(inv) != 401 {
		t.Error("l’invité retiré entre encore")
	}
	code("POST", `{"email":"invite@gmail.com"}`, adm, o)
	if b.verif(inv) != 401 {
		t.Error("l’ancienne session revit après réinscription")
	}
	b.email = "invite@gmail.com"
	if _, cs := b.entrer(); b.verif(cs) != 204 {
		t.Error("réinscrit mais refusé")
	}
	// Redémarrage : la liste et la clé sont relues, DEPART est ignoré.
	s2, err := nouveau(strings.TrimSuffix(b.s.fichier, "/liste.json"))
	if err != nil || len(s2.liste) != 2 || s2.acces("a@b.fr") == "" {
		t.Error("liste perdue au redémarrage", err)
	}
	b.h = s2.routes()
	if b.verif(adm) != 204 {
		t.Error("session perdue au redémarrage")
	}
	if b.req("POST", "/auth/sortie", "", adm, o).Result().Cookies()[0].MaxAge != -1 {
		t.Error("sortie")
	}
}
