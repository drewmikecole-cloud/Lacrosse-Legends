'use strict';

// Real programs in the 2026 NCAA ranking and seeding snapshots, plus Endicott.
const LOWER_COLLEGE_PROGRAMS={
 d2:[
  {"id":"ADLP","city":"Adelphi","name":"Panthers","color":"#522e22","accent":"#f4ecd7","rating":77,"conference":"Northeast-10 Conference","region":"North","ncaaRank":1,"short":"ADLP"},
  {"id":"SANC","city":"Saint Anselm","name":"Hawks","color":"#254672","accent":"#f4ecd7","rating":76,"conference":"Northeast-10 Conference","region":"North","ncaaRank":2,"short":"SANC"},
  {"id":"MOLY","city":"Molloy","name":"Lions","color":"#762635","accent":"#f4ecd7","rating":75,"conference":"East Coast Conference","region":"North","ncaaRank":3,"short":"MOLY"},
  {"id":"PACE","city":"Pace","name":"Setters","color":"#21468c","accent":"#f4ecd7","rating":74,"conference":"Northeast-10 Conference","region":"North","ncaaRank":4,"short":"PACE"},
  {"id":"SETH","city":"Seton Hill","name":"Griffins","color":"#9b252b","accent":"#f4ecd7","rating":73,"conference":"Pennsylvania State Athletic Conference","region":"North","ncaaRank":5,"short":"SETH"},
  {"id":"ASMP","city":"Assumption","name":"Greyhounds","color":"#244e87","accent":"#f4ecd7","rating":72,"conference":"Northeast-10 Conference","region":"North","ncaaRank":6,"short":"ASMP"},
  {"id":"STMI","city":"Saint Michael’s","name":"Purple Knights","color":"#563575","accent":"#f4ecd7","rating":71,"conference":"Northeast-10 Conference","region":"North","ncaaRank":7,"short":"STMI"},
  {"id":"WILM","city":"Wilmington (DE)","name":"Wildcats","color":"#255c49","accent":"#f4ecd7","rating":70,"conference":"Central Atlantic Collegiate Conference","region":"North","ncaaRank":8,"short":"WILM"},
  {"id":"TAMP","city":"Tampa","name":"Spartans","color":"#a32934","accent":"#f4ecd7","rating":77,"conference":"Sunshine State Conference","region":"South","ncaaRank":1,"short":"TAMP"},
  {"id":"WING","city":"Wingate","name":"Bulldogs","color":"#233d65","accent":"#f4ecd7","rating":76,"conference":"South Atlantic Conference","region":"South","ncaaRank":2,"short":"WING"},
  {"id":"FIT","city":"Florida Tech","name":"Panthers","color":"#7b213b","accent":"#f4ecd7","rating":75,"conference":"Sunshine State Conference","region":"South","ncaaRank":3,"short":"FIT"},
  {"id":"LEWS","city":"Lewis","name":"Flyers","color":"#a9242d","accent":"#f4ecd7","rating":74,"conference":"Great Lakes Valley Conference","region":"South","ncaaRank":4,"short":"LEWS"},
  {"id":"NBRY","city":"Newberry","name":"Wolves","color":"#762239","accent":"#f4ecd7","rating":73,"conference":"South Atlantic Conference","region":"South","ncaaRank":5,"short":"NBRY"},
  {"id":"LR","city":"Lenoir-Rhyne","name":"Bears","color":"#922e32","accent":"#f4ecd7","rating":72,"conference":"South Atlantic Conference","region":"South","ncaaRank":6,"short":"LR"},
  {"id":"ANDR","city":"Anderson (SC)","name":"Trojans","color":"#806432","accent":"#f4ecd7","rating":71,"conference":"South Atlantic Conference","region":"South","ncaaRank":7,"short":"ANDR"},
  {"id":"CUI","city":"Concordia Irvine","name":"Golden Eagles","color":"#255a47","accent":"#f4ecd7","rating":70,"conference":"Pacific West Conference","region":"South","ncaaRank":8,"short":"CUI"},
  {"id":"FLAG","city":"Flagler","name":"Saints","color":"#802d3f","accent":"#f4ecd7","rating":70,"conference":"Peach Belt Conference","region":"South","ncaaRank":9,"short":"FLAG"},
  {"id":"BART","city":"Barton","name":"Bulldogs","color":"#1f497e","accent":"#f4ecd7","rating":70,"conference":"Conference Carolinas","region":"South","ncaaRank":10,"short":"BART"}
 ],
 d3:[
  {"id":"TUFT","city":"Tufts","name":"Jumbos","color":"#406f9a","accent":"#f4ecd7","rating":74,"conference":"New England Small College Athletic Conference","region":"Region I","ncaaRank":1,"short":"TUFT"},
  {"id":"BOWD","city":"Bowdoin","name":"Polar Bears","color":"#343538","accent":"#f4ecd7","rating":73,"conference":"New England Small College Athletic Conference","region":"Region I","ncaaRank":2,"short":"BOWD"},
  {"id":"BABS","city":"Babson","name":"Beavers","color":"#206146","accent":"#f4ecd7","rating":72,"conference":"New England Women's and Men's Athletic Conference","region":"Region I","ncaaRank":3,"short":"BABS"},
  {"id":"WESL","city":"Wesleyan (CT)","name":"Cardinals","color":"#a42a38","accent":"#f4ecd7","rating":71,"conference":"New England Small College Athletic Conference","region":"Region I","ncaaRank":4,"short":"WESL"},
  {"id":"BATE","city":"Bates","name":"Bobcats","color":"#7b263d","accent":"#f4ecd7","rating":70,"conference":"New England Small College Athletic Conference","region":"Region I","ncaaRank":5,"short":"BATE"},
  {"id":"HAML","city":"Hamilton","name":"Continentals","color":"#20527b","accent":"#f4ecd7","rating":69,"conference":"New England Small College Athletic Conference","region":"Region I","ncaaRank":6,"short":"HAML"},
  {"id":"MIDD","city":"Middlebury","name":"Panthers","color":"#214165","accent":"#f4ecd7","rating":68,"conference":"New England Small College Athletic Conference","region":"Region I","ncaaRank":7,"short":"MIDD"},
  {"id":"FISH","city":"St. John Fisher","name":"Cardinals","color":"#9d2535","accent":"#f4ecd7","rating":74,"conference":"Empire 8","region":"Region II","ncaaRank":1,"short":"FISH"},
  {"id":"RIT","city":"RIT","name":"Tigers","color":"#ac451b","accent":"#f4ecd7","rating":73,"conference":"Liberty League","region":"Region II","ncaaRank":2,"short":"RIT"},
  {"id":"STLA","city":"St. Lawrence","name":"Saints","color":"#a02939","accent":"#f4ecd7","rating":72,"conference":"Liberty League","region":"Region II","ncaaRank":3,"short":"STLA"},
  {"id":"ITHA","city":"Ithaca","name":"Bombers","color":"#29477c","accent":"#f4ecd7","rating":71,"conference":"Liberty League","region":"Region II","ncaaRank":4,"short":"ITHA"},
  {"id":"CORT","city":"Cortland","name":"Red Dragons","color":"#9d293a","accent":"#f4ecd7","rating":70,"conference":"State University of New York Athletic Conference","region":"Region II","ncaaRank":5,"short":"CORT"},
  {"id":"SKID","city":"Skidmore","name":"Thoroughbreds","color":"#366344","accent":"#f4ecd7","rating":69,"conference":"Liberty League","region":"Region II","ncaaRank":6,"short":"SKID"},
  {"id":"RPIT","city":"Rensselaer","name":"Engineers","color":"#982b35","accent":"#f4ecd7","rating":68,"conference":"Liberty League","region":"Region II","ncaaRank":7,"short":"RPIT"},
  {"id":"CNU","city":"Christopher Newport","name":"Captains","color":"#1c548a","accent":"#f4ecd7","rating":74,"conference":"Coast-To-Coast Athletic Conference","region":"Region III","ncaaRank":1,"short":"CNU"},
  {"id":"SAL","city":"Salisbury","name":"Sea Gulls","color":"#783136","accent":"#f4ecd7","rating":73,"conference":"Coast-To-Coast Athletic Conference","region":"Region III","ncaaRank":2,"short":"SAL"},
  {"id":"YCP","city":"York (PA)","name":"Spartans","color":"#2d5c48","accent":"#f4ecd7","rating":72,"conference":"Middle Atlantic Conference Commonwealth","region":"Region III","ncaaRank":3,"short":"YCP"},
  {"id":"GETT","city":"Gettysburg","name":"Bullets","color":"#b34b27","accent":"#f4ecd7","rating":71,"conference":"Centennial Conference","region":"Region III","ncaaRank":4,"short":"GETT"},
  {"id":"STEV","city":"Stevens","name":"Ducks","color":"#9b2434","accent":"#f4ecd7","rating":70,"conference":"Middle Atlantic Conference Freedom","region":"Region III","ncaaRank":5,"short":"STEV"},
  {"id":"DICK","city":"Dickinson","name":"Red Devils","color":"#9e2639","accent":"#f4ecd7","rating":69,"conference":"Centennial Conference","region":"Region III","ncaaRank":6,"short":"DICK"},
  {"id":"WASH","city":"Washington College","name":"Shoremen","color":"#6e2635","accent":"#f4ecd7","rating":68,"conference":"Centennial Conference","region":"Region III","ncaaRank":7,"short":"WASH"},
  {"id":"LYNC","city":"Lynchburg","name":"Hornets","color":"#9c2839","accent":"#f4ecd7","rating":74,"conference":"Old Dominion Athletic Conference","region":"Region IV","ncaaRank":1,"short":"LYNC"},
  {"id":"WLU","city":"Washington & Lee","name":"Generals","color":"#234a85","accent":"#f4ecd7","rating":73,"conference":"Old Dominion Athletic Conference","region":"Region IV","ncaaRank":2,"short":"WLU"},
  {"id":"ROAN","city":"Roanoke","name":"Maroons","color":"#74283a","accent":"#f4ecd7","rating":72,"conference":"Old Dominion Athletic Conference","region":"Region IV","ncaaRank":3,"short":"ROAN"},
  {"id":"RMC","city":"Randolph-Macon","name":"Yellow Jackets","color":"#677035","accent":"#f4ecd7","rating":71,"conference":"Old Dominion Athletic Conference","region":"Region IV","ncaaRank":4,"short":"RMC"},
  {"id":"PFEI","city":"Pfeiffer","name":"Falcons","color":"#806332","accent":"#f4ecd7","rating":70,"conference":"USA South Athletic Conference","region":"Region IV","ncaaRank":5,"short":"PFEI"},
  {"id":"CENT","city":"Centre","name":"Colonels","color":"#69592f","accent":"#f4ecd7","rating":69,"conference":"Southern Athletic Association","region":"Region IV","ncaaRank":6,"short":"CENT"},
  {"id":"GROV","city":"Grove City","name":"Wolverines","color":"#9b2d40","accent":"#f4ecd7","rating":68,"conference":"Presidents' Athletic Conference","region":"Region IV","ncaaRank":7,"short":"GROV"},
  {"id":"HOPE","city":"Hope","name":"Flying Dutchmen","color":"#a14a29","accent":"#f4ecd7","rating":74,"conference":"Michigan Intercollegiate Athletic Association","region":"Region V","ncaaRank":1,"short":"HOPE"},
  {"id":"ELMH","city":"Elmhurst","name":"Bluejays","color":"#214e82","accent":"#f4ecd7","rating":73,"conference":"College Conference of Illinois & Wisconsin","region":"Region V","ncaaRank":2,"short":"ELMH"},
  {"id":"COCO","city":"Colorado College","name":"Tigers","color":"#806431","accent":"#f4ecd7","rating":72,"conference":"Southern Collegiate Athletic Conference","region":"Region V","ncaaRank":3,"short":"COCO"},
  {"id":"CUW","city":"Concordia Wisconsin","name":"Falcons","color":"#245281","accent":"#f4ecd7","rating":71,"conference":"Northern Athletics Collegiate Conference","region":"Region V","ncaaRank":4,"short":"CUW"},
  {"id":"CALV","city":"Calvin","name":"Knights","color":"#772b3d","accent":"#f4ecd7","rating":70,"conference":"Michigan Intercollegiate Athletic Association","region":"Region V","ncaaRank":5,"short":"CALV"},
  {"id":"OWU","city":"Ohio Wesleyan","name":"Battling Bishops","color":"#9b283e","accent":"#f4ecd7","rating":69,"conference":"North Coast Athletic Conference","region":"Region V","ncaaRank":6,"short":"OWU"},
  {"id":"AURO","city":"Aurora","name":"Spartans","color":"#285488","accent":"#f4ecd7","rating":68,"conference":"Northern Athletics Collegiate Conference","region":"Region V","ncaaRank":7,"short":"AURO"},
  {"id":"ENDI","city":"Endicott","name":"Gulls","color":"#275b53","accent":"#f4ecd7","rating":70,"conference":"Conference of New England","region":"Region I","ncaaRank":null,"short":"ENDI"}
 ]
};

