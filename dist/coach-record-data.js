'use strict';

// Selected verified head-coaching records through 2025. PLL rows use outdoor regular-season games.
// NCAA rows use the published four-year-college career records for coaches listed in that division.
const HISTORICAL_COACH_RECORDS={
 pro:[
  ['Jim Stagnitta','MD',38,25],['Chris Bates','UT',37,26],['Tim Soudan','DEN',25,28],
  ['Nat St. Laurent','CA',25,28],['Andy Towers','CAR',22,31],['Andy Copelan','PHI',19,14],
  ['Brian Holman','BOS',18,12],['Mike Pressler','NY',16,14],['Ben Rubeor','NY',13,10],
  ['Bill Tierney','PHI',6,14],['John Paul','NY',5,5],['Anthony Kelly','CA',5,5],
  ['Roy Colsey','CAR',5,5],['Sean Quirk','BOS',4,15],['Dom Starsia','DEN',2,8]
 ],
 d1:[
  ['John Danowski','DUKE',484,225],['Bill Tierney','UDEN',439,152],['Mike Pressler','BRY',382,205],
  ['Dom Starsia','UVA',375,149],['Kevin Corrigan','ND',370,180],['David Urick','GTWN',352,132],
  ['Bob Shillinglaw','DEL',334,320],['Jack Emmer','ARMY',326,184],['Dick Garber','UMASS',300,141,3],
  ['Glenn Thiel','PSU',299,216],['Roy Simmons Jr.','SYR',287,96],['John Desko','SYR',265,92],
  ['Joe Breschi','UNC',261,153],['Greg Cannella','UMASS',256,181],['Jeff Tambroni','PSU',239,127],
  ['Scott Marr','ALB',225,168],['John Tillman','UMD',215,75],['Lars Tiffany','UVA',211,113],
  ['Andy Shay','YALE',193,113],['Joe Alberici','ARMY',192,119],['Charley Toomey','LOY',187,112],
  ['Seth Tierney','HOF',146,124],['Matt Madalon','PRIN',75,41]
 ],
 d2:[
  ['Keith Bugbee','Springfield',432,237],['J.B. Clarke','Tampa',394,99],['Dan Sheehan','Le Moyne',378,73],
  ['Rory Whipple','Tampa',359,212],['Chris Ryan','Mercyhurst',273,93],['Carl Runk','Towson',262,161],
  ['Howdy Myers','Hofstra',261,159,4],['Tim Boyle','Wingate',252,108],['Jim Murphy','Bentley',244,198],
  ['Gordon Purdie','Adelphi',224,62],['Tom Mariano','Pace',211,221],['Brian Novotny','Seton Hill',204,89],
  ['Brad Jorgensen','Saint Leo',203,173],['Michael Morgan','Merrimack',189,73],['Jack Kaley','New York Tech',185,33]
 ],
 d3:[
  ['Jim Berkman','Salisbury',661,70],['Hank Janczyk','Gettysburg',477,150],['Keith Bugbee','Springfield',432,237],
  ['Bill Pilat','Roanoke',413,187],['Steve Beville','Cortland',403,176],['J.B. Clarke','Greensboro',394,99],
  ['Steve Koudelka','Lynchburg',366,158],['Jeff Long','Ithaca',361,182],['Rory Whipple','Clarkson',359,212],
  ['Gene Peluso','Stevens',345,151],['John Raba','Wesleyan',333,143],['Steve Colfer','Cabrini',329,86],
  ['Mike Caravana','Denison',320,98],['Jake Coon','RIT',291,31],['Gene McCabe','Washington & Lee',291,127]
 ]
};
const HISTORICAL_COACH_SOURCES={
 pro:[
  ['PLL archives','https://www.statscrew.com/lacrosse/standings/l-PLL'],
  ['2025 standings','https://www.insidelacrosse.com/article/pll-power-rankings-podcast-week-11-playoff-vibes-and-a-redwoods-deep-dive/070fd579-ec33-443b-8f40-22690fd40a5a'],
  ['2020 group play','https://en.wikipedia.org/wiki/2020_Premier_Lacrosse_League_season#Standings']
 ],
 d1:[['NCAA record book','https://s3.amazonaws.com/fs.ncaa.org/Docs/stats/m_lacrosse_RB/Coaches.pdf#page=4']],
 d2:[['NCAA record book','https://s3.amazonaws.com/fs.ncaa.org/Docs/stats/m_lacrosse_RB/Coaches.pdf#page=6']],
 d3:[['NCAA record book','https://s3.amazonaws.com/fs.ncaa.org/Docs/stats/m_lacrosse_RB/Coaches.pdf#page=8']]
};
