# Génère story.json de « La chaussette de la Lune » (plus lisible que du JSON écrit à la main)
import json, math

PI2 = math.pi / 2
village = dict(type='village', seed=7, houses=4, cobble=True, river={'z': -28, 'w': 6}, farHouse={'z': -46},
               bakery=True, postbox=[3.6, -3], lamps=True, trees=30, clear=[[0, 4, 7, 11]], fences=False, crowdLook={'glasses': False})
TOE = 'chaussette:toe'
# fil rouge du jour : de l'orteil de la chaussette, par la rue, sur le pont, jusqu'à la fenêtre de Mamie Jo
fil_jour = [[0.2, 0.08, -1.5], [0.5, 0.08, -8], [-0.3, 0.08, -14], [0.3, 0.08, -19.5], [0.3, 0.08, -22.3],
            [0.3, 0.8, -23.8], [0.3, 1.53, -25.3], [0.3, 1.53, -28], [0.3, 1.53, -30.7], [0.3, 0.8, -32.2], [0.3, 0.08, -33.7],
            [0.0, 0.08, -38], [0.9, 0.08, -41.6], [1.5, 0.3, -43.25], [1.6, 1.5, -43.3], [1.7, 2.45, -43.45]]

cast = {
    'lucas': {'look': {'hairStyle': 'messy', 'hair': '#151515', 'shirt': '#f08224', 'pattern': 'stripes', 'stripe': '#ffd9a8',
                       'pants': '#34466e', 'shoes': '#2a2a30', 'skin': '#e8b48c'}, 'hero': True},
    'jo': {'look': {'hairStyle': 'bun', 'hair': '#f4f2ee', 'glasses': True, 'glassesColor': '#d8262e', 'top': 'jacket', 'jacket': '#7a3fa0',
                    'shirt': '#f2e6d8', 'pants': '#5a4a6a', 'shoes': '#6a3a2a', 'skin': '#f0c8a8'}},
    'maire': {'look': {'hairStyle': 'short', 'hair': '#5a4a3a', 'hat': 'top', 'top': 'jacket', 'jacket': '#2a2e4a', 'shirt': '#f4f4f4',
                       'tie': '#c8202a', 'mustache': True, 'pants': '#2a2e4a', 'skin': '#e2a878'}},
    'boulanger': {'look': {'hairStyle': 'short', 'hair': '#3a2a1a', 'hat': 'toque', 'shirt': '#f6f4ee', 'apron': True, 'pants': '#d8d0c0',
                           'mustache': True, 'skin': '#d89a6a'}},
    'facteur': {'look': {'hairStyle': 'short', 'hair': '#2a1a10', 'hat': 'cap', 'hatColor': '#2a4a9a', 'top': 'jacket', 'jacket': '#2a4a9a',
                         'shirt': '#f2c230', 'backpack': '#6a4426', 'pants': '#2a3a6a', 'skin': '#b87850'}},
    'chien': {'creature': 'dog', 'color': '#c98a4a'},
    'chat': {'creature': 'cat', 'color': '#4a4a52'},
    'geant': {'creature': 'monster', 'size': 4, 'color': '#5aa04a'},
    'lune': {'creature': 'moon', 'size': 1.9},
}
props = {
    'chaussette': {'type': 'sock', 'height': 11, 'color': '#d8262e', 'dots': '#f6f2ea', 'cuff': '#f6f2ea'},
    'fil': {'type': 'yarn', 'from': TOE, 'path': fil_jour},
    'fauteuil': {'type': 'armchair', 'color': '#a8445a'},
    'aiguilles': {'type': 'needles'},
    'fil_int': {'type': 'yarn', 'path': [[-2.6, 2.4, -4.8], [-2.3, 1.9, -4.2], [-1.75, 1.55, -3.0]], 'to': 'aiguilles:tip'},
    'pelote1': {'type': 'yarnball', 'color': '#d8262e', 'spin': 0.9, 'seed': 3},
    'pelote2': {'type': 'yarnball', 'color': '#f6f2ea', 'spin': -0.6, 'seed': 4},
    'pelote3': {'type': 'yarnball', 'color': '#d8262e', 'spin': 0.5, 'seed': 6, 'radius': 0.26},
    'fil_soir': {'type': 'yarn', 'from': TOE, 'path': [[0.45, 1.1, -1.6]], 'to': 'aiguilles:tip'},
    'aiguilles_b': {'type': 'needles', 'color': '#b0b8c4'},
    'aiguilles_f': {'type': 'needles', 'color': '#8a6a4a'},
    'fil_b': {'type': 'yarn', 'from': TOE, 'path': [[-1.85, 1.1, -2.3]], 'to': 'aiguilles_b:tip'},
    'fil_f': {'type': 'yarn', 'from': TOE, 'path': [[1.35, 1.1, -2.4]], 'to': 'aiguilles_f:tip'},
    'pelote_b': {'type': 'yarnball', 'color': '#f6f2ea', 'seed': 9, 'radius': 0.26},
    'panier': {'type': 'box', 'color': '#a8783a'},
}
sets = {
    'bourg': {**village, 'time': 'day', 'crowd': 9, 'crowdArea': [-4.5, -16, 4.5, -8.5], 'life': {'leaves': 0.5, 'dust': 0.4}},
    'reve': {**village, 'time': 'day', 'life': {'petals': 0.6}},
    'chez_jo': {'type': 'room', 'kind': 'living', 'seed': 5, 'w': 12, 'd': 10, 'wall': '#f4e2d0', 'furniture': ['shelf', 'rug', 'wardrobe']},
    'souvenir': {**village, 'time': 'night', 'life': {'fireflies': 0.4}},
    'bourg_soir': {**village, 'time': 'dusk', 'crowd': 10, 'walkers': 0.1, 'crowdArea': [-4.5, -9.5, 4.5, -6.5], 'life': {'fireflies': 0.3}},
    'bourg_nuit': {**village, 'time': 'night', 'crowd': 10, 'walkers': 0.1, 'crowdArea': [-4.5, -11, 4.5, -7.5], 'life': {'fireflies': 1.2}},
}
S = []
def shot(id, set, line, **k):
    d = {'id': id, 'set': set, 'line': line}; d.update(k); S.append(d)

