// These pure, optional examples travel as source text in the selected guide.
// Nothing is executed in a learner scene unless its author incorporates it.
function axialPose(t,start,seconds,travel,delay=0){
 const u=Math.max(0,Math.min(1,(t-start-delay)/seconds));
 return travel*u*u*(3-2*u);
}
function depthShift(cameraX,depth,grid=1){
 return Math.round(-cameraX/(grid*(1+depth)))*grid;
}
function liftPoint(px,py,x,y,radians){
 const c=Math.cos(radians),s=Math.sin(radians);
 return [px+(x-px)*c+(y-py)*s,py-(x-px)*s+(y-py)*c];
}
function pigmentDab(seed,i,x,y,tangent,width){
 const hash=k=>{const n=Math.sin(seed*13.1+i*91.7+k)*43758.5453;return n-Math.floor(n)};
 const across=(hash(1)-0.5)*width;
 return [x-Math.sin(tangent)*across,y+Math.cos(tangent)*across,tangent+0.23*(hash(2)-0.5),width*(0.46+0.52*hash(3))];
}
const cards=new Map([
 ['blueprint',[
 'Blueprint | Reveal hidden alignment, assembly order or relative motion by separating parts along a common datum.',
 'Keep a deep indigo ground, fine construction lines, brighter physical edges and a single amber change. Establish the assembled silhouette. Track along the axis as an obstruction clears. Pause the camera at the moment of contact so the learner sees the constraint. Leave a faint registration mark for the return. Move annotations with their anchors.',
 'axialPose returns displacement along a unit axis. Use positive seconds and signed travel. Add the result times the axis to the rest position. Give connected parts the same delay. Reverse the time input for reassembly.',
 axialPose,
 'For a bicycle pump, let the learner drag the piston. Derive chamber volume from that position. Show the pressure change before the outlet opens. Verify that the seal never crosses the wall and that the valve responds to a pressure difference, not elapsed time.'
 ]],
 ['hd-2d',[
 'HD-2D | Pixel depth for exploring connected spaces, slow growth and changes across scale.',
 'Block a distant silhouette, middle action plane and near framing shapes. Shade clustered pixels with a small palette and one directional light. Anchor moving objects at their contact points. Let a foreground edge pass briefly to reveal the next cause. Keep the key action legible behind it. Settle before a precise manipulation.',
 'depthShift returns a snapped horizontal offset for flat layers. Depth zero is near. Larger positive values move more slowly. Use a positive pixel grid. In a true perspective scene use world depths and camera travel instead of applying both offsets.',
 depthShift,
 'For a watershed, follow one marked droplet from ridge to stream. A learner can shift a small divide and release the same rain again. Route flow from the edited terrain. Check that water stays on the surface, pixel edges hold steady and the new basin remains visible.'
 ]],
 ['newsreel',[
 'Newsreel | Show an event, the mechanism behind it and a visible consequence from a human viewpoint.',
 'Use warm monochrome, ink silhouettes, restrained grain and one signal colour. Establish screen direction and geography in a wide view. Cut closer on a moving detail, then return to the same wide composition for the consequence. Separate overlapping edges with light. Keep any fictional reconstruction clearly illustrative.',
 'liftPoint rotates a rest point about a fixed pivot in screen pixels. Positive radians lift a rightward beam. Transform every attached landmark from its rest pose with the same angle. Keep the base fixed.',
 liftPoint,
 'For torque, show a dock worker trying to lift a load. Let the learner slide the effort point outward on a lever. Compare moments using perpendicular distances. Let the load move only when the net torque permits it. Verify that the fulcrum stays fixed and the moving silhouette clears the background.'
 ]],
 ['impasto',[
 'Impasto | Make forces, direction and material change visible through aligned, layered strokes.',
 'Lay in broad warm and cool masses. Follow the local surface or flow with broken midtones, then add sparse raised highlights. Preserve clear silhouettes. Tie brush marks to the material as it moves. For a grasp, establish wrist orientation, put thumb and fingers on opposing sides, bind both to the contact frame and release fingers before withdrawing.',
 'pigmentDab returns x, y, stroke angle and width for one mark. Supply a stable numeric object seed, stroke index, local centre, tangent in radians and positive width. Draw a short tapered stroke at that pose. Transform with its object. Avoid reseeding each frame.',
 pigmentDab,
 'For wind bending reeds, let the learner vary a gust. Show the base anchored, the tips lagging and the flex recovering. Orient paint to the bent stem. Seek backwards to confirm the highlights stay attached and the ground contact does not drift.'
 ]]
]);
export function direction(slug){
 const c=cards.get(slug);if(!c)return null;
 const [cue,art,use,fn,study]=c;
 const guide=['# MyWay direction 6.24 / '+cue,
 'Adapt this visual language to the learner’s actual question. Choose an original setting and a change the learner can predict. Keep the same focal object recognizable across shots. Time the visible cause just before the spoken explanation. Use camera motion when it reveals information.',
 art,'Optional motion example. Copy or adapt in your authored scene if useful. This function is not a preinstalled global.',use,fn.toString().replace(/\r\n/g,'\n'),
 'Transfer example only. Choose your own subject. '+study,
 'For an interactive lesson, derive the visible outcome from the learner’s input. Keep the target easy to reach while paused and preserve the result on resume. Inspect before, during and after the change, including a reverse seek. Use the supplied stage and engine API. Keep the existing teaching, safety and delivery requirements.'
 ].join('\n\n');
 return {cue,guide};
}
