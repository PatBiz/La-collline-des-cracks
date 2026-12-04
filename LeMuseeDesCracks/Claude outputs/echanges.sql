-- Card exchanges between friends.
-- Run once on the database (psql or your DB tool). Safe to run again.
--
-- An offer (echanges) is made by a player (proposeur) to a friend (destinataire).
-- Each card line (echange_cartes) says who gives it (donneur_id), which card and how many.
-- Both sides are independent: 2 cards against 6, a Legendary against a Common… anything goes.

CREATE TABLE IF NOT EXISTS echanges (
  id              serial    PRIMARY KEY,
  proposeur_id    integer   NOT NULL REFERENCES utilisateurs (id) ON DELETE CASCADE,
  destinataire_id integer   NOT NULL REFERENCES utilisateurs (id) ON DELETE CASCADE,
  statut          text      NOT NULL DEFAULT 'en_attente'
                  CHECK (statut IN ('en_attente', 'acceptee', 'refusee', 'annulee', 'expiree')),
  cree_le         timestamp NOT NULL DEFAULT now(),
  repondu_le      timestamp,
  CHECK (proposeur_id <> destinataire_id)
);

CREATE TABLE IF NOT EXISTS echange_cartes (
  echange_id integer NOT NULL REFERENCES echanges (id) ON DELETE CASCADE,
  donneur_id integer NOT NULL,   -- the player who gives this card (proposeur or destinataire)
  carte_code text    NOT NULL,
  quantite   integer NOT NULL CHECK (quantite > 0),
  PRIMARY KEY (echange_id, donneur_id, carte_code)
);

CREATE INDEX IF NOT EXISTS echanges_destinataire_idx ON echanges (destinataire_id, statut);
CREATE INDEX IF NOT EXISTS echanges_proposeur_idx    ON echanges (proposeur_id, statut);
