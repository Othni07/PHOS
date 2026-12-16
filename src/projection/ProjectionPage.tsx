import { useEffect, useState } from "react";
import { Output } from "../shared/Output";
import "../shared/Output.css";
import { connectRelay } from "../shared/relay.ts";
import {
  ALIVE_MS,
  createShowBus,
  loadPersistedState,
  reviveShowState,
} from "../shared/showBus";
import type { ShowState } from "../types";
import "./ProjectionPage.css";

// Ne calcule jamais son propre état — reçoit tout de la console (§4).
export function ProjectionPage() {
  const [state, setState] = useState<ShowState>(() => loadPersistedState());

  // Ouverte sur un écran désigné, la page réclame le plein écran elle-même :
  // la fenêtre parente ne peut pas l'exiger faute d'interaction dans celle-ci.
  // Un refus n'est pas grave — la fenêtre couvre déjà l'écran et F11 reste
  // disponible ; c'est la barre d'adresse en moins, pas la projection.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("plein-ecran") !== "1") return;
    void document.documentElement.requestFullscreen?.().catch(() => {});
  }, []);

  useEffect(() => {
    const bus = createShowBus();
    const unsubscribe = bus.onMessage((msg) => {
      // L'état reçu est toujours normalisé : une console d'une version
      // antérieure, ou un message tronqué, ne doit pas faire planter la
      // sortie. La salle voit alors les réglages par défaut, pas un écran mort.
      if (msg.type === "state") setState(reviveShowState(msg.payload));
    });
    bus.postHello();

    // La régie affiche un voyant « salle » : il ne doit s'allumer que tant que
    // cette fenêtre existe réellement.
    bus.postAlive();
    const battement = window.setInterval(() => bus.postAlive(), ALIVE_MS);

    return () => {
      window.clearInterval(battement);
      unsubscribe();
      bus.close();
    };
  }, []);

  // Le BroadcastChannel ne relie que des onglets d'un même navigateur : une
  // salle ouverte dans un autre navigateur ne recevrait jamais rien. Le relais
  // porte le même ShowState, comme pour l'overlay, et rejoue le dernier état à
  // la connexion. Recevoir deux fois le même état ne rejoue aucun fondu : la
  // diapositive est identifiée par son contenu, pas par l'objet reçu.
  useEffect(() => {
    const relay = connectRelay((incoming) =>
      setState(reviveShowState(incoming)),
    );

    // Le battement passe par les deux canaux. Une salle ouverte hors du
    // navigateur de la régie recevait bien le texte, mais son voyant restait
    // éteint : l'opérateur ne pouvait pas distinguer un vidéoprojecteur
    // branché d'un vidéoprojecteur mort, et c'est précisément ce que le voyant
    // existe pour dire. Le doublon est sans effet quand les deux canaux
    // portent — la régie ne retient qu'une date.
    relay.sendAlive("salle");
    const battement = window.setInterval(
      () => relay.sendAlive("salle"),
      ALIVE_MS,
    );

    return () => {
      window.clearInterval(battement);
      relay.close();
    };
  }, []);

  return (
    <div className="projection">
      <Output state={state} />
    </div>
  );
}
