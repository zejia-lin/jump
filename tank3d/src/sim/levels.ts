import type { LevelDefinition3D } from "./types.ts";

export const LEVELS_3D: readonly LevelDefinition3D[] = [
  {
    "id": "stage-00",
    "name": "00 装备靶场",
    "subtitle": "全武器 / 全装备 / 全 17 种经典道具 3D 靶场",
    "chapter": 0,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................................................",
      "................................................................",
      "...BBBBBBIIIBBBBBBBIII.....................FFFFFFFFFFFFFFFFFFF..",
      "...BRRRRBIIIBRRRRRBIIIEE..BBBB....BBBB..EE.FFBBBBBBBBFFFFFFFFF..",
      "...BRRRRBIIIBRRRRRBIIIEE..BRRR....RRRB..EE.FFBRRRRRRBFFFFFFFFF..",
      "...BBBBBBIIIBBBBBBBIIIEE..BRRR....RRRB..EE.FFBRRRRRRBFFSSSSFFF..",
      ".........IIIIIIIIIIIIIEE..BBBB....BBBB..EE.FFBBBBBBBBFFSSSSFFF..",
      "....SSSS.IIIIIIIIIIIIIEE................EE.FFFFFFFFFFFFFFFFFFF..",
      ".....SSS.IIBBBBBBBBIIIEE....RRRRRRRR....EE.FFBBBBBBBFFFFFFF.....",
      ".........IIBRRRRRRBIII......RRRRRRRR.......FFBRRRRRBFFFFFFF.....",
      ".........IIBBBBBBBBIII.....................FFBBBBBBBFFFFFFF.....",
      ".........IIIIIIIIIIIII.....................FFFFFFFFFFFFFFFFFFF..",
      "WWWWWWW....WWWWWWWWWW....WWWWWWWWWWWWWW....WWWWWWWWWW....WWWWWWW",
      "WWWWWWW....WWWWWWWWWW....WWWBRRRRRRBWWW....WWWWWWWWWW....WWWWWWW",
      "WWWWWWW....WWWWWWWWWW....WWWBBBBBBBBWWW....WWWWWWWWWW....WWWWWWW",
      "WWWWWWW....WWWWWWWWWW....WWWWWWWWWWWWWW....WWWWWWWWWW....WWWWWWW",
      "................................................................",
      "..FFFFFFFFFFFFFFFFIIIIIIIIIIIIIIIIIIIIIIIIIIIFFFFFFFFFFFFFFFFF..",
      "..FFBBBBBBBBFFBBBBBBIIIIIIIBBBBBBBBBBIIIIIIIBBBBBBFFBBBBBBBBFF..",
      "..FFBRRRRRRBFFBRRRRBIIIIIIIBRRRRRRRRBIIIIIIIBRRRRBFFBRRRRRRBFF..",
      "..FFBRRRRRRBFFBBBBBBIIIIIIIBBBBBBBBBBIIIIIIIBBBBBBFFBRRRRRRBFF..",
      "..FFBBBBBBBBFFFFFFIIIIIIIIIIIIIIIIIIIIIIIIIIIFFFFFFFBBBBBBBBFF..",
      "..FFFFFFFFFFFFFFFEEIIIIIIIIIISSSSSSIIIIIIIIIIEEFFFFFFFFFFFFFFF..",
      "..FFFFFFFFFFFFFFFEEIIIIIIIIIISSSSSSIIIIIIIIIIEEFFFFFFFFFFFFFFF..",
      "..FFBBBBBBBBBFFFFEEIIIIIIIIIIIIIIIIIIIIIIIIIIEEFFFFBBBBBBBBBFF..",
      "..FFBRRRRRRRBFFFFEEIIIIIIIIIIIIIIIIIIIIIIIIIIEEFFFFBRRRRRRRBFF..",
      "..FFBRRRRRRRBFFFFFIIIIIIIIIIIIIIIIIIIIIIIIIIIFFFFFFBRRRRRRRBFF..",
      "..FFBBBBBBBBBFFFFFIIIIIIIIIBBBBBBBBBBIIIIIIIIFFFFFFBBBBBBBBBFF..",
      "..FFFFFFFFFFFFFFBBBBBBBIIIIBRRRRRRRRBIIIIBBBBBBBFFFFFFFFFFFFFF..",
      "..FFFFFFFFFFFFFFBRRRRRBIIIIBRRRRRRRRBIIIIBRRRRRBFFFFFFFFFFFFFF..",
      "..FFFFFFFFFFFFFFBRRRRRBIIIIBBBBBBBBBBIIIIBRRRRRBFFFFFFFFFFFFFF..",
      "..FFFFFFFFFFFFFFBBBBBBB..................BBBBBBBFFFFFFFFFFFFFF..",
      "..FBBBBBBBBBFFFFFF...........................FFFFFFFBBBBBBBBBF..",
      "..FBRRRRRRRBFFSSSS.BRRRRB..............BRRRRBFSSSSFFBRRRRRRRBF..",
      "...BBBBBBBBB..SSSS.BBBBBB.BBRRSSSSRRBB.BBBBBB.SSSS..BBBBBBBBB...",
      "..........................BBRRRRRRRRBB..........................",
      "................................................................",
      "................................................................",
      ".............................RSSR...............................",
      ".............................RRRR...............................",
      ".............................RQQR...............................",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 8
      },
      {
        "col": 62,
        "row": 8
      }
    ],
    "maxActiveEnemies": 4,
    "enemyWave": [
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      }
    ],
    "initialPickups": [
      {
        "kind": "AMPHIBIOUS",
        "col": 2,
        "row": 37,
        "ttl": null
      },
      {
        "kind": "SNOW_TREADS",
        "col": 6,
        "row": 37,
        "ttl": null
      },
      {
        "kind": "FRONTAL_ARMOR",
        "col": 10,
        "row": 37,
        "ttl": null
      },
      {
        "kind": "CAMOUFLAGE",
        "col": 14,
        "row": 37,
        "ttl": null
      },
      {
        "kind": "RAINBOW_FRAME",
        "col": 18,
        "row": 37,
        "ttl": null
      },
      {
        "kind": "SCORE_200",
        "col": 1,
        "row": 40,
        "ttl": null
      },
      {
        "kind": "SCORE_500",
        "col": 4,
        "row": 40,
        "ttl": null
      },
      {
        "kind": "SCORE_1000",
        "col": 7,
        "row": 40,
        "ttl": null
      },
      {
        "kind": "SCORE_2000",
        "col": 10,
        "row": 40,
        "ttl": null
      },
      {
        "kind": "MINE",
        "col": 14,
        "row": 40,
        "ttl": null
      },
      {
        "kind": "FLAME_SHELL",
        "col": 17,
        "row": 40,
        "ttl": null
      },
      {
        "kind": "HE_SHELL",
        "col": 20,
        "row": 40,
        "ttl": null
      },
      {
        "kind": "AP_SHELL",
        "col": 23,
        "row": 40,
        "ttl": null
      },
      {
        "kind": "UPGRADE_PRIMARY",
        "col": 38,
        "row": 40,
        "ttl": null
      },
      {
        "kind": "UPGRADE_SPEED",
        "col": 41,
        "row": 40,
        "ttl": null
      },
      {
        "kind": "ARMOR_UP",
        "col": 44,
        "row": 40,
        "ttl": null
      },
      {
        "kind": "SUPER_STAR",
        "col": 47,
        "row": 40,
        "ttl": null
      },
      {
        "kind": "AMMO_CRATE",
        "col": 50,
        "row": 40,
        "ttl": null
      },
      {
        "kind": "HELMET",
        "col": 53,
        "row": 40,
        "ttl": null
      },
      {
        "kind": "SHOVEL",
        "col": 56,
        "row": 40,
        "ttl": null
      },
      {
        "kind": "GOLDEN_EAGLE",
        "col": 59,
        "row": 40,
        "ttl": null
      },
      {
        "kind": "SPIDER_WEB",
        "col": 38,
        "row": 37,
        "ttl": null
      },
      {
        "kind": "GRENADE",
        "col": 42,
        "row": 37,
        "ttl": null
      },
      {
        "kind": "EXTRA_LIFE",
        "col": 46,
        "row": 37,
        "ttl": null
      },
      {
        "kind": "FIRE_EXTINGUISHER",
        "col": 50,
        "row": 37,
        "ttl": null
      },
      {
        "kind": "MINE_SWEEPER",
        "col": 54,
        "row": 37,
        "ttl": null
      }
    ],
    "groundStyle": {
      "id": "stage-00",
      "label": "靶场沙坪",
      "baseColor": "#dfd3b4",
      "accentColor": "#e9dfc4",
      "detailColor": "#8e846e",
      "pattern": "proving_range",
      "seed": 1001
    }
  },
  {
    "id": "stage-01",
    "name": "01 铁壁前哨",
    "subtitle": "第 1 章 · 砂岩石板",
    "chapter": 1,
    "cols": 64,
    "rows": 42,
    "grid": [
      "...BBBBBBB............................................BBBBBBB...",
      "...BRRRRRB............................................BRRRRRB...",
      ".FFBBBBBBBFFBBBBBBBBBIIBBBBBBB....BBBBBBBIIBBBBBBBBBFFBBBBBBBFF.",
      ".FFFFFFFFFFFBRRRRRRRBIIBRRRRRR....RRRRRRBIIBRRRRRRRBFFFFFFFFFFF.",
      ".FFFFFFFFFFFBRRRRRRRBIIBEERRRR....RRRREEBIIBRRRRRRRBFFFFFFFFFFF.",
      ".FFFBBBBBBBFBBBBBBBBBIIBEEBBBB....BBBBEEBIIBBBBBBBBBFBBBBBBBFFF.",
      ".FFFBRRRRRBFFFIIIIIIIIIIEE............EEIIIIIIIIIIFFFBRRRRRBFFF.",
      ".FFFBBBBBBBFFFIIIIIIIIIIEE............EEIIIIIIIIIIFFFBBBBBBBFFF.",
      "....FFFFFFFFFBBBBBBBBBIIEEBBBBBBBBBBBBEEIIBBBBBBBBBFFFFFFFFF....",
      "....FFFFFFFFFBRRRRRRRBIII.BRRRRRRRRRRB.IIIBRRRRRRRBFFFFFFFFF....",
      "....FFFFFFFFFBBBBBBBBBIII.BBBBBBBBBBBB.IIIBBBBBBBBBFFFFFFFFF....",
      ".FFFFFFFFFFFFF....................................FFFFFFFFFFFFF.",
      "WWWWWWWW...WWWWWWWWWW...WWWW........WWWW...WWWWWWWWWW...WWWWWWWW",
      "WWWWWWWW...WWWWWWWWWW...WWWW.BRRRRB.WWWW...WWWWWWWWWW...WWWWWWWW",
      "WWWWWWWW...WWWWWWWWWW...WWWW.BBBBBB.WWWW...WWWWWWWWWW...WWWWWWWW",
      "WWWWWWWW...WWWWWWWWWW...WWWW........WWWW...WWWWWWWWWW...WWWWWWWW",
      "................................................................",
      ".FFBBBBBBBBBFFBBBBBBBBBIIIBBBBBBBBBBBBIIIBBBBBBBBBFFBBBBBBBBBFF.",
      ".FFBRSSRRRRBFFBRRRRRRRBIIIBRRRRRRRRRRBIIIBRRRRRRRBFFBRRRRSSRBFF.",
      ".FFBRSSRRRRBFFBBBBBBBBBIIIBBBBBBBBBBBBIIIBBBBBBBBBFFBRRRRSSRBFF.",
      ".FFBBBBBBBBBFFIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIFFBBBBBBBBBFF.",
      ".FFFFFFFFFFFFFIEEIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIEEIFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFIEEIBBBBBBBIIISSSSSSSSIIIBBBBBBBIEEIFFFFFFFFFFFFF.",
      ".FFBBBBBBBBBBFIEEIBRRRRRBIIISS....SSIIIBRRRRRBIEEIFBBBBBBBBBBFF.",
      ".FFBRRRRRRRRBFIEEIBRRRRRBIIISSSSSSSSIIIBRRRRRBIEEIFBRRRRRRRRBFF.",
      ".FFBRRRRRRRRBFIEEIBBBBBBBIIIIIIIIIIIIIIBBBBBBBIEEIFBRRRRRRRRBFF.",
      ".FFBBBBBBBBBBFIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIFBBBBBBBBBBFF.",
      ".FFFFFFFFFFFFFIIIIIIIIIIIIIBBBBBBBBBBIIIIIIIIIIIIIFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFIIIIBBBBBBBIIBRRRRRRRRBIIBBBBBBBIIIIFFFFFFFFFFFFF.",
      ".FFBBBBBBBBBFFIIIIBRRRRRBIIBRRRRRRRRBIIBRRRRRBIIIIFFBBBBBBBBBFF.",
      ".FFBRRRRRRRBFF....BRRRRRB..BBBBBBBBBB..BRRRRRB....FFBRRRRRRRBFF.",
      ".FFBRRRRRRRBFFFFFFBBBBBBB..............BBBBBBBFFFFFFBRRRRRRRBFF.",
      ".FFBBBBBBBBBFFFFFFFFFFFFF..............FFFFFFFFFFFFFBBBBBBBBBFF.",
      ".FFFFFFFFFFFFSSSSFFFFFFFF..............FFFFFFFFSSSSFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFSSSSFFFFFFFF.BBRRSSSSRRBB.FFFFFFFFSSSSFFFFFFFFFFFF.",
      ".FBBBBBBBBBBFFFFFFFFFFFFF.BBRRRRRRRRBB.FFFFFFFFFFFFFBBBBBBBBBBF.",
      "..BRRRRRRRRB..FBBBBBBBBBF..............FBBBBBBBBBF..BRRRRRRRRB..",
      "..BRRRRRRRRB..FBRRRRRRRBF..............FBRRRRRRRBF..BRRRRRRRRB..",
      "..BBBBBBBBBB..FBRRRRRRRBF....RSSR......FBRRRRRRRBF..BBBBBBBBBB..",
      "...............BBBBBBBBB.....RRRR.......BBBBBBBBB...............",
      ".............................RQQR...............................",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 8
      },
      {
        "col": 62,
        "row": 8
      }
    ],
    "maxActiveEnemies": 6,
    "enemyWave": [
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-01",
      "label": "砂岩石板",
      "baseColor": "#d8c7a2",
      "accentColor": "#e5d7b8",
      "detailColor": "#8e846e",
      "pattern": "stone_flagstone",
      "seed": 1013
    }
  },
  {
    "id": "stage-02",
    "name": "02 蜂巢街区",
    "subtitle": "第 1 章 · 蜂巢石砖",
    "chapter": 1,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................................................",
      "................................................................",
      ".....BBBBB.FFF.BBBBB.FFF.BBBB......BBBBB.FFF.BBBBB.FFF.BBBBB....",
      ".FFFBRRRRRBFFFBRRRRRBFFFBRRRRRBFFFBRRRRRBFFFBRRRRRBFFFBRRRRRBFF.",
      ".FFFBRRRRRBFFFBRRRRRBIIIBRRRRRBIIIBRRRRRBIIIBRRRRRBFFFBRRRRRBFF.",
      ".FFF.BBBBB.FFF.BBBBB.III.BBBBB.III.BBBBB.III.BBBBB.FFF.BBBBB.FF.",
      ".FFFFFFFFFFFFFIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIFFFFFFFFFFFFF.",
      "....FFFF.BBBBB.III.BBBBB.III.EEEEEEIII.BBBBB.III.BBBBB.FFFFF....",
      "....FFFFBRRRRRBFFFSSSRRRBFFFBEEEEEEFFFBRRRRSSSFFBRRRRRBFFFFF....",
      "....FFFFBRRRRRBFFFSSSRRRBFFFBRRRRRBFFFBRRRRSSSFFBRRRRRBFFFFF....",
      ".FFFFFFF.BBBBB.FFF.BBBBB.FFF.BBBBB.FFF.BBBBB.FFF.BBBBB.FFFFFFFF.",
      ".FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF.",
      ".FFF.BBBBB.FFF.BBBBB.IEEIIIIIIIIIIIIIIIIEEII.BBBBB.FFF.BBBBB.FF.",
      ".FFFBRRRRRBFFFBRRRRRBIEEIIWWWW....WWWWIIEEIIBRRRRRBFFFBRRRRRBFF.",
      ".FWWBRRRRRBWWWBRRRRRBIEEIIWWWW....WWWWIIEEIIBRRRRRBWWWBRRRRRBWF.",
      ".FWW.BBBBB.WWW.BBBBB.IEEIIWWWW....WWWWIIEEII.BBBBB.WWW.BBBBB.WF.",
      ".FWWWWW...WWWWIIIIIIIIEEIIIIIIIIIIIIIIIIEEIIIIIIIIWWWW...WWWWWF.",
      ".FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF.",
      ".FFFFFFF.BBBBB.FFF.BBBBB.FFF.SSSSSSFFF.BBBBB.FFF.BBBBB.FFFFFFFF.",
      ".FFFFFFFBREERRBFFFBRRRRRBFFFBSSSSSSFFFBRRRRRBFFFBRRREEBFFFFFFFF.",
      ".FFFFFFFBREERRBFFFBRRRRRBFFFBSSSSSSFFFBRRRRRBFFFBRRREEBFFFFFFFF.",
      ".FFFFFFF.BEEBB.FFF.BBBBB.FFF.BBBBB.FFF.BBBBB.FFF.BBBEE.FFFFFFFF.",
      ".FFFFFFFFFEEFFIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIFFEEFFFFFFFFF.",
      ".FFFFFFFFFFFFFIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIFFFFFFFFFFFFF.",
      ".FFF.BBBBB.FFF.BBBBB.III.BBBBB.III.BBBBB.III.BBBBB.FFF.BBBBB.FF.",
      ".FFFBRRRRRBFFFSSSRRRBIIIBRRRRRBIIIBRRRRRBIIIBRRSSSBFFFBRRRRRBFF.",
      ".FFFBRRRRRBFFFSSSRRRBIIIBRRRRRBIIIBRRRRRBIIIBRRSSSBFFFBRRRRRBFF.",
      ".FFF.BBBBB.FFF.BBBBB.FFF.BBBBB.FFF.BBBBB.FFF.BBBBB.FFF.BBBBB.FF.",
      ".FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF.",
      ".FFFFFFF.BBBBB.FFF.BBBBB.FFFFFFFFFFFFF.BBBBB.FFF.BBBBB.FFFFFFFF.",
      ".FFFFFFFBRRRRRBFFFBRRRRRBFFFFFFFFFFFFFBRRRRRBFFFBRRRRRBFFFFFFFF.",
      ".FFFFFFFBRRRRRBFFFBRRRRRBFBBRRSSSSRRBBBRRRRRBFFFBRRRRRBFFFFFFFF.",
      ".FFFFFFF.BBBBB.FFF.BBBBB.FBBRRRRRRRRBB.BBBBB.FFF.BBBBB.FFFFFFFF.",
      ".FBBBBBBBBBFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFBBBBBBBBBF.",
      ".FBRRRRRRRBFFFBBBBBBBBBFF............FFFFBBBBBBBBBFFFBRRRRRRRBF.",
      ".FBRRRRRRRBFFFBRRRRRRRBFF....RSSR....FFFFBRRRRRRRBFFFBRRRRRRRBF.",
      "..BBBBBBBBB...BBBBBBBBB......RRRR........BBBBBBBBB...BBBBBBBBB..",
      ".............................RQQR...............................",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 8
      },
      {
        "col": 62,
        "row": 8
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 5,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-02",
      "label": "蜂巢石砖",
      "baseColor": "#d4bea4",
      "accentColor": "#e2cfba",
      "detailColor": "#8e846e",
      "pattern": "hex_cobble",
      "seed": 1021
    }
  },
  {
    "id": "stage-03",
    "name": "03 威尼斯水迷宫",
    "subtitle": "第 1 章 · 水城石道",
    "chapter": 1,
    "cols": 64,
    "rows": 42,
    "grid": [
      "........WW......WW..............................WW..............",
      "........WW......WW..............................WW..............",
      "WW..WW..WW..WW..WW..WWWWWW..WWWWWWWWWWWWWW..WW..WW..WWWWWWWWWW..",
      "WW..WW..WW..WW..WW..WWWWWW..WWWWWWWWWWWWWW..WW..WW..WWWWWWWWWW..",
      "WW..WW......WW......WW..........WW..........WW..............WW..",
      "WW..WW......WW......WW..........WW..........WW..............WW..",
      "WW..WW..WW..WWWWWWWWWW..WWWWWW..WW..WWWWWW..WWWWWWWWWWWWWW..WW..",
      "WW..WW..WW..WWWWWWWWWW..WWWWWW..WW..WWWWWW..WWWWWWWWWWWWWW..WW..",
      "....WW..WW..WW......................WW......................WW..",
      "....WW..WW..WW......................WW......................WW..",
      "WW..WW..WW..WW..WWWWWWWWWWWWWW..WW..WWWWWWWWWWWWWW..WWWWWW..WW..",
      "WW..WW..WW..WW..WWWWWWWWWWWWWW..WW..WWWWWWWWWWWWWW..WWWWWW..WW..",
      "WW......WW......WW..............WW......WW......................",
      "WW......WW......WW..............WW......WW......................",
      "WW..WW..WW..WWWWWW..WWWWWWWWWW..WWWWWW..WW..WW..WWWWWWWWWWWWWW..",
      "WW..WW..WW..WWWWWW..WWWWWWWWWW..WWWWWW..WW..WW..WWWWWWWWWWWWWW..",
      "....WW..........WW......WW..........WW......WW..........WW..WW..",
      "....WW..........WW......WW..........WW......WW..........WW..WW..",
      "WWWWWWWWWW..WW..WW..WW..WW..WWWWWW..WWWWWW..WWWWWWWWWW..WW..WW..",
      "WWWWWWWWWW..WW..WW..WW..WW..WWWWWW..WWWWWW..WWWWWWWWWW..WW..WW..",
      "WW..........WW..WW..WW..WW......WW..................WW..........",
      "WW..........WW..WW..WW..WW......WW..................WW..........",
      "WW..WWWWWW..WW..WWWWWW..WW..WW..WWWWWWWWWW..WW..WW..WW..WW..WW..",
      "WW..WWWWWW..WW..WWWWWW..WW..WW..WWWWWWWWWW..WW..WW..WW..WW..WW..",
      "WW..WW......WW..........WW..WW..WW......WW..WW..WW......WW..WW..",
      "WW..WW......WW..........WW..WW..WW......WW..WW..WW......WW..WW..",
      "WW..WW..WWWWWW..WWWWWWWWWW..WW..WW..WW..WW..WW..WW..WW..WW..WW..",
      "WW..WW..WWWWWW..WWWWWWWWWW..WW..WW..WW..WW..WW..WW..WW..WW..WW..",
      "....WW......................WW......WW..WW..WW..WW..WW..WW..WW..",
      "....WW......................WW......WW..WW..WW..WW..WW..WW..WW..",
      "WW..WWWWWW..WWWWWW..WWWWWWWWWWWWWW..WW..WW..WWWWWW..WW..WW..WW..",
      "WW..WWWWWW..WWWWWW..WWWWWWWWWWWWWW..WW..WW..WWWWWW..WW..WW..WW..",
      "WW......WW..WW..................WW..................WW..WW......",
      "WW......WW..WW..................WW..................WW..WW......",
      "WW..WW..WW..WW..WW..WW..WWWWWW..WWWWWW..WWWWWWWWWWWWWW..WW..WW..",
      "WW..WW..WW..WW..WW..WW..WWWWWW..WWWWWW..WWWWWWWWWWWWWW..WW..WW..",
      "....WW..........WW..WW..WW..................................WW..",
      "....WW..........WW..WW..WW..................................WW..",
      "WW..WW..WWWWWW..WW..WW..WW...RSSR...WWWWWW..WWWWWWWWWWWWWW..WW..",
      "WW..WW..WWWWWW..WW..WW..WW...RRRR...WWWWWW..WWWWWWWWWWWWWW..WW..",
      "WW..............WW......WW...RQQR...WW..........................",
      "WW..............WW......WW...RQQR...WW.........................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 8
      },
      {
        "col": 62,
        "row": 8
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 5,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      }
    ],
    "initialPickups": [
      {
        "kind": "AMPHIBIOUS",
        "col": 18,
        "row": 28,
        "ttl": null
      },
      {
        "kind": "AMPHIBIOUS",
        "col": 46,
        "row": 28,
        "ttl": null
      }
    ],
    "groundStyle": {
      "id": "stage-03",
      "label": "水城石道",
      "baseColor": "#e6dec8",
      "accentColor": "#f1ebdb",
      "detailColor": "#8e846e",
      "pattern": "venetian_paving",
      "seed": 1033
    }
  },
  {
    "id": "stage-04",
    "name": "04 烈火红杉林",
    "subtitle": "第 1 章 · 红杉松针",
    "chapter": 1,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................................................",
      "..FFFFFFFFFFFFFFFFFFFFFFFFFFFF..FFFFFFFFFFFFFFFFFFFFFFFFFFFFFF..",
      ".FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF.",
      ".FFFBBBBBBBFFFFFFFFFFFIIIIIIFFFFFFFFIIIIIIFFFFFFFFFFFBBBBBBBFFF.",
      ".FFFBRRRRRBFFFFBBBBBBFIIIIIIFFFFFFFFIIIIIIFBBBBBBFFFFBRRRRRBFFF.",
      ".FFFBRRRRRBFFFFBRRRRBFIIIIIIBBBBBBBBIIIIIIFBRRRRBFFFFBRRRRRBFFF.",
      ".FFFBBBBBBBFFFFBRRRRBFIIIIIIBRRRRRRBIIIIIIFBRRRRBFFFFBBBBBBBFFF.",
      ".FFFFFFFFFFFFFFBBBBBBFIIIIIIBRRRRRRBIIIIIIFBBBBBBFFFFFFFFFFFFFF.",
      "....FFFFFFFFFFFFFFFFFFFFFFFFBBBBBBBBFFFFFFFFFFFFFFFFFFFFFFFF....",
      "....FFFFFFFFFFFFFFFFFFFFFEEFFFFFFFFFFEEFFFFFFFFFFFFFFFFFFFFF....",
      "....BBBBBBFFFFFFFFFFFFFFFEEFFFSSSSFFFEEFFFFFFFFFFFFFFFBBBBBB....",
      ".FFBRRRRRBFFFFFFFFFFFFFFFEEFFFSSSSFFFEEFFFFFFFFFFFFFFFBRRRRRBFF.",
      ".FFBRRRRRBFFFFFFFFFFFFFFFEEFFFFFFFFFFEEFFFFFFFFFFFFFFFBRRRRRBFF.",
      ".FFBBBBBBBFFFFFWWWWW...WWWFBBBBBBBBBBFWWW...WWWWWFFFFFBBBBBBBFF.",
      ".FFFFFFFFFFFFFFWWWWW...WWWFBRRRRRRRRBFWWW...WWWWWFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFFWWWWW...WWWFBRRRRRRRRBFWWW...WWWWWFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFFFFFFFFFFFFFFBBBBBBBBBBFFFFFFFFFFFFFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF.",
      ".FFFFFFSSSFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFSSSFFFFFF.",
      ".FFFFFFSSSFFFFFBBBBBBBBFFFFFFFFFFFFFFFFFFBBBBBBBBFFFFFSSSFFFFFF.",
      ".FFFBBBBBBFFFFFBRRRRRRBFFFFFFFFFFFFFFFFFFBRRRRRRBFFFFFBBBBBBFFF.",
      ".FFFBRRRRBFFFFFBRRRRRRBFFFFWWW....WWWFFFFBRRRRRRBFFFFFBRRRRBFFF.",
      ".FFFBRRRRBFFFFFBBBBBBBBFFFFWWW....WWWFFFFBBBBBBBBFFFFFBRRRRBFFF.",
      ".FFFBRRRRBEEFFFFFFFFFFFFFFFWWW....WWWFFFFFFFFFFFFFFFEEBRRRRBFFF.",
      ".FFFBBBBBBEEFFFFFFFFFFSSSFFFFFFFFFFFFFFSSSFFFFFFFFFFEEBBBBBBFFF.",
      ".FFFFFFFFFEEFFFFFFFFFFSSSFFFFFFFFFFFFFFSSSFFFFFFFFFFEEFFFFFFFFF.",
      ".FFFFFFFFFEEFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEEFFFFFFFFF.",
      ".FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF.",
      ".FFFIIIIIIIFFFFBBBBBBBBBFFFBBBBBBBBBBFFFBBBBBBBBBFFFFIIIIIIIFFF.",
      ".FFFIIIIIIIFFFFBRRRRRRRBFFFBRRRRRRRRBFFFBRRRRRRRBFFFFIIIIIIIFFF.",
      ".FFFIIIIIIIFFFFBRRRRRRRBFFFBBBBBBBBBBFFFBRRRRRRRBFFFFIIIIIIIFFF.",
      ".FFFIIIIIIIFFFFBBBBBBBBBFFFFFFFFFFFFFFFFBBBBBBBBBFFFFIIIIIIIFFF.",
      ".FFFIIIIIIIFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFIIIIIIIFFF.",
      ".FFFFFFFFFFFFFFFFFFFFFFFFFBBRRSSSSRRBBFFFFFFFFFFFFFFFFFFFFFFFFF.",
      ".FFBBBBBBBBBFFFFFFFFFFFFFFBBRRRRRRRRBBFFFFFFFFFFFFFFBBBBBBBBBFF.",
      ".FFBRRRRRRRBFFFBBBBBBBBFFFFFFFFFFFFFFFFFFBBBBBBBBFFFBRRRRRRRBFF.",
      ".FFBRRRRRRRBFFFBRRRRRRBFF............FFFFBRRRRRRBFFFBRRRRRRRBFF.",
      ".FFBBBBBBBBBFFFBBBBBBBBFF....RSSR....FFFFBBBBBBBBFFFBBBBBBBBBFF.",
      ".FFFFFFFFFFFFFFFFFFFFFFFF....RRRR....FFFFFFFFFFFFFFFFFFFFFFFFFF.",
      ".............................RQQR...............................",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 8
      },
      {
        "col": 62,
        "row": 8
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-04",
      "label": "红杉松针",
      "baseColor": "#c9b898",
      "accentColor": "#d7c8ab",
      "detailColor": "#8e846e",
      "pattern": "pine_needles",
      "seed": 1049
    }
  },
  {
    "id": "stage-05",
    "name": "05 大漠装甲会战",
    "subtitle": "第 1 章 · 金色沙丘",
    "chapter": 1,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................................................",
      "................................................................",
      "................................................................",
      "................................................................",
      ".............BBBBBBBB.....BBBBBBBBBBBB.....BBBBBBBB.............",
      "............BRRRRRRRRB....BRRRRRRRRRRB....BRRRRRRRRB............",
      "............BRRSSSSRRB....BBBBBBBBBBBB....BRRSSSSRRB............",
      "............BRRSSSSRRB....................BRRSSSSRRB............",
      "............BRRRRRRRRB....................BRRRRRRRRB............",
      "..IIIIIIIII..BBBBBBBB......................BBBBBBBB..IIIIIIIII..",
      "..IIIIIIIII..........................................IIIIIIIII..",
      "..IIIIIIIII...................RRRR...................IIIIIIIII..",
      ".FFFFFFFFFF...................RRRR...................FFFFFFFFFF.",
      ".FFFFFFFFFF..............BBBBBBBBBBBBBB..............FFFFFFFFFF.",
      ".FFFFFFFFFF..............BRRRRRRRRRRRRB..............FFFFFFFFFF.",
      "..WWWWWWWFFF.............BRRSSSSSSSSRRB.............FFFWWWWWWW..",
      "..WWWWWWWFFF.............BRRSSSSSSSSRRB.............FFFWWWWWWW..",
      "..WWWWWWWFFF...........EEBRRSS....SSRRBEE...........FFFWWWWWWW..",
      "..WWWWWWWFFF...........EEBRRSS....SSRRBEE...........FFFWWWWWWW..",
      "..WWWWWWWFFF.............BRRSSSSSSSSRRB.............FFFWWWWWWW..",
      "..WWWWWWWFFF.............BRRSSSSSSSSRRB.............FFFWWWWWWW..",
      ".FFFFFFFFFF..............BRRRRRRRRRRRRB..............FFFFFFFFFF.",
      ".FFFFFFFFFF..............BBBBBBBBBBBBBB..............FFFFFFFFFF.",
      ".FFFFFFFFFF...................RRRR...................FFFFFFFFFF.",
      "..IIIIIIIII...................RRRR...................IIIIIIIII..",
      "..IIIIIIIII..........................................IIIIIIIII..",
      "..IIIIIIIII..BBBBBBBB.....IIIIIIIIIIII.....BBBBBBBB..IIIIIIIII..",
      "............BRRRRRRRRB....IIIIIIIIIIII....BRRRRRRRRB............",
      "..........EEBRRSSSSRRB....IIIIIIIIIIII....BRRSSSSRRBEE..........",
      "..........EEBRRSSSSRRB....................BRRSSSSRRBEE..........",
      "............BRRRRRRRRB....................BRRRRRRRRB............",
      ".............BBBBBBBB......................BBBBBBBB.............",
      "................................................................",
      "................................................................",
      "..........................BBRRSSSSRRBB..........................",
      "...BBBBBBBBB.......BBBBB..BBRRRRRRRRBB..BBBBB.......BBBBBBBBB...",
      "...BRRRRRRRB.......BBBBB................BBBBB.......BRRRRRRRB...",
      "...BBBBBBBBB........................................BBBBBBBBB...",
      ".............................RSSR...............................",
      ".............................RRRR...............................",
      ".............................RQQR...............................",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 8
      },
      {
        "col": 62,
        "row": 8
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 5,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-05",
      "label": "金色沙丘",
      "baseColor": "#e3cb96",
      "accentColor": "#efe0b8",
      "detailColor": "#8e846e",
      "pattern": "sand_ripples",
      "seed": 1061
    }
  },
  {
    "id": "stage-06",
    "name": "06 经典灰砖迷宫",
    "subtitle": "第 1 章 · 灰砖沙岩",
    "chapter": 1,
    "cols": 64,
    "rows": 42,
    "grid": [
      "........RR......................................RR..............",
      "........RR......................................RR..............",
      "BB..BBRRRR..RRRRRRRRRR..RRRRRR..RRRRRRRRRRRRRRRRRR..RRRRRRRRRR..",
      "BB..BBRRRR..RRRRRRRRRR..RRRRRR..RRRRRRRRRRRRRRRRRR..RRRRRRRRRR..",
      "BB..........RR......BB..RR......RR......RR..................RR..",
      "BB..........RR......BB..RR......RR......RR..................RR..",
      "RR..RRRRRRRRRRRRRR..RR..RR..RRRRBB..RR..RR..RRBBRRRRRRRRRRRRRR..",
      "RR..RRRRRRRRRRRRRR..RR..RR..RRRRBB..RR..RR..RRBBRRRRRRRRRRRRRR..",
      "....RR..........RR..RR..RR..........RR..RR..RR..RR..............",
      "....RR..........RR..RR..RR..........RR..RR..RR..RR..............",
      "RR..RR..RRRRRR..RR..RR..RRRRRRRRRR..RR..RR..RR..RR..RRRRRRRRRR..",
      "RR..RR..RRRRRR..RR..RR..RRRRRRRRRR..RR..RR..RR..RR..RRRRRRRRRR..",
      "RR..RR..RR......RR..RR..............RR......RR..RR..RR......RR..",
      "RR..RR..RR......RR..RR..............RR......RR..RR..RR......RR..",
      "RR..RR..RR..RRRRRR..RRRRRRRRRRRRRRRRRRRRRR..RR..RR..RR..RR..RR..",
      "RR..RR..RR..RRRRRR..RRRRRRRRRRRRRRRRRRRRRR..RR..RR..RR..RR..RR..",
      "....RR..RR......RR......RR..............RR......RR..RR..BB..RR..",
      "....RR..RR......RR......RR..............RR......RR..RR..BB..RR..",
      "RR..RR..RRRRRR..RRRRRR..RR..RSSSSRRRRR..RRRRRR..BB..RR..RRRRRR..",
      "RR..RR..RRRRRR..RRRRRR..RR..RSSSSRRRRR..RRRRRR..BB..RR..RRRRRR..",
      "RR......RR..RR..........RR..RR......RR......RR..RR..RR..RR......",
      "RR......RR..RR..........RR..RR......RR......RR..RR..RR..RR......",
      "RRRRRRRRBB..RRRRRRRRRR..RR..RR..RR..RRRRRR..RRBBRR..RR..RR..RRRR",
      "RRRRRRRRBB..RRRRRRRRRR..RR..RR..RR..RRRRRR..RRBBRR..RR..RR..RRRR",
      "BB..RR..................RR..RR..RR..................RR..RR..RR..",
      "BB..RR..................RR..RR..RR..................RR..RR..RR..",
      "RR..RR..RRBBRRRRRRRRRRRRRR..RR..RRRRRRRRRRRRRRRRRRRRRR..RR..RR..",
      "RR..RR..RRBBRRRRRRRRRRRRRR..RR..RRRRRRRRRRRRRRRRRRRRRR..RR..RR..",
      "....RR..RR..............RR..............................RR..RR..",
      "....RR..RR..............RR..............................RR..RR..",
      "RR..BB..RR..RRRRBBRRRR..RR..SSRRSS..RR..RRRRRRRRRRRRBBRRRR..RR..",
      "RR..BB..RR..RRRRBBRRRR..RR..SSRRSS..RR..RRRRRRRRRRRRBBRRRR..RR..",
      "RR..RR..RR..RR......RR..RR..RRRRRR..BB......................RR..",
      "RR..RR..RR..RR......RR..RR..RRRRRR..BB......................RR..",
      "RR..RR..BB..RR..RR..RR..RR..SSRRSS..RR..RRRRRRRRRRRRRRRRRRRRRR..",
      "RR..RR..BB..RR..RR..RR..RR..SSRRSS..RR..RRRRRRRRRRRRRRRRRRRRRR..",
      "....RR......RR..RR......RR..........BB..RR......................",
      "....RR......RR..RR......RR..........BB..RR......................",
      "RR..RRRRRRBBRR..RRRRRRRRRR...RSSR...RR..RRRRRRRRRRRRRR..RR..RR..",
      "RR..RRRRRRBBRR..RRRRRRRRRR...RRRR...RR..RRRRRRRRRRRRRR..RR..RR..",
      "RR......................RR...RQQR...RR..................RR......",
      "RR......................RR...RQQR...RR..................RR......"
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 8
      },
      {
        "col": 62,
        "row": 8
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 5,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-06",
      "label": "灰砖沙岩",
      "baseColor": "#dcc79c",
      "accentColor": "#ead9b3",
      "detailColor": "#8e846e",
      "pattern": "limestone_ripples",
      "seed": 1069
    }
  },
  {
    "id": "stage-07",
    "name": "07 冰原堑壕",
    "subtitle": "第 1 章 · 冻土页岩",
    "chapter": 1,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................................................",
      "................................................................",
      ".IIIBBBBBBBBBBIIIBBBBBBBBBIIIIIIIIIIIIBBBBBBBBBIIIBBBBBBBBBBIII.",
      ".IIIBRRRRRRRRBIIIBRRRRRRRBIISSSSSSSSIIBRRRRRRRBIIIBRRRRRRRRBIII.",
      ".IIIBBBBBBBBBBIIIBBBBBBBBBIISSSSSSSSIIBBBBBBBBBIIIBBBBBBBBBBIII.",
      ".IIIBBBIIIIIIIIIIIIIIIIBBBIIIIIIIIIIIIBBBIIIIIIIIIIIIIIIIBBBIII.",
      ".IIIBRBIIIIIIEEIIIIIIIIBRBIIBBBBBBBBIIBRBIIIIIIIIEEIIIIIIBRBIII.",
      ".IIIBRBIIIIIIEEIIIIIIIIBRBIIBRRRRRRBIIBRBIIIIIIIIEEIIIIIIBRBIII.",
      ".IIIBRBIIIIIIEEIIIIIIIIBRBIIBBBBBBBBIIBRBIIIIIIIIEEIIIIIIBRBIII.",
      ".IIIBBBIIIIBBEEBBBBBIIIBRBIIIIIIIIIIIIBRBIIIBBBBBEEBBIIIIBBBIII.",
      "....IIIIIIIBREERRRRBIIIBBBIIIIIIIIIIIIBBBIIIBRRRREERBIIIIIII....",
      "....IIIIIIIBBBBBBBBBIIIIIIIIIIIIIIIIIIIIIIIIBBBBBBBBBIIIIIII....",
      "....IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII....",
      ".IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII.",
      ".IIIIIIIIIIIIIIIIIIIIIIIIIWWWW....WWWWIIIIIIIIIIIIIIIIIIIIIIIII.",
      ".IWWWW...WWWWIBBBBBBBBBIIIWWWW....WWWWIIIBBBBBBBBBIWWWW...WWWWI.",
      ".IWWWW...WWWWIBRRRRRRRBIIIWWWW....WWWWIIIBRRRRRRRBIWWWW...WWWWI.",
      ".IWWWW...WWWWIBBBBBBBBBIIIIIIIIIIIIIIIIIIBBBBBBBBBIWWWW...WWWWI.",
      ".IIIIIIIIIIIIIISSSSIIIIIIIIIIIIIIIIIIIIIIIIIISSSSIIIIIIIIIIIIII.",
      ".IIIBBBBBBBBBBISSSSIIIIIIIBBBBBBBBBBBBIIIIIIISSSSIBBBBBBBBBBIII.",
      ".IIIBRRRRRRRRBIIIIIIIIIIIIBRRRRRRRRRRBIIIIIIIIIIIIBRRRRRRRRBIII.",
      ".IIIBBBBBBBBBBIIIIIFFFFFFIBBBBBBBBBBBBIFFFFFFIIIIIBBBBBBBBBBIII.",
      ".IIIBBBIIIIIIIIIIIIFFFFFEEIIIIIIIIIIIIEEFFFFFIIIIIIIIIIIIBBBIII.",
      ".IIIBRBIIIIIIIIIIIIFFFFFEEIIIIIIIIIIIIEEFFFFFIIIIIIIIIIIIBRBIII.",
      ".FFFBRBFFFIIIIIIIIIFFFFFEEIIIIIIIIIIIIEEFFFFFIIIIIIIIIFFFBRBFFF.",
      ".FFFBRBFFFIBBBBBBBBBFFFFEEIIIIIIIIIIIIEEFFFFBBBBBBBBBIFFFBRBFFF.",
      ".FFFBBBFFFIBRRRRRRRBFFFFEEIBBBBBBBBBBIEEFFFFBRRRRRRRBIFFFBBBFFF.",
      ".FFFFFFFFFIBBBBBBBBBIIIIIIIBRRRRRRRRBIIIIIIIBBBBBBBBBIFFFFFFFFF.",
      ".FFFFFFFFFIIIIIIIIIIIIIIIIIBRRRRRRRRBIIIIIIIIIIIIIIIIIFFFFFFFFF.",
      ".FFFFFFSSSSSIIIIIIIIIIIIIIIBBBBBBBBBBIIIIIIIIIIIIIIISSSSSFFFFFF.",
      ".FFFFFFSSSSSIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIISSSSSFFFFFF.",
      ".FFFFFFFFFIIBBBBBBBBBBIIIIIIIIIIIIIIIIIIIIBBBBBBBBBBIIFFFFFFFFF.",
      ".FFFFFFFFFIIBRRRRRRRRBIIIIIIIIIIIIIIIIIIIIBRRRRRRRRBIIFFFFFFFFF.",
      ".FFFFFFFFFIIBBBBBBBBBBIIIIIIIIIIIIIIIIIIIIBBBBBBBBBBIIFFFFFFFFF.",
      ".FFFFFFFFFIIIIIIIIIIIIIIIIBBRRSSSSRRBBIIIIIIIIIIIIIIIIFFFFFFFFF.",
      ".IIBBBBBBBBBBIIIIIIIIIIIIIBBRRRRRRRRBBIIIIIIIIIIIIIBBBBBBBBBBII.",
      ".IIBRRRRRRRRBIIIBBBBBBBBIIIIIIIIIIIIIIIIBBBBBBBBIIIBRRRRRRRRBII.",
      ".IIBRRRRRRRRBIIIBRRRRRRBI............IIIBRRRRRRBIIIBRRRRRRRRBII.",
      ".IIBBBBBBBBBBIIIBBBBBBBBI....RSSR....IIIBBBBBBBBIIIBBBBBBBBBBII.",
      ".............................RRRR...............................",
      ".............................RQQR...............................",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 10
      },
      {
        "col": 62,
        "row": 10
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 5,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-07",
      "label": "冻土页岩",
      "baseColor": "#c4ced6",
      "accentColor": "#d7e0e7",
      "detailColor": "#8e846e",
      "pattern": "frozen_slate",
      "seed": 1087
    }
  },
  {
    "id": "stage-08",
    "name": "08 巨型红星",
    "subtitle": "第 1 章 · 花岗广场",
    "chapter": 1,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................................................",
      "................................................................",
      ".FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF.",
      ".FWWWW...WWWFFFFFFFFFFFFIIIIIIIIIIIIIIIIFFFFFFFFFFFFWWW...WWWWF.",
      ".FWWWW...WWWFFFFFFFFFIIIIIIIIIIBBIIIIIIIIIIFFFFFFFFFWWW...WWWWF.",
      ".FWWWW...WWWFFFFFFIIIIIIIIIIIIIBBIIIIIIIIIIIIIFFFFFFWWW...WWWWF.",
      ".FWWWW...WWWFFFFFIIIIIIIIIIIIIBBBBIIIIIIIIIIIIIFFFFFWWW...WWWWF.",
      ".FWWWW...WWWFFFIIIIIIIIIIIIIIIBBBBIIIIIIIIIIIIIIIFFFWWW...WWWWF.",
      "....FFFFFFFFFFIIIIIIIIIIIIIIIBBBBBBIIIIIIIIIIIIIIIFFFFFFFFFF....",
      "....FFFFFFFFFIIIIIIIIIIIIIIIIBBBBBBIIIIIIIIIIIIIIIIFFFFFFFFF....",
      "....FFFFFFFFIIIIIIIIIIIIIIIIBBBRRBBBIIIIIIIIIIIIIIIIFFFFFFFF....",
      ".FFFFFFFFFFIIIIIIIIIIIIIIIIIBBBRRBBBIIIIIIIIIIIIIIIIIFFFFFFFFFF.",
      ".FFBBBBBBBIIIIIIIIIIIIIIIIIBBBRRRRBBBIIIIIIIIIIIIIIIIIBBBBBBBFF.",
      ".FFBRRRRRBIIIIIIIIIIIIEEIIIBBBRRRRBBBIIIEEIIIIIIIIIIIIBRRRRRBFF.",
      ".FFBRRRRRBIIBBBBBBBBBBEEBBBBBRRRRRRBBBBBEEBBBBBBBBBBIIBRRRRRBFF.",
      ".FFBRRRRRBIIIBBBBBBBBBBBBBBBBRRRRRRBBBBBBBBBBBBBBBBIIIBRRRRRBFF.",
      ".FFBBBBBBBIIIIIBBBBBRRRRRRRRRRRSSRRRRRRRRRRRBBBBBIIIIIBBBBBBBFF.",
      ".FFFFFFFFIIIIIIIIBBBBBRRRRRRRRRSSRRRRRRRRRBBBBBIIIIIIIIFFFFFFFF.",
      ".FFFFFFFFIIIIIIIIIIBBBBBRRRRSSSSSSSSRRRRBBBBBIIIIIIIIIIFFFFFFFF.",
      ".FFBBBBBBBIIIIIIIIIIBBBBBRRRRRSSSSRRRRRBBBBBIIIIIIIIIIBBBBBBBFF.",
      ".FFBRRRRRBIIIIIIIIIIIIBBBBBRRSSSSSSRRBBBBBIIIIIIIIIIIIBRRRRRBFF.",
      ".FFBRRRRRBIIIIIIIIIIIIIBBBRRRSRRRRSRRRBBBIIIIIIIIIIIIIBRRRRRBFF.",
      ".FFBRRRRRBIIIIIIIIIIIIIBBBRRRRRRRRRRRRBBBIIIIIIIIIIIIIBRRRRRBFF.",
      ".FFBBBBBBBIIIIIIIIIIEEBBBRRRRRRBBRRRRRRBBBEEIIIIIIIIIIBBBBBBBFF.",
      ".FFFFFFFFFIIIIIIIIIIEEBBBRRRRBBBBBBRRRRBBBEEIIIIIIIIIIFFFFFFFFF.",
      ".FFFFFFFFFIIIIIIIIIIIBBBBRRBBBBEEBBBBRRBBBBIIIIIIIIIIIFFFFFFFFF.",
      ".FFFFFFFFFFIIIIIIIIIIBBBRBBBBBIEEIBBBBBRBBBIIIIIIIIIIFFFFFFFFFF.",
      ".FWWWW...WWWIIIIIIIIIBBBBBBBIIIIIIIIBBBBBBBIIIIIIIIIWWW...WWWWF.",
      ".FWWWW...WWWFIIIIIIIBBBBBBIIIIIIIIIIIIBBBBBBIIIIIIIFWWW...WWWWF.",
      ".FWWWW...WWWFFIIIIIIBBBBIIIIIIIIIIIIIIIIBBBBIIIIIIFFWWW...WWWWF.",
      ".FWWWW...WWWFFFIIIIBBBIIIIIIIIIIIIIIIIIIIIBBBIIIIFFFWWW...WWWWF.",
      ".FWWWW...WWWFFFFFIIBIIIIIIIIIIIIIIIIIIIIIIIIBIIFFFFFWWW...WWWWF.",
      ".FFFFFFFFFFFFFFFFFIIIIIIIIIIIIIIIIIIIIIIIIIIIIFFFFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFFFFFFFFIIIIIIIIIIIIIIIIIIIIIIFFFFFFFFFFFFFFFFFFFF.",
      ".FFBBBBBBBBBBFFFFFFFFFFFIIBBRRSSSSRRBBIIFFFFFFFFFFFBBBBBBBBBBFF.",
      ".FFBRRRRRRRRBFFFBBBBBBBBFFBBRRRRRRRRBBFFBBBBBBBBFFFBRRRRRRRRBFF.",
      ".FFBRRRRRRRRBFFFBRRRRRRBFFFFFFFFFFFFFFFFBRRRRRRBFFFBRRRRRRRRBFF.",
      ".FFBBBBBBBBBBFFFBBBBBBBBF............FFFBBBBBBBBFFFBBBBBBBBBBFF.",
      ".............................RSSR...............................",
      ".............................RRRR...............................",
      ".............................RQQR...............................",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 8
      },
      {
        "col": 62,
        "row": 8
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 5,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 5,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-08",
      "label": "花岗广场",
      "baseColor": "#cfc0ba",
      "accentColor": "#ded2cd",
      "detailColor": "#8e846e",
      "pattern": "ceremonial_granite",
      "seed": 1097
    }
  },
  {
    "id": "stage-09",
    "name": "09 百叶窗长廊",
    "subtitle": "第 1 章 · 战备跑道",
    "chapter": 1,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................................................",
      "................................................................",
      ".IIFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFII.",
      ".IIFFFFFFFFFFFFFFFFFFFFFFFFFFFIIIIFFFFFFFFFFFFFFFFFFFFFFFFFFFII.",
      ".IIBBBBBBBBBBBBBFFFBBBBBBBBBBBBBBBBBBBBBBBBBBFFFBBBBBBBBBBBBBII.",
      ".IIBRRRRRSSSSSRRFFFRRRRRRRRRRSBBBBSRRRRRRRRRRFFFRRSSSSSRRRRRBII.",
      "....BBBBBBBBBBBBFFFBBBBBBBBBBBIIIIBBBBBBBBBBBFFFBBBBBBBBBBBB....",
      "....IIIIIIIIIIIIFFFIIIIIIIIIIIIIIIIIIIIIIIIIIFFFIIIIIIIIIIII....",
      "....IIIIIIIIIIIIFFFIIIIIIIIIIIIIIIIIIIIIIIIIIFFFIIIIIIIIIIII....",
      ".IIBBBBBBBBBBBBBBBBBBBBBBBBBBBIIIIBBBBBBBBBBBBBBBBBBBBBBBBBBBII.",
      ".IIBRRRRRRRRRRRRBBBRREEEERRRRRIIIIRRRRREEEERRBBBRRRRRRRRRRRRBII.",
      ".IIBBBBBBBBBBBBBFFFBBBBBBBBBBBIIIIBBBBBBBBBBBFFFBBBBBBBBBBBBBII.",
      ".IIFFFFFFFFFFFFFFFFFFFFFFFFFFFIIIIFFFFFFFFFFFFFFFFFFFFFFFFFFFII.",
      ".IIFFFFFFFFFFFFFFFFFFFFFFFFFFFIIIIFFFFFFFFFFFFFFFFFFFFFFFFFFFII.",
      ".IIBWWWWWWWWWWBBFFFBBBBBBBBBBBBBBBBBBBBBBBBBBFFFBBWWWWWWWWWWBII.",
      ".IIBWWWWWWWWWWRRFFFRRRRRRRRRRSBBBBSRRRRRRRRRRFFFRRWWWWWWWWWWBII.",
      ".IIBWWWWWWWWWWBBFFFBBBBBBBBBBBIIIIBBBBBBBBBBBFFFBBWWWWWWWWWWBII.",
      ".IIIIIIIIIIIIIIIFFFIIIIIIIIIIIIIIIIIIIIIIIIIIFFFIIIIIIIIIIIIIII.",
      ".IIIIIIIIIIIIIIIFFFIIIIIIIIIIIIIIIIIIIIIIIIIIFFFIIIIIIIIIIIIIII.",
      ".IIBBBBBBBBBBBBBBBBBBBBBBBBBBBIIIIBBBBBBBBBBBBBBBBBBBBBBBBBBBII.",
      ".IIBRRRRRRRRRRRRBBBRREEEERRRRRIIIIRRRRREEEERRBBBRRRRRRRRRRRRBII.",
      ".IIBBBBBBBBBBBBBFFFBBBBBBBBBBBIIIIBBBBBBBBBBBFFFBBBBBBBBBBBBBII.",
      ".IIFFFFFFFFFFFFFFFFFFFFFFFFFFFIIIIFFFFFFFFFFFFFFFFFFFFFFFFFFFII.",
      ".IIFFFFFFFFFFFFFFFFFFFFFFFFFFFIIIIFFFFFFFFFFFFFFFFFFFFFFFFFFFII.",
      ".IIBWWWWWWWWWWBBFFFBBBBBBBBBBBBBBBBBBBBBBBBBBFFFBBWWWWWWWWWWBII.",
      ".IIBWWWWWWWWWWRRFFFRRRRRRRRRRSBBBBSRRRRRRRRRRFFFRRWWWWWWWWWWBII.",
      ".IIBWWWWWWWWWWBBFFFBBBBBBBBBBBIIIIBBBBBBBBBBBFFFBBWWWWWWWWWWBII.",
      ".IIIIIIIIIIIIIIIFFFIIIIIIIIIIIIIIIIIIIIIIIIIIFFFIIIIIIIIIIIIIII.",
      ".IIIIIIIIIIIIIIIFFFIIIIIIIIIIIIIIIIIIIIIIIIIIFFFIIIIIIIIIIIIIII.",
      ".IIBBBBBBBBBBBBBBBBBBBBBBBBBBBIIIIBBBBBBBBBBBBBBBBBBBBBBBBBBBII.",
      ".IIBRRRRRRRRRRRRBBBRREEEERRRRRIIIIRRRRREEEERRBBBRRRRRRRRRRRRBII.",
      ".IIBBBBBBBBBBBBBFFFBBBBBBBBBBBIIIIBBBBBBBBBBBFFFBBBBBBBBBBBBBII.",
      ".IIFFFFFFFFFFFFFFFFFFFFFFFFFFFIIIIFFFFFFFFFFFFFFFFFFFFFFFFFFFII.",
      ".IIFFFFFFFFFFFFFFFFFFFFFFFFFFFIIIIFFFFFFFFFFFFFFFFFFFFFFFFFFFII.",
      ".IIFFFFFFFFFFFFFFFFFFFFFFFBBRRSSSSRRBBFFFFFFFFFFFFFFFFFFFFFFFII.",
      ".IIBBBBBBBBBBBFFFFFFFFFFFFBBRRRRRRRRBBFFFFFFFFFFFFBBBBBBBBBBBII.",
      ".FFBRRRRRRRRRBFFBBBBBBBBFFFFFFFFFFFFFFFFBBBBBBBBFFBRRRRRRRRRBFF.",
      "...BRRRRRRRRRB..BRRRRRRB................BRRRRRRB..BRRRRRRRRRB...",
      "...BBBBBBBBBBB..BBBBBBBB.....RSSR.......BBBBBBBB..BBBBBBBBBBB...",
      ".............................RRRR...............................",
      ".............................RQQR...............................",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 6
      },
      {
        "col": 62,
        "row": 6
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 5,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-09",
      "label": "战备跑道",
      "baseColor": "#c7c8c2",
      "accentColor": "#d6d7d2",
      "detailColor": "#8e846e",
      "pattern": "tarmac_runway",
      "seed": 1109
    }
  },
  {
    "id": "stage-10",
    "name": "10 双塔钢铁城",
    "subtitle": "第 1 章 · 堡垒钢板",
    "chapter": 1,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................................................",
      "................................................................",
      ".FFFFFF................IIIIIIIIIIIIIIIIII................FFFFFF.",
      ".FFFFFFSSS..SSS..SSSSS.IIIIIIIIIIIIIIIIII.SSSSS..SSS..SSSFFFFFF.",
      ".FFFFFFSSS..SSS..SSSSS.IIIIBBBBBBBBBBIIII.SSSSS..SSS..SSSFFFFFF.",
      ".FFFFFFBBBBBBBBBBBBBBBBIIIIBRRRRRRRRBIIIIBBBBBBBBBBBBBBBBFFFFFF.",
      ".FFFFFFBRRRRRRBBRRRRRRBIIIIBBBBBBBBBBIIIIBRRRRRRBBRRRRRRBFFFFFF.",
      ".FFFFFFBRSSSSSBBSSSSSRBIIIIIIIIIIIIIIIIIIBRSSSSSBBSSSSSRBFFFFFF.",
      "....FFFBRSSSSSBBSSSSSRBIIIIIIEEEEEEIIIIIIBRSSSSSBBSSSSSRBFFF....",
      "....FFFBRSSIIIIIIIISSRBIIIIIIEEEEEEIIIIIIBRSSIIIIIIIISSRBFFF....",
      "....FFFBRSSIEEIIEEISSRBIIIIIIIIIIIIIIIIIIBRSSIEEIIEEISSRBFFF....",
      ".FFFFFFBRSSIEEIIEEISSRBIIIIIIIIIIIIIIIIIIBRSSIEEIIEEISSRBFFFFFF.",
      ".FFFFFFBBBBIEERREEIBBBBIIIIIIIIIIIIIIIIIIBBBBIEERREEIBBBBFFFFFF.",
      "WW...WWBBBBIEERREEIBBBBW...WW......WW...WBBBBIEERREEIBBBBWW...WW",
      "WW...WWBRSSIEEIIEEISSRBW...WW.BBBB.WW...WBRSSIEEIIEEISSRBWW...WW",
      "WW...WWBRSSIEEIIEEISSRBW...WW.BBBB.WW...WBRSSIEEIIEEISSRBWW...WW",
      "WW...WWBRSSIIIIIIIISSRBW...WW......WW...WBRSSIIIIIIIISSRBWW...WW",
      ".FFFFFFBRSSSSSBBSSSSSRBIIIIIIIIIIIIIIIIIIBRSSSSSBBSSSSSRBFFFFFF.",
      ".FFFFFFBRSSSSSBBSSSSSRBIIIIIIIIIIIIIIIIIIBRSSSSSBBSSSSSRBFFFFFF.",
      ".FFFFFFBRRRRRRBBRRRRRRBIIIIBBBBBBBBBBIIIIBRRRRRRBBRRRRRRBFFFFFF.",
      ".FFFFFFBBBBBBBBBBBBBBBBIIIIBRRRRRRRRBIIIIBBBBBBBBBBBBBBBBFFFFFF.",
      ".FFFFFFFFFFFFFFFFFFFFFFFIIIBBBBBBBBBBIIIFFFFFFFFFFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFFFFFFFFFFFIIIIIIIIIIIIIIIIFFFFFFFFFFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFFFFFFFFFFFIIIIIIIIIIIIIIIIFFFFFFFFFFFFFFFFFFFFFFF.",
      ".FFFFFFFBBBBBBBBBFFBBBBBBIIIIIIIIIIIIIIBBBBBBFFBBBBBBBBBFFFFFFF.",
      ".FFFFFFFBRRRRRRRBFFBRRRRBIIBBBBBBBBBBIIBRRRRBFFBRRRRRRRBFFFFFFF.",
      ".FFFFFFFBRRRRRRRBFFBRRRRBIIBRRRRRRRRBIIBRRRRBFFBRRRRRRRBFFFFFFF.",
      ".FFFFFFFBBBBBBBBBFFBBBBBBIIBBBBBBBBBBIIBBBBBBFFBBBBBBBBBFFFFFFF.",
      ".FFFFFFFFFFFFFFFFFFFFFFFIIIIIIIIIIIIIIIIFFFFFFFFFFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFSSSSSFFFFFIIIIIIIIIIIIIIIIFFFFFSSSSSFFFFFFFFFFFFF.",
      ".FFBBBBBBBBBFFSSSSSFFFFFIIIIIIIIIIIIIIIIFFFFFSSSSSFFBBBBBBBBBFF.",
      ".FFBRRRRRRRBFFFFFBBBBBBBIIIIIIIIIIIIIIIIBBBBBBBFFFFFBRRRRRRRBFF.",
      ".FFBRRRRRRRBFFFFFBRRRRRBIIIIIIIIIIIIIIIIBRRRRRBFFFFFBRRRRRRRBFF.",
      ".FFBBBBBBBBBFFFFFBBBBBBBIBBBBSSSSSSBBBBIBBBBBBBFFFFFBBBBBBBBBFF.",
      ".FFFFFFFFFFFFFFFFFFFFFFF.BBRRRRRRRRRRBB.FFFFFFFFFFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFFFFFFFFFFF.BBRRRRRRRRRRBB.FFFFFFFFFFFFFFFFFFFFFFF.",
      ".FFBBBBBBBBBBFFFBBBBBBBB................BBBBBBBBFFFBBBBBBBBBBFF.",
      ".FFBRRRRRRRRBFFFBRRRRRRB................BRRRRRRBFFFBRRRRRRRRBFF.",
      ".FFBRRRRRRRRB...BBBBBBBB.....RSSR.......BBBBBBBB...BRRRRRRRRBFF.",
      "...BBBBBBBBBB................RRRR..................BBBBBBBBBB...",
      ".............................RQQR...............................",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 8
      },
      {
        "col": 62,
        "row": 8
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 5,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-10",
      "label": "堡垒钢板",
      "baseColor": "#aeb5bc",
      "accentColor": "#c1c8cf",
      "detailColor": "#8e846e",
      "pattern": "industrial_plate",
      "seed": 1123
    }
  },
  {
    "id": "stage-11",
    "name": "11 太极阴阳",
    "subtitle": "第 2 章 · 枯山禅沙",
    "chapter": 2,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................................................",
      "................................................................",
      "..FFFFFFFFFFFFFFFFFFFFFFFFFFSR....SRFFFFFFFFFFFFFFFFFFFFFFFFFF..",
      "..BBBBBBBBBFFFFFFFFFFFFFFRRSRR....RRSRRFFFFFFFFFFFFFFBBBBBBBBB..",
      "FFBRRRRRRRBF..FFFFFFFFFSRRSBRB....BBRRSRRFFFFFFFFF..FBRRRRRRRBFF",
      "FFBRRRRRRRBF..FFFFFFFFSRRIBRBBBRBBBRBBBRSRFFFFFFFF..FBRRRRRRRBFF",
      "FFBBBBBBBBBF..FFFFFFRSRIIBRBBBRBBBRBBBRBBRSRFFFFFF..FBBBBBBBBBFF",
      "FFFFFFFFFFFF..FFFFFRSRIIBRBBBRBBBRBBBRBBBRRRSFFFFF..FFFFFFFFFFFF",
      "....FFFFFFFF..FFFFFSRIIIRBBBRBIIIIBBRBBBRBBSRFFFFF..FFFFFFFF....",
      "....FFFFFFFF..FFFFSRIIIWBBBRBIIWWIIRBBBRBBBRRSFFFF..FFFFFFFF....",
      "FFFFFFFFFFFE..FFFSRIIIWWBBRBBIWWWWIBBBRBBBRBBRRFFF..EFFFFFFFFFFF",
      "FFFFFFFFFFFE..FFFRRIIIWWBRBBBIIWWIIBBRBBBRBBBRSFFF..EFFFFFFFFFFF",
      "FFFFFFFFFFFE..FFRRIIIWWWRBBBRIIIIIIBRBIIRBBBRBRRFF..EFFFFFFFFFFF",
      "FFBBBBBBBBFE..FFRSIIWWWWBBBRBBBIIBBRBBIIBBBRBBRSFF..EFBBBBBBBBFF",
      "FFBRRRRRRBFF..FFSIIIWWWWWRRRBBRBBBRBRRIIRRRRRRRRFF..FFBRRRRRRBFF",
      "FFBRRRRRRBFF..FSRIIIWWWWWRRRBRBBBRBBRRIIRRRRRRRRSF..FFBRRRRRRBFF",
      "FFBRRRRRRBFF..FRRIIWWWWWWWRRRBBBRBBBRRIIRRRRRRRSRF..FFBRRRRRRBFF",
      "FFBBBBBBBBFF.....IIWWWWWWWWRBBBRBBBR....RRRRRRR.....FFBBBBBBBBFF",
      "FFFFFFFFFFFF.....IIWWWWWWWWWWBRBBBRB....RRRRRRR.....FFFFFFFFFFFF",
      "FFFFFFFFFFFF.....IIWWWWWWWWWWIIIIIIBRRIIRRRRRRR.....FFFFFFFFFFFF",
      "FFFFFFFFFFFF.....IIWWWWWWWWIIIIIIIIIIRIIRRRRRRR.....FFFFFFFFFFFF",
      "FFFFFFFFFFFF..FSRIIWWWWWWWIIIIWWWWIIIIIIRRRRRRRRSF..FFFFFFFFFFFF",
      "FFFFFFFFFFFF..FRRIIIWWWWWIIIWWWWWWWWIIIIRRRRRRRSRF..FFFFFFFFFFFF",
      "FFFFFFFFFFFF..FFSIIIWWWWWIIWWWWWWWWWWIIIRRRRRRRRFF..FFFFFFFFFFFF",
      "FFBBBBBBBBBF..FFRRIIWWWWIIIWWWWBBWWWWIIIRBBBRBRRFF..FBBBBBBBBBFF",
      "FFBRRRRRRRBE..FFRSIIIWWWIIWWWBBBBBBWWWIIBBBRBBRSFF..EBRRRRRRRBFF",
      "FFBRRRRRRRBE..FFFRRIIIWWIIWWWBBEEBBWWWIIBBRBBRSFFF..EBRRRRRRRBFF",
      "FFBRRRRRRRBE..FFFRSIIIWWIIWWWBBEEBBWWWIIBRBBBSRFFF..EBRRRRRRRBFF",
      "FFBBBBBBBBBE..FFFFRRIIIWIIWWWBBEEBBWWWIIRBBBSRFFFF..EBBBBBBBBBFF",
      "FFFFFFFFFFFF..FFFFFSRIIIIIWWWWBBBBWWWWIIBBBSRFFFFF..FFFFFFFFFFFF",
      "FFFFFFFFFFFF..FFFFFRRSIIIIIWWWWWWWWWWIIIBBSRRFFFFF..FFFFFFFFFFFF",
      "FFFFFFFFFFFF..FFFFFFSRRIIIIIIWWWWWWIIIIBBSRRFFFFFF..FFFFFFFFFFFF",
      "FFFFBBBBBBBB..FFFFFFFFSRRIIIIIIIIIIIIIBRSRFFFFFFFF..BBBBBBBBFFFF",
      "FFFFBRRRRRRR..FFFFFFFFFRSRRIII....IIIRRSRFFFFFFFFF..RRRRRRRBFFFF",
      "FFFFBRRRRRRRRBFFFFFFFFFFFRSRRS....RSRRSFFFFFFFFFFFBRRRRRRRRBFFFF",
      "FFFFBBBBBBBBBBFFFFFFFFFFFFBBRRSSSSRRBBFFFFFFFFFFFFBBBBBBBBBBFFFF",
      "FFFFFFFFFFFFFFFFFFFFFFFFFFBBRRRRRRRRBBFFFFFFFFFFFFFFFFFFFFFFFFFF",
      "FFFFFFFFFFFFFFFFFFFFFFFFF............FFFFFFFFFFFFFFFFFFFFFFFFFFF",
      "FFFBBBBBBBBBBBBFFFFFFFFFF....RSSR....FFFFFFFFFFFFBBBBBBBBBBBBFFF",
      "FFFBRRRRRRRRRRBFFFFFFFFFF....RRRR....FFFFFFFFFFFFBRRRRRRRRRRBFFF",
      "FFFBBBBBBBBBBBBFFFFFFF.......RQQR.........FFFFFFFBBBBBBBBBBBBFFF",
      "FFFFFFFFFFFFFFFFFFFFFF.......RQQR.........FFFFFFFFFFFFFFFFFFFFFF"
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 8
      },
      {
        "col": 62,
        "row": 8
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 5,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      }
    ],
    "initialPickups": [
      {
        "kind": "AMPHIBIOUS",
        "col": 22,
        "row": 40,
        "ttl": null
      },
      {
        "kind": "AMPHIBIOUS",
        "col": 40,
        "row": 40,
        "ttl": null
      }
    ],
    "groundStyle": {
      "id": "stage-11",
      "label": "枯山禅沙",
      "baseColor": "#d6d4cc",
      "accentColor": "#e4e2db",
      "detailColor": "#8e846e",
      "pattern": "zen_gravel",
      "seed": 2011
    }
  },
  {
    "id": "stage-12",
    "name": "12 国际象棋",
    "subtitle": "第 2 章 · 棋盘大理石",
    "chapter": 2,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................................................",
      "................................................................",
      "..FFFFFFIIIIIII..BBBBBBBIIIIII...FFFFFFFIIIIIII..BBBBBBBIIIIII..",
      "..FFFFFFIIIIIII..RRRRRRBIIIIII...FFFFFFFIIIIIII..RRRRRRBIIIIII..",
      "FFBBBBFFIIIIIII..RRRRRRBIISSSSI..FBBBBFFIIIIIII..RRRRRRBIIIIIIII",
      "FFBRRBFFIIIRRII..RRRRRRBIISSSSI..FBRRBFFIIIRRII..RRRRRRBIIIRRIII",
      "FFBBBBFFIIIIIII..RRRRRRBIIIIIII..FBBBBFFIIIIIII..RRRRRRBIIIIIIII",
      "FFFFFFFFIIIIIII..RRRRRRBIIIIIII..FFFFFFFIIIIIII..RRRRRRBIIIIIIII",
      "................................................................",
      "....IIIIFFFFFFF..IIIIIIIBBBBBBB..IIIIIIIFFFFFFF..IIIIIIIBBBB....",
      "IIIIIIIIFFFFFFF..IIIIIIIBRRRRRR..IIIIIIIFFFFFFF..IIIIIIIBRRRRRRB",
      "IIIIIIIIFFBBBBF..IIIIIIIBRRRRRR..IIIIIIIFFBBBBF..IIIIIIIBRRRRRRB",
      "IIIRRIIIFFBRRBF..IIRRIIIBRRRRRR..IIRRIIIFFBRRBF..IIRRIIIBRRRRRRB",
      "IIIIIIIIFFBBBBF..IIIIIIIBRRRRRR..IIIIIIIFFBBBBF..IIIIIIIBRRRRRRB",
      "IIIIIIIIFFFFFFF..IIIIIIIBRRRRRR..IIIIIIIFFFFFFF..IIIIIIIBRRRRRRB",
      "II............................................................BB",
      "BBBBBBBBIIIIIII..FFFFFFFIIIIIII..BBBBBBBIIIIIII..FFFFFFFIIIIIIII",
      "BRRRRRRBIIIIIII..FFFFFFFIIIIIII..RRRRRRBIIIIIII..FFFFFFFIIIIIIII",
      "BRRRRRRBIIIIIII..FBBBBFFIIIIIII..RSSSSRBIIWWWWI..FBBBBFFIIWWWWII",
      "BRRRRRRBIIIRRII..FBRRBFFIIIRRII..RSSSSRBIIWWWWI..FBRRBFFIIWWWWII",
      "BRRRRRRBIIIIIII..FBBBBFFIIIIIII..RSSSSRBIIWWWWI..FBBBBFFIIWWWWII",
      "BRRRRRRBIIIIIII..FFFFFFFIIIIIII..RRRRRRBIIIIIII..FFFFFFFIIIIIIII",
      "BB............................................................II",
      "IIIIIIIIBBBBBBB..IIIIIIIFFFFFFF..IIIIIIIBBBBBBB..IIIIIIIFFFFFFFF",
      "IIIIIIIIBRRRRRR..IIIIIIIFFFFFFF..IIIIIIIBRRRRRR..IIIIIIIFFFFFFFF",
      "IIIIIIIIBRRRRRR..IIEEIIIFFBBBBF..IIIIIIIBRRRRRR..IIIIIIIFFBBBBFF",
      "IIIRRIIIBRRRRRR..IIEEIIIFFBRRBF..IIRRIIIBRRRRRR..IIRRIIIFFBRRBFF",
      "IIIIIIIIBRRRRRR..IIEEIIIFFBBBBF..IIIIIIIBRRRRRR..IIIIIIIFFBBBBFF",
      "IIIIIIIIBRRRRRR..IIIIIIIFFFFFFF..IIIIIIIBRRRRRR..IIIIIIIFFFFFFFF",
      "II............................................................FF",
      "FFFFFFFFIIIIIII..BBBBBBBIIIIIII..FFFFFFFIIIIIII..BBBBBBBIIIIIIII",
      "FFFFFFFFIIIIIII..RRRRRRBIIIIIII..FFFFFFFIIIIIII..RRRRRRBIIIIIIII",
      "FFBBBBFFIIIIIII..RRRRRRBIIIIIII..FBBBBFFIIIIIII..RRRRRRBIIIIIIII",
      "FFBRRBFFIIIRRII..RRRRRRBIIIRRII..FBRRBFFIIIRRII..RRRRRRBIIIRRIII",
      "FFBBBBFFIIIIIII..RRRRRRBIIIIIII..FBBBBFFIIIIIII..RRRRRRBIIIIIIII",
      "FFFFFFFFIIIIIII..RRRRRRBIIBBRRSSSSRRBBFFIIIIIII..RRRRRRBIIIIIIII",
      "FFFFFFFFIIIIIIIIBBBBBBBBIIBBRRRRRRRRBBFFIIIIIIIIBBBBBBBBIIIIIIII",
      "...BBBBBBBBBB..FFFFFFFF..................FFFFFFFF..BBBBBBBBBB...",
      "...BRRRRRRRRB..FFFFFFFF......RSSR........FFFFFFFF..BRRRRRRRRB...",
      "...BRRRRRRRRB..FFFFFFFF......RRRR........FFFFFFFF..BRRRRRRRRB...",
      "...BBBBBBBBBB..FFFFFFFF......RQQR........FFFFFFFF..BBBBBBBBBB...",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 8
      },
      {
        "col": 62,
        "row": 8
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 5,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-12",
      "label": "棋盘大理石",
      "baseColor": "#d9d2c5",
      "accentColor": "#e6e0d5",
      "detailColor": "#8e846e",
      "pattern": "marble_checker",
      "seed": 2027
    }
  },
  {
    "id": "stage-13",
    "name": "13 洋葱嵌套堡",
    "subtitle": "第 2 章 · 青苔圆石",
    "chapter": 2,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................................................",
      "................................................................",
      "..WWWWWWIIIIIIIIIIIIIIIIIIIIII....IIIIIIIIIIIIIIIIIIIIIIWWWWWW..",
      "..WWBBBBBBBBBBBBBBBBBBBBBBBBBB....BBBBBBBBBBBBBBBBBBBBBBBBBBWW..",
      "IWWWBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBWWWI",
      "IWWWBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBWWWI",
      "IWWWBBBBFFFFFFFFFFFFFFFFFFFFFF....FFFFFFFFFFFFFFFFFFFFFFBBBBWWWI",
      "IIIIBBBBFFFFFFFFFFFFFFFFFFFFFF....FFFFFFFFFFFFFFFFFFFFFFBBBBIIII",
      "....BBBBFFFFFFFFFFFFFFFFFFFFFF....FFFFFFFFFFFFFFFFFFFFFFBBBB....",
      "....BBBBFFFFFFFFFFFFFFFFFFFFFF....FFFFFFFFFFFFFFFFFFFFFFBBBB....",
      "IIIIBBBBFFFFFFRRRRRRRRRRRRRRRR....RRRRRRRRRRRRRRRRFFFFFFBBBBIIII",
      "IIIIBBBBFFFFFFRRRRRRRRRRRRRRRRBBBBRRRRRRRRRRRRRRRRFFFFFFBBBBIIII",
      "IIIIBBBBFFFFFFRRRRRRRRRRRRRRRRBBBBRRRRRRRRRRRRRRRRFFFFFFBBBBIIII",
      "IIIIBBBBFBBBFFRRRRIIIIIIIIIIII....IIIIIIIIIIIIRRRRFFBBBFBBBBIIII",
      "IIIIBBBBFBBBFFRRRRIEEIIIIIIIII....IIIIIIIIIEEIRRRRFFBBBFBBBBIIII",
      "IIIIBBBBFBBBFFRRRRIEEIIIIIIIII....IIIIIIIIIEEIRRRRFFBBBFBBBBIIII",
      "IIIIBBBBFBBBFFRRRRIIIIISSSSSSSSSSSSSSSSSSIIIIIRRRRFFBBBFBBBBIIII",
      "IIIIBBBBFBBBFFRRRRIIIIISSSSSSSSSSSSSSSSSSIIIIIRRRRFFBBBFBBBBIIII",
      "IIII.BB........BB..IIIIRRRIIIIEEEEIIIIRRRIIII..BB........BB.IIII",
      "IIII.BB........BB..IIIIRRRIIIIEEEEIIIIRRRIIII..BB........BB.IIII",
      "IIII.BB........BB..IIIIRRRIIIIEEEEIIIIRRRIIII..BB........BB.IIII",
      "IIIIBBBBFBBBFFRRRRIIIIISSSSSSSSSSSSSSSSSSIIIIIRRRRFFBBBFBBBBIIII",
      "IIIIBBBBFBBBFFRRRRIIIIISSSSSSSSSSSSSSSSSSIIIIIRRRRFFBBBFBBBBIIII",
      "IIIIBBBBFBBBFFRRRRIEEIIIIIIIII....IIIIIIIIIEEIRRRRFFBBBFBBBBIIII",
      "IIIIBBBBFBBBFFRRRRIEEIIIIIIIII....IIIIIIIIIEEIRRRRFFBBBFBBBBIIII",
      "IIIIBBBBFFFFFFRRRRIIIIIIIIIIII....IIIIIIIIIIIIRRRRFFFFFFBBBBIIII",
      "IIIIBBBBFFFFFFRRRRRRRRRRRRRRRR....RRRRRRRRRRRRRRRRFFFFFFBBBBIIII",
      "IIIIBBBBFFFFFFRRRRRRRRRRRRRRRRBBBBRRRRRRRRRRRRRRRRFFFFFFBBBBIIII",
      "IIIIBBBBFFFFFFRRRRRRRRRRRRRRRRBBBBRRRRRRRRRRRRRRRRFFFFFFBBBBIIII",
      "IIIIBBBBFFFFFFFFFFFFFFFFFFFFFF....FFFFFFFFFFFFFFFFFFFFFFBBBBIIII",
      "IIIIBBBBFFFFFFFFFFFFFFFFFFFFFF....FFFFFFFFFFFFFFFFFFFFFFBBBBIIII",
      "IWWWBBBBFFFFFFFFFFFFFFFFFFFFFF....FFFFFFFFFFFFFFFFFFFFFFBBBBWWWI",
      "IWWWBBBBFFFFFFFFFFFFFFFFFFFFFF....FFFFFFFFFFFFFFFFFFFFFFBBBBWWWI",
      "IWWWBBBBBBBBBBBBBBBBBBBBBBBBBB....BBBBBBBBBBBBBBBBBBBBBBBBBBWWWI",
      "IWWWBBBBBBBBBBBBBBBBBBBBBBBBBB....BBBBBBBBBBBBBBBBBBBBBBBBBBWWWI",
      "IWWWBBBBBBBBBBBBBBBBBBBBBBBBRRSSSSRRBBBBBBBBBBBBBBBBBBBBBBBBWWWI",
      "IIIIIIIIIIIIIIIIIIIIIIIIIIBBRRRRRRRRBBIIIIIIIIIIIIIIIIIIIIIIIIII",
      "IIBBBBBBBBBBBBIIFFFFFFFII............IIIIFFFFFFFIIBBBBBBBBBBBBII",
      "IIBRRRRRRRRRRBIIFFFFFFFII....RSSR....IIIIFFFFFFFIIBRRRRRRRRRRBII",
      "IIBRRRRRRRRRRBIIFFFFFFFII....RRRR....IIIIFFFFFFFIIBRRRRRRRRRRBII",
      "IIBBBBBBBBBBBBIIFFFFFFFII....RQQR....IIIIFFFFFFFIIBBBBBBBBBBBBII",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 8
      },
      {
        "col": 62,
        "row": 8
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 5,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-13",
      "label": "青苔圆石",
      "baseColor": "#bfc6b0",
      "accentColor": "#d1d7c4",
      "detailColor": "#8e846e",
      "pattern": "cobblestone",
      "seed": 2039
    }
  },
  {
    "id": "stage-14",
    "name": "14 极速冰湖漂移",
    "subtitle": "第 2 章 · 蓝冰湖面",
    "chapter": 2,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................................................",
      "................................................................",
      "................................................................",
      "................................................................",
      "..FFFFFFFF..BBBBBB........SSSS....SSSS........BBBBBB..FFFFFFFF..",
      "..FFFFFFFF..BRRRRB........SSSS....SSSS........BRRRRB..FFFFFFFF..",
      "..FFFFFFFF..BBBBBB............................BBBBBB..FFFFFFFF..",
      "..FFFFFFFF............................................FFFFFFFF..",
      "..FFFFFFFF............................................FFFFFFFF..",
      "..FFFFFFFF..............IIIIIIIIIIIIIIII..............FFFFFFFF..",
      ".....................IIIIIIIIIEEEEIIIIIIIII.....................",
      "...................IIIIIIIIIIIEEEEIIIIIIIIIII...................",
      ".................IIIIIIIIIIIIIIIIIIIIIIIIIIIIII.................",
      "................IIIIIIEEIIIIIIIIIIIIIIIIEEIIIIII................",
      "...............IIIIIIIEEIIIIIIIIIIIIIIIIEEIIIIIII...............",
      "...............IIIIIIIEEIIIIIIIIIIIIIIIIEEIIIIIII...............",
      "..............IIIIIIIIIIIIIIIIIWWIIIIIIIIIIIIIIIII..............",
      "....BBBBB.....IIIIIIIIIIIIIIIWWWWWWIIIIIIIIIIIIIII.....BBBBB....",
      "....BRRRB..SS.IIIIIIIIIIIIIIWWWWWWWWIIIIIIIIIIIIII.SS..BRRRB....",
      "....BRRRB..SS.IIIIIIIIIIIIIIWWWWWWWWIIIIIIIIIIIIII.SS..BRRRB....",
      "....BBBBB.....IIIIIIIIIIIIIIIWWWWWWIIIIIIIIIIIIIII.....BBBBB....",
      "..............IIIIIIIIEEIIIIIIIWWIIIIIIIEEIIIIIIII..............",
      "...............IIIIIIIEEIIIIIIIIIIIIIIIIEEIIIIIII...............",
      "...............IIIIIIIEEIIIIIIIIIIIIIIIIEEIIIIIII...............",
      "................IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII................",
      ".................IIIIIIIIIIIIIIIIIIIIIIIIIIIIII.................",
      "...................IIIIIIIIIIIEEEEIIIIIIIIIII...................",
      ".....................IIIIIIIIIEEEEIIIIIIIII.....................",
      "..FFFFFFFFF.............IIIIIIIIIIIIIIII.............FFFFFFFFF..",
      "..FFFFFFFFF..........................................FFFFFFFFF..",
      "..FFFFFFFFF..........................................FFFFFFFFF..",
      "..FFFFFFFFF...BBBBBBB......................BBBBBBB...FFFFFFFFF..",
      "..FFFFFFFFF...BRRRRRB.......RRRRRRRR.......BRRRRRB...FFFFFFFFF..",
      "..FFFFFFFFF...BBBBBBB.......RRRRRRRR.......BBBBBBB...FFFFFFFFF..",
      "................................................................",
      "..........................BBRRSSSSRRBB..........................",
      "..........................BBRRRRRRRRBB..........................",
      "................................................................",
      ".............................RSSR...............................",
      ".............................RRRR...............................",
      ".............................RQQR...............................",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 10
      },
      {
        "col": 62,
        "row": 10
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 5,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-14",
      "label": "蓝冰湖面",
      "baseColor": "#bed4e2",
      "accentColor": "#d5e6f0",
      "detailColor": "#8e846e",
      "pattern": "glacier_frost",
      "seed": 2053
    }
  },
  {
    "id": "stage-15",
    "name": "15 九曲红砖迷宫",
    "subtitle": "第 2 章 · 河滩鹅卵",
    "chapter": 2,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................BB..............................",
      "................................BB..............................",
      "BB..BBBBRRBBBBBBBBBBBB..RRBBRR..RR..BBBBBBBBBBBBBBBBBB..BBBBBB..",
      "BB..BBBBRRBBBBBBBBBBBB..RRBBRR..RR..BBBBBBBBBBBBBBBBBB..BBBBBB..",
      "BB..BB..............BB..BB......BB..BB..................BB......",
      "BB..BB..............BB..BB......BB..BB..................BB......",
      "BB..BBBBRRBBRRBBBB..BB..BBBBRRBBBB..BB..BBBBRRBBRRBBBBBBBB..BBBB",
      "BB..BBBBRRBBRRBBBB..BB..BBBBRRBBBB..BB..BBBBRRBBRRBBBBBBBB..BBBB",
      "....................BB..............BB..BB..........BB......BB..",
      "....................BB..............BB..BB..........BB......BB..",
      "BBBBBBBBRR..RRBBBBBBRRBBBBBBSSSSSSBBBB..RRBBRRBBRR..BB..RRBBBB..",
      "BBBBBBBBRR..RRBBBBBBRRBBBBBBSSSSSSBBBB..RRBBRRBBRR..BB..RRBBBB..",
      "BB..........BB..........................BB......BB..BB..BB......",
      "BB..........BB..........................BB......BB..BB..BB......",
      "BBBBRRBBBBBBBB..BBBBRRBBBBBBBBBBBBBBBB..BB..BB..BB..RR..BBBBBB..",
      "BBBBRRBBBBBBBB..SSBBRRBBBBBBBBBBBBBBBB..BB..SS..BB..RR..BBBBBB..",
      "............BB..SS..........BB..........BB..SS..BB..............",
      "............BB..SS..........BB..........BB..SS..BB..............",
      "BB..BBBBBB..BB..SS..BBBBBBBBBB..BBBBBBBBRR..SS..BBBBBBBBRRBBBB..",
      "BB..BBBBBB..BB..RR..BBBBBBBBBB..BBBBBBBBRR..BB..BBBBBBBBRRBBBB..",
      "BB..BB..........BB......................BB..BB..........BB......",
      "BB..BB..........BB......................BB..BB..........BB......",
      "BB..BBBBBBBBRRBBBBBBBBBBBBBBBSSSSRBBBB..BB..RRBBBBBBBB..BB..BBBB",
      "BB..BBBBBBBBRRBBBBBBBBBBBBBBBSSSSRBBBB..BB..RRBBBBBBBB..BB..BBBB",
      "BB..BB..............................BB..BB..BB......BB..BB..BB..",
      "BB..BB..............................BB..BB..BB......BB..BB..BB..",
      "BB..RR..BBBBBBBBBBBBRRBBBBBBBB..BB..BBBBRR..BBBBBB..BB..BB..BB..",
      "BB..RR..BBBBBBBBBBBBRRBBBBBBBB..BB..BBBBRR..BBBBBB..BB..BB..BB..",
      "....BB......BB..................BB..................BB..BB......",
      "....BB......BB..................BB..................BB..BB......",
      "BB..RR..BB..RR..RRBBBB..BBBBRRBBBBBBBBBBBBBBBBBBBBBBRR..BBBBBBBB",
      "BB..RR..BB..RR..RRBBBB..BBBBRRBBBBBBBBBBBBBBBBBBBBBBRR..BBBBBBBB",
      "BB..BB..BB......BB..BB..BB..........................BB..........",
      "BB..BB..BB......BB..BB..BB..........................BB..........",
      "BB..BB..BB..BBBBBB..RR..BB..SSSSSSBBBBBBRRBBBBBBBB..RRBBBB..BB..",
      "BB..BB..BB..BBBBBB..RR..BB..SSSSSSBBBBBBRRBBBBBBBB..RRBBBB..BB..",
      "........BB..........BB..BB..........BB..........BB......BB..BB..",
      "........BB..........BB..BB..........BB..........BB......BB..BB..",
      "BB..RRBBRRBBRRBBBBBBBB..BB...RSSR...RR..BBBBRR..RRBBBB..BBBBBB..",
      "BB..RRBBRRBBRRBBBBBBBB..BB...RRRR...RR..BBBBRR..RRBBBB..BBBBBB..",
      "BB......................BB...RQQR...BB......BB..................",
      "BB......................BB...RQQR...BB......BB.................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 8
      },
      {
        "col": 62,
        "row": 8
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 5,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-15",
      "label": "河滩鹅卵",
      "baseColor": "#c5cbb8",
      "accentColor": "#d6dbc9",
      "detailColor": "#8e846e",
      "pattern": "river_pebbles",
      "seed": 2069
    }
  },
  {
    "id": "stage-16",
    "name": "16 锯齿堑壕战",
    "subtitle": "第 2 章 · 堑壕泥板",
    "chapter": 2,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................................................",
      "................................................................",
      "..IIIIIIIIIIIIIIIIIIIIIIIIIIII..IIIIIIIIIIIIIIIIIIIIIIIIIIIIII..",
      "..IIIIIIIIIIIIIIIIIIIIIIIIIIII..IIIIIIIIIIIIIIIIIIIIIIIIIIIIII..",
      "IBIIIIIIIIII..IBBBIIIIIIIIII..IBBBII..IIIIIIIIIBBBII..IIIIIIIIII",
      "IRBBIIIIIIII..BEERBBIIIIIIII..BRRRBB..IIIIIIIBBEERBB..IIIIIIIBBI",
      "IRRRBIIIIIII..REERRRBIIIIIII..RRRRRR..IIIIIIBRREERRR..IIIIIIBRRI",
      "IBRRRBBIIIBB..RBBBRRRBBIIIBB..RBBBRR..BIIIBBRRRBBBRR..BIIIBBRRRI",
      "IIBBRRRSSSRR..BIIIBBRRRSSSRR..BIIIBB..RSSSRRRBBIIIBB..RSSSRRRBBI",
      "IIIIBRRSSSRR..IIIIIIBRRSSSRR..IIIIII..RSSSRRBIIIIIII..RSSSRRBIII",
      "....IBBRRRBB..IIIIIIIBBRRRBB..IIIIII..BRRRBBIIIIIIII..BRRRBB....",
      "....IIIBBBII..IIIIIIIIIBBBII..IIIIII..IBBBIIIIIIIIII..IBBBII....",
      "IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII",
      "FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF",
      "FBFFFFFFFFFF..FBBBFFFFFFFFFF..FBBBFF..FFFFFFFFFBBBFF..FFFFFFFFFF",
      "FRBBFFFFFFFF..BEERBBFFFFFFFF..BRRRBB..FFFFFFFBBEERBB..FFFFFFFBBF",
      "FRRRBFFFFFFF..REERRRBFFFFFFF..RRRRRR..FFFFFFBRREERRR..FFFFFFBRRF",
      "FBRRRBBFFFBB..RBBBRRRBBFFFBB..RBBBRR..BFFFBBRRRBBBRR..BFFFBBRRRF",
      "FWBBRRRSSSRR..BWWWBBRRRSSSRR..BWWWBB..RSSSRRRBBWWWBB..RSSSRRRBBF",
      "FWWFBRRSSSRR..WWWWWFBRRSSSRR..WWWWWF..RSSSRRBFWWWWWF..RSSSRRBFWF",
      "FFWFFBBRRRBB..WFFFWFFBBRRRBB..WFFFWF..BRRRBBFFWFFFWF..BRRRBBFFWF",
      "FFFFFFFBBBFF..FFFFFFFFFBBBFF..FFFFFF..FBBBFFFFFFFFFF..FBBBFFFFFF",
      "FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF",
      "FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF",
      "IBIIIIIIIIII..IBBBIIIIIIIIII..IBBBII..IIIIIIIIIBBBII..IIIIIIIIII",
      "IRBBIIIIIIII..BEERBBIIIIIIII..BRRRBB..IIIIIIIBBEERBB..IIIIIIIBBI",
      "IRRRBIIIIIII..REERRRBIIIIIII..RRRRRR..IIIIIIBRREERRR..IIIIIIBRRI",
      "IBRRRBBIIIBB..RBBBRRRBBIIIBB..RBBBRR..BIIIBBRRRBBBRR..BIIIBBRRRI",
      "IIBBRRRSSSRR..BIIIBBRRRSSSRR..BIIIBB..RSSSRRRBBIIIBB..RSSSRRRBBI",
      "IIIIBRRSSSRR..IIIIIIBRRSSSRR..IIIIII..RSSSRRBIIIIIII..RSSSRRBIII",
      "IIIIIBBRRRBB..IIIIIIIBBRRRBB..IIIIII..BRRRBBIIIIIIII..BRRRBBIIII",
      "IIIIIIIBBBII..IIIIIIIIIBBBII..IIIIII..IBBBIIIIIIIIII..IBBBIIIIII",
      "IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII",
      "IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII",
      "IIIIIIIIIIIIIIIIIBBBBBBBIIIIIIIIIIIIIIIIBBBBBBBIIIIIIIIIIIIIIIII",
      "IFFBBBBBBBBBBBFFFBRRRRRBIIBBRRSSSSRRBBIIBRRRRRBFFFBBBBBBBBBBBFFI",
      ".FFBRRRRRRRRRBFFFBBBBBBB..BBRRRRRRRRBB..BBBBBBBFFFBRRRRRRRRRBFF.",
      ".FFBBBBBBBBBBBFFF..............................FFFBBBBBBBBBBBFF.",
      ".FFFFFFFFFFFFFFFF............RSSR..............FFFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFFFF............RRRR..............FFFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFFFF............RQQR..............FFFFFFFFFFFFFFFF.",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 10
      },
      {
        "col": 62,
        "row": 10
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 5,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-16",
      "label": "堑壕泥板",
      "baseColor": "#c4b79b",
      "accentColor": "#d4c8af",
      "detailColor": "#8e846e",
      "pattern": "mud_trench",
      "seed": 2081
    }
  },
  {
    "id": "stage-17",
    "name": "17 丛林迷城",
    "subtitle": "第 2 章 · 苔藓林地",
    "chapter": 2,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................................................",
      "................................................................",
      "..FFFFFFFFFFFFFFFFFFFFFFFFFFFF....FFFFFFFFFFFFFFFFFFFFFFFFFFFF..",
      "..FFFBBBBBBBBBFFFFBBBBBBBBBFFF....FFFBBBBBBBBBFFFFBBBBBBBBBFFF..",
      "FFFFFBRRRRRRRBFFFFBRRRRRRRBFFF....FFFBRRRRRRRBFFFFBRRRRRRRBFFFFF",
      "FFFFFBBBBBBBBBFFFFBBBBBBBBBFBBBBBBBBFBBBBBBBBBFFFFBBBBBBBBBFFFFF",
      "FFFFFFIIIIFFFFF..FFFFFFFFFFFBRRRRRRBFFFFFFFFFFF..FFFFFIIIIFFFFFF",
      "FFFFFFIIIIFFFFF..FFFFFFFFFFFBBBBBBBBFFFFFFFFFFF..FFFFFIIIIFFFFFF",
      ".....FIIIIFFFFF..FFFFFFFFFFFFFFFFFFFFFFFFFFFFFF..FFFFFIIIIF.....",
      ".....FFFFFFBBBB..BBBBBFFFFFFFFFFFFFFFFFFFFBBBBB..BBBBFFFFFF.....",
      "FFFBBBBFFFFBRRR..RRRRBFFFFFFFFFFFFFFFFFFFFBRRRR..RRRBFFFFBBBBFFF",
      "FFFBRRBFFFFBBBB..BBBBBFFFBBBBBBBBBBBBBBFFFBBBBB..BBBBFFFFBRRBFFF",
      "FFFBRRBFFFFFFFF..FFFFFFFFBRRRRRRRRRRRRBFFFFFFFF..FFFFFFFFBRRBFFF",
      "FFFBRRBFFFFFFFF..FFFFFFFFBBBBBBBBBBBBBBFFFFFFFF..FFFFFFFFBRRBFFF",
      "FFFBRRBFFFFFFFF..FFFFFWWWFFFFFFFFFFFFFFWWWFFFFF..FFFFFFFFBRRBFFF",
      "FFFBRRBFFFBBBBF..FFFFFWWWFFFFFWWWWFFFFFWWWFFFFF..FBBBBFFFBRRBFFF",
      "FFFBRRBFFFBRRBF..FFFFFWWWFFFFFWWWWFFFFFWWWFFFFF..FBRRBFFFBRRBFFF",
      "FFFBRRBFFFBRRBF..FBBBBBBBBBFFFWWWWFFFBBBBBBBBBF..FBRRBFFFBRRBFFF",
      "FFFBBBBFFFBRRBF..FBRRRRRRRBFFFFFFFFFFBRRRRRRRBF..FBRRBFFFBBBBFFF",
      "FFFFFFFFFFBRRBF..FBBBBBBBBBFBBBBBBBBFBBBBBBBBBF..FBRRBFFFFFFFFFF",
      "FFFFFFSSSFBRRBF..FFFFFFFFFFFBRRRRRRBFFFFFFFFFFF..FBRRBFSSSFFFFFF",
      "FFFFFFSSSFBRRBE..FFFFFFFFFFFBRRRRRRBFFFFFFFFFFF..EBRRBFSSSFFFFFF",
      "FFFFFFFFFFBRRBE..FFFFFFFFFFFBBBBBBBBFFFFFFFFFFF..EBRRBFFFFFFFFFF",
      "FFFBBBBBFFBRRBF..FFFFFFFFFFFFFFFFFFFFFFFFFFFFFF..FBRRBFFBBBBBFFF",
      "FFFBRRRBFFBBBBF..BBBBBBBBFFFFFFFFFFFFFFBBBBBBBB..FBBBBFFBRRRBFFF",
      "FFFBRRRBFFFFFFF..BRRRRRRBFFFFFFFFFFFFFFBRRRRRRB..FFFFFFFBRRRBFFF",
      "FFFBRRRBFFFFFFF..BBBBBBBBFFFFFFFFFFFFFFBBBBBBBB..FFFFFFFBRRRBFFF",
      "FFFBRRRBFFFFFFF..FFFFFFFFFBBBBBBBBBBBBFFFFFFFFF..FFFFFFFBRRRBFFF",
      "FFFBRRRBFFFFFFF..FFFFFIIIFBRRRRRRRRRRBFIIIFFFFF..FFFFFFFBRRRBFFF",
      "FFFBRRRBFFFBBBB..BBBBFIIIFBBBBBBBBBBBBFIIIFBBBB..BBBBFFFBRRRBFFF",
      "FFFBBBBBFFFBRRRRRRRRBFIIIFFFFFFFFFFFFFFIIIFBRRRRRRRRBFFFBBBBBFFF",
      "FFFFFFFFFFFBBBBBBBBBBFFFFFFFFFFFFFFFFFFFFFFBBBBBBBBBBFFFFFFFFFFF",
      "FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF",
      "FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF",
      "FFFFFFFFFFFFFFFFFBBBBBBBFFFFFFFFFFFFFFFFBBBBBBBFFFFFFFFFFFFFFFFF",
      "FFFBBBBBBBBBBBFFFBRRRRRBFFBBRRSSSSRRBBFFBRRRRRBFFFBBBBBBBBBBBFFF",
      "FFFBRRRRRRRRRBFFFBBBBBBBFFBBRRRRRRRRBBFFBBBBBBBFFFBRRRRRRRRRBFFF",
      "FFFBBBBBBBBBBBFFFFFFFFFFF............FFFFFFFFFFFFFBBBBBBBBBBBFFF",
      "FFFFFFFFFFFFFFFFFFFFFFFFF....RSSR....FFFFFFFFFFFFFFFFFFFFFFFFFFF",
      "FF......................F....RRRR....FFF......................FF",
      "FF......................F....RQQR....FFF......................FF",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 8
      },
      {
        "col": 62,
        "row": 8
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 5,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-17",
      "label": "苔藓林地",
      "baseColor": "#b8caa4",
      "accentColor": "#cad9b8",
      "detailColor": "#8e846e",
      "pattern": "moss_soil",
      "seed": 2099
    }
  },
  {
    "id": "stage-18",
    "name": "18 三叉能源谷",
    "subtitle": "第 2 章 · 峡谷岩层",
    "chapter": 2,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................................................",
      "................................................................",
      "....................EE....................EEFFFFFFFFFFFFFFFFFF..",
      "....................EEIIIIIIII..IIIIIIIIIIEEFFFFFFFFFFFFFFFFFF..",
      "WWIIIIIIWWWWWWWWWWWWEEIIIIIIIIIIIIIIIIIIIIEEFFFBBBBBBBBFFFFFFFFF",
      "WWIIIIIIWWWWWWWWWWWWEEIISSSSSSIIIISSSSSSIIEEFFFBRRRRRRBFFFFFFFFF",
      "WWIBBBBBWWWWWWWWWWWWBBIISSSSSSIIIISSSSSSIIBBFFFBRRRRRRBFFFFFFFFF",
      "WWIBRRRBWWWWWWWWWWWWBBIISSSSSSIIIISSSSSSIIBBFFFBBBBBBBBFFFFFFFFF",
      "....RRRBWWWWWWWWWWWWBBIIIIIIIIIIIIIIIIIIIIBBFFFFFFFFFFFFFFFF....",
      "....BBBBWWWWWWWWWWWWEEIIIIIIIIIIIIIIIIIIIIEEFFFFFFFFFFFFFFFF....",
      "WWIIIIIIIIIIIIIIIIIWEEIIIIBBBBBBBBBBBBIIIIEEFFFFFFFFFFFFFFFFFFFF",
      "WWIIIIIIIIBBBBBBBIIWEEIIIIBRRRRRRRRRRBIIIIEEFFFFFFFFFFFBBBBBBBFF",
      "WWIIIIIIIIBRRRRRBIIWEE..IIBRRRRRRRRRRBII..EEFFFFFFFFFFFBRRRRRBFF",
      "WWIIIIIIIIBBBBBBBIIWEE..IIBBBBBBBBBBBBII..EEFFFFFFFFFFFBRRRRRBFF",
      "WWIIIIIIIIIIIIIIIIIWEE..IIIIIIIIIIIIIIII..EEFFBBBBBBBFFBRRRRRBFF",
      "WWIIIIIIWWWWWWWWWWWWBB..IIIIIIIIIIIIIIII..BBFFBRRRRRBFFBBBBBBBFF",
      "WWIIIIIIWWWWWWWWWWWWBB..SSSSIIIIIIIISSSS..BBFFBRRRRRBFFFFFFFFFFF",
      "WWIIIIIIWWWWWWWWWWWWBB..SSSSIRRRRRRISSSS..BBFFBRRRRRBFFFFFFFFFFF",
      "WWIBBBBBBWWWWWWWWWWWEE..SSSSIRRRRRRISSSS..EEFFBBBBBBBFFFFFFFFFFF",
      "WWIBRRRRBWWWWWWWWWWWEE..IIIIIRRRRRRIIIII..EEFFFFFFFFFFFFFFFFFFFF",
      "WWIBRRRRBWWWWWWWWWWWEE..IIIIIIIIIIIIIIII..EEFFFFFFFFFFFFFFFFFFFF",
      "WWIBBBBBBWWWWWWWWWWWEE..IIIIIIIIIIIIIIII..EEFFFFFFFFBBBBBBBBBFFF",
      "WWIIIIIIIIIIIIIIIIIWEE..BBBBBBBIIBBBBBBB..EEFFFFFFFFBRRRRRRRBFFF",
      "WWIIIIIIIIBBBBBBBIIWEE..BRRRRRBIIBRRRRRB..EEFFFFFFFFBRRRRRRRBFFF",
      "WWIIIIIIIIBRRRRRBIIWBB..BRRRRRBIIBRRRRRB..BBFFFFFFFFBBBBBBBBBFFF",
      "WWIIIIIIIIBRRRRRBIIWBB..BBBBBBBIIBBBBBBB..BBFFFFFFFFFFFFFFFFFFFF",
      "WWIIIIIIIIBBBBBBBIIWBB..IIIIIIIIIIIIIIII..BBFFFFFFFFFFFFFFFFFFFF",
      "WWIIIIIIIIIIIIIIIIIWEE..IIIIIIIIIIIIIIII..EEFFBBBBBBBBFFFFFFFFFF",
      "WWIIIIIIWWWWWWWWWWWWEE..IIISSS....SSSIII..EEFFBRRRRRRBFFFFFFFFFF",
      "WWIIIIIIWWWWWWWWWWWWEE..IIISSSRRRRSSSIII..EEFFBRRRRRRBFFFFFFFFFF",
      "WWISSSSSSWWWWWWWWWWWEE..IIISSS....SSSIII..EEFFBBBBBBBBFFFFFFFFFF",
      "WWISSSSSSWWWIIIIIIIIEE..IIIIIIIIIIIIIIII..EEFFFFFFFFFFFFFFFFFFFF",
      "WWISSSSSSWWWIIIIIIIIBBIIIIIIIIIIIIIIIIIIIIBBFFFFFFFFFFBBBBBBBBFF",
      "WWIIIIIIWWWWIIIIIIIIBBIIIIIIIIIIIIIIIIIIIIBBFFFFFFFFFFBRRRRRRBFF",
      "WWWWWWWWWWWWIIIIIIIIBB....................BBFFFFFFFFFFBRRRRRRBFF",
      "WWWWWWWWWWWWIIIIIIIIEE....BBRRSSSSRRBB....EEFFFFFFFFFFBBBBBBBBFF",
      "..........................BBRRRRRRRRBB......FFFFFFFFFFFFFFFFFFFF",
      "..BBBBBBBBBBBBB.............................FFFBBBBBBBBBBBBFFFFF",
      "..BRRRRRRRRRRRB..............RSSR...........FFFBRRRRRRRRRRBFFFFF",
      "..BBBBBBBBBBBBB..............RRRR...........FFFBBBBBBBBBBBBFFFFF",
      ".............................RQQR...........FFFFFFFFFFFFFFFFFFFF",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 8
      },
      {
        "col": 62,
        "row": 8
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 5,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      }
    ],
    "initialPickups": [
      {
        "kind": "AMPHIBIOUS",
        "col": 22,
        "row": 40,
        "ttl": null
      },
      {
        "kind": "AMPHIBIOUS",
        "col": 40,
        "row": 40,
        "ttl": null
      }
    ],
    "groundStyle": {
      "id": "stage-18",
      "label": "峡谷岩层",
      "baseColor": "#c8c2b4",
      "accentColor": "#d8d2c6",
      "detailColor": "#8e846e",
      "pattern": "canyon_strata",
      "seed": 2113
    }
  },
  {
    "id": "stage-19",
    "name": "19 红心要塞",
    "subtitle": "第 2 章 · 玫瑰镶嵌",
    "chapter": 2,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................................................",
      "..............IIIIWWWWWWWWWWWI..IIIWWWWWWWWWWWIIII..............",
      "..FFFFFFFFFFFIIIWWWWWWWWWWWWWW....WWWWWWWWWWWWWWIIIFFFFFFFFFFF..",
      "..BBBBBBBBBFFIIWWWWWWBBBBBBBWW....WWBBBBBBBWWWWWWIIFFBBBBBBBBB..",
      "FFBRRRRRRR..IIIWWWWBBBBBBBBBBB....BBBBBBBBBBBWWWWIII..RRRRRRRBFF",
      "FFBRRRRRRR..IIWWWWBBBBBBBBBBBB....BBBBBBBBBBBBWWWWII..RRRRRRRBFF",
      "FFBBBBBBBB..IIWWWBBBBBBBBRRRBB....BBRRRBBBBBBBBWWWII..BBBBBBBBFF",
      "FFFFFFFFFF..IWWWWBBBBBRRRRRRRR....RRRRRRRRBBBBBWWWWI..FFFFFFFFFF",
      "....FFFFFF..IWWWBBBBBRRRRRRRRR....RRRRRRRRRBBBBBWWWI..FFFFFF....",
      "....FFFFFF..IWWWBBBBRRRRRRRRRR....RRRRRRRRRRBBBBWWWI..FFFFFF....",
      "FFFFFFFFFF..IWWWBBBBRRRRRIIIII....IIIIIRRRRRBBBBWWWI..FFFFFFFFFF",
      "FFFFFFFFFF..IWWWBBBBRRRRIIIIIIBBBBIIIIIIRRRRBBBBWWWI..FFFFFFFFFF",
      "FFFFFFFFFF..IWWWBBBRRRRIIIIIIIBBBBIIIIIIIRRRRBBBWWWI..FFFFFFFFFF",
      "FFFFFFFFFF..IWWWBBBRRRRIIIIIIIIIIIIIIIIIIRRRRBBBWWWI..FFFFFFFFFF",
      "FFBBBBBBBF..IIWWBBBRRRRIIIIIIEEIIEEIIIIIIRRRRBBBWWII..FBBBBBBBFF",
      "FFBRRRRRBF..IIWWBBBBRRRIIIIIEEEEEEEEIIIIIRRRBBBBWWII..FBRRRRRBFF",
      "FFBRRRRRBF..F....BB.RRRIIISSEEEEEEEESSIIIRRR.BB....F..FBRRRRRBFF",
      "FFBRRRRRBF..F....BB.RRRRIISSEEEEEEEESSIIRRRR.BB....F..FBRRRRRBFF",
      "FFBBBBBBBF..F....BB.BRRRIISSEEEEEEEESSIIRRRB.BB....F..FBBBBBBBFF",
      "FFFFFFFFFF..FFIIWWBBBBRRRIIIIEEEEEEIIIIRRRBBBBWWIIFF..FFFFFFFFFF",
      "FFFFFFFFFF..FFFIIWWBBBRRRIIIIIEEEEIIIIIRRRBBBWWIIFFF..FFFFFFFFFF",
      "FFFFFFFFFF..FFFFIWWWBBBRRRIIIIIEEIIIIIRRRBBBWWWIFFFF..FFFFFFFFFF",
      "FFFFFFFFFF..FFFFIIWWWBBBRRRRIIIIIIIIRRRRBBBWWWIIFFFF..FFFFFFFFFF",
      "FFFFFFFFFF..FFFFFIIWWWBBBRRRRIIIIIIRRRRBBBWWWIIFFFFF..FFFFFFFFFF",
      "FFFFFFFFFF..FFFFFFIIWWWBBBBRRRRIIRRRRBBBBWWWIIFFFFFF..FFFFFFFFFF",
      "FFFFFFFFFF..FFFFFFFIIWWWBBBBRRRRRRRRBBBBWWWIIFFFFFFF..FFFFFFFFFF",
      "FFBBBBBBBB..FFFFFFFFIIWWWBBBBBBBBBBBBBBWWWIIFFFFFFFF..BBBBBBBBFF",
      "FFBRRRRRRR..FFFFFFFFFFIIWWWBBBBBBBBBBWWWIIFFFFFFFFFF..RRRRRRRBFF",
      "FFBRRRRRRR..FFFFFFFFFFFIIWWWWB....BWWWWIIFFFFFFFFFFF..RRRRRRRBFF",
      "FFBRRRRRRR..FFFFFFFFFFFFIIIWWW....WWWIIIFFFFFFFFFFFF..RRRRRRRBFF",
      "FFBBBBBBBB..FFFFFFFFFFFFFFIIWW....WWIIFFFFFFFFFFFFFF..BBBBBBBBFF",
      "FFFFFFFFFF..FFFFFFFFFFFFFFFIII....IIIFFFFFFFFFFFFFFF..FFFFFFFFFF",
      "FFFFFFFFFF..FFFFFFFFFFFFFFFFFI....IFFFFFFFFFFFFFFFFF..FFFFFFFFFF",
      "FFFFFFFFFF..FFFFFFFFFFFFFFFFFF....FFFFFFFFFFFFFFFFFF..FFFFFFFFFF",
      "FFFFFFFFFFFFFFFFFFFFFFFFFFFFFF....FFFFFFFFFFFFFFFFFFFFFFFFFFFFFF",
      "FFFBBBBBBBBBBBBFFFFFFFFFFFBBRRSSSSRRBBFFFFFFFFFFFBBBBBBBBBBBBFFF",
      "FFFBRRRRRRRRRRBFFFFFFFFFFFBBRRRRRRRRBBFFFFFFFFFFFBRRRRRRRRRRBFFF",
      "FFFBRRRRRRRRRRBFFFFFFFFFF............FFFFFFFFFFFFBRRRRRRRRRRBFFF",
      "FFFBBBBBBBBBBBBFFFFFFFFFF....RSSR....FFFFFFFFFFFFBBBBBBBBBBBBFFF",
      ".............................RRRR....FF.........................",
      ".............................RQQR...............................",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 8
      },
      {
        "col": 62,
        "row": 8
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 5,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      }
    ],
    "initialPickups": [
      {
        "kind": "AMPHIBIOUS",
        "col": 22,
        "row": 40,
        "ttl": null
      },
      {
        "kind": "AMPHIBIOUS",
        "col": 40,
        "row": 40,
        "ttl": null
      }
    ],
    "groundStyle": {
      "id": "stage-19",
      "label": "玫瑰镶嵌",
      "baseColor": "#dbc7c4",
      "accentColor": "#e9d9d6",
      "detailColor": "#8e846e",
      "pattern": "mosaic_sand",
      "seed": 2129
    }
  },
  {
    "id": "stage-20",
    "name": "20 烈焰骷髅堡",
    "subtitle": "第 2 章 · 火山凝灰",
    "chapter": 2,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................................................",
      "................................................................",
      "..FFFFFFFFFFFFFFFFFFFFFFFFFFFF....FFFFFFFFFFFFFFFFFFFFFFFFFFFF..",
      "..BBBBBBBBBFFFFFFFFFFFFFFFFFFF....FFFFFFFFFFFFFFFFFFFBBBBBBBBB..",
      "FFBRRRRRRRBFFFFFFFFFFFFFBBBBBB....BBBBBBFFFFFFFFFFFFFBRRRRRRRBFF",
      "FFBRRRRRRRBFFFFFFFFFFFBBBBBBRR....RRBBBBBBFFFFFFFFFFFBRRRRRRRBFF",
      "....RRRRRRBFFFFFFFFFBBBBRRRRRR....RRRRRRBBBBFFFFFFFFFBRRRRRR....",
      "....BBBBBBBFFFFFFFBBBBRRSSSSSSSSSSSSSSSSRRBBBBFFFFFFFBBBBBBB....",
      "FFFFFFFFFFFFFFFFFBBBRRRRSSSSSSSSSSSSSSSSRRRRBBBFFFFFFFFFFFFFFFFF",
      "FFFFFFFFFFFFFFFFBBBRRRRRRRRRRRRRRRRRRRRRRRRRRBBBFFFFFFFFFFFFFFFF",
      "FFFFFFFFFIIII..FBBRRRRRRRRRRRRRRRRRRRRRRRRRRRRBBF..IIIIFFFFFFFFF",
      "FFFFFFFFFIIII..BBRRRIIIIIIIRRRRRRRRRRIIIIIIIRRRBB..IIIIFFFFFFFFF",
      "FWWWWWWWWIIII..BBRRRIEEEEEIRRRRRRRRRRIEEEEEIRRRBB..IIIIWWWWWWWWF",
      "FWWWWWWWWIIII..BBRRRIEEIIEIRRRRRRRRRRIEIIEEIRRRBB..IIIIWWWWWWWWF",
      "FWWWWWWWWIIII..BBRRRIEEIIEIRRRRRRRRRRIEIIEEIRRRBB..IIIIWWWWWWWWF",
      "FWWWWWWWWIIII....RRRIEEEEEIRRRRRRRRRRIEEEEEIRRR....IIIIWWWWWWWWF",
      "FWWWWWWWWIIII....RRRIIIIIIIRRRRRRRRRRIIIIIIIRRR....IIIIWWWWWWWWF",
      "FWWWWWWWWIIII....BRRRRRRRRRRRRRRRRRRRRRRRRRRRRB....IIIIWWWWWWWWF",
      "FWWWWWWWWIIII..FBBRRRRRRRRRRRRWWWWRRRRRRRRRRRRBBF..IIIIWWWWWWWWF",
      "FWWWWWWWWIIII..FBSSSRRRRRRRRRRWWWWRRRRRRRRRRSSSBF..IIIIWWWWWWWWF",
      "FWWWWWWWWIIII..FBSSSRRRRRRRRRWWWWWWRRRRRRRRRSSSBF..IIIIWWWWWWWWF",
      "FWWWWWWWWIIII..FBSSSRRRRRRRRRWWWWWWRRRRRRRRRSSSBF..IIIIWWWWWWWWF",
      "FWWWWWWWWIIII..FBBRRRRRRRRRRRWWWWWWRRRRRRRRRRRBBF..IIIIWWWWWWWWF",
      "FWWWWWWWWIIII..FBBBBBBRRRRRRRRRRRRRRRRRRRRBBBBBBF..IIIIWWWWWWWWF",
      "FFFFFFFFFIIII..FFFFFBBRRRRRRRRRRRRRRRRRRRRBBFFFFF..IIIIFFFFFFFFF",
      "FFFFFFFFFIIII..FFFFFBBRRRRRRRRRRRRRRRRRRRRBBFFFFF..IIIIFFFFFFFFF",
      "FFBBBBBBBBBBF..FFFFFBFIIFFIIFFIIFFIIFFIIFFFBFFFFF..FBBBBBBBBBBFF",
      "FFBRRRRRRRRBF..FFFFFBFIIFFIIFFIIFFIIFFIIFFFBFFFFF..FBRRRRRRRRBFF",
      "FFBRRRRRRRRBF..FFFFFBFIIFFIIFFIIFFIIFFIIFFFBFFFFF..FBRRRRRRRRBFF",
      "FFBRRRRRRRRBF..FFFFFBFIIFFIIFFIIFFIIFFIIFFFBFFFFF..FBRRRRRRRRBFF",
      "FFBBBBBBBBBBF..FFFFFBFIIFFIIFFIIFFIIFFIIFFFBFFFFF..FBBBBBBBBBBFF",
      "FFFFFFFFFFFFF..FFFFFBFFFFFFFFFFFFFFFFFFFFFFBFFFFF..FFFFFFFFFFFFF",
      "FFFFFFFFFFFFFFFFFFFFBBBBBBBBB......BBBBBBBBBFFFFFFFFFFFFFFFFFFFF",
      "FFFFFFFFFFFFFFFFFFFFFFFFFFFFF......FFFFFFFFFFFFFFFFFFFFFFFFFFFFF",
      "FFBBBBBBBBBBBBBFFFFFFFFFFFFFF......FFFFFFFFFFFFFFBBBBBBBBBBBBBFF",
      "FFBRRRRRRRRRRRBFFFFFFFFFFFBBRRSSSSRRBBFFFFFFFFFFFBRRRRRRRRRRRBFF",
      "FFBRRRRRRRRRRRBFFFFFFFFFFFBBRRRRRRRRBBFFFFFFFFFFFBRRRRRRRRRRRBFF",
      "FFBBBBBBBBBBBBBFFFFFFFFFF............FFFFFFFFFFFFBBBBBBBBBBBBBFF",
      ".............................RSSR....FF.........................",
      ".............................RRRR....FF.........................",
      ".............................RQQR....FF.........................",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 6
      },
      {
        "col": 62,
        "row": 6
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 5,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 5,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-20",
      "label": "火山凝灰",
      "baseColor": "#b5ada8",
      "accentColor": "#c7c0bb",
      "detailColor": "#8e846e",
      "pattern": "volcanic_ash",
      "seed": 2143
    }
  },
  {
    "id": "stage-21",
    "name": "21 长城烽火台",
    "subtitle": "第 3 章 · 关隘青砖",
    "chapter": 3,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................................................",
      "................................................................",
      "..IIIIIIIIIIIIIIIIIIIIIIIIIIII..IIIIIIIIIIIIIIIIIIIIIIIIIIIIII..",
      "..IIBBBBBBBIIWWWWWWIIIIIIIIIII..IIIIIIIIIIIIIIIIIIIIIBBBBBBBII..",
      "IIIIBRRRRRBIIWWWWWWIIIIIIIIIBBBBBBBBIIIIIIIIWWWWWWIIIBRRRRRBIIII",
      "IIIIBBBBBBBIIWWWWWWIIIIIIIIIBRRRRRRBIBBBBBBBWWWWWWIIIBBBBBBBIIII",
      "....IIIIIIIIIWWWWWWIIIIIIIIIBBBBBBBBIBRRRRRBWWWWWWIIIIIIIIII....",
      "....IIIIIIIIIIIIIIIIIIIIIIIIIII...BRBBRSSSRBWWWWWWIIIIIIIIII....",
      "IIIIIIIIIIIIIIIIIIIIIIIIIIIIIII...RRRBREEERBIIIIIIIIIIIIIIIIIIII",
      "IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIB...RRSBREEERBIIIIIIIIIIIIIIIIIIII",
      "IIIIIIIIIIIIIIIIIIIIIIIIIIIIIRRBBBRRRBREEERBBIIIIIIIIIIIIIIIIIII",
      "IIIIIIIIIIIIIIIIIIIIIIIIIIIIBRR...BBBBRSBSRBRR...IIIIIIIIIIIIIII",
      "IIIIIIIIIIIIIIIIIIIIIIBBBBBBBRR...FFFBRRBRRBSR...IIIIIIIIIIIIIII",
      "BRIIIIIIIIIIIIIIIIIIIIBRRRRRBRB...FFFBBBBBBBRR...IIIIIIIIIIIIIII",
      "RRBIIIIIIIIIIIIIIIIIIIBRSSSRBBFFFFFFFFFFFFFFBRBBBRIIIIIIIIIIIIII",
      "SRRRIIIIIIIIIIIIIIIIIIBREEERBFFFFFFFFFFFFFFFFB...RBIIIIIIIIIIIII",
      "RRRRBRIIIIIIIIIIIIIIIIBREEERBFFFFFFFFFFFFFFFFF...RRRBBBBBBBIIIII",
      "BBRRRRBBBBBBBBIIIIIIIRBREEERBFFFFFFFFFFFFFFFFF...RRRBRRRRRBIIIII",
      "FFBRSRRBRRRRRBIIIIIIBRBRSBSRBFFFFFFFFFFFFFFFFFFFFBRRBRSSSRBIIIII",
      "FFFBRRRBRSSSRBII...RRRBRRBRRBFFFFFFFFFFFFFFFFFFFFFBRBREEERBRBRBR",
      "FFFFBBRBREEERBBR...RSRBBBBBBBFFFFFFFFFFFFFFFFFFFFFFBBREEERBRRRRR",
      "FFFFFFBBREEERBRR...RRBFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFBREEERBRSRRR",
      "FFFFFFFBREEERBRRBBBRBFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFBRSBSRBRRRRR",
      "FFFFFFFBRSBSRBRR...BFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFBRRBRRBBBBBB",
      "FFFFFFFBRRBRRBBB...FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFBBBBBBBFFFFF",
      "FFFFFFFBBBBBBBFF...FFFFFFFWWWW....WWWWFFFFFFFFFFFFFFFFFFFFFFFFFF",
      "FFFFFFFFFFFFFFFFFFFFFFFFFFWWWW....WWWWFFFFFFFFFFFFFFFFFFFFFFFFFF",
      "FFFFFFFFFFFFFFFFFFFFFFFFFFWWWW....WWWWFFFFFFFFFFFFFFFFFFFFFFFFFF",
      "FFFFBBBBBBBBBFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFBBBBBBBBBFFFF",
      "FFFFBRRRRRRRBFFFBBBBBBBFFFFBBBBBBBBBBFFFFBBBBBBBFFFBRRRRRRRBFFFF",
      "FFFFBRRRRRRRBFFFBRRRRRBFFFFBRRRRRRRRBFFFFBRRRRRBFFFBRRRRRRRBFFFF",
      "FFFFBBBBBBBBBFFFBRRRRRBFFFFBRRRRRRRRBFFFFBRRRRRBFFFBBBBBBBBBFFFF",
      "FFFFFFFFFFFFFFFFBBBBBBBFFFFBBBBBBBBBBFFFFBBBBBBBFFFFFFFFFFFFFFFF",
      "FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF",
      "FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF",
      "FFFBBBBBBBBBBBBBFFFFFFFFFFBBRRSSSSRRBBFFFFFFFFFFBBBBBBBBBBBBBFFF",
      "FFFBRRRRRRRRRRRBFFFFFFFFFFBBRRRRRRRRBBFFFFFFFFFFBRRRRRRRRRRRBFFF",
      "...BRRRRRRRRRRRB.FFFFFF..................FFFFFF.BRRRRRRRRRRRB...",
      "...BBBBBBBBBBBBB.FFFFFF......RSSR........FFFFFF.BBBBBBBBBBBBB...",
      ".................FFFFFF......RRRR........FFFFFF.................",
      ".............................RQQR...............................",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 6
      },
      {
        "col": 62,
        "row": 6
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 5,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-21",
      "label": "关隘青砖",
      "baseColor": "#bfbda8",
      "accentColor": "#d1cfbd",
      "detailColor": "#8e846e",
      "pattern": "great_wall_stone",
      "seed": 3011
    }
  },
  {
    "id": "stage-22",
    "name": "22 冰道钢砖迷宫",
    "subtitle": "第 3 章 · 冰砖方格",
    "chapter": 3,
    "cols": 64,
    "rows": 42,
    "grid": [
      "..IIIIIIIIIIIIIIIIIIIIIIIIIIII..IIIIIIIIRRIIIIIIIIIIIIIIIIIIII..",
      "..IIIIIIIIIIIIIIIIIIIIIIIIIIII..IIIIIIIIRRIIIIIIIIIIIIIIIIIIII..",
      "RRIIRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRIIRRIIRRRRRRRRRRIIRRRRRRII",
      "RRIIRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRIIRRIIRRRRRRRRRRIIRRRRRRII",
      "SSIIRRIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIRRIIRRIIIIIIIIIISSIIIIIIRRII",
      "SSIIRRIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIRRIIRRIIIIIIIIIISSIIIIIIRRII",
      "RRIIRRIIRRRRRRRRSSRRRRSSRRRRSSRRRRIIRRIIRRRRRRRRRRIIRRIIRRIIRRII",
      "RRIIRRIIRRRRRRRRSSRRRRSSRRRRSSRRRRIIRRIIRRRRRRRRRRIIRRIIRRIIRRII",
      "..IIRRIIRRIIIIIIIIIIIIIIIIIIIIIIIIIISSIISSIIIIIIRRIIRRIIRRIIII..",
      "..IIRRIIRRIIIIIIIIIIIIIIIIIIIIIIIIIISSIISSIIIIIIRRIIRRIIRRIIII..",
      "RRIIRRIIRRRRRRRRRRSSSSSSSSSSSSSSSSSSRRIISSIIRRRRRRIIRRIIRRRRRRRR",
      "RRIIRRIIRRRRRRRRRRSSSSSSSSSSSSSSSSSSRRIISSIIRRRRRRIIRRIIRRRRRRRR",
      "SSIISSIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIISSIIIIIIIIIIRRIIIIIIIIII",
      "SSIISSIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIISSIIIIIIIIIIRRIIIIIIIIII",
      "RRIIRRIIRRRRSSRRRRSSSSSSSSSSSSSSSSSSSSSSSSSSSSRRRRRRRRRRRRRRRRII",
      "RRIIRRIIRRRRSSRRRRSSSSSSSSSSSSSSSSSSSSSSSSSSSSRRRRRRRRRRRRRRRRII",
      "IIIIRRIIIIIIRRIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII",
      "IIIIRRIIIIIIRRIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII",
      "RRIIRRIIRRIIRRRRSSSSSSSSRRIIRRSSSSSSSSSSSSSSSSRRSSRRRRRRRRRRRRII",
      "RRIIRRIIRRIIRRRRSSSSSSSSRRIIRRSSSSSSSSSSSSSSSSRRSSRRRRRRRRRRRRII",
      "RRIIRRIIIIIIIIIIIIIIIIIIIIIISSIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIRRII",
      "RRIIRRIIIIIIIIIIIIIIIIIIIIIISSIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIRRII",
      "RRIIRRRRRRRRSSRRRRSSSSSSSSSSSSSSSSSSSSSSSSSSSSRRRRIIRRRRRRIIRRII",
      "RRIIRRRRRRRRSSRRRRSSSSSSSSSSSSSSSSSSSSSSSSSSSSRRRRIIRRRRRRIIRRII",
      "RRIIIIIIIIIIRRIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIRRIIRRIIRRIIRRII",
      "RRIIIIIIIIIIRRIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIRRIIRRIIRRIIRRII",
      "RRIIRRRRRRIIRRIIRRSSSSSSSSSSRRIIRRSSSSSSSSSSRRIIRRIIRRIIRRIIRRII",
      "RRIIRRRRRRIIRRIIRRSSSSSSSSSSRRIIRRSSSSSSSSSSRRIIRRIIRRIIRRIIRRII",
      "IIIIIIIIRRIIRRIIRRIIIIIIIIIISSIIIIIIIIIIIIIISSIIRRIIRRIIIIIIRRII",
      "IIIIIIIIRRIIRRIIRRIIIIIIIIIISSIIIIIIIIIIIIIISSIIRRIIRRIIIIIIRRII",
      "RRRRRRIIRRIIRRIISSIIRRSSRRIIRRSSSSSSRRIIRRIISSIIRRIIRRRRRRRRRRII",
      "RRRRRRIIRRIIRRIISSIIRRSSRRIIRRSSSSSSRRIIRRIISSIIRRIIRRRRRRRRRRII",
      "RRIIIIIIRRIIRRIIRRIIRRIIIIIIIIIIIIIIIIIIRRIIRRIIRRIIIIIIIIIIIIII",
      "RRIIIIIIRRIIRRIIRRIIRRIIIIIIIIIIIIIIIIIIRRIIRRIIRRIIIIIIIIIIIIII",
      "RRIIRRIIRRIIRRIIRRIIRRIIRRRRRRRRRRRRRRRRSSIIRRIIRRRRRRRRSSRRRRRR",
      "RRIIRRIIRRIIRRIIRRIIRRIIRRRRRRRRRRRRRRRRSSIIRRIIRRRRRRRRSSRRRRRR",
      "IIIIRRIIIIIIRRIIRRIIRRIISSIIIIIIIIIIIIIIRRIIRRIIIIIIIIIIIIIIIIII",
      "IIIIRRIIIIIIRRIIRRIIRRIISSIIIIIIIIIIIIIIRRIIRRIIIIIIIIIIIIIIIIII",
      "RRIIRRRRRRRRRRIIRRIIRRIIRRII.RSSR.IIRRIIRRRRSSRRRRRRRRRRRRRRRRII",
      "RRIIRRRRRRRRRRIIRRIIRRIIRRII.RRRR.IIRRIIRRRRSSRRRRRRRRRRRRRRRRII",
      "RRIIIIIIIIIIIIIIIIIIRRIIRR...RQQR...RRIIIIIIIIIIIIIIIIIIIIIIIIII",
      "RRIIIIIIIIIIIIIIIIIIRRIIRR...RQQR...RRIIIIIIIIIIIIIIIIIIIIIIIIII"
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 8
      },
      {
        "col": 62,
        "row": 8
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 5,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-22",
      "label": "冰砖方格",
      "baseColor": "#c9dae3",
      "accentColor": "#dce9f0",
      "detailColor": "#8e846e",
      "pattern": "ice_tiles",
      "seed": 3023
    }
  },
  {
    "id": "stage-23",
    "name": "23 钢铁蜂巢",
    "subtitle": "第 3 章 · 钢铁格栅",
    "chapter": 3,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................................................",
      "................................................................",
      "..IIIIIIIIIIIIIIIIIIIIIIIIIIII...IIIIIIIIIIIIIIIIIIIIIIIIIIIII..",
      "..IISSBBSSIIIIRRBBRRIIIISSBBSS...IRRBBRRIIIISSBBSSIIIIRRBBRRII..",
      ".IIRIIIIIIRIIRIIIIIIRIIRIIIIIIR..RIIIIIIRIIRIIIIIIRIIRIIIIIIRII.",
      ".IBRFFFFFFRBBR......RBBRIIIIIIR..RFFFFFFRBBRIWWWWIRBBRFFFFFFRBI.",
      ".IBRFFFFFFRBBR..SS..RBBRIIEEIIR..RFFBBFFRBBRIWWWWIRBBRFFFFFFRBI.",
      ".IBRFFFFFFRBBR..SS..RBBRIIEEIIR..RFFBBFFRBBRIWWWWIRBBRFFFFFFRBI.",
      "....FFFFFFRBBR......RBBRIIIIIIR..RFFFFFFRBBRIWWWWIRBBRFFFFFF....",
      "....IIIIIIRIIRIIIIIIRIIRIIIIIIR..RIIIIIIRIIRIIIIIIRIIRIIIIII....",
      ".IIIRRBBRRIIIISSBBSSIIIIRRBBRRI..ISSBBSSIIIIRRBBRRIIIISSBBSSIII.",
      ".IIIIIIIIRRBBRRIIIISSBBSSIIIIRR..RRIIIISSBBSSIIIIRRBBRRIIIIIIII.",
      ".IIIIIIIRIIIIIIRIIRIIIIIIRIIRII..IIRIIRIIIIIIRIIRIIIIIIRIIIIIII.",
      ".IIIIIIBRIWWWWIRBBRFFFFFFRBBR......RBBRIIIIIIRBBRFFFFFFRBIIIIII.",
      ".IIIIIIBRIWWWWIRBBRFFFFFFRBBR......RBBRIIEEIIRBBRFFBBFFRBIIIIII.",
      ".IIIIIIBRIWWWWIRBBRFFFFFFRBBR......RBBRIIEEIIRBBRFFBBFFRBIIIIII.",
      ".IIIIIIBRIWWWWIRBBRFFFFFFRBBR......RBBRIIIIIIRBBRFFFFFFRBIIIIII.",
      ".IIIIIIIRIIIIIIRIIRIIIIIIRIIRII..IIRIIRIIIIIIRIIRIIIIIIRIIIIIII.",
      ".IIIIIIIISSBBSSIIIIRRBBRRIIIISS..SSIIIIRRBBRRIIIISSBBSSIIIIIIII.",
      ".IIISSBBSSIIIIRRBBRRIIIISSBBSSI..IRRBBRRIIIISSBBSSIIIIRRBBRRIII.",
      ".IIRIIIIIIRIIRIIIIIIRIIRIIIIIIR..RIIIIIIRIIRIIIIIIRIIRIIIIIIRII.",
      ".IBRFFFFFFRBBRIWWWWIRBBRFFFFFFR..R......RBBRIIIIIIRBBRFFFFFFRBI.",
      ".IBRFFBBFFRBBRIWWWWIRBBRFFFFFFR..R..SS..RBBRIIEEIIRBBRFFBBFFRBI.",
      ".IBRFFBBFFRBBRIWWWWIRBBRFFFFFFR..R..SS..RBBRIIEEIIRBBRFFBBFFRBI.",
      ".IBRFFFFFFRBBRIWWWWIRBBRFFFFFFR..R......RBBRIIIIIIRBBRFFFFFFRBI.",
      ".IIRIIIIIIRIIRIIIIIIRIIRIIIIIIR..RIIIIIIRIIRIIIIIIRIIRIIIIIIRII.",
      ".IIIRRBBRRIIIISSBBSSIIIIRRBBRRI..ISSBBSSIIIIRRBBRRIIIISSBBSSIII.",
      ".IIIIIIIIRRBBRRIIIISSBBSSIIIIRR..RRIIIISSBBSSIIIIRRBBRRIIIIIIII.",
      ".IIIIIIIRIIIIIIRIIRIIIIIIRIIRII..IIRIIRIIIIIIRIIRIIIIIIRIIIIIII.",
      ".IIIIIIBRIIIIIIRBBRFFFFFFRBBRIW..WIRBBRFFFFFFRBBR......RBIIIIII.",
      ".IIIIIIBRIIEEIIRBBRFFBBFFRBBRIW..WIRBBRFFFFFFRBBR..SS..RBIIIIII.",
      ".IIIIIIBRIIEEIIRBBRFFBBFFRBBRIW..WIRBBRFFFFFFRBBR..SS..RBIIIIII.",
      ".IIIIIIBRIIIIIIRBBRFFFFFFRBBRIW..WIRBBRFFFFFFRBBR......RBIIIIII.",
      ".IIIIIIIRIIIIIIRIIRIIIIIIRIIRII..IIRIIRIIIIIIRIIRIIIIIIRIIIIIII.",
      ".IIIIIIIISSBBSSIIIIRRBBRRIIIISS..SSIIIIRRBBRRIIIISSBBSSIIIIIIII.",
      ".IIIIIIIIIIIIIIIIIIIIIIIIIBBRRSSSSRRBBIIIIIIIIIIIIIIIIIIIIIIIII.",
      ".IIBBBBBBBBBBBBIFFFFFFFIIIBBRRRRRRRRBBIIIFFFFFFFIBBBBBBBBBBBBII.",
      "...BRRRRRRRRRRB.FFFFFFF..................FFFFFFF.BRRRRRRRRRRB...",
      "...BRRRRRRRRRRB.FFFFFFF......RSSR........FFFFFFF.BRRRRRRRRRRB...",
      "...BBBBBBBBBBBB.FFFFFFF......RRRR........FFFFFFF.BBBBBBBBBBBB...",
      ".............................RQQR...............................",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 8
      },
      {
        "col": 62,
        "row": 8
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 5,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-23",
      "label": "钢铁格栅",
      "baseColor": "#b2bac2",
      "accentColor": "#c6cdd4",
      "detailColor": "#8e846e",
      "pattern": "iron_grate",
      "seed": 3037
    }
  },
  {
    "id": "stage-24",
    "name": "24 风车阵",
    "subtitle": "第 3 章 · 风车草甸",
    "chapter": 3,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................................................",
      "................................................................",
      "..FFFFFFFFFFFFFFFFFFFFFFFFFFFF..IIIIIIIIIIIIIIIIIIIIIIIIIIIIII..",
      "..FFBBBBBBBBFFFFFFFFFFFFFFFFFF..RRBBBBBBBBBBEEIIIIIIBBBBBBBBII..",
      "FFFFBRRRRRRBFFFFFFFFFFFFFF....RSSRBRRRRRRRRBEEIIIIIIBRRRRRRBIIII",
      "FFFFBRRRRRRBFFFFFFFFFF..FFFFFFRSSRBRRRRRRRRBEEIIIIIIBRRRRRRBIIII",
      "FFFFBBBBBBBBFFFFFFFF.FFFFFFFFFRSSRBRRRRRRRRBEEIIIIIIBBBBBBBBIIII",
      "FFFFFFFFEEEEEEEEEEEEFFFFFFFFFFRSSRBRRRRRRRRBEEIIIIIIIIIIIIIIIIII",
      "....FFFFEEEEEEEEEEEEFFFFFFFFFFRSSRBBBBBBBBBBEE..IIIIIIIIIIII....",
      "....FFFFBBBBBBBBBBBBFFFFFF....RSSRBBBBBBIIIIIIII.IIIIIIIIIII....",
      "FFFFFFFFBRRRRRRRRRRBFFF.......RSSRBBBBBB.IIIIIIII.WWWWWWIIIIIIII",
      "FFFFFFFFBRRRRRRRRRRBF.........RSSRBBBBBB...IIIIIII.WWWWWIIIIIIII",
      "FFFFFFFFBRRRRRRRRRRBBBBBB.....RSSR..........IIIIIII.WWWWIIIIIIII",
      "FFFFFFFFBRRRRRRRRRRBBBBBB.....RSSR...........IIIIII.IIIIIIIIIIII",
      "FFFFFFFFBRRRRRRRRRRBBBBBB.....RSSR............IIIIII.IIIIIIIIIII",
      "FFFFFFFFBRRRRRRRRRRBBBBBB...SSSBBSSS..........IIIIII.IIIIIIIIIII",
      "FFFFFFFFBBBBBBBBBBBBBBBBB...SRRRRRRS...........IIIIII.IIIIIIIIII",
      "FFFFFFFFRRRRRRRRRRRRRRRRRRRRSREEEERSRRRRRRRRRRRRRRRRRRRRIIIIIIII",
      "FFFFFFFFRSSSSSSSSSSSSSSSSSSSBREEEERBSSSSSSSSSSSSSSSSSSSRIIIIIIII",
      "IIIIIIIIRSSSSSSSSSSSSSSSSSSSBREEEERBSSSSSSSSSSSSSSSSSSSRFFFFFFFF",
      "IIIIIIIIRRRRRRRRRRRRRRRRRRRRSREEEERSRRRRRRRRRRRRRRRRRRRRFFFFFFFF",
      "IIIIIIIIII.IIIIII...........SRRRRRRS...BBBBBBBBBBBBBBBBBFFFFFFFF",
      "IIIIIIIIIII.IIIIII..........SSSBBSSS...BBBBBBRRRRRRRRRRBFFFFFFFF",
      "IIIIIIIIIII.IIIIII............RSSR.....BBBBBBRRRRRRRRRRBFFFFFFFF",
      "IIIIIIIIIIII.IIIIII.....BBBBBBRSSR.....BBBBBBRRRRRRRRRRBFFFFFFFF",
      "IIIIIIIIIIII.IIIIIII....BBBBBBRSSR.....BBBBBBRRRRRRRRRRBFFFFFFFF",
      "IIIIIIIIIIIII.IIIIIII...BBBBBBRSSR.........FBRRRRRRRRRRBFFFFFFFF",
      "IIIWWWWWWWIIII.IIIEEBBBBBBBBBBRSSR.......FFFBRRRRRRRRRRBWWWWWFFF",
      "IIIWWWWWWWIIIII.IIEEBRRRRRRRRBRSSR....FFFFFFBBBBBBBBBBBBWWWWWFFF",
      "IIIWWWWWWWIIIIII..EEBRRRRRRRRBRSSRFFFFFFFFFFEEEEEEEEEEEEWWWWWFFF",
      "IIIWWWWWWWIIIIIIIIEEBRRRRRRRRBRSSRFFFFFFFFFFEEEEEEEEEEEEWWWWWFFF",
      "IIIWWWWWWWIIIIIIIIEEBRRRRRRRRBRSSRFFFFFFFFF.FFFFFFFFFFWWWWWWWFFF",
      "IIIIIIIIIIIIIIIIIIEEBBBBBBBBBBRSSRFFFFFF..FFFFFFFFFFFFFFFFFFFFFF",
      "IIIIIIIIIIIIIIIIIIIIIIIIII....RRRR....FFFFFFFFFFFFFFFFFFFFFFFFFF",
      "IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF",
      "IIIBBBBBBBBBBBIIIIIIIIIIIIBBRRSSSSRRBBFFFFFFFFFFFFBBBBBBBBBBBFFF",
      "IIIBRRRRRRRRRBIIIIIIIIIIIIBBRRRRRRRRBBFFFFFFFFFFFFBRRRRRRRRRBFFF",
      "...BRRRRRRRRRB....................................BRRRRRRRRRB...",
      "...BBBBBBBBBBB...............RSSR.................BBBBBBBBBBB...",
      ".............................RRRR...............................",
      ".............................RQQR...............................",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 8
      },
      {
        "col": 62,
        "row": 8
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 5,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-24",
      "label": "风车草甸",
      "baseColor": "#c2d1a8",
      "accentColor": "#d3dfbd",
      "detailColor": "#8e846e",
      "pattern": "meadow_grass",
      "seed": 3049
    }
  },
  {
    "id": "stage-25",
    "name": "25 跨海群岛炮战",
    "subtitle": "第 3 章 · 珊瑚贝沙",
    "chapter": 3,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................................................",
      "................................................................",
      "................................................................",
      "................................................................",
      "................................................................",
      ".......................BBBBB........BBBBB.......................",
      ".......................BRRRB........BRRRB.......................",
      "..................W....BBBBB........BBBBB.....W.................",
      "............WWWWWWWWWWWWW...............WWWWWWWWWWWWW...........",
      ".........WWWWWWWWWWWWWWWWWWW.........WWWWWWWWWWWWWWWWWWW........",
      "........WFFFFFFFFWWWWWWWWWWWW.......WWWWWWWWWWWFFFFFFFFWW.......",
      "......WWWFFBBBBBFWWWWWWWWWWWWW....WWWWWWWWWWWWWFBBBBBFFWWWW.....",
      "......WWWFFBRRRBFWWWWWWWWWWWWW....WWWWWWWWWWWWWFBRRRBFFWWWW.....",
      ".....WWWWFFBRRRBFWWWWWWWWWWWWW....WWWWWWWWWWWWWFBRRRBFFWWWWW....",
      ".....WWWWFFBBBBBFWWWWWWWWWWWWW....WWWWWWWWWWWWWFBBBBBFFWWWWW....",
      "....WWWWWFIIIFFFFWWWWWWWWWWWWW....WWWWWWWWWWWWWFFFFIIIFWWWWWW...",
      ".....WWWWWWWWWWWWWWWWWWWWWWWWW....WWWWWWWWWWWWWWWWWWWWWWWWWW....",
      ".....WWWWWWWWWWWWWWWWWWWWWWWWW....WWWWWWWWWWWWWWWWWWWWWWWWWW....",
      "......WWWWWWWWWWWWWWWWWWWWWWWW....WWWWWWWWWWWWWWWWWWWWWWWWW.....",
      "......WWWWWWWWWWWWWWWWWWWWWWWW....WWWWWWWWWWWWWWWWWWWWWWWWW.....",
      "........WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW.......",
      ".........WWW....WWWWWWWWWWWIIIIIIIIIIWWWWWWWWWWW....WWWW........",
      "................WWWWWWWWWWWIBBBBBBBBIWWWWWWWWWWW....W...........",
      "................WWBBBBBBWWWIBRREERRBIWWWBBBBBBWW................",
      "................FFBSSSSBWWWIBRREERRBIWWWBSSSSBFF................",
      "................FFBSSSSBWWWIBBBBBBBBIWWWBSSSSBFF................",
      "................FFBBBBBBWWWIIIIIIIIIIWWWBBBBBBFF................",
      "................WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW................",
      "....FFFFFF.......WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW......FFFFFF....",
      "....FFFFFF.........WWWWWWWWWWWWWWWWWWWWWWWWWWW........FFFFFF....",
      "....FFFFFF.............WWWWWWWWWWWWWWWWWWW............FFFFFF....",
      "....FFFFFF......................W.....................FFFFFF....",
      "................................................................",
      "................................................................",
      "................................................................",
      "..........................BBRRSSSSRRBB..........................",
      "..........................BBRRRRRRRRBB..........................",
      "................................................................",
      ".............................RSSR...............................",
      ".............................RRRR...............................",
      ".............................RQQR...............................",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 8
      },
      {
        "col": 62,
        "row": 8
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 5,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      }
    ],
    "initialPickups": [
      {
        "kind": "AMPHIBIOUS",
        "col": 22,
        "row": 40,
        "ttl": null
      },
      {
        "kind": "AMPHIBIOUS",
        "col": 40,
        "row": 40,
        "ttl": null
      }
    ],
    "groundStyle": {
      "id": "stage-25",
      "label": "珊瑚贝沙",
      "baseColor": "#e4d9be",
      "accentColor": "#efe6d1",
      "detailColor": "#8e846e",
      "pattern": "coral_sand",
      "seed": 3067
    }
  },
  {
    "id": "stage-26",
    "name": "26 斜角断层",
    "subtitle": "第 3 章 · 斜切板岩",
    "chapter": 3,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................................................",
      "................................................................",
      "..IIIIIIIIIIIIIIIIIIIIIIIIIIII..IIIIIIIIIIIIIIIIIIIIIWWWWWWWWF..",
      "..IIRRRRRRRRRRIIIBBBBBBBBBIIIS..SSSSSSSIIIIIIIIIIIIWWWWWWWWWFF..",
      "IIIIRSSSSSSSSRIIIBRRRRRRRBIIISSSSSSSSSSIIIIIIIIIIIWWEEWWWWFFFFFF",
      "IIIIRSSSSSSSSRIIIBRRRRRRRBIIISSSSSSSSSSIIIIIIIIIIWWWEEWWWFFFFFFF",
      "IIIIRRRRRRRRRRIIIBBBBBBBBBIIIIIIIIIIIIIIIIIIIIIWWWWWWWWWFFFFFFFF",
      "IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII......WWWWFFFFFFFFFF",
      "....IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII......WWWFFFFFFF....",
      "....IIIIIIIIIIIIIIIIIIIIIIIBBBBBBBBIIIIIIIIW......WFFFFFFFFF....",
      "IIIIBBBBBBBBBIIISSSSSSSSIIIBRRRRRRBIIIIIIWWE......FFFFFFFFFFFFFF",
      "IIIIBRRRRRRRBIIISSSSSSSSIIIBRRRRRRBIIIIIWWWE......FFFFFFFFFFFFFF",
      "IIIIBRRRRRRRBIIISSSSSSSSIIIBBBBBBBBIIIWWWWWW......BBBBBBBBBBFFFF",
      "IIIIBBBBBBBBBIIIIIIIIIIIIIIIIIIIIIIIIWWWWWWWWFFFFFBRRRRRRRRBFFFF",
      "IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIWWWWWWWWFFFFFFBRRRRRRRRBFFFF",
      "IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIWWWWWWWWWFFFFFFFBBBBBBBBBBFFFF",
      "IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIWEEWWWWWFFFFFFFFFFFFFFFFFFFFFFF",
      "IIIIRRRRRRRRIIIBBBBBBBBIIIIII......EWWWWFFFFFFFFFFFFFFFFFFFFFFFF",
      "IIIIRSSSSSSRIIIBRRRRRRBIIIIII......WWWFFFBBBBBBBBBFFFFFFFFFFFFFF",
      "IIIIRSSSSSSRIIIBRRRRRRBIIIIIW.BBBB.WWFFFFBRRRRRRRBFFFBBBBBBBBFFF",
      "IIIIRSSSSSSRIIIBBBBBBBBIIIIWW.BBBB.FFFFFFBRRRRRRRBFFFBRRRRRRBFFF",
      "IIIIRRRRRRRRIIIIIIIIIIIIIWWWW......FFFFFFBBBBBBBBBFFFBRRRRRRBFFF",
      "IIIIIIIIIIIIIIIIIIIIIIIIWWWWW......FFFFFFFFFFFFFFFFFFBRRRRRRBFFF",
      "IIIIIIIIIIIIIIIIIIIIIIWWWWWWWWWFFFFFFFFFFFFFFFFFFFFFFBBBBBBBBFFF",
      "IIIIIIIIIIIIIIIIIIIIIWEEWWWWWFFFFBBBBBBBBBBFFFFFFFFFFFFFFFFFFFFF",
      "IIIBBBBBBBBIIIIIIIIIWWEEWWWWFFFFFBRRRRRRRRBFFFFFFFFFFFFFFFFFFFFF",
      "IIIBRRRRRRBIIIIIIIWWWWWWWWWFFFFFFBRRRRRRRRBFFFBBBBBBBBBBBFFFFFFF",
      "IIIBRRRRRRBIII......WWWWWFFFFFFFFBBBBBBBBBBFFFBRRRRRRRRRBFFFFFFF",
      "IIIBBBBBBBBIII......WWWWFFFFFFFFFFFFFFFFFFFFFFBRRRRRRRRRBFFFFFFF",
      "IIIIIIIIIIIIII......WWFFFFFFFFFFFFFFFFFFFFFFFFBBBBBBBBBBBFFFFFFF",
      "IIIIIIIIIIIIWE......WFFFBBBBBBBBBBFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF",
      "IIIIIIIIIIIWWE......FFFFBRRRRRRRRBFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF",
      "IIIIIIIIIWWWWW......FFFFBBBBBBBBBBFFFFBBBBBBBBBFFFFFFFFFFFFFFFFF",
      "IIIIIIIIWWWWWWWWFFFFFFFFFFFFFFFFFFFFFFBRRRRRRRBFFFBBBBBBBBBBFFFF",
      "IIIIIIIWWWWWWWWFFFFFFFFFFFFFFFFFFFFFFFBRRRRRRRBFFFBRRRRRRRRBFFFF",
      "IIIBBBBBBBBBBBBFFFFFFFFFFFBBRRSSSSRRBBBBBBBBBBBFFFBRRRRRRRRBFFFF",
      "IIIBRRRRRRRRRRBFIIIIIIIFFFBBRRRRRRRRBBFFFFFFFFFFFFBBBBBBBBBBFFFF",
      "...BRRRRRRRRRRB.IIIIIII.........................................",
      "...BBBBBBBBBBBB.IIIIIII......RSSR...............................",
      "................IIIIIII......RRRR...............................",
      ".............................RQQR...............................",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 8
      },
      {
        "col": 62,
        "row": 8
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 5,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-26",
      "label": "斜切板岩",
      "baseColor": "#b9c1c7",
      "accentColor": "#cbd3d9",
      "detailColor": "#8e846e",
      "pattern": "diagonal_strata",
      "seed": 3079
    }
  },
  {
    "id": "stage-27",
    "name": "27 地雷海峡",
    "subtitle": "第 3 章 · 海峡砾滩",
    "chapter": 3,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................................................",
      "................................................................",
      "..FFFFFFFFFFFFFFFFFFFFFFFFFFFF..FFFFFFFFFFFFFFFFFFFFFFFFFFFFFF..",
      "..FFBBBBBBBBBFFFBBBBBBBBBFFBBB..BBBBBFFBBBBBBBBBFFFBBBBBBBBBFF..",
      "....BRRRRRRRBFFFBRRRRRRRBFFBRRRRRRRRBFFBRRRRRRRBFFFBRRRRRRRB....",
      "....BRRRRRRRBFFFBRRRRRRRBFFBRRRRRRRRBFFBRRRRRRRBFFFBRRRRRRRB....",
      "FFFFBBBBBBBBBFFFBBBBBBBBBFFBBBBBBBBBBFFBBBBBBBBBFFFBBBBBBBBBFFFF",
      "FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF",
      "FF............................................................FF",
      "FF............................................................FF",
      "WWWWWWWWWIIIIIIIIWWWWWWWWWWIIIIIIIIIIWWWWWWWWWWIIIIIIIIWWWWWWWWW",
      "WWWWWWWWWIIIIIIIIWWWWWWWWWWIISS..SSIIWWWWWWWWWWIIIIIIIIWWWWWWWWW",
      "WWWWWWWWWIBBBBBBIWWWWWWWWWWIISS..SSIIWWWWWWWWWWIBBBBBBIWWWWWWWWW",
      "WWWWWWWEEIBRRRRBIWWWWWWWWEEIISS..SSIIEEWWWWWWWWIBRRRRBIEEWWWWWWW",
      "WWWWWWWEEIBBBBBBIWWWWWWWWEEIIIIIIIIIIEEWWWWWWWWIBBBBBBIEEWWWWWWW",
      "WWWWWWWWWIIIIIIIIWWWWWWWWWWIIIIIIIIIIWWWWWWWWWWIIIIIIIIWWWWWWWWW",
      "WWWWWWWWWIIIIIIIIWWWWWWWWWWIIIIIIIIIIWWWWWWWWWWIIIIIIIIWWWWWWWWW",
      "WWWWWWWWIIIIIIIIIIIRRRRRRIIIBBBBBBBBIIIRRRRRRIIIIIIIIIIIWWWWWWWW",
      "WWWWWWWWIIIIIIIIIIIRR..RRIIIBRRRRRRBIIIRR..RRIIIIIIIIIIIWWWWWWWW",
      "WWWWWWWWIIIIIIIIIIIRR..RRIIIBRRRRRRBIIIRR..RRIIIIIIIIIIIWWWWWWWW",
      "WWWWWWWWIIIIIIIIIIIRRRRRRIIIBBBBBBBBIIIRRRRRRIIIIIIIIIIIWWWWWWWW",
      "WWWWWWWWWIIIIIIIIWWWWWWWWWWIIIIIIIIIIWWWWWWWWWWIIIIIIIIWWWWWWWWW",
      "WWWWWWWEEIBBBBBBIWWWWWWWWEEIIIIIIIIIIEEWWWWWWWWIBBBBBBIEEWWWWWWW",
      "WWWWWWWEEIBRRRRBIWWWWWWWWEEIISS..SSIIEEWWWWWWWWIBRRRRBIEEWWWWWWW",
      "WWWWWWWWWIBBBBBBIWWWWWWWWWWIISS..SSIIWWWWWWWWWWIBBBBBBIWWWWWWWWW",
      "WWWWWWWWWIIIIIIIIWWWWWWWWWWIISS..SSIIWWWWWWWWWWIIIIIIIIWWWWWWWWW",
      "WWWWWWWWWIIIIIIIIWWWWWWWWWWIIIIIIIIIIWWWWWWWWWWIIIIIIIIWWWWWWWWW",
      "FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF",
      "FFFBBBBBBBBBBFFFBBBBBBBBFFFFFFFFFFFFFFFFBBBBBBBBFFFBBBBBBBBBBFFF",
      "FFFBRRRRRRRRBFFFBRRRRRRBFFBBBBBBBBBBBBFFBRRRRRRBFFFBRRRRRRRRBFFF",
      "FFFBRRRRRRRRBFFFBRRRRRRBFFBRRRRRRRRRRBFFBRRRRRRBFFFBRRRRRRRRBFFF",
      "FFFBBBBBBBBBBFFFBBBBBBBBFFBRRRRRRRRRRBFFBBBBBBBBFFFBBBBBBBBBBFFF",
      "FFFFFFFFFFFFFFFFFFFFFFFFFFBBBBBBBBBBBBFFFFFFFFFFFFFFFFFFFFFFFFFF",
      "FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF",
      "FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF",
      "FFFBBBBBBBBBBBBFFFFFFFFFFFBBRRSSSSRRBBFFFFFFFFFFFBBBBBBBBBBBBFFF",
      "FFFBRRRRRRRRRRBFFFFFFFFFFFBBRRRRRRRRBBFFFFFFFFFFFBRRRRRRRRRRBFFF",
      "FFFBBBBBBBBBBBBFFFFFFFFFF............FFFFFFFFFFFFBBBBBBBBBBBBFFF",
      ".............................RSSR....FF.........................",
      ".............................RRRR....FF.........................",
      ".............................RQQR...............................",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 4
      },
      {
        "col": 62,
        "row": 4
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 5,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      }
    ],
    "initialPickups": [
      {
        "kind": "AMPHIBIOUS",
        "col": 22,
        "row": 40,
        "ttl": null
      },
      {
        "kind": "AMPHIBIOUS",
        "col": 40,
        "row": 40,
        "ttl": null
      }
    ],
    "groundStyle": {
      "id": "stage-27",
      "label": "海峡砾滩",
      "baseColor": "#c2c0b3",
      "accentColor": "#d3d1c5",
      "detailColor": "#8e846e",
      "pattern": "shingle_gravel",
      "seed": 3089
    }
  },
  {
    "id": "stage-28",
    "name": "28 十字城堡",
    "subtitle": "第 3 章 · 圣殿灰岩",
    "chapter": 3,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................................................",
      "................................................................",
      "..FFFFFFFFFFFFFFFFFFFFFFFFFFFF..FFFFFFFFFFFFFFFFFFFFFFFFFFFFFF..",
      "..FBBBBBBBBBFFFFFFFFSSSBBBBBBB....BBBBBBBSSSFFFFFFFFBBBBBBBBBF..",
      "FFFBRRRRRRRBFFFFFFFFSSSRRRRRRR....RRRRRRRSSSFFFFFFFFBRRRRRRRBFFF",
      "FFFBRRRRRRRBFFFFFFFFSSSRRRRRRR....RRRRRRRSSSFFFFFFFFBRRRRRRRBFFF",
      "FFFBRRRRRRRBFFWWWWWWBBBBBBBBBB....BBBBBBBBBBWWWWWWFFBRRRRRRRBFFF",
      "FFFBBBBBBBBBFFWWWWWWWWWBBRRIIIIIIIIIIRRBBWWWWWWWWWFFBBBBBBBBBFFF",
      "....FFFFFFFFFFWWWWWWWWWBBRRIIBBBBBBIIRRBBWWWWWWWWWFFFFFFFFFF....",
      "....FFFFFFFFFFWWWWWWWWWBBRRIIBBBBBBIIRRBBWWWWWWWWWFFFFFFFFFF....",
      "FFFFFFFFFFSSSBWWWWWWWWWBBRRIIBBBBBBIIRRBBWWWWWWWWWBSSSFFFFFFFFFF",
      "FFFFFFFFFFSSSBWWWWWWWWWBBRRIIIIIIIIIIRRBBWWWWWWWWWBSSSFFFFFFFFFF",
      "FFFFFFFFFFSSSBWWWWWWWWWBBRRIIIIIIIIIIRRBBWWWWWWWWWBSSSFFFFFFFFFF",
      "FFFFFFFFFFBRRBBBBBBBBBBBBBBBBBEEEEBBBBBBBBBBBBBBBBBRRBFFFFFFFFFF",
      "FFFFFFFFFFBRRBBBBBBBBBBBBBBBBBEEEEBBBBBBBBBBBBBBBBBRRBFFFFFFFFFF",
      "FFFFFFFFFFBRRBRRRRRRRRRRRRRSSSSSSSSSSRRRRRRRRRRRRRBRRBFFFFFFFFFF",
      "FFFFFFFFFFBRRBIIIIIIIIIIIIISSSSSSSSSSIIIIIIIIIIIIIBRRBFFFFFFFFFF",
      "FFFFFFFFFF.....IIBBBBIIIEEISSIIIIIISSIEEIIIBBBBII.....FFFFFFFFFF",
      "FFFFFFFFFF.....IIBBBBIIIEEISSIIEEIISSIEEIIIBBBBII.....FFFFFFFFFF",
      "FFFFFFFFFF.....IIBBBBIIIEEISSIIEEIISSIEEIIIBBBBII.....FFFFFFFFFF",
      "FFFFFFFFFF.....IIBBBBIIIEEISSIIIIIISSIEEIIIBBBBII.....FFFFFFFFFF",
      "FFFFFFFFFFBRRBIIIIIIIIIIIIISSSSSSSSSSIIIIIIIIIIIIIBRRBFFFFFFFFFF",
      "FFFFFFFFFFBRRBRRRRRRRRRRRRRSSSSSSSSSSRRRRRRRRRRRRRBRRBFFFFFFFFFF",
      "FFFFFFFFFFBRRBBBBBBBBBBBBBBBBBEEEEBBBBBBBBBBBBBBBBBRRBFFFFFFFFFF",
      "FFFFFFFFFFBRRBBBBBBBBBBBBBBBBBEEEEBBBBBBBBBBBBBBBBBRRBFFFFFFFFFF",
      "FFFFFFFFFFSSSBWWWWWWWWWBBRRIIIIIIIIIIRRBBWWWWWWWWWBSSSFFFFFFFFFF",
      "FFFFFFFFFFSSSBWWWWWWWWWBBRRIIIIIIIIIIRRBBWWWWWWWWWBSSSFFFFFFFFFF",
      "FFFFFFFFFFSSSBWWWWWWWWWBBRRIIBBBBBBIIRRBBWWWWWWWWWBSSSFFFFFFFFFF",
      "FFFFFFFFFFFFFFWWWWWWWWWBBRRIIBBBBBBIIRRBBWWWWWWWWWFFFFFFFFFFFFFF",
      "FFFBBBBBBBBBBFWWWWWWWWWBBRRIIBBBBBBIIRRBBWWWWWWWWWFBBBBBBBBBBFFF",
      "FFFBRRRRRRRRBFWWWWWWBBBBBBBBBB....BBBBBBBBBBWWWWWWFBRRRRRRRRBFFF",
      "FFFBRRRRRRRRBFWWWWWWSSSRRRRRRR....RRRRRRRSSSWWWWWWFBRRRRRRRRBFFF",
      "FFFBRRRRRRRRBFFFFFFFSSSRRRRRRR....RRRRRRRSSSFFFFFFFBRRRRRRRRBFFF",
      "FFFBBBBBBBBBBFFFFFFFSSSBBBBBBB....BBBBBBBSSSFFFFFFFBBBBBBBBBBFFF",
      "FFFFFFFFFFFFFFFFFFFFFFFFFFFFFF....FFFFFFFFFFFFFFFFFFFFFFFFFFFFFF",
      "FFFFFFFFFFFFFFFFFFFFFFFFFFBBRRSSSSRRBBFFFFFFFFFFFFFFFFFFFFFFFFFF",
      "FFFBBBBBBBBBBBBFFFFFFFFFFFBBRRRRRRRRBBFFFFFFFFFFFBBBBBBBBBBBBFFF",
      "FFFBRRRRRRRRRRBFFFFFFFFFF............FFFFFFFFFFFFBRRRRRRRRRRBFFF",
      "FFFBRRRRRRRRRRBFFFFFFFFFF....RSSR....FFFFFFFFFFFFBRRRRRRRRRRBFFF",
      "FFFBBBBBBBBBBBBFFFFFFFFFF....RRRR....FFFFFFFFFFFFBBBBBBBBBBBBFFF",
      "FFFFFFFFFFFFFFFFFFFFFFFFF....RQQR....FFFFFFFFFFFFFFFFFFFFFFFFFFF",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 8
      },
      {
        "col": 62,
        "row": 8
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 5,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-28",
      "label": "圣殿灰岩",
      "baseColor": "#d1c9bc",
      "accentColor": "#e0d9ce",
      "detailColor": "#8e846e",
      "pattern": "ashlar_masonry",
      "seed": 3109
    }
  },
  {
    "id": "stage-29",
    "name": "29 火焰密林迷宫",
    "subtitle": "第 3 章 · 秋枫落叶",
    "chapter": 3,
    "cols": 64,
    "rows": 42,
    "grid": [
      "......FFBB..........FF..........FF......FFFF..........FFBBFF....",
      "......FFBB..........FF..........FF......FFFF..........FFBBFF....",
      "RRFFRRBBRR..FFFFRRBBRR..FFFFRR..RR..RRFFBB..BBFFBB..BB..FF..FF..",
      "RRFFRRBBRR..FFFFRRBBRR..FFFFRR..RR..RRFFBB..BBFFBB..BB..FF..FF..",
      "FF..........FF......FF..FF..FF..BB..............FF..FF......FF..",
      "FF..........FF......FF..FF..FF..BB..............FF..FF......FF..",
      "FF..BB..FFBBRR..BB..FF..RR..RR..FFFFBBFFFFFFFFFFFF..RRBBFFBBFFFF",
      "FF..BB..FFBBRR..BB..FF..RR..RR..FFFFBBFFFFFFFFFFFF..RRBBFFBBFFFF",
      "....BB..........FF..BB..FF..........................FF..FF......",
      "....BB..........FF..BB..FF..........................FF..FF......",
      "FF..FFFFFFBBBBFFBB..FF..RR..RRFFRRFFBB..FFFFFFFFFFFFFF..FFFFRR..",
      "FF..FFFFFFBBBBFFBB..FF..RR..RRFFRRFFBB..FFFFFFFFFFFFFF..FFFFRR..",
      "BB..BB..FF..........FF..FF..BB......FF....FF....FF..........FF..",
      "BB..BB..FF..........FF..FF..BB......FF....FF....FF..........FF..",
      "FF..BB..RRFFRRFFRRFFRR..FFFFFF..FF..BBBBBB..BBBBFFFFRRBBFFFFRR..",
      "FF..BB..RRFFRRFFRRFFRR..FFFFFF..FF..BBBBBB..BBBBFFFFRRBBFFFFRR..",
      "....FF..............FF..BB......BB......FF..FF......FF..........",
      "....FF..............FF..BB......BB......FF..FF......FF..........",
      "RRFFRR..BBFFBBFFRR..RR..FF..SSSSSSFFBB..RR..FF..BB..FF..FFFFFFFF",
      "RRFFRR..BBFFBBFFRR..RR..FF..SSSSSSFFBB..RR..FF..BB..FF..FFFFFFFF",
      "FF..FF..FF......FF..FF......FFFFFF..BBFFFF..BB..BB..BBFFBB..FF..",
      "FF..FF..FF......FF..FF......FFFFFF..BBFFFF..BB..BB..BBFFBB..FF..",
      "BB..FF..FF..BB..FF..BBBBRRFFFSSSSRFFBB..FF..BB..FFFFBB..FFFFFFFF",
      "BB..FF..FF..BB..FF..BBBBRRFFFSSSSRFFBB..FF..BB..FFFFBB..FFFFFFFF",
      "FF..FF........FFFF..BB..........BB......FF..BB......FF..FF..FF..",
      "FF..FF........FFFF..BB..........BB......FF..BB......FF..FF..FF..",
      "FF..FFFFFFBBFFFFFF..FFFFBB..FF..FF..BB..FF..FF..FF..BB..RR..RR..",
      "FF..FFFFFFBBFFFFFF..FFFFBB..FF..FF..BB..FF..FF..FF..BB..RR..RR..",
      "................BB......BB..FF..FF..BB..FF..FF..FF..FF..FFFFFF..",
      "................BB......BB..FF..FF..BB..FF..FF..FF..FF..FFFFFF..",
      "FFBBFFBBFFBBBB..RR..BBFFRRFFFF..FF..BBBBBBFFRRFFBB..FF..FF..BB..",
      "FFBBFFBBFFBBBB..RR..BBFFRRFFFF..FF..BBBBBBFFRRFFBB..FF..FF..BB..",
      "FF..........FF..BB..FF......BB..FF..................FF......BB..",
      "FF..........FF..BB..FF......BB..FF..................FF......BB..",
      "FF..FFFFFFFFFF..FF..FF..RRFFFFFFFFFFRRBBBBFFFFFFBBBBBBFFBBBBRR..",
      "FF..FFFFFFFFFF..FF..FF..RRFFFFFFFFFFRRBBBBFFFFFFBBBBBBFFBBBBRR..",
      "................BB..FF..FF......................................",
      "................BB..FF..FF......................................",
      "FF..FFFFBBFFFFFFFFBBBB..BB...RSSR...FFFFRRFFFFFFBBFFFFFFFFBBFF..",
      "FF..FFFFBBFFFFFFFFBBBB..BB...RRRR...FFFFRRFFFFFFBBFFFFFFFFBBFF..",
      "FF......................FF...RQQR...FF..........................",
      "FF......................FF...RQQR...FF.........................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 8
      },
      {
        "col": 62,
        "row": 8
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 5,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-29",
      "label": "秋枫落叶",
      "baseColor": "#d7b999",
      "accentColor": "#e5ccb0",
      "detailColor": "#8e846e",
      "pattern": "autumn_leaves",
      "seed": 3121
    }
  },
  {
    "id": "stage-30",
    "name": "30 怒海航母",
    "subtitle": "第 3 章 · 航母甲板",
    "chapter": 3,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................................................",
      "....IIIIIIIIIIIIII............................IIIIIIIIIIIIII....",
      "................................................................",
      "..FFFFFWWWWWWWWIIIIWWWWWWWWWWW..WWWWWWWWWWWWWIIIIWWWWWWWWFFFFF..",
      "....FFFWWWWWWWWIIIIWWWWWWWWWWWWWWWWWWWWWWWWWWIIIIWWWWWWWWFFF....",
      "....FFFWWWWWWWWIIIIWWWWWWWWWWWWWWWWWWWWWWWWWWIIIIWWWWWWWWFFF....",
      "WFFFFFFWWWWWWWWIIIIWWWWWWWWWWWWWWWWWWWWWWWWWWIIIIWWWWWWWWFFFFFFW",
      "WWWWWWWWWWWWWWWBBBBWWWWWWWWWWWWWWWWWWWWWWWWWWBBBBWWWWWWWWWWWWWWW",
      "WWWWWWWWWWWWWWWBBBBWWWWWWWSSSSSSSSSSSSWWWWWWWBBBBWWWWWWWWWWWWWWW",
      "WWWWWWWWWWWWWWWIIIIWWWWWWWSSRRRRRRRRSSWWWWWWWIIIIWWWWWWWWWWWWWWW",
      "WWWWWWWWWWWWWWWIIIIWWWWWWWSSRREEEERRSSWWWWWWWIIIIWWWWWWWWWWWWWWW",
      "WWWWWWWSSSSSSSSIIIISSSSSSSSSRREEEERRSSSSSSSSSIIIISWWWWWWWWWWWWWW",
      "WWWWWWWSRRRRRRRRRRRRRRRRRRSSRRRRRRRRSSRRRRRRRIIIISWWWWWWWWWWWWWW",
      "WWWWWWWSRREEEEEEEEERRBBBBRSSSSSSSSSSSSRRRRRRRRRRRSSSSWWWWWWWWWWW",
      "WWWWWWWSRRRRRRRRRRRRRBRRBRRRRRRRRRRRRRRREEEEEEEEEEERSWWWWWWWWWWW",
      "WWWWWWWSRRRIIIIIIIIIIBBBBIIIIIIIIIIIIIIIIIIIIRRRRRRRSSSSWWWWWWWW",
      "WWWWWWWSRRRIIIIIIIIIIIIIIIIIIIIIIIIIIIBRRRBIIRRRRRRRSRRSWWWWWWWW",
      "WWWWWWWSRIIIIIIIIIIIIIIIIIIIIIIIIIIIIIBBBBBIIIIIIIIIIIRSSSWWWWWW",
      "WWWWWWWSR.............................................RSSSSWWWWW",
      "WWWWWWWSR...BBB...BBB...BBB...BBB...BBB...BBB.........RSSSSWWWWW",
      "WWWWWWWSR.............................................RSSSSWWWWW",
      "WWWWWWWSRIIIBBBBBIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIRSSSWWWWWW",
      "WWWWWWWSRRRRBRRRBIIIIIIIIIIIIIIIIIIIIIIIIIRRRRRRRRRRSRRSWWWWWWWW",
      "WWWWWWWSRRRRBBBBBIIIIIIIIIIIIIIIIIIIIIIIEEEEEEEEERRRSSSSWWWWWWWW",
      "WWWWWWWSRRRRRRRRRRRRRRRRRRRRBBBBBBRRRRRRRRRRRRRRRRRRSWWWWWWWWWWW",
      "WWWWWWWSRRRRRSSRRRRRRRRRRRRRBRRRRBRRRSSRRRRRRRRRRSSSSWWWWWWWWWWW",
      "WWWWWWWSRRRRRSSRRRRRRRRRRRRRBBBBBBRRRSSRRIIIIRRRRSWWWWWWWWWWWWWW",
      "WWWWWWWSSSSSSSSRRRRRRRRRRRRRRRRRRRRRRSSSSIIIISSSSSWWWWWWWWWWWWWW",
      "WWWWWWWWWWWWWSSSSSSIIIISSSSSSSSSSSSSSSSWWIIIIWWWWWWWWWWWWWWWWWWW",
      "WWWWWWWWWWWWWWWWWWWIIIIWWWWWWWWWWWWWWWWWWIIIIWWWWWWWWWWWWWWWWWWW",
      "WWWWWWWWWWWWWWWWWWWIIIIWWWWWWWWWWWWWWWWWWIIIIWWWWWWWWWWWWWWWWWWW",
      "WFFFFFFFFWWWWWWWWWWBBBBWWWWWWWWWWWWWWWWWWBBBBWWWWWWWWWWFFFFFFFFW",
      "WFFFFFFFFWWWWWWWWWWBBBBWWWWWWWWWWWWWWWWWWBBBBWWWWWWWWWWFFFFFFFFW",
      "WFFFFFFFFWWWWWWWWWWIIIIWWWWWWWWWWWWWWWWWWIIIIWWWWWWWWWWFFFFFFFFW",
      "WFFFFFFFFWWWWWWWWWWIIIIWWWWWWWWWWWWWWWWWWIIIIWWWWWWWWWWFFFFFFFFW",
      ".FFFFFFFF.................BBRRSSSSRRBB.................FFFFFFFF.",
      "..BBBBBBBBBBBB.IIIIII.....BBRRRRRRRRBB.....IIIIII.BBBBBBBBBBBB..",
      "..BRRRRRRRRRRB.IIIIII......................IIIIII.BRRRRRRRRRRB..",
      "..BRRRRRRRRRRB...............RSSR.................BRRRRRRRRRRB..",
      "..BBBBBBBBBBBB...............RRRR.................BBBBBBBBBBBB..",
      ".............................RQQR...............................",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 4
      },
      {
        "col": 62,
        "row": 4
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 5,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 5,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      }
    ],
    "initialPickups": [
      {
        "kind": "AMPHIBIOUS",
        "col": 22,
        "row": 40,
        "ttl": null
      },
      {
        "kind": "AMPHIBIOUS",
        "col": 40,
        "row": 40,
        "ttl": null
      }
    ],
    "groundStyle": {
      "id": "stage-30",
      "label": "航母甲板",
      "baseColor": "#a7b0ba",
      "accentColor": "#bac3cc",
      "detailColor": "#8e846e",
      "pattern": "carrier_deck",
      "seed": 3137
    }
  },
  {
    "id": "stage-31",
    "name": "31 罗马斗兽场",
    "subtitle": "第 4 章 · 斗兽场沙",
    "chapter": 4,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................................................",
      "................................................................",
      "..FFFFFFFFF..........................................FFFFFFFFF..",
      "..FFFFFFFFF..........................................FFFFFFFFF..",
      ".FFFFFFFFFF.............BBBSS......SSBBB.............FFFFFFFFFF.",
      ".FFFFFFFFFF.........BBBBBBBSS......SSBBBBBBB.........FFFFFFFFFF.",
      ".FFFFFFFFFF......BBBBRRRREESS......SSEERRRRBBBB......FFFFFFFFFF.",
      ".FFFFFFFFFF.......RRRRRRREERR......RREERRRRRRRB......FFFFFFFFFF.",
      "............B......RRRRRRRRRB......BRRRRRRRRR......B............",
      "...........BBR......RRBBBBBBB......BBBBBBBRR......RBB...........",
      ".........BBBRRSS.....BBB................BBB.....SSRRBBB.........",
      "........BBRRRRSSB...............................SSRRRRBB........",
      ".......BBRRRRRBBB..............................BBBRRRRRBB.......",
      "......BBRRRRRBB..................................BBRRRRRBB......",
      "......BRRRRRBB....................................BBRRRRRB......",
      ".....BEERRRBB..............III....III..............BBRRREEB.....",
      ".....BEERRBB..............IIIW....WIII..............BBRREEB.....",
      "..................RR.....IIIWIIIIIIWIII.....RR..................",
      "..................RR.........IIIIII.........RR..................",
      "..................RR.........IIIIII.........RR..................",
      "..................RR.........IIIIII.........RR..................",
      ".........................IIIWIIIIIIWIII.........................",
      ".....BEERRBB..............IIIW....WIII..............BBRREEB.....",
      ".....BEERRRBB..............III....III..............BBRRREEB.....",
      "......BRRRRRBB....................................BBRRRRRB......",
      "......BBRRRRRBB..................................BBRRRRRBB......",
      ".......BBRRRRRBBB..............................BBBRRRRRBB.......",
      "........BBRRRRSSB...............................SSRRRRBB........",
      ".........BBBRRSS.....BBB................BBB.....SSRRBBB.........",
      "...........BBR......RRBBBBBBB......BBBBBBBRR......RBB...........",
      ".FFFFFFFFFFFB......RRRRRRRRSS......SSRRRRRRRR......BFFFFFFFFFFF.",
      ".FFFFFFFFFFF......RRRRRRRRRSS......SSRRRRRRRRR......FFFFFFFFFFF.",
      ".FFFFFFFFFFF.....BBBBRRRRRRSS......SSRRRRRRBBBB.....FFFFFFFFFFF.",
      ".FFFFFFFFFFF........BBBBBBBBR......RBBBBBBBB........FFFFFFFFFFF.",
      ".FFFFFFFFFFFIIIIIIII......BBRRSSSSRRBB......IIIIIIIIFFFFFFFFFFF.",
      ".FFFFFFFFFFFIIIIIIII......BBRRRRRRRRBB......IIIIIIIIFFFFFFFFFFF.",
      ".FFBBBBBBBBFIBBBBBBB........................BBBBBBBIFBBBBBBBBFF.",
      ".FFBRRRRRRBFIBRRRRRB........................BRRRRRBIFBRRRRRRBFF.",
      ".FFBBBBBBBBFIBBBBBBB.........RSSR...........BBBBBBBIFBBBBBBBBFF.",
      ".............................RRRR...............................",
      ".............................RQQR...............................",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 8
      },
      {
        "col": 62,
        "row": 8
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-31",
      "label": "斗兽场沙",
      "baseColor": "#e0cfa8",
      "accentColor": "#ecdfbf",
      "detailColor": "#8e846e",
      "pattern": "arena_sand",
      "seed": 4013
    }
  },
  {
    "id": "stage-32",
    "name": "32 金字塔阶梯",
    "subtitle": "第 4 章 · 努比亚红砂",
    "chapter": 4,
    "cols": 64,
    "rows": 42,
    "grid": [
      "..IIIIIIIIIIIIIIIIIIIIIIIIIIII..IIIIIIIIIIIIIIIIIIIIIIIIIIIIII..",
      "..IIIIIIIIIIIIIIIIIIIIIIIIIIII..IIIIIIIIIIIIIIIIIIIIIIIIIIIIII..",
      "..IFFFFFFFFIIIIIIIIIIIIIIIIIII..IIIIIIIIIIIIIIIIIIIIIFFFFFFFFI..",
      "..IFFFFFFFFIIIIIIIIIIIIIIIIIII..IIIIIIIIIIIIIIIIIIIIIFFFFFFFFI..",
      "IIIFFFFFFFFIIIIIIIIIIIIIIIIIIISSSSIIIIIIIIIIIIIIIIIIIFFFFFFFFIII",
      "IIIFFFFFFFFIIIIIIIIIIIIIIIIIIISEESIIIIIIIIIIIIIIIIIIIFFFFFFFFIII",
      "....FFFFFFFIIIIIIIIIIIIIIIIIIISEESIIIIIIIIIIIIIIIIIIIFFFFFFF....",
      "....IIIIIIIIIIIIIIIIIIIIIIIIIISSSSIIIIIIIIIIIIIIIIIIIIIIIIII....",
      "IIIIIIIIIIIIIIIIIIIIIIIIIIISSSSSSSSSSIIIIIIIIIIIIIIIIIIIIIIIIIII",
      "IIIIIIIIIIIIIIIIIIIIIIIIIIISSRRRRRRSSIIIIIIIIIIIIIIIIIIIIIIIIIII",
      "IFFFFFFIIIIIIIIIIIIIIIIIIIISSRRRRRRSSIIIIIIIIIIIIIIIIIIIIFFFFFFI",
      "IFFFFFFIIIIIIIIIIIIIIIIIIIISSSSSSSSSSIIIIIIIIIIIIIIIIIIIIFFFFFFI",
      "IFFFFFFIIIIIIIIIIIIIIIIIBBBBBBBBBBBBBBBBIIIIIIIIIIIIIIIIIFFFFFFI",
      "IFWWWWFIIIIIIIIIIIIIIIIIBRRREERRRREERRRBIIIIIIIIIIIIIIIIIFWWWWFI",
      "IFWWWWFIIIIIIIIIIIIIIIIIBRRREERRRREERRRBIIIIIIIIIIIIIIIIIFWWWWFI",
      "IFWWWWFIIIIIIIIIIIIIIIIIBBBBBBBBBBBBBBBBIIIIIIIIIIIIIIIIIFWWWWFI",
      "IFWWWWFIIIIIIIIIIIIIBB..BBBBBBBBBBBBBBBB..BBIIIIIIIIIIIIIFWWWWFI",
      "IFWWWWFIIIIIIIIIIIIIBR..RRRRRREEEERRRRRR..RBIIIIIIIIIIIIIFWWWWFI",
      "IFWWWWFIIIIIIIIIIIIIBR..RRRRRREEEERRRRRR..RBIIIIIIIIIIIIIFWWWWFI",
      "IFFFFFFIIIIIIIIIIIIIBB..BBBBBBEEEEBBBBBB..BBIIIIIIIIIIIIIFFFFFFI",
      "IFFFFFFIIIIIIIIIBBBBBB..BBBBBB....BBBBBB..BBBBBBIIIIIIIIIFFFFFFI",
      "IFFFFFFIIIIIIIIIBRRRRR..RRRRRR....RRRRRR..RRRRRBIIIIIIIIIFFFFFFI",
      "IIIIIIIIIIIIIIIIBRRRRR....................RRRRRBIIIIIIIIIIIIIIII",
      "IIIIIIIIIIIIIIIIBBBBBB....................BBBBBBIIIIIIIIIIIIIIII",
      "IIIIIIIIIIIIBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBIIIIIIIIIIII",
      "IIIIIIIIIIIIBRRRRRRRRRRRRRRRRRBBBBRRRRRRRRRRRRRRRRRBIIIIIIIIIIII",
      "IFFFFFFFFIIIBR....................................RBIIIFFFFFFFFI",
      "IFFFFFFFFIIIBB....................................BBIIIFFFFFFFFI",
      "IFFFFFFFBBBBBBBBBB...BBBBBBBBB....BBBBBBBBB...BBBBBBBBBBFFFFFFFI",
      "IFFFFFFFBRRRRRRRRR...RRRRRRRRR....RRRRRRRRR...RRRRRRRRRBFFFFFFFI",
      "IFFFFFFFBRRRRRRRRR...RRRRRRRRR....RRRRRRRRR...RRRRRRRRRBFFFFFFFI",
      "IFWWWWWFBBBBBBBBBB...BBBBBBBBB....BBBBBBBBB...BBBBBBBBBBFWWWWWFI",
      "IFWWWWWFFIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIFFWWWWWFI",
      "IFWWWWWFFIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIFFWWWWWFI",
      "IFWWWWWFFIIBBBBBBBBBBIII..BBRRSSSSRRBB..IIIBBBBBBBBBBIIFFWWWWWFI",
      "IFFFFFFFFIIBRRSSSSRRBIII..BBRRRRRRRRBB..IIIBRRSSSSRRBIIFFFFFFFFI",
      "IIIIIIIIIIIBRRSSSSRRBIIIIIIIIIIIIIIIIIIIIIIBRRSSSSRRBIIIIIIIIIII",
      "....BBBBBBBBBBBBBBBBB......................BBBBBBBBBBBBBBBBB....",
      "....BRRRRRRB.................RSSR...................BRRRRRRB....",
      "....BBBBBBBB.................RRRR...................BBBBBBBB....",
      ".............................RQQR...............................",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 6
      },
      {
        "col": 62,
        "row": 6
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-32",
      "label": "努比亚红砂",
      "baseColor": "#dbb692",
      "accentColor": "#e8c9aa",
      "detailColor": "#8e846e",
      "pattern": "red_sandstone",
      "seed": 4027
    }
  },
  {
    "id": "stage-33",
    "name": "33 十字能源高速",
    "subtitle": "第 4 章 · 高速沥青",
    "chapter": 4,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................................................",
      "................................................................",
      "...........................E....II..E...........................",
      "...........................E....II..E...........................",
      "......BBBBBBBBB............E..IIII..E............BBBBBBBBB......",
      "......BRRRRRRRB..FFFFFFF...E..IIII..E...FFFFFFF..BRRRRRRRB......",
      "......BRRRRRRRB..FFFFFFF...E..IIII..E...FFFFFFF..BRRRRRRRB......",
      "......BBBBBBBBB..FFFFFFF......IIII......FFFFFFF..BBBBBBBBB......",
      ".................FFFFFFF......IIII......FFFFFFF.................",
      ".................FFFFFFF......IIII......FFFFFFF.................",
      ".................FFFFFFF......IIII......FFFFFFF.................",
      "...WWWWWW.....SSSS............IIII............SSSS.....WWWWWW...",
      "...WWWWWW.....SSSS.........E..IIII..E.........SSSS.....WWWWWW...",
      "...WWWWWW.....................IIII.....................WWWWWW...",
      "..............................IIII..............................",
      "..EEEEEEE.....EEEEE....EE...SSIIIISS...EE....EEEEE.....EEEEEEE..",
      "...........................SSSIIIISSS...........................",
      "..........................SSS.SSSS.SSS..........................",
      "..IIIIIIIIIIIIIIIIIIIIIIIIIIIISEESIIIIIIIIIIIIIIIIIIIIIIIIIIII..",
      "..IIIIIIIIIIIIIIIIIIIIIIIIIIIISEESIIIIIIIIIIIIIIIIIIIIIIIIIIII..",
      "..........................SSS.SSSS.SSS..........................",
      "...........................SSSIIIISSS...........................",
      "..EEEEEEE.....EEEEE....EE...SSIIIISS...EE....EEEEE.....EEEEEEE..",
      "..............................IIII..............................",
      ".................FFFFFFF......IIII......FFFFFFF.................",
      "......BBBBBBBBB..FFFFFFF......IIII......FFFFFFF..BBBBBBBBB......",
      "......BRRRRRRRB..FFFFFFF......IIII......FFFFFFF..BRRRRRRRB......",
      "......BRRRRRRRB..FFFFFFF......IIII......FFFFFFF..BRRRRRRRB......",
      "......BBBBBBBBB..FFFFFFF......IIII......FFFFFFF..BBBBBBBBB......",
      ".................FFFFFFF......IIII......FFFFFFF.................",
      "...........................E..IIII..E...........................",
      "...WWWWWWW.................E..IIII..E.................WWWWWWW...",
      "...WWWWWWW.................E..IIII..E.................WWWWWWW...",
      "...WWWWWWW............................................WWWWWWW...",
      ".............BBBBBBBBB....BBRRSSSSRRBB....BBBBBBBBB.............",
      ".............BRRRRRRRB....BBRRRRRRRRBB....BRRRRRRRB.............",
      "...BBBBBBBB..BBBBBBBBB....................BBBBBBBBB..BBBBBBBB...",
      "...BRRRRRRB..........................................BRRRRRRB...",
      "...BBBBBBBB..................RSSR....................BBBBBBBB...",
      ".............................RRRR...............................",
      ".............................RQQR...............................",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 6
      },
      {
        "col": 62,
        "row": 6
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-33",
      "label": "高速沥青",
      "baseColor": "#b4bac0",
      "accentColor": "#c6ccd2",
      "detailColor": "#8e846e",
      "pattern": "highway_asphalt",
      "seed": 4049
    }
  },
  {
    "id": "stage-34",
    "name": "34 电磁囚笼",
    "subtitle": "第 4 章 · 法拉第网板",
    "chapter": 4,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................................................",
      "..IIIBRRRRRRRRBIIIIIIIIIIIIIII..IIIIIIIIIIIIIIIIIBRRRRRRRRBIII..",
      "..IIIBBBBBBBBBBIIIIIIIIIIIIIWW..WWWWIIIIIIIIIIIIIBBBBBBBBBBIII..",
      "..IIIIIIIIIIIIIIIIIIIIIIIIIIWW..WWWWIIIIIIIIIIIIIIIIIIIIIIIIII..",
      ".IIISEEEBBBBEEESIISEEEBBBBEEESIIIISEEEBBBBEEESIISEEEBBBBEEESIII.",
      ".IIIEIIIIIIIIIIEIIEIIIIIIIIIIEIIIIEIIIIIIIIIIEIIEIIIIIIIIIIEIII.",
      ".IIIEIIBBBBBBIIEIIEIIBBBBBBIIEIIIIEIIBBBBBBIIEIIEIIBBBBBBIIEIII.",
      ".IIIRIIBRRRRBIIRIIRIIBRRRRBIIRIIIIRIIBRRRRBIIRIIRIIBRRRRBIIRIII.",
      ".IIIRIIBRRRRBIIRIIRIIBRRRRBIIRIIIIRIIBRRRRBIIRIIRIIBRRRRBIIRIII.",
      ".IIIEIIBBBBBBIIEIIEIIBBBBBBIIEIIIIEIIBBBBBBIIEIIEIIBBBBBBIIEIII.",
      "....EIIIIIIIIIIEIIEIIIIIIIIIIEIIIIEIIIIIIIIIIEIIEIIIIIIIIIIE....",
      "....SEEEBBBBEEESIISEEEBBBBEEESIIIISEEEBBBBEEESIISEEEBBBBEEES....",
      ".FIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIF.",
      ".FIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIF.",
      ".FFFSEEEBBBBEEESIISEEEBBBBEEESIIIISEEEBBBBEEESIISEEEBBBBEEESFFF.",
      ".FFFEFFFFFFIIIIEIIEIIIFFFFFFFEIIIIEFFFFFFFIIIEIIEIIIIFFFFFFEFFF.",
      ".FFFEFFBBBBBBWIEIIEIIBBBBBBFFEIIIIEFFBBBBBBIIEIIEIWBBBBBBFFEFFF.",
      ".FFFRFFBRRRRBWIRIIRIIBRRRRBFFRIIIIRFFBRRRRBIIRIIRIWBRRRRBFFRFFF.",
      ".FFFRFFBRRRRBWIRIIRIIBRRRRBFFRIIIIRFFBRRRRBIIRIIRIWBRRRRBFFRFFF.",
      ".FFFEFFBBBBBBWIEIIEIIBBBBBBFFEIIIIEFFBBBBBBIIEIIEIWBBBBBBFFEFFF.",
      ".FFFEFFFFFFWWWIEIIEIIIFFFFFFFEIIIIEFFFFFFFIIIEIIEIWWWFFFFFFEFFF.",
      ".FFFSEEEBBBBEEESIISEEEBBBBEEESIIIISEEEBBBBEEESIISEEEBBBBEEESFFF.",
      ".FIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIF.",
      ".FIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIF.",
      ".FFFSEEEBBBBEEESIISEEEBBBBEEESIIIISEEEBBBBEEESIISEEEBBBBEEESFFF.",
      ".FFFEFFFFFFIIIIEIIEIIIIIIIIIIEIIIIEIIIIIIIIIIEIIEIIIIFFFFFFEFFF.",
      ".FFFEFFBBBBBBIIEIIEIIBBBBBBIIEIIIIEIIBBBBBBIIEIIEIIBBBBBBFFEFFF.",
      ".FFFRFFBRRRRBIIRIIRIIBRRRRBIIRIIIIRIIBRRRRBIIRIIRIIBRRRRBFFRFFF.",
      ".FFFRFFBRRRRBIIRIIRIIBRRRRBIIRIIIIRIIBRRRRBIIRIIRIIBRRRRBFFRFFF.",
      ".FFFEFFBBBBBBIIEIIEIIBBBBBBIIEIIIIEIIBBBBBBIIEIIEIIBBBBBBFFEFFF.",
      ".FFFEFFFFFFIIIIEIIEIIIIIIIIIIEIIIIEIIIIIIIIIIEIIEIIIIFFFFFFEFFF.",
      ".FFFSEEEBBBBEEESIISEEEBBBBEEESIIIISEEEBBBBEEESIISEEEBBBBEEESFFF.",
      ".FFFFFFFFFFIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIFFFFFFFFFF.",
      ".FFFFFFFFFFIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIFFFFFFFFFF.",
      ".IIBBBBBBBBBBBIIIIIIIIII..BBRRSSSSRRBB..IIIIIIIIIIBBBBBBBBBBBII.",
      ".IIBRRRRRRRRRBIIBBBBBBBB..BBRRRRRRRRBB..BBBBBBBBIIBRRRRRRRRRBII.",
      ".IIBRRRRRRRRRBIIBRRRRRRBIIIIIIIIIIIIIIIIBRRRRRRBIIBRRRRRRRRRBII.",
      "...BBBBBBBBBBB..BBBBBBBB................BBBBBBBB..BBBBBBBBBBB...",
      ".............................RSSR...............................",
      "...FFFFFFFFFFFF..............RRRR................FFFFFFFFFFFF...",
      "...FFFFFFFFFFFF..............RQQR................FFFFFFFFFFFF...",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 10
      },
      {
        "col": 62,
        "row": 10
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-34",
      "label": "法拉第网板",
      "baseColor": "#b7c2c4",
      "accentColor": "#c9d4d6",
      "detailColor": "#8e846e",
      "pattern": "faraday_mesh",
      "seed": 4057
    }
  },
  {
    "id": "stage-35",
    "name": "35 中国结",
    "subtitle": "第 4 章 · 青玉庭砖",
    "chapter": 4,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................................................",
      "................................................................",
      "..FFFFFFFFFFIIIIIIIIIIIIIIIIII..IIIIIIIIIIIIIIIIIIIIFFFFFFFFFF..",
      "..FFFFFFFFFFIIIIIIIIIIIIIIIIBB..RRBBIIIIIIIIIIIIIIIIFFFFFFFFFF..",
      ".FFFFFFFFFFFIIIIIIIIIIIIIIBRR......RRBIIIIIIIIIIIIIIFFFFFFFFFFF.",
      ".FFFFFFFFFFFIIIIIIIIIIIIIIBRB......BRBIIIIIIIIIIIIIIFFFFFFFFFFF.",
      ".FFFFFFFFFFFIIIIIIIIIIIIIIBRRBBBBBBRRBIIIIIIIIIIIIIIFFFFFFFFFFF.",
      ".FFFFFFFFFFFIIIIIIIIIIIIIIIIBBSSSSBBIIIIIIIIIIIIIIIIFFFFFFFFFFF.",
      "....FFFFFFFFIIIIIIIIIIIIIIIBBRSSSSBBBIIIIIIIIIIIIIIIFFFFFFFF....",
      "....FFFFFFFFIIIIIIIIIIIIIBBBRR....RRBBIIIIIIIIIIIIIIFFFFFFFF....",
      ".FFFFFFFFFFFIIIIIIIIIIIIBBRRBB....BRRBBBIIIIIIIIIIIIFFFFFFFFFFF.",
      ".FFFFFFFFFFFIIIIIIIIIIBBBRRBBB....BBBRRBBIIIIIIIIIIIFFFFFFFFFFF.",
      "..IIIIIIIIIIIIIIIIIIBBRRBBBBBR....BBBBBBRRBIIIIIIIIIIIIIIIIIII..",
      "..IWWWWWWIIIIIIIIIIBBRRRBBBBRRBBBBRRBBBBRRBBBIIIIIIIIIIWWWWWWI..",
      "..IWWWWWWIBBBBBBIBBBRRBBBBBBBBBBBBBBBBBBBBRRBBIIBBBBBBIWWWWWWI..",
      "..IWWWWWWBBBBBBBBBRRBBBBRBBBBBBBBBBBBBRBBBBRRBBBBBBBBBBWWWWWWI..",
      "..IWWWWWWBBBIIBBBRRBBBBRRBBBBBBBBBBBBBBRRBBBBRRBBBIIBBBWWWWWWI..",
      "..IWWWWWWBEEIBSBBB...RRBBBBBBBEEEEBBBIBBRRB...RBBSIIEEBWWWWWWI..",
      "..IWWWWWBBEEIBSBBB...RBBIBBBBBEEEEBBBIIBBBR...BBBSIIEEBBWWWWWI..",
      "..IWWWWWWBBIIBSBBB...RRBBBBBBBEEEEBBIIBBRRB...RBBSIIIBBWWWWWWI..",
      "..IWWWWWWBBBIIBBBRRBBBBRRBBBBBBBBBBBBBBRRBBBBRRBBBIIBBBWWWWWWI..",
      "..IWWWWWWBBBBBBBBBRRBBBBBBBBBIBBBIBBBBBBBBBRRBBBBBBBBBBWWWWWWI..",
      "..IIIIIIIIBBBBBBIBBBRRBBBBRRBBBIIBBRBBBBBBRRBBIIBBBBBBIIIIIIII..",
      "..IIIIIIIIIIIIIIIIIBBRRRBBBBRRBBBBRRBBBBRRBBBIIIIIIIIIIIIIIIII..",
      ".FFFFFFFFFFFFIIIIIIIBBRRRBBBBR....BBBBRRRRBIIIIIIIIFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFIIIIIIIIIBBBRRBBB....BBBRRBBBIIIIIIIIIFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFIIIFFIIIIIIBBRRBB....BRRBBBIIIIIIFFIIIFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFIIIFFIIIIIIIBBBRR....RRBBIIIIIIIIFFIIIFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFIIIFFIIIIIIIIIBBRSSSSBBBIIIIIIIIIFFIIIFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFIIIFFIIIIBBBIIIBBSSSSBIIIIBBBIIIIFFIIIFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFIIIFFIIIIBRBIIIIIBBBBIIIIIBRBIIIIFFIIIFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFIIIFFIIIIBRBIIIIIIIIIIIIIIBRBIIIIFFIIIFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFIIIFFIIIIBRBIIIIIIIIIIIIIIBRBIIIIFFIIIFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFIIIFFIIIIBRBIIIIIIIIIIIIIIBRBIIIIFFIIIFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFIFFFFFFFFBB..BBRRSSSSRRBB..BBFFFFFFFFIFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFIFFFFFFFFII..BBRRRRRRRRBB..IIFFFFFFFFIFFFFFFFFFFFF.",
      ".FFBBBBBBBBBF.FFFFFFFF....................FFFFFFFF.FBBBBBBBBBFF.",
      ".FFBRRRRRRRBF.FFFFFFFF....................FFFFFFFF.FBRRRRRRRBFF.",
      "...BBBBBBBBB.................RSSR...................BBBBBBBBB...",
      ".............................RRRR...............................",
      ".............................RQQR...............................",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 8
      },
      {
        "col": 62,
        "row": 8
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 5,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-35",
      "label": "青玉庭砖",
      "baseColor": "#bdd0c4",
      "accentColor": "#cfe0d5",
      "detailColor": "#8e846e",
      "pattern": "emerald_jade",
      "seed": 4073
    }
  },
  {
    "id": "stage-36",
    "name": "36 南北双生态",
    "subtitle": "第 4 章 · 桦林冻原",
    "chapter": 4,
    "cols": 64,
    "rows": 42,
    "grid": [
      "..IIIIIIIIIIIIIIIIIIIIIIIIIIII..IIIIIIIIIIIIIIIIIIIIIIIIIIIIII..",
      "..IIIIIIIIIIIIIIIIIIIIIIIIIIII..IIIIIIIIIIIIIIIIIIIIIIIIIIIIII..",
      "..IISSSSSSSSIIRRRRRRRRRRIIIIII..IIIIIIIIRRRRRRRRRRIISSSSSSSSII..",
      "..IISSSSSSSSIIRSSSSSSSSRIISSSS..SSSSSSIIRSSSSSSSSRIISSSSSSSSII..",
      "IIIISSSSSSSSIIRRRRRRRRRRIISSSEEEEEESSSIIRRRRRRRRRRIISSSSSSSSIIII",
      "IIIIIIIIIIIIIIIIIIIIIIIIIISSSSSSSSSSSSIIIIIIIIIIIIIIIIIIIIIIIIII",
      "....IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII....",
      "....RRRRRRIIIEEIIIRRRRRRRRIIIIIIIIIIIIRRRRRRRRIIIEEIIIRRRRRR....",
      "IIIRRRRRRRIIIEEIIIRSSSSSSRIIRRRRRRRRIIRSSSSSSRIIIEEIIIRRRRRRRIII",
      "IIIRRRRRRRIIIEEIIIRSSSSSSRIIRRRRRRRRIIRSSSSSSRIIIEEIIIRRRRRRRIII",
      "IIIIIIIIIIIIIEEIIIRRRRRRRRIIRRRRRRRRIIRRRRRRRRIIIEEIIIIIIIIIIIII",
      "IIIIIIIIIIIIIEEIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIEEIIIIIIIIIIIII",
      "IIIIIISSSSSSIEEIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIEEISSSSSSIIIIII",
      "IIIIIISSSSSSIEEIIBBBBBBBBBIIEEEEEEEEIIBBBBBBBBBIIEEISSSSSSIIIIII",
      "IIIIIISSSSSSIIIIIBRRRRRRRBIIEEEEEEEEIIBRRRRRRRBIIIIISSSSSSIIIIII",
      "IIIIIIIIIIIIIIIIIBBBBBBBBBIIIIIIIIIIIIBBBBBBBBBIIIIIIIIIIIIIIIII",
      "IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII",
      "WWWWWWWW....WWWWWWWWWW....WWWW....WWWW....WWWWWWWWWW....WWWWWWWW",
      "WWWWWWWW....WWWWWWWWWW....WWWW....WWWW....WWWWWWWWWW....WWWWWWWW",
      "WWWWWWWW....WWWWWWWWWW....WWWW....WWWW....WWWWWWWWWW....WWWWWWWW",
      "FFFFFFFFFFFF..FFFFFFFFFF..FFFFFFFFFFFF..FFFFFFFFFF..FFFFFFFFFFFF",
      "FFBBBBBBBBBF..BBBBBBBBBF..BBBB....BBBB..FBBBBBBBBB..FBBBBBBBBBFF",
      "FFBRRRRRRRBF..BRRRRRRRBF..BRRR....RRRB..FBRRRRRRRB..FBRRRRRRRBFF",
      "FFBRRRRRRRBF..BRRRRRRRBF..BRRR....RRRB..FBRRRRRRRB..FBRRRRRRRBFF",
      "FFBBBBBBBBBF..BBBBBBBBBF..BBBB....BBBB..FBBBBBBBBB..FBBBBBBBBBFF",
      "FF............................................................FF",
      "FF............................................................FF",
      "FFFFBBBBBBBB..FFBBBBBBBB..FBBBBBBBBBBF..BBBBBBBBFF..BBBBBBBBFFFF",
      "FFFFBRRRRRRB..FFBRRRRRRB..FBRRRRRRRRBF..BRRRRRRBFF..BRRRRRRBFFFF",
      "FFFFBRRRRRRB..FFBRRRRRRB..FBRRRRRRRRBF..BRRRRRRBFF..BRRRRRRBFFFF",
      "FFFFBBBBBBBB..FFBBBBBBBB..FBBBBBBBBBBF..BBBBBBBBFF..BBBBBBBBFFFF",
      "FFFFFFFFFFFF..FFFFFFFFFF..FFFFFFFFFFFF..FFFFFFFFFF..FFFFFFFFFFFF",
      "FFFFFFFFFFFF..FFFFFFFFFF..FFFFFFFFFFFF..FFFFFFFFFF..FFFFFFFFFFFF",
      "FFBBBBBBBBBB..FFFFFFFFFF..FFFFFFFFFFFF..FFFFFFFFFF..BBBBBBBBBBFF",
      "FFBRRRRRRRRB..FBBBBBBBBF..BBRRSSSSRRBB..FBBBBBBBBF..BRRRRRRRRBFF",
      "FFBRRRRRRRRB..FBRRRRRRBF..BBRRRRRRRRBB..FBRRRRRRBF..BRRRRRRRRBFF",
      "FFBBBBBBBBBBFFFBBBBBBBBFFFFFFFFFFFFFFFFFFBBBBBBBBFFFBBBBBBBBBBFF",
      "FFFFFFFFFFFFFFFFFFFFFFFFF..............FFFFFFFFFFFFFFFFFFFFFFFFF",
      "FFFFFFFFFFFFFFFFBBBBBBBBF....RSSR......FBBBBBBBBFFFFFFFFFFFFFFFF",
      "....FFFFFFFFFF..BBBBBBBB.....RRRR.......BBBBBBBB..FFFFFFFFFF....",
      "....FFFFFFFFFF..BBBBBBBB.....RQQR.......BBBBBBBB..FFFFFFFFFF....",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 6
      },
      {
        "col": 62,
        "row": 6
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-36",
      "label": "桦林冻原",
      "baseColor": "#c9cdb9",
      "accentColor": "#d9ddcb",
      "detailColor": "#8e846e",
      "pattern": "bamboo_earth",
      "seed": 4091
    }
  },
  {
    "id": "stage-37",
    "name": "37 狙击长廊",
    "subtitle": "第 4 章 · 靶道水泥",
    "chapter": 4,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................................................",
      "..IIIIIIIIIIIIIIIIIIIIIIIIIIII..IIIIIIIIIIIIIIIIIIIIIIIIIIIIII..",
      "..IIIIIIIIIIIIIIIIIIIIIIIIIIII..IIIIIIIIIIIIIIIIIIIIIIIIIIIIII..",
      "..IIIIIIIISSIIIIIIIIEEIIIIIIII..IIIIIIIIIIEEIIIIIIIISSIIIIIIII..",
      ".IBBBBBBBBSSIIIIIIIIEEBBBBBBBBIEEIIIIIIIIIEEBBBBBBBBSSIIIIIIIII.",
      ".IBRRRRRRBSSIIIIIIIIEEBRRRRRRBIEEIIIIIIIIIEEBRRRRRRBSSIIIIIIIII.",
      "....BBBBBBSSIIIIIIIIEEBBBBBBBBIEEIIIIIIIIIEEBBBBBBBBSSIIIIII....",
      "....IIIIIISSBBBBBBBBEEIIIIIIIIIEEIBBBBBBBBEEIIIIIIIISSBBBBBB....",
      ".IIIIIIIIISSBRRRRRRBEEFFFFFFFFIEEIBRRRRRRBEEIIIIIIIISSBRRRRRRBI.",
      ".IIIIIIIIIIIBBBBBBBBIIFFFFFFFFIIIIBBBBBBBBIIIIIIIIIIIIBBBBBBBBI.",
      ".IIIIIIIIIIIIIIIIIIIIIFFFFFFFFIIIIFFFFFFFFIIIIIIIIIIIIIIIIIIIII.",
      ".IIIIIIIIIIIIIIIIIIIIIFFFFFFFFIIIIFFFFFFFFIIIIIIIIIIIIIIIIIIIII.",
      ".IBBBIIBBBSSIIIIIIIIEEBBBIIBBBSSSSFFFFFFFFEEBBBIIBBBSSFFFFFFFFI.",
      ".IBRRIIRRBSSIIIIIIIIEEBRRIIRRBSSSSFFFFFFFFEEBRRIIRRBSSFFFFFFFFI.",
      ".IBBBIIBBBSSIIIIIIIIEEBBBIIBBBSSSSFFFFFFFFEEBBBIIBBBSSFFFFFFFFI.",
      ".IFFFFFFFFSSBBBIIBBBEEFFFFFFFFSSSSBBBIIBBBEEWWWIIWWWSSBBBIIBBBI.",
      ".IFFFFFFFFSSBRRIIRRBEEFFFFFFFFIEEIBRRIIRRBEEWWWIIWWWSSBRRIIRRBI.",
      ".IFFFFFFFFSSBBBIIBBBEEFFFFFFFFIEEIBBBIIBBBEEIIIIIIIISSBBBIIBBBI.",
      ".IFFFFFFFFIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIFFFFFFFFI.",
      ".IFFFFFFFFIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIFFFFFFFFI.",
      ".IFFFFFFFFIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIFFFFFFFFI.",
      ".IBBBBBBBBSSIIIIIIIIEEBBBBBBBBIEEIIIIIIIIIEEBBBBBBBBSSFFFFFFFFI.",
      ".IBRRRRRRBSSIIIIIIIIEEBRRRRRRBSSSSFFFFFFFFEEBRRRRRRBSSFFFFFFFFI.",
      ".IBBBBBBBBSSIIIIIIIIEEBBBBBBBBSSSSFFFFFFFFEEBBBBBBBBSSFFFFFFFFI.",
      ".IIIIIIIIISSBBBBBBBBEEFFFFFFFFSSSSBBBBBBBBEEIIIIIIIISSBBBBBBBBI.",
      ".IIIIIIIIISSBRRRRRRBEEFFFFFFFFSSSSBRRRRRRBEEIIIIIIIISSBRRRRRRBI.",
      ".IIIIIIIIISSBBBBBBBBEEFFFFFFFFFEEFBBBBBBBBEEIIIIIIIISSBBBBBBBBI.",
      ".IIIIIIIIIIIIIIIIIIIIIFFFFFFFFIIIIFFFFFFFFIIIIIIIIIIIIIIIIIIIII.",
      ".IIIIIIIIIIIIIIIIIIIIIFFFFFFFFIIIIFFFFFFFFIIIIIIIIIIIIIIIIIIIII.",
      ".IBBBBBBBBIIBBBBBBBBIIBBBBBBBBIIIIBBBBBBBBIIBBBBBBBBIIBBBBBBBBI.",
      ".IBRRRRRRBSSBRRRRRRBEEBRRRRRRBIEEIBRRRRRRBEEBRRRRRRBSSBRRRRRRBI.",
      ".IBBBBBBBBSSBBBBBBBBEEBBBBBBBBIEEIBBBBBBBBEEBBBBBBBBSSBBBBBBBBI.",
      ".IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII.",
      ".IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII.",
      ".IIIIIIIIIIIIIIIIIIIIIII..BBRRSSSSRRBB..IIIIIIIIIIIIIIIIIIIIIII.",
      ".IIBBBBBBBBBIIBBBBBBBBBI..BBRRRRRRRRBB..IBBBBBBBBBIIBBBBBBBBBII.",
      ".IIBRRRRRRRBIIBRRRRRRRBIIIIIIIIIIIIIIIIIIBRRRRRRRBIIBRRRRRRRBII.",
      "...BRRRRRRRB..BRRRRRRRB..................BRRRRRRRB..BRRRRRRRB...",
      "...BBBBBBBBB..BBBBBBBBB......RSSR........BBBBBBBBB..BBBBBBBBB...",
      ".............................RRRR...............................",
      ".............................RQQR...............................",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 6
      },
      {
        "col": 62,
        "row": 6
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-37",
      "label": "靶道水泥",
      "baseColor": "#c1c4bc",
      "accentColor": "#d2d5ce",
      "detailColor": "#8e846e",
      "pattern": "sniper_lanes",
      "seed": 4111
    }
  },
  {
    "id": "stage-38",
    "name": "38 环岛水城",
    "subtitle": "第 4 章 · 人字港砖",
    "chapter": 4,
    "cols": 64,
    "rows": 42,
    "grid": [
      "..FFFFFFFFFFFFFFFFFFFFFFFFFFFF..FFFFFFFFFFFFFFFFFFFFFFFFFFFFFF..",
      "..FFFFFFFFFFFFFFFFFFFFFFFFFFFF..FFFFFFFFFFFFFFFFFFFFFFFFFFFFFF..",
      "..FFFFFFFFFFFFFFFFFFFFFFFWWWBB....BBWWWFFFFFFFFFFFFFFFFFFFFFFF..",
      "..FFFFIIIIIIIIIIIIIIWWWWWWWWBB....BBWWWWWWWWIIIIIIIIIIIIIIFFFF..",
      "FFFFFFIIIIIIIIIIIWWWWWWWWWWWBB....BBWWWWWWWWWWWIIIIIIIIIIIFFFFFF",
      "FFFFFFIIIIIIIIWWWWWWWWWWWWWWBB....BBWWWWWWWWWWWWWWIIIIIIIIFFFFFF",
      "FFFFFFIIIIIIWWWWWWWWWWWWWWBBBB....BBBBWWWWWWWWWWWWWWIIIIIIFFFFFF",
      "FFFFFFIIIIWWWWWWWWWWWIBBBBBBBB....BBBBBBBBIWWWWWWWWWWWIIIIFFFFFF",
      "....FFIIIWWWWWWWWWWBBBBRRRRRBB....BBRRRRRBBBBWWWWWWWWWWIIIFF....",
      "....FFIIWWWWWWWWIB...RRRBBBBBB....BBBBBBRRR...BIWWWWWWWWIIFF....",
      "FFFFFFIWWWWWWWFFFF...BBBIWWWBB....BBWWWIBBB...FFFFWWWWWWWIFFFFFF",
      "FFFFFFWWWWWWWIFFFF...BWWWWWWBB....BBWWWWWWB...FFFFIWWWWWWWFFFFFF",
      "FFFFFWWWWWWWBBFFFFBBWWWWWWWWEE....EEWWWWWWWWBBFFFFBBWWWWWWWFFFFF",
      "FFFFWWWWWWWIBBRRBBWWWWWWWWWIEE....EEIWWWWWWWWWBBRRBBIWWWWWWWFFFF",
      "FFFFWWWWWWWBBRRBBWWWWWWWWIIIBB....BBIIIWWWWWWWWBBRRBBWWWWWWWFFFF",
      "FFBBBBBBBBBBBBBBBBBBBEEBBBBSSR....RSSBBBBEEBBBBBBBBBBBBBBBBBBBFF",
      "FFBBBBBBBBBBBBBBBBBBBEEBBBBSSR....RSSBBBBEEBBBBBBBBBBBBBBBBBBBFF",
      "FF.............................EE.............................FF",
      "FF.............................EE.............................FF",
      "FF.........................SSR....RSS.........................FF",
      "FFBBBBBBBBBBBBBBBBBBBEEBBBBSSR....RSSBBBBEEBBBBBBBBBBBBBBBBBBBFF",
      "FFFWWWWWWWBBRRRBIWWWWEEIIIBBBB....BBBBIIIEEWWWWIBRRRBBWWWWWWWFFF",
      "FFFFWWWWWWWBBRRBBWWWWWWWWIIIBB....BBIIIWWWWWWWWBBRRBBWWWWWWWFFFF",
      "FFFFWWWWWWWIBBRRBBWWWWWWWWWIEE....EEIWWWWWWWWWBBRRBBIWWWWWWWFFFF",
      "FFFFFWWWWWWWBBFFFFBBWWWWWWWWEE....EEWWWWWWWWBBFFFFBBWWWWWWWFFFFF",
      "FFFFFFWWWWWWWIFFFF...BWWWWWWBB....BBWWWWWWB...FFFFIWWWWWWWFFFFFF",
      "FFFFFFIWWWWWWWFFFF...BBBIWWWBB....BBWWWIBBB...FFFFWWWWWWWIFFFFFF",
      "FFFFFFIIWWWWWWWWIB...RRRBBBBBB....BBBBBBRRR...BIWWWWWWWWIIFFFFFF",
      "FFFFFFIIIWWWWWWWWWWBBBBRRRRRBB....BBRRRRRBBBBWWWWWWWWWWIIIFFFFFF",
      "FFFFFFIIIIWWWWWWWWWWWIBBBBBBBB....BBBBBBBBIWWWWWWWWWWWIIIIFFFFFF",
      "FFFFFFIIIIIIWWWWWWWWWWWWWWBBBB....BBBBWWWWWWWWWWWWWWIIIIIIFFFFFF",
      "FFFFFFIIIIIIIIWWWWWWWWWWWWWWBB....BBWWWWWWWWWWWWWWIIIIIIIIFFFFFF",
      "FFFFFFIIIIIIIIIIIWWWWWWWWWWWBB....BBWWWWWWWWWWWIIIIIIIIIIIFFFFFF",
      "FFFFFFFFFFFFFFFFFFFFWWWWWWWWBB....BBWWWWWWWWFFFFFFFFFFFFFFFFFFFF",
      "FFFFFFFFFFFFFFFFFFFFFFFF..BBRRSSSSRRBB..FFFFFFFFFFFFFFFFFFFFFFFF",
      "FFBBBBBBBBBBFFBBBBBBBFFF..BBRRRRRRRRBB..FFFBBBBBBBFFBBBBBBBBBBFF",
      "..BRRRRRRRRB..BRRRRRB......................BRRRRRB..BRRRRRRRRB..",
      "..BRRRRRRRRB..BBBBBBB......................BBBBBBB..BRRRRRRRRB..",
      "..BBBBBBBBBB.................RSSR...................BBBBBBBBBB..",
      ".............................RRRR...............................",
      ".............................RQQR...............................",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 8
      },
      {
        "col": 62,
        "row": 8
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 5,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 5,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      }
    ],
    "initialPickups": [
      {
        "kind": "AMPHIBIOUS",
        "col": 22,
        "row": 40,
        "ttl": null
      },
      {
        "kind": "AMPHIBIOUS",
        "col": 40,
        "row": 40,
        "ttl": null
      }
    ],
    "groundStyle": {
      "id": "stage-38",
      "label": "人字港砖",
      "baseColor": "#d0c4b2",
      "accentColor": "#dfd5c6",
      "detailColor": "#8e846e",
      "pattern": "herringbone_brick",
      "seed": 4127
    }
  },
  {
    "id": "stage-39",
    "name": "39 钢铁能量迷宫",
    "subtitle": "第 4 章 · 防滑菱纹钢",
    "chapter": 4,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................RR..SS......................SS..",
      "................................RR..SS......................SS..",
      "SS..SSSSSSSSEEEESSSSSSSSSSSSSS..SS..SS..EERRSSSSSSSSSS..SS..SS..",
      "SS..SSSSSSSSEEEESSSSSSSSSSSSSS..SS..SS..EERRSSSSSSSSSS..SS..SS..",
      "RR..RR......................SS..SS..SS..RR..........SS..RR..RR..",
      "RR..RR......................SS..SS..SS..RR..........SS..RR..RR..",
      "SS..SS..SSRREERRSSSSSSSSSS..EE..EE..SS..SSSSEESSSS..EE..EE..SS..",
      "SS..SS..SSRREERRSSSSSSSSSS..EE..EE..SS..SSSSEESSSS..EE..EE..SS..",
      "....SS..................SS..........RR..........SS..SS..SS......",
      "....SS..................SS..........RR..........SS..SS..SS......",
      "EE..SSRRSSSSSSSSSSRRSSSSSSSSSSRRSS..EESSEESSEE..SS..SS..EESSSS..",
      "EE..SSRRSSSSSSSSSSRRSSSSSSSSSSRRSS..EESSEESSEE..SS..SS..EESSSS..",
      "SS..........................EE......SS......SS..SS..SS..SS..SS..",
      "SS..........................EE......SS......SS..SS..SS..SS..SS..",
      "SS..SSSSEESSSSSSEEEESSSSEE..EE..EESSEE..SS..SS..SS..SS..EE..SS..",
      "SS..SSSSEESSSSSSEEEESSSSEE..EE..EESSEE..SS..SS..SS..SS..EE..SS..",
      "....RR..................SS..SS..........SS..SS..RR..SS..EE..RR..",
      "....RR..................SS..SS..........SS..SS..RR..SS..EE..RR..",
      "SS..SS..SSRRSSSSSSSSSS..EE..EESSEESSEESSSSRRSS..SS..EE..EE..SS..",
      "SS..SS..SSRRSSSSSSSSSS..EE..EESSEESSEESSSSRRSS..SS..EE..EE..SS..",
      "RR..SS..SS..........SS..SS..........EE..............SS..RR..SS..",
      "RR..SS..SS..........SS..SS..........EE..............SS..RR..SS..",
      "SS..EE..SSSSEEEESS..SS..EESSEESSEE..EE..SSSSEESSEESSSS..SS..SS..",
      "SS..EE..SSSSEEEESS..SS..EESSEESSEE..EE..SSSSEESSEESSSS..SS..SS..",
      "....SS..............RR..SS......SS..EE......RR......RR..RR......",
      "....SS..............RR..SS......SS..EE......RR......RR..RR......",
      "SS..SSEESSRRSSRREE..SS..EE..SS..SS..SSSSEE..SS..SS..SS..SSEESSRR",
      "SS..SSEESSRRSSRREE..SS..EE..SS..SS..SSSSEE..SS..SS..SS..SSEESSRR",
      "SS..SS..........RR..SS..SS..SS..RR..........SS..SS......SS......",
      "SS..SS..........RR..SS..SS..SS..RR..........SS..SS......SS......",
      "EE..EESSSS..SS..EE..EE..SS..EE..EESSSSSSSSSSEE..EESSSSSSSS..SS..",
      "EE..EESSSS..SS..EE..EE..SS..EE..EESSSSSSSSSSEE..EESSSSSSSS..SS..",
      "SS......SS..RR..SS..SS..SS..SS..............SS..............SS..",
      "SS......SS..RR..SS..SS..SS..SS..............SS..............SS..",
      "SSSSSS..SS..EE..SS..EE..SS..EESSEESSSSSSEE..SS..SSSSSSRREE..SS..",
      "SSSSSS..SS..EE..SS..EE..SS..EESSEESSSSSSEE..SS..SSSSSSRREE..SS..",
      "....EE..SS..SS......SS..SS..........SS..SS..RR..............RR..",
      "....EE..SS..SS......SS..SS..........SS..SS..RR..............RR..",
      "EE..EE..SSSSSSSSSSSSSS..SS...RSSR...SS..SS..SSRRSSSSSSRRSSSSSS..",
      "EE..EE..SSSSSSSSSSSSSS..SS...RRRR...SS..SS..SSRRSSSSSSRRSSSSSS..",
      "SS......................SS...RQQR...SS..........................",
      "SS......................SS...RQQR...SS.........................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 8
      },
      {
        "col": 62,
        "row": 8
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-39",
      "label": "防滑菱纹钢",
      "baseColor": "#aeb6bc",
      "accentColor": "#c2c9cf",
      "detailColor": "#8e846e",
      "pattern": "diamond_plate",
      "seed": 4139
    }
  },
  {
    "id": "stage-40",
    "name": "40 量子矩阵",
    "subtitle": "第 4 章 · 量子晶圆",
    "chapter": 4,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................................................",
      "................................................................",
      "..IIBRRRRRRBIIIIBRRRRRRBIIIIII..IIIIIIIIBRRRRRRBIIIIBRRRRRRBII..",
      "..IIBBBBBBBBIIIIBBBBBBBBIIIIII..IIIIIIIIBBBBBBBBIIIIBBBBBBBBII..",
      "..IIIIIIIIIIIIIIIIIIIIIIIIEEEE....EEEEIIIIIIIIIIIIIIIIIIIIIIII..",
      "..IIEEEEEEE...EEEEEEEEEEIIEEEE....EEEEIIEEEEEEEEEE...EEEEEEEII..",
      "..IIEEEEEEE...EEEEEEEEEEIIIIIIIIIIIIIIIIEEEEEEEEEE...EEEEEEEII..",
      "..IIIBRRRRRRRBIIIIIBBBBBBIIIIIIIIIIIIIIBBBBBBIIIIIBRRRRRRRBIII..",
      "....IBBBBBBBBBIIIIIBRRRRBIIIIIIIIIIIIIIBRRRRBIIIIIBBBBBBBBBI....",
      "....IIIIIIIIIIIIIIIBBBBBBIIIIIIIIIIIIIIBBBBBBIIIIIIIIIIIIIII....",
      "..IIEEEEEEEEEEEEEEIIIIIIIIIIIIIIIIIIIIIIIIIIIIEEEEEEEEEEEEEEII..",
      "..IIEEEEEEEEEEEEEEIIIISSSRRRRR....RRRRRSSSIIIIEEEEEEEEEEEEEEII..",
      ".FFFFFFFIIIIIIIIEEIIIISSSRRRRR....RRRRRSSSIIIIEEIIIIIIIIFFFFFFF.",
      ".FFFFFFFIIIIIIIIEEIIIISSSIIIII....IIIIISSSIIIIEEIIIIIIIIFFFFFFF.",
      ".FFBBBBBIIWWWWIIEEIIIIRRIIIIII....IIIIIIRRIIIIEEIIWWWWIIBBBBBFF.",
      ".FFBRRRBIIWWWWIIEEIIIIRRIIISSSSSSSSSSIIIRRIIIIEEIIWWWWIIBRRRBFF.",
      ".FFBRRRBIIWWWWII..IIIIRRIIISSSSSSSSSSIIIRRIIII..IIWWWWIIBRRRBFF.",
      ".FFBBBBBIIWWWWII..IIII.....SSEEEEEESS.....IIII..IIWWWWIIBBBBBFF.",
      ".FFFFFFFIIBBBBII..IIII.....SSEEEEEESS.....IIII..IIBBBBIIFFFFFFF.",
      ".FFFFFFFIIBBBBII..IIII.....SSEEEEEESS.....IIII..IIBBBBIIFFFFFFF.",
      ".FFBBBBBIIWWWWIIEEIIIIRRIIISSSSSSSSSSIIIRRIIIIEEIIWWWWIIBBBBBFF.",
      ".FFBRRRBIIWWWWIIEEIIIIRRIIISSSSSSSSSSIIIRRIIIIEEIIWWWWIIBRRRBFF.",
      ".FFBRRRBIIWWWWIIEEIIIIRRIIIIII....IIIIIIRRIIIIEEIIWWWWIIBRRRBFF.",
      ".FFBBBBBIIWWWWIIEEIIIISSSIIIII....IIIIISSSIIIIEEIIWWWWIIBBBBBFF.",
      ".FFFFFFFIIIIIIIIEEIIIISSSRRRRR....RRRRRSSSIIIIEEIIIIIIIIFFFFFFF.",
      "..IIIIIIIIIIIIIIEEIIIISSSRRRRR....RRRRRSSSIIIIEEIIIIIIIIIIIIII..",
      "..IIEEEEEEE...EEEEEEEEEEIIIIIIIIIIIIIIIIEEEEEEEEEE...EEEEEEEII..",
      "..IIEEEEEEE...EEEEEEEEEEIIIIIIIIIIIIIIIIEEEEEEEEEE...EEEEEEEII..",
      "..IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII..",
      ".FFFFBBBBBBBBBBIIBBBBBBBIIIIIIIIIIIIIIIIBBBBBBBIIBBBBBBBBBBFFFF.",
      ".FFFFBRRRRRRRRBIIBRRRRRBIIEEEE....EEEEIIBRRRRRBIIBRRRRRRRRBFFFF.",
      ".FFFFBRRRRRRRRBIIBRRRRRBIIEEEE....EEEEIIBRRRRRBIIBRRRRRRRRBFFFF.",
      ".FFFFBBBBBBBBBBIIBBBBBBBIIIIIIIIIIIIIIIIBBBBBBBIIBBBBBBBBBBFFFF.",
      ".FFFFFFFFFFFIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIFFFFFFFFFFF.",
      ".FFFFFFFFFFFIIIIIIIIIIII..BBRRSSSSRRBB..IIIIIIIIIIIIFFFFFFFFFFF.",
      ".FFFBBBBBBBBBB..BBBBBBBB..BBRRRRRRRRBB..BBBBBBBB..BBBBBBBBBBFFF.",
      ".FFFBRRRRRRRRB..BRRRRRRB................BRRRRRRB..BRRRRRRRRBFFF.",
      "....BBBBBBBBBB..BBBBBBBB................BBBBBBBB..BBBBBBBBBB....",
      ".............................RSSR...............................",
      ".............................RRRR...............................",
      ".............................RQQR...............................",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 8
      },
      {
        "col": 62,
        "row": 8
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 5,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-40",
      "label": "量子晶圆",
      "baseColor": "#b2c4cf",
      "accentColor": "#c7d8e2",
      "detailColor": "#8e846e",
      "pattern": "circuit_grid",
      "seed": 4157
    }
  },
  {
    "id": "stage-41",
    "name": "41 2004 纪念阵",
    "subtitle": "第 5 章 · 2004经典土",
    "chapter": 5,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................................................",
      "....FFFFFFFFFFFFFFFFFFFFFFFFFF..FFFFFFFFFFFFFFFFFFFFFFFFFFFF....",
      "....FFFBBBBBBBBBBFFFFFFFFFFFFF..FFFFFFFFFFFFFFFBBBBBBBBBBFFF....",
      "....FFFBRRRRRRRRBFFFFFFFFBBBBB....BBBBBFFFFFFFFBRRRRRRRRBFFF....",
      "....FFFBBBBBBBBBBFFFFFFFFBRRRR....RRRRBFFFFFFFFBBBBBBBBBBFFF....",
      "....FFFFFFFFFFFFFFFFFFFFFBBBBB....BBBBBFFFFFFFFFFFFFFFFFFFFF....",
      "....IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII....",
      "....IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII....",
      "..IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII..",
      "..IBBBBBBBBBBBBIIIBBBBBBBBBBBBIIIIBBBBBBBBBBBBIIIBBBIIIIIIBBBI..",
      "..IBRRRRRRRRBSBIIIBSBRRRRRRBRBIIIIBSBRRRRRRBRBIIIBSBIIIIIIBRBI..",
      "..IBBBBBBBBBBRBIIIBRBBBBBBBBRBIIIIBRBBBBBBBBRBIIIBRBIIIIIIBRBI..",
      "..IIIIIIIIIIBRBIIIBRBIIIIIIBRBIIIIBRBIIIIIIBRBIIIBRBIIIIIIBRBI..",
      "..IIIIIIIIIIBRBIIIBRBIIIIIIBRBIIIIBRBIIIIIIBRBIIIBRBIIIIIIBRBI..",
      "..IIIIIIIIIIBRBIIIBRBIFFFFIBRBIIIIBRBIFFFFIBRBIIIBRBIIIIIIBRBI..",
      "..IIIIIIIIIIBRBIIIBRBIFFFFIBRBIIIIBRBIFFFFIBRBIIIBRBIIIIIIBRBI..",
      "..IBBBBBBBBBBBBIIIBRBIFFFFIBRBIIIIBRBIFFFFIBRBIIIBRBIIIIIIBRBI..",
      "..IBRBRRRRRRRRBIIIBRBIFFFFIBRBIIIIBRBIFFFFIBRBIIIBBBBBBBBBBRBI..",
      "..IBRBBBBBBBBBBIIIBRBIFFFFIBRBIIIIBRBIFFFFIBRBIIIBRRRRRRRRBSBI..",
      "..IBRBIIIIIIIIIIIIBRBIFFFFIBRBIIIIBRBIFFFFIBRBIIIBBBBBBBBBBRBI..",
      "..IBRBIIIIIIIIIIIIBRBIFFFFIBRBIIIIBRBIFFFFIBRBIIIIIIIIIIIIBRBI..",
      "..IBRBIIIIIIIIIIIIBRBIFFFFIBRBIIIIBRBIFFFFIBRBIIIIIIIIIIIIBRBI..",
      "..IBRBIIIIIIIIIIIIBRBIIIIIIBRBIIIIBRBIIIIIIBRBIIIIIIIIIIIIBRBI..",
      "..IBRBIIIIIIIIIIIIBRBIIIIIIBRBIIIIBRBIIIIIIBRBIIIIIIIIIIIIBRBI..",
      "..IBBBBBBBBBBBBIIIBRBBBBBBBBRBIIIIBRBBBBBBBBRBIIIIIIIIIIIIBRBI..",
      "..IBSRRRRRRRRRBIIIBRBRRRRRRBSBIIIIBRBRRRRRRBSBIIIIIIIIIIIIBRBI..",
      "..IBBBBBBBBBBBBIIIBBBBBBBBBBBBIIIIBBBBBBBBBBBBIIIIIIIIIIIIBBBI..",
      "..IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII..",
      "..IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII..",
      "..IIIIEEEEEEEEE...EEEEEEEEEEEE....EEEEEEEEEEEE...EEEEEEEEEIIII..",
      "......EEEEEEEEE...EEEEEEEEEEEE....EEEEEEEEEEEE...EEEEEEEEE......",
      "..WWWWWWWWFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFWWWWWWWW..",
      "..WWWWWWWWFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFWWWWWWWW..",
      "..WWWWWWWWFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFWWWWWWWW..",
      "..FFFFFFFFFFBBBBBBBBBFFF..BBRRSSSSRRBB..FFFBBBBBBBBBFFFFFFFFFF..",
      "..FFFFFFFFFFBRRRRRRRBFFF..BBRRRRRRRRBB..FFFBRRRRRRRBFFFFFFFFFF..",
      "..BBBBBBBBFFBBBBBBBBBFFFFFFFFFFFFFFFFFFFFFFBBBBBBBBBFFBBBBBBBB..",
      "..BRRRRRRBFFFFFFFFFFFFFFF..............FFFFFFFFFFFFFFFBRRRRRRB..",
      "..BBBBBBBB...................RSSR.....................BBBBBBBB..",
      ".............................RRRR...............................",
      ".............................RQQR...............................",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 6
      },
      {
        "col": 62,
        "row": 6
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 5,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-41",
      "label": "2004经典土",
      "baseColor": "#ddd0a6",
      "accentColor": "#e9dfbc",
      "detailColor": "#8e846e",
      "pattern": "classic_2004",
      "seed": 5009
    }
  },
  {
    "id": "stage-42",
    "name": "42 巨型战车",
    "subtitle": "第 5 章 · 战车装配坪",
    "chapter": 5,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................................................",
      "................................................................",
      "..IIIIIIIIIIIIIIIIIIIIIIIIIIII..IIIIIIIIIIIIIIIIIIIIIIIIIIIIII..",
      "..IIIIIIIIIIIIIIIIIIIIIIIIIIIS..SSSIIIIIIIIIIIIIIIIIIIIIIIIIII..",
      ".FFFFFFFFFFFIIIIIIIIIIIIIIIIISSSSSSIIIIIIIIIIIIIIIIIFFFFFFFFFFF.",
      ".FFFFFFFFFFFIIIIIIIIIIIIIIIIIISEESIIIIIIIIIIIIIIIIIIFFFFFFFFFFF.",
      ".FFFFFFFFFFFIIIIIIIIIIIIIIIIIISEESIIIIIIIIIIIIIIIIIIFFFFFFFFFFF.",
      ".FFFFFFFFFFFIIIIIIIIIIIIIIIIIISEESIIIIIIIIIIIIIIIIIIFFFFFFFFFFF.",
      "....FFFFFFFFIIIIIIIIIIIIIIIIIISEESIIIIIIIIIIIIIIIIIIFFFFFFFF....",
      "....FFFFFFFFIIIIIIIIIIIIIIIIIISEESIIIIIIIIIIIIIIIIIIFFFFFFFF....",
      ".FFFFFFFFFFFIIIIIIIIIIIIIIIIIISEESIIIIIIIIIIIIIIIIIIFFFFFFFFFFF.",
      ".FFFFFFFFFFFBBBBBBBBIIIIIIIIIISEESIIIIIIIIIIBBBBBBBBFFFFFFFFFFF.",
      ".FFFFFFFFFFFBRRRRRRBIIIIIIIIIISEESIIIIIIIIIIBRRRRRRBFFFFFFFFFFF.",
      ".FFFFFFFFFFFSSSSSSSSBEEEBBBBBBSEESBBBBBBEEEBSSSSSSSSFFFFFFFFFFF.",
      ".FFFFFFFFFFFBRRRRRRBBEEERRRRRRSEESRRRRRREEEBBRRRRRRBFFFFFFFFFFF.",
      ".FFWWWWWFFFFBRRRRRRBBRRRRRRRRRSEESRRRRRRRRRBBRRRRRRBFFFFWWWWWFF.",
      ".FFWWWWWFFFFSSSSSSSSBRIIIIIIIISSSSIIIIIIIIRBSSSSSSSSFFFFWWWWWFF.",
      ".FFWWWWWFFFFBRRRRRRBBRIIIIISSSSSSSSSSIIIIIRBBRRRRRRBFFFFWWWWWFF.",
      ".FFWWWWWFFFFBRRRRRRBBRIIISSSSSSSSSSSSSSIIIRBBRRRRRRBFFFFWWWWWFF.",
      ".FFWWWWWFFFFSSSSSSSSBRIIISSSRRRRRRRRSSSIIIRBSSSSSSSSFFFFWWWWWFF.",
      ".FFWWWWWFFFF........BRIIISSSRREEEERRSSSIIIRB........FFFFWWWWWFF.",
      ".FFWWWWWFFFF........BRIIISSSRREEEERRSSSIIIRB........FFFFWWWWWFF.",
      ".FFWWWWWFFFFSSSSSSSSBRIIISSSRREEEERRSSSIIIRBSSSSSSSSFFFFWWWWWFF.",
      ".FFFFFFFFFFFBRRRRRRBBRIIISSSRRRRRRRRSSSIIIRBBRRRRRRBFFFFFFFFFFF.",
      ".FFFFFFFFFFFBRRRRRRBBRIIISSSSSSSSSSSSSSIIIRBBRRRRRRBFFFFFFFFFFF.",
      ".FFFFFFFFFFFSSSSSSSSBRIIIIISSSSSSSSSSIIIIIRBSSSSSSSSFFFFFFFFFFF.",
      ".FFFFFFFFFFFBRRRRRRBBRIIIIIIIIIIIIIIIIIIIIRBBRRRRRRBFFFFFFFFFFF.",
      ".FFFFFFFFFFFBRRRRRRBBRRRRRRRRR....RRRRRRRRRBBRRRRRRBFFFFFFFFFFF.",
      ".FFFFFFFFFFFSSSSSSSSBRREEEEERR....RREEEEERRBSSSSSSSSFFFFFFFFFFF.",
      ".FFFFFFFFFFFBRRRRRRBBRREEEEERR....RREEEEERRBBRRRRRRBFFFFFFFFFFF.",
      ".FFFFFFFFFFFBRRRRRRBBBBBBBBBBB....BBBBBBBBBBBRRRRRRBFFFFFFFFFFF.",
      ".IIIIIIIIIIIBBBBBBBBIIIIIIIIIIIIIIIIIIIIIIIIBBBBBBBBIIIIIIIIIII.",
      ".IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII.",
      ".IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII.",
      ".IIIBBBBBBBBBBIIIIIIIIII..BBRRSSSSRRBB..IIIIIIIIIIBBBBBBBBBBIII.",
      "....BRRRRRRRRB..BBBBBBB...BBRRRRRRRRBB...BBBBBBB..BRRRRRRRRB....",
      "....BRRRRRRRRB..BRRRRRB..................BRRRRRB..BRRRRRRRRB....",
      "....BBBBBBBBBB..BBBBBBB..................BBBBBBB..BBBBBBBBBB....",
      ".............................RSSR...............................",
      ".............................RRRR...............................",
      ".............................RQQR...............................",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 8
      },
      {
        "col": 62,
        "row": 8
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 5,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-42",
      "label": "战车装配坪",
      "baseColor": "#bcc0b8",
      "accentColor": "#cdd1ca",
      "detailColor": "#8e846e",
      "pattern": "factory_concrete",
      "seed": 5021
    }
  },
  {
    "id": "stage-43",
    "name": "43 展翅金鹰",
    "subtitle": "第 5 章 · 金鹰神殿石",
    "chapter": 5,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................................................",
      "................................................................",
      "..IIIIIIIIIIIIIIIIIIIIIIIIIIII..IIIIIIIIIIIIIIIIIIIIIIIIIIIIII..",
      "..IIIIIIIIIIIIIIIIIIIIIIIIIISS..SSSSIIIIIIIIIIIIIIIIIIIIIIIIII..",
      ".IIIIIIIIIIIIIIIIIIIIIIIIIIISRRRRRRSIIIIIIIIIIIIIIIIIIIIIIIIIII.",
      ".IIIIIIIIIIIIIIIIIIIIIIIIIIEERRERRRSIIIIIIIIIIIIIIIIIIIIIIIIIII.",
      "....SSSSSSSSSSSSSSSSSSBBBIIEERRRRRRSIIIBBBSSSSSSSSSSSSSSSSSS....",
      "....SSRRRRRRRRRRRRRRRRRRBIIISRRRRRRSIIIBRRRRRRRRRRRRRRRRRRSS....",
      ".IISSSRRRRRRRRRRRRRRRRRRBIIISSSSSSSSIIIBRRRRRRRRRRRRRRRRRRSSSII.",
      ".IISSSIIIIIII..IIIIIIIIIIBBBBBBBBBBBBBBIIIIIIIIII..IIIIIIISSSII.",
      ".IIIIBBBBBBBB..BBBBBB..BIBRRRRRRRRRRRRBIB..BBBBBB..BBBBBBBBIIII.",
      ".IIIIBEERRRRR..RRRRRR..BIBRRRRRRRRRRRRBIB..RRRRRR..RRRRREEBIIII.",
      ".IIIIBEERRRRR..RRRRRR..BIBRRSSSSSSSSRRBIB..RRRRRR..RRRRREEBIIII.",
      ".IIIIB..................IBRRSSSSSSSSRRBI..................BIIII.",
      ".IIIIIIIIBBBB..BBBBBB..BIBRRSSEEEESSRRBIB..BBBBBB..BBBBIIIIIIII.",
      ".IIIIIIIIBEER..RRRRRR..BIBRRSSEEEESSRRBIB..RRRRRR..REEBIIIIIIII.",
      ".IIIIIIIIBEER..RRRRRR..BIBRRSSEEEESSRRBIB..RRRRRR..REEBIIIIIIII.",
      ".IIIIIIIIBBBB..BBBBBB..BIBRRSSEEEESSRRBIB..BBBBBB..BBBBIIIIIIII.",
      ".IIIIIIIIIIII..BBBBBB..BIBRRSSEEEESSRRBIB..BBBBBB..IIIIIIIIIIII.",
      ".IIIIIIIIIIII..RRRRRR..BIBRRSSSSSSSSRRBIB..RRRRRR..IIIIIIIIIIII.",
      ".IIIIIIIIIIII..RRRRRR..BIBRRSSSSSSSSRRBIB..RRRRRR..IIIIIIIIIIII.",
      ".IIIIIIIIIIIIIBBBBBBBBBBIBRRRR....RRRRBIBBBBBBBBBBIIIIIIIIIIIII.",
      ".FFFFFFFFFFFFFFFFFFFIIIIIBRRRR....RRRRBIIIIIFFFFFFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFFFFFFFIIIIIBRRRR....RRRRBIIIIIFFFFFFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFFFFFFFIIIIIBBBBB....BBBBBIIIIIFFFFFFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFFFFFFFIIBBBB..BBBBBBBB..BBBBIIFFFFFFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFFFFFFFIIBRRR..RRRRRRRR..RRRBIIFFFFFFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFFFFFFF..BRRR..RRSSSSRR..RRRB..FFFFFFFFFFFFFFFFFFF.",
      ".FFWWWWWWWWWFFFFFFFF..BRRR..RRSSSSRR..RRRB..FFFFFFFFWWWWWWWWWFF.",
      ".FFWWWWWWWWWFFFFFFFF..BRRR..RRRRRRRR..RRRB..FFFFFFFFWWWWWWWWWFF.",
      ".FFWWWWWWWWWFFFFFFFF..BBBB..BBBBBBBB..BBBB..FFFFFFFFWWWWWWWWWFF.",
      ".FFWWWWWWWWWFFFFFFFF........................FFFFFFFFWWWWWWWWWFF.",
      ".FFFFFFFFFFFFFFFFFFF........................FFFFFFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFFFFFFF........................FFFFFFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFBBBBBBBBB.....BBRRSSSSRRBB.....BBBBBBBBBFFFFFFFFFFF.",
      ".FFFFFFFFFFFBRRRRRRRB.....BBRRRRRRRRBB.....BRRRRRRRBFFFFFFFFFFF.",
      ".FBBBBBBBBFFBBBBBBBBB......................BBBBBBBBBFFBBBBBBBBF.",
      "..BRRRRRRB............................................BRRRRRRB..",
      "..BBBBBBBB...................RSSR.....................BBBBBBBB..",
      ".............................RRRR...............................",
      ".............................RQQR...............................",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 6
      },
      {
        "col": 62,
        "row": 6
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 5,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-43",
      "label": "金鹰神殿石",
      "baseColor": "#dfd1b0",
      "accentColor": "#ebe0c4",
      "detailColor": "#8e846e",
      "pattern": "temple_carving",
      "seed": 5039
    }
  },
  {
    "id": "stage-44",
    "name": "44 荒野大逃杀",
    "subtitle": "第 5 章 · 稀树荒原",
    "chapter": 5,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................................................",
      "................................................................",
      "..IIIIIIIIIIIIIII..............................IIIIIIIIIIIIIII..",
      "..IIIIIIIIIIIIIII..............................IIIIIIIIIIIIIII..",
      "..IIISSRRRRRRSSII..............................IIEERRRRRREEIII..",
      "..IIISSSSSSSSSSII..............................IIEEEEEEEEEEIII..",
      "..IIISS......SSII...........RRRRRRRR...........IIEE......EEIII..",
      "..IIIBB......SSII..BBBBBB...RRRRRRRR...BBBBBB..IIEE......BBIII..",
      "....IBB......SSII..BRRRRB..............BRRRRB..IIEE......BBI....",
      "....ISS......SSII..BBBBBB..............BBBBBB..IIEE......EEI....",
      "..IIISS......SSII..............................IIEE......EEIII..",
      "..IIIIIIIIIIIIIII..............................IIIIIIIIIIIIIII..",
      "..IIIIIIIIIIIIIII..............................IIIIIIIIIIIIIII..",
      "..IIIIIIIIIIIIIII....FFFF....IIIIII....FFFF....IIIIIIIIIIIIIII..",
      ".....................FFFF.IIIIIIIIIIII.FFFF.....................",
      ".....................FFFFIIIIIIWWIIIIIIFFFF.....................",
      "........................IIIIWWWWWWWWIIII........................",
      ".......................IIIWWWWWWWWWWWWIII.......................",
      ".......................IIIWWWWWWWWWWWWIII.......................",
      ".......................IIIWWWWWWWWWWWWIII.......................",
      ".......................IIIWWWWWWWWWWWWIII.......................",
      ".....................FFFFIIIWWWWWWWWIIIFFFF.....................",
      ".....................FFFFIIIIIIWWIIIIIIFFFF.....................",
      ".....................FFFF.IIIIIIIIIIII.FFFF.....................",
      "..FFFFFFFFFFFFFFF............IIIIII............FFFFFFFFFFFFFFF..",
      "..FFFFFFFFFFFFFFF..............................FFFFFFFFFFFFFFF..",
      "..FFFFFFFFFFFFFFF..............................FFFFFFFFFFFFFFF..",
      "..FFFBBB....BBBFF..BBBBBB..............BBBBBB..FFBBBBBBBBBBFFF..",
      "..FFFBRR....RRBFF..BRRRRB..............BRRRRB..FFBRRSSSSRRBFFF..",
      "..FFFBRR....RRBFF..BBBBBB..............BBBBBB..FFBRRSSSSRRBFFF..",
      "..FFFBRR....RRBFF..............................FFBRRSSSSRRBFFF..",
      "..FFFBRR....RRBFF..............................FFBRRSSSSRRBFFF..",
      "..FFFBBB....BBBFF..............................FFBBBBBBBBBBFFF..",
      "..FFFFFFFFFFFFFFF..............................FFFFFFFFFFFFFFF..",
      "..FFFFFFFFFFFFFFF.........BBRRSSSSRRBB.........FFFFFFFFFFFFFFF..",
      "..FFFFFFFFFFFBBBBBBB......BBRRRRRRRRBB......BBBBBBBFFFFFFFFFFF..",
      "..FFFFFFFFFFFBRRRRRB........................BRRRRRBFFFFFFFFFFF..",
      ".............BBBBBBB........................BBBBBBB.............",
      ".............................RSSR...............................",
      ".............................RRRR...............................",
      ".............................RQQR...............................",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 8
      },
      {
        "col": 62,
        "row": 8
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 5,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 5,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-44",
      "label": "稀树荒原",
      "baseColor": "#d3c69c",
      "accentColor": "#e1d6b2",
      "detailColor": "#8e846e",
      "pattern": "savanna_earth",
      "seed": 5051
    }
  },
  {
    "id": "stage-45",
    "name": "45 太空战舰",
    "subtitle": "第 5 章 · 星舰钛甲板",
    "chapter": 5,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................................................",
      "................................................................",
      "..FFFFFFFFFFFFFFFIIIIIIIIIIIII..IIIIIIIIIIIIIIIFFFFFFFFFFFFFFF..",
      "..FFFFFFFFFFFFFFFIIIIIIIIIIIII..SSIIIIIIIIIIIIIFFFFFFFFFFFFFFF..",
      ".FFFFFFFFFFFFFFFFIIIIIIIIIIIIISSSSIIIIIIIIIIIIIFFFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFFFFIIIIIIIIIIIIISSSSIIIIIIIIIIIIIFFFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFFFFIIIIIIIIIIISSEEEESSIIIIIIIIIIIFFFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFFFFIIIIIIIIIIISSEEEESSIIIIIIIIIIIFFFFFFFFFFFFFFFF.",
      "....FFFFFFFFFFFFFIIIIIIIIIIISSEEEESSIIIIIIIIIIIFFFFFFFFFFFFF....",
      "....FFFFFFFFFFFFFIIIIIIIIRRRRRRRRRRRRRRIIIIIIIIFFFFFFFFFFFFF....",
      ".FFFFFFFFFFFFFFFFIIIIIIIIRRSSSSSSSSSSRRIIIIIIIIFFFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFFFFIIIIIIIIRRSSEEEEEESSRRIIIIIIIIFFFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFFFFIIIIIIIIRRSSEEEEEESSRRIIIIIIIIFFFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFFFFIIIIIIIIRRSSEEEEEESSRRIIIIIIIIFFFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFFFFIIIIIIIIRRSSEEEEEESSRRIIIIIIIIFFFFFFFFFFFFFFFF.",
      ".IIIIIIIIIIIIIIIIIIIIIIIIRRSSSSSSSSSSRRIIIIIIIIIIIIIIIIIIIIIIII.",
      ".IWWWWIIIIIIIIIBBBBBBBIIIRRRRRRRRRRRRRRIIIBBBBBBBIIIIIIIIIWWWWI.",
      ".IWWWWIIIIIIIIIBRRRRRBBBBBBBBBBBBBBBBBBBBBBRRRRRBIIIIIIIIIWWWWI.",
      ".IWWWWIEEIIIIIIBRRRRRBBRRRSSSSSSSSSSSSRRRBBRRRRRBIIIIIIEEIWWWWI.",
      ".IWWWWIEEBBBBBBBRRRRRBBRRRSSSR....RSSSRRRBBRRRRRBBBBBBBEEIWWWWI.",
      ".IWWWWIEEBRRRRRB.....BBRRRSSSR....RSSSRRRBB.....BRRRRRBEEIWWWWI.",
      ".IWWWWISSSSRRRRB.....BBRRRSSSR....RSSSRRRBB.....BRRRRSSSSIWWWWI.",
      ".IWWWWISSSSRRRRBRRRRRBBRRRSSSR....RSSSRRRBBRRRRRBRRRRSSSSIWWWWI.",
      ".IWWWWISSSSRRRRBRRRRRBBRRRSSSR....RSSSRRRBBRRRRRBRRRRSSSSIWWWWI.",
      ".IWWWWISSSSRRRRBRRRRRBBRRRSSSR....RSSSRRRBBRRRRRBRRRRSSSSIWWWWI.",
      ".IWWWWISSSSRRRRBBBBBBBBRRRSSSSSSSSSSSSRRRBBBBBBBBRRRRSSSSIWWWWI.",
      ".IIIIIISSSSBBBBBIIIIIIBBBBBBBBBBBBBBBBBBBBIIIIIIBBBBBSSSSIIIIII.",
      ".FFFFFFFFFFFFFFFIIIISSSSSSSIISSSSSSIISSSSSSSIIIIFFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFFFIIIISSSSSSSIISSSSSSIISSSSSSSIIIIFFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFFFIIIISSSSSSSIISSSSSSIISSSSSSSIIIIFFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFFFIIIIIEEEEEIIIIEEEEIIIIEEEEEIIIIIFFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFFFIIIIIEEEEEIIIIEEEEIIIIEEEEEIIIIIFFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFFFIIIIIEEEEEIIIIIIIIIIIIEEEEEIIIIIFFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFFFIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIFFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFFFIIIIIIII..BBRRSSSSRRBB..IIIIIIIIFFFFFFFFFFFFFFF.",
      ".FFFBBBBBBBBBBFFBBBBBBBI..BBRRRRRRRRBB..IBBBBBBBFFBBBBBBBBBBFFF.",
      ".FFFBRRRRRRRRBFFBRRRRRB..................BRRRRRBFFBRRRRRRRRBFFF.",
      "....BBBBBBBBBB..BBBBBBB..................BBBBBBB..BBBBBBBBBB....",
      ".............................RSSR...............................",
      ".............................RRRR...............................",
      ".............................RQQR...............................",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 8
      },
      {
        "col": 62,
        "row": 8
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 5,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 5,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-45",
      "label": "星舰钛甲板",
      "baseColor": "#b4bcc9",
      "accentColor": "#c8cfdb",
      "detailColor": "#8e846e",
      "pattern": "starship_hull",
      "seed": 5077
    }
  },
  {
    "id": "stage-46",
    "name": "46 地狱火走廊",
    "subtitle": "第 5 章 · 赤岩红壤",
    "chapter": 5,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................................................",
      "................................................................",
      "..FFFFFFFFFFFFFFFFFFFFFFFFFFFF..FFFFFFFFFFFFFFFFFFFFFFFFFFFFFF..",
      "..FFFFFFFFFFFFFFFFFFFFFFFFFFFF..FFFFFFFFFFFFFFFFFFFFFFFFFFFFFF..",
      ".FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF.",
      ".FBBBBBBBBBBBBBBSSSSSSBBBBBBBBBBBBBBBBEEEEBBBBBBBBBBBB......FFF.",
      ".FBRRRRRRRRRRRRRSSSSSSRRRRRRRRRRRRRRRREEEERRRRRRRRRRRB......FFF.",
      ".FBBBBBBBBBBBBBBSSSSSSBBBBBBBBBBBBBBBBEEEEBBBBBBBBBBBB......FFF.",
      "....FFFFFFFFBRRRRBFFFFFFFFFFFFFFFFFFFFFFFFFFFFBRRRRBFFFFFFFF....",
      "....FFFFFFFFBBBBBBFFFFFFFFFFFFFFFFFFFFFFFFFFFFBBBBBBFFFFFFFF....",
      ".FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF.",
      ".FFF......BBBBBBBBBBBBBBBBBBSSSSSSSSBBBBBBBBBBEEEEBBBBBBBBBBBBF.",
      ".FFF......BRRRRRRRRRRRRRRRRRSSSSSSSSRRRRRRRRRREEEERRRRRRRRRRRBF.",
      ".FFF......BBBBBBBBBBBBBBBBBBSSSSSSSSBBBBBBBBBBEEEEBBBBBBBBBBBBF.",
      ".FFIIIIIIIIFFFFFFFFFBRRRRBFFFFFFFFFFFFBRRRRBFFFFFFFFFIIIIIIIIFF.",
      ".FFIIIIIIIIFFFFFFFFFBBBBBBFFFFFFFFFFFFBBBBBBFFFFFFFFFIIIIIIIIFF.",
      ".FFIIIIIIIIFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFIIIIIIIIFF.",
      ".FBBBBBBBBBBSSSSSSBBBBBBBBBBBBBBBBBBBBBBBBSSSSSSBBBBBB......IFF.",
      ".FBRRRRRRRRRSSSSSSRRRRRRRRRRRRBBBBRRRRRRRRSSSSSSRRRRRB......FFF.",
      ".FBBBBBBBBBBSSSSSSBBBBBBBBBBBBBBBBBBBBBBBBSSSSSSBBBBBB......FFF.",
      ".FFFFFFFFFFFFFBRRRRBFFFFFFIIIIIIIIIIIIFFFFFFBRRRRBFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFBBBBBBFFFFFFIIIIIIIIIIIIFFFFFFBBBBBBFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFFFFFFFFFFFFFIIIIIIIIIIIIFFFFFFFFFFFFFFFFFFFFFFFFF.",
      ".FFF......BBBBBBBBBBEEEEBBBBBBBBBBBBBBSSSSSSBBBBBBBBBBBBBBBBBBF.",
      ".FFF......BRRRRRRRRREEEERRRRRRRRRRRRRRSSSSSSRRRRRRRRRRRRRRRRRBF.",
      ".FFF......BBBBBBBBBBEEEEBBBBBBBBBBBBBBSSSSSSBBBBBBBBBBBBBBBBBBF.",
      ".FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFWWWWWWWFFFFFFFFFFFFFFFFFFFFFFWWWWWWWFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFWWWWWWWFFFFFFFFFFFFFFFFFFFFFFWWWWWWWFFFFFFFFFFFFF.",
      ".FBBBBBBBBBBBBBBBBBBBB....BBBBSSSSBBBB....BBBBBBBBBBBBBBBBBBBBF.",
      ".FBRRRRRRRRRRRRRRRRRRB....BRRRSSSSRRRB....BRRRRRRRRRRRRRRRRRRBF.",
      ".FBBBBBBBBBBBBBBBBBBBB....BBBBSSSSBBBB....BBBBBBBBBBBBBBBBBBBBF.",
      ".FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFFFFFFFFFFF..BBRRSSSSRRBB..FFFFFFFFFFFFFFFFFFFFFFF.",
      ".FFBBBBBBBBBBBFFBBBBBBBB..BBRRRRRRRRBB..BBBBBBBBFFBBBBBBBBBBBFF.",
      ".FFBRRRRRRRRRBFFBRRRRRRBFFFFFFFFFFFFFFFFBRRRRRRBFFBRRRRRRRRRBFF.",
      "...BBBBBBBBBBB..BBBBBBBB................BBBBBBBB..BBBBBBBBBBB...",
      ".............................RSSR...............................",
      ".............................RRRR...............................",
      ".............................RQQR...............................",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 8
      },
      {
        "col": 62,
        "row": 8
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 5,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 5,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-46",
      "label": "赤岩红壤",
      "baseColor": "#cfa896",
      "accentColor": "#dfbeae",
      "detailColor": "#8e846e",
      "pattern": "laterite_crust",
      "seed": 5087
    }
  },
  {
    "id": "stage-47",
    "name": "47 极寒绝壁",
    "subtitle": "第 5 章 · 极地盐霜",
    "chapter": 5,
    "cols": 64,
    "rows": 42,
    "grid": [
      "..IIIIIIIIIIIIIIIIIIIIIIIIIIII..IIIIIIIIIIIIIIIIIIIIIIIIIIIIII..",
      "..IIIIIIIIIIIIIIIIIIIIIIIIIIII..IIIIIIIIIIIIIIIIIIIIIIIIIIIIII..",
      "..IIIIIIIIIIIIIIIIIIIIIIIIIIII..IIIIIIIIIIIIIIIIIIIIIIIIIIIIII..",
      "..IIIIIIIIIIIIIIIIIIIIIIIIIIII..IIIIIIIIIIIIIIIIIIIIIIIIIIIIII..",
      "IIIIBBBBBBBBBBBB....BBBBBBIIRRRRRRRRIIBBBBBB....BBBBBBBBBBBBIIII",
      "IIIIBBRRRRSSSSSS....RRRRBBIIRREEEERRIIBBRRRR....SSSSSSRRRRBBIIII",
      "IIIIBBRRRRSSSSSS....RRRRBBIIRREEEERRIIBBRRRR....SSSSSSRRRRBBIIII",
      "IIIIBBRRRRRRRRRR....RRRRBBIIRRRRRRRRIIBBRRRR....RRRRRRRRRRBBIIII",
      "IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII",
      "IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII",
      "....IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII....",
      "....IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII....",
      "IIIIIIIIIIIIIIIIIIIIIIIIIIIIWWWWWWWWIIIIIIIIIIIIIIIIIIIIIIIIIIII",
      "IIFFFFFFFFFIIIIIIIIIIIIIIIIIWWWWWWWWIIIIIIIIIIIIIIIIIFFFFFFFFFII",
      "IIFFFFFFFFFIWWWWWWWIIIIIIIIIWWWWWWWWIIIIIIIIIWWWWWWWIFFFFFFFFFII",
      "IIFFFFFFFFFIWWWWWWWIBBBBBBBBBBIIIIBBBBBBBBBBIWWWWWWWIFFFFFFFFFII",
      "IIFFFFFFFFFIWWWWWWWIBRRSSSSRRBIIIIBRRSSSSRRBIWWWWWWWIFFFFFFFFFII",
      "IIFFFFFFFFFIWWWWWWWIBRRSSSSRRBEEEEBRRSSSSRRBIWWWWWWWIFFFFFFFFFII",
      "IIFFFFFFFFFIIIIIIIIIBRRRRRRRRBEEEEBRRRRRRRRBIIIIIIIIIFFFFFFFFFII",
      "IIFBBBBBBBBBBBBIIIIIIIIIIIIIIIEEEEIIIIIIIIIIIIIIIBBBBBBBBBBBBFII",
      "IIFBRRSSSSSSRRBIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIBRRSSSSSSRRBFII",
      "IIIBRRSSSSSSRRBIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIBRRSSSSSSRRBIII",
      "IIIBBBBBBBBBBBBIIIIIIIIIIFFFFFFFFFFFFFFIIIIIIIIIIBBBBBBBBBBBBIII",
      "IIIIIIIIIIIIIIIIIIIIIIIIIFFFFFFFFFFFFFFIIIIIIIIIIIIIIIIIIIIIIIII",
      "IIIIIIIIIIIIIIIIIIIIIIIIIFFFFFFFFFFFFFFIIIIIIIIIIIIIIIIIIIIIIIII",
      "IIIIIIIIIIIIIIIIIIIIIIIIIEEFFFFFFFFFFEEIIIIIIIIIIIIIIIIIIIIIIIII",
      "IIFFFFFFFFFFIIIIIIIIIIIIIEEFFFFFFFFFFEEIIIIIIIIIIIIIFFFFFFFFFFII",
      "IIFFFFFFFFFFIBBBBBBBBBBBBEEIIIIIIIIIIEEBBBBBBBBBBBBIFFFFFFFFFFII",
      "IIFFFFFFFFFFIBRRRSSSSSRRREEBBBBBBBBBBEERRRSSSSSRRRBIFFFFFFFFFFII",
      "IIFFFFFFFFFFIBRRRSSSSSRRREEBRRRRRRRRBEERRRSSSSSRRRBIFFFFFFFFFFII",
      "IIFFFFFFFFFFIBRRRRRRRRRRRBIBRRRRRRRRBIBRRRRRRRRRRRBIFFFFFFFFFFII",
      "IIFFFFFFFFFFIIIIIIIIIIIIIIIBBBBBBBBBBIIIIIIIIIIIIIIIFFFFFFFFFFII",
      "IIFFFFFFFFFFIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIFFFFFFFFFFII",
      "IIFFFFFFFFFFIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIFFFFFFFFFFII",
      "IIIIIIIIIIIIIIIIIIIIIIII..BBRRSSSSRRBB..IIIIIIIIIIIIIIIIIIIIIIII",
      "IIIBBBBBBBBBBIIBBBBBBBBI..BBRRRRRRRRBB..IBBBBBBBBIIBBBBBBBBBBIII",
      "IIIBRRRRRRRRBIIBRRRRRRBIIIIIIIIIIIIIIIIIIBRRRRRRBIIBRRRRRRRRBIII",
      "...BBBBBBBBBB..BBBBBBBB..................BBBBBBBB..BBBBBBBBBB...",
      ".............................RSSR...............................",
      ".............................RRRR...............................",
      ".............................RQQR...............................",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 10
      },
      {
        "col": 62,
        "row": 10
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 5,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-47",
      "label": "极地盐霜",
      "baseColor": "#ccd5dc",
      "accentColor": "#dfe6ec",
      "detailColor": "#8e846e",
      "pattern": "salt_flat",
      "seed": 5101
    }
  },
  {
    "id": "stage-48",
    "name": "48 迷宫之王",
    "subtitle": "第 5 章 · 迷宫黑曜板",
    "chapter": 5,
    "cols": 64,
    "rows": 42,
    "grid": [
      "........WW......WW..............RR..............RR..............",
      "........WW......WW..............RR..............RR..............",
      "WW..WW..WW..WW..WW..WWWWWWWWWW..SS..RRRRSS..RR..SS..RRRRSSRRSS..",
      "WW..WW..WW..WW..WW..WWWWWWWWWW..SS..RRRRSS..RR..SS..RRRRSSRRSS..",
      "WW..WW..WW..WW..WW..........WW..RR......SS..RR..RR..RR..........",
      "WW..WW..WW..WW..WW..........WW..RR......SS..RR..RR..RR..........",
      "WW..WW..WW..WW..WW..WWWWWWWWWW..RRRRSS..SS..RRRRSS..RR..RRRRSS..",
      "WW..WW..WW..WW..WW..WWWWWWWWWW..RRRRSS..SS..RRRRSS..RR..RRRRSS..",
      "....WW..WW..WW..WW..WW......WW......SS..SS..RR......RR..RR......",
      "....WW..WW..WW..WW..WW......WW......SS..SS..RR......RR..RR......",
      "WW..WW..WW..WW..WW..WW..WW..WW..RR..RR..SS..RR..RRRRRR..RRRRRR..",
      "WW..WW..WW..WW..WW..WW..WW..WW..RR..RR..SS..RR..RRRRRR..RRRRRR..",
      "WW..WW......WW..WW..WW..WW..WW..SS......SS..........SS......RR..",
      "WW..WW......WW..WW..WW..WW..WW..SS......SS..........SS......RR..",
      "WW..WW..WWWWWWWWWW..WW..WW..WWWWRRSSRRRRRRRRRRRRSSSSSSRRRR..RR..",
      "WW..WW..WWWWWWWWWW..WW..WW..WWWWRRSSRRRRRRRRRRRRSSSSSSRRRR..RR..",
      "WW..WW..WW..........WW..WW......................SS......RR..SS..",
      "WW..WW..WW..........WW..WW......................SS......RR..SS..",
      "WW..WWWWWW..WWWWWWWWWW..WW..EEEEEE..EESSSSSSRR..SS..SS..SS..RR..",
      "WW..WWWWWW..WWWWWWWWWW..WW..EEEEEE..EESSSSSSRR..SS..SS..SS..RR..",
      "........BB..........FF..BB............IIIIIIRRIIIIIISSIIRRIIRRII",
      "........BB..........FF..BB............IIIIIIRRIIIIIISSIIRRIIRRII",
      "FF..BB..BBFFBBFFFF..FF..FF..EEEEEEEEEERRRRIISSRRRRRRRRIIRRIIRRRR",
      "FF..BB..BBFFBBFFFF..FF..FF..EEEEEEEEEERRRRIISSRRRRRRRRIIRRIIRRRR",
      "................FF..BB..FF......SS....IIIIIIIIIIIIIIRRIIRRIIIIII",
      "................FF..BB..FF......SS....IIIIIIIIIIIIIIRRIIRRIIIIII",
      "FFBBFFFFFF..BB..FF..FF..BBFFFFFFRRIIRRRRRRSSRRSSRRIISSIIRRIIRRII",
      "FFBBFFFFFF..BB..FF..FF..BBFFFFFFRRIIRRRRRRSSRRSSRRIISSIIRRIIRRII",
      "FF..........FF..BB..BB..........RRIIRRIIIIIIIIIIIIIISSIIRRIIRRII",
      "FF..........FF..BB..BB..........RRIIRRIIIIIIIIIIIIIISSIIRRIIRRII",
      "FF..BBBBFFBBFF..FF..FFFFFFFFFF..RRIISSRRRRRRRRRRSSRRSSIIRRIIRRII",
      "FF..BBBBFFBBFF..FF..FFFFFFFFFF..RRIISSRRRRRRRRRRSSRRSSIIRRIIRRII",
      "BB..........BB..BB..BB......BB..RRIIIIIIIIIIIIIIIIIIIIIIRRIIRRII",
      "BB..........BB..BB..BB......BB..RRIIIIIIIIIIIIIIIIIIIIIIRRIIRRII",
      "BB..FFBBFF..FF..BB..FF..FFFFBB..RRRRRRIIRRSSSSRRRRSSSSSSSSIISSII",
      "BB..FFBBFF..FF..BB..FF..FFFFBB..RRRRRRIIRRSSSSRRRRSSSSSSSSIISSII",
      "........FF..FF..BB..BB..FF......IIIISSIIIIIIIIIIIIIIIIIIIIIIIIII",
      "........FF..FF..BB..BB..FF......IIIISSIIIIIIIIIIIIIIIIIIIIIIIIII",
      "FFBBFF..FF..BBBBFF..FF..BB...RSSR...RRRRSSSSRRRRSSRRRRRRSSRRRRII",
      "FFBBFF..FF..BBBBFF..FF..BB...RRRR...RRRRSSSSRRRRSSRRRRRRSSRRRRII",
      "BB......FF..............FF...RQQR...RRIIIIIIIIIIIIIIIIIIIIIIIIII",
      "BB......FF..............FF...RQQR...RRIIIIIIIIIIIIIIIIIIIIIIIIII"
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 8
      },
      {
        "col": 62,
        "row": 8
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 5,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 5,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      }
    ],
    "initialPickups": [
      {
        "kind": "AMPHIBIOUS",
        "col": 14,
        "row": 12,
        "ttl": null
      }
    ],
    "groundStyle": {
      "id": "stage-48",
      "label": "迷宫黑曜板",
      "baseColor": "#b2b5be",
      "accentColor": "#c5c8d0",
      "detailColor": "#8e846e",
      "pattern": "obsidian_rock",
      "seed": 5113
    }
  },
  {
    "id": "stage-49",
    "name": "49 钢铁风暴",
    "subtitle": "第 5 章 · 风暴停机坪",
    "chapter": 5,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................................................",
      "................................................................",
      "..FFFFFFFFFFFFF..................................FFFFFFFFFFFFF..",
      "..FFBBBBBBBBBBF..BBBBBBBBB.SSS..SSSSS.BBBBBBBBB..FBBBBBBBBBBFF..",
      ".FFFBRRRRRRRRBF..BRRRRRRRB.SSRRRRRRSS.BRRRRRRRB..FBRRRRRRRRBFFF.",
      ".FFFBRRRRRRRRBF..BRRRRRRRB.SSRRRRRRSS.BRRRRRRRB..FBRRRRRRRRBFFF.",
      "....BBBBBBBBBBF..BBBBBBBBB.SSSSSSSSSS.BBBBBBBBB..FBBBBBBBBBB....",
      "....FFFFFFFFFFF..................................FFFFFFFFFFF....",
      ".FFFFFFFFFFFFFF..................................FFFFFFFFFFFFFF.",
      "WWWWWWWW....WWWWWWWWWW....WWWW....WWWW....WWWWWWWWWW....WWWWWWWW",
      "WWWWWWWW....WWWWWWWWWW....WWWW....WWWW....WWWWWWWWWW....WWWWWWWW",
      "WWWWWWWW....WWWWWWWWWW....WWWW....WWWW....WWWWWWWWWW....WWWWWWWW",
      "WWWWWWWW....WWWWWWWWWW....WWWW....WWWW....WWWWWWWWWW....WWWWWWWW",
      "..IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII..",
      ".FFFFFFFFFFFIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIFFFFFFFFFFF.",
      ".FFBBBBBBBBBIIEEBBEEIIISSSSSSS....SSSSSSSIIIEEBBEEIIBBBBBBBBBFF.",
      ".FFBBSSSSSBBIIEEEEEEIIISSRRRRR....RRRRRSSIIIEEEEEEIIBBSSSSSBBFF.",
      ".FFBBSSSSSBBIIEE..EEIIISSRRRRR....RRRRRSSIIIEE..EEIIBBSSSSSBBFF.",
      ".FFBBBBBBBBBIIEE..EEIIISSSSSSS....SSSSSSSIIIEE..EEIIBBBBBBBBBFF.",
      ".FFFFFFFFFFFIIRRRRRRIIIIIIIIIIIIIIIIIIIIIIIIRRRRRRIIFFFFFFFFFFF.",
      ".FFFFFFFFFFFIIRRRRRRIIIIIIIIIIIIIIIIIIIIIIIIRRRRRRIIFFFFFFFFFFF.",
      ".FFBBBBBBBBBIIEE..EEIIBBSSSSBBBBBBBBSSSSBBIIEE..EEIIBBBBBBBBBFF.",
      ".FFBRRRRRRRBIIEE..EEIIBBSSSSRRRRRRRRSSSSBBIIEE..EEIIBRRRRRRRBFF.",
      ".FFBRRRRRRRBIIEEEEEEIIBBSSSSRRRRRRRRSSSSBBIIEEEEEEIIBRRRRRRRBFF.",
      ".FFBBBBBBBBBIIEEBBEEIIBBSSSSBBBBBBBBSSSSBBIIEEBBEEIIBBBBBBBBBFF.",
      ".FFFFFFFFFFFIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIFFFFFFFFFFF.",
      ".FFFFFFFFFFFIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIFFFFFFFFFFF.",
      ".FFFFFFFFFFFIIIIIIIIIIIIIIBBBBBBBBBBBBIIIIIIIIIIIIIIFFFFFFFFFFF.",
      ".FFBBBBBBBBBBIISSSSSSSSSIIBRRSSSSSSRRBIISSSSSSSSSIIBBBBBBBBBBFF.",
      ".FFBRRRRRRRRBIISSRRRRRSSIIBRRSSSSSSRRBIISSRRRRRSSIIBRRRRRRRRBFF.",
      ".FFBRRRRRRRRBIISSSSSSSSSIIBRRRRRRRRRRBIISSSSSSSSSIIBRRRRRRRRBFF.",
      ".FFBBBBBBBBBBIIIIIIIIIIIIIBBBBBBBBBBBBIIIIIIIIIIIIIBBBBBBBBBBFF.",
      ".FFFFFFFFFFFIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIFFFFFFFFFFF.",
      "..IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII..",
      "..IIIIIIIIIIIIIIIIIIIIII..BBRRSSSSRRBB..IIIIIIIIIIIIIIIIIIIIII..",
      "....BBBBBBBBBB..BBBBBBB...BBRRRRRRRRBB...BBBBBBB..BBBBBBBBBB....",
      "....BRRRRRRRRB..BRRRRRB..................BRRRRRB..BRRRRRRRRB....",
      "....BBBBBBBBBB..BBBBBBB..................BBBBBBB..BBBBBBBBBB....",
      ".............................RSSR...............................",
      ".............................RRRR...............................",
      ".............................RQQR...............................",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 6
      },
      {
        "col": 62,
        "row": 6
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 4,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 5,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 5,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-49",
      "label": "风暴停机坪",
      "baseColor": "#acb5bf",
      "accentColor": "#bfc8d1",
      "detailColor": "#8e846e",
      "pattern": "storm_apron",
      "seed": 5147
    }
  },
  {
    "id": "stage-50",
    "name": "50 终极 2004 皇冠",
    "subtitle": "第 5 章 · 皇冠金纹石",
    "chapter": 5,
    "cols": 64,
    "rows": 42,
    "grid": [
      "................................................................",
      "................................................................",
      "..IIIIIIIIIIIIIIIIIIIIIIIIIIII..IIIIIIIIIIIIIIIIIIIIIIIIIIIIII..",
      "..IIIIIIIIIIIIIIIIIIIIIIIIIIII..IIIIIIIIIIIIIIIIIIIIIIIIIIIIII..",
      "..IIIIIIIIIIIIIIIIIIIIIIIIIIIIEEEEIIIIIIIIIIIIIIIIIIIIIIIIIIII..",
      "..IIIIIIIIIIIIIIIIIIIIIIIIIIIIEEEEIIIIIIIIIIIIIIIIIIIIIIIIIIII..",
      "..IIIIIIIIIIIIIIIIIIEEEEIIIIIIEEEEIIIIIIEEEEIIIIIIIIIIIIIIIIII..",
      "..IIIIIIIIIIIIIIIIIIEEEEIIIIISSSSSSIIIIIEEEEIIIIIIIIIIIIIIIIII..",
      "....IIIIIIIEEEEIIIISSSSSSIIIISSSSSSIIIISSSSSSIIIIEEEEIIIIIII....",
      "....IIIIIIIEEEEIIIISSSSSSIIIISSSSSSIIIISSSSSSIIIIEEEEIIIIIII....",
      "..IIIIIIIISSSSSSIIISSSSSSIIIISSSSSSIIIISSSSSSIIISSSSSSIIIIIIII..",
      "..IIIIIIIISSSSSSIIBBBBBBBIIBBBBBBBBBBIIBBBBBBBIISSSSSSIIIIIIII..",
      "..WWWWWWIISSSSSSIIBRRRRRBIIBRRRRRRRRBIIBRRRRRBIISSSSSSIIWWWWWW..",
      "..WWWWWWIIBBBBBBIIBRRRRRBIIBRRRRRRRRBIIBRRRRRBIIBBBBBBIIWWWWWW..",
      "..WWWWWWIIBRRRRBIIBRRRRRBIIBRRRRRRRRBIIBRRRRRBIIBRRRRBIIWWWWWW..",
      "..WWWWWWIIBRRRRBIIBRRRRRBIIBRRRRRRRRBIIBRRRRRBIIBRRRRBIIWWWWWW..",
      "........IIBBBBBBIIBBBBBBBIIBBBBBBBBBBIIBBBBBBBIIBBBBBBII........",
      "........IIBSSSSSSSS..SSSSSS..SSSSSS..SSSSSS..SSSSSSSSBII........",
      "........IIBRRRRRRRR..RRRRRR..RRRRRR..RRRRRR..RRRRRRRRBII........",
      "..WWWWWWIIBRRREEEER..RSSSSR..REEEER..RSSSSR..REEEERRRBIIWWWWWW..",
      "..WWWWWWIIBRRREEEER..RSSSSR..REEEER..RSSSSR..REEEERRRBIIWWWWWW..",
      "..WWWWWWIIBRRREEEER..RSSSSR..REEEER..RSSSSR..REEEERRRBIIWWWWWW..",
      "..WWWWWWIIBRRREEEER..RSSSSR..REEEER..RSSSSR..REEEERRRBIIWWWWWW..",
      "..IIIIIIIIBRRRRRRRR..RRRRRR..RRRRRR..RRRRRR..RRRRRRRRBIIIIIIII..",
      ".FFFFFFFFFBSSSSSSSS..SSSSSS..SSSSSS..SSSSSS..SSSSSSSSBFFFFFFFFF.",
      ".FFFFFFFFFFFFFFFIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIFFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFFFIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIFFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFBBBBBBBBBBBFFFBBBBBBBBBBBBBBFFFBBBBBBBBBBBFFFFFFFFFF.",
      ".FFFFFFFFFFBRRSSSSSRRBFFFBRRREEEEEERRRBFFFBRRSSSSSRRBFFFFFFFFFF.",
      ".FFFFFFFFFFBRRSSSSSRRBFFFBRRREEEEEERRRBFFFBRRSSSSSRRBFFFFFFFFFF.",
      ".FFFFFFFFFFBBBBBBBBBBBFFFBBBBBBBBBBBBBBFFFBBBBBBBBBBBFFFFFFFFFF.",
      ".FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF.",
      ".FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF.",
      ".FFBBBBBBBBBBFFBBBBBBBBB................BBBBBBBBBFFBBBBBBBBBBFF.",
      ".FFBRRRRRRRRBFFBRSSSSSRB..BBRRSSSSRRBB..BRSSSSSRBFFBRRRRRRRRBFF.",
      ".FFBRRRRRRRRBFFBRSSSSSRB..BBRRRRRRRRBB..BRSSSSSRBFFBRRRRRRRRBFF.",
      ".FFBBBBBBBBBBFFBBBBBBBBB................BBBBBBBBBFFBBBBBBBBBBFF.",
      ".FFFFFFFFFFFFFFF................................FFFFFFFFFFFFFFF.",
      ".............................RSSR...............................",
      ".............................RRRR...............................",
      ".............................RQQR...............................",
      ".............................RQQR..............................."
    ],
    "playerSpawn": {
      "col": 26,
      "row": 40
    },
    "baseGrid": {
      "col": 30,
      "row": 40
    },
    "enemySpawns": [
      {
        "col": 0,
        "row": 0
      },
      {
        "col": 30,
        "row": 0
      },
      {
        "col": 62,
        "row": 0
      },
      {
        "col": 0,
        "row": 8
      },
      {
        "col": 62,
        "row": 8
      }
    ],
    "maxActiveEnemies": 7,
    "enemyWave": [
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 0,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 1,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 5,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 2,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 2,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 1,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 3,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 3,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 2,
        "isElite": false,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 3,
        "isElite": false,
        "equipment": "SNOW_TREADS"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 4,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 4,
        "isElite": true,
        "equipment": "CAMOUFLAGE"
      },
      {
        "enemyType": "DEMOLITION",
        "shield": 4,
        "colorVariant": 0,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "FLAME",
        "shield": 3,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ASSAULT",
        "shield": 2,
        "colorVariant": 5,
        "isElite": true,
        "equipment": "RAINBOW_FRAME"
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 5,
        "isElite": false,
        "equipment": "FRONTAL_ARMOR"
      },
      {
        "enemyType": "MINELAYER",
        "shield": 2,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "RAPID",
        "shield": 1,
        "colorVariant": 5,
        "isElite": true,
        "equipment": "AMPHIBIOUS"
      },
      {
        "enemyType": "STANDARD",
        "shield": 0,
        "colorVariant": 5,
        "isElite": false,
        "equipment": null
      },
      {
        "enemyType": "ARMOR_PIERCING",
        "shield": 5,
        "colorVariant": 0,
        "isElite": false,
        "equipment": "CAMOUFLAGE"
      }
    ],
    "initialPickups": [],
    "groundStyle": {
      "id": "stage-50",
      "label": "皇冠金纹石",
      "baseColor": "#e1d6bc",
      "accentColor": "#ede4cf",
      "detailColor": "#8e846e",
      "pattern": "royal_marble",
      "seed": 5171
    }
  }
];
