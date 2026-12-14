const size = 440, columns = 13, walks = 48, casts = 18, settles = 12, breeze = 39, recoils = 13;
const floor = { x: 220, y: 405 };
const tau = 2 * Math.PI;
const point = (x, y) => ({x,y});
const clamp = (t) => Math.max(0, Math.min(1,t));
const smooth = (t) => t*t*(3-2*t);
const tween = (a,b,t) => a + (b-a)*t;
const mod = (t) => (t % 1 + 1) % 1;
const points = (xy) => xy.map(([x,y])=>point(x,y));

function image(url) {
    return new Promise((resolve,reject)=>{
        const asset=new Image();
        asset.onload=()=>resolve(asset);
        asset.onerror=()=>reject(new Error('Could not load '+url));
        asset.src=url;
    });
}

function cut(g, source, vertices, a, b, start, end, width) {
    const sx=b.x-a.x, sy=b.y-a.y, dx=end.x-start.x, dy=end.y-start.y;
    const s=Math.hypot(sx,sy), d=Math.hypot(dx,dy);
    g.save();
    g.translate(start.x,start.y);
    g.rotate(Math.atan2(dy,dx));
    g.scale(d/s,width);
    g.rotate(-Math.atan2(sy,sx));
    g.translate(-a.x,-a.y);
    outline(g,vertices);
    g.clip();
    g.drawImage(source,0,0);
    g.restore();
}

function outline(g, vertices) {
    g.beginPath();
    vertices.forEach((p,i)=>i ? g.lineTo(p.x,p.y) : g.moveTo(p.x,p.y));
    g.closePath();
}

function attached(g, source, shape, anchor, destination, scale, angle, sx=1) {
    const end=point(destination.x-Math.sin(angle)*100*scale,destination.y+Math.cos(angle)*100*scale);
    g.save();
    g.translate(destination.x,destination.y);
    g.scale(sx,1);
    g.translate(-destination.x,-destination.y);
    cut(g,source,shape,anchor,point(anchor.x,anchor.y+100),destination,end,scale);
    g.restore();
}

function softShadow(g,x,y,rx,ry,opacity) {
    g.save();
    g.translate(x,y);
    g.scale(rx,ry);
    const shade=g.createRadialGradient(0,0,.11,0,0,1);
    shade.addColorStop(0,'rgba(10,17,14,'+opacity+')');
    shade.addColorStop(1,'rgba(10,17,14,0)');
    g.fillStyle=shade;
    g.fillRect(-1,-1,2,2);
    g.restore();
}

function triangle(g,img,source,target) {
    const [s0,s1,s2]=source, [t0,t1,t2]=target;
    const sx1=s1.x-s0.x,sy1=s1.y-s0.y,sx2=s2.x-s0.x,sy2=s2.y-s0.y;
    const dx1=t1.x-t0.x,dy1=t1.y-t0.y,dx2=t2.x-t0.x,dy2=t2.y-t0.y;
    const determinant=sx1*sy2-sx2*sy1;
    const a=(dx1*sy2-dx2*sy1)/determinant,b=(dy1*sy2-dy2*sy1)/determinant;
    const c=(dx2*sx1-dx1*sx2)/determinant,d=(dy2*sx1-dy1*sx2)/determinant;
    const center=point((t0.x+t1.x+t2.x)/3,(t0.y+t1.y+t2.y)/3);
    g.save();
    outline(g,target.map(p=>{
        const distance=Math.hypot(p.x-center.x,p.y-center.y);
        const stretch=1+(distance>0?.64/distance:0);
        return point(center.x+(p.x-center.x)*stretch,center.y+(p.y-center.y)*stretch);
    }));
    g.clip();
    g.transform(a,b,c,d,t0.x-a*s0.x-c*s0.y,t0.y-b*s0.x-d*s0.y);
    g.drawImage(img,0,0);
    g.restore();
}

