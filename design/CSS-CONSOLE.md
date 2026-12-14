# CSS de la direction B

Repris tel quel de l'artifact de design. `.wrap` est le conteneur de requêtes
(ruptures à 1366, 1100 et 760 px de haut). Rien n'est encore appliqué au code.

```css
:root{
  color-scheme: dark;
  --ink: #14161c;
  --panel: #191c23;
  --raised: #232731;
  --hairline: #2a2e39;
  --control-line: #6a7282;
  --parchment: #e6e1d6;
  --slate: #9ba3b0;
  --indice: #8a92a1;
  --tally: #c8483c;
  --on-tally: #ffffff;
  --alerte: #e8a33d;
  --beam: #f2c265;
  --screen: #000000;
  --font: "Atkinson Hyperlegible Next", system-ui, sans-serif;
  --radius: 10px;
  --radius-lg: 14px;
}
*{box-sizing:border-box;margin:0;padding:0}
body{background:var(--ink);color:var(--parchment);font:14px/20px var(--font);font-variant-numeric:tabular-nums;overflow:hidden}
:focus-visible{outline:2px solid var(--parchment);outline-offset:2px}
.col{display:flex;flex-direction:column;min-width:0;min-height:0}
.row{display:flex;align-items:center;gap:8px;min-width:0}
.grow{flex:1;min-width:0;min-height:0}
.mut{color:var(--slate)}.b{font-weight:600}
.lab{font-size:12px;line-height:16px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--slate)}
.field,.btn{border:1px solid var(--control-line);background:var(--raised);border-radius:var(--radius);display:flex;align-items:center;gap:10px;padding:0 12px;white-space:nowrap}
.field{color:var(--indice);overflow:hidden}.field.val{color:var(--parchment)}
.btn{font-weight:600;font-size:16px;height:44px}
.btn.sm{height:32px;font-size:14px}
.btn.primary{background:var(--parchment);border-color:var(--parchment);color:var(--ink)}
kbd{font:600 12px/16px var(--font);border:1px solid var(--control-line);border-radius:4px;padding:0 5px;color:var(--slate)}
/* Voyant de sortie : seul élément coloré du bouton */
.voyant{width:14px;height:14px;border-radius:50%;flex:none;border:2px solid var(--control-line)}
.voyant.pret{background:var(--slate);border-color:var(--slate)}
.voyant.live{background:var(--tally);border-color:var(--tally);box-shadow:0 0 0 4px rgba(200,72,60,.35),0 0 12px 2px rgba(200,72,60,.6)}
.sortie{height:56px}.sortie .nom{display:flex;flex-direction:column;flex:1;line-height:18px}
.sortie .nom small{font-size:12px;line-height:16px;font-weight:400;color:var(--slate)}
.wrap{container:console/size;width:100vw;height:100vh}
.app{width:100%;height:100%;display:grid;grid-template-columns:208px minmax(0,1fr) 560px;grid-template-rows:80px minmax(0,1fr)}
.top{grid-column:1/-1;display:grid;grid-template-columns:208px minmax(0,1fr) 560px;align-items:center}
.brand{display:flex;align-items:center;gap:8px;padding:0 24px;font-size:16px;font-weight:600}
.search{height:48px;font-size:16px;margin-left:8px}
.meta{display:flex;align-items:center;gap:8px;padding:0 24px 0 16px}
.clock{font-size:34px;line-height:38px;font-weight:600}
.deroule{padding:8px 8px 16px 16px;gap:4px;overflow-y:auto}
.item{height:36px;flex:none;display:flex;align-items:center;gap:8px;padding:0 10px;border-radius:var(--radius);white-space:nowrap;overflow:hidden}
.item.sel{background:var(--raised)}
.item .t{flex:1;overflow:hidden;text-overflow:ellipsis}
.lib{background:var(--panel);border-radius:var(--radius-lg);margin:0 0 16px 8px;overflow:hidden}
.tabs{display:flex;gap:4px;padding:8px 10px;flex:none}
.tabs span{height:36px;display:flex;align-items:center;padding:0 18px;border-radius:var(--radius);color:var(--slate);font-weight:600}
.tabs .on{background:var(--raised);color:var(--parchment)}
.stage{padding:0 24px 16px;gap:14px}
.air{border:3px solid var(--tally);border-radius:var(--radius-lg);overflow:hidden}
.slide{aspect-ratio:16/9;width:100%;background:var(--screen);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 7%;container-type:inline-size}
.slide p{font-size:4.5cqw;line-height:1.35}.slide small{font-size:2.5cqw;margin-top:3cqw;opacity:.75}
.duo{display:grid;grid-template-columns:minmax(0,1fr) 240px;gap:16px}
.next{border:1px solid var(--control-line);border-radius:var(--radius);overflow:hidden}
.foot{display:flex;gap:12px;align-items:center;white-space:nowrap;font-size:12px;color:var(--slate)}
/* Bible */
.bible{display:grid;grid-template-columns:180px 170px minmax(0,1fr);gap:8px;padding:0 8px;overflow:hidden}
.chap{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;align-content:start}
.chap b{font-weight:400;height:34px;display:flex;align-items:center;justify-content:center;background:var(--raised);border-radius:6px}
.chap b.on{background:var(--parchment);color:var(--ink)}
.verse{display:flex;gap:10px;padding:7px 10px;border-radius:var(--radius)}.verse i{font-style:normal;width:20px;flex:none;color:var(--slate)}.verse.sel{background:var(--raised)}
/* Cantiques : saisie | recueil */
.hymns{display:grid;grid-template-columns:minmax(0,1fr) 264px;overflow:hidden}
.form{padding:4px 12px 12px 16px;gap:10px;overflow:hidden}
.form .field{height:36px}
.parts{gap:8px;overflow-y:auto;scrollbar-width:thin}
.part{border:1px solid var(--hairline);border-radius:var(--radius);padding:8px;flex:none}
.part textarea{width:100%;height:64px;resize:none;margin-top:6px;background:var(--ink);color:var(--parchment);border:1px solid var(--control-line);border-radius:6px;padding:6px 10px;font:14px/20px var(--font)}
.ico{width:28px;height:28px;display:flex;align-items:center;justify-content:center;border:1px solid var(--control-line);border-radius:6px}
.book{border-left:1px solid var(--hairline);padding:4px 8px 8px;gap:4px;overflow:hidden}
.tag{font-size:12px;line-height:16px;padding:0 6px;border-radius:4px;border:1px solid var(--control-line);color:var(--slate);flex:none}
/* Paramètres : deux groupes titrés */
.prefs{padding:4px 16px 16px;gap:12px;overflow-y:auto;scrollbar-width:thin}
.group{border:1px solid var(--hairline);border-radius:var(--radius-lg);padding:14px;gap:12px;flex:none}
.group h2{font-size:16px;line-height:22px}
.two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px}
.cam{aspect-ratio:16/9;border-radius:6px;position:relative;background:linear-gradient(160deg,#e8edf2,#aab6c2)}
.cam.dark{background:linear-gradient(160deg,#3a4250,#12151b)}
.cam div{position:absolute;left:5%;right:5%;bottom:7%;background:rgba(0,0,0,.92);color:#fff;font-size:10px;line-height:14px;padding:6px 10px}
.slider{gap:4px}.slider input{width:100%;accent-color:var(--parchment);height:20px}
.thumb{width:128px;aspect-ratio:16/9;border-radius:6px;background:linear-gradient(135deg,#27364f,#0d1119);flex:none}
.switch{width:40px;height:22px;border-radius:11px;background:var(--parchment);position:relative;flex:none}.switch:after{content:"";position:absolute;width:16px;height:16px;border-radius:50%;background:var(--ink);top:3px;right:3px}
@container console (max-width:1366px){
  .app,.top{grid-template-columns:200px minmax(0,1fr) 456px}
  .app{grid-template-rows:72px minmax(0,1fr)}
  .brand{padding:0 16px}.meta{padding-right:16px}.meta .culte{display:none}
  .stage{padding:0 16px 16px;gap:12px}.duo{grid-template-columns:minmax(0,1fr) 200px;gap:12px}
  .bible{grid-template-columns:148px 140px minmax(0,1fr)}
  .hymns{grid-template-columns:minmax(0,1fr) 232px}
  .foot .lbl{display:none}
  .deroule{padding-left:10px}.item{padding:0 8px;gap:4px}
}
@container console (max-height:760px){
  .air{width:min(100%,calc(38cqh * 16 / 9));align-self:center}
  .sortie{height:48px}.btn{height:40px}
}
@container console (max-width:1100px){
  .app,.top{grid-template-columns:150px minmax(0,1fr) 340px}
  .brand span{display:none}
  .duo{grid-template-columns:1fr}.duo>div:first-child{display:none}.duo>div:last-child{padding-top:0!important}
  .bible{grid-template-columns:136px 108px minmax(0,1fr)}.bible .item{font-size:13px}
  .hymns{grid-template-columns:1fr}.book{display:none}
  .two{grid-template-columns:1fr}.prefs .row{flex-wrap:wrap}
  .foot{flex-wrap:wrap}
}
```