SOCK0 = {'chaussette': [0, 6]}
FACE0 = {'chaussette': PI2}
# ---------- S01 la découverte ----------
shot('s01', 'bourg', 'Un matin, les habitants de Bourg-les-Blocs découvrirent une chaussette gigantesque au milieu de leur village.', seq='S01', tone='mysterious', dur=6.5,
     pos={**SOCK0, 'fil': [0, 0], 'lucas': [-1.4, -6.2], 'maire': [1.8, -6.8], 'chien': [0.4, -5.2]}, face={**FACE0, 'lucas': 'chaussette', 'maire': 'chaussette', 'chien': 'chaussette'},
     act=[['lucas', 'mood', {'m': 'amazed', 'at': 0.5}], ['maire', 'mood', {'m': 'surprised', 'at': 0.55}], ['chien', 'bark', {'at': [0.62, 0.8]}],
          ['lucas', 'look', {'to': [0, 9, 6], 'at': [0, 0.15]}], ['maire', 'look', {'to': [0, 8, 6], 'at': [0, 0.15]}]],
     cam={'keys': [{'pos': [9, 34, -26], 'look': [0, 4, 5], 'fov': 50}, {'pos': [6, 15, -9], 'look': [0, 5, 3], 'fov': 50}, {'pos': [2.6, 2.4, -0.8], 'look': [-0.6, 2.6, -6.5], 'fov': 50}]},
     qc={'allow': {'lucas': ['back'], 'maire': ['back']}})
shot('s02', 'bourg', 'Elle était rouge, à pois blancs,', seq='S01', dur=2.6,
     cam=['macro', {'target': [1.2, 3.4, 4.5], 'yaw': 2.5, 'dist': 3.4, 'height': 0.3, 'fov': 30}], qc={'focus': []})
