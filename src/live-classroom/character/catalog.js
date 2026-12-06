// Artwork and fitted rigs recovered from the Leadership Roleplay Camera studio.
export const assetBase = '/assets/live-classroom-characters/';
export const groups = [
  { id: 'cartoon', name: 'Professional cartoons' },
  { id: 'illustrated', name: 'Expressive characters' },
  { id: 'fun', name: 'Mascots' },
  { id: 'portraits', name: 'Portraits' },
];
export const groupOf = character => ['people', 'waist'].includes(character.group) ? 'portraits' : character.group;

export const characters = [
  {
    "id": "maya",
    "name": "Maya Bennett",
    "role": "Supervisor",
    "group": "people",
    "rig": {
      "top": 0.0988235294117647,
      "bottom": 1.0,
      "head": [0.5035000000000001, 0.5075, 0.58206, 0.749],
      "eyes": [[0.37, 0.426, 0.072, 0.023], [0.637, 0.425, 0.07, 0.023]],
      "mouth": [0.506, 0.603, 0.141, 0.077],
      "mouthArch": -0.008,
      "style": 0
    },
    "src": "maya.webp",
    "thumb": "maya-thumb.jpg",
    "limbs": {
      "anchors": [[0.1598, 0.8306], [0.8632, 0.8306]],
      "proportions": {
        "upperArm": 0.24914,
        "forearm": 0.20384,
        "hand": 0.18742,
        "shoulderRadius": 0.06575,
        "elbowRadius": 0.048,
        "forearmRadius": 0.04368,
        "palmWidth": 1.0482
      },
      "sleeves": [[36, 38, 54], [39, 40, 58]],
      "fabric": [[0.1158, 0.8707], [0.9072, 0.8707]],
      "handStyle": "hand",
      "skin": [177, 104, 73],
      "shortSleeves": false
    }
  },
  {
    "id": "mateo",
    "name": "Mateo Rivera",
    "role": "Team Member",
    "group": "people",
    "rig": {
      "top": 0.08705882352941176,
      "bottom": 1.0,
      "head": [0.505, 0.508, 0.5842400000000001, 0.753],
      "eyes": [[0.371, 0.427, 0.069, 0.022], [0.639, 0.425, 0.07, 0.021]],
      "mouth": [0.503, 0.596, 0.13, 0.07],
      "mouthArch": -0.003,
      "style": 0
    },
    "src": "mateo.webp",
    "thumb": "mateo-thumb.jpg",
    "limbs": {
      "anchors": [[0.14, 0.8333], [0.86, 0.8333]],
      "proportions": {
        "upperArm": 0.25494,
        "forearm": 0.20859,
        "hand": 0.19053,
        "shoulderRadius": 0.06737,
        "elbowRadius": 0.04918,
        "forearmRadius": 0.04476,
        "palmWidth": 1.0487
      },
      "sleeves": [[94, 108, 155], [95, 110, 158]],
      "fabric": [[0.095, 0.8728], [0.905, 0.8728]],
      "handStyle": "hand",
      "skin": [205, 137, 100],
      "shortSleeves": false
    }
  },
  {
    "id": "priya",
    "name": "Priya Shah",
    "role": "Facilitator",
    "group": "people",
    "rig": {
      "top": 0.1,
      "bottom": 1.0,
      "head": [0.5305, 0.504, 0.5907800000000001, 0.747],
      "eyes": [[0.395, 0.423, 0.065, 0.021], [0.666, 0.421, 0.069, 0.021]],
      "mouth": [0.535, 0.598, 0.124, 0.074],
      "mouthArch": -0.004,
      "style": 0
    },
    "src": "priya.webp",
    "thumb": "priya-thumb.jpg",
    "limbs": {
      "anchors": [[0.1415, 0.8292], [0.8602, 0.8292]],
      "proportions": {
        "upperArm": 0.25438,
        "forearm": 0.20813,
        "hand": 0.18984,
        "shoulderRadius": 0.06716,
        "elbowRadius": 0.04903,
        "forearmRadius": 0.04462,
        "palmWidth": 1.0483
      },
      "sleeves": [[79, 37, 46], [78, 37, 46]],
      "fabric": [[0.0966, 0.8697], [0.9052, 0.8697]],
      "handStyle": "hand",
      "skin": [222, 146, 105],
      "shortSleeves": false
    }
  },
  {
    "id": "grace",
    "name": "Grace Park",
    "role": "Project Lead",
    "group": "people",
    "rig": {
      "top": 0.03827751196172249,
      "bottom": 0.9904306220095693,
      "head": [0.49849999999999994, 0.4055, 0.39894, 0.638],
      "eyes": [[0.407, 0.323, 0.047, 0.016], [0.59, 0.324, 0.048, 0.016]],
      "mouth": [0.502, 0.492, 0.081, 0.057],
      "mouthArch": -0.006,
      "style": 0
    },
    "src": "grace.webp",
    "thumb": "grace-thumb.jpg",
    "limbs": {
      "anchors": [[0.2015, 0.7525], [0.8113, 0.7525]],
      "proportions": {
        "upperArm": 0.32555,
        "forearm": 0.26636,
        "hand": 0.21516,
        "shoulderRadius": 0.08568,
        "elbowRadius": 0.06254,
        "forearmRadius": 0.05691,
        "palmWidth": 1.0472
      },
      "sleeves": [[173, 130, 100], [166, 123, 94]],
      "fabric": [[0.1634, 0.8089], [0.8494, 0.8089]],
      "handStyle": "hand",
      "skin": [187, 136, 111],
      "shortSleeves": false
    }
  },
  {
    "id": "daniel",
    "name": "Daniel Brooks",
    "role": "Senior Advisor",
    "group": "people",
    "rig": {
      "top": 0.030303030303030304,
      "bottom": 0.9920255183413078,
      "head": [0.5015000000000001, 0.40900000000000003, 0.42945999999999995, 0.619],
      "eyes": [[0.403, 0.326, 0.046, 0.017], [0.6, 0.328, 0.047, 0.017]],
      "mouth": [0.506, 0.467, 0.081, 0.052],
      "mouthArch": -0.006,
      "style": 0
    },
    "src": "daniel.webp",
    "thumb": "daniel-thumb.jpg",
    "limbs": {
      "anchors": [[0.2238, 0.7402], [0.8336, 0.7402]],
      "proportions": {
        "upperArm": 0.32654,
        "forearm": 0.26717,
        "hand": 0.20957,
        "shoulderRadius": 0.08575,
        "elbowRadius": 0.0626,
        "forearmRadius": 0.05696,
        "palmWidth": 1.0465
      },
      "sleeves": [[63, 60, 65], [63, 60, 64]],
      "fabric": [[0.1857, 0.7999], [0.8717, 0.7999]],
      "handStyle": "hand",
      "skin": [178, 133, 113],
      "shortSleeves": false
    }
  },
  {
    "id": "marcus",
    "name": "Marcus Reed",
    "role": "Peer Coach",
    "group": "people",
    "rig": {
      "top": 0.03508771929824561,
      "bottom": 1.0,
      "head": [0.4995, 0.369, 0.4076599999999999, 0.585],
      "eyes": [[0.406, 0.287, 0.05, 0.019], [0.593, 0.287, 0.052, 0.019]],
      "mouth": [0.507, 0.432, 0.096, 0.057],
      "mouthArch": -0.007,
      "style": 0
    },
    "src": "marcus.webp",
    "thumb": "marcus-thumb.jpg",
    "limbs": {
      "anchors": [[0.2187, 0.7199], [0.794, 0.7199]],
      "proportions": {
        "upperArm": 0.31114,
        "forearm": 0.25457,
        "hand": 0.20601,
        "shoulderRadius": 0.08113,
        "elbowRadius": 0.05923,
        "forearmRadius": 0.05389,
        "palmWidth": 1.0441
      },
      "sleeves": [[49, 69, 61], [48, 69, 61]],
      "fabric": [[0.1828, 0.7863], [0.83, 0.7863]],
      "handStyle": "hand",
      "skin": [140, 94, 70],
      "shortSleeves": true
    }
  },
  {
    "id": "leila",
    "name": "Leila Haddad",
    "role": "New Team Member",
    "group": "people",
    "rig": {
      "top": 0.02073365231259968,
      "bottom": 1.0,
      "head": [0.5155, 0.3895, 0.41202000000000005, 0.613],
      "eyes": [[0.421, 0.307, 0.045, 0.018], [0.61, 0.308, 0.046, 0.018]],
      "mouth": [0.519, 0.474, 0.082, 0.054],
      "mouthArch": -0.007,
      "style": 0
    },
    "src": "leila.webp",
    "thumb": "leila-thumb.jpg",
    "limbs": {
      "anchors": [[0.2272, 0.7388], [0.7967, 0.7388]],
      "proportions": {
        "upperArm": 0.30688,
        "forearm": 0.25108,
        "hand": 0.2061,
        "shoulderRadius": 0.08024,
        "elbowRadius": 0.05857,
        "forearmRadius": 0.0533,
        "palmWidth": 1.045
      },
      "sleeves": [[68, 33, 49], [67, 32, 47]],
      "fabric": [[0.1916, 0.8007], [0.8323, 0.8007]],
      "handStyle": "hand",
      "skin": [196, 140, 114],
      "shortSleeves": false
    }
  },
  {
    "id": "bear",
    "name": "Creasy Bear",
    "role": "Mascot",
    "group": "fun",
    "rig": {
      "top": 0.08358662613981763,
      "bottom": 0.9574468085106383,
      "head": [0.5, 0.48900000000000005, 0.4098399999999999, 0.704],
      "eyes": [[0.406, 0.406, 0.037, 0.037], [0.594, 0.408, 0.037, 0.037]],
      "mouth": [0.497, 0.61, 0.084, 0.088],
      "mouthArch": -0.014,
      "style": 1
    },
    "src": "bear.webp",
    "thumb": "bear-thumb.jpg",
    "limbs": {
      "anchors": [[0.2818, 0.7864], [0.7098, 0.7864]],
      "proportions": {
        "upperArm": 0.23751,
        "forearm": 0.19433,
        "hand": 0.1686,
        "shoulderRadius": 0.06488,
        "elbowRadius": 0.04736,
        "forearmRadius": 0.0431,
        "palmWidth": 1.0603
      },
      "sleeves": [[22, 66, 183], [21, 64, 176]],
      "fabric": [[0.2551, 0.8269], [0.7366, 0.8269]],
      "handStyle": "paw",
      "skin": [178, 98, 49],
      "shortSleeves": false
    }
  },
  {
    "id": "donkey",
    "name": "Dottie Donkey",
    "role": "The Skeptic",
    "group": "fun",
    "rig": {
      "top": 0.0,
      "bottom": 1.0,
      "head": [0.5, 0.5145, 0.40548, 0.812],
      "eyes": [[0.407, 0.434, 0.046, 0.039], [0.593, 0.431, 0.048, 0.04]],
      "mouth": [0.499, 0.701, 0.088, 0.101],
      "mouthArch": -0.023,
      "style": 1
    },
    "src": "donkey.webp",
    "thumb": "donkey-thumb.jpg",
    "limbs": {
      "anchors": [[0.247, 0.8731], [0.746, 0.8731]],
      "proportions": {
        "upperArm": 0.24789,
        "forearm": 0.20282,
        "hand": 0.17964,
        "shoulderRadius": 0.06874,
        "elbowRadius": 0.05018,
        "forearmRadius": 0.04567,
        "palmWidth": 1.0657
      },
      "sleeves": [[65, 100, 102], [72, 113, 115]],
      "fabric": [[0.2158, 0.9032], [0.7772, 0.9032]],
      "handStyle": "hoof",
      "skin": [79, 65, 57],
      "shortSleeves": false
    }
  },
  {
    "id": "robot",
    "name": "Office Robot",
    "role": "Process Lead",
    "group": "fun",
    "rig": {
      "top": 0.24583333333333332,
      "bottom": 1.0,
      "head": [0.493, 0.5635, 0.5668000000000001, 0.747],
      "eyes": [[0.363, 0.482, 0.069, 0.069], [0.623, 0.481, 0.069, 0.069]],
      "mouth": [0.49, 0.623, 0.104, 0.056],
      "mouthArch": 0,
      "style": 2
    },
    "src": "robot.webp",
    "thumb": "robot-thumb.jpg",
    "limbs": {
      "anchors": [[0.264, 0.8292], [0.736, 0.8292]],
      "proportions": {
        "upperArm": 0.23922,
        "forearm": 0.19573,
        "hand": 0.16992,
        "shoulderRadius": 0.06537,
        "elbowRadius": 0.04772,
        "forearmRadius": 0.04343,
        "palmWidth": 1.0604
      },
      "sleeves": [[141, 143, 148], [154, 154, 153]],
      "fabric": [[0.2345, 0.8697], [0.7655, 0.8697]],
      "handStyle": "metal",
      "skin": [153, 154, 158],
      "shortSleeves": false
    }
  },
  {
    "id": "raccoon",
    "name": "Riff Raccoon",
    "role": "Office Manager",
    "group": "fun",
    "rig": {
      "top": 0.16666666666666666,
      "bottom": 1.0,
      "head": [0.5035000000000001, 0.5595, 0.4905, 0.726],
      "eyes": [[0.391, 0.477, 0.053, 0.043], [0.616, 0.478, 0.053, 0.043]],
      "mouth": [0.504, 0.647, 0.104, 0.079],
      "mouthArch": -0.02,
      "style": 1
    },
    "src": "raccoon.webp",
    "thumb": "raccoon-thumb.jpg",
    "limbs": {
      "anchors": [[0.2778, 0.815], [0.7278, 0.815]],
      "proportions": {
        "upperArm": 0.23014,
        "forearm": 0.1883,
        "hand": 0.162,
        "shoulderRadius": 0.06248,
        "elbowRadius": 0.04561,
        "forearmRadius": 0.04151,
        "palmWidth": 1.0581
      },
      "sleeves": [[91, 40, 47], [110, 51, 56]],
      "fabric": [[0.2497, 0.8589], [0.7559, 0.8589]],
      "handStyle": "paw",
      "skin": [86, 75, 71],
      "shortSleeves": false
    }
  },
  {
    "id": "maya-waist",
    "name": "Maya Bennett",
    "role": "Supervisor",
    "group": "waist",
    "rig": {
      "top": 0.037082818294190356,
      "bottom": 1.0,
      "head": [0.5079358816146851, 0.2501396105909082, 0.21726694107055666, 0.31588544067552565],
      "eyes": [[0.4581040143966675, 0.18473131483137534, 0.02383413255214691, 0.007243551860928394], [0.5577677488327026, 0.1840562461812063, 0.023964595198631283, 0.007215118323474652]],
      "mouth": [0.5104924440383911, 0.262602704896031, 0.040569276809692384, 0.03179648412107979],
      "mouthArch": -0.0013295475425767478,
      "style": 0
    },
    "src": "maya-waist.webp",
    "thumb": "maya-waist-thumb.jpg",
    "limbs": {
      "anchors": [[0.2903, 0.4456], [0.7415, 0.449]],
      "proportions": {
        "upperArm": 0.35404,
        "forearm": 0.26804,
        "hand": 0.17929,
        "shoulderRadius": 0.05954,
        "elbowRadius": 0.04347,
        "forearmRadius": 0.03955,
        "palmWidth": 0.992
      },
      "sleeves": [[38, 39, 53], [38, 40, 54]],
      "fabric": [[0.2609, 0.555], [0.7709, 0.5585]],
      "handStyle": "hand",
      "skin": [165, 99, 69],
      "shortSleeves": false,
      "gestureBottom": 0.7811
    },
    "identity": "maya"
  },
  {
    "id": "mateo-waist",
    "name": "Mateo Rivera",
    "role": "Team Member",
    "group": "waist",
    "rig": {
      "top": 0.02843016069221261,
      "bottom": 1.0,
      "head": [0.4858417958021164, 0.24869855500214327, 0.20025602638721468, 0.31585629370952273],
      "eyes": [[0.43991151452064514, 0.18169956316317262, 0.023632662892341613, 0.007201172041215174], [0.5317720770835876, 0.18138206942635504, 0.022662584781646726, 0.006589299193566165]],
      "mouth": [0.4890412539243698, 0.25882225488260735, 0.03710304737091064, 0.029124745614861676],
      "mouthArch": 0.0012647947215916333,
      "style": 0
    },
    "src": "mateo-waist.webp",
    "thumb": "mateo-waist-thumb.jpg",
    "limbs": {
      "anchors": [[0.2569, 0.4508], [0.7252, 0.444]],
      "proportions": {
        "upperArm": 0.3245,
        "forearm": 0.27296,
        "hand": 0.18261,
        "shoulderRadius": 0.0619,
        "elbowRadius": 0.04519,
        "forearmRadius": 0.04112,
        "palmWidth": 1.0035
      },
      "sleeves": [[79, 91, 131], [85, 99, 142]],
      "fabric": [[0.2256, 0.5602], [0.7565, 0.5535]],
      "handStyle": "hand",
      "skin": [211, 147, 113],
      "shortSleeves": false,
      "gestureBottom": 0.7811
    },
    "identity": "mateo"
  },
  {
    "id": "priya-waist",
    "name": "Priya Shah",
    "role": "Facilitator",
    "group": "waist",
    "rig": {
      "top": 0.034610630407911,
      "bottom": 1.0,
      "head": [0.49875296652317047, 0.2474097689505487, 0.20228890836238864, 0.3106802646692368],
      "eyes": [[0.4523564279079437, 0.1844023868938901, 0.02499944597482681, 0.00786463206792792], [0.5451495051383972, 0.18387615956983105, 0.024756850004196165, 0.007931507142129443]],
      "mouth": [0.5004388689994812, 0.2611802575467396, 0.0364766263961792, 0.028588837741361412],
      "mouthArch": -0.002318511639890941,
      "style": 0
    },
    "src": "priya-waist.webp",
    "thumb": "priya-waist-thumb.jpg",
    "limbs": {
      "anchors": [[0.293, 0.4496], [0.7251, 0.4417]],
      "proportions": {
        "upperArm": 0.35133,
        "forearm": 0.28913,
        "hand": 0.19262,
        "shoulderRadius": 0.05702,
        "elbowRadius": 0.04163,
        "forearmRadius": 0.03788,
        "palmWidth": 0.9823
      },
      "sleeves": [[66, 34, 41], [73, 39, 46]],
      "fabric": [[0.2644, 0.5599], [0.7537, 0.552]],
      "handStyle": "hand",
      "skin": [210, 141, 102],
      "shortSleeves": false,
      "gestureBottom": 0.7794
    },
    "identity": "priya"
  },
  {
    "id": "maya-cartoon",
    "name": "Maya Bennett",
    "role": "Supervisor",
    "group": "illustrated",
    "rig": {
      "top": 0.028708133971291867,
      "bottom": 0.988835725677831,
      "head": [0.5089999999999999, 0.301136, 0.18523895999999987, 0.382],
      "eyes": [[0.466514, 0.22027200000000002, 0.03007, 0.014885], [0.5514859999999999, 0.22027200000000002, 0.03007, 0.014885]],
      "mouth": [0.509, 0.30889500000000003, 0.029876, 0.04580000000000001],
      "mouthArch": 0,
      "style": 0
    },
    "src": "maya-cartoon.webp",
    "thumb": "maya-cartoon-thumb.jpg",
    "limbs": {
      "anchors": [[0.3258, 0.505], [0.6919, 0.5065]],
      "proportions": {
        "upperArm": 0.31951,
        "forearm": 0.23819,
        "hand": 0.16161,
        "shoulderRadius": 0.0604,
        "elbowRadius": 0.04409,
        "forearmRadius": 0.04013,
        "palmWidth": 1.0103
      },
      "sleeves": [[35, 37, 57], [35, 37, 57]],
      "fabric": [[0.3028, 0.6021], [0.7149, 0.6036]],
      "handStyle": "hand",
      "skin": [161, 87, 48],
      "shortSleeves": false,
      "gestureBottom": 0.7946
    },
    "identity": "maya",
    "cartoon": {
      "eyeLine": 0.368,
      "eyeHeight": 0.065,
      "eyeWidth": 0.155,
      "eyeSpread": 0.219,
      "eyeTilt": 0.046,
      "eyeAsymmetry": 0,
      "crease": 0.5,
      "lash": 0.66,
      "browLine": 0.241,
      "browArch": 0.054,
      "browThickness": 0.035,
      "browSlant": 0.013,
      "noseWidth": 0.077,
      "noseTip": 0.579,
      "noseAsymmetry": 0,
      "mouthLine": 0.755,
      "mouthWidth": 0.154,
      "lipFullness": 0.03,
      "restSmile": 0.012,
      "lines": 0.72,
      "mustache": false,
      "freckles": false,
      "beautyMark": null,
      "rect": [0.412, 0.136, 0.194, 0.229],
      "iris": "#563628",
      "irisLight": "#905c3c",
      "brow": "#342629",
      "browLight": "#6f6059",
      "detail": "#713e34",
      "lip": "#884a45",
      "cheek": "#c8785a",
      "highlight": "#dfa071",
      "card": "#e3d5c7",
      "ink": "#2b1f26",
      "mouth": "#57283a",
      "tongue": "#ca7182"
    }
  },
  {
    "id": "mateo-cartoon",
    "name": "Mateo Rivera",
    "role": "Team Member",
    "group": "illustrated",
    "rig": {
      "top": 0.017543859649122806,
      "bottom": 0.988835725677831,
      "head": [0.4695, 0.30303199999999997, 0.17091635999999996, 0.383],
      "eyes": [[0.430299, 0.22217199999999998, 0.027565999999999997, 0.016279], [0.508701, 0.223956, 0.027565999999999997, 0.016279]],
      "mouth": [0.46950000000000003, 0.313602, 0.029535, 0.0446],
      "mouthArch": 0,
      "style": 0
    },
    "src": "mateo-cartoon.webp",
    "thumb": "mateo-cartoon-thumb.jpg",
    "limbs": {
      "anchors": [[0.2842, 0.4981], [0.6649, 0.4901]],
      "proportions": {
        "upperArm": 0.3245,
        "forearm": 0.22221,
        "hand": 0.15123,
        "shoulderRadius": 0.06246,
        "elbowRadius": 0.0456,
        "forearmRadius": 0.04149,
        "palmWidth": 1.0199
      },
      "sleeves": [[71, 92, 144], [70, 92, 144]],
      "fabric": [[0.2596, 0.595], [0.6894, 0.587]],
      "handStyle": "hand",
      "skin": [221, 138, 75],
      "shortSleeves": false,
      "gestureBottom": 0.795
    },
    "identity": "mateo",
    "cartoon": {
      "eyeLine": 0.368,
      "eyeHeight": 0.073,
      "eyeWidth": 0.154,
      "eyeSpread": 0.219,
      "eyeTilt": -0.013,
      "eyeAsymmetry": 0.004,
      "crease": 0.5,
      "lash": 0.25,
      "browLine": 0.241,
      "browArch": 0.052,
      "browThickness": 0.047,
      "browSlant": 0.013,
      "noseWidth": 0.065,
      "noseTip": 0.583,
      "noseAsymmetry": 0,
      "mouthLine": 0.774,
      "mouthWidth": 0.165,
      "lipFullness": 0.02,
      "restSmile": 0.012,
      "lines": 0,
      "mustache": true,
      "freckles": false,
      "beautyMark": null,
      "rect": [0.38, 0.141, 0.179, 0.223],
      "iris": "#684929",
      "irisLight": "#a77a43",
      "brow": "#35251f",
      "browLight": "#6e4935",
      "detail": "#985638",
      "lip": "#af6748",
      "cheek": "#dc8b62",
      "highlight": "#ffca8a",
      "card": "#dce5ec",
      "ink": "#2b1f26",
      "mouth": "#57283a",
      "tongue": "#ca7182"
    }
  },
  {
    "id": "priya-cartoon",
    "name": "Priya Shah",
    "role": "Facilitator",
    "group": "illustrated",
    "rig": {
      "top": 0.028708133971291867,
      "bottom": 1.0,
      "head": [0.5045, 0.289324, 0.17282603999999993, 0.363],
      "eyes": [[0.46486099999999997, 0.215648, 0.028416999999999998, 0.014348000000000001], [0.5441389999999999, 0.215648, 0.028416999999999998, 0.014348000000000001]],
      "mouth": [0.5045, 0.29730500000000004, 0.027874, 0.0422],
      "mouthArch": 0,
      "style": 0
    },
    "src": "priya-cartoon.webp",
    "thumb": "priya-cartoon-thumb.jpg",
    "limbs": {
      "anchors": [[0.323, 0.5003], [0.6927, 0.5015]],
      "proportions": {
        "upperArm": 0.30403,
        "forearm": 0.24876,
        "hand": 0.18061,
        "shoulderRadius": 0.05984,
        "elbowRadius": 0.04369,
        "forearmRadius": 0.03975,
        "palmWidth": 1.0133
      },
      "sleeves": [[84, 31, 56], [86, 32, 58]],
      "fabric": [[0.3012, 0.6022], [0.7145, 0.6035]],
      "handStyle": "hand",
      "skin": [206, 120, 63],
      "shortSleeves": false,
      "gestureBottom": 0.7962
    },
    "identity": "priya",
    "cartoon": {
      "eyeLine": 0.368,
      "eyeHeight": 0.068,
      "eyeWidth": 0.157,
      "eyeSpread": 0.219,
      "eyeTilt": 0.086,
      "eyeAsymmetry": 0,
      "crease": 0.5,
      "lash": 0.8,
      "browLine": 0.241,
      "browArch": 0.074,
      "browThickness": 0.035,
      "browSlant": 0.019,
      "noseWidth": 0.058,
      "noseTip": 0.584,
      "noseAsymmetry": 0,
      "mouthLine": 0.755,
      "mouthWidth": 0.154,
      "lipFullness": 0.034,
      "restSmile": 0.021,
      "lines": 0.33,
      "mustache": false,
      "freckles": false,
      "beautyMark": null,
      "rect": [0.414, 0.138, 0.181, 0.211],
      "iris": "#49363c",
      "irisLight": "#916043",
      "brow": "#302232",
      "browLight": "#69534e",
      "detail": "#914a35",
      "lip": "#9e514b",
      "cheek": "#ca785b",
      "highlight": "#edaf76",
      "card": "#eee0e4",
      "ink": "#2b1f26",
      "mouth": "#57283a",
      "tongue": "#ca7182"
    }
  },
  {
    "id": "grace-cartoon",
    "name": "Grace Park",
    "role": "Project Lead",
    "group": "illustrated",
    "rig": {
      "top": 0.023923444976076555,
      "bottom": 1.0,
      "head": [0.489, 0.287452, 0.18301535999999996, 0.354],
      "eyes": [[0.44702400000000003, 0.22090400000000002, 0.032274000000000004, 0.01368], [0.530976, 0.22090400000000002, 0.032274000000000004, 0.01368]],
      "mouth": [0.489, 0.30914, 0.03168, 0.0456],
      "mouthArch": 0,
      "style": 0
    },
    "src": "grace-cartoon.webp",
    "thumb": "grace-cartoon-thumb.jpg",
    "limbs": {
      "anchors": [[0.3116, 0.4945], [0.6706, 0.5051]],
      "proportions": {
        "upperArm": 0.33115,
        "forearm": 0.22077,
        "hand": 0.1503,
        "shoulderRadius": 0.05923,
        "elbowRadius": 0.04324,
        "forearmRadius": 0.03935,
        "palmWidth": 1.0089
      },
      "sleeves": [[211, 174, 137], [211, 175, 139]],
      "fabric": [[0.2891, 0.5979], [0.6931, 0.6085]],
      "handStyle": "hand",
      "skin": [245, 178, 114],
      "shortSleeves": false,
      "gestureBottom": 0.7933
    },
    "identity": "grace",
    "cartoon": {
      "eyeLine": 0.368,
      "eyeHeight": 0.06,
      "eyeWidth": 0.163,
      "eyeSpread": 0.212,
      "eyeTilt": 0.093,
      "eyeAsymmetry": 0,
      "crease": 0.24,
      "lash": 0.58,
      "browLine": 0.251,
      "browArch": 0.048,
      "browThickness": 0.028,
      "browSlant": 0.013,
      "noseWidth": 0.057,
      "noseTip": 0.579,
      "noseAsymmetry": 0,
      "mouthLine": 0.755,
      "mouthWidth": 0.16,
      "lipFullness": 0.025,
      "restSmile": 0.022,
      "lines": 0,
      "mustache": false,
      "freckles": false,
      "beautyMark": null,
      "rect": [0.39, 0.137, 0.198, 0.228],
      "iris": "#593a3b",
      "irisLight": "#98704e",
      "brow": "#35272a",
      "browLight": "#665043",
      "detail": "#b57754",
      "lip": "#bc6f62",
      "cheek": "#de8f73",
      "highlight": "#ffe1a8",
      "card": "#eae0d0",
      "ink": "#2b1f26",
      "mouth": "#57283a",
      "tongue": "#ca7182"
    }
  },
  {
    "id": "marcus-cartoon",
    "name": "Marcus Reed",
    "role": "Peer Coach",
    "group": "illustrated",
    "rig": {
      "top": 0.030303030303030304,
      "bottom": 0.9984051036682615,
      "head": [0.5045, 0.233224, 0.15, 0.305],
      "eyes": [[0.47026999999999997, 0.16144799999999998, 0.024287, 0.013392], [0.5387299999999999, 0.16144799999999998, 0.024287, 0.013392]],
      "mouth": [0.5045, 0.23343, 0.027873000000000002, 0.037200000000000004],
      "mouthArch": 0,
      "style": 0
    },
    "src": "marcus-cartoon.webp",
    "thumb": "marcus-cartoon-thumb.jpg",
    "limbs": {
      "anchors": [[0.3281, 0.4349], [0.6972, 0.4301]],
      "proportions": {
        "upperArm": 0.3213,
        "forearm": 0.27544,
        "hand": 0.18467,
        "shoulderRadius": 0.06091,
        "elbowRadius": 0.04447,
        "forearmRadius": 0.04046,
        "palmWidth": 1.0013
      },
      "sleeves": [[41, 55, 40], [42, 57, 41]],
      "fabric": [[0.3032, 0.5458], [0.722, 0.541]],
      "handStyle": "hand",
      "skin": [157, 89, 54],
      "shortSleeves": true,
      "gestureBottom": 0.7765
    },
    "identity": "marcus",
    "cartoon": {
      "eyeLine": 0.368,
      "eyeHeight": 0.072,
      "eyeWidth": 0.149,
      "eyeSpread": 0.21,
      "eyeTilt": -0.009,
      "eyeAsymmetry": 0,
      "crease": 0.5,
      "lash": 0.25,
      "browLine": 0.249,
      "browArch": 0.047,
      "browThickness": 0.047,
      "browSlant": -0.008,
      "noseWidth": 0.087,
      "noseTip": 0.581,
      "noseAsymmetry": 0,
      "mouthLine": 0.755,
      "mouthWidth": 0.171,
      "lipFullness": 0.028,
      "restSmile": 0.012,
      "lines": 0,
      "mustache": false,
      "freckles": false,
      "beautyMark": null,
      "rect": [0.423, 0.093, 0.163, 0.186],
      "iris": "#55392f",
      "irisLight": "#885e42",
      "brow": "#312321",
      "browLight": "#5c443a",
      "detail": "#713f33",
      "lip": "#8e5148",
      "cheek": "#b47559",
      "highlight": "#cf946a",
      "card": "#dbe6dc",
      "ink": "#2b1f26",
      "mouth": "#57283a",
      "tongue": "#ca7182"
    }
  },
  {
    "id": "daniel-cartoon",
    "name": "Daniel Brooks",
    "role": "Senior Advisor",
    "group": "illustrated",
    "rig": {
      "top": 0.02073365231259968,
      "bottom": 0.9984051036682615,
      "head": [0.492, 0.240912, 0.15, 0.305],
      "eyes": [[0.458712, 0.17576799999999998, 0.023407999999999998, 0.010384], [0.525288, 0.17787999999999998, 0.023407999999999998, 0.010384]],
      "mouth": [0.492, 0.24757600000000002, 0.023407999999999998, 0.0352],
      "mouthArch": 0,
      "style": 0
    },
    "src": "daniel-cartoon.webp",
    "thumb": "daniel-cartoon-thumb.jpg",
    "limbs": {
      "anchors": [[0.3059, 0.4252], [0.6885, 0.4214]],
      "proportions": {
        "upperArm": 0.34064,
        "forearm": 0.27615,
        "hand": 0.18434,
        "shoulderRadius": 0.06311,
        "elbowRadius": 0.04607,
        "forearmRadius": 0.04193,
        "palmWidth": 1.0016
      },
      "sleeves": [[62, 54, 59], [60, 53, 58]],
      "fabric": [[0.2808, 0.5362], [0.7137, 0.5323]],
      "handStyle": "hand",
      "skin": [236, 165, 112],
      "shortSleeves": false,
      "gestureBottom": 0.7765
    },
    "identity": "daniel",
    "cartoon": {
      "eyeLine": 0.374,
      "eyeHeight": 0.059,
      "eyeWidth": 0.154,
      "eyeSpread": 0.219,
      "eyeTilt": -0.042,
      "eyeAsymmetry": 0.006,
      "crease": 0.77,
      "lash": 0.25,
      "browLine": 0.241,
      "browArch": 0.047,
      "browThickness": 0.04,
      "browSlant": 0.013,
      "noseWidth": 0.068,
      "noseTip": 0.61,
      "noseAsymmetry": 0.01,
      "mouthLine": 0.776,
      "mouthWidth": 0.154,
      "lipFullness": 0.021,
      "restSmile": 0.012,
      "lines": 0.88,
      "mustache": false,
      "freckles": false,
      "beautyMark": null,
      "rect": [0.416, 0.111, 0.152, 0.176],
      "iris": "#587283",
      "irisLight": "#86a5a6",
      "brow": "#635253",
      "browLight": "#a18b7b",
      "detail": "#ae6b4c",
      "lip": "#ba795f",
      "cheek": "#d98c74",
      "highlight": "#ffd29e",
      "card": "#e0e3ec",
      "ink": "#2b1f26",
      "mouth": "#57283a",
      "tongue": "#ca7182"
    }
  },
  {
    "id": "leila-cartoon",
    "name": "Leila Haddad",
    "role": "New Team Member",
    "group": "illustrated",
    "rig": {
      "top": 0.03189792663476874,
      "bottom": 0.9904306220095693,
      "head": [0.5285, 0.27154, 0.15989428000000006, 0.334],
      "eyes": [[0.491827, 0.20908, 0.025012, 0.01554], [0.565173, 0.20908, 0.025012, 0.01554]],
      "mouth": [0.5285, 0.28012, 0.026026, 0.037],
      "mouthArch": 0,
      "style": 0
    },
    "src": "leila-cartoon.webp",
    "thumb": "leila-cartoon-thumb.jpg",
    "limbs": {
      "anchors": [[0.3672, 0.441], [0.7013, 0.4677]],
      "proportions": {
        "upperArm": 0.3279,
        "forearm": 0.24264,
        "hand": 0.16261,
        "shoulderRadius": 0.05513,
        "elbowRadius": 0.04025,
        "forearmRadius": 0.03662,
        "palmWidth": 0.9933
      },
      "sleeves": [[136, 37, 62], [150, 41, 67]],
      "fabric": [[0.3394, 0.5461], [0.7292, 0.5727]],
      "handStyle": "hand",
      "skin": [235, 158, 102],
      "shortSleeves": false,
      "gestureBottom": 0.7804
    },
    "identity": "leila",
    "cartoon": {
      "eyeLine": 0.368,
      "eyeHeight": 0.084,
      "eyeWidth": 0.148,
      "eyeSpread": 0.217,
      "eyeTilt": 0.047,
      "eyeAsymmetry": 0,
      "crease": 0.5,
      "lash": 0.73,
      "browLine": 0.238,
      "browArch": 0.088,
      "browThickness": 0.038,
      "browSlant": 0.013,
      "noseWidth": 0.061,
      "noseTip": 0.555,
      "noseAsymmetry": 0,
      "mouthLine": 0.752,
      "mouthWidth": 0.154,
      "lipFullness": 0.034,
      "restSmile": 0.023,
      "lines": 0,
      "mustache": false,
      "freckles": true,
      "beautyMark": null,
      "rect": [0.444, 0.141, 0.169, 0.185],
      "iris": "#785734",
      "irisLight": "#ba9057",
      "brow": "#49312d",
      "browLight": "#86614b",
      "detail": "#a46446",
      "lip": "#ba6358",
      "cheek": "#df9378",
      "highlight": "#ffd6a4",
      "card": "#efdee0",
      "ink": "#2b1f26",
      "mouth": "#57283a",
      "tongue": "#ca7182"
    }
  },
  {
    "id": "alex-cartoon",
    "name": "Alex Chen",
    "role": "Change Champion",
    "group": "illustrated",
    "rig": {
      "top": 0.023923444976076555,
      "bottom": 0.988835725677831,
      "head": [0.5125, 0.271644, 0.1628416400000001, 0.333],
      "eyes": [[0.475151, 0.20799600000000001, 0.026026, 0.015471], [0.549849, 0.21258000000000002, 0.026026, 0.015471]],
      "mouth": [0.5125, 0.28420500000000004, 0.02704, 0.038200000000000005],
      "mouthArch": 0,
      "style": 0
    },
    "src": "alex-cartoon.webp",
    "thumb": "alex-cartoon-thumb.jpg",
    "limbs": {
      "anchors": [[0.3317, 0.4626], [0.6848, 0.4547]],
      "proportions": {
        "upperArm": 0.3159,
        "forearm": 0.30351,
        "hand": 0.20169,
        "shoulderRadius": 0.05828,
        "elbowRadius": 0.04254,
        "forearmRadius": 0.03871,
        "palmWidth": 0.9896
      },
      "sleeves": [[43, 92, 99], [44, 96, 102]],
      "fabric": [[0.3092, 0.5675], [0.7073, 0.5596]],
      "handStyle": "hand",
      "skin": [236, 163, 108],
      "shortSleeves": false,
      "gestureBottom": 0.779
    },
    "cartoon": {
      "eyeLine": 0.368,
      "eyeHeight": 0.081,
      "eyeWidth": 0.154,
      "eyeSpread": 0.221,
      "eyeTilt": 0.064,
      "eyeAsymmetry": 0.012,
      "crease": 0.5,
      "lash": 0.25,
      "browLine": 0.241,
      "browArch": 0.074,
      "browThickness": 0.039,
      "browSlant": -0.004,
      "noseWidth": 0.059,
      "noseTip": 0.566,
      "noseAsymmetry": -0.013,
      "mouthLine": 0.755,
      "mouthWidth": 0.16,
      "lipFullness": 0.025,
      "restSmile": 0.023,
      "lines": 0,
      "mustache": false,
      "freckles": false,
      "beautyMark": [0.784, 0.626],
      "rect": [0.428, 0.14, 0.169, 0.191],
      "iris": "#4d7568",
      "irisLight": "#88a581",
      "brow": "#33262d",
      "browLight": "#6c5041",
      "detail": "#a46546",
      "lip": "#b36b59",
      "cheek": "#dc9073",
      "highlight": "#ffd7a4",
      "card": "#dce9e5",
      "ink": "#2b1f26",
      "mouth": "#57283a",
      "tongue": "#ca7182"
    }
  },
  {
    "id": "maya-puppet",
    "name": "Maya Bennett",
    "role": "Supervisor",
    "group": "cartoon",
    "rig": {
      "top": 0.025518341307814992,
      "bottom": 0.9760765550239234,
      "head": [0.4993811547756195, 0.3766968931878012, 0.26148397564888004, 0.47699948817348936],
      "eyes": [[0.4394077658653259, 0.27694851516536545, 0.03557755440473556, 0.01988874830697713], [0.5593545436859131, 0.2758400812388607, 0.033843233585357665, 0.018920830362721526]],
      "mouth": [0.5035112202167511, 0.3938798328335775, 0.06305940628051758, 0.06179821815490723],
      "mouthArch": -0.014098760043605052,
      "style": 3,
      "brows": [[0.4275762736797333, 0.22342450809820988, 0.0659207046031952, 0.04531927727626271], [0.5730971992015839, 0.22738494478059157, 0.0638141691684723, 0.04388769470048296]]
    },
    "src": "maya-puppet.webp",
    "thumb": "maya-puppet-thumb.jpg",
    "limbs": {
      "anchors": [[0.2695, 0.6446], [0.7273, 0.6355]],
      "proportions": {
        "upperArm": 0.2782,
        "forearm": 0.22762,
        "hand": 0.15605,
        "shoulderRadius": 0.06683,
        "elbowRadius": 0.04879,
        "forearmRadius": 0.0444,
        "palmWidth": 1.0173
      },
      "sleeves": [[35, 31, 47], [45, 39, 59]],
      "fabric": [[0.242, 0.7245], [0.7548, 0.7153]],
      "handStyle": "hand",
      "skin": [143, 72, 37],
      "shortSleeves": false
    },
    "identity": "maya"
  },
  {
    "id": "mateo-puppet",
    "name": "Mateo Rivera",
    "role": "Team Member",
    "group": "cartoon",
    "rig": {
      "top": 0.02073365231259968,
      "bottom": 0.9760765550239234,
      "head": [0.5046975761651993, 0.3683585102300039, 0.25255157411098483, 0.4721478882588838],
      "eyes": [[0.44677290320396423, 0.2656619015492891, 0.03447449952363968, 0.019997129314824166], [0.5626222491264343, 0.26347636285295895, 0.03349580883979797, 0.01946047340568743]],
      "mouth": [0.5077233612537384, 0.3842756629845743, 0.0637804126739502, 0.0625048044204712],
      "mouthArch": -0.01231881134818047,
      "style": 3,
      "brows": [[0.4328662306070328, 0.21227109874264474, 0.06236941874027253, 0.050703330188276656], [0.5738601088523865, 0.2083679826921253, 0.05995754957199097, 0.04761435897156383]]
    },
    "src": "mateo-puppet.webp",
    "thumb": "mateo-puppet-thumb.jpg",
    "limbs": {
      "anchors": [[0.2625, 0.6425], [0.751, 0.64]],
      "proportions": {
        "upperArm": 0.28344,
        "forearm": 0.2319,
        "hand": 0.15922,
        "shoulderRadius": 0.07031,
        "elbowRadius": 0.05133,
        "forearmRadius": 0.04671,
        "palmWidth": 1.0275
      },
      "sleeves": [[62, 85, 98], [76, 103, 120]],
      "fabric": [[0.2341, 0.7231], [0.7795, 0.7206]],
      "handStyle": "hand",
      "skin": [195, 111, 68],
      "shortSleeves": false
    },
    "identity": "mateo"
  },
  {
    "id": "priya-puppet",
    "name": "Priya Shah",
    "role": "Facilitator",
    "group": "cartoon",
    "rig": {
      "top": 0.025518341307814992,
      "bottom": 0.9824561403508771,
      "head": [0.5097126364707947, 0.36443550906112887, 0.27840958595275883, 0.4662270794074501],
      "eyes": [[0.4458572268486023, 0.2621714350139125, 0.03575782388448715, 0.019273723426618098], [0.5735680460929871, 0.26311644241570287, 0.035201607942581176, 0.019437323118511006]],
      "mouth": [0.5126203298568726, 0.3852401844907606, 0.061299834251403805, 0.06007383756637573],
      "mouthArch": -0.017311552352312076,
      "style": 3,
      "brows": [[0.43762922286987305, 0.2074499670683482, 0.0645580816268921, 0.032128188741264156], [0.5822405219078064, 0.2030367129727414, 0.06383960008621216, 0.03296701645737061]]
    },
    "src": "priya-puppet.webp",
    "thumb": "priya-puppet-thumb.jpg",
    "limbs": {
      "anchors": [[0.2823, 0.6375], [0.7322, 0.6299]],
      "proportions": {
        "upperArm": 0.28387,
        "forearm": 0.23225,
        "hand": 0.15914,
        "shoulderRadius": 0.06644,
        "elbowRadius": 0.0485,
        "forearmRadius": 0.04414,
        "palmWidth": 1.0092
      },
      "sleeves": [[83, 21, 38], [106, 31, 55]],
      "fabric": [[0.2546, 0.7201], [0.7599, 0.7124]],
      "handStyle": "hand",
      "skin": [197, 107, 59],
      "shortSleeves": false
    },
    "identity": "priya"
  },
  {
    "id": "daniel-puppet",
    "name": "Daniel Brooks",
    "role": "Senior Advisor",
    "group": "cartoon",
    "rig": {
      "top": 0.01594896331738437,
      "bottom": 0.9808612440191388,
      "head": [0.5084075033664703, 0.35626178865797786, 0.24760268568992616, 0.4697283360946692],
      "eyes": [[0.45161789655685425, 0.2427797775234332, 0.03353795439004898, 0.01719638830737062], [0.5651971101760864, 0.24281070491913975, 0.032472696304321286, 0.01658251065956919]],
      "mouth": [0.5095522105693817, 0.36940991664617256, 0.0704542064666748, 0.06904512233734131],
      "mouthArch": -0.012894854591223637,
      "style": 3,
      "brows": [[0.4391414076089859, 0.1924163256393095, 0.06497704088687897, 0.05465217647655162], [0.5796330571174622, 0.1925731846019982, 0.06140464782714844, 0.05574387910833772]]
    },
    "src": "daniel-puppet.webp",
    "thumb": "daniel-puppet-thumb.jpg",
    "limbs": {
      "anchors": [[0.2386, 0.6268], [0.7695, 0.6326]],
      "proportions": {
        "upperArm": 0.30087,
        "forearm": 0.24616,
        "hand": 0.1695,
        "shoulderRadius": 0.07588,
        "elbowRadius": 0.0554,
        "forearmRadius": 0.05041,
        "palmWidth": 1.0329
      },
      "sleeves": [[164, 89, 21], [189, 109, 31]],
      "fabric": [[0.2067, 0.7086], [0.8014, 0.7143]],
      "handStyle": "hand",
      "skin": [198, 130, 92],
      "shortSleeves": false
    },
    "identity": "daniel"
  },
  {
    "id": "grace-puppet",
    "name": "Grace Park",
    "role": "Project Lead",
    "group": "cartoon",
    "rig": {
      "top": 0.02711323763955343,
      "bottom": 0.9824561403508771,
      "head": [0.49993620812892914, 0.37424040156189337, 0.28243097603321077, 0.480545873276925],
      "eyes": [[0.43515846133232117, 0.2716104811030712, 0.03646147280931473, 0.019931379901735404], [0.5647139549255371, 0.26425937859065224, 0.03446782350540161, 0.019962236128355317]],
      "mouth": [0.50957852602005, 0.39801019800907117, 0.06173724174499511, 0.06050249691009521],
      "mouthArch": -0.01694234221745905,
      "style": 3,
      "brows": [[0.42269688844680786, 0.21435402440682555, 0.06803365588188172, 0.03734012725250573], [0.5717229843139648, 0.20041405833794168, 0.06725626945495605, 0.031568998141151904]]
    },
    "src": "grace-puppet.webp",
    "thumb": "grace-puppet-thumb.jpg",
    "limbs": {
      "anchors": [[0.2813, 0.6444], [0.7546, 0.6523]],
      "proportions": {
        "upperArm": 0.28009,
        "forearm": 0.22917,
        "hand": 0.1579,
        "shoulderRadius": 0.06853,
        "elbowRadius": 0.05003,
        "forearmRadius": 0.04552,
        "palmWidth": 1.0231
      },
      "sleeves": [[188, 152, 122], [196, 161, 133]],
      "fabric": [[0.2538, 0.7247], [0.782, 0.7326]],
      "handStyle": "hand",
      "skin": [210, 127, 80],
      "shortSleeves": false
    },
    "identity": "grace"
  },
  {
    "id": "marcus-puppet",
    "name": "Marcus Reed",
    "role": "Peer Coach",
    "group": "cartoon",
    "rig": {
      "top": 0.028708133971291867,
      "bottom": 0.9824561403508771,
      "head": [0.5025884360074997, 0.35216886514539353, 0.26051873028278355, 0.462129117484298],
      "eyes": [[0.4428364336490631, 0.2423562640636161, 0.03658612579107284, 0.01998311359631388], [0.5623404383659363, 0.2420609615493619, 0.03555018782615661, 0.019460798094147108]],
      "mouth": [0.5065516829490662, 0.3646191548217427, 0.07445709228515625, 0.07296795043945312],
      "mouthArch": -0.010225423500298314,
      "style": 3,
      "brows": [[0.4273586720228195, 0.184859004958965, 0.06833759486675263, 0.06064088785192044], [0.5787734091281891, 0.18177034859166763, 0.06731006026268005, 0.05790149787681528]]
    },
    "src": "marcus-puppet.webp",
    "thumb": "marcus-puppet-thumb.jpg",
    "limbs": {
      "anchors": [[0.2594, 0.6433], [0.7846, 0.6388]],
      "proportions": {
        "upperArm": 0.29423,
        "forearm": 0.24073,
        "hand": 0.16562,
        "shoulderRadius": 0.07482,
        "elbowRadius": 0.05462,
        "forearmRadius": 0.0497,
        "palmWidth": 1.0356
      },
      "sleeves": [[48, 68, 57], [55, 77, 65]],
      "fabric": [[0.2276, 0.7266], [0.8164, 0.7221]],
      "handStyle": "hand",
      "skin": [124, 67, 43],
      "shortSleeves": true
    },
    "identity": "marcus"
  },
  {
    "id": "leila-puppet",
    "name": "Leila Haddad",
    "role": "New Team Member",
    "group": "cartoon",
    "rig": {
      "top": 0.028708133971291867,
      "bottom": 0.9824561403508771,
      "head": [0.5124419778585434, 0.37315655089736555, 0.27130281507968906, 0.47405190730208985],
      "eyes": [[0.4502165615558624, 0.27672857972993803, 0.036360822916030884, 0.019186555398137937], [0.5746673941612244, 0.26779380925534446, 0.03575634598731994, 0.01958691791484232]],
      "mouth": [0.5226955115795135, 0.3951382957862325, 0.05985646247863769, 0.058659333229064935],
      "mouthArch": -0.01606132139999905,
      "style": 3,
      "brows": [[0.4341679662466049, 0.22099125506490042, 0.06392405211925507, 0.0390887861474279], [0.5819879472255707, 0.2053026940548819, 0.06694193959236146, 0.03246896075860165]]
    },
    "src": "leila-puppet.webp",
    "thumb": "leila-puppet-thumb.jpg",
    "limbs": {
      "anchors": [[0.3, 0.646], [0.7473, 0.6436]],
      "proportions": {
        "upperArm": 0.27708,
        "forearm": 0.2267,
        "hand": 0.15557,
        "shoulderRadius": 0.06568,
        "elbowRadius": 0.04795,
        "forearmRadius": 0.04363,
        "palmWidth": 1.0131
      },
      "sleeves": [[115, 23, 48], [150, 37, 68]],
      "fabric": [[0.2722, 0.7274], [0.7751, 0.7249]],
      "handStyle": "hand",
      "skin": [216, 131, 87],
      "shortSleeves": false
    },
    "identity": "leila"
  },
  {
    "id": "alex-puppet",
    "name": "Alex Chen",
    "role": "Change Champion",
    "group": "cartoon",
    "rig": {
      "top": 0.02073365231259968,
      "bottom": 0.9824561403508771,
      "head": [0.5028937757015228, 0.37227328349813893, 0.2743668210506439, 0.4777134420198687],
      "eyes": [[0.4399656057357788, 0.2736159980867468, 0.03645962119102478, 0.02019109820064747], [0.5658219456672668, 0.26005025186607145, 0.03533845782279968, 0.0201009213924408]],
      "mouth": [0.5173544585704803, 0.39370215609313197, 0.05908085346221924, 0.057899236392974854],
      "mouthArch": -0.012126474431827294,
      "style": 3,
      "brows": [[0.4225144684314728, 0.21804495326925122, 0.0649372673034668, 0.04938794016552885], [0.5744017958641052, 0.199482407438698, 0.07084347009658813, 0.03616024874614186]]
    },
    "src": "alex-puppet.webp",
    "thumb": "alex-puppet-thumb.jpg",
    "limbs": {
      "anchors": [[0.2825, 0.6535], [0.7849, 0.654]],
      "proportions": {
        "upperArm": 0.28266,
        "forearm": 0.23127,
        "hand": 0.15908,
        "shoulderRadius": 0.07166,
        "elbowRadius": 0.05231,
        "forearmRadius": 0.0476,
        "palmWidth": 1.0346
      },
      "sleeves": [[54, 77, 79], [65, 90, 92]],
      "fabric": [[0.2535, 0.7342], [0.8139, 0.7348]],
      "handStyle": "hand",
      "skin": [217, 131, 83],
      "shortSleeves": false
    },
    "identity": "alex-cartoon"
  },
  {
    "id": "nora-puppet",
    "name": "Nora Walsh",
    "role": "New Analyst",
    "group": "cartoon",
    "rig": {
      "top": 0.023923444976076555,
      "bottom": 0.9856459330143541,
      "head": [0.50995734333992, 0.3825772471690292, 0.27223947405815124, 0.48480742570886204],
      "eyes": [[0.4475170969963074, 0.2836961726965516, 0.036541398167610165, 0.021274984039758388], [0.5723975896835327, 0.2769979645618411, 0.03599168837070465, 0.02149336949775093]],
      "mouth": [0.518778920173645, 0.4048333784039511, 0.05643922805786133, 0.0553104434967041],
      "mouthArch": -0.014241901738791973,
      "style": 3,
      "brows": [[0.43019290268421173, 0.22707361282344068, 0.0650653749704361, 0.035917158759952134], [0.5818469822406769, 0.21700340024592205, 0.06676964163780212, 0.03339119733235482]]
    },
    "src": "nora-puppet.webp",
    "thumb": "nora-puppet-thumb.jpg",
    "limbs": {
      "anchors": [[0.28, 0.6598], [0.7433, 0.6598]],
      "proportions": {
        "upperArm": 0.27347,
        "forearm": 0.22375,
        "hand": 0.15394,
        "shoulderRadius": 0.06702,
        "elbowRadius": 0.04893,
        "forearmRadius": 0.04452,
        "palmWidth": 1.0236
      },
      "sleeves": [[71, 71, 42], [86, 87, 55]],
      "fabric": [[0.2537, 0.74], [0.7696, 0.74]],
      "handStyle": "hand",
      "skin": [225, 142, 100],
      "shortSleeves": false
    },
    "identity": "nora"
  },
  {
    "id": "luca-puppet",
    "name": "Luca Moretti",
    "role": "Project Lead",
    "group": "cartoon",
    "rig": {
      "top": 0.012759170653907496,
      "bottom": 0.9856459330143541,
      "head": [0.5063257813453674, 0.3779493953194915, 0.2620880579948425, 0.49415956843983044],
      "eyes": [[0.44621384143829346, 0.26211340105134334, 0.03600160896778106, 0.02138166584466632], [0.5664377212524414, 0.26136504334696176, 0.03497496306896209, 0.02023993134498598]],
      "mouth": [0.5122283697128296, 0.3935185103325182, 0.0629253101348877, 0.06166680393218994],
      "mouthArch": -0.009890043279200678,
      "style": 3,
      "brows": [[0.43148477375507355, 0.20970309179935728, 0.0642547470331192, 0.046021060224925504], [0.5815359354019165, 0.2087938657217619, 0.06361969470977784, 0.04445625207070529]]
    },
    "src": "luca-puppet.webp",
    "thumb": "luca-puppet-thumb.jpg",
    "limbs": {
      "anchors": [[0.2139, 0.6661], [0.8163, 0.6661]],
      "proportions": {
        "upperArm": 0.32765,
        "forearm": 0.26808,
        "hand": 0.18674,
        "shoulderRadius": 0.08509,
        "elbowRadius": 0.06211,
        "forearmRadius": 0.05652,
        "palmWidth": 1.0427
      },
      "sleeves": [[45, 46, 64], [52, 53, 71]],
      "fabric": [[0.1796, 0.7448], [0.8505, 0.7448]],
      "handStyle": "hand",
      "skin": [200, 123, 83],
      "shortSleeves": false
    },
    "identity": "luca"
  },
  {
    "id": "claire-puppet",
    "name": "Claire Adler",
    "role": "Division Chief",
    "group": "cartoon",
    "rig": {
      "top": 0.012759170653907496,
      "bottom": 0.988835725677831,
      "head": [0.5236278176307678, 0.37659743684901004, 0.27316970109939576, 0.4846491154871489],
      "eyes": [[0.46097421646118164, 0.27382051901954213, 0.0365478703379631, 0.019819741186342762], [0.586281418800354, 0.2632709974022003, 0.03421658098697662, 0.01985883367689035]],
      "mouth": [0.5386762022972107, 0.4001781986090555, 0.063758225440979, 0.062483060932159426],
      "mouthArch": -0.013244370239203052,
      "style": 3,
      "brows": [[0.44314002990722656, 0.21680561085922295, 0.0686855149269104, 0.04789131986752652], [0.5931502282619476, 0.19978242449498063, 0.06840670466423035, 0.03754555501721125]]
    },
    "src": "claire-puppet.webp",
    "thumb": "claire-puppet-thumb.jpg",
    "limbs": {
      "anchors": [[0.2676, 0.6554], [0.7869, 0.6607]],
      "proportions": {
        "upperArm": 0.28708,
        "forearm": 0.23488,
        "hand": 0.16171,
        "shoulderRadius": 0.07369,
        "elbowRadius": 0.05379,
        "forearmRadius": 0.04895,
        "palmWidth": 1.0388
      },
      "sleeves": [[143, 72, 72], [152, 76, 77]],
      "fabric": [[0.2371, 0.736], [0.8175, 0.7414]],
      "handStyle": "hand",
      "skin": [218, 129, 96],
      "shortSleeves": false
    },
    "identity": "claire"
  },
  {
    "id": "evan-puppet",
    "name": "Evan Sorensen",
    "role": "Peer Mentor",
    "group": "cartoon",
    "rig": {
      "top": 0.012759170653907496,
      "bottom": 0.988835725677831,
      "head": [0.5146929621696472, 0.3558752003112478, 0.25158645868301394, 0.47548562003094613],
      "eyes": [[0.4569896459579468, 0.2363046943143224, 0.03533631742000579, 0.01987081468105316], [0.5723962783813477, 0.23622486686877658, 0.034292140603065485, 0.01971639284962102]],
      "mouth": [0.516091376543045, 0.3736710263211191, 0.06920851707458496, 0.06782434673309326],
      "mouthArch": -0.013133697389985988,
      "style": 3,
      "brows": [[0.4387202858924866, 0.19252207076720645, 0.06804709196090698, 0.04430253668264909], [0.5908294022083282, 0.1909929603053052, 0.06739848732948303, 0.044452098354198145]]
    },
    "src": "evan-puppet.webp",
    "thumb": "evan-puppet-thumb.jpg",
    "limbs": {
      "anchors": [[0.2202, 0.6546], [0.8242, 0.6546]],
      "proportions": {
        "upperArm": 0.32951,
        "forearm": 0.2696,
        "hand": 0.18723,
        "shoulderRadius": 0.08538,
        "elbowRadius": 0.06233,
        "forearmRadius": 0.05672,
        "palmWidth": 1.0419
      },
      "sleeves": [[66, 70, 87], [79, 84, 103]],
      "fabric": [[0.1844, 0.7367], [0.8601, 0.7367]],
      "handStyle": "hand",
      "skin": [223, 153, 115],
      "shortSleeves": false
    },
    "identity": "evan"
  },
  {
    "id": "imani-puppet",
    "name": "Imani Brooks",
    "role": "Media Associate",
    "group": "cartoon",
    "rig": {
      "top": 0.009569377990430622,
      "bottom": 0.9872408293460925,
      "head": [0.5101931691169739, 0.4149866858096214, 0.2643993973731995, 0.5162278231251183],
      "eyes": [[0.4495511054992676, 0.31639022618959967, 0.035856265425682064, 0.020366949470419622], [0.5708352327346802, 0.3111008707986494, 0.03458180844783783, 0.02029978225105688]],
      "mouth": [0.5173489153385162, 0.43525712983459947, 0.06000741004943847, 0.0588072618484497],
      "mouthArch": -0.013747260188371968,
      "style": 3,
      "brows": [[0.4318600296974182, 0.2624503719179254, 0.06560172557830811, 0.039891847297905784], [0.5802001953125, 0.2536690905333706, 0.06436988353729248, 0.03497886486601034]]
    },
    "src": "imani-puppet.webp",
    "thumb": "imani-puppet-thumb.jpg",
    "limbs": {
      "anchors": [[0.2719, 0.6815], [0.7765, 0.6777]],
      "proportions": {
        "upperArm": 0.27736,
        "forearm": 0.22693,
        "hand": 0.15645,
        "shoulderRadius": 0.0715,
        "elbowRadius": 0.05219,
        "forearmRadius": 0.0475,
        "palmWidth": 1.0402
      },
      "sleeves": [[99, 109, 125], [104, 117, 135]],
      "fabric": [[0.2426, 0.7569], [0.8058, 0.7531]],
      "handStyle": "hand",
      "skin": [163, 87, 56],
      "shortSleeves": false
    },
    "identity": "imani"
  },
  {
    "id": "diego-puppet",
    "name": "Diego Alvarez",
    "role": "Field Specialist",
    "group": "cartoon",
    "rig": {
      "top": 0.011164274322169059,
      "bottom": 0.9872408293460925,
      "head": [0.5055190920829773, 0.38014515842262064, 0.2633250689506531, 0.49301997753992033],
      "eyes": [[0.44512343406677246, 0.26755110463172055, 0.036604030430316924, 0.01932730784541685], [0.5659147500991821, 0.2669895739789214, 0.03633992850780487, 0.019205376505851725]],
      "mouth": [0.5100900828838348, 0.398099192164161, 0.06146843433380127, 0.060239065647125244],
      "mouthArch": -0.009357242635562701,
      "style": 3,
      "brows": [[0.42899975180625916, 0.2237552065740932, 0.06678470492362976, 0.03414675557727447], [0.5818251669406891, 0.22215348396575052, 0.06630109906196595, 0.03179449755609322]]
    },
    "src": "diego-puppet.webp",
    "thumb": "diego-puppet-thumb.jpg",
    "limbs": {
      "anchors": [[0.2375, 0.6659], [0.806, 0.6659]],
      "proportions": {
        "upperArm": 0.31065,
        "forearm": 0.25417,
        "hand": 0.17624,
        "shoulderRadius": 0.08041,
        "elbowRadius": 0.0587,
        "forearmRadius": 0.05342,
        "palmWidth": 1.0416
      },
      "sleeves": [[84, 81, 60], [91, 87, 64]],
      "fabric": [[0.205, 0.745], [0.8384, 0.745]],
      "handStyle": "hand",
      "skin": [223, 142, 99],
      "shortSleeves": false
    },
    "identity": "diego"
  },
  {
    "id": "sana-puppet",
    "name": "Sana Rahman",
    "role": "Training Coordinator",
    "group": "cartoon",
    "rig": {
      "top": 0.03349282296650718,
      "bottom": 0.988835725677831,
      "head": [0.5117437839508057, 0.3809121016715987, 0.2835574746131897, 0.4901009626936114],
      "eyes": [[0.44670766592025757, 0.2751864899288524, 0.0385663890838623, 0.0201681751953928], [0.5767799019813538, 0.26825999137031975, 0.03702907025814056, 0.020032725992955632]],
      "mouth": [0.5238957107067108, 0.40351865251668906, 0.06660913467407226, 0.06527695198059082],
      "mouthArch": -0.016140181339528603,
      "style": 3,
      "brows": [[0.42891842126846313, 0.21769999637843318, 0.0706270980834961, 0.03907975390482176], [0.5876403450965881, 0.2042645600994238, 0.06880239486694337, 0.03216392742960073]]
    },
    "src": "sana-puppet.webp",
    "thumb": "sana-puppet-thumb.jpg",
    "limbs": {
      "anchors": [[0.263, 0.6644], [0.7883, 0.6629]],
      "proportions": {
        "upperArm": 0.28902,
        "forearm": 0.23647,
        "hand": 0.16283,
        "shoulderRadius": 0.07444,
        "elbowRadius": 0.05434,
        "forearmRadius": 0.04945,
        "palmWidth": 1.0399
      },
      "sleeves": [[87, 38, 54], [96, 44, 60]],
      "fabric": [[0.2333, 0.7442], [0.818, 0.7427]],
      "handStyle": "hand",
      "skin": [195, 112, 76],
      "shortSleeves": false
    },
    "identity": "sana"
  },
  {
    "id": "jordan-puppet",
    "name": "Jordan Yazzie",
    "role": "Project Assistant",
    "group": "cartoon",
    "rig": {
      "top": 0.014354066985645933,
      "bottom": 0.988835725677831,
      "head": [0.5096493065357208, 0.3733319974544516, 0.27695882678031924, 0.49205630875090095],
      "eyes": [[0.44612663984298706, 0.2560493685126875, 0.03914920717477798, 0.020177201534572416], [0.5731719732284546, 0.25316600380331705, 0.03801769852638244, 0.019547046171991458]],
      "mouth": [0.5182472467422485, 0.3961654428089635, 0.06562036514282227, 0.06430795783996582],
      "mouthArch": -0.010791939268842254,
      "style": 3,
      "brows": [[0.4289497435092926, 0.20734407435478777, 0.07172369599342346, 0.03371092199423667], [0.5871812701225281, 0.20273230934257142, 0.06903438806533814, 0.030081772490551616]]
    },
    "src": "jordan-puppet.webp",
    "thumb": "jordan-puppet-thumb.jpg",
    "limbs": {
      "anchors": [[0.2158, 0.6657], [0.8059, 0.6657]],
      "proportions": {
        "upperArm": 0.32169,
        "forearm": 0.2632,
        "hand": 0.18293,
        "shoulderRadius": 0.0834,
        "elbowRadius": 0.06089,
        "forearmRadius": 0.05541,
        "palmWidth": 1.0421
      },
      "sleeves": [[111, 43, 48], [125, 51, 55]],
      "fabric": [[0.1821, 0.7452], [0.8396, 0.7452]],
      "handStyle": "hand",
      "skin": [223, 137, 94],
      "shortSleeves": false
    },
    "identity": "jordan"
  },
  {
    "id": "avery-puppet",
    "name": "Avery Collins",
    "role": "Communications Assistant",
    "group": "cartoon",
    "rig": {
      "top": 0.046251993620414676,
      "bottom": 0.9872408293460925,
      "head": [0.5260262191295624, 0.41132426967746333, 0.273508449792862, 0.516005559115889],
      "eyes": [[0.4632949233055115, 0.3099974547847036, 0.03623110771179199, 0.021143885662681165], [0.5887575149536133, 0.3032885056933718, 0.03605267286300659, 0.020935782005912364]],
      "mouth": [0.5295427143573761, 0.4341485975176524, 0.058170719146728514, 0.05700730476379394],
      "mouthArch": -0.015432360497387998,
      "style": 3,
      "brows": [[0.44415831565856934, 0.2528751042613573, 0.06582897663116455, 0.04141280447181906], [0.5948610305786133, 0.23963205409392216, 0.06984845638275147, 0.03778153629394244]]
    },
    "src": "avery-puppet.webp",
    "thumb": "avery-puppet-thumb.jpg",
    "limbs": {
      "anchors": [[0.2898, 0.6814], [0.7649, 0.6814]],
      "proportions": {
        "upperArm": 0.26448,
        "forearm": 0.21639,
        "hand": 0.14974,
        "shoulderRadius": 0.06756,
        "elbowRadius": 0.04932,
        "forearmRadius": 0.04488,
        "palmWidth": 1.0371
      },
      "sleeves": [[100, 100, 72], [104, 105, 77]],
      "fabric": [[0.2633, 0.7568], [0.7914, 0.7568]],
      "handStyle": "hand",
      "skin": [224, 137, 98],
      "shortSleeves": false
    },
    "identity": "avery"
  },
  {
    "id": "noah-puppet",
    "name": "Noah Parker",
    "role": "Program Analyst",
    "group": "cartoon",
    "rig": {
      "top": 0.014354066985645933,
      "bottom": 0.9872408293460925,
      "head": [0.5077236890792847, 0.38510398752096164, 0.23908823013305666, 0.4951234668065486],
      "eyes": [[0.4528869390487671, 0.2759322402865122, 0.03533674210309982, 0.02079242122800728], [0.5625604391098022, 0.27423677618423714, 0.03447750627994537, 0.020353052804344553]],
      "mouth": [0.5131400227546692, 0.40363923000376756, 0.0582147216796875, 0.05705042724609374],
      "mouthArch": -0.01008893955837592,
      "style": 3,
      "brows": [[0.4340854287147522, 0.2326780226099434, 0.06120975494384766, 0.03580255521256389], [0.5780028998851776, 0.22794486019029572, 0.06175793766975403, 0.032695101351258866]]
    },
    "src": "noah-puppet.webp",
    "thumb": "noah-puppet-thumb.jpg",
    "limbs": {
      "anchors": [[0.2348, 0.6673], [0.804, 0.6673]],
      "proportions": {
        "upperArm": 0.3109,
        "forearm": 0.25437,
        "hand": 0.17646,
        "shoulderRadius": 0.0805,
        "elbowRadius": 0.05876,
        "forearmRadius": 0.05347,
        "palmWidth": 1.0417
      },
      "sleeves": [[44, 43, 61], [47, 47, 65]],
      "fabric": [[0.203, 0.746], [0.8358, 0.746]],
      "handStyle": "hand",
      "skin": [231, 152, 110],
      "shortSleeves": false
    },
    "identity": "noah"
  },
  {
    "id": "mia-puppet",
    "name": "Mia Sullivan",
    "role": "Project Coordinator",
    "group": "cartoon",
    "rig": {
      "top": 0.049441786283891544,
      "bottom": 0.9824561403508771,
      "head": [0.5244363099336624, 0.4159856029746065, 0.2962357324361801, 0.5285651318764573],
      "eyes": [[0.4564923346042633, 0.30613766332562464, 0.03851440787315368, 0.022635894072683252], [0.5923802852630615, 0.3006744848198868, 0.036886818408966064, 0.021432706870530793]],
      "mouth": [0.5294435620307922, 0.4356592023771916, 0.06622335433959961, 0.06489888725280761],
      "mouthArch": -0.01666286416601337,
      "style": 3,
      "brows": [[0.43901608884334564, 0.24124936338817105, 0.07277280271053314, 0.04151664738449751], [0.6019392609596252, 0.23323013237788914, 0.07300737619400025, 0.03913397523775054]]
    },
    "src": "mia-puppet.webp",
    "thumb": "mia-puppet-thumb.jpg",
    "limbs": {
      "anchors": [[0.2817, 0.6883], [0.7889, 0.6883]],
      "proportions": {
        "upperArm": 0.27766,
        "forearm": 0.22717,
        "hand": 0.15722,
        "shoulderRadius": 0.07177,
        "elbowRadius": 0.05239,
        "forearmRadius": 0.04768,
        "palmWidth": 1.0411
      },
      "sleeves": [[85, 40, 57], [98, 49, 68]],
      "fabric": [[0.2529, 0.7609], [0.8178, 0.7609]],
      "handStyle": "hand",
      "skin": [222, 135, 99],
      "shortSleeves": false
    },
    "identity": "mia"
  },
  {
    "id": "caleb-puppet",
    "name": "Caleb Reed",
    "role": "IT Support Specialist",
    "group": "cartoon",
    "rig": {
      "top": 0.01594896331738437,
      "bottom": 0.9824561403508771,
      "head": [0.5031938552856445, 0.38763310564191716, 0.2622959589958191, 0.5063128870640075],
      "eyes": [[0.44303423166275024, 0.2703685067487105, 0.038434210717678066, 0.021901708527615214], [0.5633534789085388, 0.26753814169094325, 0.037035321593284605, 0.02139796520534317]],
      "mouth": [0.5111564099788666, 0.4052134606826819, 0.06638274192810058, 0.06505508708953857],
      "mouthArch": -0.012076426493494108,
      "style": 3,
      "brows": [[0.4228978902101517, 0.22190877873646586, 0.06920396625995637, 0.04411400255689208], [0.5838408470153809, 0.21655098459366975, 0.0684838342666626, 0.037780253938510644]]
    },
    "src": "caleb-puppet.webp",
    "thumb": "caleb-puppet-thumb.jpg",
    "limbs": {
      "anchors": [[0.208, 0.6733], [0.8075, 0.6733]],
      "proportions": {
        "upperArm": 0.32546,
        "forearm": 0.26628,
        "hand": 0.18585,
        "shoulderRadius": 0.08463,
        "elbowRadius": 0.06178,
        "forearmRadius": 0.05622,
        "palmWidth": 1.0432
      },
      "sleeves": [[73, 92, 97], [78, 98, 101]],
      "fabric": [[0.1761, 0.7495], [0.8394, 0.7495]],
      "handStyle": "hand",
      "skin": [234, 152, 109],
      "shortSleeves": true
    },
    "identity": "caleb"
  },
  {
    "id": "nia-puppet",
    "name": "Nia Carter",
    "role": "Trainer",
    "group": "cartoon",
    "rig": {
      "top": 0.030303030303030304,
      "bottom": 0.9920255183413078,
      "head": [0.5084763467311859, 0.4158327083268234, 0.28534945130348205, 0.5218649067376789],
      "eyes": [[0.4430292248725891, 0.3113724284194873, 0.03720113486051559, 0.022203928545901655], [0.5739234685897827, 0.3082285914124484, 0.03634468495845795, 0.021221291391473076]],
      "mouth": [0.5143223702907562, 0.4349539560849587, 0.06320423126220703, 0.061940146636962894],
      "mouthArch": -0.0151905167901345,
      "style": 3,
      "brows": [[0.42827536165714264, 0.2530394572960703, 0.06789699375629425, 0.03686069358478889], [0.5832460224628448, 0.24601436331511684, 0.06840149760246277, 0.035894745417188796]]
    },
    "src": "nia-puppet.webp",
    "thumb": "nia-puppet-thumb.jpg",
    "limbs": {
      "anchors": [[0.2373, 0.6869], [0.7889, 0.6869]],
      "proportions": {
        "upperArm": 0.30092,
        "forearm": 0.24621,
        "hand": 0.17099,
        "shoulderRadius": 0.07798,
        "elbowRadius": 0.05692,
        "forearmRadius": 0.0518,
        "palmWidth": 1.042
      },
      "sleeves": [[215, 188, 158], [220, 192, 162]],
      "fabric": [[0.2075, 0.7621], [0.8186, 0.7621]],
      "handStyle": "hand",
      "skin": [159, 84, 52],
      "shortSleeves": false
    },
    "identity": "nia"
  },
  {
    "id": "kwame-puppet",
    "name": "Kwame Mensah",
    "role": "Operations Lead",
    "group": "cartoon",
    "rig": {
      "top": 0.028708133971291867,
      "bottom": 0.9920255183413078,
      "head": [0.503517359495163, 0.3789313503821786, 0.2650260889530182, 0.49860855466441106],
      "eyes": [[0.4427315592765808, 0.25954542690487004, 0.037753732502460474, 0.020404829790717692], [0.5643031597137451, 0.2589628652950223, 0.03670770406723022, 0.020455773410044224]],
      "mouth": [0.508428543806076, 0.3952847335612375, 0.06750589370727539, 0.06615577583312988],
      "mouthArch": -0.008994673855567126,
      "style": 3,
      "brows": [[0.4264427125453949, 0.20816981614206398, 0.07046898007392884, 0.04321284121588653], [0.5826415419578552, 0.2064784926375704, 0.06823863744735718, 0.04155662342121728]]
    },
    "src": "kwame-puppet.webp",
    "thumb": "kwame-puppet-thumb.jpg",
    "limbs": {
      "anchors": [[0.2138, 0.6712], [0.8143, 0.6712]],
      "proportions": {
        "upperArm": 0.32676,
        "forearm": 0.26735,
        "hand": 0.18614,
        "shoulderRadius": 0.08483,
        "elbowRadius": 0.06192,
        "forearmRadius": 0.05635,
        "palmWidth": 1.0426
      },
      "sleeves": [[38, 48, 94], [44, 54, 103]],
      "fabric": [[0.1788, 0.7502], [0.8493, 0.7502]],
      "handStyle": "hand",
      "skin": [136, 78, 57],
      "shortSleeves": false
    },
    "identity": "kwame"
  },
  {
    "id": "leanne-puppet",
    "name": "Leanne Baptiste",
    "role": "Program Manager",
    "group": "cartoon",
    "rig": {
      "top": 0.01594896331738437,
      "bottom": 1.0,
      "head": [0.5155750960111618, 0.41000959708502416, 0.2958803516626358, 0.5283868483949506],
      "eyes": [[0.44771263003349304, 0.29427772860207624, 0.03975137382745742, 0.020838483697489668], [0.5834375619888306, 0.2889869629481192, 0.03845957279205322, 0.020957557778609453]],
      "mouth": [0.5241613388061523, 0.4293763494947881, 0.06874411582946777, 0.06736923351287841],
      "mouthArch": -0.014651993102434147,
      "style": 3,
      "brows": [[0.4312721937894821, 0.2348780165020929, 0.07345339357852936, 0.04040888743252274], [0.59580397605896, 0.22489617494019595, 0.0732668924331665, 0.03707966971340365]]
    },
    "src": "leanne-puppet.webp",
    "thumb": "leanne-puppet-thumb.jpg",
    "limbs": {
      "anchors": [[0.2408, 0.6939], [0.7966, 0.6939]],
      "proportions": {
        "upperArm": 0.30313,
        "forearm": 0.24801,
        "hand": 0.1723,
        "shoulderRadius": 0.07857,
        "elbowRadius": 0.05736,
        "forearmRadius": 0.05219,
        "palmWidth": 1.042
      },
      "sleeves": [[137, 54, 39], [142, 59, 42]],
      "fabric": [[0.2119, 0.7694], [0.8255, 0.7694]],
      "handStyle": "hand",
      "skin": [170, 93, 56],
      "shortSleeves": false
    },
    "identity": "leanne"
  },
  {
    "id": "samir-puppet",
    "name": "Samir Abdi",
    "role": "Senior Analyst",
    "group": "cartoon",
    "rig": {
      "top": 0.014354066985645933,
      "bottom": 1.0,
      "head": [0.5095399767160416, 0.3927798604851134, 0.27209764659404756, 0.5198378340479289],
      "eyes": [[0.44713225960731506, 0.26598030941908435, 0.0377544629573822, 0.020978922279257538], [0.5719476938247681, 0.26546346442551133, 0.03701605796813964, 0.02105368720857719]],
      "mouth": [0.5143952071666718, 0.4127036954797626, 0.06675700664520264, 0.06542186651229859],
      "mouthArch": -0.0096825870315424,
      "style": 3,
      "brows": [[0.42984528839588165, 0.2132869636613216, 0.07050005972385406, 0.05030390434858331], [0.5891902148723602, 0.21186379510820197, 0.06633894324302674, 0.04592689073256898]]
    },
    "src": "samir-puppet.webp",
    "thumb": "samir-puppet-thumb.jpg",
    "limbs": {
      "anchors": [[0.2049, 0.6881], [0.8134, 0.6881]],
      "proportions": {
        "upperArm": 0.33019,
        "forearm": 0.27016,
        "hand": 0.18863,
        "shoulderRadius": 0.08589,
        "elbowRadius": 0.0627,
        "forearmRadius": 0.05706,
        "palmWidth": 1.0433
      },
      "sleeves": [[170, 119, 81], [181, 128, 88]],
      "fabric": [[0.1741, 0.765], [0.8441, 0.765]],
      "handStyle": "hand",
      "skin": [136, 78, 56],
      "shortSleeves": false
    },
    "identity": "samir"
  },
  {
    "id": "ellie",
    "name": "Ellie Elephant",
    "role": "The Careful Planner",
    "group": "fun",
    "rig": {
      "top": 0.024,
      "bottom": 0.994,
      "head": [0.53963, 0.48707, 0.75, 0.88362],
      "eyes": [[0.52439, 0.5, 0.05488, 0.07328], [0.75305, 0.44828, 0.04573, 0.06897]],
      "mouth": [0.64939, 0.75862, 0.07317, 0.06897],
      "mouthArch": -0.01,
      "style": 1
    },
    "limbs": {
      "anchors": [[0.38415, 0.875], [0.82317, 0.85776]],
      "proportions": {
        "upperArm": 0.237,
        "forearm": 0.192,
        "hand": 0.153,
        "shoulderRadius": 0.058,
        "elbowRadius": 0.044,
        "forearmRadius": 0.036,
        "palmWidth": 1.03
      },
      "sleeves": [[27, 108, 110], [31, 110, 113]],
      "handStyle": "paw",
      "skin": [146, 127, 158],
      "shortSleeves": false
    },
    "src": "ellie.webp",
    "thumb": "ellie-thumb.webp"
  },
  {
    "id": "pip",
    "name": "Pip Otter",
    "role": "The Playful Idea Tester",
    "group": "fun",
    "rig": {
      "top": 0.024,
      "bottom": 0.994,
      "head": [0.53963, 0.51724, 0.6311, 0.90948],
      "eyes": [[0.5061, 0.48707, 0.04268, 0.06466], [0.70732, 0.37069, 0.02744, 0.04741]],
      "mouth": [0.68293, 0.64224, 0.07622, 0.07328],
      "mouthArch": -0.01,
      "style": 1
    },
    "limbs": {
      "anchors": [[0.3628, 0.88362], [0.74695, 0.87931]],
      "proportions": {
        "upperArm": 0.237,
        "forearm": 0.192,
        "hand": 0.153,
        "shoulderRadius": 0.058,
        "elbowRadius": 0.044,
        "forearmRadius": 0.036,
        "palmWidth": 1.03
      },
      "sleeves": [[42, 104, 157], [48, 106, 159]],
      "handStyle": "paw",
      "skin": [159, 92, 35],
      "shortSleeves": false
    },
    "src": "pip.webp",
    "thumb": "pip-thumb.webp"
  },
  {
    "id": "mina",
    "name": "Mina Mouse",
    "role": "The Quiet Observer",
    "group": "fun",
    "rig": {
      "top": 0.024,
      "bottom": 0.994,
      "head": [0.5122, 0.42241, 0.625, 0.84483],
      "eyes": [[0.46341, 0.56034, 0.04573, 0.06034], [0.65549, 0.5, 0.03354, 0.05172]],
      "mouth": [0.60976, 0.7069, 0.07317, 0.0431],
      "mouthArch": -0.01,
      "style": 1
    },
    "limbs": {
      "anchors": [[0.41463, 0.90948], [0.68902, 0.88793]],
      "proportions": {
        "upperArm": 0.237,
        "forearm": 0.192,
        "hand": 0.153,
        "shoulderRadius": 0.058,
        "elbowRadius": 0.044,
        "forearmRadius": 0.036,
        "palmWidth": 1.03
      },
      "sleeves": [[211, 145, 49], [214, 157, 68]],
      "handStyle": "paw",
      "skin": [189, 169, 152],
      "shortSleeves": false
    },
    "src": "mina.webp",
    "thumb": "mina-thumb.webp"
  },
  {
    "id": "bram",
    "name": "Bram Badger",
    "role": "The Practical Builder",
    "group": "fun",
    "rig": {
      "top": 0.024,
      "bottom": 0.994,
      "head": [0.45122, 0.46121, 0.72561, 0.78879],
      "eyes": [[0.45122, 0.36638, 0.04268, 0.05603], [0.67378, 0.38362, 0.02744, 0.06466]],
      "mouth": [0.60976, 0.62931, 0.08537, 0.04741],
      "mouthArch": -0.01,
      "style": 1
    },
    "limbs": {
      "anchors": [[0.28049, 0.81897], [0.74695, 0.80603]],
      "proportions": {
        "upperArm": 0.237,
        "forearm": 0.192,
        "hand": 0.153,
        "shoulderRadius": 0.058,
        "elbowRadius": 0.044,
        "forearmRadius": 0.036,
        "palmWidth": 1.03
      },
      "sleeves": [[136, 67, 49], [154, 74, 48]],
      "handStyle": "paw",
      "skin": [116, 107, 101],
      "shortSleeves": false
    },
    "src": "bram.webp",
    "thumb": "bram-thumb.webp"
  }
];

export const scenes = [
  { key: 'studio', name: 'Navy studio' },
  { key: 'gold', name: 'Gold stage' },
  { key: 'green', name: 'Green screen' },
  ...[
  {"key": "office", "name": "Office", "src": "background-office.jpg"},
  {"key": "cubicle", "name": "Cubicles", "src": "background-cubicle.jpg"},
  {"key": "outdoors", "name": "Outdoors", "src": "background-outdoors.jpg"},
  {"key": "paris", "name": "Eiffel Tower", "src": "background-paris.jpg"}
],
];

export const gestureArtwork = {
  "open-palm": {
    "src": "hand-open-palm.webp",
    "wrist": [
      0.4322429906542056,
      0.8637137989778535
    ]
  },
  "relaxed-palm": {
    "src": "hand-relaxed-palm.webp",
    "wrist": [
      0.42891566265060244,
      0.863716814159292
    ]
  },
  "open-back": {
    "src": "hand-open-back.webp",
    "wrist": [
      0.43935926773455375,
      0.8648648648648649
    ]
  },
  "relaxed-edge": {
    "src": "hand-relaxed-edge.webp",
    "wrist": [
      0.4745762711864407,
      0.863716814159292
    ]
  }
};
