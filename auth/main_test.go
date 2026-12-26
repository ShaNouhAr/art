package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"strings"
	"testing"
	"time"
)

const (
	o   = "https://art.test"
	cid = "cid.apps.googleusercontent.com"
	reg = `{"base":"https://art.test/","id":"` + cid + `","secret":"sec"}`
)

type banc struct {
	t      *testing.T
	s      *service
	h      http.Handler
	mdp    string
	email  string
	change func(map[string]any)
}

// ouvrir démarre une installation neuve, avec un faux Google.
func ouvrir(t *testing.T) *banc {
	b := &banc{t: t, email: "invite@gmail.com"}
	g := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		r.ParseForm()
		if r.Form.Get("code_verifier") == "" || r.Form.Get("client_secret") != "sec" || r.Form.Get("redirect_uri") != o+"/auth/retour" {
			w.WriteHeader(400)
			return
		}
		c := map[string]any{"iss": "https://accounts.google.com", "aud": cid, "exp": time.Now().Add(time.Hour).Unix(), "nonce": r.Form.Get("code"), "email": b.email, "email_verified": true}
		if b.change != nil {
			b.change(c)
		}
		j, _ := json.Marshal(c)
		json.NewEncoder(w).Encode(map[string]string{"id_token": "x." + b64.EncodeToString(j) + ".y"})
	}))
	t.Cleanup(g.Close)
	t.Setenv("URL_JETON", g.URL)
	s, mdp, err := nouveau(t.TempDir())
	if err != nil || len(mdp) != 20 {
		t.Fatal(err, mdp)
	}
	b.s, b.h, b.mdp = s, s.routes(), mdp
	return b
}

