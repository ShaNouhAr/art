// art-auth : connexion Google et liste des e-mails autorisés pour Art.
// nginx interroge /auth/verif avant de servir chaque fichier.
package main

import (
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/json"
	"errors"
	"io"
	"log"
	"net/http"
	"net/mail"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

const (
	cSession = "art_s"
	cEtat    = "art_e"
	duree    = 365 * 24 * time.Hour
	maxListe = 500
)

type entree struct {
	ID     string    `json:"id"`
	Email  string    `json:"email"`
	Ajoute time.Time `json:"ajoute"`
}

type session struct {
	Email string `json:"e"`
	ID    string `json:"i"` // identifiant de l'entrée : retirer puis remettre un e-mail annule les anciennes sessions
	Fin   int64  `json:"x"`
}

type service struct {
	base                       *url.URL
	id, secret, admin          string
	urlAuth, urlJeton, fichier string
	cle                        []byte
	mu                         sync.RWMutex
	liste                      []entree
	http                       *http.Client
}

var b64 = base64.RawURLEncoding

func alea() string { b := make([]byte, 32); rand.Read(b); return b64.EncodeToString(b) }

func env(k, def string) string {
	if v := strings.TrimSpace(os.Getenv(k)); v != "" {
		return v
	}
	return def
}

// norme donne la forme de comparaison : Gmail ignore les points et ce qui suit « + ».
func norme(e string) string {
	e = strings.ToLower(strings.TrimSpace(e))
	i := strings.LastIndexByte(e, '@')
	if i < 1 {
		return e
	}
	nom, dom := e[:i], e[i+1:]
	if dom == "gmail.com" || dom == "googlemail.com" {
		nom, _, _ = strings.Cut(nom, "+")
		return strings.ReplaceAll(nom, ".", "") + "@gmail.com"
	}
	return e
}

func valide(e string) (string, bool) {
	e = strings.ToLower(strings.TrimSpace(e))
	a, err := mail.ParseAddress(e)
	if err != nil || a.Address != e || len(e) > 254 || strings.ContainsAny(e, " \"<>") || !strings.Contains(e[strings.LastIndexByte(e, '@')+1:], ".") {
		return "", false
	}
	return e, true
}

func ecrire(f string, b []byte) error {
	t, err := os.CreateTemp(filepath.Dir(f), ".tmp-*")
	if err != nil {
		return err
	}
	defer os.Remove(t.Name())
	if _, err = t.Write(b); err == nil {
		err = t.Sync()
	}
	if e := t.Close(); err == nil {
		err = e
	}
	if err != nil {
		return err
	}
	return os.Rename(t.Name(), f)
}

func (s *service) enregistrer(l []entree) error {
	b, _ := json.MarshalIndent(l, "", "  ")
	if err := ecrire(s.fichier, b); err != nil {
		return err
	}
	s.liste = l
	return nil
}

// acces renvoie l'identifiant d'entrée de l'e-mail, ou "" s'il n'est pas autorisé.
func (s *service) acces(email string) string {
	n := norme(email)
	if n == norme(s.admin) {
		return "admin"
	}
	s.mu.RLock()
	defer s.mu.RUnlock()
	for _, e := range s.liste {
		if norme(e.Email) == n {
			return e.ID
		}
	}
	return ""
}

func (s *service) sceau(p string) string {
	m := hmac.New(sha256.New, s.cle)
	m.Write([]byte(p))
	return b64.EncodeToString(m.Sum(nil))
}

func (s *service) qui(r *http.Request) (string, bool) {
	c, err := r.Cookie(cSession)
	if err != nil {
		return "", false
	}
	p, sig, ok := strings.Cut(c.Value, ".")
	if !ok || !hmac.Equal([]byte(sig), []byte(s.sceau(p))) {
		return "", false
	}
	var x session
	b, err := b64.DecodeString(p)
	if err != nil || json.Unmarshal(b, &x) != nil || time.Now().Unix() > x.Fin {
		return "", false
	}
	id := s.acces(x.Email)
	return x.Email, id != "" && id == x.ID
}

func (s *service) estAdmin(e string) bool { return norme(e) == norme(s.admin) }

func cookie(w http.ResponseWriter, n, v, chemin string, d time.Duration) {
	c := &http.Cookie{Name: n, Value: v, Path: chemin, MaxAge: int(d.Seconds()), HttpOnly: true, Secure: true, SameSite: http.SameSiteLaxMode}
	if d <= 0 {
		c.MaxAge = -1
	}
	http.SetCookie(w, c)
}

func repondre(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(code)
	json.NewEncoder(w).Encode(v)
}

func erreur(w http.ResponseWriter, code int, m string) {
	repondre(w, code, map[string]string{"erreur": m})
}

func (s *service) retour() string { return s.base.String() + "/auth/retour" }

func (s *service) versGoogle(w http.ResponseWriter, r *http.Request) {
	if r.Host != s.base.Host { // les cookies doivent être posés sur le domaine où Google renvoie
		http.Redirect(w, r, s.base.String()+"/auth/google", http.StatusSeeOther)
		return
	}
	etat, nonce, verif := alea(), alea(), alea()
	cookie(w, cEtat, etat+"."+nonce+"."+verif, "/auth", 10*time.Minute)
	h := sha256.Sum256([]byte(verif))
	q := url.Values{"client_id": {s.id}, "redirect_uri": {s.retour()}, "response_type": {"code"}, "scope": {"openid email"}, "state": {etat}, "nonce": {nonce},
		"code_challenge": {b64.EncodeToString(h[:])}, "code_challenge_method": {"S256"}, "prompt": {"select_account"}}
	http.Redirect(w, r, s.urlAuth+"?"+q.Encode(), http.StatusSeeOther)
}

func (s *service) versEntree(w http.ResponseWriter, r *http.Request, f string) {
	http.Redirect(w, r, "/entree.html#"+f, http.StatusSeeOther)
}

func (s *service) auRetour(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	c, err := r.Cookie(cEtat)
	cookie(w, cEtat, "", "/auth", 0)
	if q.Get("error") != "" {
		s.versEntree(w, r, "annule")
		return
	}
	var p []string
	if err == nil {
		p = strings.Split(c.Value, ".")
	}
	if len(p) != 3 || q.Get("code") == "" || subtle.ConstantTimeCompare([]byte(p[0]), []byte(q.Get("state"))) != 1 {
		s.versEntree(w, r, "expire")
		return
	}
	email, err := s.echanger(r, q.Get("code"), p[1], p[2])
	if err != nil {
		log.Print("connexion Google : ", err)
		s.versEntree(w, r, "echec")
		return
	}
	id := s.acces(email)
	if id == "" {
		s.versEntree(w, r, "refus="+url.QueryEscape(email))
		return
	}
	b, _ := json.Marshal(session{email, id, time.Now().Add(duree).Unix()})
	v := b64.EncodeToString(b)
	cookie(w, cSession, v+"."+s.sceau(v), "/", duree)
	http.Redirect(w, r, "/", http.StatusSeeOther)
}

// echanger troque le code contre l'identité. Le jeton vient directement de Google en TLS :
// OpenID Connect (3.1.3.7) dispense alors d'en vérifier la signature.
func (s *service) echanger(r *http.Request, code, nonce, verif string) (string, error) {
	req, err := http.NewRequestWithContext(r.Context(), "POST", s.urlJeton, strings.NewReader(url.Values{"code": {code}, "client_id": {s.id}, "client_secret": {s.secret},
		"redirect_uri": {s.retour()}, "grant_type": {"authorization_code"}, "code_verifier": {verif}}.Encode()))
	if err != nil {
		return "", err
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	rep, err := s.http.Do(req)
	if err != nil {
		return "", errors.New("Google injoignable")
	}
	defer rep.Body.Close()
	var j struct {
		Jeton  string `json:"id_token"`
		Erreur string `json:"error"`
	}
	if err = json.NewDecoder(io.LimitReader(rep.Body, 64<<10)).Decode(&j); err != nil || rep.StatusCode != 200 {
		return "", errors.New("réponse " + rep.Status + " " + j.Erreur)
	}
	t := strings.Split(j.Jeton, ".")
	if len(t) != 3 {
		return "", errors.New("jeton illisible")
	}
	b, err := b64.DecodeString(t[1])
	var i struct {
		Iss     string `json:"iss"`
		Aud     string `json:"aud"`
		Exp     int64  `json:"exp"`
		Nonce   string `json:"nonce"`
		Email   string `json:"email"`
		Verifie bool   `json:"email_verified"`
	}
	if err != nil || json.Unmarshal(b, &i) != nil {
		return "", errors.New("jeton illisible")
	}
	switch {
	case i.Iss != "https://accounts.google.com" && i.Iss != "accounts.google.com":
		return "", errors.New("émetteur inattendu")
	case i.Aud != s.id, i.Nonce != nonce, time.Now().Unix() > i.Exp+60:
		return "", errors.New("jeton refusé")
	case i.Email == "" || !i.Verifie:
		return "", errors.New("e-mail non vérifié")
	}
	return strings.ToLower(i.Email), nil
}

func (s *service) memeSite(r *http.Request) bool { return r.Header.Get("Origin") == s.base.String() }

func (s *service) gestion(w http.ResponseWriter, r *http.Request) {
	e, ok := s.qui(r)
	if !ok {
		erreur(w, 401, "Connexion nécessaire.")
		return
	}
	if !s.estAdmin(e) {
		erreur(w, 403, "Réservé à l’administrateur.")
		return
	}
	if r.Method != "GET" {
		if !s.memeSite(r) {
			erreur(w, 403, "Requête refusée.")
			return
		}
		var d struct{ Email string }
		if json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024)).Decode(&d) != nil {
			erreur(w, 400, "Requête illisible.")
			return
		}
		m, bon := valide(d.Email)
		if !bon {
			erreur(w, 400, "Cette adresse e-mail n’est pas valide.")
			return
		}
		if s.estAdmin(m) {
			erreur(w, 409, "L’administrateur a toujours accès.")
			return
		}
		s.mu.Lock()
		l, n, vu := make([]entree, 0, len(s.liste)+1), norme(m), false
		for _, x := range s.liste {
			if norme(x.Email) == n {
				vu = true
				if r.Method == "DELETE" {
					continue
				}
			}
			l = append(l, x)
		}
		var code int
		var msg string
		switch {
		case r.Method == "DELETE" && !vu:
			code, msg = 404, "Cette adresse n’est plus dans la liste."
		case r.Method == "POST" && vu:
			code, msg = 409, "Cette adresse a déjà accès."
		case r.Method == "POST" && len(l) >= maxListe:
			code, msg = 409, "La liste est pleine."
		default:
			if r.Method == "POST" {
				l = append(l, entree{alea()[:12], m, time.Now().UTC().Truncate(time.Second)})
			}
			if err := s.enregistrer(l); err != nil {
				log.Print("liste : ", err)
				code, msg = 500, "La liste n’a pas pu être enregistrée."
			}
		}
		s.mu.Unlock()
		if code != 0 {
			erreur(w, code, msg)
			return
		}
	}
	type ligne struct {
		Email  string     `json:"email"`
		Admin  bool       `json:"admin,omitempty"`
		Ajoute *time.Time `json:"ajoute,omitempty"`
	}
	out := []ligne{{Email: s.admin, Admin: true}}
	s.mu.RLock()
	for _, x := range s.liste {
		out = append(out, ligne{Email: x.Email, Ajoute: &x.Ajoute})
	}
	s.mu.RUnlock()
	repondre(w, 200, out)
}

