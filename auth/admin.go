package main

import (
	"crypto/pbkdf2"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/json"
	"log"
	"net/http"
	"net/url"
	"strings"
	"sync"
	"time"
	"unicode/utf8"
)

const (
	tours  = 600000
	mdpMin = 12
	mdpMax = 200
)

// local est le compte administrateur sans Google. Seule l'empreinte du mot de passe est gardée.
type local struct {
	ID        string `json:"id"`
	Sel       string `json:"sel"`
	Empreinte string `json:"empreinte"`
	Coupe     bool   `json:"coupe,omitempty"` // connexion locale désactivée
}

func empreinte(mdp, sel string) string {
	b, err := pbkdf2.Key(sha256.New, mdp, []byte(sel), tours, 32)
	if err != nil {
		panic(err)
	}
	return b64.EncodeToString(b)
}

func nouveauLocal(mdp string) local {
	sel := alea()
	return local{ID: alea()[:12], Sel: sel, Empreinte: empreinte(mdp, sel)}
}

func (l local) bon(mdp string) bool {
	return len(mdp) <= mdpMax*4 && subtle.ConstantTimeCompare([]byte(empreinte(mdp, l.Sel)), []byte(l.Empreinte)) == 1
}

// refaireMdp crée un mot de passe et réactive le compte local : c'est aussi l'issue de secours.
func (s *service) refaireMdp() (string, error) {
	mdp := alea()[:20]
	s.mu.Lock()
	defer s.mu.Unlock()
	c := s.cfg
	c.Local = nouveauLocal(mdp)
	return mdp, s.enregistrerConfig(c)
}

// frein limite les essais de mot de passe : 10 échecs par adresse et 60 en tout par quart d'heure.
type frein struct {
	calcul sync.Mutex // un seul calcul d'empreinte à la fois
	mu     sync.Mutex
	debut  time.Time
	echecs map[string]int
	total  int
}

func (f *frein) bloque(ip string) bool {
	f.mu.Lock()
	defer f.mu.Unlock()
	if time.Since(f.debut) > 15*time.Minute {
		f.debut, f.echecs, f.total = time.Now(), map[string]int{}, 0
	}
	return f.total >= 60 || f.echecs[ip] >= 10
}

func (f *frein) echec(ip string) {
	f.mu.Lock()
	f.echecs[ip]++
	f.total++
	f.mu.Unlock()
}

func adresse(r *http.Request) string {
	if ip := r.Header.Get("X-Real-IP"); ip != "" && len(ip) < 64 {
		return ip
	}
	return "directe"
}

// verifier contrôle le mot de passe local et répond lui-même en cas de refus.
func (s *service) verifier(w http.ResponseWriter, r *http.Request, mdp string) bool {
	s.frein.calcul.Lock()
	defer s.frein.calcul.Unlock()
	ip := adresse(r)
	if s.frein.bloque(ip) {
		erreur(w, 429, "Trop d’essais. Réessaie dans un quart d’heure.")
		return false
	}
	if !s.config().Local.bon(mdp) {
		s.frein.echec(ip)
		erreur(w, 403, "Mot de passe incorrect.")
		return false
	}
	return true
}

func memeSite(r *http.Request) bool {
	u, err := url.Parse(r.Header.Get("Origin"))
	return err == nil && u.Host != "" && u.Host == r.Host
}

func lire(w http.ResponseWriter, r *http.Request, v any) bool {
	if json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(v) != nil {
		erreur(w, 400, "Requête illisible.")
		return false
	}
	return true
}

func (s *service) entreeLocale(w http.ResponseWriter, r *http.Request) {
	var d struct{ Mdp string }
	if s.config().Local.Coupe {
		erreur(w, 403, "Le compte administrateur local est désactivé.")
		return
	}
	if !lire(w, r, &d) || !s.verifier(w, r, d.Mdp) {
		return
	}
	s.ouvrir(w, r, session{Local: true, ID: s.config().Local.ID})
	w.WriteHeader(204)
}

type action func(http.ResponseWriter, *http.Request, compte)

