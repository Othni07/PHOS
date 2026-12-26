fn main() {
    // Nommer les commandes en fait des permissions : les pages viennent de
    // http://localhost, que Tauri traite comme un site distant, sans aucun
    // droit tant que capabilities/ ne lui en donne pas.
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(
        tauri_build::AppManifest::new().commands(&[
            "lister_ecrans",
            "ouvrir_projection",
            "fermer_projection",
            "basculer_plein_ecran",
        ]),
    ))
    .expect("préparation de Tauri");
}
