// The panorama and character details use the same renderer and materials as the plaza.
export function createSky(THREE, scene) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(155, 40, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms:{night:{value:0}},
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform float night;
      varying vec3 direction;
      void main() {
        vec3 ray = normalize(direction);
        vec3 color = mix(vec3(1., .83, .59), vec3(.16, .52, .86), smoothstep(-.07, .37, ray.y));
        float sun = max(0., dot(ray, normalize(vec3(-.45,.22,1.))));
        color += vec3(1., .67, .32) * (pow(sun, 80.) * .55 + smoothstep(.998, .9983, sun) * 1.7);
        vec2 coords = vec2(atan(ray.z,ray.x),asin(clamp(ray.y,-1.,1.))) * 97.;
        float seed = fract(sin(dot(floor(coords),vec2(48.04,79.24)))*8731.51);
        float stars = smoothstep(.975,1.,seed) * (1.-smoothstep(.02,.16,length(fract(coords)-.5)));
        vec3 twilight = mix(vec3(.08,.13,.28),vec3(.004,.009,.045),smoothstep(-.14,.38,ray.y));
        twilight += vec3(.65,.87,1.) * (stars+smoothstep(.9983,.9986,sun)+.26*pow(sun,65.));
        color = mix(color,twilight,night);
        gl_FragColor = vec4(color, 1.);
        #include <colorspace_fragment>
      }`
  }));
  sky.renderOrder = -1;
  scene.add(sky);
  // Layered basalt ridges, with a different silhouette on each side of the city.
  for (let row = 0; row < 2; row++) {
    const positions = [], indices = [];
    const n = 156, radius = 79 - row * 17;
    for (let i = 0; i <= n; i++) {
      const angle = 2 * Math.PI * i / n;
      const x = Math.sin(angle) * radius, z = Math.cos(angle) * radius;
      const y = 10 - row * 4 + 3 * Math.cos(angle * 4 + row) +
        1.6 * Math.sin(angle * 9 - row) + Math.sin(angle * 23);
      positions.push(x, -2, z, x, y, z);
      const k = i * 2;
      if (i < n) indices.push(k, k+1, k+2, k+1, k+3, k+2);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    const ridge=new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
      color: row ? 0x739b8a : 0x95acac, side: THREE.DoubleSide
    }));
    ridge.name='ridge';ridge.userData.day=ridge.material.color.getHex();
    scene.add(ridge);
  }
  return sky;
}

export function createStars(THREE, scene, count) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? .22 : .45, a = i * Math.PI / 5;
    const x = r * Math.sin(a), y = r * Math.cos(a);
    if (i) shape.lineTo(x, y);
    else shape.moveTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: .08, bevelSize: .036, bevelThickness: .04, bevelSegments: 2
  });
  const gold = new THREE.MeshStandardMaterial({color:0xffbb18, emissive:0xf17504, metalness:.28, roughness:.28});
  const rim = new THREE.TorusGeometry(.61, .022, 8, 40);
  return Array.from({length: count}, (_, i) => {
    const star = new THREE.Group();
    star.add(new THREE.Mesh(geo, gold), new THREE.Mesh(rim, gold));
    star.position.set(i % 2 ? .72 : -.72, 1.1, 15.5 + 3 * i);
    scene.add(star);
    return star;
  });
}

export function dressExplorer(THREE, rig, { box, material, addMesh }) {
  const hair = material(0x201d26), leather = material(0x203445), brass = material(0xe2aa51);
  const sphere = new THREE.SphereGeometry(1, 16, 12);
  const oval = (mat,x,y,z,w,h,d) => addMesh(rig,sphere,mat,[x,y,z],[w,h,d]);
  oval(hair,0,2.17,-.04,.31,.205,.29);
  oval(hair,0,2.05,-.135,.285,.229,.18);
  for (let i = 0; i < 6; i++) {
    oval(hair, -.20 + .078*i, 2.20 + .035*Math.cos(i), .135, .108, .093, .102);
  }
  for (const side of [-1,1]) {
    oval(material(0xb97755), side*.27,2.01,0,.052,.079,.041);
    oval(hair,side*.108,2.04,.258,.022,.033,.015);
    addMesh(rig,new THREE.TorusGeometry(.089,.013,8,24),hair,[side*.11,2.04,.277],[1.09,.83,1]);
    box(rig,side*.21,2.054,.156,.018,.024,.26,hair);
    box(rig,side*.207,1.54,-.083,.063,.32,.39,leather);
  }
  box(rig,0,2.04,.275,.05,.023,.02,hair);
  oval(leather,0,1.30,-.23,.302,.393,.163);
  box(rig,0,1.20,-.35,.39,.21,.071,leather);
  box(rig,0,1.315,-.385,.4,.018,.024,brass);
  box(rig,0,1.51,-.367,.107,.086,.019,brass);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1,32),
    new THREE.MeshBasicMaterial({color:0x182a38, transparent:true, opacity:.21, depthWrite:false}));
  shadow.rotation.x = -Math.PI/2;
  shadow.position.y = .08;
  shadow.scale.set(.48,.32,1);
  rig.parent.add(shadow);
}

export function detailPavilion(THREE, group, index, {box, cylinder, material, addMesh}) {
  const ink = material(0x233c46), rail = material(0xd7a958, .42, .2);
  const glass = material(0x46737c, .32), ivory = material(0xffedc9);
  for (const side of [-1,1]) {
    const x = 1.56*side;
    box(group,x,1.52,1.61,.96,1.29,.09,ink);
    box(group,x,1.52,1.667,.8,1.14,.033,glass);
    box(group,x,1.52,1.698,.045,1.16,.042,rail);
    box(group,x,1.57,1.698,.84,.052,.042,rail);
    box(group,x,.844,1.68,1.16,.10,.24,ivory);
    box(group,side*2.225,1.53,1.63,.16,2.25,.19,ivory);
    cylinder(group,side*.83,.51,1.65,.21,.25,.26,rail,12);
  }
  box(group,0,2.84,0,5.36,.14,3.82,ink);
  box(group,0,2.94,0,5.42,.07,3.88,rail);
  for (let i=0;i<3;i++) box(group,0,.05+i*.104,4.36-i*.38,2.72-i*.18,.13,.42,ivory);
  if (index === 1 || index === 2) {
    cylinder(group,0,3.08,0,1.67,1.75,.24,ink,32);
    addMesh(group,new THREE.SphereGeometry(1.6,32,12,0,Math.PI*2,0,Math.PI/2),
      material(0x28796f,.44,.18),[0,3.18,0],[1,.81,1]);
    cylinder(group,0,4.61,0,.025,.13,.6,rail,16);
  } else if (index === 3 || index === 6) {
    for (let i=0;i<3;i++) {
      const torus = addMesh(group,new THREE.TorusGeometry(.85,.037,8,48),rail,[0,3.92,0]);
      torus.rotation.set(.9,i*Math.PI/3,.4);
    }
    addMesh(group,new THREE.IcosahedronGeometry(.4,1),glass,[0,3.92,0]);
  } else {
    const tiles = material(index===4 ? 0x91543d : 0xad5d40);
    for (let i=0;i<3;i++) {
      const roof = addMesh(group,new THREE.CylinderGeometry(2.48-i*1.04,3.62-i*1.04,.46,4),
        tiles,[0,3.16+.43*i,0],[1,1,.73]);
      roof.geometry.rotateY(Math.PI/4);
    }
    cylinder(group,0,4.48,0,.04,.16,.56,rail,12);
  }
}
