import {readFileSync,writeFileSync,mkdirSync,cpSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';

export const repo='https://github.com/drlechk/smartrosary-desktop-app';
export const suffixes=['mac-arm64.dmg','mac-x64.dmg','win-x64.exe','linux-x86_64.AppImage'];
const changes={
 de:['Version','Datum','Änderungen','Die USB-Verbindung kann sich nach einer ausgebliebenen Antwort erholen. Ein zweiter Start öffnet das vorhandene Fenster. Der Anliegen-Planer ordnet Datumsfelder neu, durchsucht interne und microSD-Bilder und bestätigt gespeicherte Zuordnungen. Ein Fortschrittsbalken zeigt die USB-Installation. Die Tonauswahl steht direkt im USB-Bereich. Das macOS-Volume hat ein abgerundetes Symbol.'],
 en:['Version','Date','Changes','USB can recover after a missed reply. Launching again focuses the existing window. The planner aligns dates, searches internal and microSD images and confirms saved assignments. USB installation shows progress and uses a single sound picker. The macOS volume icon has rounded corners.'],
 fr:['Version','Date','Modifications','La connexion USB peut reprendre après une réponse manquante. Relancer l’application réaffiche la fenêtre ouverte. Le planning aligne les dates, recherche les images internes et microSD et confirme leur enregistrement. La progression et le choix des sons sont regroupés dans l’installation USB. L’icône du volume macOS est arrondie.'],
 es:['Versión','Fecha','Cambios','La conexión USB puede recuperarse si falta una respuesta. Al iniciar de nuevo se muestra la ventana existente. El planificador alinea las fechas, busca imágenes internas y en la microSD y confirma la asignación guardada. La instalación USB muestra el progreso y un único selector de sonidos. El icono del volumen de macOS tiene esquinas redondeadas.'],
 pl:['Wersja','Data','Zmiany','Połączenie USB może zostać wznowione po braku odpowiedzi. Kolejne uruchomienie przywraca otwarte okno. Harmonogram wyrównuje pola dat, pozwala wyszukiwać obrazy w pamięci i na microSD oraz potwierdza zapis. Instalator USB pokazuje postęp i jeden wybór dźwięków. Ikona woluminu macOS ma zaokrąglone rogi.'],
 pt:['Versão','Data','Alterações','A ligação USB pode ser retomada após uma resposta em falta. Ao iniciar novamente, a janela aberta volta ao primeiro plano. O planeador alinha as datas, pesquisa imagens internas e no cartão microSD e confirma a gravação. A instalação USB mostra o progresso e um único seletor de sons. O ícone do volume macOS tem cantos arredondados.']
};
const usbNotes234={
  "de": "2.34 · Der Rosary bestätigt beim WLAN-Update jeden geschriebenen Block und zeigt nach einem Abbruch eine Fehlermeldung. Die rechteckigen 1,8-Zoll-Modelle unterstützen ab 2.34 auch reine Firmware-Updates über USB mit Android, Dashboard und Desktop.",
  "en": "2.34 · The Rosary confirms written firmware blocks over Wi-Fi and shows an error after an interruption. From 2.34, the rectangular 1.8-inch models support firmware-only USB updates with Android, Dashboard and Desktop.",
  "fr": "2.34 · Rosary confirme les blocs écrits par Wi-Fi et affiche une erreur en cas d’interruption. À partir de la version 2.34, les modèles rectangulaires de 1,8 pouce permettent de mettre à jour le micrologiciel seul par USB depuis Android, le tableau de bord et l’application de bureau.",
  "pl": "2.34 · Rosary potwierdza zapis bloków aktualizacji przez Wi-Fi i wyświetla błąd po przerwaniu połączenia. Od wersji 2.34 prostokątne modele 1,8 cala obsługują aktualizację samego oprogramowania przez USB z Androida, panelu i aplikacji komputerowej.",
  "pt": "2.34 · O Rosary confirma os blocos gravados por Wi-Fi e mostra um erro se a atualização for interrompida. A partir da versão 2.34, os modelos retangulares de 1,8 polegadas permitem atualizar apenas o firmware por USB no Android, no painel e na aplicação de computador.",
  "es": "2.34 · Rosary confirma los bloques escritos por wifi y muestra un error si se interrumpe la actualización. Desde 2.34 los modelos rectangulares de 1,8 pulgadas permiten actualizar solo el firmware por USB desde Android, el panel y la aplicación de escritorio."
};
const introNotes={
  "de": "2.33 · Die vier Einführungsperlen haben denselben Abstand wie die Perlen im äußeren Kranz. Das größere Kreuz hat leicht abgerundete Ecken und sitzt ohne Strahlenkranz direkt über der ersten Perle.",
  "en": "2.33 · The four opening beads follow the spacing of the outer loop. A larger cross with gently rounded corners sits just above the first bead, without rays.",
  "fr": "2.33 · Les quatre grains d’introduction sont espacés comme ceux de la boucle. La croix, plus grande et aux coins légèrement arrondis, se trouve juste au-dessus du premier grain, sans rayons.",
  "pl": "2.33 · Cztery początkowe paciorki mają takie same odstępy jak paciorki w pętli. Większy krzyż z lekko zaokrąglonymi rogami znajduje się tuż nad pierwszym paciorkiem i nie ma już promieni.",
  "pt": "2.33 · As quatro contas iniciais têm o mesmo espaçamento das contas do círculo. A cruz é maior, tem cantos ligeiramente arredondados e aparece sem raios logo acima da primeira conta.",
  "es": "2.33 · Las cuatro cuentas iniciales tienen la misma separación que las del aro. La cruz es más grande, tiene las esquinas ligeramente redondeadas y aparece sin rayos justo encima de la primera cuenta."
};
const flatNotes={
  "de": "2.31 · Die aktuelle Perle hat einen weißen Kern und einen gleichmäßig zentrierten weißen Ring. Kreuz und Perlen erscheinen flach und ohne schwarze Außenkontur.",
  "en": "2.31 · The current bead has a solid white center with an evenly spaced white ring. The cross and beads now have a flat finish without black outlines.",
  "fr": "2.31 · Un anneau blanc entoure à distance égale le centre blanc du grain actuel. La croix et les grains apparaissent à plat, sans contour noir.",
  "pl": "2.31 · Biały pierścień otacza środek bieżącego paciorka w równej odległości. Krzyż i paciorki mają teraz płaski wygląd bez czarnych obwódek.",
  "pt": "2.31 · Um anel branco envolve a uma distância uniforme o centro branco da conta atual. A cruz e as contas aparecem sem sombras nem contornos pretos.",
  "es": "2.31 · Un anillo blanco rodea a una distancia uniforme el centro blanco de la cuenta actual. La cruz y las cuentas se muestran sin sombras ni bordes negros."
};
const previewNotes={
  de:'Die Live-Ansicht zeigt die aktuelle Perle weiß ausgefüllt, große Zwischenperlen in einer Kontrastfarbe und das Kreuz in der Mitte. Der Installer enthält Firmware 2.30.',
  en:'Live view shows a solid white current bead, contrasting large beads and the cross at the center. The installer includes firmware 2.30.',
  pl:'Podgląd na żywo pokazuje biały bieżący paciorek, duże paciorki w kontrastowym kolorze i krzyż na środku. Instalator zawiera oprogramowanie 2.30.',
  fr:'La vue en direct affiche le grain actuel en blanc, les gros grains en couleur contrastée et la croix au centre. Le programme d’installation inclut le micrologiciel 2.30.',
  es:'La vista en vivo muestra la cuenta actual en blanco, las grandes en un color de contraste y la cruz en el centro. El instalador incluye el firmware 2.30.',
  pt:'A vista em direto mostra a conta atual a branco, as grandes em cor contrastante e a cruz ao centro. O instalador inclui o firmware 2.30.'
};
const linkNotes={
  de:'Das Download-Menü und der Update-Hinweis öffnen die Desktop-Seite in deiner Sprache. Über „Anleitung“ gelangst du direkt zum Dashboard-Handbuch.',
  en:'The download menu and update banner open the Desktop page in your language. Instructions take you directly to the Dashboard guide.',
  pl:'Menu pobierania i powiadomienie o aktualizacji otwierają stronę aplikacji w Twoim języku. Link „Instrukcja” prowadzi do podręcznika panelu.',
  fr:'Le menu de téléchargement et le bandeau de mise à jour ouvrent la page Desktop dans ta langue. Le lien « Instructions » mène au guide du tableau de bord.',
  es:'El menú de descargas y el aviso de actualización abren la página de Desktop en tu idioma. El enlace «Instrucciones» lleva a la guía del panel.',
  pt:'O menu de transferências e o aviso de atualização abrem a página do Desktop no teu idioma. A ligação «Instruções» abre o guia do painel.'
};
const updateNotes={
  "de": "Beim Start prüft die App über GitHub Pages, ob eine neuere stabile Desktop-Version verfügbar ist. Der Hinweis öffnet die Downloads im Browser. Die Installation bleibt manuell.",
  "en": "At startup the app checks GitHub Pages for a newer stable desktop release. The banner opens the downloads in your browser. Installation is manual.",
  "pl": "Przy uruchomieniu aplikacja sprawdza w GitHub Pages, czy jest nowsza stabilna wersja Desktop. Baner otwiera stronę pobierania w przeglądarce. Aktualizację instaluje się ręcznie.",
  "fr": "Au démarrage, l’application recherche sur GitHub Pages une version stable plus récente de Desktop. Le bandeau ouvre les téléchargements dans le navigateur. L’installation reste manuelle.",
  "es": "Al iniciar, la aplicación comprueba en GitHub Pages si hay una versión estable más reciente de Desktop. El aviso abre las descargas en el navegador. La instalación es manual.",
  "pt": "Ao iniciar, a aplicação verifica no GitHub Pages se há uma versão estável mais recente do Desktop. O aviso abre as transferências no navegador. A instalação é manual."
};
const tour={
  "de": [
    "Statistik",
    "Zurück",
    "Weiter",
    "Pause",
    "Abspielen",
    "USB verbindet sich nach kurzen Bluetooth-Abrufen zuverlässiger. Beim Beenden wartet die App auf die Freigabe des Ports.",
    "Erste vollständige Ausgabe mit Dashboard, Installer, lokalem esptool und MCP für alle drei Plattformen.",
    "Beispielgerät Lech · 1,8″ Hochformat · Demodaten"
  ],
  "en": [
    "Statistics",
    "Previous",
    "Next",
    "Pause",
    "Play",
    "USB tolerates short Bluetooth reads. The app waits for the serial connection to close before exiting.",
    "First complete release with Dashboard, Installer, local esptool and MCP for all three platforms.",
    "Sample device Lech · 1.8″ portrait · Demo data"
  ],
  "pl": [
    "Statystyki",
    "Wstecz",
    "Dalej",
    "Wstrzymaj",
    "Odtwórz",
    "Połączenie USB toleruje krótkie odczyty Bluetooth. Aplikacja czeka na zwolnienie portu przed zamknięciem.",
    "Pierwsze pełne wydanie z panelem, instalatorem, lokalnym esptool i MCP dla trzech platform.",
    "Urządzenie Lech · 1,8″ w pionie · Dane przykładowe"
  ],
  "fr": [
    "Statistiques",
    "Précédent",
    "Suivant",
    "Pause",
    "Lecture",
    "La connexion USB tolère les lectures Bluetooth brèves. L’application attend la fermeture du port avant de quitter.",
    "Première version complète avec tableau de bord, installateur, esptool local et MCP pour les trois plateformes.",
    "Appareil Lech · 1,8″ en portrait · Données de démonstration"
  ],
  "pt": [
    "Estatísticas",
    "Anterior",
    "Seguinte",
    "Pausa",
    "Reproduzir",
    "A ligação USB tolera leituras Bluetooth curtas. A aplicação aguarda a libertação da porta antes de sair.",
    "Primeira versão completa com painel, instalador, esptool local e MCP para as três plataformas.",
    "Dispositivo Lech · 1,8″ vertical · Dados de demonstração"
  ],
  "es": [
    "Estadísticas",
    "Anterior",
    "Siguiente",
    "Pausa",
    "Reproducir",
    "La conexión USB admite lecturas breves por Bluetooth. La aplicación espera a que se libere el puerto antes de salir.",
    "Primera versión completa con panel, instalador, esptool local y MCP para las tres plataformas.",
    "Dispositivo Lech · 1,8″ vertical · Datos de ejemplo"
  ]
};
const labels={
  "de": [
    "Hinweise zum ersten Start",
    "„Apple konnte nicht überprüfen, ob ‚Smart Rosary‘ frei von Schadsoftware ist, die deinen Mac beschädigen oder deine Privatsphäre verletzen kann.“ Öffne nach dem ersten Startversuch „Systemeinstellungen“ → „Datenschutz und Sicherheit“ → „Dennoch öffnen“ → „Öffnen“.",
    "Bei „Der Computer wurde durch Windows geschützt“ im SmartScreen-Dialog „Weitere Informationen“ → „Trotzdem ausführen“ wählen. Die Benutzerkontensteuerung kann danach „Unbekannter Herausgeber“ anzeigen.",
    "Unter GNOME „Eigenschaften“ → „Als Programm ausführbar“ aktivieren. Alternativ im Downloadordner im Terminal ausführen",
    "Der Wortlaut hängt von der Systemversion ab. Bestätige nur, wenn die Datei aus dem offiziellen Release stammt und die SHA-256-Prüfsumme stimmt. Bei einer Malware- oder Beschädigungswarnung abbrechen.",
    "Übersicht",
    "Gebetsanliegen",
    "Einstellungen",
    "Hintergründe",
    "Vorschau schließen"
  ],
  "en": [
    "First launch",
    "“Apple could not verify …” or “developer cannot be verified”. After the first attempt, open System Settings → Privacy & Security → Open Anyway → Open.",
    "“Windows protected your PC” or “Unknown publisher”. In SmartScreen choose More info → Run anyway.",
    "On GNOME enable Properties → Executable as Program. Or run this in the download directory",
    "Wording varies by OS version. Only confirm if the file is from the official release and its SHA-256 matches. Stop if warned about malware or damage.",
    "Overview",
    "Prayer intentions",
    "Settings",
    "Wallpapers",
    "Close preview"
  ],
  "fr": [
    "Premier démarrage",
    "Si Apple ne peut pas vérifier l’app, après le premier essai, ouvre Réglages Système → Confidentialité et sécurité → Ouvrir quand même → Ouvrir.",
    "« Windows a protégé votre ordinateur » ou « Éditeur inconnu ». Dans SmartScreen, choisis Informations complémentaires → Exécuter quand même.",
    "Sous GNOME, rends le fichier exécutable dans Propriétés ou lance cette commande dans le dossier du téléchargement",
    "Le texte varie selon le système. Ne confirme que si le fichier provient de la version officielle et que son SHA-256 correspond. Arrête en cas d’alerte de logiciel malveillant ou de fichier endommagé.",
    "Aperçu",
    "Intentions",
    "Réglages",
    "Fonds d’écran",
    "Fermer l’aperçu"
  ],
  "es": [
    "Primer inicio",
    "Si Apple no puede verificar la app, tras el primer intento abre Ajustes del Sistema → Privacidad y seguridad → Abrir igualmente → Abrir.",
    "«Windows protegió su PC» o «Editor desconocido». En SmartScreen, elige Más información → Ejecutar de todas formas.",
    "En GNOME permite la ejecución en Propiedades o ejecuta este comando en la carpeta de descarga",
    "El texto depende de la versión del sistema. Confirma solo si el archivo es de la versión oficial y coincide el SHA-256. Cancela si aparece una advertencia de malware o de archivo dañado.",
    "Resumen",
    "Intenciones",
    "Ajustes",
    "Fondos",
    "Cerrar vista previa"
  ],
  "pt": [
    "Primeira abertura",
    "Se a Apple não conseguir verificar a aplicação, após a primeira tentativa abre Definições do sistema → Privacidade e segurança → Abrir. Confirma em Abrir.",
    "«O Windows protegeu o seu PC» ou «Editor desconhecido». No SmartScreen seleciona Mais informações → Executar mesmo assim.",
    "No GNOME permite a execução nas Propriedades ou usa este comando na pasta de transferência",
    "O texto varia conforme a versão do sistema. Confirma apenas se o ficheiro for da versão oficial e o SHA-256 corresponder. Cancela se houver um alerta de software malicioso ou ficheiro danificado.",
    "Resumo",
    "Intenções",
    "Definições",
    "Fundos",
    "Fechar pré-visualização"
  ],
  "pl": [
    "Pierwsze uruchomienie",
    "Jeśli Apple nie może zweryfikować aplikacji, po pierwszej próbie otwórz Ustawienia systemowe → Prywatność i ochrona → Otwórz mimo to → Otwórz.",
    "„System Windows ochronił ten komputer” lub „Nieznany wydawca”. W SmartScreen wybierz Więcej informacji → Uruchom mimo to.",
    "W GNOME zezwól na uruchamianie w oknie Właściwości lub w katalogu pobierania wykonaj polecenie",
    "Tekst zależy od wersji systemu. Potwierdź tylko wtedy, gdy plik pochodzi z oficjalnego wydania i suma SHA-256 jest zgodna. Przerwij, jeśli pojawi się ostrzeżenie o złośliwym oprogramowaniu lub uszkodzeniu.",
    "Przegląd",
    "Intencje",
    "Ustawienia",
    "Tapety",
    "Zamknij podgląd"
  ]
};
const keywords = {
  en: 'Digital Rosary, Electronic Rosary, Electric Rosary, Smart Rosary',
  de: 'Digitaler Rosenkranz, Elektronischer Rosenkranz, Elektrischer Rosenkranz, Smarter Rosenkranz, Intelligenter Rosenkranz, Smart Rosary',
  pl: 'Różaniec cyfrowy, Różaniec elektroniczny, Różaniec elektryczny, Różaniec inteligentny, Smart Rosary',
  fr: 'Chapelet numérique, Chapelet électronique, Chapelet électrique, Chapelet intelligent, Smart Rosary',
  es: 'Rosario digital, Rosario electrónico, Rosario eléctrico, Rosario inteligente, Smart Rosary',
  pt: 'Terço digital, Terço eletrónico, Terço elétrico, Terço inteligente, Smart Rosary'
};
const locales={
 de:['Download','Versionsverlauf','Einblicke','Zuletzt bereitgestellt','Verwalte deinen elektronischen Rosenkranz und installiere Updates über USB oder Bluetooth. Dashboard und Installer teilen sich ein Fenster.','Apple Silicon oder Intel wählen. Die App ist nicht von Apple notarisiert.','Setup ohne Herausgeberzertifikat.','AppImage vor dem Start ausführbar machen.','Anleitung','Farbmodus','Installationsprogramm'],
 en:['Download','Version history','Screenshots','Last deployed','Manage your electronic rosary and install updates via USB or Bluetooth. The dashboard and installer share one window.','Choose Apple Silicon or Intel. The app is not notarized by Apple.','Setup without a publisher certificate.','Make the AppImage executable before opening it.','Instructions','Appearance','Installer'],
 pl:['Pobierz','Historia wersji','Zrzuty ekranu','Ostatnie wdrożenie','Zarządzaj różańcem elektronicznym i instaluj aktualizacje przez USB lub Bluetooth. Panel i instalator działają w jednym oknie.','Wybierz Apple Silicon lub Intel. Aplikacja nie ma notaryzacji Apple.','Instalator bez certyfikatu wydawcy.','Nadaj plikowi AppImage prawo do wykonywania.','Instrukcja','Motyw','Instalator'],
 es:['Descargar','Historial de versiones','Capturas de pantalla','Último despliegue','Gestiona tu rosario electrónico e instala actualizaciones por USB o Bluetooth. El panel y el instalador comparten una ventana.','Elige Apple Silicon o Intel. Sin notarización de Apple.','Instalador sin certificado de editor.','Da permiso de ejecución al AppImage.','Instrucciones','Tema','Instalador'],
 fr:['Télécharger','Historique des versions','Captures d’écran','Dernier déploiement','Gérez votre chapelet électronique et installez les mises à jour par USB ou Bluetooth. Le tableau de bord et le programme d’installation partagent la même fenêtre.','Choisissez Apple Silicon ou Intel. Sans notarisation Apple.','Installation sans certificat d’éditeur.','Rendez le fichier AppImage exécutable.','Instructions','Thème','Installation'],
 pt:['Transferir','Histórico de versões','Capturas de ecrã','Última publicação','Gere o teu terço eletrónico e instala atualizações por USB ou Bluetooth. O painel e o instalador partilham a mesma janela.','Escolhe Apple Silicon ou Intel. Sem notarização da Apple.','Instalador sem certificado de editor.','Dá permissão de execução ao AppImage.','Instruções','Tema','Instalador']
};
export function releases(input){
  return input.flat().filter(r=>!r.draft&&!r.prerelease&&/^v\d+\.\d+\.\d+$/.test(r.tag_name)&&
    Number.isFinite(Date.parse(r.published_at))).map(r=>{
      const tag=r.tag_name, version=tag.slice(1);
      const urls=[...suffixes.map(end=>'SmartRosary-'+version+'-'+end),'SHA256SUMS.txt'].map(name=>{
        const url=repo+'/releases/download/'+tag+'/'+name;
        return r.assets.some(a=>a.name===name && a.size>0 && a.browser_download_url===url)?url:null;
      });
      const note=String(r.body||'').split('\n')[0].slice(0,320).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
      return {tag,urls,note,date:new Date(r.published_at),complete:urls.every(Boolean)};
    }).sort((a,b)=>b.tag.slice(1).localeCompare(a.tag.slice(1),'en',{numeric:true}));
}

export function latestRelease(history){
 return history.find(r=>r.complete);
}
export function render(lang,history,stamp){
 const [download,log,shots,deployed,lead,mac,win,linux,help,mode,installer]=locales[lang];
 const latest=latestRelease(history);
 const date=(time,clock=false)=>time.toLocaleString(lang,{dateStyle:'long',timeZone:'UTC',...(clock?{timeStyle:'short'}:{})});
 const link=(i,name)=>latest?'<a class="get btn" href="'+latest.urls[i]+'">↓ '+name+'</a>':'';
 const [start,apple,windows,appimage,trust,...captions]=labels[lang];
 const appleLocale={de:'de-de',en:'en-us',fr:'fr-fr',es:'es-es',pt:'pt-pt',pl:'pl-pl'}[lang];
 const hints={macOS:apple+' <a href="https://support.apple.com/'+appleLocale+'/102445">Apple ↗</a>',Windows:windows+' <a href="https://learn.microsoft.com/windows/apps/package-and-deploy/smartscreen-reputation">Microsoft ↗</a>',Linux:appimage+(latest?'<code>chmod +x '+latest.urls[3].split('/').pop()+'</code>':'')};
 const icons={macOS:'apple',Windows:'windows',Linux:'linux'};
 const tile=(title,text,buttons)=>'<article><h3><img width="26" height="26" src="icons/'+icons[title]+'.svg" alt="">'+title+'</h3><p>'+text+'</p><div>'+buttons+'</div><details><summary>'+start+'</summary><p>'+hints[title]+'</p></details></article>';
 const base='https://drlechk.github.io/smartrosary-desktop-app/';
 const alternates=Object.keys(locales).map(code=>
   '<link rel="alternate" hreflang="'+code+'" href="'+base+code+'.html">').join('');
 const langs=Object.keys(locales).map(k=>'<option value="'+k+'" '+(lang===k?'selected':'')+'>'+k.toUpperCase()+'</option>').join('');
 const [stats,prev,next,pause,play,usb,first,sample]=tour[lang];
 const [versionLabel,dateLabel,changeLabel,currentNote]=changes[lang];
 const selected=latest || history[0];
 const options=history.map(r=>'<option value="'+r.tag+'"'+(r===selected?' selected':'')+'>'+r.tag+'</option>').join('');
 const plannerFix={
   de:'Der Anliegen-Planer bleibt im Tab „Anliegen“. Der Dateibrowser nutzt auch in breiten Fenstern wieder die verfügbare Höhe.',
   en:'The planner stays in the Intentions tab. The file browser uses the available height again in wide windows.',
   pl:'Planer jest widoczny tylko w zakładce intencji. W szerokich oknach przeglądarka plików znów wykorzystuje dostępną wysokość.',
   fr:'Le planificateur reste dans l’onglet des intentions. Dans les fenêtres larges, le navigateur de fichiers retrouve toute la hauteur disponible.',
   es:'El planificador solo aparece en la pestaña de intenciones. El explorador de archivos vuelve a aprovechar la altura disponible en ventanas anchas.',
   pt:'O planeador só aparece no separador das intenções. O gestor de ficheiros volta a usar a altura disponível nas janelas largas.'
 };
 const notes={'v0.1.12':usbNotes234[lang],'v0.1.11':introNotes[lang],'v0.1.10':flatNotes[lang],'v0.1.9':previewNotes[lang],'v0.1.8':plannerFix[lang],'v0.1.7':currentNote,'v0.1.3':first,'v0.1.4':usb,'v0.1.5':updateNotes[lang],'v0.1.6':linkNotes[lang]};
 const platformNames=['macOS · Apple Silicon','macOS · Intel','Windows · x64','Linux · AppImage','SHA-256'];
 const rows=history.map(r=>{
   const archive=r.complete && r!==latest
     ? '<details class="archive"><summary>'+download+' '+r.tag+'</summary><div class="links">'+
       r.urls.map((url,i)=>'<a href="'+url+'">'+platformNames[i]+'</a>').join('')+'</div></details>' : '';
   return '<li id="'+r.tag+'"'+(r===selected?'':' hidden')+'><time datetime="'+r.date.toISOString()+'">'+
     dateLabel+' · '+date(r.date)+'</time><p><strong>'+changeLabel+'</strong><span>'+(notes[r.tag]||r.note||r.tag)+'</span></p>'+archive+'</li>';
 }).join('');
 const images=['overview','avg','intentions','settings','wp','installer'].map((page,i)=>{
   const title=[captions[0],stats,captions[1],captions[2],captions[3],installer][i],name='screens/'+lang+'-light-'+page+'.webp';
   return '<a class="shot" href="'+name+'"><img loading="lazy" width="1280" height="1120" src="'+name+'" alt="'+title+'"></a>';
 }).join('');
 return `<!doctype html>
<html lang="${lang}" data-site="desktop"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="canonical" href="${base}${lang}.html">
${alternates}<link rel="alternate" hreflang="x-default" href="${base}">
<title>Smart Rosary Desktop · ${download}</title><meta name="description" content="${lead}">
<meta name="keywords" content="${keywords[lang]}">
<link rel="icon" href="favicon.svg"><link rel="stylesheet" href="design/base.css"><link rel="stylesheet" href="page.css"><script defer src="page.js"></script></head>
<body><header class="sr-mast"><a class="sr-home" href="../smartrosary/${lang}.html"><img width="38" height="38" src="favicon.svg" alt=""><span class="sr-wordmark">Smart Rosary<span>Desktop</span></span></a><div class="lang"><button id="sr-mode" aria-label="${mode}">◐</button><select id="langSelect" class="sr-language" aria-label="Language">${langs}</select></div></header>
<main><div class="card"><div class="hero sr-sky"><h1>Smart Rosary Desktop</h1></div><div class="sr-intro"><p>${lead}</p>
<a href="https://drlechk.github.io/smartrosary-howto/howto/dashboard-${lang}.html">${help} ↗</a></div>
<section><h2>${download} ${latest?.tag||''}</h2><div class="platforms">
${tile('macOS',mac,link(0,'Apple Silicon')+link(1,'Intel'))}
${tile('Windows',win,link(2,'Setup · x64'))}
${tile('Linux',linux,link(3,'AppImage · x86-64'))}</div>
<p class="warning">${trust}</p><div class="links"><a href="#history">${log} ↓</a>${latest?'<a href="'+latest.urls[4]+'">SHA-256</a>':''}</div></section>
<section id="screens" aria-label="${shots}"><h2>${shots}</h2><p class="sample">${sample}</p><div class="gallery">${images}</div>
<p class="caption"></p><div class="controls"><button id="prev" aria-label="${prev}">←</button><button id="play" data-pause="${pause}" data-play="${play}" aria-label="${pause}">Ⅱ</button><button id="next" aria-label="${next}">→</button></div><output></output></section></div>
<section id="history" class="card"><h2>${log}</h2>
<label for="changelogVersion">${versionLabel}<select id="changelogVersion"${selected?'':' disabled'}>${options}</select></label>
<ul aria-live="polite">${rows}</ul></section></main><dialog><button aria-label="${captions[4]}">×</button><img alt=""></dialog>
<footer><span>${deployed} · <time datetime="${stamp.toISOString()}">${date(stamp,true)} UTC</time></span><a href="${repo}">GitHub ↗</a></footer></body></html>`;
}

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const history=releases(JSON.parse(readFileSync(process.argv[2])));
 const output=process.argv[3]||'_site', stamp=new Date();
 mkdirSync(output+'/design',{recursive:true});
 writeFileSync(output+'/latest.json',JSON.stringify({version:latestRelease(history)?.tag.slice(1)??null}));
 for(const name of ['icons','screens','page.css','page.js']) cpSync('site/'+name,output+'/'+name,{recursive:true});
 for(const name of ['favicon.svg',...['manrope.woff2','Manrope-LICENSE.txt','base.css','night.svg','sky.svg'].map(n=>'design/'+n)])
   cpSync('sources/smartrosary-dashboard/'+name,output+'/'+name);
 for(const lang of Object.keys(locales))writeFileSync(output+'/'+lang+'.html',render(lang,history,stamp));
 writeFileSync(output+'/index.html',render('en',history,stamp));
}