func (s *service) routes() http.Handler {
	m := http.NewServeMux()
	m.HandleFunc("GET /auth/google", s.versGoogle)
	m.HandleFunc("GET /auth/retour", s.auRetour)
	m.HandleFunc("GET /auth/verif", func(w http.ResponseWriter, r *http.Request) {
		if _, ok := s.qui(r); !ok {
			w.WriteHeader(401)
			return
		}
		w.WriteHeader(204)
	})
	m.HandleFunc("GET /auth/moi", func(w http.ResponseWriter, r *http.Request) {
		e, ok := s.qui(r)
		if !ok {
			erreur(w, 401, "Connexion nécessaire.")
			return
		}
		repondre(w, 200, map[string]any{"email": e, "admin": s.estAdmin(e)})
	})
	m.HandleFunc("POST /auth/sortie", func(w http.ResponseWriter, r *http.Request) {
		if !s.memeSite(r) {
			erreur(w, 403, "Requête refusée.")
			return
		}
		cookie(w, cSession, "", "/", 0)
		w.WriteHeader(204)
	})
	for _, v := range []string{"GET", "POST", "DELETE"} {
		m.HandleFunc(v+" /auth/liste", s.gestion)
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "no-referrer")
		m.ServeHTTP(w, r)
	})
}

func nouveau(dossier string) (*service, error) {
	b, err := url.Parse(strings.TrimRight(env("BASE", ""), "/"))
	if err != nil || b.Host == "" {
		return nil, errors.New("BASE manquante")
	}
	s := &service{base: b, id: env("GOOGLE_CLIENT_ID", ""), secret: env("GOOGLE_CLIENT_SECRET", ""), fichier: filepath.Join(dossier, "liste.json"),
		urlAuth: env("URL_AUTH", "https://accounts.google.com/o/oauth2/v2/auth"), urlJeton: env("URL_JETON", "https://oauth2.googleapis.com/token"),
		http: &http.Client{Timeout: 10 * time.Second}}
	var ok bool
	if s.admin, ok = valide(env("ADMIN", "")); !ok || s.id == "" || s.secret == "" {
		return nil, errors.New("ADMIN, GOOGLE_CLIENT_ID ou GOOGLE_CLIENT_SECRET manquant")
	}
	fc := filepath.Join(dossier, "cle")
	if s.cle, err = os.ReadFile(fc); errors.Is(err, os.ErrNotExist) {
		s.cle = []byte(alea())
		err = ecrire(fc, s.cle)
	}
	if err != nil {
		return nil, err
	}
	if len(s.cle) < 32 {
		return nil, errors.New("clé trop courte")
	}
	d, err := os.ReadFile(s.fichier)
	if errors.Is(err, os.ErrNotExist) { // premier démarrage : comptes de départ
		var l []entree
		for _, e := range strings.Fields(env("DEPART", "")) {
			if m, ok := valide(e); ok && !s.estAdmin(m) {
				l = append(l, entree{alea()[:12], m, time.Now().UTC().Truncate(time.Second)})
			}
		}
		return s, s.enregistrer(l)
	}
	if err != nil {
		return nil, err
	}
	return s, json.Unmarshal(d, &s.liste)
}

func main() {
	s, err := nouveau(env("DONNEES", "/donnees"))
	if err != nil {
		log.Fatal(err)
	}
	log.Print("art-auth prêt, ", len(s.liste)+1, " comptes autorisés")
	srv := &http.Server{Addr: env("ECOUTE", ":8080"), Handler: s.routes(), ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 10 * time.Second, WriteTimeout: 20 * time.Second, IdleTimeout: 60 * time.Second, MaxHeaderBytes: 16 << 10}
	log.Fatal(srv.ListenAndServe())
}
