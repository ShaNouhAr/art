// art-auth : compte administrateur local, connexion Google facultative et liste des e-mails autorisés pour Art.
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
	"fmt"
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
	ID       string     `json:"id"`
	Email    string     `json:"email"`
	Admin    bool       `json:"admin,omitempty"`
	Ajoute   time.Time  `json:"ajoute"`
	Nom      string     `json:"nom,omitempty"`
	Suspendu bool       `json:"suspendu,omitempty"`
	Quota    int        `json:"quota,omitempty"` // Mio, 0 pour le maximum
	Fin      *time.Time `json:"fin,omitempty"`
	Vu       *time.Time `json:"vu,omitempty"`
	Tour     int        `json:"tour,omitempty"` // change pour fermer toutes les sessions sans toucher au Club
}

type session struct {
	Email string `json:"e,omitempty"`
	Local bool   `json:"l,omitempty"` // compte administrateur local
	ID    string `json:"i"`           // change quand l'entrée ou le mot de passe est refait : les anciennes sessions tombent
	Tour  int    `json:"t,omitempty"`
	Fin   int64  `json:"x"`
}

type config struct {
	Base   string `json:"base,omitempty"` // adresse publique, https://art.example.com
	ID     string `json:"google_id,omitempty"`
	Secret string `json:"google_secret,omitempty"`
	Local  local  `json:"local"`
}

type compte struct {
	Email string
	Local bool
	Admin bool
}

type service struct {
	urlAuth, urlJeton string
	dossier           string
	cle               []byte
	mu                sync.RWMutex
	cfg               config
	liste             []entree
	frein             frein
	club              *club
	http              *http.Client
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
	if err := ecrire(filepath.Join(s.dossier, "liste.json"), b); err != nil {
		return err
	}
	s.liste = l
	return nil
}

func (s *service) enregistrerConfig(c config) error {
	b, _ := json.MarshalIndent(c, "", "  ")
	if err := ecrire(filepath.Join(s.dossier, "config.json"), b); err != nil {
		return err
	}
	s.cfg = c
	return nil
}

func (s *service) config() config {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return s.cfg
}

func (c config) google() bool { return c.Base != "" && c.ID != "" && c.Secret != "" }

// acces renvoie l'entrée de l'e-mail dans la liste, si elle peut entrer.
func (s *service) acces(email string) (entree, bool) {
	n := norme(email)
	s.mu.RLock()
	defer s.mu.RUnlock()
	for _, e := range s.liste {
		if norme(e.Email) == n {
			return e, e.ouvert()
		}
	}
	return entree{}, false
}

func (s *service) sceau(p string) string {
	m := hmac.New(sha256.New, s.cle)
	m.Write([]byte(p))
	return b64.EncodeToString(m.Sum(nil))
}

func (s *service) qui(r *http.Request) (compte, bool) {
	c, err := r.Cookie(cSession)
	if err != nil {
		return compte{}, false
	}
	p, sig, ok := strings.Cut(c.Value, ".")
	if !ok || !hmac.Equal([]byte(sig), []byte(s.sceau(p))) {
		return compte{}, false
	}
	var x session
	b, err := b64.DecodeString(p)
	if err != nil || json.Unmarshal(b, &x) != nil || x.ID == "" || time.Now().Unix() > x.Fin {
		return compte{}, false
	}
	if x.Local {
		l := s.config().Local
		return compte{Local: true, Admin: true}, x.ID == l.ID && !l.Coupe
	}
	e, ok := s.acces(x.Email)
	return compte{Email: e.Email, Admin: e.Admin}, ok && e.ID == x.ID && e.Tour == x.Tour
}

func (s *service) ouvrir(w http.ResponseWriter, r *http.Request, x session) {
	x.Fin = time.Now().Add(duree).Unix()
	b, _ := json.Marshal(x)
	v := b64.EncodeToString(b)
	cookie(w, r, cSession, v+"."+s.sceau(v), "/", duree)
}

// https dit si le navigateur est en HTTPS : c'est le proxy placé devant qui le sait.
func enHTTPS(r *http.Request) bool {
	return r.TLS != nil || strings.EqualFold(r.Header.Get("X-Forwarded-Proto"), "https")
}