shot('s03', 'bourg', 'et dépassait même les maisons !', seq='S01', dur=2.6, tension=0.2,
     act=[['lucas', 'gesture', {'g': 'point', 'at': [0.2, 0.9]}], ['maire', 'gesture', {'g': 'cover', 'at': [0.25, 0.9]}]],
     cam={'keys': [{'pos': [-5.5, 0.7, -10.5], 'look': [0, 7, 5], 'fov': 58}, {'pos': [-4.6, 0.6, -10.0], 'look': [0, 8.5, 5], 'fov': 58}]},
     qc={'allow': {'lucas': ['back'], 'maire': ['back'], 'chien': ['back']}})
# ---------- S02 la panique ----------
shot('s04', 'bourg', "Le maire pensa qu'un monstre", seq='S02', tone='amused', dur=2.2,
     face={'maire': math.pi}, act=[['maire', 'mood', {'m': 'terrified', 'at': 0.1}], ['maire', 'gesture', {'g': 'startle', 'at': [0.1, 0.5]}]],
     cam=['low', {'target': 'maire', 'yaw': math.pi, 'dist': 4.2, 'height': 0.9, 'fov': 52}])
shot('s05', 'reve', 'avait perdu sa chaussette.', seq='S02', dur=2.4, fx='memory', transition='dip',
     pos={'chaussette': [0, 6], 'geant': [0.5, -26]}, face={**FACE0, 'geant': 0},
     act=[['geant', 'walk', {'to': [0.3, -15], 'at': [0, 0.85]}], ['geant', 'gesture', {'g': 'scratch', 'at': [0.35, 1]}], ['geant', 'mood', {'m': 'sad'}]],
     cam={'keys': [{'pos': [-2.6, 1.2, -2.5], 'look': [0.3, 8, -18], 'fov': 58}, {'pos': [-2.4, 1.2, -3.2], 'look': [0.3, 9, -16], 'fov': 58}]})
shot('s06', 'bourg', 'Le boulanger ferma sa boutique', seq='S02', dur=2.4, pauseAfter=0.35,
     pos={'boulanger': 'bakery'}, face={'boulanger': -0.4},
     act=[['boulangerie', 'close', {'part': 'volet_g', 'angle': 3.0, 'at': [0.15, 0.45]}], ['boulangerie', 'close', {'part': 'volet_d', 'angle': -3.0, 'at': [0.35, 0.65]}],
          ['boulanger', 'gesture', {'g': 'reach', 'at': [0.1, 0.7]}], ['boulanger', 'mood', {'m': 'scared'}], ['boulanger', 'look', {'to': 'chaussette'}]],
     cam=['closeup', {'target': 'boulanger', 'yaw': 0.25, 'dist': 6.2, 'height': 0.3, 'fov': 48}], qc={'focus': ['boulanger']})
shot('s07', 'bourg', 'et le facteur se cacha derrière sa boîte aux lettres.', seq='S02', dur=3.2,
     pos={'facteur': [3.7, -4.6]}, face={'facteur': 0},
     act=[['facteur', 'mood', {'m': 'scared'}], ['facteur', 'hide', {'at': [0.15, 1]}]],
     cam={'keys': [{'pos': [2.3, 2.7, 2.2], 'look': [3.7, 1.4, -4.4], 'fov': 50}, {'pos': [2.4, 2.5, 1.4], 'look': [3.7, 1.4, -4.4], 'fov': 48}]}, qc={'focus': ['facteur'], 'allow': {'facteur': ['faceOut', 'hidden', 'back', 'clip']}})