func (s *service) admin(f action) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		c, ok := s.qui(r)
		switch {
		case !ok:
			erreur(w, 401, "Connexion nécessaire.")
		case !c.Admin:
			erreur(w, 403, "Réservé aux administrateurs.")
		default:
			f(w, r, c)
		}
	}
}

func (s *service) changerMdp(w http.ResponseWriter, r *http.Request, c compte) {
	var d struct{ Ancien, Nouveau string }
	if !lire(w, r, &d) {
		return
	}
	if n := utf8.RuneCountInString(d.Nouveau); n < mdpMin || n > mdpMax {
		erreur(w, 400, "Le nouveau mot de passe doit faire au moins 12 caractères.")
		return
	}
	if !s.verifier(w, r, d.Ancien) {
		return
	}
	l := nouveauLocal(d.Nouveau)
	s.mu.Lock()
	n := s.cfg
	l.Coupe = n.Local.Coupe
	n.Local = l
	err := s.enregistrerConfig(n)
	s.mu.Unlock()
	if err != nil {
		log.Print("config : ", err)
		erreur(w, 500, "Le mot de passe n’a pas pu être enregistré.")
		return
	}
	if c.Local { // les autres sessions du compte local tombent, pas celle-ci
		s.ouvrir(w, r, session{Local: true, ID: l.ID})
	}
	w.WriteHeader(204)
}

func (s *service) voirReglages(w http.ResponseWriter, r *http.Request, _ compte) {
	c := s.config()
	repondre(w, 200, map[string]any{"base": c.Base, "id": c.ID, "secret": c.Secret != "", "actif": c.google(), "local": !c.Local.Coupe})
}

// adressePublique accepte https://domaine, ou http pour localhost.
func adressePublique(b string) (string, bool) {
	u, err := url.Parse(strings.ToLower(strings.TrimRight(strings.TrimSpace(b), "/")))
	if err != nil || u.Host == "" || u.Path != "" || u.RawQuery != "" || u.Fragment != "" || u.User != nil {
		return "", false
	}
	return u.String(), u.Scheme == "https" || u.Scheme == "http" && u.Hostname() == "localhost"
}

func (s *service) enregistrerReglages(w http.ResponseWriter, r *http.Request, c compte, f func(*config)) {
	s.mu.Lock()
	n := s.cfg
	f(&n)
	err := s.enregistrerConfig(n)
	s.mu.Unlock()
	if err != nil {
		log.Print("config : ", err)
		erreur(w, 500, "Le réglage n’a pas pu être enregistré.")
		return
	}
	s.voirReglages(w, r, c)
}

func (s *service) changerReglages(w http.ResponseWriter, r *http.Request, c compte) {
	var d struct{ Base, ID, Secret string }
	if !lire(w, r, &d) {
		return
	}
	b, ok := adressePublique(d.Base)
	d.ID, d.Secret = strings.TrimSpace(d.ID), strings.TrimSpace(d.Secret)
	av := s.config()
	switch {
	case av.Local.Coupe:
		erreur(w, 409, "Réactive d’abord le compte local : une erreur ici te laisserait dehors.")
	case !ok:
		erreur(w, 400, "L’adresse du site doit ressembler à https://art.example.com.")
	case !strings.HasSuffix(d.ID, ".apps.googleusercontent.com") || strings.ContainsAny(d.ID, " \t\n"):
		erreur(w, 400, "L’ID client se termine par .apps.googleusercontent.com.")
	case d.Secret == "" && (av.Secret == "" || av.ID != d.ID):
		erreur(w, 400, "Il manque le code secret du client.")
	default:
		s.enregistrerReglages(w, r, c, func(n *config) {
			n.Base, n.ID = b, d.ID
			if d.Secret != "" {
				n.Secret = d.Secret
			}
		})
	}
}

func (s *service) couperGoogle(w http.ResponseWriter, r *http.Request, c compte) {
	if !c.Local {
		erreur(w, 409, "Connecte-toi avec le compte administrateur local pour couper la connexion Google.")
		return
	}
	s.enregistrerReglages(w, r, c, func(n *config) { n.ID, n.Secret = "", "" })
}

