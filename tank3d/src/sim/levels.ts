import type { LevelDefinition3D } from "./types.ts";

export const LEVELS_3D: readonly LevelDefinition3D[] = [
  {
    "id": "stage-00",
    "name": "00 装备靶场",
    "subtitle": "全地形与 2×2×2 细粒度 3D 残墙实弹靶场：红砖/灰砖/钢板/能量水晶/河流/树林/雪地一应俱全",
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
      }
    ],
    "groundStyle": {
      "id": "stage-00",
      "label": "军工靶场水泥",
      "baseColor": "#d5ccb8",
      "accentColor": "#c2b69d",
      "detailColor": "#9c8f76",
      "pattern": "training_concrete"
    }
  },
  {
    "id": "stage-01",
    "name": "01 铁壁前哨",
    "subtitle": "经典高密度立体要塞：红砖掩体、灰砖堡垒、森林火线与防卫金鹰基地",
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
      }
    ],
    "groundStyle": {
      "id": "stage-01",
      "label": "前哨岩板",
      "baseColor": "#cfc6b0",
      "accentColor": "#b8ae96",
      "detailColor": "#8e846e",
      "pattern": "fortress_slate"
    }
  },
  {
    "id": "stage-03",
    "name": "03 威尼斯水迷宫",
    "subtitle": "纯粹单车宽水城 3D 迷宫：蔚蓝下沉河道纵横交错，石板窄巷灵活穿行隔水对射",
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
    "maxActiveEnemies": 6,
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
      }
    ],
    "groundStyle": {
      "id": "stage-03",
      "label": "水城石道",
      "baseColor": "#e6dec8",
      "accentColor": "#cfc4a6",
      "detailColor": "#a89b7c",
      "pattern": "venetian_stone"
    }
  },
  {
    "id": "stage-06",
    "name": "06 经典灰砖迷宫",
    "subtitle": "致敬 2004 经典灰砖迷宫：高耸厚重灰砖巷道、中央钢板壁垒与基地四角钢堡",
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
    "maxActiveEnemies": 6,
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
      }
    ],
    "groundStyle": {
      "id": "stage-06",
      "label": "灰砖沙岩",
      "baseColor": "#dcc79c",
      "accentColor": "#c5ac7b",
      "detailColor": "#9e8554",
      "pattern": "desert_sand"
    }
  }
];
