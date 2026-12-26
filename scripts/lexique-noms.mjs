// Les noms propres du lexique suivent quelques tournures figées : les traduire
// par règle évite des milliers de lignes, et toute erreur se corrige ici.

const GENS = {
  Israelite: ["un Israélite", "Israélites"],
  Israelitess: ["une Israélite", "Israélites (femmes)"],
  Christian: ["un chrétien", "chrétiens"],
  "Christian woman": ["une chrétienne", "chrétiennes"],
  Idumaean: ["un Iduméen", "Iduméens"],
  Edomite: ["un Édomite", "Édomites"],
  Canaanite: ["un Cananéen", "Cananéens"],
  Philistine: ["un Philistin", "Philistins"],
  Syrian: ["un Syrien", "Syriens"],
  Roman: ["un Romain", "Romains"],
  Egyptian: ["un Égyptien", "Égyptiens"],
  Moabite: ["un Moabite", "Moabites"],
  Midianite: ["un Madianite", "Madianites"],
  Ammonite: ["un Ammonite", "Ammonites"],
  Persian: ["un Perse", "Perses"],
  Babylonian: ["un Babylonien", "Babyloniens"],
  Assyrian: ["un Assyrien", "Assyriens"],
  Horite: ["un Horien", "Horiens"],
  Arabian: ["un Arabe", "Arabes"],
  patriarch: ["un patriarche", "patriarches"],
  antediluvian: ["un homme d'avant le Déluge", "hommes d'avant le Déluge"],
  "eunuch of Xerxes": ["un eunuque de Xerxès", "eunuques de Xerxès"],
  "son of Haman": ["un fils de Haman", "fils de Haman"],
  "son of Jacob": ["un fils de Jacob", "fils de Jacob"],
  "Israelite king": ["un roi israélite", "rois israélites"],
  "Egyptian king": ["un roi d'Égypte", "rois d'Égypte"],
  "Assyrian king": ["un roi d'Assyrie", "rois d'Assyrie"],
  "Babylonian king": ["un roi de Babylone", "rois de Babylone"],
};

const LIEUX = {
  "in Palestine": "en Palestine",
  "in the Desert": "dans le désert",
  "East of the Jordan": "à l'est du Jourdain",
  "in Syria": "en Syrie",
  "in Asia Minor": "en Asie Mineure",
  "in Moab": "en Moab",
  "near Palestine": "près de la Palestine",
  "in Egypt": "en Égypte",
  "in Arabia": "en Arabie",
  "in Babylonia": "en Babylonie",
  "in Assyria": "en Assyrie",
  "in Idumaea": "en Idumée",
};

const NOMBRES = {
  two: "deux", three: "trois", four: "quatre", five: "cinq", six: "six",
  seven: "sept", eight: "huit", nine: "neuf", ten: "dix", eleven: "onze",
  twelve: "douze",
};

const DIVERS = {
  "one of the Nethinim": "un des Néthiniens (serviteurs du Temple)",
  "a region of Asia Minor": "une région d'Asie Mineure",
  "a region of Asia": "une région d'Asie",
  "an island in the Mediterranean": "une île de la Méditerranée",
};

function groupe(texte) {
  if (DIVERS[texte]) return DIVERS[texte];
  const lieu = /^(an?|\w+) places? (.+)$/.exec(texte);
  if (lieu && LIEUX[lieu[2]]) {
    if (/^an?$/.test(lieu[1])) return `un lieu ${LIEUX[lieu[2]]}`;
    if (NOMBRES[lieu[1]]) return `${NOMBRES[lieu[1]]} lieux ${LIEUX[lieu[2]]}`;
    return null;
  }
  const seul = /^an? (.+)$/.exec(texte);
  if (seul) return GENS[seul[1]]?.[0] ?? null;
  const plusieurs = /^(\w+) (.+)$/.exec(texte);
  if (!plusieurs || !NOMBRES[plusieurs[1]]) return null;
  const singulier = plusieurs[2]
    .replace(/women$/, "woman")
    .replace(/sses$/, "ss")
    .replace(/([^s])s$/, "$1");
  const pluriel = GENS[singulier]?.[1];
  return pluriel ? `${NOMBRES[plusieurs[1]]} ${pluriel}` : null;
}

/**
 * La traduction, ou rien si la tournure n'est pas connue en entier. Le nom
 * anglais est omis : le mot d'origine et sa translittération le précèdent déjà.
 */
export function traduireNom(definition) {
  const nom = /^[A-Z][\w'’-]*(?: \([^)]*\))?(?:,? or [A-Z][\w'’-]*)*, (.+)$/.exec(definition);
  if (!nom) return null;
  const parts = nom[1]
    .replace(/^the name of /, "")
    .split(/,? and (?:of |also )?/)
    .map(groupe);
  return parts.includes(null) ? null : `Nom propre : ${parts.join(" et ")}`;
}