// changerLocal active ou coupe la connexion locale. Un administrateur connecté avec Google prouve que l'autre porte fonctionne.
func (s *service) changerLocal(w http.ResponseWriter, r *http.Request, c compte) {
	var d struct{ Actif *bool }
	if !lire(w, r, &d) {
		return
	}
	if d.Actif == nil {
		erreur(w, 400, "Requête illisible.")
		return
	}
	if !*d.Actif && (c.Local || !s.config().google()) {
		erreur(w, 409, "Connecte-toi avec un compte Google administrateur pour désactiver le compte local.")
		return
	}
	s.enregistrerReglages(w, r, c, func(n *config) {
		if n.Local.Coupe = !*d.Actif; n.Local.Coupe {
			n.Local.ID = alea()[:12] // les sessions locales ouvertes ne reviendront pas à la réactivation
		}
	})
}

func (s *service) voirListe(w http.ResponseWriter, _ *http.Request, c compte) {
	type ligne struct {
		Email    string     `json:"email"`
		Admin    bool       `json:"admin"`
		Moi      bool       `json:"moi,omitempty"`
		Ajoute   time.Time  `json:"ajoute"`
		Nom      string     `json:"nom"`
		Suspendu bool       `json:"suspendu"`
		Quota    int64      `json:"quota"`
		Fin      *time.Time `json:"fin"`
		Vu       *time.Time `json:"vu"`
		Usage    *usage     `json:"usage"`
	}
	out, ids := []ligne{}, []string{}
	s.mu.RLock()
	for _, x := range s.liste {
		out = append(out, ligne{x.Email, x.Admin, !c.Local && x.Email == c.Email, x.Ajoute, x.Nom, x.Suspendu, x.quota(), x.Fin, x.Vu, nil})
		ids = append(ids, s.idClub(x))
	}
	s.mu.RUnlock()
	m := s.usages(ids)
	for i, u := range ids {
		out[i].Usage = m[u]
	}
	repondre(w, 200, out)
}

func (s *service) changerListe(w http.ResponseWriter, r *http.Request, c compte) {
	var d reglage
	if !lire(w, r, &d) {
		return
	}
	m, ok := valide(d.Email)
	if !ok {
		erreur(w, 400, "Cette adresse e-mail n’est pas valide.")
		return
	}
	if r.Method != "POST" && !c.Local && norme(m) == norme(c.Email) {
		erreur(w, 409, "Tu ne peux pas retirer tes propres droits.")
		return
	}
	code, msg := s.appliquer(r.Method, m, d)
	if code != 0 {
		erreur(w, code, msg)
		return
	}
	s.voirListe(w, r, c)
}

func (s *service) appliquer(methode, m string, d reglage) (int, string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	l, n, vu, retire := make([]entree, 0, len(s.liste)+1), norme(m), false, ""
	for _, x := range s.liste {
		if norme(x.Email) == n {
			vu = true
			if methode == "DELETE" {
				retire = s.idClub(x)
				continue
			}
			if methode == "PATCH" {
				if msg := d.pose(&x); msg != "" {
					return 400, msg
				}
			}
		}
		l = append(l, x)
	}
	switch {
	case methode != "POST" && !vu:
		return 404, "Cette adresse n’est plus dans la liste."
	case methode == "POST" && vu:
		return 409, "Cette adresse a déjà accès."
	case methode == "POST" && len(l) >= maxListe:
		return 409, "La liste est pleine."
	case methode == "POST":
		x := entree{ID: alea()[:12], Email: m, Ajoute: time.Now().UTC().Truncate(time.Second)}
		d.Admin, d.Suspendu = nil, nil
		if msg := d.pose(&x); msg != "" {
			return 400, msg
		}
		l = append(l, x)
	}
	if err := s.enregistrer(l); err != nil {
		log.Print("liste : ", err)
		return 500, "La liste n’a pas pu être enregistrée."
	}
	if retire != "" && d.Donnees {
		if err := s.club.oublie(retire); err != nil {
			log.Print("club : ", err)
			return 500, "L’accès est retiré, mais ses données en ligne n’ont pas pu être effacées."
		}
	}
	return 0, ""
}