func cookie(w http.ResponseWriter, r *http.Request, n, v, chemin string, d time.Duration) {
	c := &http.Cookie{Name: n, Value: v, Path: chemin, MaxAge: int(d.Seconds()), HttpOnly: true, Secure: enHTTPS(r), SameSite: http.SameSiteLaxMode}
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

func (c config) retour() string { return c.Base + "/auth/retour" }

func (s *service) versGoogle(w http.ResponseWriter, r *http.Request) {
	g := s.config()
	if !g.google() {
		s.versEntree(w, r, "echec")
		return
	}
	if u, err := url.Parse(g.Base); err != nil || r.Host != u.Host { // les cookies doivent être posés sur le domaine où Google renvoie
		http.Redirect(w, r, g.Base+"/auth/google", http.StatusSeeOther)
		return
	}
	etat, nonce, verif := alea(), alea(), alea()
	cookie(w, r, cEtat, etat+"."+nonce+"."+verif, "/auth", 10*time.Minute)
	h := sha256.Sum256([]byte(verif))
	q := url.Values{"client_id": {g.ID}, "redirect_uri": {g.retour()}, "response_type": {"code"}, "scope": {"openid email"}, "state": {etat}, "nonce": {nonce},
		"code_challenge": {b64.EncodeToString(h[:])}, "code_challenge_method": {"S256"}, "prompt": {"select_account"}}
	http.Redirect(w, r, s.urlAuth+"?"+q.Encode(), http.StatusSeeOther)
}

func (s *service) versEntree(w http.ResponseWriter, r *http.Request, f string) {
	http.Redirect(w, r, "/entree.html#"+f, http.StatusSeeOther)
}

func (s *service) auRetour(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	c, err := r.Cookie(cEtat)
	cookie(w, r, cEtat, "", "/auth", 0)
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
	e, ok := s.acces(email)
	if !ok {
		s.versEntree(w, r, "refus="+url.QueryEscape(email))
		return
	}
	s.ouvrir(w, r, session{Email: e.Email, ID: e.ID, Tour: e.Tour})
	http.Redirect(w, r, "/", http.StatusSeeOther)
}

// echanger troque le code contre l'identité. Le jeton vient directement de Google en TLS :
// OpenID Connect (3.1.3.7) dispense alors d'en vérifier la signature.
func (s *service) echanger(r *http.Request, code, nonce, verif string) (string, error) {
	g := s.config()
	req, err := http.NewRequestWithContext(r.Context(), "POST", s.urlJeton, strings.NewReader(url.Values{"code": {code}, "client_id": {g.ID}, "client_secret": {g.Secret},
		"redirect_uri": {g.retour()}, "grant_type": {"authorization_code"}, "code_verifier": {verif}}.Encode()))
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
	case i.Aud != g.ID, i.Nonce != nonce, time.Now().Unix() > i.Exp+60:
		return "", errors.New("jeton refusé")
	case i.Email == "" || !i.Verifie:
		return "", errors.New("e-mail non vérifié")
	}
	return strings.ToLower(i.Email), nil
}