func (b *banc) req(m, u, corps string, cs []*http.Cookie, origine string) *httptest.ResponseRecorder {
	r := httptest.NewRequest(m, o+u, strings.NewReader(corps))
	r.Header.Set("X-Forwarded-Proto", "https")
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

func (b *banc) session(w *httptest.ResponseRecorder) (cs []*http.Cookie) {
	for _, c := range w.Result().Cookies() {
		if c.Name == cSession {
			if !c.HttpOnly || !c.Secure || c.SameSite != http.SameSiteLaxMode {
				b.t.Error("cookie mal protégé")
			}
			cs = append(cs, c)
		}
	}
	return
}

func (b *banc) local(mdp string) []*http.Cookie {
	j, _ := json.Marshal(map[string]string{"mdp": mdp})
	return b.session(b.req("POST", "/auth/local", string(j), nil, o))
}

func (b *banc) entrer() (string, []*http.Cookie) {
	w := b.req("GET", "/auth/google", "", nil, "")
	u, _ := url.Parse(w.Header().Get("Location"))
	q := u.Query()
	w2 := b.req("GET", "/auth/retour?state="+q.Get("state")+"&code="+q.Get("nonce"), "", w.Result().Cookies(), "")
	return w2.Header().Get("Location"), b.session(w2)
}

func (b *banc) verif(cs []*http.Cookie) int { return b.req("GET", "/auth/verif", "", cs, "").Code }

func (b *banc) veut(n string, w *httptest.ResponseRecorder, code int) {
	b.t.Helper()
	if w.Code != code {
		b.t.Errorf("%s : %d au lieu de %d %s", n, w.Code, code, w.Body)
	}
}

// regler configure Google et autorise l'invité, depuis le compte local.
func (b *banc) regler() []*http.Cookie {
	a := b.local(b.mdp)
	b.veut("réglages", b.req("PUT", "/auth/reglages", reg, a, o), 200)
	b.veut("ajout", b.req("POST", "/auth/liste", `{"email":"invite@gmail.com"}`, a, o), 200)
	return a
}

func TestCompteLocal(t *testing.T) {
	b := ouvrir(t)
	if b.verif(nil) != 401 || len(b.local("faux")) != 0 || len(b.local("")) != 0 {
		t.Fatal("entrée sans mot de passe")
	}
	a := b.local(b.mdp)
	if b.verif(a) != 204 || !strings.Contains(b.req("GET", "/auth/moi", "", a, "").Body.String(), `"admin":true`) {
		t.Fatal("mot de passe refusé")
	}
	b.veut("autre site", b.req("POST", "/auth/local", `{"mdp":"`+b.mdp+`"}`, nil, "https://mechant.test"), 403)
	d, _ := os.ReadFile(b.s.dossier + "/config.json")
	if strings.Contains(string(d), b.mdp) {
		t.Error("mot de passe en clair sur le disque")
	}
	autre := b.local(b.mdp)
	mdp := func(x, y string) *httptest.ResponseRecorder {
		return b.req("PUT", "/auth/mdp", `{"ancien":"`+x+`","nouveau":"`+y+`"}`, a, o)
	}
	b.veut("trop court", mdp(b.mdp, "court"), 400)
	b.veut("ancien faux", mdp("faux", "un nouveau mot"), 403)
	w := mdp(b.mdp, "un nouveau mot")
	b.veut("changement", w, 204)
	if b.verif(b.session(w)) != 204 || b.verif(autre) != 401 || len(b.local(b.mdp)) != 0 || len(b.local("un nouveau mot")) != 1 {
		t.Error("changement de mot de passe mal appliqué")
	}
	s2, mdp2, err := nouveau(b.s.dossier)
	if err != nil || mdp2 != "" || !s2.cfg.Local.bon("un nouveau mot") {
		t.Error("redémarrage", err)
	}
}

func TestFrein(t *testing.T) {
	b := ouvrir(t)
	for range 10 {
		b.s.frein.bloque("directe")
		b.s.frein.echec("directe")
	}
	b.veut("bloqué", b.req("POST", "/auth/local", `{"mdp":"`+b.mdp+`"}`, nil, o), 429)
	b.s.frein.debut = time.Now().Add(-time.Hour)
	if len(b.local(b.mdp)) != 1 {
		t.Error("toujours bloqué après l’attente")
	}
}

func TestReglages(t *testing.T) {
	b := ouvrir(t)
	etat := func() string { return strings.TrimSpace(b.req("GET", "/auth/etat", "", nil, "").Body.String()) }
	if etat() != `{"google":false,"local":true}` || b.req("GET", "/auth/google", "", nil, "").Header().Get("Location") != "/entree.html#echec" {
		t.Error("Google actif sans réglage")
	}
	a := b.local(b.mdp)
	b.veut("anonyme", b.req("GET", "/auth/reglages", "", nil, ""), 401)
	for _, x := range []string{`{"base":"art.test","id":"` + cid + `","secret":"s"}`, `{"base":"http://art.test","id":"` + cid + `","secret":"s"}`, `{"base":"https://art.test/x","id":"` + cid + `","secret":"s"}`, `{"base":"https://art.test","id":"cid","secret":"s"}`, `{"base":"https://art.test","id":"` + cid + `"}`} {
		b.veut(x, b.req("PUT", "/auth/reglages", x, a, o), 400)
	}
	w := b.req("PUT", "/auth/reglages", reg, a, o)
	b.veut("bon", w, 200)
	if strings.Contains(w.Body.String(), `"sec"`) || etat() != `{"google":true,"local":true}` {
		t.Error("secret renvoyé ou Google inactif", w.Body)
	}
	b.veut("sans retaper le secret", b.req("PUT", "/auth/reglages", `{"base":"https://art.test","id":"`+cid+`"}`, a, o), 200)
	if b.s.cfg.Secret != "sec" {
		t.Error("secret perdu")
	}
	b.veut("couper", b.req("DELETE", "/auth/reglages", "", a, o), 200)
	if etat() != `{"google":false,"local":true}` || b.verif(a) != 204 {
		t.Error("coupure")
	}
}

func TestGoogle(t *testing.T) {
	b := ouvrir(t)
	b.regler()
	ou, cs := b.entrer()
	if ou != "/" || b.verif(cs) != 204 {
		t.Fatal("invité refusé", ou)
	}
	faux := *cs[0]
	faux.Value = "A" + faux.Value[1:]
	p := b64.EncodeToString([]byte(`{"l":true,"i":"` + b.s.cfg.Local.ID + `","x":9999999999}`))
	vieux := b64.EncodeToString([]byte(`{"l":true,"i":"` + b.s.cfg.Local.ID + `","x":1}`))
	vide := b64.EncodeToString([]byte(`{"l":true,"x":9999999999}`))
	for n, v := range map[string]string{"modifié": faux.Value, "forgé": p + "." + b64.EncodeToString([]byte("nimporte")), "périmé": vieux + "." + b.s.sceau(vieux), "sans identifiant": vide + "." + b.s.sceau(vide)} {
		if b.verif([]*http.Cookie{{Name: cSession, Value: v}}) != 401 {
			t.Error("cookie", n, "accepté")
		}
	}
	b.email = "inconnu@gmail.com"
	if ou, cs = b.entrer(); len(cs) != 0 || ou != "/entree.html#refus=inconnu%40gmail.com" {
		t.Error("inconnu", ou, cs)
	}
	b.email = "invite@gmail.com"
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
	loc := b.regler()
	_, inv := b.entrer()
	b.veut("nommer un admin", b.req("POST", "/auth/liste", `{"email":"le.chef@gmail.com"}`, loc, o), 200)
	b.veut("nommer un admin", b.req("PATCH", "/auth/liste", `{"email":"le.chef@gmail.com","admin":true}`, loc, o), 200)
	b.email = "lechef@gmail.com" // même compte Gmail, sans le point
	_, adm := b.entrer()
	for _, x := range []struct {
		n, m, u, c string
		cs         []*http.Cookie
		o          string
		veut       int
	}{
		{"anonyme", "GET", "liste", "", nil, "", 401},
		{"invité lit", "GET", "liste", "", inv, "", 403},
		{"invité ajoute", "POST", "liste", `{"email":"a@b.fr"}`, inv, o, 403},
		{"invité se nomme", "PATCH", "liste", `{"email":"invite@gmail.com","admin":true}`, inv, o, 403},
		{"invité règle", "PUT", "reglages", reg, inv, o, 403},
		{"invité coupe le local", "PUT", "compte-local", `{"actif":false}`, inv, o, 403},
		{"invité mdp", "PUT", "mdp", `{}`, inv, o, 403},
		{"autre site", "POST", "liste", `{"email":"a@b.fr"}`, adm, "https://mechant.test", 403},
		{"sans origine", "POST", "liste", `{"email":"a@b.fr"}`, adm, "", 403},
		{"invalide", "POST", "liste", `{"email":"pas un mail"}`, adm, o, 400},
		{"sans domaine", "POST", "liste", `{"email":"a@b"}`, adm, o, 400},
		{"doublon", "POST", "liste", `{"email":"In.Vite+x@gmail.com"}`, adm, o, 409},
		{"se retirer", "DELETE", "liste", `{"email":"lechef@gmail.com"}`, adm, o, 409},
		{"se rétrograder", "PATCH", "liste", `{"email":"le.chef@gmail.com"}`, adm, o, 409},
		{"couper Google depuis Google", "DELETE", "reglages", ``, adm, o, 409},
		{"absent", "DELETE", "liste", `{"email":"a@b.fr"}`, adm, o, 404},
		{"ajoute", "POST", "liste", `{"email":" A@B.fr "}`, adm, o, 200},
		{"retire invité", "DELETE", "liste", `{"email":"invite@gmail.com"}`, adm, o, 200},
	} {
		b.veut(x.n, b.req(x.m, "/auth/"+x.u, x.c, x.cs, x.o), x.veut)
	}
	if b.verif(inv) != 401 {
		t.Error("l’invité retiré entre encore")
	}
	b.veut("remis", b.req("POST", "/auth/liste", `{"email":"invite@gmail.com"}`, adm, o), 200)
	if b.verif(inv) != 401 {
		t.Error("l’ancienne session revit après réinscription")
	}
	s2, _, err := nouveau(b.s.dossier)
	if err != nil || len(s2.liste) != 3 {
		t.Fatal("liste perdue au redémarrage", err)
	}
	b.s, b.h = s2, s2.routes()
	if b.verif(adm) != 204 || b.verif(loc) != 204 {
		t.Error("session perdue au redémarrage")
	}
	b.veut("rétrograder", b.req("PATCH", "/auth/liste", `{"email":"le.chef@gmail.com","admin":false}`, loc, o), 200)
	b.veut("ex-admin", b.req("GET", "/auth/liste", "", adm, ""), 403)
}

func TestCouperLocal(t *testing.T) {
	b := ouvrir(t)
	off, on := `{"actif":false}`, `{"actif":true}`
	loc := b.regler()
	b.veut("depuis le compte local", b.req("PUT", "/auth/compte-local", off, loc, o), 409)
	b.veut("nommer", b.req("PATCH", "/auth/liste", `{"email":"invite@gmail.com","admin":true}`, loc, o), 200)
	_, adm := b.entrer()
	b.veut("vide", b.req("PUT", "/auth/compte-local", `{}`, adm, o), 400)
	b.veut("couper", b.req("PUT", "/auth/compte-local", off, adm, o), 200)
	if b.verif(loc) != 401 || len(b.local(b.mdp)) != 0 || !strings.Contains(b.req("GET", "/auth/etat", "", nil, "").Body.String(), `"local":false`) {
		t.Error("le compte local entre encore")
	}
	b.veut("changer Google sans secours", b.req("PUT", "/auth/reglages", reg, adm, o), 409)
	b.veut("changer le mot de passe", b.req("PUT", "/auth/mdp", `{"ancien":"`+b.mdp+`","nouveau":"un nouveau mot"}`, adm, o), 204)
	s2, _, err := nouveau(b.s.dossier)
	if err != nil || !s2.cfg.Local.Coupe {
		t.Error("réactivé tout seul", err)
	}
	b.veut("réactiver", b.req("PUT", "/auth/compte-local", on, adm, o), 200)
	if len(b.local("un nouveau mot")) != 1 || b.verif(loc) != 401 {
		t.Error("pas réactivé, ou ancienne session revenue")
	}
	loc = b.local("un nouveau mot")
	b.veut("recouper", b.req("PUT", "/auth/compte-local", off, adm, o), 200)
	b.veut("réactiver encore", b.req("PUT", "/auth/compte-local", on, adm, o), 200)
	if b.verif(loc) != 401 {
		t.Error("session locale revenue après réactivation")
	}
	b.veut("recouper", b.req("PUT", "/auth/compte-local", off, adm, o), 200)
	mdp, err := b.s.refaireMdp()
	if err != nil || len(b.local(mdp)) != 1 {
		t.Error("l’issue de secours ne réactive pas", err)
	}
}