# ---------- S03 le fil mystérieux ----------
shot('s08', 'bourg', 'Mais Lucas remarqua un long fil rouge.', seq='S03', tone='curious', dur=3.2,
     pos={'lucas': [1.7, -2.2]}, face={'lucas': -2.2},
     act=[['lucas', 'crouch', {'at': [0.1, 0.4]}], ['lucas', 'look', {'to': [0.3, 0.1, -2.6], 'at': [0, 0.15]}], ['lucas', 'mood', {'m': 'surprised', 'at': 0.35}]],
     cam=['closeup', {'target': 'lucas', 'yaw': -1.4, 'dist': 5.6, 'height': -1.2, 'fov': 46}], qc={'focus': ['lucas']})
shot('s09', 'bourg', 'Il traversait les rues,', seq='S03', dur=2.2,
     pos={'lucas': [1.0, -6.6], 'chien': [2.4, -6.0]}, act=[['lucas', 'walk', {'to': [1.0, -11], 'at': [0, 1]}], ['chien', 'walk', {'to': [2.3, -10.6], 'at': [0.05, 1]}]],
     cam={'keys': [{'pos': [0.1, 0.35, -2.4], 'look': [0.8, 1.1, -9], 'fov': 46}, {'pos': [0.1, 0.35, -6.2], 'look': [0.8, 1.1, -14], 'fov': 46}]},
     qc={'allow': {'lucas': ['back', 'faceOut']}})
shot('s10', 'bourg', 'passait sur le pont', seq='S03', dur=2.2, pauseAfter=0.5,
     pos={'lucas': [1.3, -23.2]}, act=[['lucas', 'walk', {'to': [1.3, -27.8], 'at': [0, 1]}]],
     cam={'keys': [{'pos': [-7.5, 2.8, -24.0], 'look': [1.0, 2.2, -24.2], 'fov': 50}, {'pos': [-7.3, 2.8, -24.6], 'look': [1.0, 2.2, -27.6], 'fov': 50}]}, qc={'allow': {'lucas': ['back']}})
shot('s11', 'bourg', 'et remontait jusqu’à la dernière maison du village.', seq='S03', dur=3.4,
     pos={'lucas': [1.2, -35]}, act=[['lucas', 'walk', {'to': 'farhouse', 'at': [0, 0.85]}], ['lucas', 'look', {'to': [1.7, 2.5, -43.4], 'at': [0.85, 1]}]],
     cam={'keys': [{'pos': [3.5, 2.6, -29], 'look': [0.5, 2.0, -44], 'fov': 50}, {'pos': [3.0, 3.2, -33], 'look': [0.6, 2.2, -44], 'fov': 48}]},
     qc={'allow': {'lucas': ['back']}})
# ---------- S04 Mamie Jo ----------
JO_SIT = ['jo', 'sit', {'on': 'fauteuil', 'at': [0, 0.01]}]
shot('s12', 'chez_jo', 'Là, Mamie Jo', seq='S04', tone='warm', dur=2.2,
     pos={'fauteuil': [-1.2, -1.8], 'jo': [-1.2, -1.75], 'aiguilles': [-1.0, 1.5, -1.0], 'fil_int': [0, 0], 'pelote1': [0.1, -1.0], 'pelote2': [0.5, -1.7], 'pelote3': [-0.2, -0.4],
          'lucas': 'door'}, face={'fauteuil': 0.45, 'jo': 0.45, 'lucas': [1.4, -0.4]},
     act=[JO_SIT, ['jo', 'knit', {'obj': 'aiguilles'}], ['jo', 'mood', {'m': 'smile'}], ['porte', 'open', {'at': [0, 0.3]}],
          ['lucas', 'walk', {'to': [3.0, -2.3], 'at': [0.3, 1]}], ['lucas', 'mood', {'m': 'surprised', 'at': 0.6}]],
     cam={'keys': [{'pos': [3.4, 3.6, 5.2], 'look': [-0.6, 1.6, -2.2], 'fov': 50}, {'pos': [2.6, 3.2, 4.4], 'look': [-0.8, 1.5, -2.2], 'fov': 48}]}, qc={'allow': {'lucas': ['back']}})
