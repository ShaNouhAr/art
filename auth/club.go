package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"image"
	_ "image/jpeg"
	_ "image/png"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

// Chaque instance a un seul processus. Les fichiers restent hors de la racine web.
type club struct {
	mu  sync.Mutex
	dir string
}
type profil struct{ Nom, Bio string }
type groupe struct {
	Nom, Genre, Auteur string
	Membres            map[string]bool
	Gagnant            string
}
type message struct {
	ID, Auteur, Texte, Parent string
	Date                      int64
}
type billet struct {
	Revision                           int
	Auteur, Titre, Genre, Groupe, Mime string
	Date                               int64
	Tags                               []string
	Votes                              map[string]bool
	Commentaires                       []message
	Etapes                             json.RawMessage
}
type reseau struct {
	Profils   map[string]profil
	Groupes   map[string]*groupe
	Billets   map[string]*billet
	Abos      map[string]map[string]bool
	Campagnes map[string]*campagne
}
type demande struct {
	Revision                                             int
	Action, ID, Genre, Nom, Texte, Groupe, Cible, Parent string
	Fin                                                  string
	Budget, Places                                       int
	Tags                                                 []string
	Etapes                                               json.RawMessage
}

func (c *club) lire() (*reseau, error) {
	d := &reseau{map[string]profil{}, map[string]*groupe{}, map[string]*billet{}, map[string]map[string]bool{}, map[string]*campagne{}}
	err := lireJSON(filepath.Join(c.dir, "club.json"), d)
	if errors.Is(err, os.ErrNotExist) {
		err = nil
	}
	return d, err
}
func (d *reseau) visible(b *billet, u string) bool {
	if b == nil {
		return false
	}
	if b.Groupe == "" {
		return true
	}
	g := d.Groupes[b.Groupe]
	return g != nil && (g.Genre != "equipe" || g.Membres[u])
}
func (s *service) installerClub(m *http.ServeMux) {
	c := s.club
	m.HandleFunc("/auth/club/", func(w http.ResponseWriter, r *http.Request) {
		a, ok := s.qui(r)
		if !ok {
			erreur(w, 401, "Connexion nécessaire.")
			return
		}
		compteID, quota := "local", int64(quotaMax<<20)
		if !a.Local {
			e, ok := s.acces(a.Email)
			if !ok {
				erreur(w, 403, "Accès retiré.")
				return
			}
			compteID, quota = "google:"+e.ID, e.quota()
		}
		u := s.sceau("club:" + compteID)
		if expected := r.Header.Get("X-Art-Compte"); expected != "" && expected != u {
			erreur(w, 409, "Compte modifié.")
			return
		}
		if r.URL.Path == "/auth/club/coffre" {
			rc := http.NewResponseController(w)
			rc.SetReadDeadline(time.Now().Add(150 * time.Second))
			rc.SetWriteDeadline(time.Now().Add(170 * time.Second))
			c.coffre(w, r, u, quota)
			return
		}
		if r.URL.Path != "/auth/club/" {
			http.NotFound(w, r)
			return
		}
		if r.Method == "POST" {
			c.publie(w, r, u)
			return
		}
		if r.Method != "GET" {
			w.WriteHeader(405)
			return
		}
		c.mu.Lock()
		d, err := c.lire()
		c.mu.Unlock()
		if err != nil {
			erreur(w, 500, "Lecture impossible.")
			return
		}
		if id := r.URL.Query().Get("image"); id != "" {
			b := d.Billets[id]
			if !d.visible(b, u) || b.Mime == "" {
				http.NotFound(w, r)
				return
			}
			w.Header().Set("Content-Type", b.Mime)
			w.Header().Set("Content-Security-Policy", "default-src 'none'; sandbox")
			http.ServeFile(w, r, filepath.Join(c.dir, "image-"+id))
			return
		}
		if id := r.URL.Query().Get("flux"); id != "" {
			b := d.Billets[id]
			if !d.visible(b, u) || b.Genre != "recette" || b.Groupe == "" || d.Groupes[b.Groupe].Genre != "equipe" {
				http.NotFound(w, r)
				return
			}
			repondre(w, 200, map[string]any{"Etapes": b.Etapes, "Revision": b.Revision})
			return
		}
		for id, b := range d.Billets {
			if !d.visible(b, u) {
				delete(d.Billets, id)
			}
		}
		for id, g := range d.Groupes {
			if g.Genre == "equipe" && !g.Membres[u] {
				delete(d.Groupes, id)
			}
		}
		camp := map[string]any{}
		for id, g := range d.Campagnes {
			camp[id] = g.vue(u)
		}
		repondre(w, 200, map[string]any{"campagnes": camp, "moi": u, "profils": d.Profils, "groupes": d.Groupes, "billets": d.Billets, "abos": d.Abos[u]})
	})
}