## Projection

```css
.screen{width:960px;aspect-ratio:16/9;container-type:inline-size;background:#000;position:relative;overflow:hidden;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:#fff}
.screen .bg{position:absolute;inset:0;background:linear-gradient(135deg,#27364f,#0d1119);opacity:.4}
.screen p,.screen small{position:relative}.screen p{padding:0 8cqw;line-height:1.35;font-weight:400}
.screen small{font-size:1.6cqw;opacity:.75;margin-top:2cqw}
.court p{font-size:4.6cqw}.long p{font-size:2.9cqw;line-height:1.4}.long{padding-bottom:5cqw}
.ticker{position:absolute;left:0;right:0;bottom:0;height:5cqw;border-top:.25cqw solid var(--tally);background:var(--panel);display:flex;align-items:center;padding:0 2cqw;font-size:2cqw;white-space:nowrap}
```

## Contrastes, recalculés de mon côté

Les onze paires annoncées par le design tombent au centième près. Trois
descendent sous 4,5:1 et ne portent donc **que des bordures et des pastilles**,
jamais du texte : `control-line` sur panneau (3,53) et sur relief (3,09),
`tally` sur relief (3,16).

`--on-tally` (blanc sur tally, 4,09:1) **n'est utilisé nulle part** dans le CSS
livré. S'il servait un jour à du texte de moins de 18 px, il échouerait.