shot('s13', 'chez_jo', 'tricotait tranquillement.', seq='S04', dur=2.4,
     act=[JO_SIT, ['jo', 'knit', {'obj': 'aiguilles'}]],
     cam=['macro', {'target': 'aiguilles', 'yaw': 0.45, 'dist': 2.8, 'height': 1.0, 'fov': 36}], qc={'focus': []})
shot('s14', 'chez_jo', 'Lucas lui demanda pourquoi elle fabriquait une chaussette aussi grande.', seq='S04', dur=3.8,
     pos={'lucas': [1.5, -0.6]}, face={'lucas': 'jo'},
     act=[JO_SIT, ['jo', 'knit', {'obj': 'aiguilles', 'at': [0, 0.55]}], ['jo', 'look', {'to': 'lucas', 'at': [0.4, 0.6]}],
          ['lucas', 'say', {'at': [0.05, 0.9]}], ['lucas', 'gesture', {'g': 'scratch', 'at': [0.35, 0.8]}], ['lucas', 'mood', {'m': 'thinking'}]],
     cam={'keys': [{'pos': [-3.6, 2.9, 3.4], 'look': [0.3, 1.9, -1.0], 'fov': 50}, {'pos': [-3.2, 2.8, 3.0], 'look': [0.3, 1.9, -1.0], 'fov': 48}]})
# ---------- S05 la révélation (souvenir de nuit) ----------
shot('s15', 'souvenir', 'Depuis plusieurs nuits, Mamie Jo remarquait', seq='S05', tone='tender', dur=3.2, fx='memory', transition='dip',
     pos={'jo': [-1.6, -41.3], 'lune': [2, 20, -24]}, face={'jo': 0.05, 'lune': -2.94},
     act=[['jo', 'look', {'to': 'lune', 'at': [0, 0.15]}], ['jo', 'mood', {'m': 'worried'}], ['lune', 'mood', {'m': 'cold'}]],
     cam={'keys': [{'pos': [1.4, 1.7, -34], 'look': [-1.3, 4.2, -43], 'fov': 52}, {'pos': [1.0, 1.7, -35.2], 'look': [-1.3, 4.0, -43], 'fov': 50}]})
shot('s16', 'souvenir', 'que la Lune tremblait de froid.', seq='S05', dur=2.8, fx='memory',
     act=[['lune', 'mood', {'m': 'cold'}]],
     cam={'keys': [{'pos': [0.4, 14.8, -31.8], 'look': [2, 21.9, -24], 'fov': 36}, {'pos': [0.6, 15.6, -30.6], 'look': [2, 21.9, -24], 'fov': 34}]})
shot('s17', 'souvenir', 'Elle voulait simplement lui tenir chaud.', seq='S05', dur=3.0, fx='memory',
     act=[['jo', 'look', {'to': 'lune', 'at': [0, 0.15]}], ['jo', 'mood', {'m': 'smile', 'at': 0.15}], ['jo', 'gesture', {'g': 'hug', 'at': [0.35, 1]}]],
     cam=['closeup', {'target': 'jo', 'yaw': 0.35, 'dist': 4.0, 'height': -0.5, 'fov': 40}])
# ---------- S06 la solidarité ----------
shot('s18', 'bourg', 'Touché par son histoire, Lucas alla chercher les habitants.', seq='S06', tone='joyful', dur=3.6, transition='dip',
     pos={'lucas': 'farhouse'}, act=[['lucas', 'run', {'to': [1.2, -20], 'at': [0, 1]}], ['lucas', 'mood', {'m': 'determined'}], ['lucas', 'gesture', {'g': 'wave', 'at': [0.65, 1]}]],
     cam={'keys': [{'pos': [1.9, 2.4, -17], 'look': [0.6, 2.2, -32], 'fov': 46}, {'pos': [1.9, 2.2, -14.0], 'look': [1.0, 2.4, -22], 'fov': 48}]})