// Additional programs give the new national fields meaningful qualification cutoffs.
LOWER_COLLEGE_PROGRAMS.d2.push(
 {"id":"BENT","city":"Bentley","name":"Falcons","color":"#18365b","conference":"Northeast-10 Conference","region":"North","rating":70,"accent":"#f4ecd7","short":"BENT","calendarProgram":true},
 {"id":"MRCY","city":"Mercy","name":"Mavericks","color":"#2a6098","conference":"East Coast Conference","region":"North","rating":71,"accent":"#f4ecd7","short":"MRCY","calendarProgram":true},
 {"id":"FROST","city":"Frostburg State","name":"Bobcats","color":"#9f2339","conference":"East Coast Conference","region":"North","rating":72,"accent":"#f4ecd7","short":"FROST","calendarProgram":true},
 {"id":"MRYV","city":"Maryville (MO)","name":"Saints","color":"#b12736","conference":"Great Lakes Valley Conference","region":"South","rating":73,"accent":"#f4ecd7","short":"MRYV","calendarProgram":true},
 {"id":"UIND","city":"Indianapolis","name":"Greyhounds","color":"#832438","conference":"Great Lakes Valley Conference","region":"South","rating":70,"accent":"#f4ecd7","short":"UIND","calendarProgram":true},
 {"id":"ROLL","city":"Rollins","name":"Tars","color":"#2c5498","conference":"Sunshine State Conference","region":"South","rating":71,"accent":"#f4ecd7","short":"ROLL","calendarProgram":true},
 {"id":"BELA","city":"Belmont Abbey","name":"Crusaders","color":"#a32d3f","conference":"Conference Carolinas","region":"South","rating":72,"accent":"#f4ecd7","short":"BELA","calendarProgram":true},
 {"id":"CMES","city":"Colorado Mesa","name":"Mavericks","color":"#723236","conference":"Rocky Mountain Athletic Conference","region":"South","rating":73,"accent":"#f4ecd7","short":"CMES","calendarProgram":true}
);

