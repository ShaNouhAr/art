package main

import (
	"encoding/json"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"
)

const quotaMax = 128 // Mio, taille maximale d'une archive

func (e entree) quota() int64 {
	if e.Quota < 1 || e.Quota > quotaMax {
		return quotaMax << 20
	}
	return int64(e.Quota) << 20
}

// ouvert dit si le compte peut entrer : ni suspendu, ni expiré.
func (e entree) ouvert() bool { return !e.Suspendu && (e.Fin == nil || time.Now().Before(*e.Fin)) }

type usage struct {
	Pseudo       string `json:"pseudo"`
	Coffre       int64  `json:"coffre"`
	Images       int64  `json:"images"`
	Publications int    `json:"publications"`
}

func (s *service) idClub(e entree) string { return s.sceau("club:google:" + e.ID) }

// usages mesure la place prise par des comptes du Club.
func (s *service) usages(ids []string) map[string]*usage {
	out := map[string]*usage{}
	s.club.mu.Lock()
	defer s.club.mu.Unlock()
	d, err := s.club.lire()
	if err != nil {
		log.Print("club : ", err)
		return out
	}
	taille := func(f string) int64 {
		if a, e := os.Stat(filepath.Join(s.dossier, f)); e == nil {
			return a.Size()
		}
		return 0
	}
	for _, u := range ids {
		out[u] = &usage{Pseudo: d.Profils[u].Nom, Coffre: taille("archive-" + u)}
	}
	for id, b := range d.Billets {
		if x := out[b.Auteur]; x != nil {
			x.Publications++
			if b.Mime != "" {
				x.Images += taille("image-" + id)
			}
		}
	}
	return out
}

// espace décrit le compte connecté : rôle, dernière visite, place utilisée.
func (s *service) espace(w http.ResponseWriter, r *http.Request) {
	c, ok := s.qui(r)
	if !ok {
		erreur(w, 401, "Connexion nécessaire.")
		return
	}
	u, e := s.sceau("club:local"), entree{}
	if !c.Local {
		if e, ok = s.acces(c.Email); !ok {
			erreur(w, 403, "Accès retiré.")
			return
		}
		u = s.idClub(e)
	}
	x := s.usages([]string{u})[u]
	if x == nil {
		x = &usage{}
	}
	repondre(w, 200, map[string]any{"email": c.Email, "local": c.Local, "admin": c.Admin, "nom": e.Nom, "ajoute": e.Ajoute, "fin": e.Fin, "quota": e.quota(), "usage": x})
}

// deconnecter ferme les autres sessions du compte ; celle-ci est rouverte.
func (s *service) deconnecter(w http.ResponseWriter, r *http.Request) {
	c, ok := s.qui(r)
	if !ok {
		erreur(w, 401, "Connexion nécessaire.")
		return
	}
	if c.Local {
		erreur(w, 409, "Change le mot de passe du compte local pour fermer ses sessions.")
		return
	}
	e, ok := s.change(c.Email, func(e *entree) { e.Tour++ })
	if !ok {
		erreur(w, 500, "La liste n’a pas pu être enregistrée.")
		return
	}
	s.ouvrir(w, r, session{Email: e.Email, ID: e.ID, Tour: e.Tour})
	w.WriteHeader(204)
}

func (s *service) change(m string, f func(*entree)) (entree, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	l := append([]entree{}, s.liste...)
	for i := range l {
		if norme(l[i].Email) == norme(m) {
			f(&l[i])
			if err := s.enregistrer(l); err != nil {
				log.Print("liste : ", err)
				return entree{}, false
			}
			return l[i], true
		}
	}
	return entree{}, false
}

// vu note la dernière visite, au plus une fois par dix minutes.
func (s *service) vu(m string) {
	if e, ok := s.acces(m); ok && (e.Vu == nil || time.Since(*e.Vu) > 10*time.Minute) {
		t := time.Now().UTC().Truncate(time.Second)
		s.change(m, func(e *entree) { e.Vu = &t })
	}
}

// oublie efface les données d'un compte dans le Club : archive, profil, publications, commentaires, votes et candidatures.
// Un groupe qui a d'autres membres passe à l'un d'eux.
func (c *club) oublie(u string) error {
	c.mu.Lock()
	defer c.mu.Unlock()
	d, err := c.lire()
	if err != nil {
		return err
	}
	delete(d.Profils, u)
	delete(d.Abos, u)
	for _, a := range d.Abos {
		delete(a, u)
	}
	var images []string
	for id, b := range d.Billets {
		if b.Auteur == u {
			delete(d.Billets, id)
			images = append(images, id)
			for _, g := range d.Groupes {
				if g.Gagnant == id {
					g.Gagnant = ""
				}
			}
			continue
		}
		delete(b.Votes, u)
		m := b.Commentaires[:0]
		for _, x := range b.Commentaires {
			if x.Auteur != u {
				m = append(m, x)
			}
		}
		b.Commentaires = m
	}
	for id, g := range d.Groupes {
		delete(g.Membres, u)
		if g.Auteur != u {
			continue
		}
		g.Auteur = ""
		for k := range g.Membres {
			if g.Auteur == "" || k < g.Auteur {
				g.Auteur = k
			}
		}
		if g.Auteur == "" {
			delete(d.Groupes, id)
			for k, b := range d.Billets {
				if b.Groupe == id {
					delete(d.Billets, k)
					images = append(images, k)
				}
			}
		}
	}
	for id, g := range d.Campagnes {
		delete(g.Candidats, u)
		if g.Auteur == u {
			delete(d.Campagnes, id)
		}
	}
	b, _ := json.Marshal(d)
	if err = ecrire(filepath.Join(c.dir, "club.json"), b); err != nil {
		return err
	}
	for _, id := range images {
		os.Remove(filepath.Join(c.dir, "image-"+id))
	}
	if err = os.Remove(filepath.Join(c.dir, "archive-"+u)); os.IsNotExist(err) {
		err = nil
	}
	return err
}

// reglage : champs modifiables d'un compte. Un champ absent garde sa valeur.
type reglage struct {
	Email    string
	Admin    *bool
	Suspendu *bool
	Nom      *string
	Quota    *int
	Fin      *string // AAAA-MM-JJ, vide pour un accès sans fin
	Donnees  bool    // avec DELETE : efface aussi ce que le compte a mis en ligne
}

func (d reglage) pose(e *entree) string {
	if d.Nom != nil {
		n := strings.TrimSpace(*d.Nom)
		if len([]rune(n)) > 60 || strings.ContainsAny(n, "\n\r\t") {
			return "Nom trop long."
		}
		e.Nom = n
	}
	if d.Quota != nil {
		if *d.Quota < 16 || *d.Quota > quotaMax {
			return "Le coffre va de 16 à 128 Mio."
		}
		e.Quota = *d.Quota
	}
	if d.Fin != nil {
		e.Fin = nil
		if *d.Fin != "" {
			t, err := time.Parse("2006-01-02", *d.Fin)
			if err != nil {
				return "Date de fin invalide."
			}
			t = t.Add(24 * time.Hour) // le dernier jour est compris
			e.Fin = &t
		}
	}
	if d.Admin != nil {
		e.Admin = *d.Admin
	}
	if d.Suspendu != nil {
		e.Suspendu = *d.Suspendu
	}
	return ""
}
