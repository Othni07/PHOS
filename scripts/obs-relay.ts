import type { Plugin } from "vite";
import { creerRelais } from "./relais.ts";

/** Le relais pendant le développement. Pendant le culte, voir serveur.ts. */
export function obsRelay(): Plugin {
  return {
    name: "obs-relay",
    configureServer(server) {
      const relais = creerRelais();
      server.middlewares.use((request, response, next) => {
        if (!relais.repondre(request, response)) next();
      });
      if (server.httpServer) {
        relais.brancher(server.httpServer as Parameters<typeof relais.brancher>[0]);
        server.httpServer.on("close", () => relais.fermer());
      }
    },
  };
}