SOIR = {'chaussette': [0, 6], 'fil_soir': [0, 0], 'fil_f': [0, 0], 'jo': [-0.3, -2.3], 'aiguilles': [-0.3, 1.6, -2.8], 'lucas': [-1.4, -3.9],
        'boulanger': [-2.5, -2.9], 'facteur': [2.0, -3.0], 'aiguilles_f': [2.0, 1.6, -3.5], 'maire': [4.2, -3.0],
        'panier': [-0.7, -3.3], 'pelote_b': [-0.7, 0.5, -3.3], 'chat': [0.9, -4.3]}
shot('s19', 'bourg_soir', 'Ce soir-là, tout le village aidait Mamie Jo à terminer sa chaussette.', seq='S06', dur=4.2,
     pos=SOIR, face={**FACE0, 'jo': math.pi, 'lucas': -2.4, 'boulanger': math.pi - 0.35, 'facteur': math.pi + 0.35, 'maire': math.pi + 0.5, 'chat': math.pi},
     act=[['jo', 'knit', {'obj': 'aiguilles'}], ['jo', 'mood', {'m': 'happy'}], ['lucas', 'grab', {'obj': 'pelote_b', 'at': [0.05, 0.3]}],
          ['lucas', 'give', {'obj': 'pelote_b', 'to': 'boulanger', 'at': [0.45, 0.75]}], ['lucas', 'mood', {'m': 'happy'}], ['boulanger', 'mood', {'m': 'smile', 'at': 0.7}],
          ['facteur', 'knit', {'obj': 'aiguilles_f'}], ['maire', 'gesture', {'g': 'clap', 'at': [0.5, 0.95]}], ['maire', 'mood', {'m': 'happy'}]],
     cam={'keys': [{'pos': [1.8, 7.5, -13], 'look': [0, 2.6, -1.5], 'fov': 50}, {'pos': [1.2, 6.4, -11.8], 'look': [0, 2.4, -1.5], 'fov': 50}]},
     qc={'allow': {'lucas': ['back']}})
shot('s20', 'bourg_soir', 'Même le boulanger', seq='S06', dur=2.0, pauseAfter=0.6, pos={'aiguilles_b': [-2.5, 1.6, -3.4], 'fil_b': [0, 0]},
     act=[['boulanger', 'knit', {'obj': 'aiguilles_b', 'speed': 1.6}], ['boulanger', 'mood', {'m': 'determined'}], ['jo', 'knit', {'obj': 'aiguilles'}], ['facteur', 'knit', {'obj': 'aiguilles_f'}]],
     crowd=False, cam=['closeup', {'target': 'boulanger', 'yaw': math.pi + 0.3, 'dist': 4.4, 'height': -0.2, 'fov': 42}], qc={'focus': ['boulanger']})
shot('s21', 'bourg_soir', 'et le facteur !', seq='S06', dur=2.6,
     act=[['facteur', 'knit', {'obj': 'aiguilles_f', 'at': [0, 0.55]}], ['facteur', 'mood', {'m': 'happy', 'at': 0.5}], ['facteur', 'gesture', {'g': 'cheer', 'at': [0.6, 1]}],
          ['jo', 'knit', {'obj': 'aiguilles', 'at': [0, 0.55]}], ['jo', 'gesture', {'g': 'clap', 'at': [0.6, 1]}], ['lucas', 'gesture', {'g': 'cheer', 'at': [0.62, 1]}],
          ['boulanger', 'knit', {'obj': 'aiguilles_b', 'at': [0, 0.55]}]],
     crowd=False, cam=['closeup', {'target': 'facteur', 'yaw': math.pi - 0.35, 'dist': 4.6, 'height': -0.2, 'fov': 44}], qc={'focus': ['facteur']})