// Dépôt privé avec révision vérifiée après réception pour éviter les écrasements concurrents.
func version(f string) (string, int64, error) {
	a, e := os.Stat(f)
	if errors.Is(e, os.ErrNotExist) {
		return "vide", 0, nil
	}
	if e != nil {
		return "", 0, e
	}
	return a.ModTime().UTC().Format(time.RFC3339Nano), a.Size(), nil
}
func (c *club) coffre(w http.ResponseWriter, r *http.Request, u string, quota int64) {
	f := filepath.Join(c.dir, "archive-"+u)
	if r.Method == "GET" {
		c.mu.Lock()
		v, n, e := version(f)
		if r.URL.Query().Has("etat") || e != nil {
			c.mu.Unlock()
			if e != nil {
				erreur(w, 500, "Stockage inaccessible.")
				return
			}
			repondre(w, 200, map[string]any{"version": v, "taille": n, "quota": quota})
			return
		}
		a, e := os.Open(f)
		c.mu.Unlock()
		if e != nil {
			http.NotFound(w, r)
			return
		}
		defer a.Close()
		w.Header().Set("Content-Type", "application/octet-stream")
		w.Header().Set("X-Revision", v)
		io.Copy(w, a)
		return
	}
	if r.Method != "PUT" && r.Method != "DELETE" {
		w.WriteHeader(405)
		return
	}
	var nom string
	if r.Method == "PUT" {
		a, e := os.CreateTemp(c.dir, ".sync-")
		if e != nil {
			erreur(w, 507, "Stockage inaccessible.")
			return
		}
		nom = a.Name()
		defer os.Remove(nom)
		src := http.MaxBytesReader(w, r.Body, quota)
		var magic [8]byte
		if _, e = io.ReadFull(src, magic[:]); e != nil || string(magic[:]) != "ARTSAUV1" {
			a.Close()
			erreur(w, 400, "Archive Art attendue.")
			return
		}
		_, e = a.Write(magic[:])
		if e == nil {
			_, e = io.Copy(a, src)
		}
		if e == nil {
			e = a.Sync()
		}
		fin := a.Close()
		if e != nil || fin != nil {
			erreur(w, 413, fmt.Sprintf("Échec du transfert. Maximum %d Mio.", quota>>20))
			return
		}
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	v, _, e := version(f)
	if e != nil || r.Header.Get("X-Revision") != v {
		erreur(w, 409, "Le coffre a changé. Actualise avant de réessayer.")
		return
	}
	if nom != "" {
		e = os.Rename(nom, f)
	} else {
		e = os.Remove(f)
	}
	if e != nil {
		erreur(w, 507, "Stockage inaccessible.")
		return
	}
	w.WriteHeader(204)
}
func (c *club) publie(w http.ResponseWriter, r *http.Request, u string) {
	var q demande
	var fichier, mime string
	r.Body = http.MaxBytesReader(w, r.Body, 6<<20)
	if strings.HasPrefix(r.Header.Get("Content-Type"), "multipart/form-data") {
		m, e := r.MultipartReader()
		if e != nil {
			w.WriteHeader(400)
			return
		}
		p, e := m.NextPart()
		if e != nil || json.NewDecoder(io.LimitReader(p, 32768)).Decode(&q) != nil || q.Action != "publication" {
			w.WriteHeader(400)
			return
		}
		p, e = m.NextPart()
		if e != nil {
			w.WriteHeader(400)
			return
		}
		a, e := os.CreateTemp(c.dir, ".media-")
		if e != nil {
			w.WriteHeader(507)
			return
		}
		fichier = a.Name()
		defer os.Remove(fichier)
		_, e = io.Copy(a, p)
		if e == nil {
			_, e = a.Seek(0, 0)
		}
		cfg, format, lecture := image.DecodeConfig(a)
		a.Close()
		if e != nil || lecture != nil || cfg.Width > 4096 || cfg.Height > 4096 || (format != "jpeg" && format != "png") {
			erreur(w, 400, "Image JPEG ou PNG attendue, jusqu’à 4096 px et 6 Mio.")
			return
		}
		mime = "image/" + format
	} else if json.NewDecoder(io.LimitReader(r.Body, 32768)).Decode(&q) != nil {
		w.WriteHeader(400)
		return
	}
	q.Nom = strings.TrimSpace(q.Nom)
	q.Texte = strings.TrimSpace(q.Texte)
	if len(q.Parent) > 64 || len(q.Groupe) > 64 || len(q.Nom) > 160 || len(q.Texte) > 1200 || len(q.Tags) > 10 || len(q.Etapes) > 16000 {
		erreur(w, 400, "Contenu trop long.")
		return
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	d, e := c.lire()
	if e != nil {
		w.WriteHeader(500)
		return
	}
	id := alea()
	b, g := d.Billets[q.ID], d.Groupes[q.ID]
	date := time.Now().UnixMilli()
	refuse := func() { erreur(w, 403, "Action impossible. Vérifie ton profil et les droits du groupe.") }
	if q.Action != "profil" && d.Profils[u].Nom == "" {
		erreur(w, 400, "Crée ton profil avant de participer.")
		return
	}
	var efface string
	switch q.Action {
	case "campagne", "postuler", "desister", "livrer", "recu", "clore", "juger":
		if code, msg := d.agit(&q, u, id, date); code != 0 {
			erreur(w, code, msg)
			return
		}
	case "profil":
		if q.Nom == "" {
			erreur(w, 400, "Choisis un pseudo.")
			return
		}
		for k, v := range d.Profils {
			if k != u && strings.EqualFold(v.Nom, q.Nom) {
				erreur(w, 409, "Pseudo déjà pris.")
				return
			}
		}
		d.Profils[u] = profil{q.Nom, q.Texte}
	case "suivre":
		if q.Cible == u || len(q.Cible) > 80 || (d.Profils[q.Cible].Nom == "" && !strings.HasPrefix(q.Cible, "#")) {
			refuse()
			return
		}
		if d.Abos[u] == nil {
			d.Abos[u] = map[string]bool{}
		}
		toggle(d.Abos[u], q.Cible)
	case "groupe":
		if q.Nom == "" || (q.Genre != "equipe" && q.Genre != "espace" && q.Genre != "concours") {
			refuse()
			return
		}
		d.Groupes[id] = &groupe{q.Nom, q.Genre, u, map[string]bool{u: true}, ""}
	case "membre":
		if g == nil || g.Gagnant != "" {
			refuse()
			return
		}
		cible := u
		if g.Genre == "equipe" {
			if g.Auteur != u {
				refuse()
				return
			}
			cible = q.Cible
		}
		if cible == g.Auteur || d.Profils[cible].Nom == "" {
			refuse()
			return
		}
		toggle(g.Membres, cible)
	case "publication":
		if q.Nom == "" {
			erreur(w, 400, "Titre manquant.")
			return
		}
		switch q.Genre {
		case "image", "sticker":
			if mime == "" {
				refuse()
				return
			}
			q.Etapes = nil
		case "replay", "recette":
			if len(q.Etapes) == 0 || q.Etapes[0] != '[' {
				refuse()
				return
			}
		default:
			refuse()
			return
		}
		for _, t := range q.Tags {
			if !strings.HasPrefix(t, "#") || len(t) > 64 {
				refuse()
				return
			}
		}
		if q.Groupe != "" {
			h := d.Groupes[q.Groupe]
			if h == nil || !h.Membres[u] || h.Gagnant != "" || (h.Genre == "concours" && q.Genre != "image") {
				refuse()
				return
			}
		}
		count := 0
		for _, p := range d.Billets {
			if p.Auteur == u {
				count++
			}
		}
		if count >= 100 {
			erreur(w, 409, "Limite de 100 publications par compte.")
			return
		}
		d.Billets[id] = &billet{0, u, q.Nom, q.Genre, q.Groupe, mime, date, q.Tags, map[string]bool{}, nil, q.Etapes}
	case "flux":
		if !d.visible(b, u) || b.Genre != "recette" || b.Groupe == "" || d.Groupes[b.Groupe].Genre != "equipe" || len(q.Etapes) == 0 || q.Etapes[0] != '[' {
			refuse()
			return
		}
		if q.Revision != b.Revision {
			erreur(w, 409, "Cette branche a changé. Recharge les étapes de l’équipe.")
			return
		}
		b.Etapes = q.Etapes
		b.Revision++
	case "commenter":
		if !d.visible(b, u) || q.Texte == "" || len(b.Commentaires) >= 100 {
			refuse()
			return
		}
		ok := q.Parent == ""
		for _, m := range b.Commentaires {
			if m.ID == q.Parent {
				ok = true
			}
		}
		if !ok {
			refuse()
			return
		}
		b.Commentaires = append(b.Commentaires, message{id, u, q.Texte, q.Parent, date})
	case "vote", "prix":
		if !d.visible(b, u) {
			refuse()
			return
		}
		h := d.Groupes[b.Groupe]
		if h == nil || h.Genre != "concours" || h.Gagnant != "" {
			refuse()
			return
		}
		if q.Action == "prix" {
			if h.Auteur != u {
				refuse()
				return
			}
			h.Gagnant = q.ID
		} else {
			if b.Auteur == u || !h.Membres[u] {
				refuse()
				return
			}
			toggle(b.Votes, u)
		}
	case "retirer":
		if !d.visible(b, u) || (b.Auteur != u && (d.Groupes[b.Groupe] == nil || d.Groupes[b.Groupe].Auteur != u)) {
			refuse()
			return
		}
		delete(d.Billets, q.ID)
		efface = q.ID
		if h := d.Groupes[b.Groupe]; h != nil && h.Gagnant == q.ID {
			h.Gagnant = ""
		}
	default:
		w.WriteHeader(400)
		return
	}
	data, e := json.Marshal(d)
	if e != nil || len(data) > 2<<20 {
		erreur(w, 507, "Catalogue plein.")
		return
	}
	dest := filepath.Join(c.dir, "image-"+id)
	if fichier != "" && os.Rename(fichier, dest) != nil {
		w.WriteHeader(507)
		return
	}
	if ecrire(filepath.Join(c.dir, "club.json"), data) != nil {
		if fichier != "" {
			os.Remove(dest)
		}
		w.WriteHeader(507)
		return
	}
	if efface != "" {
		os.Remove(filepath.Join(c.dir, "image-"+efface))
	}
	repondre(w, 200, map[string]string{"id": id})
}
func toggle(m map[string]bool, k string) {
	if m[k] {
		delete(m, k)
	} else {
		m[k] = true
	}
}
