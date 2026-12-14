const T = window.THREE;
const size = 440;
const columns = 13;
const walkFrames = 48;
const castFrames = 18;
const settleFrames = 12;
const tau = Math.PI * 2;
const vec = (x, y, z) => new T.Vector3(x, y, z);
const clamp = (x, min = 0, max = 1) => Math.max(min, Math.min(max, x));
const mix = (a, b, p) => a + (b - a) * p;
const ease = p => p * p * (3 - 2 * p);

function randomSource(seed) {
    return () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
    };
}

const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
renderer.setSize(size, size);
renderer.setClearColor(0, 0);
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.10;
const scene = new T.Scene();
const camera = new T.OrthographicCamera(-2.72, 2.72, 2.72, -2.72, .1, 60);
camera.position.set(3.5, 3.49, 16.6);
camera.lookAt(-.10, 2.33, 0);
camera.updateMatrixWorld();

function environment() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const g = canvas.getContext('2d');
    const back = g.createLinearGradient(0, 0, 0, 128);
    back.addColorStop(0, '#a5acac');
    back.addColorStop(.35, '#4e5c66');
    back.addColorStop(.58, '#2a3634');
    back.addColorStop(1, '#181e1e');
    g.fillStyle = back;
    g.fillRect(0, 0, 256, 128);
    g.fillStyle = '#eedfc1';
    g.fillRect(41, 23, 31, 36);
    g.fillStyle = '#cce9fb';
    g.fillRect(153, 30, 24, 50);
    g.fillStyle = '#82c4bc';
    g.fillRect(208, 45, 9, 56);
    const texture = new T.CanvasTexture(canvas);
    texture.colorSpace = T.SRGBColorSpace;
    texture.mapping = T.EquirectangularReflectionMapping;
    const pmrem = new T.PMREMGenerator(renderer);
    scene.environment = pmrem.fromEquirectangular(texture).texture;
    texture.dispose();
    pmrem.dispose();
}
environment();

function key(color, strength, x, y, z) {
    const light = new T.DirectionalLight(color, strength);
    light.position.set(x, y, z);
    scene.add(light);
}
scene.add(new T.HemisphereLight(0xb2d3e5, 0x283a23, 1.48));
key(0xffe1b4, 2.9, -4, 8, 7);
key(0x9bd9ff, 2.5, 5, 5, -5);
key(0x92ffc6, .95, -5, 1, 3);
const spellLight = new T.PointLight(0x70ff80, 0, 4.8, 2);
scene.add(spellLight);

function grain(kind) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const g = canvas.getContext('2d');
    const bitmap = g.createImageData(128, 128);
    const random = randomSource(kind === 'cloth' ? 155 : 81);
    for (let y = 0; y < 128; y++) {
        for (let x = 0; x < 128; x++) {
            const weave = kind === 'cloth' ? 17 * Math.cos(x * 1.7) * Math.cos(y * 1.7) : 0;
            const value = 170 + weave + (random() - .49) * (kind === 'cloth' ? 48 : 24);
            const position = (y * 128 + x) * 4;
            bitmap.data.set([value, value, value, 255], position);
        }
    }
    g.putImageData(bitmap, 0, 0);
    if (kind === 'metal') {
        for (let i = 0; i < 120; i++) {
            const x = random() * 128, y = random() * 128;
            g.strokeStyle = i % 4 ? 'rgba(40,42,47,.22)' : 'rgba(251,244,221,.26)';
            g.beginPath();
            g.moveTo(x, y);
            g.lineTo(x + 2 + random() * 14, y + random() * 3);
            g.stroke();
        }
    }
    const texture = new T.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    return texture;
}
const fabricGrain = grain('cloth'), metalGrain = grain('metal');
const loader = new T.TextureLoader();
const photo = await Promise.all([
    loader.loadAsync('costume-front.jpg'),
    loader.loadAsync('costume-profile.jpg'),
    loader.loadAsync('costume-armor.jpg')
]);
for (const texture of photo) {
    texture.colorSpace = T.SRGBColorSpace;
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
}

