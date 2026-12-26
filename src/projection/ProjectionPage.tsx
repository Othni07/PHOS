import { useEffect, useRef, useState } from "react";
import { Output } from "../shared/Output";
import "../shared/Output.css";
import { poserFournisseurDistant } from "../shared/backgrounds.ts";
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
  const busRef = useRef<ReturnType<typeof createShowBus> | null>(null);
  const attentes = useRef(new Map<string, (url: string | null) => void>()).current;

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
    busRef.current = bus;
    const unsubscribe = bus.onMessage((msg) => {
      // L'état reçu est toujours normalisé : une console d'une version
      // antérieure, ou un message tronqué, ne doit pas faire planter la
      // sortie. La salle voit alors les réglages par défaut, pas un écran mort.
      if (msg.type === "state") setState(reviveShowState(msg.payload));
      if (msg.type === "image-reponse") {
        attentes.get(msg.id)?.(msg.dataUrl);
        attentes.delete(msg.id);
      }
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
      busRef.current = null;
    };
  }, [attentes]);

  // Le BroadcastChannel ne relie que des onglets d'un même navigateur : une
  // salle ouverte dans un autre navigateur ne recevrait jamais rien. Le relais
  // porte le même ShowState, comme pour l'overlay, et rejoue le dernier état à
  // la connexion. Recevoir deux fois le même état ne rejoue aucun fondu : la
  // diapositive est identifiée par son contenu, pas par l'objet reçu.
  useEffect(() => {
    // Les images de fond vivent dans le stockage de la machine qui les a
    // importées : sur un autre poste, l'identifiant reçu dans l'état ne
    // désigne rien et la salle resterait sur fond noir. Elle les réclame donc
    // à la régie, qui est toujours celle qui les détient.
    let servieParRelais = false;
    const relay = connectRelay(
      (incoming) => setState(reviveShowState(incoming)),
      (service) => {
        if (service.quoi !== "image-reponse") return;
        // Une réponse vide ne tranche rien : elle dit seulement que cette
        // régie-là n'a pas l'image, et une autre peut l'avoir. Seule une
        // image met fin à l'attente ; l'absence est tranchée par le délai.
        if (service.dataUrl === null) return;
        const resoudre = attentes.get(service.id);
        if (!resoudre) return;
        attentes.delete(service.id);
        servieParRelais = true;
        resoudre(service.dataUrl);
      },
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

    // La demande se répète quelques fois avant d'abandonner. Au démarrage, la
    // page s'affiche avant que le relais ne soit établi : une seule tentative
    // laisserait un fond noir jusqu'au prochain changement de réglage, et
    // l'opérateur n'aurait aucun moyen de comprendre pourquoi.
    const relances: number[] = [];
    poserFournisseurDistant(
      (id) =>
        new Promise((resolve) => {
          attentes.set(id, resolve);
          let restantes = 4;
          const demander = () => {
            if (!attentes.has(id)) return;
            if (restantes-- === 0) {
              attentes.delete(id);
              resolve(null);
              return;
            }
            // La régie du même navigateur d'abord. Le relais diffuse à tous ses
            // clients : y passer d'emblée enverrait chaque diapositive à OBS,
            // qui n'en fait rien. Une salle distante, elle, n'attend qu'une
            // fois : dès que le relais l'a servie, elle s'y adresse sans délai.
            busRef.current?.demanderImage(id);
            relances.push(
              window.setTimeout(() => {
                if (attentes.has(id)) relay.sendService({ quoi: "image-demande", id });
              }, servieParRelais ? 0 : 150),
              window.setTimeout(demander, 1500),
            );
          };
          demander();
        }),
    );

    return () => {
      window.clearInterval(battement);
      for (const t of relances) window.clearTimeout(t);
      poserFournisseurDistant(null);
      attentes.clear();
      relay.close();
    };
  }, [attentes]);

  return (
    <div className="projection">
      <Output state={state} />
    </div>
  );
}
