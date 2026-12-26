/* =====================================================================
   TURNING POINT — site content
   Edited with admin/index.html — or by hand: it is plain JavaScript.
   Box types: text, image, carousel, video, embed, project, event, credits, links
   (see README.md). Paths are relative to index.html.
   ===================================================================== */

window.SITE = {
  "title": "Turning Point",
  "meta": "",
  "preface": {
    "lead": "Turning Point  by  Anant National University",
    "paragraphs": [
      "The act of becoming is constant negotiation, comprising many choices and decisions. Who takes the decision, and for what? \n\nEvery work begins with a set of intentions, yet true transformation happens in the friction of making—when thought is compelled to take physical form. Here, design ideas, peoples’ skills, and physical material converge, testing and blurring  distinct boundaries.\n\nTurning Point is that point where the process of conceiving  and making dissolves into being."
    ],
    "button": "Enter"
  },
  "intro": [
    "<span class='sc'>Turning Point</span> is an installation project by Anant National University, created for the India Art Biennale 2026.",
    "At its core is a physical structure made of four spiraling steel columns that are held together in dynamic balance. Each 6 meter tall column rotates gradually from the base and is imbricated with patterns of emergent life-processes.",
    "The work invites you to examine the site through these perforations, pondering our relationships with the self, the other and the cosmos at large.",
    "You can <a data-go='explore'>explore</a> interactive interpretations of the site and its themes, read more about the <a data-go='structure'>structure</a> and its construction, see upcoming <a data-go='events'>events</a>, or find out about the <a data-go='credits'>team</a> that built the project."
  ],
  "socials": [
    {
      "label": "Instagram",
      "url": "https://www.instagram.com/anant_national_university/"
    }
  ],
  "signupUrl": "https://script.google.com/macros/s/AKfycbzqgU1U9W0ylQUTllF8WZ5mwE4CyuvI55rs8ZarHnU-1hZhILhSs_yCKIqe1-c4q5iBTA/exec",
  "sections": [
    {
      "id": "explore",
      "label": "Explore",
      "heading": "INTERACTIVE INTERPRETATIONS",
      "lede": "A series of interactive explorations of the site and its themes. Each opens on its own page.",
      "items": [
        {
          "type": "project",
          "index": "01",
          "title": "Perforation",
          "text": "Touch the surface to seed growth. The steel is cut wherever the pattern takes hold — a small field in which to watch the life-processes on the columns emerge.",
          "href": "explorations/perforation/index.html",
          "thumb": "assets/img/explore/perforation.jpg"
        },
        {
          "type": "project",
          "index": "02",
          "title": "Emergence",
          "text": "This sketch examines the idea of emergence through simple acts of rupture where a structure starts from a nucleus and disperses into unforeseen trajectories.",
          "href": "explorations/emergence/index.html",
          "thumb": "assets/img/explore/emergence.jpg",
          "status": "In progress"
        },
        {
          "type": "project",
          "index": "03",
          "title": "Metamorphosis",
          "text": "Scroll to turn the column like a screw. After two turns it locks, and the pattern grows off its arms until it fills the screen — then the view pulls back to find the same pattern on a coral, a fish, a termite mound, and returns to the column.",
          "href": "explorations/metamorphosis/index.html",
          "thumb": "assets/img/explore/metamorphosis.jpg",
          "status": "Prototype"
        },
        {
          "type": "project",
          "index": "04",
          "title": "Confluence",
          "text": "This piece examines the surface of our structure. By peeling away the pattern from the steel, it turns the shell of the monument into a porous and negotiated space.",
          "href": "explorations/confluence/index.html",
          "thumb": "assets/img/explore/confluence.jpg",
          "status": "In progress"
        },
        {
          "type": "project",
          "index": "05",
          "title": "Flux",
          "text": "Placeholder — a short description of Flux: its question, and what the visitor does.",
          "href": "explorations/flux/index.html",
          "thumb": "assets/img/explore/flux.jpg",
          "status": "In progress"
        }
      ],
      "layout": "horizontal"
    },
    {
      "id": "structure",
      "label": "Structure",
      "heading": "STRUCTURE & PROCESS",
      "lede": "How the structure was designed, created and assembled.",
      "items": [
        {
          "type": "carousel",
          "span": 4,
          "ratio": "1800/1024",
          "slides": [
            {
              "src": "assets/img/process/render-01-wide.jpg",
              "alt": "Visualisation of the four spiralling cor-ten columns on site",
              "caption": "Visualisation of the structure."
            },
            {
              "src": "assets/uploads/fab-building1-2.jpg",
              "alt": "The four spiralling cor-ten columns in the workshop",
              "caption": "Fabrication of the structure."
            }
          ],
          "key": "khzarhv"
        },
        {
          "type": "text",
          "span": 1,
          "title": "Assembly",
          "body": "<p>On site, the base frames and steel posts went in first. The folded boxes were then lifted into place by crane, layer by layer, each turned slightly from the one below, and fixed from the scaffold, by day and through the night.</p>",
          "key": "ka7rjxp"
        },
        {
          "type": "video",
          "span": 3,
          "ratio": "1280/720",
          "src": "assets/video/assembly-night.mp4",
          "poster": "assets/video/assembly-night-poster.jpg",
          "caption": "Lowering a box into place at night.",
          "autoplay": true,
          "key": "k4d6o2t"
        },
        {
          "type": "image",
          "span": 2,
          "ratio": "1800/1012",
          "src": "assets/img/assembly/assembly-03-night-stacking.jpg",
          "alt": "Workers stacking the first perforated layers at night, beside a scaffold tower",
          "caption": "Stacking the first layers.",
          "key": "kqs0q64"
        },
        {
          "type": "image",
          "span": 1,
          "ratio": "1200/1600",
          "src": "assets/img/assembly/assembly-01-posts.jpg",
          "alt": "Steel posts standing on the base frame, with a crane and workers",
          "caption": "The base frame and steel posts.",
          "key": "kza5vzb"
        },
        {
          "type": "image",
          "span": 1,
          "ratio": "900/1600",
          "src": "assets/img/assembly/assembly-02-night-scaffold.jpg",
          "alt": "Workers on a scaffold tower placing layers at night",
          "caption": "Working through the night.",
          "key": "kyxyxx8"
        },
        {
          "type": "image",
          "span": 1,
          "ratio": "1200/1600",
          "src": "assets/img/assembly/assembly-04-crane-lift.jpg",
          "alt": "A crane lifting a perforated box towards a worker on a ladder",
          "caption": "A layer on its way up.",
          "key": "k7e94ie"
        },
        {
          "type": "image",
          "span": 1,
          "ratio": "1200/1600",
          "src": "assets/img/assembly/assembly-05-setting-a-layer.jpg",
          "alt": "A worker setting a layer on the stepped column as a crane lowers another",
          "caption": "Setting a layer.",
          "key": "k000ye9"
        },
        {
          "type": "image",
          "span": 2,
          "ratio": "1800/1350",
          "src": "assets/img/assembly/assembly-06-columns-rising.jpg",
          "alt": "Workers on the stepped edge of a rising column, beside a scaffold",
          "caption": "The columns rising.",
          "key": "kgf2rhd"
        },
        {
          "type": "video",
          "span": 1,
          "ratio": "720/1280",
          "src": "assets/video/assembly-day.mp4",
          "poster": "assets/video/assembly-day-poster.jpg",
          "caption": "A layer lowered onto the column.",
          "autoplay": true,
          "key": "k8wv29u"
        },
        {
          "type": "image",
          "span": 1,
          "ratio": "1200/1600",
          "src": "assets/img/assembly/assembly-07-nearly-complete.jpg",
          "alt": "The columns lit at night, nearly complete, with a scaffold beside them",
          "caption": "Nearly complete, at night.",
          "key": "kxzigsi"
        },
        {
          "type": "text",
          "span": 1,
          "title": "Four columns in dynamic balance",
          "body": "<p>Each column is a stack of folded Cor-ten steel boxes, every layer rotated slightly from the one below so that the column turns as it rises. W</p><p>Turning point - title comes from Fritjof Capra’s 1982 book by the same name, and the installation tries to hold together the idea that life pulsates in every single thing all the time, it is for us to explore and learn its many phenomena and celebrate its complexity. The work is not a meant to be a finite resolution of such explorations but a site that opens them up to study and reflection.\n</p>",
          "key": "kpi76jz"
        },
        {
          "type": "carousel",
          "span": 3,
          "ratio": "1800/1273",
          "slides": [
            {
              "src": "assets/img/process/render-05.jpg",
              "alt": "Visualisation of the columns with a human figure for scale",
              "caption": "Visualisation with a figure for scale."
            },
            {
              "src": "assets/img/process/render-03.jpg",
              "alt": "Visualisation looking up between the perforated columns",
              "caption": "Between the columns, looking up."
            },
            {
              "src": "assets/img/process/render-04.jpg",
              "alt": "Visualisation of the columns from another side",
              "caption": "Visualisation, second view."
            }
          ],
          "key": "ku4vko6"
        },
        {
          "type": "text",
          "span": 2,
          "title": "Pattern",
          "body": "<p>The perforations are generated by a reaction–diffusion process: two simulated chemicals feeding and inhibiting one another until stripes, labyrinths and spots emerge. Living systems thrive on such Dynamic equilibrium - on carefully negotiated Homeostasis. In a world increasingly dominated by algorithmic and probabilistic logic, the installation ponders on the creation process itself, and holds dialogue as a means to strengthen thought and deepen our understanding of such relationships. \n</p>",
          "key": "k4qmry4"
        },
        {
          "type": "image",
          "span": 3,
          "ratio": "1800/1531",
          "src": "assets/img/process/pattern-study.jpg",
          "alt": "Screenshot of the pattern generator showing the full-height pattern and a density curve",
          "caption": "Pattern study — the full-height pattern and its density profile.",
          "key": "k619fbz"
        },
        {
          "type": "video",
          "span": 1,
          "ratio": "960/920",
          "src": "assets/video/growth.mp4",
          "poster": "assets/video/growth-poster.jpg",
          "caption": "Growth of the pattern (reaction–diffusion simulation).",
          "key": "koi3v2i"
        },
        {
          "type": "text",
          "span": 1,
          "title": "Fabrication",
          "body": "<p>How the layers were made.</p>",
          "key": "ks4exhw"
        },
        {
          "type": "carousel",
          "span": 3,
          "ratio": "1800/1273",
          "slides": [
            {
              "src": "assets/img/process/fab-workshop-01.jpg",
              "alt": "Perforated steel layers stacked in a workshop",
              "caption": "Layers in the workshop."
            },
            {
              "src": "assets/img/process/fab-welding.jpg",
              "alt": "A welder working on a perforated steel box",
              "caption": "Welding a folded layer."
            },
            {
              "src": "assets/img/process/fab-stack.jpg",
              "alt": "Stacked perforated steel boxes",
              "caption": "Finished layers, stacked."
            },
            {
              "src": "assets/img/process/fab-plate-detail.jpg",
              "alt": "Close-up of a laser-cut perforated plate",
              "caption": "A cut plate, before weathering settles."
            },
            {
              "src": "assets/img/process/fab-box-interior.jpg",
              "alt": "Interior of a perforated steel box",
              "caption": "Inside a layer: the patterned faces from within."
            },
            {
              "src": "assets/img/process/fab-layers.jpg",
              "alt": "Close-up of several stacked perforated layers",
              "caption": "Patterns across successive layers."
            },
            {
              "src": "assets/img/process/fab-corner.jpg",
              "alt": "Corner of stacked perforated steel boxes",
              "caption": "A corner of the stack."
            }
          ],
          "key": "kbjhoan"
        },
        {
          "type": "text",
          "span": 2,
          "title": "",
          "body": "<p>The four columns of the work are perforated with a pattern of Jaalis. Here the geometric repetition of the traditional Jaali is reinvented, by cross-pollinating artificial neural networks and biological neural networks. The attempt is to widen the ambit of design focus from anthropocentrism to life itself. In doing so, the work responds to the landscape that surrounds the installation as well as the monument where it is situated. As you enter the partial enclosure of the pillars you can see this incomplete negotiation between the site and the work making emergence and dialogue its fundamental pivot. \n</p>",
          "key": "kncgvxe"
        },
        {
          "type": "carousel",
          "span": 3,
          "ratio": "1800/1150",
          "slides": [
            {
              "src": "assets/uploads/fab-workshop-02.jpg",
              "alt": "Assembly",
              "caption": "Layers laid out in the fabrication hall."
            },
            {
              "src": "assets/uploads/fab-building2a.jpg",
              "alt": "Assembly",
              "caption": "Layers laid out in the fabrication hall."
            }
          ],
          "key": "kiakk43"
        },
        {
          "type": "carousel",
          "span": 3,
          "ratio": "1800/1150",
          "slides": [
            {
              "src": "assets/uploads/shiip3b.jpg",
              "alt": "Boxes on the Truck",
              "caption": "The boxes being shipped"
            },
            {
              "src": "assets/uploads/shiip3a.jpg",
              "alt": "Boxes being packed",
              "caption": "The boxes being packed"
            }
          ],
          "key": "k68glyq"
        }
      ]
    },
    {
      "id": "events",
      "label": "Events",
      "heading": "UPCOMING EVENTS",
      "lede": "Walk-throughs, Performances and Readings at the installation during the Biennale.",
      "items": [
        {
          "type": "event",
          "span": 4,
          "date": "2027-01-16",
          "time": "17:30",
          "timeLabel": "5.30 pm onwards",
          "title": "Dynamic Equilibrium",
          "medium": "Performance",
          "duration": "35 to 45 mins",
          "place": "Purana Qila (Turning Point, near Humayun Darwaza)",
          "text": "Dynamic Equilibrium is a collaborative performance that inquires into the nature of dynamic equilibrium and how it percolates in various facets of everyday life. Balance is dynamic and artists through multiple lenses look at the nature of their relationships with self, other and cosmos. Artists in the performance take the opportunity to share and inquire collectively. Artists use spoken word, movement and text as language of performance.",
          "artists": [
            {
              "name": "Tamar Raban",
              "bio": "Tamar Raban works in the fields of visual art, theatre, performance art, video and film art. Her works have been presented in Israel and internationally at festivals, theatres, galleries, museums, Shelter 209, and Performance Art Platform. Since 2015 she has been also creating works in collaboration with Ernesto Levy.\n\nSelected venues and festivals (partial list): Acre Festival, Israel Festival, Art Focus, Vienna Festival, Zurich Festival, Kampnagel (Hamburg), FFT Theatre (Düsseldorf), Tbilisi Festival, Prague Castle, Venice Biennale (within the Artists’ Museum framework), Thessaloniki Biennale.\n\nMuseums (partial list): Haifa Museum of Art; Israel Museum, Jerusalem; Herzliya Museum of Contemporary Art; Yanco Dada Museum, Ein Hod; Ramat Gan Museum of Israeli Art; Mishkan Museum of Art, Ein Harod; Museum of Contemporary Art, Uppsala; Chopo Museum, Mexico City; Changjiang Contemporary Museum, Chongqing; JinYue Museum, Chengdu."
            },
            {
              "name": "Vijay Sekhon",
              "bio": "Vijay Sekhon (PhD) is Associate Professor at Anant National University, where he leads the Interaction Design department. He is an artist working in the field of visual art, performance art, video and film. He has performed and exhibited internationally including Israel, Switzerland, South Korea, Malaysia and USA. His work can be found in several private collections as well as Black Kit Performance art archive (Cologne).\n\nSekhon’s work explores everyday life delving into inquiries of relationship between self, other and cosmos at large. Vijay holds MFA in Painting from M.S. University, MPS from ITP, Tisch School of the Arts, New York University and PhD in Dynamic Equilibrium, an interdisciplinary study of Yoga and Art from Lakulish Yoga University."
            },
            {
              "name": "Srikanta Paul",
              "bio": "Srikanta Paul is a visual and multidisciplinary artist, printmaker and art educator based in Ahmedabad. He holds a Master of Fine Arts in Graphics Printmaking from Maharaja Sayajirao University, Baroda, and a Bachelor of Visual Arts in Painting from Rabindra Bharati University. He is currently an Associate Professor at Anant National University, Ahmedabad, and has previously taught at Rabindra Bharati University and the Institute of Fine Arts, Modinagar.\n\nA recipient of the National Scholarship from the Government of India (2001–2003) and the Rajya Charukala Parshad Award (2015), Srikanta Paul has participated in numerous international exhibitions and biennales, including the currently ongoing Bengal Biennale (2026), 19th Asian Art Biennale Bangladesh, exhibitions in the Netherlands, Norway, Turkey, New York, New Zealand, Egypt, and Finland.\n\nHis practice combines contemporary printmaking with community engagement, leading art projects focused on autism awareness, mental health, and cultural heritage. He has exhibited widely across India and abroad and remains an active member of the Society of Contemporary Artists, Kolkata."
            },
            {
              "name": "Piyush Thakkar",
              "bio": "Piyush Thakkar is a Gujarati poet, visual artist, art writer, and art educator. He holds a Master of Arts (Fine) in Painting from the Faculty of Fine Arts, The Maharaja Sayajirao University of Baroda, Vadodara, and is pursuing his PhD at MGM University, Chhatrapati Sambhajinagar. He is currently an Assistant Professor in the Department of Visual Arts at Anant National University, Ahmedabad. Previously, he taught at the Faculty of Fine Arts, The Maharaja Sayajirao University of Baroda.\n\nHis artistic and research interests include drawing, contemporary art, and early twentieth-century art practices in Gujarat. He has exhibited his artworks in solo and group exhibitions across India and published essays on contemporary art in Gujarati, Hindi, and English.\n\nHis poems have been translated into several languages. His poetry collections include <em>Lakhun Chhun…</em> (2015) and <em>Dhimu Tabakto Bhukharo Kolso</em> (2025). He also translated eminent Hindi poet Arun Kamal’s <em>Naye Ilaka-mein</em> into Gujarati as <em>Nava Ilaka-maan</em> (2024)."
            }
          ],
          "artistsNote": "with students of Anant National University",
          "signup": true,
          "link": "",
          "linkLabel": ""
        }
      ]
    },
    {
      "id": "credits",
      "label": "Credits",
      "heading": "The Team",
      "lede": "Turning Point was conceived, designed and built at Anant University.",
      "items": [
        {
          "type": "credits",
          "span": 3,
          "groups": [
            {
              "role": "Concept & design",
              "names": [
                "Vijay Sekhon",
                "Aditi Vashisht",
                "Dhruv Jani"
              ]
            },
            {
              "role": "Project Management",
              "names": [
                "Sangramsingh Parmar",
                "Pallavi Jain",
                "Lalit Kumar"
              ]
            },
            {
              "role": "Fabrication & Engineering",
              "names": [
                "Craft Cult Designs"
              ]
            },
            {
              "role": "Student team & Website",
              "names": [
                "Labhansh Banger",
                "Chinmaye Raju",
                "Sairam KR",
                "Sadhika Saji"
              ]
            },
            {
              "role": "Additional Credits",
              "names": [
                "Sharmila Sagra",
                "Irena Romendik",
                "Shrikant Paul",
                "Piyush Thakkar"
              ]
            },
            {
              "role": "Events Team",
              "names": [
                "Vidhu Bansal",
                "Sharmila Sagara",
                "Amruta Namjoshi"
              ]
            },
            {
              "role": "Marketing & Communication",
              "names": [
                "Apoorva Bagchi",
                "Burzeen Bhatina",
                "Juhi Hajela"
              ]
            }
          ]
        },
        {
          "type": "links",
          "span": 2,
          "title": "",
          "links": [
            {
              "label": "Instagram",
              "url": "https://www.instagram.com/anant_national_university/"
            },
            {
              "label": "Anant University",
              "url": "https://www.anu.edu.in/"
            },
            {
              "label": "India Art Biennale",
              "url": "https://indiabiennale.culture.gov.in/"
            }
          ]
        },
        {
          "type": "logos",
          "span": 2,
          "title": "",
          "logos": [
            {
              "src": "assets/img/anu-logo.png",
              "alt": "Anant National University",
              "url": "https://www.anu.edu.in/"
            },
            {
              "src": "assets/img/india-biennale-logo.webp",
              "alt": "The India Biennale '26 — Art, Architecture, Design. Government of India, Ministry of Culture",
              "url": "https://indiabiennale.culture.gov.in/"
            }
          ]
        }
      ],
      "layout": "horizontal"
    }
  ],
  "texts": [
    {
      "id": "ezjiz",
      "page": "home",
      "label": "Text",
      "text": "December 4, 2026, to March 21, 2027."
    }
  ]
};