function weave(texture, x, y, size) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const g = canvas.getContext('2d');
    g.drawImage(texture.image, x, y, size, size, 0, 0, 128, 128);
    const map = new T.CanvasTexture(canvas);
    map.wrapS = map.wrapT = T.MirroredRepeatWrapping;
    map.repeat.set(3, 4);
    return map;
}
const hoodyWeave = weave(photo[1], 473, 179, 79);
const cloth = color => new T.MeshStandardMaterial({
    color, roughness: .92, metalness: .02, bumpMap: hoodyWeave, bumpScale: .073,
    roughnessMap: fabricGrain, side: T.DoubleSide
});
const metal = (color, roughness = .34) => new T.MeshStandardMaterial({
    color, metalness: .85, roughness, roughnessMap: metalGrain, bumpMap: metalGrain, bumpScale: .018,
    envMapIntensity: .86
});
const olive = cloth(0x223b31), forest = cloth(0x0e3929), capeCloth = cloth(0x154132);
const seam = cloth(0x405b45), lining = cloth(0x101b17), leather = cloth(0x202321);
const silver = metal(0x9ea3a0, .43), bright = metal(0xb6bcb7, .37), dark = metal(0x394342, .65);
const middle = metal(0x64706c, .53), iron = metal(0x252b29, .66), brass = metal(0x8b8367, .49);
const black = new T.MeshStandardMaterial({ color: 0x080b10, roughness: .94 });

function group(parent, x = 0, y = 0, z = 0) {
    const object = new T.Group();
    object.position.set(x, y, z);
    parent.add(object);
    return object;
}
function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
    const obj = new T.Mesh(geometry, material);
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
}
const sphere = new T.SphereGeometry(1, 20, 14);