# ---------- S07 le cadeau ----------
NUIT = {'jo': [-1.0, -2.6], 'lucas': [0.7, -3.0], 'maire': [2.5, -3.8], 'boulanger': [-2.7, -3.8], 'facteur': [3.9, -4.8], 'chien': [1.7, -2.0]}
MOON = [3, 22, 22]
shot('s22', 'bourg_nuit', 'À minuit, la chaussette se mit mystérieusement à flotter.', seq='S07', tone='awed', dur=4.0, tension=0.4,
     pos={'chaussette': [0, 6], 'lune': MOON, **NUIT}, face={**FACE0, 'lune': 'lucas', **{k: 'chaussette' for k in NUIT}},
     act=[['chaussette', 'float', {'height': 2.5, 'at': [0.25, 1], 'tilt': 0.04}], ['lucas', 'mood', {'m': 'amazed', 'at': 0.4}], ['jo', 'mood', {'m': 'smile'}],
          ['maire', 'mood', {'m': 'surprised', 'at': 0.45}], ['facteur', 'mood', {'m': 'amazed', 'at': 0.5}], ['boulanger', 'mood', {'m': 'surprised', 'at': 0.42}],
          ['lune', 'mood', {'m': 'cold'}]],
     cam={'keys': [{'pos': [1.0, 4.5, -13.5], 'look': [0, 3.5, 3], 'fov': 54}, {'pos': [0.9, 3.8, -12.5], 'look': [0, 5, 4], 'fov': 54}]},
     qc={'allow': {k: ['back'] for k in NUIT}})
shot('s23', 'bourg_nuit', 'Elle monta doucement vers les étoiles,', seq='S07', dur=2.8,
     pos={'chaussette': [0, 2.5, 6]}, act=[['chaussette', 'fly', {'path': [[0.7, 4.5, 9.0], [1.5, 7, 13]], 'tilt': 0.08}],
                                           ['lucas', 'look', {'to': [1.2, 9, 12], 'at': [0, 0.15]}], ['jo', 'look', {'to': [1.2, 9, 12], 'at': [0, 0.15]}]],
     cam={'keys': [{'pos': [-4.5, 0.9, -1.0], 'look': [0.6, 7, 9], 'fov': 58}, {'pos': [-4.0, 0.8, -0.2], 'look': [1.4, 11, 13], 'fov': 58}]},
     qc={'allow': {k: ['back'] for k in NUIT}})
shot('s24', 'bourg_nuit', 'jusqu’à la Lune,', seq='S07', dur=2.2,
     pos={'chaussette': [1.5, 7, 13]}, act=[['chaussette', 'fly', {'path': [[2.4, 9.5, 18], [3, 11.1, 21.9]], 'tilt': 0.06}], ['lune', 'look', {'to': 'chaussette', 'at': [0, 0.15]}]],
     cam={'keys': [{'pos': [-7, 6, -4], 'look': [2.5, 15, 18], 'fov': 50}, {'pos': [-6, 8, -1], 'look': [3, 17, 20], 'fov': 48}]}, qc={'focus': []})
shot('s25', 'bourg_nuit', 'qui se blottit à l’intérieur.', seq='S07', dur=2.8,
     pos={'chaussette': [3, 11.1, 21.9]}, act=[['lune', 'float', {'height': -1.1, 'bob': 0, 'at': [0.05, 0.75]}], ['lune', 'mood', {'m': 'tired', 'at': 0.7}]],
     cam={'keys': [{'pos': [3.5, 21.0, 10.5], 'look': [3, 22.6, 22], 'fov': 44}, {'pos': [3.4, 21.3, 12.5], 'look': [3, 22.6, 22], 'fov': 42}]}, qc={'focus': []})
# ---------- S08 la fin ----------
shot('s26', 'bourg_nuit', 'Pour la première fois depuis longtemps, la Lune n’avait plus froid.', seq='S08', tone='emotional', dur=3.8,
     pos={'lune': [3, 20.9, 22]}, face={'lune': 'lucas'}, act=[['lune', 'mood', {'m': 'happy', 'at': 0.2}]],
     cam=['orbit', {'target': [3, 23.2, 22], 'yaw': math.pi, 'from': -0.25, 'to': 0.25, 'dist': 10, 'height': 0.8, 'fov': 42}], qc={'focus': []})