LOWER_COLLEGE_PROGRAMS.d3.push(
 {"id":"AMH","city":"Amherst","name":"Mammoths","color":"#4d316d","conference":"New England Small College Athletic Conference","region":"Region I","rating":70,"accent":"#f4ecd7","short":"AMH","calendarProgram":true},
 {"id":"WILL","city":"Williams","name":"Ephs","color":"#4b306b","conference":"New England Small College Athletic Conference","region":"Region I","rating":71,"accent":"#f4ecd7","short":"WILL","calendarProgram":true},
 {"id":"MULE","city":"Muhlenberg","name":"Mules","color":"#a12d47","conference":"Centennial Conference","region":"Region III","rating":72,"accent":"#f4ecd7","short":"MULE","calendarProgram":true},
 {"id":"WNE","city":"Western New England","name":"Golden Bears","color":"#244670","conference":"Conference of New England","region":"Region I","rating":73,"accent":"#f4ecd7","short":"WNE","calendarProgram":true},
 {"id":"DENI","city":"Denison","name":"Big Red","color":"#a12d47","conference":"North Coast Athletic Conference","region":"Region V","rating":70,"accent":"#f4ecd7","short":"DENI","calendarProgram":true},
 {"id":"KENY","city":"Kenyon","name":"Owls","color":"#4d316d","conference":"North Coast Athletic Conference","region":"Region V","rating":71,"accent":"#f4ecd7","short":"KENY","calendarProgram":true},
 {"id":"RPIK","city":"Rhodes","name":"Lynx","color":"#a12d47","conference":"Southern Athletic Association","region":"Region IV","rating":72,"accent":"#f4ecd7","short":"RPIK","calendarProgram":true},
 {"id":"SEWA","city":"Sewanee","name":"Tigers","color":"#4d316d","conference":"Southern Athletic Association","region":"Region IV","rating":73,"accent":"#f4ecd7","short":"SEWA","calendarProgram":true},
 {"id":"SWAR","city":"Swarthmore","name":"Garnet","color":"#83293c","conference":"Centennial Conference","region":"Region III","rating":70,"accent":"#f4ecd7","short":"SWAR","calendarProgram":true},
 {"id":"UNIO","city":"Union (NY)","name":"Garnet Chargers","color":"#842940","conference":"Liberty League","region":"Region II","rating":71,"accent":"#f4ecd7","short":"UNIO","calendarProgram":true}
);
