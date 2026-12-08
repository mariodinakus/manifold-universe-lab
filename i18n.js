// Minimal EL → EN translation layer. Greek is the source language; English is applied on top via a
// text-node pass, a MutationObserver (for dynamic text) and a patched canvas fillText.
(function () {
  const lang = localStorage.getItem("manifold-lang") === "en" ? "en" : "el";
  document.documentElement.lang = lang;
  const btn = document.getElementById("langBtn");
  if (btn) {
    btn.textContent = lang === "en" ? "EL" : "EN";
    btn.title = lang === "en" ? "Ελληνικά" : "English";
    btn.onclick = () => {
      localStorage.setItem("manifold-lang", lang === "en" ? "el" : "en");
      location.reload();
    };
  }
  if (lang !== "en") return;

  const D = {
    "Φαινόμενα": "Phenomena",
    "Φαινόμενο": "Phenomenon",
    "Επτά φαινόμενα της σχετικότητας και της κοσμολογίας, ζωντανά.": "Seven phenomena of relativity and cosmology, live.",
    "Βαρυτικά κύματα · συγχώνευση": "Gravitational waves · merger",
    "Μετάπτωση περιηλίου": "Perihelion precession",
    "Κοσμολογικό redshift": "Cosmological redshift",
    "Σχετικιστική πτήση": "Relativistic flight",
    "Παλιρροϊκές δυνάμεις": "Tidal forces",
    "Διάγραμμα Hubble · αποστάσεις": "Hubble diagram · distances",
    "Εκκεντρότητα e": "Eccentricity e",
    "Ένταση καμπύλωσης ε": "Curvature strength ε",
    "Παράμετρος κρούσης u₀": "Impact parameter u₀",
    "Ταχύτητα β=v/c": "Speed β=v/c",
    "Απόσταση από το κέντρο": "Distance from the centre",
    "Ταχύτητα animation": "Animation speed",
    "Αστρική 10 M☉": "Stellar 10 M☉",
    "Υπερμεγέθης 4×10⁶ M☉": "Supermassive 4×10⁶ M☉",
    "⏸ Παύση": "⏸ Pause",
    "▶ Συνέχεια": "▶ Resume",
    "Φάση": "Phase",
    "Σπείρα (inspiral)": "Inspiral",
    "Συγχώνευση · ringdown": "Merger · ringdown",
    "Χρόνος στον κύκλο": "Time in cycle",
    "Διαδρομή": "Track",
    "Μετατόπιση / τροχιά": "Shift / orbit",
    "Ερμής (πραγματική)": "Mercury (actual)",
    "43″ / αιώνα": "43″ / century",
    "Τύπος": "Formula",
    "Μέγιστη μεγέθυνση": "Peak magnification",
    "Είδωλα": "Images",
    "2 (εκτός από u=0: δακτύλιος)": "2 (ring when u=0)",
    "Ανάλυση": "Scale",
    "Συγκινούμενη απόσταση": "Comoving distance",
    "Θερμοκρασία CMB": "CMB temperature",
    "Hα παρατηρείται στα": "Hα observed at",
    "Παράγοντας γ": "Lorentz factor γ",
    "Διαστολή χρόνου": "Time dilation",
    "Συστολή μήκους": "Length contraction",
    "Doppler εμπρός": "Forward Doppler",
    "Απόσταση": "Distance",
    "Δια-παλιρροϊκή (1.8 m)": "Tidal difference (1.8 m)",
    "Χρόνος πτώσης στο κέντρο": "Free-fall time to centre",
    "D_L (φωτεινότητας)": "D_L (luminosity)",
    "D_A (γωνιακή)": "D_A (angular)",
    "Κλίμακα": "Scale",
    "Κυματομορφή h(t)": "Waveform h(t)",
    "Καμπύλη φωτός A(t)": "Light curve A(t)",
    "Διάγραμμα Hubble: μέτρο απόστασης μ(z)": "Hubble diagram: distance modulus μ(z)",
    "h (σχετικά)": "h (relative)",
    "A (μεγέθυνση)": "A (magnification)",
    "ορίζοντας": "horizon",
    "ορατό": "visible",
    "υπέρυθρο →": "infrared →",
    "Τα βαρυτικά κύματα χρειάζονται WebGL2": "Gravitational waves need WebGL2",
    "Κόκκινες τελείες: περιήλια · η ελλειπτική τροχιά προωθείται λόγω καμπύλωσης": "Red dots: perihelia · the elliptical orbit advances because of curvature",
    "Κύκλος = ακτίνα Einstein · λευκός κύκλος = πραγματική θέση πηγής · φωτεινές κουκκίδες = είδωλα": "Circle = Einstein radius · white ring = true source position · bright dots = images",
    "ΡΕΣΤ-πλαίσιο: φάσμα με γραμμές απορρόφησης": "REST frame: spectrum with absorption lines",
    "Μπλε: μοντέλο καρτέλας 03 · μωβ: Ωm=1 · κοραλί: κενό": "Blue: tab 03 model · violet: Ωm=1 · coral: empty",
    "Μπλε: τρέχον μοντέλο (καρτέλα 03) · μωβ: Ωm=1 · κοραλί: κενό σύμπαν": "Blue: current model (tab 03) · violet: Ωm=1 · coral: empty universe",
    "Πιο αμυδρές πηγές στο ίδιο z ⇒ επιταχυνόμενη διαστολή (ΩΛ>0)": "Fainter sources at the same z ⇒ accelerating expansion (ΩΛ>0)",
    "Σύρε για περιστροφή · χρώμα = καμπύλωση του χωροχρόνου · σπείρα → συγχώνευση → ringdown": "Drag to rotate · colour = spacetime curvature · inspiral → merger → ringdown",
    "Θερμοκρασία Hawking": "Hawking temperature",
    "Χρόνος εξάτμισης": "Evaporation time",
    "έτη": "yr",
    "Παραμόρφωση του χωροχρόνου που παρατηρεί ένας ακίνητος παρατηρητής καθώς το δυαδικό συγχωνεύεται (chirp, συγχώνευση, ringdown).": "Spacetime distortion seen by a stationary observer as the binary merges (chirp, merger, ringdown).",
    "Μεγέθυνση της πηγής καθώς περνά πίσω από τον φακό (Paczyński).": "Source magnification as it passes behind the lens (Paczyński).",
    "Καμπύλες για το τρέχον μοντέλο της καρτέλας 03, για σύμπαν ύλης Ωm=1 και για κενό σύμπαν.": "Curves for the current tab-03 model, for a matter universe Ωm=1 and for an empty universe.",
    "Η σπείρα είναι το πεδίο τετραπόλου cos 2(Φ(t−r/c)−θ). Οι μάζες ‘βυθίζουν’ τον χωροχρόνο· στο τέλος συγχωνεύονται και η νέα μαύρη τρύπα ‘χτυπά’ (ringdown). Κλίμακες ποιοτικές.": "The spiral is the quadrupole field cos 2(Φ(t−r/c)−θ). The masses ‘sink’ spacetime; at the end they merge and the new black hole ‘rings’ (ringdown). Scales are qualitative.",
    "Το GR προσθέτει όρο 3GM·u²/c² στην τροχιά, οπότε η έλλειψη δεν κλείνει: το περιήλιο προχωρά. Εδώ το φαινόμενο είναι υπερβολικά μεγαλωμένο· στον Ερμή είναι 43″ ανά αιώνα.": "GR adds a 3GM·u²/c² term to the orbit, so the ellipse does not close: the perihelion advances. Here the effect is greatly exaggerated; for Mercury it is 43″ per century.",
    "Όταν μια πηγή περνά πίσω από ένα αντικείμενο, το φως διπλώνεται σε δύο είδωλα και η συνολική φωτεινότητα ανεβαίνει και πέφτει συμμετρικά — έτσι ανιχνεύονται εξωπλανήτες και σκοτεινά σώματα.": "When a source passes behind an object its light splits into two images and the total brightness rises and falls symmetrically — this is how exoplanets and dark bodies are detected.",
    "Η διαστολή τεντώνει το φως: κάθε μήκος κύματος πολλαπλασιάζεται επί (1+z). Οι γραμμές Balmer του υδρογόνου μετακινούνται προς το υπέρυθρο· οι αποστάσεις προέρχονται από το μοντέλο της καρτέλας 03.": "Expansion stretches light: every wavelength is multiplied by (1+z). Hydrogen Balmer lines move toward the infrared; distances come from the tab-03 model.",
    "Σε σχετικιστική ταχύτητα η εικόνα του ουρανού συμπιέζεται προς την κατεύθυνση κίνησης (aberration), τα αστέρια εμπρός γίνονται μπλε και φωτεινότερα (Doppler & beaming), πίσω κόκκινα.": "At relativistic speed the sky is squeezed toward the direction of motion (aberration); stars ahead turn blue and brighter (Doppler & beaming), those behind red.",
    "Η παλιρροϊκή διαφορά 2GM·L/r³ μεγαλώνει απότομα κοντά στη μικρή μαύρη τρύπα (σπαγγετοποίηση), ενώ σε υπερμεγέθη διαβαίνεις τον ορίζοντα σχεδόν ανεπαίσθητα.": "The tidal difference 2GM·L/r³ grows sharply near a small black hole (spaghettification), while around a supermassive one you cross the horizon almost unnoticed.",
    "Οι αποστάσεις φωτεινότητας εξαρτώνται από Ωm και ΩΛ. Αν η διαστολή επιταχύνεται, οι μακρινές supernovae φαίνονται πιο αμυδρές από ό,τι σε σύμπαν ύλης.": "Luminosity distances depend on Ωm and ΩΛ. If expansion accelerates, distant supernovae look fainter than in a matter-only universe.",
    "ΡΕΣΤ": "REST",
    " s Γης": " s Earth",
    "1 s πλοίου = ": "1 ship-s = ",
    " συχνότητα": " frequency",
    " · διάταση ": " · stretch ",
    "× (λογαριθμική κλίμακα)": "× (log scale)",
    "Σχήμα: ": "Shape: ",
    "Προς τα εμπρός (έως 148°) · απόκλιση φωτός και Doppler χρώμα · β=": "Forward (up to 148°) · aberration and Doppler colour · β=",
    "Συγκινούμενο πλέγμα στο z επιλεγμένο: κλίμακα a=": "Comoving grid at chosen z: scale a=",
    "ΠΑΡΑΤΗΡΟΥΜΕΝΟ (z = ": "OBSERVED (z = ",
    "): κάθε μήκος κύματος × (1+z) = ×": "): every wavelength × (1+z) = ×",
    "Δφ = 6πGM/(c²p)": "Δφ = 6πGM/(c²p)",
    "Εργαστήριο": "Lab", "Σχετικά": "About",
    "Η γεωμετρία": "The geometry", "του": "of the", "Σύμπαντος": "Universe",
    "Χώρος, καμπυλότητα, τοπολογία και κοσμική εξέλιξη — εξερεύνησε τα μοντέλα με sliders, περιστροφή και zoom. Χωρίς εγκατάσταση, χωρίς εξαρτήσεις.": "Space, curvature, topology and cosmic evolution — explore the models with sliders, rotation and zoom. No install, no dependencies.",
    "Επίπεδη · Σφαιρική · Υπερβολική": "Flat · Spherical · Hyperbolic",
    "11 μαθηματικές επιφάνειες": "11 mathematical surfaces",
    "Πλακόστρωση {7,3}": "{7,3} tessellation",
    "Μαύρη τρύπα · lensing": "Black hole · lensing",
    "Γεωμετρίες": "Geometries", "Μαθηματικές επιφάνειες": "Mathematical surfaces", "Χωροχρόνος": "Spacetime", "Μαύρη τρύπα": "Black hole",
    "Σύρε για περιστροφή · κύλιση ή +/− για zoom": "Drag to rotate · scroll or +/− to zoom",
    "Αυτόματη περιστροφή": "Auto-rotate", "Κοινοποίηση": "Share", "Πλέγμα": "Wireframe", "Καμπυλότητα K": "Curvature K",
    "Χωρική καμπυλότητα": "Spatial curvature",
    "Δισδιάστατα μοντέλα των τριών γεωμετριών σταθερής καμπυλότητας.": "Two-dimensional models of the three constant-curvature geometries.",
    "Επίπεδη": "Flat", "Σφαιρική": "Spherical", "Υπερβολική": "Hyperbolic",
    "Μήκος πλευράς / R": "Side length / R", "▶ Παράλληλη μεταφορά": "▶ Parallel transport",
    "Παραμετρικές επιφάνειες, χωρίς φυσικό ισχυρισμό για το σχήμα του σύμπαντος.": "Parametric surfaces, with no physical claim about the shape of the universe.",
    "Επιφάνεια": "Surface", "Τόρος T²": "Torus T²", "Λωρίδα Möbius": "Möbius strip", "Φιάλη Klein (εμβύθιση)": "Klein bottle (immersion)",
    "Ελικοειδές": "Helicoid", "Αλυσοειδές": "Catenoid", "Υπερβολικό παραβολοειδές": "Hyperbolic paraboloid", "Σφαίρα S²": "Sphere S²",
    "Κυματική επιφάνεια": "Wave surface", "Ψευδοσφαίρα (K=−1)": "Pseudosphere (K=−1)", "Τριφυλλικός κόμβος": "Trefoil knot", "Επιφάνεια Enneper": "Enneper surface",
    "Παράμετρος μορφής": "Shape parameter",
    "Αριθμητική ολοκλήρωση της εξίσωσης Friedmann σε ομογενές σύμπαν με Λ.": "Numerical integration of the Friedmann equation in a homogeneous universe with Λ.",
    "Κλίμακα a (λογαριθμικό slider)": "Scale a (log slider)", "Πρώτα αστέρια": "First stars", "Μέλλον ×10": "Future ×10",
    "▶ Αναπαραγωγή": "▶ Play", "Ⅱ Παύση": "Ⅱ Pause", "Σήμερα": "Today",
    "Εμβύθιση Flamm: χωρική ισημερινή τομή έξω από τον ορίζοντα ενός μη περιστρεφόμενου σώματος.": "Flamm embedding: the spatial equatorial slice outside the horizon of a non-rotating body.",
    "Ακτίνα Schwarzschild (σχετική κλίμακα)": "Schwarzschild radius (relative scale)",
    "Δεν είναι το ίδιο με τον τετραδιάστατο χωροχρόνο, ούτε απεικονίζει την εσωτερική περιοχή ή τη μοναδικότητα.": "This is not the same as four-dimensional spacetime, and it does not depict the interior or the singularity.",
    "Βαρυτικός φακός": "Gravitational lens",
    "Το φως λυγίζει γύρω από μια μαύρη τρύπα: ακριβής ολοκλήρωση των γεωδαισιακών φωτός Schwarzschild ανά pixel — σκιά, δαχτυλίδι φωτονίων και δίσκος με Doppler beaming.": "Light bends around a black hole: exact integration of Schwarzschild null geodesics per pixel — shadow, photon ring and an accretion disk with Doppler beaming.",
    "Μάζα": "Mass", "Δίσκος προσαύξησης": "Accretion disk",
    "Εργαστήριο τριγώνων": "Triangle lab",
    "Άθροισμα γωνιών ισόπλευρου γεωδαισιακού τριγώνου έναντι μήκους πλευράς.": "Angle sum of an equilateral geodesic triangle versus side length.",
    "Τεστ γνώσεων": "Quiz", "Τι είναι": "What it is",
    "Εκπαιδευτικό εργαστήριο που δείχνει πώς η καμπυλότητα αλλάζει τη γεωμετρία: γωνίες τριγώνων, περιφέρειες κύκλων, διαστολή του σύμπαντος.": "An educational lab showing how curvature changes geometry: triangle angles, circle circumferences, the expansion of the universe.",
    "Τι δεν είναι": "What it is not",
    "Δεν είναι παρατηρησιακή προσαρμογή, πλήρης Γενική Σχετικότητα ή N-body προσομοίωση. Η καμπυλότητα από μόνη της δεν καθορίζει την τοπολογία ή τη μοίρα του σύμπαντος.": "It is not an observational fit, full General Relativity or an N-body simulation. Curvature alone does not determine the topology or the fate of the universe.",
    "Τεχνολογία": "Technology",
    "Καθαρό HTML, CSS και JavaScript με WebGL2 και εφεδρικό Canvas 2D. Τρέχει offline· ανοίγεις το": "Plain HTML, CSS and JavaScript with WebGL2 and a Canvas 2D fallback. Runs offline — just open",
    "και δουλεύει.": "and it works.",
    "Συντομεύσεις:": "Shortcuts:", "ενότητες ·": "sections ·", "αναπαραγωγή ·": "play ·", "περιστροφή ·": "rotate ·", "καμπυλότητα ·": "curvature ·", "πλέγμα ·": "wireframe ·",
    "Εκπαιδευτικό μοντέλο. Πηγές:": "Educational model. Sources:", "Πηγαίος κώδικας στο GitHub": "Source code on GitHub",
    "Διαδραστικό εκπαιδευτικό εργαστήριο γεωμετρίας και κοσμολογίας: χωρική καμπυλότητα, μαθηματικές επιφάνειες, FLRW και Schwarzschild.": "Interactive educational lab of geometry and cosmology: spatial curvature, mathematical surfaces, FLRW and Schwarzschild.",
    "Καμπυλότητα, τοπολογία και κοσμική εξέλιξη σε ένα διαδραστικό εργαστήριο.": "Curvature, topology and cosmic evolution in one interactive lab.",
    "Ενότητες": "Sections", "Διαδραστική απεικόνιση": "Interactive view", "Σμίκρυνση": "Zoom out", "Μεγέθυνση": "Zoom in", "Λήψη PNG": "Download PNG",
    "Αντιγραφή συνδέσμου με την τρέχουσα κατάσταση": "Copy a link to the current state", "Χρωματισμός κατά Gaussian καμπυλότητα": "Colour by Gaussian curvature",
    "Κανονική πλακόστρωση {7,3}": "Regular {7,3} tessellation", "Μεταφέρει ένα διάνυσμα γύρω από το τρίγωνο": "Carries a vector around the triangle", "Διάγραμμα": "Chart",
    "Ψευδοσφαίρα (tractricoid): σταθερή αρνητική καμπυλότητα K=−1 — τοπικό μοντέλο υπερβολικής γεωμετρίας. Έχει ανώμαλη ακμή στο στόμιο.": "Pseudosphere (tractricoid): constant negative curvature K=−1 — a local model of hyperbolic geometry. It has a singular edge at the rim.",
    "Σωληνωτή περιοχή τριφυλλικού κόμβου: ένας ενσωματωμένος τόρος του οποίου ο άξονας δεν λύνεται στον R³.": "Tubular neighbourhood of a trefoil knot: an embedded torus whose core cannot be unknotted in R³.",
    "Ελάχιστη επιφάνεια (μέση καμπυλότητα H=0) με αυτοτομές για μεγάλες τιμές των u, v.": "Minimal surface (mean curvature H=0) that self-intersects for large u, v.",
    "Συμπαγής επιφάνεια χωρίς σύνορο. Ένας επίπεδος τόρος έχει περιοδικά όρια· ο εμβυθισμένος τόρος εδώ δεν έχει παντού μηδενική καμπυλότητα.": "Compact surface without boundary. A flat torus has periodic boundaries; the embedded torus here does not have zero curvature everywhere.",
    "Μη προσανατολίσιμη επιφάνεια με μία ακμή.": "Non-orientable surface with one edge.",
    "Παραμετρική εμβύθιση της Klein bottle στο R³": "Parametric immersion of the Klein bottle in R³",
    "Κλειστή μη προσανατολίσιμη επιφάνεια. Η αυτοτομή στην τρισδιάστατη εμβύθιση είναι αναγκαία.": "Closed non-orientable surface. Self-intersection in the 3D immersion is unavoidable.",
    "Κλασική ελάχιστη επιφάνεια.": "Classic minimal surface.", "Ελάχιστη επιφάνεια εκ περιστροφής.": "Minimal surface of revolution.",
    "Αρνητική αλλά μη σταθερή καμπυλότητα.": "Negative but non-constant curvature.", "Σταθερή θετική Gaussian καμπυλότητα 1/R².": "Constant positive Gaussian curvature 1/R².",
    "Περιοδική κυματομορφή.": "Periodic waveform.", "Ναι": "Yes", "Όχι": "No",
    "Στροφή διανύσματος μετά τον κύκλο:": "Vector rotation after the loop:", "° (= περίσσεια γωνιών)": "° (= angle excess)",
    "Σύρε για περιστροφή της κάμερας · κύλιση για zoom · γεωδαισιακές Schwarzschild ανά pixel": "Drag to orbit the camera · scroll to zoom · Schwarzschild geodesics per pixel",
    "Μη προσβάσιμη περιοχή του μοντέλου": "Unreachable region of the model",
    "Συνκινούμενες θέσεις · οπτική κλίμακα a^0.32": "Comoving positions · visual scale a^0.32",
    "Πλάσμα · ακτινοβολία": "Plasma · radiation", "Ανασύνδεση · CMB": "Recombination · CMB", "Σκοτεινοί αιώνες": "Dark ages", "Κοσμική αυγή": "Cosmic dawn", "Εποχή γαλαξιών": "Galaxy era", "Μακρινό μέλλον": "Far future",
    "Πρόσημο K": "Sign of K", "Άθροισμα γωνιών": "Angle sum", "Απόκλιση από 180°": "Deviation from 180°",
    "Δίσκος Poincaré: ακριβείς γεωδαισιακές, το σύνορο είναι στο άπειρο.": "Poincaré disk: exact geodesics, the boundary is at infinity.",
    "Γεωδαισιακές: τόξα μεγίστων κύκλων.": "Geodesics: great-circle arcs.", "Ευθείες γεωδαισιακές. Το κοραλί τρίγωνο έχει πλευρά s.": "Straight geodesics. The coral triangle has side s.",
    "Κοραλί: σφαιρική · Γκρι: επίπεδη · Μπλε: υπερβολική": "Coral: spherical · Grey: flat · Blue: hyperbolic",
    "σταθερή": "fixed", "Χαρακτηριστική Euler χ": "Euler characteristic χ", "Προσανατολίσιμη": "Orientable",
    "Σκιά b = 2.6 rₛ": "Shadow b = 2.6 rₛ", "Φωτονιακή σφαίρα": "Photon sphere",
    "Ηλικία (Gyr)": "Age (Gyr)", "Εποχή": "Epoch", "Σχέση με σήμερα": "Relative to today", "× μέγεθος": "× size",
    "Μη προσβάσιμη περιοχή του κλάδου διαστολής από Big Bang (H²≤0).": "Unreachable region of the Big Bang expansion branch (H²≤0).",
    "Αρνητική χωρική καμπυλότητα.": "Negative spatial curvature.", "Θετική χωρική καμπυλότητα.": "Positive spatial curvature.", "Σχεδόν επίπεδη γεωμετρία.": "Nearly flat geometry.",
    "Η απεικόνιση δεν είναι N-body.": "The visualisation is not N-body.",
    "z=10 · πρώτα αστέρια": "z=10 · first stars", "σήμερα (a=1)": "today (a=1)",
    "Μπλε: διαστολή στον προσβάσιμο κλάδο · έως a=10 ή t=100 Gyr": "Blue: expansion on the reachable branch · up to a=10 or t=100 Gyr",
    "Ιστορία της διαστολής": "Expansion history", "Αριθμητικός υπολογισμός a(t). Ο κλάδος σταματά σε μη επιτρεπτή περιοχή.": "Numerical computation of a(t). The branch stops at a forbidden region.",
    "Αντιγράφηκε ✓": "Copied ✓",
    "Το άθροισμα των γωνιών ενός γεωδαισιακού τριγώνου σε σφαίρα είναι…": "The angle sum of a geodesic triangle on a sphere is…",
    "μεγαλύτερο από 180°": "greater than 180°", "ακριβώς 180°": "exactly 180°", "μικρότερο από 180°": "less than 180°",
    "Ποια επιφάνεια ΔΕΝ είναι προσανατολίσιμη;": "Which surface is NOT orientable?", "Τόρος": "Torus", "Σφαίρα": "Sphere",
    "Πού βρίσκεται η φωτονιακή σφαίρα μιας μαύρης τρύπας Schwarzschild;": "Where is the photon sphere of a Schwarzschild black hole?",
    "Η ψευδοσφαίρα έχει σταθερή…": "The pseudosphere has constant…", "θετική καμπυλότητα": "positive curvature", "αρνητική καμπυλότητα": "negative curvature", "μηδενική καμπυλότητα": "zero curvature",
    "Παράλληλη μεταφορά διανύσματος σε κλειστό τρίγωνο στη σφαίρα το στρέφει κατά…": "Parallel transport of a vector around a closed triangle on a sphere rotates it by…",
    "την περίσσεια γωνιών": "the angle excess",
    "Σε ένα σύμπαν με Ω_m+Ω_Λ>1 η χωρική γεωμετρία είναι…": "In a universe with Ω_m+Ω_Λ>1 the spatial geometry is…",
    "σφαιρική": "spherical", "υπερβολική": "hyperbolic", "επίπεδη": "flat",
    "🔥 παίζεις μπάλα!": "🔥 you're on the ball!", "👌 καλό": "👌 good", "↻ ξαναδοκίμασε": "↻ try again", "Σκορ:": "Score:",
    "Από την αρχή": "Restart", "Σωστά ✓": "Correct ✓", "Λάθος — η σωστή είναι η πράσινη.": "Wrong — the right one is highlighted in green.", "Επόμενη →": "Next →", "Αποτέλεσμα": "Result",
  };
  const FR = Object.keys(D).filter((k) => k.length >= 6 || k === "έτη" || /[:·]$/.test(k)).sort((a, b) => b.length - a.length);
  const GR = /[Ͱ-Ͽἀ-῿]/;
  function T(s) {
    if (!GR.test(s)) return s;
    let m = s.match(/^(\s*)([\s\S]*?)(\s*)$/),
      core = m[2];
    if (D[core] !== undefined) return m[1] + D[core] + m[3];
    for (let k of FR) if (core.includes(k)) core = core.split(k).join(D[k]);
    return m[1] + core + m[3];
  }
  function node(n) {
    if (n.nodeType === 3) {
      let t = T(n.nodeValue);
      if (t !== n.nodeValue) n.nodeValue = t;
    } else if (n.nodeType === 1) {
      for (let a of ["title", "aria-label", "content"]) {
        let v = n.getAttribute(a);
        if (v && GR.test(v)) n.setAttribute(a, T(v));
      }
      n.childNodes.forEach(node);
    }
  }
  node(document.head);
  document.title = T(document.title);
  node(document.body);
  new MutationObserver((ms) => {
    for (let m of ms) {
      if (m.type === "characterData") node(m.target);
      else m.addedNodes.forEach(node);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
  const ft = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function (t, ...r) {
    return ft.call(this, T(String(t)), ...r);
  };
})();