shot('s27', 'bourg_nuit', 'Et depuis ce jour, elle brillait un peu plus fort', seq='S08', dur=3.2,
     act=[['maire', 'gesture', {'g': 'clap', 'at': [0, 1]}], ['boulanger', 'gesture', {'g': 'clap', 'at': [0.1, 1]}], ['facteur', 'gesture', {'g': 'cheer', 'at': [0, 1]}],
          ['lucas', 'hug', {'with': 'jo', 'at': [0.1, 1]}], ['jo', 'mood', {'m': 'happy'}], ['maire', 'look', {'to': [3, 23, 22], 'at': [0, 0.15]}], ['boulanger', 'look', {'to': [3, 23, 22], 'at': [0, 0.15]}],
          ['facteur', 'look', {'to': [3, 23, 22], 'at': [0, 0.15]}]],
     cam={'keys': [{'pos': [-3.0, 1.8, 4.5], 'look': [0.2, 2.6, -2.8], 'fov': 50}, {'pos': [-2.7, 1.7, 3.9], 'look': [0.2, 2.6, -2.8], 'fov': 48}]})
shot('s28', 'bourg_nuit', 'au-dessus du village de Mamie Jo.', seq='S08', dur=3.6,
     cam={'keys': [{'pos': [-12, 7, -24], 'look': [2, 12, 14], 'fov': 52}, {'pos': [-20, 22, -40], 'look': [3, 14, 16], 'fov': 52}]}, qc={'focus': []})

SFX = {'s01': [['foule_etonnee.mp3', 0.55, -9, 0]], 's06': [['volets_bois.mp3', 0.12, -6, -0.3]], 's10': [['riviere_pont_boucle.mp3', 0.0, -11, -0.4]], 's11': [['riviere_pont_boucle.mp3', 0.0, -20, 0]], 's12': [['aiguilles_tricot.mp3', 0.0, -12, -0.2]], 's13': [['aiguilles_tricot.mp3', 0.0, -6, 0]], 's19': [['aiguilles_tricot.mp3', 0.1, -14, 0]], 's20': [['aiguilles_tricot.mp3', 0.0, -8, -0.2]], 's21': [['aiguilles_tricot.mp3', 0.0, -11, 0.2]], 's22': [['magie_envol.mp3', 0.22, -7, 0], ['foule_etonnee.mp3', 0.5, -11, 0]], 's25': [['magie_envol.mp3', 0.05, -12, 0]], 's27': [['applaudissements_nuit.mp3', 0.0, -9, 0]]}
FOCUS = {'s03': [], 's04': ['maire'], 's10': ['lucas'], 's12': ['jo'], 's23': []}
for d in S:
    if d['id'] in SFX: d['sfx'] = SFX[d['id']]
    if d['id'] in FOCUS: d.setdefault('qc', {})['focus'] = FOCUS[d['id']]
    if d['id'] in ('s04', 's08', 's09', 's10', 's11', 's18', 's22', 's23'): d['crowd'] = False
story = {
    'title': 'La chaussette de la Lune', 'seed': 7, 'voicePlan': 'starter', 'genre': 'emotion', 'hook': 'Une chaussette GÉANTE\nau milieu du village ?!',
    'cast': cast, 'props': props, 'sets': sets, 'shots': S,
    'audio': {'music': [{'file': 'musique_conte_chaussette_lune.mp3', 'from': 's01', 'to': 's28', 'gain': -19}],
              'amb': {'bourg': {'file': 'village_matin_oiseaux.mp3', 'gain': -25}, 'reve': {'file': 'village_matin_oiseaux.mp3', 'gain': -28},
                      'souvenir': {'file': 'nuit_grillons_vent.mp3', 'gain': -27}, 'bourg_soir': {'file': 'village_matin_oiseaux.mp3', 'gain': -29},
                      'bourg_nuit': {'file': 'nuit_grillons_vent.mp3', 'gain': -25}}},
}
json.dump(story, open('story.json', 'w'), ensure_ascii=False, indent=1)
print(len(S), 'plans,', round(sum(s['dur'] for s in S), 1), 's estimés')