function drape(g, armor, root, t, effort, cast, recoil) {
    const cols=12, rows=17;
    const phase=t*tau*.60;
    const local=(u,v)=>{
        const loose=Math.pow(v,1.42)*Math.pow(u,.82);
        const wave=Math.sin(phase-v*7.6+u*3.18);
        const ripple=Math.sin(phase*2-v*14.6+u*9.5);
        const lift=(21*wave+7*ripple+32*effort+25*cast+36*recoil)*loose;
        const billow=(15*wave+8*ripple+20*effort+11*cast+18*recoil)*loose;
        const spread=58+Math.sin(v*Math.PI*.77)*50;
        const hem=(Math.cos(u*12+phase)*8+Math.sin(u*25-phase*2)*5)*Math.pow(v,5);
        return point(root.x-18+u*spread+v*(15+16*effort+13*cast)+billow,
            root.y-111+273*v-16*u*v-Math.pow(u,1.6)*v*43-lift+hem);
    };
    const texture=(u,v)=>point(720+181*u,755+296*v);
    const perimeter=[];
    for(let i=0;i<=cols;i++)perimeter.push(local(i/cols,0));
    for(let j=1;j<=rows;j++)perimeter.push(local(1,j/rows));
    for(let i=cols-1;i>=0;i--)perimeter.push(local(i/cols,1));
    for(let j=rows-1;j>0;j--)perimeter.push(local(0,j/rows));
    g.save();
    outline(g,perimeter);
    g.clip();
    g.filter='brightness(1.32) saturate(.94)';
    for(let j=0;j<rows;j++) {
        for(let i=0;i<cols;i++) {
            const u=i/cols,v=j/rows,u1=(i+1)/cols,v1=(j+1)/rows;
            triangle(g,armor,[texture(u,v),texture(u1,v),texture(u,v1)],[local(u,v),local(u1,v),local(u,v1)]);
            triangle(g,armor,[texture(u1,v),texture(u1,v1),texture(u,v1)],[local(u1,v),local(u1,v1),local(u,v1)]);
        }
    }
    g.filter='none';
    const wash=g.createLinearGradient(root.x+14,root.y-85,root.x+110,root.y+111);
    wash.addColorStop(0,'rgba(1,8,6,.37)');
    wash.addColorStop(.58,'rgba(15,84,53,.015)');
    wash.addColorStop(1,'rgba(68,114,89,.13)');
    g.fillStyle=wash;
    g.fillRect(110,70,300,335);
    for (let fold=1;fold<=3;fold++) {
        g.beginPath();
        for (let row=1;row<=19;row++) {
            const v=row/19;
            const u=fold*.22+.046*Math.sin(phase-6*v+fold*.85)*v;
            const p=local(u,v);
            if(row===1)g.moveTo(p.x,p.y);else g.lineTo(p.x,p.y);
        }
        g.strokeStyle='rgba(2,11,7,.16)';
        g.lineWidth=fold===3?9:16;
        g.stroke();
    }
    g.restore();
    g.save();
    outline(g,perimeter);
    g.strokeStyle='rgba(90,131,111,.32)';
    g.lineWidth=.85;
    g.stroke();
    g.restore();
}

const hood=points([[267,380],[286,352],[299,328],[292,277],[280,223],[282,187],[304,151],
    [338,124],[383,105],[428,93],[466,96],[506,112],[540,145],[566,186],[584,237],
    [607,271],[615,309],[602,326],[555,328],[519,360],[464,375],[430,390],[380,405],[315,407],[279,393]]);
const chest=points([[274,493],[304,450],[357,423],[395,393],[454,368],[502,346],[563,334],[607,341],
    [643,354],[681,379],[704,405],[660,418],[617,397],[570,429],[544,487],
    [521,550],[530,622],[554,681],[578,754],[592,823],[562,862],[502,882],
    [411,880],[322,865],[256,869],[259,831],[265,771],[267,691],[261,617],[260,549]]);
const tabard=points([[271,834],[318,831],[394,831],[474,841],[540,842],[544,883],[527,944],
    [527,1009],[548,1139],[527,1165],[502,1155],[472,1208],
    [443,1181],[414,1114],[385,1082],[321,1084],[268,1110],[244,1095],[244,1033],[253,949]]);
const sleeve=points([[542,435],[577,398],[628,398],[674,418],[706,448],[721,479],
    [713,516],[694,552],[702,587],[724,627],[727,655],[707,685],[659,701],
    [615,692],[602,664],[592,620],[576,572],[561,532],[549,508],[539,470]]);
const bracer=points([[610,645],[641,628],[689,625],[720,642],[730,676],[737,714],
    [749,748],[742,791],[721,846],[699,888],[674,929],[648,955],[603,947],[574,917],
    [581,875],[584,830],[592,779],[601,745],[612,712],[601,680]]);
const fist=points([[605,912],[638,919],[685,943],[684,967],[673,997],[651,1017],[617,1026],
    [586,1030],[558,1017],[546,994],[550,969],[571,941]]);
const thigh=points([[568,748],[613,765],[640,794],[651,828],[661,864],[649,895],
    [621,913],[590,907],[570,892],[554,857],[547,827],[537,773]]);
