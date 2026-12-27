package main

import (
	"strings"
	"time"
)

// Campagnes rémunérées : un membre publie un brief et un budget, d'autres postulent, livrent et sont validés.
// Art ne touche jamais l'argent : le paiement se fait ailleurs, les deux côtés le confirment ici.
type campagne struct {
	Auteur, Titre, Brief, Fin string
	Budget, Places            int // euros par créateur, nombre de créateurs
	Date                      int64
	Close                     bool
	Candidats                 map[string]*candidature
}
type candidature struct {
	Etat, Texte, Livraison, Billet, Retour string
	Date                                   int64
}

// États d'une candidature, dans l'ordre : candidat, retenu (ou refuse), livre, valide, paye, recu.
func (g *campagne) retenus() int {
	n := 0
	for _, c := range g.Candidats {
		if c.Etat != "candidat" && c.Etat != "refuse" {
			n++
		}
	}
	return n
}
func (g *campagne) finie(t time.Time) bool { return g.Close || g.Fin < t.UTC().Format("2006-01-02") }

// vue ne montre les candidatures qu'à leur auteur et à celui de la campagne.
func (g *campagne) vue(u string) map[string]any {
	c := map[string]*candidature{}
	for k, v := range g.Candidats {
		if k == u || g.Auteur == u {
			c[k] = v
		}
	}
	return map[string]any{"Auteur": g.Auteur, "Titre": g.Titre, "Brief": g.Brief, "Fin": g.Fin, "Budget": g.Budget, "Places": g.Places, "Date": g.Date, "Close": g.Close, "Finie": g.finie(time.Now()), "Nombre": len(g.Candidats), "Retenus": g.retenus(), "Candidats": c}
}

// agit applique une action de campagne. Un message non vide est un refus.
func (d *reseau) agit(q *demande, u, id string, date int64) (int, string) {
	const non = "Action impossible à cette étape de la campagne."
	if q.Action == "campagne" {
		fin, e := time.Parse("2006-01-02", q.Fin)
		jours := time.Until(fin).Hours() / 24
		switch {
		case q.Nom == "" || q.Texte == "":
			return 400, "Il faut un titre et un brief."
		case e != nil || jours < -1 || jours > 366:
			return 400, "Choisis une date de fin dans l’année qui vient."
		case q.Budget < 1 || q.Budget > 100000 || q.Places < 1 || q.Places > 50:
			return 400, "Budget de 1 à 100 000 € et 1 à 50 créateurs."
		}
		n := 0
		for _, g := range d.Campagnes {
			if g.Auteur == u && !g.Close {
				n++
			}
		}
		if n >= 10 {
			return 409, "Dix campagnes ouvertes au plus par compte."
		}
		d.Campagnes[id] = &campagne{u, q.Nom, q.Texte, q.Fin, q.Budget, q.Places, date, false, map[string]*candidature{}}
		return 0, ""
	}
	g := d.Campagnes[q.ID]
	if g == nil {
		return 404, "Cette campagne n’existe plus."
	}
	chef, moi := g.Auteur == u, g.Candidats[u]
	switch q.Action {
	case "postuler":
		if chef || moi != nil || g.finie(time.Now()) || g.retenus() >= g.Places || q.Texte == "" || len(g.Candidats) >= 200 {
			return 403, non
		}
		g.Candidats[u] = &candidature{Etat: "candidat", Texte: q.Texte, Date: date}
		return 0, ""
	case "desister":
		if moi == nil || (moi.Etat != "candidat" && moi.Etat != "retenu") {
			return 403, non
		}
		delete(g.Candidats, u)
		return 0, ""
	case "livrer":
		b := d.Billets[q.Cible]
		lien := strings.HasPrefix(q.Texte, "https://") && !strings.ContainsAny(q.Texte, " \n\t\"<>")
		if moi == nil || (moi.Etat != "retenu" && moi.Etat != "livre") || (q.Cible != "" && (b == nil || b.Auteur != u || !d.visible(b, g.Auteur))) || (q.Cible == "" && !lien) {
			return 403, "Livre une de tes publications du Club ou un lien en https."
		}
		moi.Etat, moi.Billet, moi.Livraison, moi.Retour, moi.Date = "livre", q.Cible, "", "", date
		if q.Cible == "" {
			moi.Livraison = q.Texte
		}
		return 0, ""
	case "recu":
		if moi == nil || moi.Etat != "paye" {
			return 403, non
		}
		moi.Etat, moi.Date = "recu", date
		return 0, ""
	}
	if !chef {
		return 403, non
	}
	if q.Action == "clore" {
		g.Close = !g.Close
		return 0, ""
	}
	c := g.Candidats[q.Cible]
	if q.Action != "juger" || c == nil {
		return 403, non
	}
	ok := false
	switch q.Genre {
	case "retenu":
		ok = (c.Etat == "candidat" || c.Etat == "refuse") && g.retenus() < g.Places
		if c.Etat == "livre" { // retouches demandées
			ok = q.Texte != ""
		}
	case "refuse":
		ok = c.Etat == "candidat"
	case "valide":
		ok = c.Etat == "livre"
	case "paye":
		ok = c.Etat == "valide"
	}
	if !ok {
		return 403, non
	}
	c.Etat, c.Retour, c.Date = q.Genre, q.Texte, date
	return 0, ""
}
