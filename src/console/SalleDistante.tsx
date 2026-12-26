import { Fragment, useEffect, useState } from "react";
import { platform } from "../platform";

interface Acces {
  jeton: string;
  adresses: string[];
}

/**
 * Adresse à ouvrir sur le poste relié au vidéoprojecteur, quand celui-ci n'est
 * pas celui de la régie.
 *
 * Le jeton est tiré au démarrage du serveur et ne se donne qu'à cette machine
 * — le servir au réseau le rendrait inutile. Il n'est donc pas à retenir :
 * cette adresse se relit ici à chaque culte, et celle de la semaine dernière
 * a cessé de fonctionner d'elle-même.
 *
 * Le bloc disparaît quand le serveur n'expose pas le relais : une application
 * servie en fichiers statiques n'a ni relais ni jeton, et afficher une adresse
 * morte vaudrait moins que de se taire.
 */
export function SalleDistante() {
  const [acces, setAcces] = useState<Acces | null>(null);

  useEffect(() => {
    let abandonne = false;
    void fetch("/obs/jeton")
      .then((r) => (r.ok ? (r.json() as Promise<Acces>) : null))
      .then((lu) => {
        if (!abandonne && lu?.jeton) setAcces(lu);
      })
      .catch(() => {
        // Pas de relais : rien à proposer, et rien à signaler non plus.
      });
    return () => {
      abandonne = true;
    };
  }, []);

  if (!acces) return null;

  const port = window.location.port ? `:${window.location.port}` : "";
  const [adresse, ...autres] = acces.adresses;

  return (
    <div className="appearance__section">
      <h4 className="appearance__subheading">Salle sur un autre poste</h4>
      {adresse ? (
        <>
          <code className="appearance__url">
            {`http://${adresse}${port}/projection?jeton=${acces.jeton}`}
          </code>
          <p className="appearance__help">
            À ouvrir sur l'ordinateur relié au vidéoprojecteur. Le serveur doit
            avoir été lancé par <code>{platform.commandeReseau}</code>, sans quoi il
            n'écoute que cette machine. Le jeton change à chaque démarrage.
          </p>
          {autres.length > 0 && (
            <p className="appearance__help">
              Si la page ne s'ouvre pas, remplacez <code>{adresse}</code> par{" "}
              {autres.map((a, i) => (
                <Fragment key={a}>
                  {i > 0 && " ou "}
                  <code>{a}</code>
                </Fragment>
              ))}
              {" : cette machine a plusieurs cartes réseau."}
            </p>
          )}
        </>
      ) : (
        <p className="appearance__help">
          Cette machine n'a pas d'adresse sur un réseau local — il n'y a nulle
          part où ouvrir la salle.
        </p>
      )}
    </div>
  );
}