func (s *service) routes() http.Handler {
	m := http.NewServeMux()
	s.installerClub(m)
	m.HandleFunc("GET /auth/google", s.versGoogle)
	m.HandleFunc("GET /auth/retour", s.auRetour)
	m.HandleFunc("GET /auth/etat", func(w http.ResponseWriter, r *http.Request) {
		c := s.config()
		repondre(w, 200, map[string]bool{"google": c.google(), "local": !c.Local.Coupe})
	})
	m.HandleFunc("POST /auth/local", s.entreeLocale)
	m.HandleFunc("GET /auth/verif", func(w http.ResponseWriter, r *http.Request) {
		if _, ok := s.qui(r); !ok {
			w.WriteHeader(401)
			return
		}
		w.WriteHeader(204)
	})
	m.HandleFunc("GET /auth/moi", func(w http.ResponseWriter, r *http.Request) {
		c, ok := s.qui(r)
		if !ok {
			erreur(w, 401, "Connexion nécessaire.")
			return
		}
		if !c.Local {
			s.vu(c.Email)
		}
		repondre(w, 200, map[string]any{"email": c.Email, "local": c.Local, "admin": c.Admin})
	})
	m.HandleFunc("POST /auth/sortie", func(w http.ResponseWriter, r *http.Request) {
		cookie(w, r, cSession, "", "/", 0)
		w.WriteHeader(204)
	})
	m.HandleFunc("GET /auth/espace", s.espace)
	m.HandleFunc("POST /auth/deconnecter", s.deconnecter)
	m.HandleFunc("GET /auth/liste", s.admin(s.voirListe))
	m.HandleFunc("POST /auth/liste", s.admin(s.changerListe))
	m.HandleFunc("PATCH /auth/liste", s.admin(s.changerListe))
	m.HandleFunc("DELETE /auth/liste", s.admin(s.changerListe))
	m.HandleFunc("GET /auth/reglages", s.admin(s.voirReglages))
	m.HandleFunc("PUT /auth/reglages", s.admin(s.changerReglages))
	m.HandleFunc("DELETE /auth/reglages", s.admin(s.couperGoogle))
	m.HandleFunc("PUT /auth/compte-local", s.admin(s.changerLocal))
	m.HandleFunc("PUT /auth/mdp", s.admin(s.changerMdp))
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "no-referrer")
		if r.Method != "GET" && r.Method != "HEAD" && !memeSite(r) {
			erreur(w, 403, "Requête refusée.")
			return
		}
		m.ServeHTTP(w, r)
	})
}

func lireJSON(f string, v any) error {
	b, err := os.ReadFile(f)
	if err != nil {
		return err
	}
	return json.Unmarshal(b, v)
}

// nouveau charge les données. Le mot de passe renvoyé n'est rempli que s'il vient d'être créé.
func nouveau(dossier string) (*service, string, error) {
	s := &service{dossier: dossier, urlAuth: env("URL_AUTH", "https://accounts.google.com/o/oauth2/v2/auth"), urlJeton: env("URL_JETON", "https://oauth2.googleapis.com/token"),
		http: &http.Client{Timeout: 10 * time.Second}, club: &club{dir: dossier}}
	fc := filepath.Join(dossier, "cle")
	var err error
	if s.cle, err = os.ReadFile(fc); errors.Is(err, os.ErrNotExist) {
		s.cle = []byte(alea())
		err = ecrire(fc, s.cle)
	}
	if err != nil {
		return nil, "", err
	}
	if len(s.cle) < 32 {
		return nil, "", errors.New("clé trop courte")
	}
	if err = lireJSON(filepath.Join(dossier, "liste.json"), &s.liste); err != nil && !errors.Is(err, os.ErrNotExist) {
		return nil, "", fmt.Errorf("liste.json : %w", err)
	}
	if err = lireJSON(filepath.Join(dossier, "config.json"), &s.cfg); err != nil && !errors.Is(err, os.ErrNotExist) {
		return nil, "", fmt.Errorf("config.json : %w", err)
	}
	if s.cfg.Local.ID != "" {
		return s, "", nil
	}
	mdp, err := s.refaireMdp()
	return s, mdp, err
}

func main() {
	s, mdp, err := nouveau(env("DONNEES", "/donnees"))
	if err != nil {
		log.Fatal(err)
	}
	if len(os.Args) > 1 {
		if os.Args[1] != "nouveau-mdp" {
			log.Fatal("commande inconnue ; il existe : nouveau-mdp")
		}
		if mdp == "" {
			if mdp, err = s.refaireMdp(); err != nil {
				log.Fatal(err)
			}
		}
		fmt.Println("Nouveau mot de passe administrateur :", mdp)
		fmt.Println("Redémarre art-auth pour l'appliquer.")
		return
	}
	if mdp != "" {
		log.Print("Compte administrateur créé. Mot de passe : ", mdp)
	}
	log.Print("art-auth prêt, ", len(s.liste), " comptes Google autorisés, connexion Google ", map[bool]string{true: "active", false: "à régler dans le panel"}[s.cfg.google()])
	srv := &http.Server{Addr: env("ECOUTE", ":8080"), Handler: s.routes(), ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 10 * time.Second, WriteTimeout: 20 * time.Second, IdleTimeout: 60 * time.Second, MaxHeaderBytes: 16 << 10}
	log.Fatal(srv.ListenAndServe())
}