function oval(parent, x, y, z, sx, sy, sz, material) {
    const obj = mesh(parent, sphere, material, x, y, z);
    obj.scale.set(sx, sy, sz);
    return obj;
}
function plate(parent, coords, depth, material, z = 0, bevel = .024) {
    const shape = new T.Shape();
    coords.forEach(([x, y], i) => i ? shape.lineTo(x, y) : shape.moveTo(x, y));
    shape.closePath();
    return mesh(parent, new T.ExtrudeGeometry(shape, {
        depth, bevelEnabled: bevel > 0, steps: 1, bevelSegments: 2, bevelThickness: bevel, bevelSize: bevel, curveSegments: 3
    }), material, 0, 0, z);
}
function tube(parent, points, radius, material, segments = 14) {
    const curve = new T.CatmullRomCurve3(points.map(p => vec(...p)));
    return mesh(parent, new T.TubeGeometry(curve, segments, radius, 6, false), material);
}
function rivet(parent, x, y, z, radius = .023, material = brass) {
    oval(parent, x, y, z, radius, radius, radius * .52, material);
}
function photoMesh(parent, texture, rows, tint) {
    const vertices = [], uvs = [], indices = [];
    const columns = 12;
    rows.forEach(([y,left,right,z,crown,photoY,photoLeft,photoRight], row) => {
        for (let i=0;i<=columns;i++) {
            const t = i/columns;
            vertices.push(mix(left,right,t), y, z + Math.sin(t*Math.PI)*crown);
            uvs.push(mix(photoLeft,photoRight,t)/texture.image.width, 1-photoY/texture.image.height);
            if (row && i) {
                const n = row*(columns+1)+i, p = n-columns-1;
                indices.push(p-1,n-1,p,p,n-1,n);
            }
        }
    });
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(vertices,3));
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs,2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const skin = new T.MeshBasicMaterial({map:texture,color:tint,side:T.DoubleSide,toneMapped:false});
    return mesh(parent,geometry,skin);
}
function ringMesh(parent, rings, material, sides = 36) {
    const vertices = [], uvs = [], indices = [];
    for (let j = 0; j < rings.length; j++) {
        const [y, rx, rz, offset] = rings[j];
        for (let i = 0; i <= sides; i++) {
            const a = tau * i / sides;
            vertices.push(rx * Math.sin(a), y, (offset || 0) + rz * Math.cos(a));
            uvs.push(i / sides * 2, j / (rings.length - 1));
            if (j && i) {
                const n = j * (sides + 1) + i, p = n - sides - 1;
                indices.push(p - 1, p, n - 1, n - 1, p, n);
            }
        }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const item = mesh(parent, geometry, material);
    // Circular sequences are sampled clockwise when viewed from the top.
    item.material.side = T.DoubleSide;
    return item;
}

const figure = group(scene);
const hips = group(figure);
const torso = group(hips);
ringMesh(torso, [
    [-.15, .43, .29, -.035], [.10, .50, .31, -.02], [.34, .50, .32, -.01],
    [.76, .60, .43, .005], [1.14, .72, .43, .008], [1.37, .68, .39, -.02],
    [1.56, .38, .30, -.04], [1.59, .23, .22, -.02]
], olive);
ringMesh(torso, [[.10, .515, .323, -.01], [.21, .521, .323, -.01], [.32, .52, .321, -.01]], leather);
ringMesh(torso, [[.11, .522, .326], [.135, .522, .326]], brass);
ringMesh(torso, [[.29, .522, .329], [.315, .522, .329]], iron);
plate(torso, [[-.19,.105],[.19,.105],[.205,.33],[-.205,.33]], .04, dark, .317);
plate(torso, [[-.126,.15],[.126,.15],[.13,.285],[-.13,.285]], .033, silver, .36, .018);
plate(torso, [[-.085,.171],[.09,.171],[.072,.272],[-.095,.253]], .013, iron, .398, .006);

for (const side of [-1, 1]) {
    const clasp = group(torso, side * .44, 1.31, .414);
    oval(clasp, 0, 0, 0, .141, .141, .046, iron);
    mesh(clasp, new T.TorusGeometry(.123,.020,9,28), silver, 0, 0, .035);
    oval(clasp, 0, 0, .044, .097, .097, .031, middle);
    for (let i=0;i<6;i++) {
        const angle = i*tau/6;
        tube(clasp, [[0,0,.078],[Math.cos(angle)*.083,Math.sin(angle)*.083,.071]], .009, bright, 4);
    }
}
photoMesh(torso,photo[0],[
    [1.29,-.361,.361,.381,.083,929,277,746],
    [1.13,-.427,.427,.383,.080,970,276,754],
    [.93,-.412,.412,.381,.073,1044,277,754],
    [.70,-.380,.380,.364,.072,1142,289,755],
    [.49,-.343,.343,.327,.077,1243,302,747],
    [.32,-.333,.333,.309,.066,1311,312,739]
],0xb6c7b9);
for (let i=0;i<13;i++) {
    const x=(i-6)*.061;
    const y=1.26-(1-(x/.37)**2)*.087;
    const link=mesh(torso,new T.TorusGeometry(.029,.0052,6,16),i%3===0?bright:silver,x,y,.479);
    link.scale.x=1.37;
    link.rotation.x=(i%2 ? .82 : -.17);
}
tube(torso, [[-.53,1.39,.26],[-.32,1.49,.38],[0,1.37,.41],[.34,1.46,.37],[.54,1.4,.22]], .103, forest, 30);
tube(torso, [[-.52,1.43,.26],[-.33,1.45,.43],[0,1.27,.498],[.35,1.40,.39],[.59,1.44,.13]], .064, forest, 30);
tube(torso, [[-.48,1.40,.302],[-.29,1.38,.46],[0,1.29,.493],[.31,1.36,.400],[.55,1.43,.192]], .011, seam, 30);

const head = group(torso, 0, 1.78, .015);
oval(head, 0, .062, -.08, .303, .412, .263, black);
function hoodPoint(phi, depth) {
    const draw = Math.sin(Math.PI * depth / 2);
    const close = Math.max(.05, Math.cos(draw * 1.535));
    const co = Math.cos(phi);
    const top = Math.sign(co) * Math.pow(Math.abs(co), .69);
    const folding = Math.sin(phi*7.0+depth*6)*.012*Math.sin(depth*Math.PI);
    return [
        Math.sin(phi) * (.393 + .061 * Math.sin(depth * Math.PI) + folding) * close,
        .065 + .527 * top * close + .147 * Math.sin(Math.PI * depth) + folding,
        .246 - depth * .738 + .101 * co - .043 * Math.cos(phi * 3) * Math.sin(depth * Math.PI)
    ];
}
function surface(parent, col, rows, material, position) {
    const vertices = [], uvs = [], indices = [];
    for (let y = 0; y <= rows; y++) {
        for (let x = 0; x <= col; x++) {
            vertices.push(...position(x / col, y / rows));
            uvs.push(x / col, y / rows);
            if (x && y) {
                const n = y * (col + 1) + x, p = n - col - 1;
                indices.push(p - 1, n - 1, p, p, n - 1, n);
            }
        }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return mesh(parent, geometry, material);
}
surface(head, 56, 19, forest, (u,v) => hoodPoint(u * tau, v));
const hoodRim = Array.from({length: 48}, (_,n) => hoodPoint(tau*n/47, .025));
tube(head, hoodRim, .012, forest, 52);
tube(head, hoodRim.map(([x,y,z]) => [x * .946, y * .957, z - .013]), .017, lining, 48);

photoMesh(head,photo[0],[
    [.555,-.072,.070,.299,.022,137,477,563],
    [.522,-.165,.179,.304,.030,151,429,610],
    [.485,-.225,.229,.308,.032,176,403,633],
    [.427,-.287,.281,.310,.024,218,370,661]
],0xbfcbc2);
photoMesh(head,photo[0],[
    [.430,-.295,-.072,.323,.013,220,369,485],
    [.341,-.342,-.190,.322,.020,277,344,399],
    [.227,-.372,-.228,.308,.025,356,319,367],
    [.102,-.398,-.247,.301,.020,443,297,339],
    [-.027,-.410,-.232,.292,.022,520,270,346],
    [-.173,-.444,-.215,.267,.016,606,225,325],
    [-.283,-.471,-.190,.265,.014,654,177,321],
    [-.372,-.449,-.124,.250,.011,690,187,366]
],0xb7c6bc);
photoMesh(head,photo[0],[
    [.430,.075,.295,.323,.013,220,559,664],
    [.341,.188,.342,.322,.020,277,611,700],
    [.227,.222,.373,.308,.025,356,655,725],
    [.102,.254,.399,.301,.020,443,690,751],
    [-.027,.249,.420,.292,.022,520,718,784],
    [-.173,.214,.452,.267,.016,606,750,844],
    [-.283,.178,.471,.265,.014,654,720,893],
    [-.372,.123,.451,.249,.011,697,687,853]
],0xbfcbc2);

// Use the actual surfaces from the reference photographs as texture patches on the
// articulated mesh. Only the costume geometry is rendered to the transparent atlas.
plate(head, [[-.239,.244],[-.171,.398],[-.044,.434],[.134,.404],[.244,.278],[.273,.165],
    [.225,-.150],[.148,-.291],[.046,-.355],[-.09,-.340],[-.201,-.262],[-.264,-.083]], .065, iron, .192, .027);
photoMesh(head,photo[0],[
    [.422,-.053,.059,.271,.071,258,472,547],
    [.391,-.153,.178,.274,.084,281,404,605],
    [.323,-.212,.220,.284,.091,331,366,641],
    [.240,-.249,.246,.288,.095,386,344,657],
    [.146,-.268,.266,.287,.101,449,334,670],
    [.058,-.254,.264,.286,.116,506,340,669],
    [-.023,-.222,.236,.289,.137,555,357,652],
    [-.111,-.213,.212,.284,.116,614,364,638],
    [-.190,-.204,.198,.277,.113,666,372,630],
    [-.259,-.155,.159,.270,.103,708,397,602],
    [-.312,-.105,.107,.268,.087,731,437,566]
],0xd8dcd8);

const cape = surface(torso, 40, 38, capeCloth, () => [0,0,0]);
const skirts = [-1,1].map(() => surface(hips, 14, 16, forest, () => [0,0,0]));
function reshape(object, cols, rows, position) {
    const points = object.geometry.attributes.position;
    for (let y = 0; y <= rows; y++) {
        for (let x = 0; x <= cols; x++) points.setXYZ(y*(cols+1)+x, ...position(x/cols, y/rows));
    }
    points.needsUpdate = true;
    object.geometry.computeVertexNormals();
    object.geometry.computeBoundingSphere();
}

function piece(parent, rings, material) {
    const item = group(parent);
    ringMesh(item, rings, material, 22);
    return item;
}
function setBone(bone, start, end, defaultLength) {
    bone.position.copy(start);
    const direction = end.clone().sub(start);
    bone.scale.set(1, direction.length() / defaultLength, 1);
    bone.quaternion.setFromUnitVectors(vec(0,-1,0), direction.normalize());
}

function makeLeg(side) {
    const upper = piece(figure, [[-1,.14,.16],[ -.84,.195,.195],[ -.43,.248,.220],[-.12,.248,.21],[.08,.24,.19]], olive);
    tube(upper,[[-.19,-.19,.129],[-.215,-.49,.154],[-.165,-.80,.140]],.009,forest);
    const lower = piece(figure, [[-.98,.111,.133],[-.88,.130,.151],[-.45,.177,.173],[-.12,.174,.156],[.07,.152,.158]], leather);
    const guard = [[-.155,-.024],[.0,.073],[.163,-.011],[.167,-.32],[.125,-.77],
        [.087,-.91],[-.106,-.936],[-.133,-.71],[-.170,-.248]];
    plate(lower, guard, .035, dark, .123, .019);
    photoMesh(lower,photo[2],[
        [.119,-.066,.103,.169,.049,869,606,651],
        [.039,-.132,.132,.174,.061,883,594,658],
        [-.116,-.163,.148,.174,.066,922,590,674],
        [-.269,-.159,.147,.159,.057,964,585,674],
        [-.446,-.145,.127,.147,.057,1008,603,678],
        [-.655,-.112,.102,.141,.055,1063,617,680],
        [-.793,-.103,.085,.125,.057,1100,623,680],
        [-.925,-.093,.093,.114,.070,1138,621,691]
    ],0xced2c9);
    for (const i of [-1,1]) {
        rivet(lower, i*.138,-.089,.199,.010,bright);
        rivet(lower, i*.100,-.741,.167,.012,bright);
    }
    const foot = group(figure);
    oval(foot, 0,-.068,.080,.159,.077,.283,black);
    oval(foot, 0,.018,-.019,.147,.129,.181,leather);
    const toe = ringMesh(foot,[[-.084,.155,.285,.073],[-.058,.158,.287,.082],[.002,.151,.260,.089],
        [.055,.133,.219,.110],[.084,.091,.143,.112],[.103,.049,.089,.105]], dark);
    toe.rotation.y = side * .05;
    tube(foot,[[-.129,.058,.210],[-.059,.095,.194],[.029,.093,.192],[.128,.054,.214]],.010,middle,12);
    tube(foot,[[-.131,.034,.257],[-.059,.057,.254],[.060,.059,.260],[.132,.021,.254]],.008,iron,12);
    return { upper, lower, foot };
}

function makeArm(parent, side) {
    const upper = piece(parent, [[-.79,.12,.13],[-.64,.150,.151],[-.27,.208,.179],[.01,.203,.198],[.08,.164,.168]], leather);
    const shoulder = oval(upper, side * .014,-.116,-.025,.221,.244,.231,leather);
    shoulder.rotation.z = side * -.12;
    photoMesh(upper,photo[1],[
        [.139,-.057,.105,.121,.056,404,561,637],
        [.077,-.133,.171,.151,.067,430,554,670],
        [-.056,-.204,.220,.157,.069,467,565,708],
        [-.189,-.184,.206,.147,.072,510,564,697],
        [-.292,-.153,.154,.132,.085,548,574,706],
        [-.458,-.138,.135,.117,.068,603,594,705],
        [-.555,-.132,.137,.108,.064,634,590,711],
        [-.692,-.110,.102,.105,.063,681,609,714]
    ],0xc3c3ba);
    for (let i=0;i<4;i++) {
        const y = -.35-i*.072;
        tube(upper,[[-.157,y,.12],[-.105,y-.03,.169],[.098,y-.018,.177],[.151,y,.122]],.006,middle,10);
    }
    const lower = piece(parent, [[-.70,.092,.098],[-.55,.106,.122],[-.26,.151,.147],[-.03,.138,.143],[.028,.109,.117]], iron);
    plate(lower,[[-.098,.005],[.101,.026],[.147,-.13],[.115,-.495],[.094,-.683],[-.105,-.687],[-.135,-.42],[-.145,-.12]],
        .027,dark,.103,.016);
    photoMesh(lower,photo[1],[
        [-.026,-.095,.107,.122,.045,725,639,717],
        [-.109,-.121,.130,.123,.049,754,626,726],
        [-.304,-.129,.118,.118,.049,808,617,711],
        [-.491,-.113,.103,.106,.046,866,606,692],
        [-.600,-.092,.089,.103,.047,910,601,674],
        [-.673,-.075,.075,.095,.043,929,605,650]
    ],0xbcc5bf);
    const hand = group(parent);
    oval(hand,0,-.098,0,.123,.151,.067,leather);
    plate(hand,[[-.085,-.043],[.071,-.045],[.102,-.189],[.053,-.218],[-.083,-.182]],.029,middle,.044,.014);
    const fingers = [];
    for (let i = 0; i < 4; i++) {
        const root = group(hand, -.086+i*.054,-.197,.002);
        const length = [.112,.146,.158,.128][i];
        const tips = group(root,0,-length*.48,0);
        oval(root,0,-length*.20,0,.027,length*.29,.029,iron);
        oval(root,0,-length*.15,.018,.022,length*.21,.018,silver);
        oval(tips,0,-length*.29,.009,.022,length*.38,.023,middle);
        oval(tips,0,-length*.20,.024,.017,length*.21,.013,silver);
        fingers.push({ root, tips });
    }
    const thumb = group(hand,side*.095,-.082,.015);
    thumb.rotation.z = side*.79;
    oval(thumb,0,-.043,0,.035,.068,.035,dark);
    oval(thumb,0,-.087,.015,.027,.053,.027,middle);
    return { upper, lower, hand, fingers };
}

const legs = [-1,1].map(makeLeg), arms = [-1,1].map(side => makeArm(torso,side));
const ground = vec(0,0,0), eyePoint = vec(-.04,.14,.44);
const bootPoints = [vec(0,0,0), vec(0,0,0)];
const wristPoint = vec(0,-.13,-.043);

function pose(walk, phase, charge) {
    const angle = phase * tau;
    const sway = Math.sin(angle);
    const pulse = Math.cos(angle * 2);
    figure.rotation.y = -.65 + charge * .31 + walk * sway * .029;
    hips.position.y = 2.038 + (walk * (-.087 - .047 * pulse)) - .060 * charge;
    hips.position.x = sway * walk * .035;
    torso.rotation.set(walk*(.074 + .016*pulse) - charge*.058, walk*.102*sway - charge*.134, -walk*.023*sway - charge*.056);
    head.rotation.set(.009 - walk*.022*pulse - charge*.064, .20 - charge*.14-walk*.035*sway, .019*walk*sway);

    for (let i = 0; i < 2; i++) {
        const side = i*2-1;
        const t = (phase + i*.5 + 1) % 1;
        const stance = .64;
        const swingProgress = clamp((t-stance)/(1-stance));
        const stride = t < stance ? mix(.81,-.81,t/stance) : mix(-.81,.81,ease(swingProgress));
        const lift = t < stance ? 0 : Math.sin(swingProgress*Math.PI)*.34;
        let ankleY = .149 + lift * walk;
        let footTilt = 0;
        if(t < .12) footTilt = -.26*(1-t/.12);
        else if(t > .49 && t < stance) footTilt = .57*ease((t-.49)/(stance-.49));
        else if(t >= stance) footTilt = mix(.58,-.26,ease(swingProgress));
        ankleY += walk * Math.max(0,Math.sin(footTilt))*.16;
        const footZ = walk*stride + (1-walk)*(-side*.32 + charge*(i===0?.04:-.02));
        const ankle = vec(side*(.294 + charge*.060), ankleY, footZ);
        const hip = vec(side*.296 + hips.position.x,hips.position.y,0);
        const span = ankle.clone().sub(hip);
        const dist = span.length();
        const forward = vec(0,span.z,-span.y).normalize();
        const knee = hip.clone().addScaledVector(span,.49)
            .addScaledVector(forward,Math.sqrt(Math.max(.028,.975*.975-dist*dist*.24)));
        setBone(legs[i].upper,hip,knee,.99);
        setBone(legs[i].lower,knee,ankle,.99);
        legs[i].foot.position.copy(ankle);
        legs[i].foot.rotation.set(walk*footTilt, side*(.065+charge*.08), side*.026);
        bootPoints[i].set(ankle.x,0,ankle.z+.16);

        const armSwing = side * sway * walk;
        const cast = i===0?charge:0;
        const shoulder = vec(side*.66,1.378,-.010);
        const elbow = vec(side*mix(.79,.94,cast),mix(.675,1.126,cast),mix(armSwing*.36-.089,.49,cast));
        const wrist = vec(side*mix(.78,1.0,cast),mix(.139,1.235,cast),mix(armSwing*.66+.016,1.116,cast));
        setBone(arms[i].upper,shoulder,elbow,.77);
        setBone(arms[i].lower,elbow,wrist,.68);
        arms[i].hand.position.copy(wrist);
        arms[i].hand.rotation.set(mix(.06+.33*armSwing,-2.87,cast),cast*2.94,side*.085-cast*.26);
        for (let f=0;f<4;f++) {
            arms[i].fingers[f].root.rotation.x = mix(.67,-.08,cast);
            arms[i].fingers[f].root.rotation.z = (f-1.5)*.085*cast;
            arms[i].fingers[f].tips.rotation.x = mix(.67,.08,cast);
        }
    }

    reshape(cape,40,38,(u,v) => {
        const side = 2*u-1;
        const wave = Math.sin(side*11.5+v*4.2-angle*walk-.96);
        const fine = Math.sin(side*27-v*10+angle*.7);
        const hem = .29*Math.pow(Math.abs(side),2) + .10*Math.cos(side*8+angle*walk);
        const width = .65 + v*.70 + charge*.13*v;
        return [
            side*width + v*v*(.2+.18*walk*Math.sin(angle-1) + .15*charge) + v*.08*wave,
            1.51-v*(3.18-hem)+.17*Math.pow(v,2)*wave + charge*.15*v,
            -.24-.27*v-.24*(1-side*side)-(.048+.13*v)*wave - .036*v*fine - (walk*.42+charge*.58)*v*v
        ];
    });
    for (let i=0;i<2;i++) {
        const side=i*2-1;
        reshape(skirts[i],14,16,(u,v) => {
            const pleat = Math.sin(u*12.4+v*3.8-side*angle*walk);
            const flare = walk*Math.max(0,side*sway)*.24+charge*.075;
            return [side*(.023+u*(.53+v*.118)+v*.043), .17-v*(1.19-u*.29)+.062*pleat*v,
                .312-.10*u+.073*pleat*v+v*flare+v*.138];
        });
    }
    figure.updateMatrixWorld(true);
    spellLight.position.copy(arms[0].hand.localToWorld(wristPoint.clone())).add(vec(-.30,.17,.36));
    spellLight.intensity = charge*charge*5.3;
}

function screenPoint(point) {
    const screen = point.clone().project(camera);
    return [(screen.x*.5+.5)*size, (.5-screen.y*.5)*size];
}

async function renderAtlas() {
    const atlas = document.createElement('canvas');
    const total = walkFrames+castFrames+settleFrames;
    const rows = Math.ceil(total/columns);
    atlas.width = columns*size;
    atlas.height = rows*size;
    const pixels = atlas.getContext('2d');
    const coordinates = [];
    for (let frame=0;frame<total;frame++) {
        const isWalk = frame<walkFrames;
        const isSettle = frame>=walkFrames+castFrames;
        const settle = isSettle ? (frame-walkFrames-castFrames)/(settleFrames-1) : 0;
        const phase = isWalk ? frame/walkFrames : isSettle ? settle*.21 : 0;
        const cast = isWalk || isSettle ? 0 : (frame-walkFrames)/(castFrames-1);
        pose(isWalk?1:isSettle?1-ease(settle):0,phase,cast);
        renderer.render(scene,camera);
        pixels.drawImage(renderer.domElement,(frame%columns)*size,Math.floor(frame/columns)*size);
        const values = [
            ...screenPoint(ground),
            ...screenPoint(arms[0].hand.localToWorld(wristPoint.clone())),
            ...screenPoint(head.localToWorld(eyePoint.clone())),
            ...screenPoint(figure.localToWorld(bootPoints[0].clone())),
            ...screenPoint(figure.localToWorld(bootPoints[1].clone()))
        ];
        coordinates.push(values.map(n=>n.toFixed(3)).join(','));
    }
    const png = await new Promise(resolve => atlas.toBlob(resolve,'image/png'));
    await fetch('/atlas.png',{method:'POST',body:png});
    await fetch('/frames.csv',{method:'POST',body:coordinates.join('\n')});
    document.title = 'Atlas rendered';
}

renderAtlas().catch(error => {
    document.body.textContent = String(error.stack || error);
    fetch('/error',{method:'POST',body:String(error.stack || error)}).catch(()=>{});
});