const greave=points([[587,886],[620,872],[650,873],[672,891],[677,933],[676,966],[669,1010],
    [674,1054],[686,1095],[692,1135],[667,1145],[627,1143],[616,1126],[614,1099],
    [610,1062],[605,1028],[595,991],[585,964],[580,927],[583,906]]);
const boot=points([[623,1107],[651,1101],[677,1107],[694,1134],[709,1149],[723,1171],
    [730,1187],[715,1197],[673,1194],[638,1188],[629,1174],[618,1152],[615,1131]]);

function kneeBetween(hip,ankle) {
    const a=86,b=86,dx=ankle.x-hip.x,dy=ankle.y-hip.y;
    const length=Math.min(171.7,Math.hypot(dx,dy));
    const forward=(a*a-b*b+length*length)/(2*length);
    const bow=Math.sqrt(Math.max(.001,a*a-forward*forward));
    const inv=1/Math.hypot(dx,dy);
    return point(hip.x+(dx*forward-dy*bow)*inv,hip.y+(dy*forward+dx*bow)*inv);
}

function foot(o, phase, amount) {
    const t=mod(phase+o*.5), stance=.63;
    const swing=clamp((t-stance)/(1-stance));
    const x=t<stance?tween(-48,49,t/stance):tween(49,-48,smooth(swing));
    let pitch=0;
    if(t<.10)pitch=.21*(1-t/.10);
    else if(t>.50&&t<stance)pitch=-.31*smooth((t-.50)/(stance-.50));
    else if(t>=stance)pitch=tween(-.31,.21,smooth(swing));
    const heelMotion=t<stance?Math.abs(pitch)*6:Math.pow(Math.sin(swing*Math.PI),1.1)*21;
    const neutral=o===0?-27:16;
    return {ankle:point(floor.x+(o===0?16:-11)+tween(neutral,x,amount),floor.y-12-heelMotion*amount),
        pitch:pitch*amount, contact:t<stance};
}

function leg(g,pants,root,feet,index) {
    const f=feet[index], hip=point(root.x+(index===0?12:-14),root.y-4);
    const knee=kneeBetween(hip,f.ankle), ankle=f.ankle;
    const breadth=index===0?1:.89;
    cut(g,pants,thigh,point(563,771),point(610,896),hip,knee,.34*breadth);
    cut(g,pants,greave,point(624,895),point(652,1123),knee,ankle,.31*breadth);
    g.save();
    g.translate(ankle.x,ankle.y);
    g.rotate(f.pitch);
    g.scale(-1,1);
    cut(g,pants,boot,point(647,1126),point(652,1182),point(0,-5),point(1,12),.31*breadth);
    g.restore();
}

function arm(g,profile,root,index,phase,work,spell,handSheet,kick=0) {
    const near=index===0, counter=Math.cos(phase*tau)*(near?1:-1)*work;
    const shoulder=point(root.x+(near?42:-36),root.y-(near?108:104));
    const elbow=point(shoulder.x+tween(4+counter*12,-40,spell)+9*kick,
        shoulder.y+tween(43-counter*2,30,spell)-4*kick);
    const wrist=point(elbow.x+tween(-10+counter*17,-53,spell)+11*kick,elbow.y+tween(40,-12,spell)-12*kick);
    cut(g,profile,sleeve,point(610,420),point(664,655),shoulder,elbow,near?.24:.212);
    cut(g,profile,bracer,point(659,656),point(640,925),elbow,wrist,near?.225:.181);
    let hand=point(wrist.x-6,wrist.y+8);
    if(near&&spell>.46){
        const tilt=tween(-.24,.21,spell);
        const tip=point(wrist.x-17,wrist.y-22);
        if(handSheet){
            cut(g,handSheet.photo,handSheet.open,handSheet.wrist,handSheet.tip,wrist,tip,handSheet.scale);
        }else {
            const bend=point(wrist.x-22,wrist.y-10);
            cut(g,profile,fist,point(648,935),point(588,986),wrist,bend,.185);
            g.save();
            g.translate(wrist.x-14,wrist.y-5);
            g.rotate(tilt);
            g.strokeStyle='#252b29';
            g.lineWidth=5;
            g.lineCap='round';
            g.beginPath();
            g.moveTo(-2,2);g.quadraticCurveTo(-1,-3,0,-11);
            g.moveTo(-6,0);g.quadraticCurveTo(-5,-7,-4,-16);
            g.moveTo(-10,1);g.quadraticCurveTo(-9,-7,-9,-14);
            g.stroke();
            g.strokeStyle='rgba(187,195,177,.59)';
            g.lineWidth=1;
            g.beginPath();
            g.moveTo(-5,-5);g.lineTo(-4,-13);
            g.moveTo(-9,-5);g.lineTo(-9,-12);
            g.stroke();
            g.restore();
        }
        hand=point(wrist.x-18,wrist.y-13);
    } else {
        cut(g,profile,fist,point(642,932),point(602,1001),wrist,point(wrist.x-8,wrist.y+17),near?.23:.185);
    }
    return hand;
}

