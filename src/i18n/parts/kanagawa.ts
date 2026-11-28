/** Strings owned by the 'kanagawa' work package. Deep-merged into `en` by src/i18n/en.ts. */
export const kanagawaStrings = {
  world: {
    kanagawa: {
      name: 'Kanagawa', title: 'The Great Wave',
      blurb: 'A living woodblock print. Boardwalks cross the piers and sandbars to the last rock.',
      event: {
        name: 'The Wave', warn: 'The sea is rising.', hit: 'The Wave breaks over the low piers.',
        note: 'After waves 3, 6 and 9 the great wave floods the low ground: enemies there are washed back 2 tiles and towers there stop for 3 s.',
      },
      her: 'A lighthouse-shrine on the last rock',
    },
  },
  boss: {
    inkOctopus: {
      name: 'The Ink Octopus', epithet: 'Signs everything in triplicate.',
      counter: 'Its ink halves the range of towers within 2.5 tiles for 4 s. Spread the defence along the boardwalk so one cloud never blinds it all.',
    },
    umibozu: {
      name: 'Umibōzu, the Shaven Sea', epithet: 'The sea, standing up.',
      counter: 'He cannot be pushed back or swept away. Below 40% health The Wave breaks every 10 s, so keep the late defence off the low ground. Storm hurts him most.',
    },
  },
  enemy: {
    kanagawa: { runner: 'Kappa Scamp', soldier: 'Brine Shade', shieldbearer: 'Heike Crab', flyer: 'Storm Petrel', brute: 'Ushi-oni' },
  },
  ability: { inkCloud: 'Ink Cloud', capsize: 'Capsize', greatWave: 'The Wave' },
  egg: {
    kanagawa: { paw: 'The beckoning claw of foam', boot: 'The fisherman and his catch', seal: "The printer's seal" },
  },
} as const;
