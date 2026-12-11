import type { StageId } from '../../data/types';
import { greece } from './greece';
import { egypt } from './egypt';
import { aztec } from './aztec';
import { norse } from './norse';
import { china } from './china';
import { japan } from './japan';
import { kanagawa } from './kanagawa';
import { saintmichel } from './saintmichel';
import { venice } from './venice';
import { faroe } from './faroe';
import { india } from './india';
import { atlantis } from './atlantis';
import { copenhagen } from './copenhagen';
import { barcelona } from './barcelona';
import { paris } from './paris';
import { vienna } from './vienna';
import { budapest } from './budapest';
import { milan } from './milan';
import { oslo } from './oslo';
import { hamburg } from './hamburg';
import { tromso } from './tromso';
import { capetown } from './capetown';
import { helsingor } from './helsingor';
import { strasbourg } from './strasbourg';
import { training } from './training';
import { paradox } from './paradox';
import { ink } from './ink';
import { rhodes } from './rhodes';
import { ephesus } from './ephesus';
import { olympia } from './olympia';
import { babylon } from './babylon';
import { alexandria } from './alexandria';
import { halicarnassus } from './halicarnassus';
import type { WorldArt } from './types';

const ART: Partial<Record<StageId, WorldArt | undefined>> = {
  greece,
  egypt,
  aztec,
  norse,
  china,
  japan,
  kanagawa,
  saintmichel,
  venice,
  faroe,
  india,
  atlantis,
  copenhagen,
  barcelona,
  paris,
  vienna,
  budapest,
  milan,
  oslo,
  hamburg,
  tromso,
  capetown,
  helsingor,
  strasbourg,
  training,
  paradox,
  ink,
  rhodes,
  ephesus,
  olympia,
  babylon,
  alexandria,
  halicarnassus,
};

/** Art for a world; scenery types without a builder fall back to a plain block. */
export function worldArt(id: StageId): WorldArt {
  return (
    ART[id] ?? {
      scenery: {},
      monument: (g, pal) => {
        g.cyl(0, 0, 0, 0.5, 0.35, 3, pal.ground, 8).cone(0, 3, 0, 0.45, 0.6, pal.accent, 8);
      },
    }
  );
}