function costume(g,profile,armor,phase,work,spell,t,handSheet,kick) {
    g.clearRect(0,0,size,size);
    const motion=Math.sin(phase*tau);
    const rise=(.5-.5*Math.cos(phase*tau*2))*work;
    const root=point(floor.x+motion*2.1*work+spell*4,230-rise*3+spell*2+Math.sin(t*2.8)*.75*(1-work));
    const feet=[foot(0,phase,work),foot(1,phase,work)];
    for(const f of feet)softShadow(g,f.ankle.x-6,floor.y+1,39,6,f.contact?.41:.16);
    drape(g,armor,root,t,work,spell,kick);
    g.save();
    g.filter='brightness(.74) saturate(.87)';
    leg(g,armor,root,feet,1);
    arm(g,profile,root,1,phase,work,0,null);
    g.restore();
    leg(g,armor,root,feet,0);
    // One unbroken photograph supplies the torso and the coat front. The belt
    // hides the small articulation seam between the two.
    const lean=motion*.022*work-spell*.036-kick*.084;
    attached(g,profile,tabard,point(425,824),point(root.x,root.y-2),.244,lean*.52,1.11);
    const upper=point(root.x + kick*3,root.y-kick*2);
    attached(g,profile,chest,point(421,820),upper,.285,lean);
    const neck=point(upper.x-4+kick*4,upper.y-120);
    attached(g,profile,hood,point(446,367),neck,.259,lean*.45-spell*.031);
    const hand=arm(g,profile,upper,0,phase,work,spell,handSheet,kick);
    const eye=point(neck.x-17,neck.y-49);
    return [floor.x,floor.y,hand.x,hand.y,eye.x,eye.y,feet[0].ankle.x-7,floor.y,feet[1].ankle.x-7,floor.y];
}

async function bake() {
    const [profile,armor]=await Promise.all([image('costume-profile.jpg'),image('costume-armor.jpg')]);
    let hands;
    try{
        const data=await fetch('hands.json');
        if(data.ok){
            const hand=await data.json();
            hands={photo:await image('hands.png'),open:points(hand.open),wrist:point(...hand.wrist),tip:point(...hand.tip),scale:hand.scale};
        }
    }catch(error){ console.warn('Using the costume gauntlets.',error); }
    const total=walks+casts+settles+breeze+recoils;
    const scene=document.createElement('canvas');
    scene.width=scene.height=size;
    const frame=scene.getContext('2d');
    frame.imageSmoothingQuality='high';
    const atlas=document.createElement('canvas');
    atlas.width=columns*size;
    atlas.height=Math.ceil(total/columns)*size;
    const g=atlas.getContext('2d'), data=[];
    for(let i=0;i<total;i++){
        let phase=0, work=0, cast=0, t=i/24, kick=0;
        if(i<walks){phase=i/walks;work=1;t=phase*1.44;}
        else if(i<walks+casts){cast=(i-walks)/(casts-1);t=2.31+cast*.87;}
        else if(i<walks+casts+settles){
            const stop=(i-walks-casts)/(settles-1);
            phase=stop*.20;work=1-smooth(stop);t=1.94+stop*.51;
        } else if(i<walks+casts+settles+breeze) { t=(i-walks-casts-settles)/breeze/.60+2.31; }
        else {
            const elapsed=(i-walks-casts-settles-breeze)/(recoils-1);
            t=3.14+elapsed*.39;
            cast=1-smooth(clamp((elapsed-.60)*.35));
            kick=Math.sin(Math.PI*elapsed)*Math.exp(-3.4*elapsed)*2.47;
        }
        data.push(costume(frame,profile,armor,phase,work,cast,t,hands,kick).map(value=>value.toFixed(2)).join(','));
        g.drawImage(scene,i%columns*size,Math.floor(i/columns)*size);
    }
    const blob=await new Promise(resolve=>atlas.toBlob(resolve,'image/png'));
    await fetch('/atlas.png',{method:'POST',body:blob});
    await fetch('/frames.csv',{method:'POST',body:data.join('\n')});
    document.title='Costume atlas rendered';
}
bake().catch(error=>fetch('/error',{method:'POST',body:String(error.stack||error)}));
