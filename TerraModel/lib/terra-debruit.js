/* TerraModel, débruitage du rendu : oidn-webgpu 0.7.1 (MIT, Copyright (c) 2024 pissang), exécute dans le navigateur (WebGPU) le réseau Open Image Denoise d'Intel.
   Poids : lib/rt_hdr_calb_cnrm.tza, dépôt RenderKit/oidn-weights (Apache 2.0, voir lib/LICENCE-oidn-weights.txt). Paquet construit avec esbuild. */
function Es(i,e){return i.channels===e.channels}var ae=8,Je=class{autoUpdateOutputBuffer=!0;_label;_device;_outputBuffers={};_pipeline;_bindGroups=[];_needsUpdatePipeline=!0;_needsResizeBuffer=!0;_inputs=[];_outputs=[];_uniforms=[];_uniformBuffers={};_width=10;_height=10;_execWidth;_execHeight;_csCode="";_csMain;_csDefine;_groupOffsets={inputs:0,uniforms:1,outputs:2};constructor(e,t,r){this._label=e,this._device=t,this._csMain=r.csMain,this._csDefine=r.csDefine,this._inputs=r.inputs,this._outputs=r.outputs,this._uniforms=r.uniforms,this.autoUpdateOutputBuffer=r.autoUpdateOutputBuffer??!0,r.uniforms.forEach(o=>{this._uniformBuffers[o.label]=t.createBuffer({label:this._label,size:o.data.byteLength,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),this._device.queue.writeBuffer(this._uniformBuffers[o.label],0,o.data)})}setCSCode({csDefine:e,csMain:t}){this._csDefine=e,this._csMain=t,this._needsUpdatePipeline=!0}setSize(e,t){e=Math.ceil(e),t=Math.ceil(t);let r=e!==this._width||t!==this._height;this._width=e,this._height=t,r&&(this._needsResizeBuffer=!0,this._needsUpdatePipeline=!0)}setExecuteSize(e,t){e=Math.ceil(e),t=Math.ceil(t),this._execWidth=e,this._execHeight=t}setOutputParams(e){this.autoUpdateOutputBuffer&&this._updateOutputBuffers(e),this._needsUpdatePipeline=!0}setOutputBuffers(e){this._outputBuffers=Object.keys(e).reduce((t,r)=>(t[r]={buffer:e[r],params:{channels:4}},t),{})}setUniform(e,t){let r=this._uniformBuffers[e];this._device.queue.writeBuffer(r,0,t)}getOutput(e){return this._needsResizeBuffer&&this.autoUpdateOutputBuffer&&(this._resizeOutputBuffers(),this._needsResizeBuffer=!1),this._outputBuffers[e].buffer}bufferBytes(e=!0){let t=0;for(let r of Object.values(this._uniformBuffers))t+=r.size;if(e)for(let r of Object.values(this._outputBuffers))t+=r.buffer.size;return t}dispose(e=!0){Object.keys(this._uniformBuffers).forEach(t=>{this._uniformBuffers[t].destroy()}),e&&Object.keys(this._outputBuffers).forEach(t=>{this._outputBuffers[t].buffer.destroy()})}_createBuffer(e){let t=this._width*this._height*4*4;return this._device.createBuffer({label:this._label,size:Math.max(t,80),usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC})}_resizeOutputBuffers(){let e=this._outputBuffers;for(let t in e){let{buffer:r,params:o}=e[t];r.destroy(),e[t].buffer=this._createBuffer(o)}}_updateOutputBuffers(e){let t=this._outputBuffers;for(let r in e){let o=e[r];if(!Es(o,t[r]?.params||{})){t[r]?.buffer.destroy();let n=this._createBuffer(o);t[r]={buffer:n,params:o}}}}_updatePipeline(e,t){if(!this._needsUpdatePipeline)return;this._needsUpdatePipeline=!1;let r=this._device,o=this._getFullCs(e,t);o!==this._csCode&&(this._csCode=o,this._pipeline=r.createComputePipeline({label:this._label,layout:"auto",compute:{module:r.createShaderModule({label:this._label,code:o}),entryPoint:"main"}}),this._updateBindGroups())}_getFullCs(e,t){let r=this._inputs,o=this._uniforms,n=0,s=this._groupOffsets={inputs:0,uniforms:0,outputs:0};return r.length>0&&n++,o.length>0&&(s.uniforms=n,n++),s.outputs=n,`
${r.sort().map((u,p)=>{let c=`@group(${s.inputs}) @binding(${p}) `,l=`in_${u}`;return t[u]==="texture"?`${c} var ${l}: texture_2d<f32>;`:`${c} var<storage, read> ${l}: array<vec${e[u].channels}f>;`}).join(`
`)}
${this._uniforms.map((u,p)=>`@group(${s.uniforms}) @binding(${p}) var<uniform> ${u.label}: ${u.type};`).join(`
`)}

${this._outputs.map((u,p)=>`@group(${s.outputs}) @binding(${p}) var<storage, read_write> out_${u}: array<vec${this._outputBuffers[u].params.channels}f>;`).join(`
`)}
${this._csDefine??""}
@compute @workgroup_size(${ae}, ${ae}, 1)
fn main(@builtin(global_invocation_id) globalId: vec3u) {
${this._csMain}
}
`}_updateBindGroups(){let e=[],t=this._device,r=this._groupOffsets;this._uniforms.length>0&&(e[r.uniforms]=t.createBindGroup({label:this._label,layout:this._pipeline.getBindGroupLayout(r.uniforms),entries:this._uniforms.map((o,n)=>({binding:n,resource:{buffer:this._uniformBuffers[o.label]}}))})),this._bindGroups=e}createPass(e,t){this._needsResizeBuffer&&this.autoUpdateOutputBuffer&&(this._resizeOutputBuffers(),this._needsResizeBuffer=!1);let r=this._inputs.reduce((s,a)=>(s[a]=t[a].buffer?"buffer":"texture",s),{});this._updatePipeline(t,r);let o=this._groupOffsets;this._inputs.length>0&&(this._bindGroups[o.inputs]=this._device.createBindGroup({label:this._label,layout:this._pipeline.getBindGroupLayout(o.inputs),entries:this._inputs.map((s,a)=>({binding:a,resource:t[s].buffer?{buffer:t[s].buffer}:t[s].texture.createView()}))})),this._bindGroups[o.outputs]=this._device.createBindGroup({label:this._label,layout:this._pipeline.getBindGroupLayout(o.outputs),entries:this._outputs.map((s,a)=>({binding:a,resource:{buffer:this._outputBuffers[s].buffer}}))});let n=e.beginComputePass();n.setPipeline(this._pipeline),this._bindGroups.forEach((s,a)=>{n.setBindGroup(a,s)}),n.dispatchWorkgroups(Math.ceil((this._execWidth??this._width)/ae),Math.ceil((this._execHeight??this._height)/ae),1),n.end()}};var ft=34028234663852886e22;function gt(i,e,t){return Number.isNaN(i)?0:Math.min(Math.max(i,e),t)}var Wt=`
const FLT_MAX = 3.4028234663852886e38;
fn sanitize(v: vec3f, lo: f32, hi: f32) -> vec3f {
  let bits = bitcast<vec3u>(v);
  let magnitude = bits & vec3u(0x7fffffffu);
  let negative = (bits & vec3u(0x80000000u)) != vec3u(0u);
  let infinite = select(vec3f(hi), vec3f(lo), negative);
  let clamped = select(clamp(v, vec3f(lo), vec3f(hi)), infinite, magnitude == vec3u(0x7f800000u));
  return select(clamped, vec3f(0.0), magnitude > vec3u(0x7f800000u));
}
`;var qr=1412.83765,Qr=1.64593172,Zr=.431384981,Jr=-.00294139609,ei=.192653254,ti=.00626026094,ri=.998620152,no=15794576e-13,so=.0322087631,ao=.00223151711,uo=.370974749,co=65504,lo=go(co),po=1/lo,ho=lo,ar=Math.log(co+1),fo=1/ar;function go(i){return i<=no?qr*i:i<=so?Qr*Math.pow(i,Zr)+Jr:ei*Math.log(i+ti)+ri}function Os(i){return i<=ao?i/qr:i<=uo?Math.pow((i-Jr)/Qr,1/Zr):Math.exp((i-ri)/ei)-ti}function Ns(i,e){return e==="log"?Math.log(i+1)*fo:go(i)*po}function Ls(i,e){return e==="log"?Math.exp(i*ar)-1:Os(i*ho)}function ii({data:i,channels:e,inputScale:t,transfer:r="pu"}){let o=new Float32Array(i);for(let n=0;n<o.length;n+=e)for(let s=0;s<3;s++)o[n+s]=Ns(gt(o[n+s]*t,0,ft),r);return o}function oi({data:i,channels:e,inputScale:t,transfer:r="pu"}){let o=new Float32Array(i),n=1/t;for(let s=0;s<o.length;s+=e)for(let a=0;a<3;a++)o[s+a]=Ls(gt(o[s+a],0,ft),r)*n;return o}function ni({data:i,channels:e}){let t=0;for(let s=0;s<i.length;s+=e){let a=gt(i[s],0,ft),u=gt(i[s+1],0,ft),p=gt(i[s+2],0,ft),c=.212671*a+.71516*u+.072169*p;t+=Math.log2(c+1e-4)}let r=i.length/e,o=t/r;return .18/Math.pow(2,o)}var mo=`
const a = ${qr};
const b = ${Qr};
const c = ${Zr};
const d = ${Jr};
const e = ${ei};
const f = ${ti};
const g = ${ri};
const y0 =${no};
const y1 =${so};
const x0 =${ao};
const x1 =${uo};

const normScale = ${po};
const rcpNormScale = ${ho};
`;function si(i){return`
${mo}
const logXMax = ${ar};
const logNormScale = ${fo};
${i==="log"?"fn HDRForward(y: f32) -> f32 { return log(y + 1.0) * logNormScale; }":`fn HDRForward(y: f32) -> f32 {
  if (y <= y0) { return a * y * normScale; }
  else if (y <= y1) { return (b * pow(y, c) + d) * normScale; }
  else { return (e * log(y + f) + g) * normScale; }
}`}`}function ai(i){return`
${mo}
const logXMax = ${ar};
${i==="log"?"fn HDRInverse(x: f32) -> f32 { return exp(x * logXMax) - 1.0; }":`fn HDRInverse(x: f32) -> f32 {
  let y = x * rcpNormScale;
  if (y <= x0) { return y / a; }
  else if (y <= x1) { return pow((y - d) / b, 1 / c); }
  else { return exp((y - g) / e) - f; }
}`}
`}var et=class{x;y;width;height;constructor(e,t,r,o){this.x=e,this.y=t,this.width=r,this.height=o}};function xo(i,e,t){return e?"let color = sanitize(vec3f(1.0 - col.a), 0.0, 1.0);":i?`let scaled = sanitize(col.rgb * ${t}, 0.0, FLT_MAX);
let color = vec3f(HDRForward(scaled.r), HDRForward(scaled.g), HDRForward(scaled.b));`:"let color = sanitize(col.rgb, 0.0, 1.0);"}function yo(i,e){return`
// The network output may contain negative values or NaNs.
let denoised = sanitize(col.rgb, 0.0, ${i&&!e?"FLT_MAX":"1.0"});
if (${e}) {
  out_color[outIdx] = vec4f(raw.rgb, 1.0 - denoised.r);
}
else if (${i}) {
  out_color[outIdx] = vec4f(
    vec3f(HDRInverse(denoised.r), HDRInverse(denoised.g), HDRInverse(denoised.b)) / inputScale,
    // Pick the alpha
    raw.a
  );
}
else {
  out_color[outIdx] = vec4f(denoised, raw.a);
}
`}function ui(i,e,t=!1){return`
${ai(e)}
${Wt}
struct Params {
  width: u32, networkWidth: u32, firstRow: u32, rows: u32, sourceRow: u32, inputScale: f32,
  outputX: u32, sourceX: u32, outputWidth: u32,
}
@group(0) @binding(0) var<storage, read> in_color: array<vec4f>;
@group(0) @binding(1) var<storage, read> in_raw: array<vec4f>;
@group(0) @binding(2) var<storage, read_write> out_color: array<vec4f>;
@group(0) @binding(3) var<uniform> params: Params;

@compute @workgroup_size(${ae}, ${ae})
fn main(@builtin(global_invocation_id) gid: vec3u) {
  if (gid.x >= params.outputWidth || gid.y >= params.rows) { return; }
  let row = gid.y + params.firstRow;
  let x = gid.x + params.outputX;
  let inIdx = (row - params.sourceRow) * params.networkWidth + x - params.sourceX;
  let outIdx = row * params.width + x;
  let col = in_color[inIdx];
  let raw = in_raw[outIdx];
  let inputScale = params.inputScale;
  ${yo(i,t)}
}
`}function cr(i,e,t,r,o=!1){let n=["color","albedo","normal"].slice(0,e),s=n.flatMap(p=>["r","g","b"].map(c=>`${p}.${c}`)),a=Math.ceil(s.length/4),u=i==="fp16"?"vec4<f16>":"vec4f";return`
${i==="fp16"?"enable f16;":""}
${si(r)}
${Wt}
struct Params {
  imageSize: vec2i,
  tileSize: vec2i,
  tileOffset: vec2i,
  inputScale: f32,
}
${n.map((p,c)=>`@group(0) @binding(${c}) var<storage, read> in_${p}: array<vec4f>;`).join(`
`)}
@group(0) @binding(${n.length}) var<storage, read_write> outData: array<${u}>;
@group(0) @binding(${n.length+1}) var<uniform> params: Params;

@compute @workgroup_size(${ae}, ${ae})
fn main(@builtin(global_invocation_id) gid: vec3u) {
  let xy = vec2i(gid.xy);
  if (any(xy >= params.tileSize)) { return; }
  let outIdx = (xy.y * params.tileSize.x + xy.x) * ${a};
  let position = xy + params.tileOffset;
  if (any(position < vec2i(0)) || any(position >= params.imageSize)) {
${Array.from({length:a},(p,c)=>`outData[outIdx + ${c}] = ${u}(0.0);`).join(`
    `)}
return;
  }
  let inIdx = position.y * params.imageSize.x + position.x;
  let col = in_color[inIdx];
  ${xo(t,o,"params.inputScale")}
  ${n.slice(1).map(p=>`let ${p} = sanitize(in_${p}[inIdx].rgb, 0.0, 1.0);`).join(`
  `)}
  ${Array.from({length:a},(p,c)=>{let l=[0,1,2,3].map(h=>s[c*4+h]??"0.0");return`outData[outIdx + ${c}] = ${u}(vec4f(${l.join(", ")}));`}).join(`
  `)}
}`}var _o=32,ur=class{_device;_isHDR;_hdrTransfer;_inputPassAux;_inputPassColor;_outputPass;_copyPass;_packedInputPipelines=new Map;_packedInputUniform;_inputScale=1;_isInputTexture;_denoiseAlpha;constructor(e,t,r="pu"){this._device=e,this._isHDR=t,this._hdrTransfer=r;let o=[{label:"inputScale",type:"f32",data:new Float32Array([1])},{label:"inputSize",type:"vec2i",data:new Int32Array(2)},{label:"outputSize",type:"vec2i",data:new Int32Array(2)},{label:"inputOffset",type:"vec2i",data:new Int32Array(2)}];this._inputPassAux=new Je("inputPassAux",this._device,{inputs:["color","albedo","normal"],outputs:["color","albedo","normal"],uniforms:o,csDefine:"",csMain:""}),this._inputPassColor=new Je("inputPassColor",this._device,{inputs:["color"],outputs:["color"],uniforms:o,csDefine:"",csMain:""}),this._outputPass=new Je("outputPass",this._device,{inputs:["color","raw"],outputs:["color"],uniforms:[{label:"inputScale",type:"f32",data:new Float32Array([1])},{label:"inputSize",type:"vec2i",data:new Int32Array(2)},{label:"outputSize",type:"vec2i",data:new Int32Array(2)},{label:"imageSize",type:"vec2i",data:new Int32Array(2)},{label:"inputOffset",type:"vec2i",data:new Int32Array(2)},{label:"outputOffset",type:"vec2i",data:new Int32Array(2)}],csDefine:"",csMain:""}),this._copyPass=new Je("copyPass",this._device,{inputs:["color"],outputs:["color"],autoUpdateOutputBuffer:!1,uniforms:[{label:"size",type:"vec2i",data:new Int32Array(2)}],csMain:`
if (any(globalId.xy >= vec2u(size))) {
  return;
}
let outIdx = i32(globalId.x + globalId.y * u32(size.x));
out_color[outIdx] = textureLoad(in_color, globalId.xy, 0);
`}),this._inputPassAux.setOutputParams({color:{channels:3},albedo:{channels:3},normal:{channels:3}}),this._inputPassColor.setOutputParams({color:{channels:3}}),this._outputPass.setOutputParams({color:{channels:4}})}_updatePasses(e,t=!1){if(this._isInputTexture===e&&this._denoiseAlpha===t)return;this._isInputTexture=e,this._denoiseAlpha=t;let r=this._isHDR,o=si(this._hdrTransfer)+Wt;function n(u){return e?`textureLoad(in_${u}, vec2u(inputPosition), 0)`:`in_${u}[inIdx]`}function s(u){return`
let x = i32(globalId.x);
let y = i32(globalId.y);
if (x >= outputSize.x || y >= outputSize.y) {
  return;
}
let outIdx = y * outputSize.x + x;
let inputPosition = vec2i(x, y) + inputOffset;
// Padding is zero in network space, including when denoising inverted alpha.
if (any(inputPosition < vec2i(0)) || any(inputPosition >= inputSize)) {
  ${u.map(c=>`out_${c}[outIdx] = vec3f(0.0);`).join(`
  `)}
  return;
}
`}let a=`
let inIdx = inputPosition.y * inputSize.x + inputPosition.x;
let col = ${n("color")};

${xo(r,t,"inputScale")}
out_color[outIdx] = color;
`;this._inputPassAux.setCSCode({csDefine:o,csMain:`
${s(["color","albedo","normal"])}
${a}
let alb = ${n("albedo")};
let nor = ${n("normal")};
// Normals arrive [0, 1]-encoded, so OIDN's [-1, 1] clamp becomes [0, 1].
out_normal[outIdx] = sanitize(nor.rgb, 0.0, 1.0);
out_albedo[outIdx] = sanitize(alb.rgb, 0.0, 1.0);
  `}),this._inputPassColor.setCSCode({csDefine:o,csMain:`
${s(["color"])}
${a}
`}),this._outputPass.setCSCode({csDefine:ai(this._hdrTransfer)+Wt,csMain:`
let x = i32(globalId.x);
let y = i32(globalId.y);
if (x >= outputSize.x || y >= outputSize.y) {
  return;
}
let inIdx = (y + inputOffset.y) * inputSize.x + x + inputOffset.x;
let outIdx = (y + outputOffset.y) * imageSize.x + x + outputOffset.x;
let col = in_color[inIdx];
let raw = ${e?"textureLoad(in_raw, globalId.xy + vec2u(outputOffset), 0)":"in_raw[outIdx]"};

${yo(r,t)}
`})}setInputScale(e){if(e===this._inputScale)return;this._inputScale=e;let t=new Float32Array([e]);this._inputPassAux.setUniform("inputScale",t),this._inputPassColor.setUniform("inputScale",t),this._outputPass.setUniform("inputScale",t)}setImageSize(e,t){this._outputPass.setUniform("imageSize",new Int32Array([e,t])),this._outputPass.setSize(e,t),this._copyPass.setSize(e,t),this._copyPass.setUniform("size",new Int32Array([e,t]))}setInputTile(e){let t=new Int32Array([e.width,e.height]);this._outputPass.setUniform("inputSize",t)}setOutputTile(e,t){let r=this._outputPass,o=new Int32Array([e.width,e.height]),n=e.x-t.x,s=e.y-t.y;r.setUniform("outputSize",o),r.setUniform("inputOffset",new Int32Array([n,s])),r.setUniform("outputOffset",new Int32Array([e.x,e.y])),r.setExecuteSize(o[0],o[1])}forward(e,t,r,o,n,s,a,u){let p=o instanceof GPUTexture;this._updatePasses(p,a);let c=n&&s?this._inputPassAux:this._inputPassColor;c.setUniform("inputSize",new Int32Array([e,t])),c.setUniform("inputOffset",new Int32Array([r.x,r.y])),c.setUniform("outputSize",new Int32Array([r.width,r.height])),c.setSize(r.width,r.height);let l=u??this._device.createCommandEncoder();function h(d){return d instanceof GPUTexture?{texture:d,channels:4}:{buffer:d,channels:4}}return n&&s?this._inputPassAux.createPass(l,{color:h(o),albedo:h(n),normal:h(s)}):this._inputPassColor.createPass(l,{color:h(o)}),u||this._device.queue.submit([l.finish()]),n&&s?{color:this._inputPassAux.getOutput("color"),albedo:this._inputPassAux.getOutput("albedo"),normal:this._inputPassAux.getOutput("normal")}:{color:this._inputPassColor.getOutput("color")}}forwardPacked(e,t,r,o,n,s,a,u=!1){let p=this._device;this._updatePasses(!1,u);let c=`${o}/${t.length}/${u}`,l=this._packedInputPipelines.get(c);if(!l){let m=cr(o,t.length,this._isHDR,this._hdrTransfer,u);l=p.createComputePipeline({label:"oidn/forward-packed",layout:"auto",compute:{module:p.createShaderModule({code:m}),entryPoint:"main"}}),this._packedInputPipelines.set(c,l)}let h=this._packedInputUniform??=p.createBuffer({label:"oidn/forward-packed/params",size:_o,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),d=new ArrayBuffer(_o);new Int32Array(d,0,6).set([n,s,a.width,a.height,a.x,a.y]),new Float32Array(d,24,1)[0]=this._inputScale,p.queue.writeBuffer(h,0,d);let f=p.createBindGroup({layout:l.getBindGroupLayout(0),entries:[...t,r,h].map((m,w)=>({binding:w,resource:{buffer:m}}))}),g=e.beginComputePass({label:"oidn/forward-packed"});g.setPipeline(l),g.setBindGroup(0,f),g.dispatchWorkgroups(Math.ceil(a.width/ae),Math.ceil(a.height/ae)),g.end()}inverse(e,t,r){let o=this._device,n=r??o.createCommandEncoder(),s=this._outputPass;return s.createPass(n,{color:{buffer:e,channels:4},raw:t instanceof GPUBuffer?{buffer:t,channels:4}:{texture:t,channels:4}}),r||this._device.queue.submit([n.finish()]),s.getOutput("color")}copyInputDataToOutput(e,t){let r=t??this._device.createCommandEncoder(),n=this._outputPass.getOutput("color"),s=this._copyPass;e instanceof GPUTexture?(s.setOutputBuffers({color:n}),s.createPass(r,{color:{texture:e,channels:4}})):r.copyBufferToBuffer(e,0,n,0,n.size),t||this._device.queue.submit([r.finish()])}bufferBytes(){return this._inputPassAux.bufferBytes()+this._inputPassColor.bufferBytes()+this._outputPass.bufferBytes()+this._copyPass.bufferBytes(!1)+(this._packedInputUniform?.size??0)}dispose(){this._packedInputUniform?.destroy(),this._packedInputPipelines.clear(),this._outputPass.dispose(),this._inputPassAux.dispose(),this._inputPassColor.dispose(),this._copyPass.dispose(!1)}};function Le(i,e){return Math.ceil(i/e)*e}function pi(i,e){return Math.floor(i/e)*e}function li(i,e,t){let r=Math.round(t*i/e),o=Math.round((t+1)*i/e);return{start:r,end:o}}function mt(i,e,t,r=0){let o=pi(i,16),n=Le(e,16),s=Le(t,16),a=Math.max(r,n-o),u=Math.min(o,s-a);return{start:u,end:u+a}}function wo(i){i.sort((o,n)=>o-n);let e=i[i.length-1],t=e,r=e*i.length;for(let o=1;o<i.length;o++){let n=i[o-1],s=n*o+e*(i.length-o);s<r&&(t=n,r=s)}return{smaller:t,largest:e,total:r}}function ze(i,e,t,r){if(!Number.isInteger(i)||i<=0||!Number.isInteger(e)||e<=0)throw new Error("Tile grid dimensions must be positive integers");if(!Number.isFinite(t)||t<=0)throw new Error("Maximum tile size must be positive");if(!Number.isFinite(r)||r<0)throw new Error("Tile overlap must be non-negative");let o=Math.max(16,pi(t,16)),n=Le(r,16),s=Math.max(1,Math.ceil(i/o)),a=Math.max(1,Math.ceil(e/o)),u=[],p=0,c=0;for(let f=0;f<a;f++){let g=li(e,a,f);for(let m=0;m<s;m++){let w=li(i,s,m),y={start:m===0?w.start:Math.max(0,w.start-n),end:m===s-1?w.end:Math.min(i,w.end+n)},v={start:f===0?g.start:Math.max(0,g.start-n),end:f===a-1?g.end:Math.min(e,g.end+n)},_=mt(y.start,y.end,i),$=mt(v.start,v.end,e),x={x:w.start,y:g.start,width:w.end-w.start,height:g.end-g.start},b={x:_.start,y:$.start,width:_.end-_.start,height:$.end-$.start};p=Math.max(p,x.width),c=Math.max(c,x.height),u.push({column:m,row:f,input:b,output:x})}}let l=()=>new Set(u.map(({input:f})=>`${f.width}x${f.height}`));if(l().size>2){let f=wo(u.slice(0,s).map(({input:v})=>v.width)),g=wo(u.filter(({column:v})=>v===0).map(({input:v})=>v.height)),m=f.largest*s*g.total,w=g.largest*a*f.total,y=m<=w;for(let{input:v}of u){let _=y||v.width>f.smaller?f.largest:f.smaller,$=!y||v.height>g.smaller?g.largest:g.smaller,x=mt(v.x,v.x+v.width,i,_),b=mt(v.y,v.y+v.height,e,$);v.x=x.start,v.width=x.end-x.start,v.y=b.start,v.height=b.end-b.start}}let h=l(),d=u.reduce((f,{input:g})=>f+g.width*g.height,0);return{columns:s,rows:a,overlap:n,maxOutputWidth:p,maxOutputHeight:c,inputPixelCount:d,inputShapeCount:h.size,tiles:u}}function lr(i){return Le(i/2,16)}function vo(i,e,t){let r=Le(t,16),o=Array.from({length:e},(a,u)=>{let p=li(i,e,u),c=u===0?p.start:Math.max(0,p.start-r),l=u===e-1?p.end:Math.min(i,p.end+r);return{output:p,input:mt(c,l,i)}}),n=Math.max(...o.map(({input:a})=>a.end-a.start)),s=o.map(({output:a,input:u})=>({inputX:mt(u.start,u.end,i,n).start,outputX:a.start,outputWidth:a.end-a.start}));return{inputWidth:n,overlap:e>1?r:0,windows:s}}function ci(i,e,t){return Math.min(Math.max(i,e),t)}function Us(i,e){let t=[...i].sort((r,o)=>r-o);return t[Math.ceil(t.length*e)-1]}var zt=class{enabled;maxTileSize;minTileSize;targetTileTimeMs;_tileSize;_adjustmentStep;_smoothedTileTimeMs;_completeExecutionsSinceChange=0;constructor(e,t=!0){let r=typeof t=="object"?t:{};this.enabled=t!==!1,this.maxTileSize=Math.max(16,pi(e,16)),this.minTileSize=ci(Le(r.minTileSize??256,16),16,this.maxTileSize),this.targetTileTimeMs=Math.max(1,r.targetTileTimeMs??16),this._adjustmentStep=Math.max(16,Le(r.adjustmentStep??16,16)),this._tileSize=this.enabled?ci(Le(r.initialTileSize??432,16),this.minTileSize,this.maxTileSize):this.maxTileSize}get tileSize(){return this._tileSize}observe(e){if(!this.enabled||e.length===0)return!1;let t=e.filter(s=>Number.isFinite(s)&&s>=0);if(t.length===0)return!1;let r=t.length>=3?t.slice(1):t,o=Us(r,.75);if(this._smoothedTileTimeMs=this._smoothedTileTimeMs===void 0?o:this._smoothedTileTimeMs*.65+o*.35,this._completeExecutionsSinceChange++,this._completeExecutionsSinceChange<2)return!1;let n=this._tileSize;return this._smoothedTileTimeMs>this.targetTileTimeMs*1.25?n-=this._adjustmentStep:this._smoothedTileTimeMs<this.targetTileTimeMs*.65&&(n+=this._adjustmentStep),n=ci(Le(n,16),this.minTileSize,this.maxTileSize),n===this._tileSize?!1:(this._tileSize=n,this._smoothedTileTimeMs=void 0,this._completeExecutionsSinceChange=0,!0)}};var $o=256*1024*1024,Rs=16*1024,Ds=1.2;function _t(i){return[...new Map(i.tiles.map(({input:e})=>[`${e.width}x${e.height}`,{width:e.width,height:e.height}])).values()]}function bo(i){return Math.max(..._t(i).map(({width:e,height:t})=>e*t))}var pr=class{width;height;_tileTimePerPixel;_recentRates=[];_active;_candidates;_allocationPixelLimit=1/0;_ranWholeTile=!1;constructor(e,t){this.width=e,this.height=t}get hasWarmTimings(){return this._recentRates.length>=2}observe(e,t,r=!1){e.tiles.length===1&&(this._ranWholeTile=!0);let o=this._candidates?.find(u=>u.plan===e);if((o!==this._active||r)&&(this._active=o,this._recentRates.length=0),r){this._tileTimePerPixel=void 0;return}let n=t.length>=3?1:0,s=t.slice(n).map((u,p)=>{let{input:c}=e.tiles[n+p];return u/(c.width*c.height)}).filter(u=>Number.isFinite(u)&&u>0).sort((u,p)=>u-p);if(!s.length)return;let a=s[Math.ceil(s.length*.75)-1];this._recentRates.push(a),this._recentRates.length>3&&this._recentRates.shift(),this._tileTimePerPixel=this._tileTimePerPixel===void 0?a:this._tileTimePerPixel*.65+a*.35}rejectAllocation(e){this._allocationPixelLimit=Math.min(this._allocationPixelLimit,bo(e)-1)}select(e,t,r,o,n,s,a=!1){let u=this._tileTimePerPixel;if(e.tiles.length<=1)return;let{_recentRates:p,_active:c}=this,l=({plan:m,largestPixels:w})=>w<=this._allocationPixelLimit&&m.tiles.length<e.tiles.length&&m.inputPixelCount<e.inputPixelCount,h=c&&l(c);if(u===void 0||!this.hasWarmTimings)return h?c.plan:void 0;let d=this._candidates??=this._buildCandidates(e.overlap,t,o,n,s),f=Math.max(u,...p.slice(-2)),g=d.find(m=>{let w=a&&!this._ranWholeTile&&m.plan.tiles.length===1;return l(m)&&m.largestPixels*f*(w?1:Ds)<=r});return h&&(p.length<3||u*c.largestPixels<=r||p.some(m=>m*c.largestPixels<=r))?g&&d.indexOf(g)<d.indexOf(c)?g.plan:c.plan:g?.plan}_buildCandidates(e,t,r,o,n){let{width:s,height:a}=this,u=Math.min(r.maxStorageBufferBindingSize,r.maxBufferSize),p=r.maxComputeWorkgroupsPerDimension,c=Math.max(80,s*a*16),l=c+o+Rs,h=[];if(c>u||l>=$o)return h;let d=m=>Math.ceil(m/16)*16,f=new Map,g=d(Math.max(s,a));for(;g>t;){let m=ze(s,a,g,e);if(g=d(Math.max(s/m.columns,a/m.rows))-16,Math.ceil(Math.max(m.maxOutputWidth,m.maxOutputHeight)/ae)>p)continue;let y=l,v=!0;for(let _ of _t(m)){let $=`${_.width}x${_.height}`;f.has($)||f.set($,n(_.width,_.height));let x=f.get($);if(!x||x.largestStorageBuffer>u||x.maxWorkgroups>p||Math.ceil(Math.max(_.width,_.height)/ae)>p){v=!1;break}y+=x.bytes}v&&y<=$o&&h.push({plan:m,largestPixels:bo(m),bytes:y})}return h.sort((m,w)=>m.plan.inputPixelCount-w.plan.inputPixelCount||m.plan.tiles.length-w.plan.tiles.length||m.bytes-w.bytes)}};function L(i,e){return{op:"conv2d",id:i,input:e,weight:`${i}.weight`,bias:`${i}.bias`,activation:"relu",padding:"same"}}function Ge(i,e){return{op:"maxPool2d",id:i,input:e,size:2,stride:2,padding:"same"}}function Fe(i,e){return{op:"upsample2d",id:i,input:e,scale:2,mode:"nearest"}}function Ye(i,e,t){return{op:"concat",id:i,inputs:[e,t],axis:"channels"}}var Gt={schemaVersion:1,id:"oidn-unet-small-v1",family:"oidn-unet-small",input:"input",output:"dec_conv0",receptiveField:174,nodes:[L("enc_conv0","input"),L("enc_conv1","enc_conv0"),Ge("pool1","enc_conv1"),L("enc_conv2","pool1"),Ge("pool2","enc_conv2"),L("enc_conv3","pool2"),Ge("pool3","enc_conv3"),L("enc_conv4","pool3"),Ge("pool4","enc_conv4"),L("enc_conv5a","pool4"),L("enc_conv5b","enc_conv5a"),Fe("up4","enc_conv5b"),Ye("concat4","up4","pool3"),L("dec_conv4a","concat4"),L("dec_conv4b","dec_conv4a"),Fe("up3","dec_conv4b"),Ye("concat3","up3","pool2"),L("dec_conv3a","concat3"),L("dec_conv3b","dec_conv3a"),Fe("up2","dec_conv3b"),Ye("concat2","up2","pool1"),L("dec_conv2a","concat2"),L("dec_conv2b","dec_conv2a"),Fe("up1","dec_conv2b"),Ye("concat1","up1","input"),L("dec_conv1a","concat1"),L("dec_conv1b","dec_conv1a"),L("dec_conv0","dec_conv1b")]},tt={schemaVersion:1,id:"oidn-unet-large-v1",family:"oidn-unet-large",input:"input",output:"dec_conv1c",receptiveField:202,nodes:[L("enc_conv1a","input"),L("enc_conv1b","enc_conv1a"),Ge("pool1","enc_conv1b"),L("enc_conv2a","pool1"),L("enc_conv2b","enc_conv2a"),Ge("pool2","enc_conv2b"),L("enc_conv3a","pool2"),L("enc_conv3b","enc_conv3a"),Ge("pool3","enc_conv3b"),L("enc_conv4a","pool3"),L("enc_conv4b","enc_conv4a"),Ge("pool4","enc_conv4b"),L("enc_conv5a","pool4"),L("enc_conv5b","enc_conv5a"),Fe("up4","enc_conv5b"),Ye("concat4","up4","pool3"),L("dec_conv4a","concat4"),L("dec_conv4b","dec_conv4a"),Fe("up3","dec_conv4b"),Ye("concat3","up3","pool2"),L("dec_conv3a","concat3"),L("dec_conv3b","dec_conv3a"),Fe("up2","dec_conv3b"),Ye("concat2","up2","pool1"),L("dec_conv2a","concat2"),L("dec_conv2b","dec_conv2a"),Fe("up1","dec_conv2b"),Ye("concat1","up1","input"),L("dec_conv1a","concat1"),L("dec_conv1b","dec_conv1a"),L("dec_conv1c","dec_conv1b")]},Ws=[Gt,tt];function Po(i){let e=new Set;for(let t of i.nodes)t.op==="conv2d"&&(e.add(t.weight),e.add(t.bias));return e}function ko(i){return i.desc.getByteSize()}function Io(i){return[...i].sort().join(", ")}function Ft(i,e=Ws){let t=e.filter(r=>{let o=Po(r);return[...o].some(n=>!i.has(n))?!1:r.allowAdditionalTensors===!0||[...i.keys()].every(n=>o.has(n))});if(t.length===1)return t[0];throw t.length>1?new Error(`Ambiguous OIDN model topology: ${t.map(r=>r.id).join(", ")}`):new Error(`Unsupported OIDN model topology. TZA tensors: ${Io([...i.keys()])}`)}function To(i,e,t){let r=i.get(e);if(!r)throw new Error(`Model ${t} is missing tensor ${e}`);if(r.data.byteLength!==ko(r))throw new Error(`Tensor ${e} has ${r.data.byteLength} bytes, expected ${ko(r)}`);return r}function dr(i,e=Ft(i)){if(e.schemaVersion!==1)throw new Error(`Unsupported model descriptor schema ${e.schemaVersion}`);let t=Po(e);if(!e.allowAdditionalTensors){let l=[...i.keys()].filter(h=>!t.has(h));if(l.length>0)throw new Error(`Model ${e.id} has unexpected tensors: ${Io(l)}`)}let r=new Map,o=new Map,n=new Map,s=new Set([e.input]),a,u,p=(l,h)=>{let d=r.get(l);if(d===void 0)throw new Error(`Model ${e.id} node ${h} reads unknown or forward value ${l}`);return d};for(let l of e.nodes){if(s.has(l.id))throw new Error(`Model ${e.id} produces duplicate value ${l.id}`);if(l.op==="conv2d"){let h=To(i,l.weight,e.id),d=To(i,l.bias,e.id),f=h.desc.dims;if(h.desc.layout!=="oihw"||f.length!==4)throw new Error(`Tensor ${l.weight} must use OIHW layout`);if(f[2]!==3||f[3]!==3)throw new Error(`Tensor ${l.weight} must use a 3x3 kernel`);if(d.desc.layout!=="x"||d.desc.dims.length!==1)throw new Error(`Tensor ${l.bias} must be a one-dimensional bias`);if(d.desc.dims[0]!==f[0])throw new Error(`Tensor ${l.bias} has ${d.desc.dims[0]} channels, expected ${f[0]}`);if(h.desc.dataType!==d.desc.dataType)throw new Error(`Weight and bias dtype differ for ${l.id}`);if(u&&u!==h.desc.dataType)throw new Error(`Mixed tensor dtypes are not supported by model ${e.id}`);u=h.desc.dataType,l.input===e.input&&a===void 0&&(a=f[1],r.set(e.input,a));let g=p(l.input,l.id);if(g!==f[1])throw new Error(`Tensor ${l.weight} expects ${f[1]} input channels, but ${l.input} provides ${g}`);r.set(l.id,f[0]),o.set(l.id,{weight:h,bias:d,inputChannels:f[1],outputChannels:f[0],kernelHeight:f[2],kernelWidth:f[3]}),n.set(l.id,{inputChannels:f[1],outputChannels:f[0]})}else if(l.op==="concat"){if(l.inputs.length<2)throw new Error(`Concat ${l.id} requires at least two inputs`);let h=l.inputs.reduce((d,f)=>d+p(f,l.id),0);r.set(l.id,h)}else r.set(l.id,p(l.input,l.id));s.add(l.id)}if(a===void 0||u===void 0)throw new Error(`Model ${e.id} has no convolution reading its input`);let c=r.get(e.output);if(c===void 0)throw new Error(`Model ${e.id} output ${e.output} is not produced`);if(c!==3)throw new Error(`Model ${e.id} must produce 3 channels, got ${c}`);return{spec:e,inputChannels:a,outputChannels:c,tensorDataType:u,channelsByValue:r,convChannels:n,convTensors:o}}function zs(i){return i.op==="concat"?i.inputs:[i.input]}function Gs(i){let e=new Map;for(let t of i.nodes)for(let r of zs(t)){let o=e.get(r)??[];o.push(t),e.set(r,o)}return e}function di(i,e,t){let r=i.get(e);if(!(r===void 0||r.length!==1||r[0].op!==t))return r[0]}function Xe(i,e={}){let t=i.spec,r=Gs(t),o=new Map(t.nodes.map(c=>[c.id,c])),n=new Set,s=new Map,a=0,u=0;if(e.fuseConvPool!==!1)for(let c of t.nodes){if(c.op!=="conv2d"||c.activation!=="relu")continue;let l=di(r,c.id,"maxPool2d");!l||l.op!=="maxPool2d"||l.size!==2||l.stride!==2||e.fuseConvPoolLayers&&!e.fuseConvPoolLayers.has(c.id)||(n.add(c.id),s.set(l.id,{op:"fusedConvReluMaxPool2d",id:l.id,input:c.input,conv:c,pool:l}),a++)}if(e.fuseUpsampleConcatConv!==!1)for(let c of t.nodes){if(c.op!=="conv2d")continue;let l=o.get(c.input);if(l?.op!=="concat"||l.inputs.length!==2||di(r,l.id,"conv2d")?.id!==c.id)continue;let h=i.channelsByValue.get(l.inputs[0]);if(h===void 0||h%4!==0)continue;let d=l.inputs.map(g=>{let m=o.get(g);return m?.op==="upsample2d"&&m.scale===2&&m.mode==="nearest"&&di(r,m.id,"concat")?.id===l.id?{value:m.input,upsample:m}:{value:g}});if(d.filter(g=>g.upsample).length===1){n.add(l.id);for(let g of l.inputs){let m=o.get(g);m?.op==="upsample2d"&&n.add(m.id)}s.set(c.id,{op:"fusedUpsampleConcatConv2d",id:c.id,inputs:d,conv:c}),u++}}let p=[];for(let c of t.nodes){let l=s.get(c.id);l?p.push(l):n.has(c.id)||p.push(c)}return{spec:t,nodes:p,fusions:{convPool:a,upsampleConcatConv:u}}}function Fs(i){return i.op==="concat"?i.inputs:i.op==="fusedUpsampleConcatConv2d"?i.inputs.map(e=>e.value):[i.input]}function So(i,e){return i.width===e.width&&i.height===e.height}function rt(i,e,t,r){if(!Number.isInteger(e)||e<=0||!Number.isInteger(t)||t<=0)throw new Error(`Invalid model input size ${e}x${t}`);let o=Xe(i,r),n={width:e,height:t,channels:i.inputChannels},s=new Map([[i.spec.input,n]]),a=[],u=(l,h)=>{let d=s.get(l);if(!d)throw new Error(`Planned node ${h} reads missing value ${l}`);return d};for(let l of o.nodes){let h;if(l.op==="conv2d"){let d=u(l.input,l.id);h={width:d.width,height:d.height,channels:i.convChannels.get(l.id).outputChannels}}else if(l.op==="maxPool2d"){let d=u(l.input,l.id);h={width:Math.ceil(d.width/2),height:Math.ceil(d.height/2),channels:d.channels}}else if(l.op==="upsample2d"){let d=u(l.input,l.id);h={width:d.width*2,height:d.height*2,channels:d.channels}}else if(l.op==="concat"){let d=l.inputs.map(f=>u(f,l.id));if(d.some(f=>!So(f,d[0])))throw new Error(`Concat ${l.id} has mismatched spatial shapes`);h={width:d[0].width,height:d[0].height,channels:d.reduce((f,g)=>f+g.channels,0)}}else if(l.op==="fusedConvReluMaxPool2d"){let d=u(l.input,l.id);h={width:Math.ceil(d.width/2),height:Math.ceil(d.height/2),channels:i.convChannels.get(l.conv.id).outputChannels}}else{let d=l.inputs.map(f=>{let g=u(f.value,l.id);return f.upsample?{...g,width:g.width*2,height:g.height*2}:g});if(d.some(f=>!So(f,d[0])))throw new Error(`Fused decoder ${l.id} has mismatched spatial shapes`);h={width:d[0].width,height:d[0].height,channels:i.convChannels.get(l.conv.id).outputChannels}}s.set(l.id,h),a.push(h)}let p=new Map;o.nodes.forEach((l,h)=>{for(let d of Fs(l))p.set(d,h)}),p.set(i.spec.output,o.nodes.length);let c=o.nodes.map((l,h)=>({node:l,outputShape:a[h],lastUse:p.get(l.id)??h}));return{...o,inputShape:n,valueShapes:s,plannedNodes:c}}var hi=[256,128,64,32,16,8,4,1],hr=448*1024*1024,fi=256*1024,Co=4,gi=64;function mi(i,e){let t=e.rows.end-e.rows.start;if(!e.node)return 25e6+t*i.image.inputShape.width*32;let{node:r,outputShape:o}=e.node,n=p=>Math.ceil(i.image.valueShapes.get(p).channels/4)*4,s=Math.ceil(o.channels/4)*4,a;r.op==="fusedUpsampleConcatConv2d"?a=r.inputs.reduce((p,{value:c,upsample:l})=>p+n(c)*(l?4:9),0):a=n(xt(r)[0])*(r.op==="maxPool2d"?1:9);let u=r.op==="fusedConvReluMaxPool2d"?r.pool.stride**2:1;return 25e6+t*o.width*s*a*u}function Mo(i,e){let t=i.jobs.flatMap(r=>{if(!r.node)return[r];let{start:o,end:n}=r.rows,s=n-o,a=mi(i,r),u=Math.max(1,Math.floor(s*3e9/a)),c=e&&r.stage>=1&&r.stage<=3?Math.min(u,Math.ceil(r.node.outputShape.height/2)):u;if(c>=s)return[r];let l=Math.max(1,c-c%2),h=[];for(let d=o;d<n;d+=l)h.push({...r,rows:{start:d,end:Math.min(n,d+l)}});return h});return{...i,jobs:t}}function xt(i){switch(i.op){case"fusedUpsampleConcatConv2d":return i.inputs.map(({value:e})=>e);case"conv2d":case"fusedConvReluMaxPool2d":case"maxPool2d":return[i.input];default:throw new Error(`Unsupported layered operator ${i.op}`)}}function Ys(i,e){let t=(r,o)=>({start:r-1,end:o+1});switch(i.op){case"conv2d":return[t(e.start,e.end)];case"maxPool2d":return[{start:e.start*i.stride,end:(e.end-1)*i.stride+i.size}];case"fusedConvReluMaxPool2d":return[t(e.start*i.pool.stride,(e.end-1)*i.pool.stride+i.pool.size)];case"fusedUpsampleConcatConv2d":{let{start:r,end:o}=t(e.start,e.end);return i.inputs.map(({upsample:n})=>n?{start:Math.floor(r/n.scale),end:Math.ceil(o/n.scale)}:{start:r,end:o})}default:throw new Error(`Unsupported layered operator ${i.op}`)}}function Xs(i,e,t){let r=new Map([[e.at(-1).node.id,t]]);for(let{node:o}of e.toReversed()){let n=Ys(o,r.get(o.id));xt(o).forEach((s,a)=>{let{start:u,end:p}=n[a],c=r.get(s);r.set(s,{start:Math.max(0,Math.min(u,c?.start??u)),end:Math.min(i.valueShapes.get(s).height,Math.max(p,c?.end??p))})})}return r}function Ao(i){let e=i.plannedNodes,t=i.inputShape.width,r=h=>e.findIndex(({outputShape:d})=>d.width*h===t),o=h=>e.findLastIndex(({outputShape:d})=>d.width*h===t),n=r(2),s=r(4),a=o(4),u=o(2);if(!(0<n&&n<s&&s<a&&a<u&&u<e.length-1))return;let p=[e.slice(0,n+1),e.slice(n+1,s+1),e.slice(s+1,a+1),e.slice(a+1,u+1),e.slice(u+1)],c=p.map(h=>h.at(-1).node.id),l=[[],[c[0]],[c[1]],[c[0],c[2]],[c[3]]];for(let[h,d]of p.entries()){let f=new Set([...l[h],...h===0||h===4?[i.spec.input]:[]]);for(let{node:g}of d){if(!xt(g).every(m=>f.has(m)))return;f.add(g.id)}}return p}function Eo(i,e,t,r){let o=i.width*e*Math.ceil(i.channels/4)*4*t;return Math.ceil(o/r)*r}function Oo(i,e){let t=Ao(i);if(t)return[0,2,3].reduce((r,o)=>{let{outputShape:n}=t[o].at(-1);return r+Eo(n,n.height,2,e)},0)}function Bo(i,e,t,r){let o=[...t].sort((s,a)=>a[1]-s[1]),n=new Map;r&&n.set(r,{offset:0,size:t.get(r)});for(let[s,a]of o){if(s===r)continue;let u=e.get(s),p=[...n].filter(([l])=>{let h=e.get(l);return h.first<=u.last&&h.last>=u.first}).map(([,l])=>l).sort((l,h)=>l.offset-h.offset),c=0;for(let l of p){if(c+a<=l.offset)break;c=Math.max(c,l.offset+l.size)}n.set(s,{offset:c,size:a})}for(let[s,a]of n)i.set(s,a);return Math.max(0,...[...n.values()].map(({offset:s,size:a})=>s+a))}function No(i,e,t,r,o,n=[{inputX:0,outputX:0,outputWidth:e}],s=0){let a=Ao(i);if(!a)return;let u=a.map(T=>T.at(-1).node.id),p=new Map,c=new Map,l=Array.from({length:a.length},()=>new Map),h=new Map,d=[],f=0,g=(T,M)=>{let J=i.valueShapes.get(T);return Eo(J,M??J.height,T===i.spec.output?4:2,o)},m=new Set(u.slice(0,-1));for(let T of m)p.set(T,g(T));let w=T=>{let M=c.get(T);M?M.last=d.length:c.set(T,{first:d.length,last:d.length})},y=T=>{for(let M of T.inputs)w(M.surface);T.output&&w(T.output.surface),d.push(T)};for(let[T,M]of a.entries()){let J=T!==2,A=T===1||T===3,ee=T===0||T===4,re=M.at(-1).outputShape.height,Ce=J?Math.max(1,Math.floor(r*re/i.inputShape.height)):re,De=[];for(let le=0;le<re;le+=Ce)De.push(Xs(i,M,{start:le,end:Math.min(le+Ce,re)}));let Qe=new Map;if(A)for(let{node:le}of M.slice(0,-1)){let N=Math.max(...De.map(z=>{let{start:U,end:H}=z.get(le.id);return H-U}))+2;Qe.set(le.id,N),l[T].set(le.id,g(le.id,N))}let Ze=new Map;for(let[le,N]of De.entries()){let z=U=>{if(m.has(U))return{surface:U,origin:0,ring:0};let H=Qe.get(U);if(H)return{surface:U,origin:0,ring:H};let ye=N.get(U),We=`${T}/${le}/${U}`;return l[T].set(We,g(U,ye.end-ye.start)),{surface:We,origin:ye.start,ring:0}};if(ee){let U=N.get(i.spec.input);y({kind:"pack",column:0,stage:T,rows:U,inputs:[],output:z(i.spec.input)}),f+=(U.end-U.start)*i.inputShape.width}for(let U of M){let{node:H}=U,{start:ye,end:We}=N.get(H.id),Rt=A?Math.max(ye,Ze.get(H.id)??0):ye;Rt!==We&&(y({kind:"network",column:0,stage:T,node:U,rows:{start:Rt,end:We},inputs:xt(H).map(z),output:z(H.id)}),Ze.set(H.id,We))}if(T===4){let{start:U,end:H}=N.get(i.spec.output);U<t&&y({kind:"output",column:0,stage:T,rows:{start:U,end:Math.min(H,t)},inputs:[z(i.spec.output)]})}}}let[v,_,$,x]=u,b=p.get(v),I=p.get($),k=p.get(x),B=p.get(_);l[1].set(_,B),l[2].set(_,B);let C=l.map((T,M)=>{if(M===1||M===3)return[...T.values()].reduce((A,ee)=>A+ee,0);if(M===2)return Bo(h,c,T,_);let J=new Map;for(let[A,ee]of T){let ve=A.split("/",2).join("/"),re=J.get(ve);re||J.set(ve,re=new Map),re.set(A,ee)}return Math.max(...[...J.values()].map(A=>Bo(h,c,A)))}),S=Math.max(b+C[0],b+C[1],b+I+C[2],b+I+k+C[3],k+C[4]);h.set(v,{size:b,offset:S-b}),h.set($,{size:I,offset:S-b-I}),h.set(x,{size:k,offset:0});let P=B;for(let[T,M]of l[1])T!==_&&(h.set(T,{size:M,offset:P}),P+=M);P=k;for(let[T,M]of l[3])h.set(T,{size:M,offset:P}),P+=M;for(let T of l[4].keys())h.get(T).offset+=k;let O=Math.max(80,e*t*16),Q=Math.max(O,...[...h.values()].map(({size:T})=>T));return{image:i,columns:n,overlap:s,surfaces:h,arenaBytes:S,outputBytes:O,largestBinding:Q,band:r,jobs:n.flatMap((T,M)=>d.map(J=>({...J,column:M}))),inputPixelCount:f*n.length}}var fr=class{_rates=new Map;_rate(e){let t=this._rates.get(e);if(!t?.length)return 1e-9;let r=t.toSorted((o,n)=>o-n);return r[Math.ceil(r.length*.75)-1]}next(e,t,r){let o=t,n=0,s=new Map;for(;o<e.length;){let{stage:a,work:u}=e[o],p=s.get(a)??this._rate(a),c=p*u;if(o>t&&(n+c)*1.2>r)break;n+=c,s.set(a,p),o++}return{end:o,expected:n,stageRates:s}}observe(e,t){if(!(t>0&&Number.isFinite(t)))return;let r=Math.max(.25,Math.min(4,t/e.expected));for(let[o,n]of e.stageRates){let s=n*r,a=this._rates.get(o);a||this._rates.set(o,a=[]),a.push(s),a.length>8&&a.shift()}}};function Y(i){return i?.arena?"read_write":"read"}function be(i){return i?.rows?`
  firstRow: u32, endRow: u32, inputOrigin0: u32, inputOrigin1: u32,
  outputOrigin: u32, inputRing0: u32, inputRing1: u32, outputRing: u32,`:""}function Lo(i,e,t,r){switch(e){case"image":return i;case"window":return`(${i} - params.${t})`;case"ring":return`(${i} % params.${r})`}}function ke(i,e,t=0){let r=i?.rows;return r?Lo(e,r.inputs[t],`inputOrigin${t}`,`inputRing${t}`):e}function we(i,e){let t=i?.rows;return t?Lo(e,t.output,"outputOrigin","outputRing"):e}function gr(i){let e=i?.rows;return(i?.arena?"arena/":"")+(e?`rows/${e.inputs.join("+")}/${e.output}/`:"")}var Ro={arena:!0};function Uo({origin:i,ring:e}){return e?"ring":i?"window":"image"}function Do(i,e){let{start:t,end:r}=i.rows;return t===0&&r===e&&i.inputs.every(({origin:o,ring:n})=>!o&&!n)&&i.output.origin===0&&i.output.ring===0}function Wo(i){return{arena:!0,rows:{inputs:i.inputs.map(Uo),output:Uo(i.output)}}}function zo(i,e,t,r){let{start:o,end:n}=t.rows,s=n-o;switch(i.kind){case"gemm":return[Math.ceil(r.width*s/i.width),e[1],e[2]];case"subpixel":{let a=Math.ceil(n/2)-Math.floor(o/2);return[Math.ceil(Math.ceil(r.width/2)*a/i.width),e[1],e[2]]}case"quad-decoder":case"quad":return[e[0],Math.ceil((s+o%2)/i.height),1];case"quad-pool":return[e[0],Math.ceil(s*2/i.height),1];case"pool":case"rgb":return[e[0],Math.ceil(s/8),e[2]]}}var Yt=i=>Math.ceil(i.channels/4),Go=(i,e)=>[Math.ceil(i/8),Math.ceil(e/8),1],Xt=4096,_i=class{_resources;_queries=[];_resolve;_readback;_indices=new Map;constructor(e,t,r){this._resources=t;for(let[n,s]of r.entries()){let a=s.node?.node;if(!a)continue;let u=a.op==="fusedConvReluMaxPool2d"?`${a.conv.id}+${a.id}`:a.id;this._indices.set(n,{index:this._indices.size*2,id:u})}let o=this._indices.size*2;try{for(let n=0;n<o;n+=Xt)this._queries.push(t.track("gpu-query-set",e.createQuerySet({type:"timestamp",count:Math.min(Xt,o-n)})));this._resolve=t.track("gpu-buffer",e.createBuffer({size:o*8,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC})),this._readback=t.track("gpu-buffer",e.createBuffer({size:o*8,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}))}catch(n){throw this.dispose(),n}}writes(e){let t=this._indices.get(e);if(!t)return;let r=t.index%Xt;return{querySet:this._queries[Math.floor(t.index/Xt)],beginningOfPassWriteIndex:r,endOfPassWriteIndex:r+1}}resolve(e){for(let[t,r]of this._queries.entries())e.resolveQuerySet(r,0,r.count,this._resolve,t*Xt*8);e.copyBufferToBuffer(this._resolve,0,this._readback,0,this._readback.size)}async read(){await this._readback.mapAsync(GPUMapMode.READ);let e=new BigUint64Array(this._readback.getMappedRange()),t=new Map;for(let{index:o,id:n}of this._indices.values()){let s=Number(e[o+1]-e[o])/1e6;t.set(n,(t.get(n)??0)+s)}let r=[...t].map(([o,n])=>({id:o,durationMs:n}));return{totalMs:r.reduce((o,n)=>o+n.durationMs,0),layers:r}}dispose(){let{_resolve:e,_readback:t}=this;t?.mapState==="mapped"&&t.unmap();for(let r of this._queries)this._resources.release("gpu-query-set",r,()=>r.destroy());e&&this._resources.release("gpu-buffer",e,()=>e.destroy()),t&&this._resources.release("gpu-buffer",t,()=>t.destroy())}},yt=class i{_device;_resources;plan;width;height;output;_jobs;_arena;_params;_pacing=new fr;_work;_lastBindings;_lastAlpha=!1;_inputScale=1;_disposed=!1;static describe(e,t,r,o,n,s,a){let u=e.image.inputShape.channels/3,p={key:`rows/pack/${u}/${o}/${n}`,code:cr("fp16",u,o,n)},c={key:`${p.key}/alpha`,code:cr("fp16",u,o,n,!0)},l={key:`rows/output/${o}/${n}`,code:ui(o,n)},h={key:`${l.key}/alpha`,code:ui(o,n,!0)},d=new Map,f=new Map,g=(w,y,v)=>{let _=`${gr(v)}${y.spec.key}`,$=f.get(_);return $||($=a(w,v),f.set(_,$)),$},m=[];for(let w of e.jobs){let{rows:{start:y,end:v}}=w,_=e.image.inputShape.width,{inputX:$,outputX:x,outputWidth:b}=e.columns[w.column];if(w.kind==="pack"){m.push({job:w,pipeline:p,alpha:c,groups:Go(_,v-y),params:[t,r,_,v-y,$,y,0],scaleWord:6});continue}if(w.kind==="output"){m.push({job:w,pipeline:l,alpha:h,groups:Go(b,v-y),params:[t,_,y,v-y,w.inputs[0].origin,0,x,$,b],scaleWord:5});continue}let{node:I,outputShape:k}=w.node,B=d.get(I.id);B||(B=s(I,k),d.set(I.id,B));let[C,S]=xt(I).map(Q=>e.image.valueShapes.get(Q)),P;if(S?P=[k.width,k.height,Yt(k),Yt(C)+Yt(S),C.width,C.height,S.width,S.height]:(P=[C.width,C.height,k.width,k.height],I.op!=="maxPool2d"&&!B.spec.quad&&P.push(Yt(C)),B.spec.quad||P.push(Yt(k))),Do(w,k.height)){m.push({job:w,pipeline:g(I,B,Ro),groups:B.dispatch,params:P,node:B});continue}let O=g(I,B,Wo(w));m.push({job:w,pipeline:O,groups:zo(O.rowTile,B.dispatch,w,k),params:[y,v,w.inputs[0].origin,w.inputs[1]?.origin??0,w.output.origin,w.inputs[0].ring,w.inputs[1]?.ring??0,w.output.ring,...P],node:B})}return m}static uniformStride(e){return Math.ceil(64/e.minUniformBufferOffsetAlignment)*e.minUniformBufferOffsetAlignment}constructor(e,t,r,o,n,s,a,u){this._device=e,this._resources=t,this.plan=r,this.width=o,this.height=n,this.output=s,this._work=r.jobs.map(l=>({stage:l.stage,work:mi(r,l)})),this._arena=t.track("gpu-buffer",e.createBuffer({label:"oidn/rows/activations",size:r.arenaBytes,usage:GPUBufferUsage.STORAGE}));let p=i.uniformStride(e.limits),c;try{this._params=c=t.track("gpu-buffer",e.createBuffer({label:"oidn/rows/params",size:p*a.length,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST,mappedAtCreation:!0}));let l=c.getMappedRange(),h=new Uint32Array(l),d=new Float32Array(l);for(let[f,g]of a.entries())h.set(g.params,f*p/4),g.scaleWord!==void 0&&(d[f*p/4+g.scaleWord]=this._inputScale);c.unmap(),this._jobs=a.map((f,g)=>{let{job:m}=f,w=m.inputs.map(({surface:x})=>this._binding(x));f.node?.weights&&f.node.bias&&w.push({buffer:f.node.weights},{buffer:f.node.bias}),m.output&&w.push(this._binding(m.output.surface)),w.push({buffer:this._params,offset:g*p,size:Math.ceil(f.params.length/4)*16});let y=u.get(f.pipeline.key),v=f.alpha&&u.get(f.alpha.key),_=w.map((x,b)=>({resource:x,binding:b})),$=m.kind==="network"?this._bindings(y,_):void 0;return{spec:f,pipeline:y,alphaPipeline:v,inputs:_,group:$}})}catch(l){throw t.release("gpu-buffer",c,()=>c.destroy()),t.release("gpu-buffer",this._arena,()=>this._arena.destroy()),l}}_binding(e){return{buffer:this._arena,...this.plan.surfaces.get(e)}}_bindings(e,t){return this._device.createBindGroup({layout:e.getBindGroupLayout(0),entries:t})}createProfile(){return new _i(this._device,this._resources,this.plan.jobs)}setInputScale(e){if(e===this._inputScale)return;this._inputScale=e;let t=i.uniformStride(this._device.limits),r=new Float32Array([e]);for(let[o,{spec:n}]of this._jobs.entries())n.scaleWord!==void 0&&this._device.queue.writeBuffer(this._params,o*t+n.scaleWord*4,r)}nextBatch(e,t){return this._pacing.next(this._work,e,t)}observeBatch(e,t){this._pacing.observe(e,t)}_pipeline(e,t){return t?e.alphaPipeline??e.pipeline:e.pipeline}submit(e,t,r,o,n,s){if(this._disposed)throw new Error("Layered OIDN workspace is disposed");if(!this._lastBindings||n!==this._lastAlpha||e.some((u,p)=>this._lastBindings[p]!==u)){for(let u of this._jobs){if(u.spec.job.kind==="network")continue;let p=u.spec.job.kind==="pack"?[...e.map(c=>({buffer:c})),...u.inputs.map(({resource:c})=>c)]:[u.inputs[0].resource,{buffer:e[0]},{buffer:this.output},u.inputs[1].resource];u.group=this._bindings(this._pipeline(u,n),p.map((c,l)=>({resource:c,binding:l})))}this._lastBindings=[...e],this._lastAlpha=n}let a=this._device.createCommandEncoder({label:"oidn/rows"});o&&a.copyBufferToBuffer(e[0],0,this.output,0,this.width*this.height*16);for(let u=t;u<r;u++){let p=this._jobs[u],{spec:c,group:l}=p,h=this._pipeline(p,n),d=c.job.node?.node.id??c.job.kind,f=a.beginComputePass({label:`oidn/rows/${d}`,timestampWrites:s?.writes(u)});f.setPipeline(h),f.setBindGroup(0,l),f.dispatchWorkgroups(...c.groups),f.end()}r===this._jobs.length&&s?.resolve(a),this._device.queue.submit([a.finish()])}get bytes(){return this._params.size+this._arena.size+this.output.size}dispose(){this._disposed=!0;for(let e of[this._params,this._arena,this.output])this._resources.release("gpu-buffer",e,()=>e.destroy());this._lastBindings=void 0}};var ie={MAP_READ:1,MAP_WRITE:2,COPY_SRC:4,COPY_DST:8,INDEX:16,VERTEX:32,UNIFORM:64,STORAGE:128,INDIRECT:256,QUERY_RESOLVE:512},xi={READ:1,WRITE:2};var wt=class{_stats=new Map;track(e,t){let r=this._stats.get(e);return r||(r={created:0,destroyed:0,live:0,peakLive:0,resources:new Set},this._stats.set(e,r)),r.resources.has(t)||(r.resources.add(t),r.created++,r.live++,r.peakLive=Math.max(r.peakLive,r.live)),t}release(e,t,r){if(!t)return!1;let o=this._stats.get(e);if(!o?.resources.delete(t))return!1;try{r()}finally{o.destroyed++,o.live--}return!0}snapshot(e=0){let t=0,r=0,o=0,n=0,s={};for(let[a,u]of this._stats){let p={created:u.created,destroyed:u.destroyed,live:u.live,peakLive:u.peakLive};s[a]=p,t+=p.live,r+=p.created,o+=p.destroyed,n+=p.peakLive}return{live:t,created:r,destroyed:o,peakLive:n,pending:e,byKind:s}}};var Ae=8,it=Ae+2,Fo=9;function yi(i,e,t=!1){let r=i==="fp16"?2:4,o=it*it*e,n=t?Fo*e*4:0;return(o+n)*4*r}function Hs(i){return i==="fp16"?"vec4<f16>":"vec4<f32>"}function js(i){return i==="fp16"?`enable f16;
`:""}function Vs(i,e,t){let r=o=>`${t}[weightBase + ${o}u]`;return i==="fp16"?`
        let inputValue = vec4<f16>(${e});
        var partial = vec4<f16>(0.0h);
        partial = fma(${r(0)}, vec4<f16>(inputValue.x), partial);
        partial = fma(${r(1)}, vec4<f16>(inputValue.y), partial);
        partial = fma(${r(2)}, vec4<f16>(inputValue.z), partial);
        partial = fma(${r(3)}, vec4<f16>(inputValue.w), partial);
        acc += vec4<f32>(partial);
`:`
        let inputValue = vec4<f32>(${e});
        acc = fma(vec4<f32>(${r(0)}), vec4<f32>(inputValue.x), acc);
        acc = fma(vec4<f32>(${r(1)}), vec4<f32>(inputValue.y), acc);
        acc = fma(vec4<f32>(${r(2)}), vec4<f32>(inputValue.z), acc);
        acc = fma(vec4<f32>(${r(3)}), vec4<f32>(inputValue.w), acc);
`}function Yo(i,e,t,r=!1,o){if(!Number.isInteger(t)||t<1)throw new Error(`Final RGB shader requires positive input blocks, got ${t}`);let n=Hs(i),s="vec4<f32>",a=it*it*t,u=Fo*t*4,p=e==="relu"?"max(acc, vec4<f32>(0.0))":"acc",c=Vs(i,"inputTile[patchBase + inputBlock]",r?"weightTile":"weights"),l=o?.rows!==void 0,h=l?"(gid.y + params.firstRow)":"gid.y";return`${js(i)}
struct Params {${be(o)}
  inputWidth: u32,
  inputHeight: u32,
  outputWidth: u32,
  outputHeight: u32,
  inputBlocks: u32,
  outputBlocks: u32,
}

@group(0) @binding(0) var<storage, ${Y(o)}> inputData: array<${n}>;
@group(0) @binding(1) var<storage, read> weights: array<${n}>;
@group(0) @binding(2) var<storage, read> bias: array<vec4<f32>>;
@group(0) @binding(3) var<storage, read_write> outputData: array<${s}>;
@group(0) @binding(4) var<uniform> params: Params;

var<workgroup> inputTile: array<${n}, ${a}>;
${r?`var<workgroup> weightTile: array<${n}, ${u}>;`:""}

@compute @workgroup_size(${Ae}, ${Ae}, 1)
fn main(
  @builtin(local_invocation_id) localId: vec3<u32>,
  @builtin(global_invocation_id) gid: vec3<u32>,
  @builtin(workgroup_id) workgroupId: vec3<u32>
) {
  let localLinear = localId.y * ${Ae}u + localId.x;
  for (
    var loadIndex = localLinear;
    loadIndex < ${a}u;
    loadIndex += ${Ae*Ae}u
  ) {
    let tilePixel = loadIndex / ${t}u;
    let inputBlock = loadIndex % ${t}u;
    let tileX = tilePixel % ${it}u;
    let tileY = tilePixel / ${it}u;
    let inputX = i32(workgroupId.x * ${Ae}u + tileX) - 1;
    let inputY = i32(workgroupId.y * ${Ae}u + tileY${l?" + params.firstRow":""}) - 1;
    var value = ${n}(0.0);
    if (
      inputX >= 0 && inputX < i32(params.inputWidth) &&
      inputY >= 0 && inputY < i32(params.inputHeight)
    ) {
      let inputIndex =
        (${ke(o,"u32(inputY)")} * params.inputWidth + u32(inputX)) *
        ${t}u + inputBlock;
      value = inputData[inputIndex];
    }
    inputTile[loadIndex] = value;
  }

${r?`  for (
    var loadIndex = localLinear;
    loadIndex < ${u}u;
    loadIndex += ${Ae*Ae}u
  ) {
    weightTile[loadIndex] = weights[loadIndex];
  }

`:""}  // Out-of-range invocations must reach this barrier before returning.
  workgroupBarrier();

  let outputInBounds =
    gid.x < params.outputWidth &&
    ${h} < params.${l?"endRow":"outputHeight"} &&
    gid.z < params.outputBlocks;
  if (!outputInBounds) {
    return;
  }

  var acc = bias[gid.z];
  for (var ky = 0u; ky < 3u; ky++) {
    let inputY = i32(${h}) + i32(ky) - 1;
    if (inputY < 0 || inputY >= i32(params.inputHeight)) {
      continue;
    }
    for (var kx = 0u; kx < 3u; kx++) {
      let inputX = i32(gid.x) + i32(kx) - 1;
      if (inputX < 0 || inputX >= i32(params.inputWidth)) {
        continue;
      }
      let patchBase =
        ((localId.y + ky) * ${it}u + localId.x + kx) *
        ${t}u;
      for (var inputBlock = 0u; inputBlock < ${t}u; inputBlock++) {
        let weightBase =
          ((ky * 3u + kx) * ${t}u + inputBlock) * 4u;
        ${c}
      }
    }
  }

  let outputIndex =
    (${we(o,h)} * params.outputWidth + gid.x) * 1u + gid.z;
  outputData[outputIndex] = ${p};
}
`}function Ht(i,e){return Math.ceil(i/e)*e}function R(i){return Math.ceil(i/4)}function D(i){return i==="fp16"?"vec4<f16>":"vec4<f32>"}function pe(i){return i==="fp16"?`enable f16;
`:""}function oe(i,e){return e==="fp16"?`vec4<f16>(${i})`:i}function ue(i,e){return e==="relu"?`max(${i}, vec4<f32>(0.0))`:i}function ot(i,e,t){return t==="fp32"?`
let inputValue = vec4<f32>(${i});
let weightBase = ${e};
acc = fma(vec4<f32>(weights[weightBase]), vec4<f32>(inputValue.x), acc);
acc = fma(vec4<f32>(weights[weightBase + 1u]), vec4<f32>(inputValue.y), acc);
acc = fma(vec4<f32>(weights[weightBase + 2u]), vec4<f32>(inputValue.z), acc);
acc = fma(vec4<f32>(weights[weightBase + 3u]), vec4<f32>(inputValue.w), acc);
`:`
let inputValue = vec4<f16>(${i});
let weightBase = ${e};
var partial = vec4<f16>(0.0h);
partial = fma(weights[weightBase], vec4<f16>(inputValue.x), partial);
partial = fma(weights[weightBase + 1u], vec4<f16>(inputValue.y), partial);
partial = fma(weights[weightBase + 2u], vec4<f16>(inputValue.z), partial);
partial = fma(weights[weightBase + 3u], vec4<f16>(inputValue.w), partial);
acc += vec4<f32>(partial);
`}function Xo(i,e,t){let r=t==="fp16"?"vec4<f16>":"vec4<f32>",o=t==="fp16"?`var partial = vec4<f16>(0.0h);
partial = fma(subgroupBroadcast(weights[weightBase], 0u), ${r}(inputValue.x), partial);
partial = fma(subgroupBroadcast(weights[weightBase + 1u], 0u), ${r}(inputValue.y), partial);
partial = fma(subgroupBroadcast(weights[weightBase + 2u], 0u), ${r}(inputValue.z), partial);
partial = fma(subgroupBroadcast(weights[weightBase + 3u], 0u), ${r}(inputValue.w), partial);
acc += vec4<f32>(partial);`:`acc = fma(subgroupBroadcast(weights[weightBase], 0u), vec4<f32>(inputValue.x), acc);
acc = fma(subgroupBroadcast(weights[weightBase + 1u], 0u), vec4<f32>(inputValue.y), acc);
acc = fma(subgroupBroadcast(weights[weightBase + 2u], 0u), vec4<f32>(inputValue.z), acc);
acc = fma(subgroupBroadcast(weights[weightBase + 3u], 0u), vec4<f32>(inputValue.w), acc);`;return`
let inputValue = ${r}(${i});
let weightBase = ${e};
${o}
`}var jt=[[-1,0],[0,1]],wi=[[[0],[1,2]],[[0,1],[2]]],Ee=16;function Ho(i,e,t,r,o,n){let s=D(i),a=D(i),u=D(e),p=oe(ue("acc",t),e);return`${pe(i)}
struct Params {
  inputWidth: u32,
  inputHeight: u32,
  outputWidth: u32,
  outputHeight: u32,
  inputBlocks: u32,
  outputBlocks: u32,
}

@group(0) @binding(0) var<storage, ${Y(n)}> inputData: array<${s}>;
@group(0) @binding(1) var<storage, read> weights: array<${a}>;
@group(0) @binding(2) var<storage, read> bias: array<vec4<f32>>;
@group(0) @binding(3) var<storage, read_write> outputData: array<${u}>;
@group(0) @binding(4) var<uniform> params: Params;

@compute @workgroup_size(${8}, ${8}, 1)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  if (gid.x >= params.outputWidth || gid.y >= params.outputHeight || gid.z >= ${o}u) {
    return;
  }
  var acc = bias[gid.z];
  for (var ky = 0u; ky < 3u; ky++) {
    let inputY = i32(gid.y) + i32(ky) - 1;
    if (inputY < 0 || inputY >= i32(params.inputHeight)) { continue; }
    for (var kx = 0u; kx < 3u; kx++) {
      let inputX = i32(gid.x) + i32(kx) - 1;
      if (inputX < 0 || inputX >= i32(params.inputWidth)) { continue; }
      let pixelBase = (u32(inputY) * params.inputWidth + u32(inputX)) * ${r}u;
      for (var inputBlock = 0u; inputBlock < ${r}u; inputBlock++) {
        ${ot("inputData[pixelBase + inputBlock]",`((((gid.z * 3u + ky) * 3u + kx) * ${r}u + inputBlock) * 4u)`,i)}
      }
    }
  }
  let outputIndex = (gid.y * params.outputWidth + gid.x) * ${o}u + gid.z;
  outputData[outputIndex] = ${p};
}
`}function jo(i,e,t,r,o,n){let s=D(i),a=D(i),u=D(e),p=oe(ue("acc",t),e);return`${pe(i)}
enable subgroups;
struct Params {
  inputWidth: u32,
  inputHeight: u32,
  outputWidth: u32,
  outputHeight: u32,
  inputBlocks: u32,
  outputBlocks: u32,
}
@group(0) @binding(0) var<storage, ${Y(n)}> inputData: array<${s}>;
@group(0) @binding(1) var<storage, read> weights: array<${a}>;
@group(0) @binding(2) var<storage, read> bias: array<vec4<f32>>;
@group(0) @binding(3) var<storage, read_write> outputData: array<${u}>;
@group(0) @binding(4) var<uniform> params: Params;

@compute @workgroup_size(${8}, ${8}, 1)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let outputInBounds =
    gid.x < params.outputWidth && gid.y < params.outputHeight;
  var acc = bias[gid.z];
  for (var ky = 0u; ky < 3u; ky++) {
    let inputY = i32(gid.y) + i32(ky) - 1;
    let clampedY = u32(clamp(inputY, 0, i32(params.inputHeight) - 1));
    for (var kx = 0u; kx < 3u; kx++) {
      let inputX = i32(gid.x) + i32(kx) - 1;
      let clampedX = u32(clamp(inputX, 0, i32(params.inputWidth) - 1));
      let inputInBounds =
        outputInBounds && inputX >= 0 && inputY >= 0 &&
        inputX < i32(params.inputWidth) && inputY < i32(params.inputHeight);
      let pixelBase =
        (clampedY * params.inputWidth + clampedX) * ${r}u;
      for (var inputBlock = 0u; inputBlock < ${r}u; inputBlock++) {
        ${Xo(`select(${s}(0.0), inputData[pixelBase + inputBlock], inputInBounds)`,`((((gid.z * 3u + ky) * 3u + kx) * ${r}u + inputBlock) * 4u)`,i)}
      }
    }
  }
  if (outputInBounds) {
    let outputIndex =
      (gid.y * params.outputWidth + gid.x) * ${o}u + gid.z;
    outputData[outputIndex] = ${p};
  }
}
`}function Vo(i,e,t,r,o,n){let s=D(i),a=D(e),u=oe(ue("acc",t),e),p=100*r,c=64;return`${pe(i)}
struct Params {
  inputWidth: u32,
  inputHeight: u32,
  outputWidth: u32,
  outputHeight: u32,
  inputBlocks: u32,
  outputBlocks: u32,
}
@group(0) @binding(0) var<storage, ${Y(n)}> inputData: array<${s}>;
@group(0) @binding(1) var<storage, read> weights: array<${s}>;
@group(0) @binding(2) var<storage, read> bias: array<vec4<f32>>;
@group(0) @binding(3) var<storage, read_write> outputData: array<${a}>;
@group(0) @binding(4) var<uniform> params: Params;

var<workgroup> inputPatch: array<${s}, ${p}>;

@compute @workgroup_size(${8}, ${8}, 1)
fn main(
  @builtin(local_invocation_id) localId: vec3<u32>,
  @builtin(workgroup_id) workgroupId: vec3<u32>
) {
  let localLinear =
    localId.y * ${8}u + localId.x;
  for (
    var loadIndex = localLinear;
    loadIndex < ${p}u;
    loadIndex += ${c}u
  ) {
    let patchPixel = loadIndex / ${r}u;
    let inputBlock = loadIndex % ${r}u;
    let patchX = patchPixel % ${10}u;
    let patchY = patchPixel / ${10}u;
    let inputX =
      i32(workgroupId.x * ${8}u + patchX) - 1;
    let inputY =
      i32(workgroupId.y * ${8}u + patchY) - 1;
    var value = ${s}(0.0);
    if (
      inputX >= 0 && inputX < i32(params.inputWidth) &&
      inputY >= 0 && inputY < i32(params.inputHeight)
    ) {
      let inputIndex =
        (u32(inputY) * params.inputWidth + u32(inputX)) *
        ${r}u + inputBlock;
      value = inputData[inputIndex];
    }
    inputPatch[loadIndex] = value;
  }
  workgroupBarrier();

  let outputX =
    workgroupId.x * ${8}u + localId.x;
  let outputY =
    workgroupId.y * ${8}u + localId.y;
  let outputBlock = workgroupId.z;
  if (
    outputX >= params.outputWidth || outputY >= params.outputHeight ||
    outputBlock >= ${o}u
  ) {
    return;
  }

  var acc = bias[outputBlock];
  for (var ky = 0u; ky < 3u; ky++) {
    for (var kx = 0u; kx < 3u; kx++) {
      let patchBase =
        ((localId.y + ky) * ${10}u + localId.x + kx) *
        ${r}u;
      for (var inputBlock = 0u; inputBlock < ${r}u; inputBlock++) {
        ${ot("inputPatch[patchBase + inputBlock]",`((((outputBlock * 3u + ky) * 3u + kx) * ${r}u + inputBlock) * 4u)`,i)}
      }
    }
  }
  let outputIndex =
    (outputY * params.outputWidth + outputX) * ${o}u + outputBlock;
  outputData[outputIndex] = ${u};
}
`}function Ko(i,e,t,r,o){let n=D(i),s=ue("acc",e);return`${pe(i)}
struct Params {
  inputWidth: u32,
  inputHeight: u32,
  outputWidth: u32,
  outputHeight: u32,
  inputBlocks: u32,
  outputBlocks: u32,
}
@group(0) @binding(0) var<storage, ${Y(o)}> inputData: array<${n}>;
@group(0) @binding(1) var<storage, read> weights: array<${n}>;
@group(0) @binding(2) var<storage, read> bias: array<vec4<f32>>;
@group(0) @binding(3) var<storage, read_write> outputData: array<${n}>;
@group(0) @binding(4) var<uniform> params: Params;

@compute @workgroup_size(${8}, ${8}, 1)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  if (gid.x >= params.outputWidth || gid.y >= params.outputHeight || gid.z >= ${r}u) {
    return;
  }
  var pooled = vec4<f32>(-3.402823466e+38);
  for (var py = 0u; py < 2u; py++) {
    let centerY = gid.y * 2u + py;
    if (centerY >= params.inputHeight) { continue; }
    for (var px = 0u; px < 2u; px++) {
      let centerX = gid.x * 2u + px;
      if (centerX >= params.inputWidth) { continue; }
      var acc = bias[gid.z];
      for (var ky = 0u; ky < 3u; ky++) {
        let inputY = i32(centerY) + i32(ky) - 1;
        if (inputY < 0 || inputY >= i32(params.inputHeight)) { continue; }
        for (var kx = 0u; kx < 3u; kx++) {
          let inputX = i32(centerX) + i32(kx) - 1;
          if (inputX < 0 || inputX >= i32(params.inputWidth)) { continue; }
          let pixelBase = (u32(inputY) * params.inputWidth + u32(inputX)) * ${t}u;
          for (var inputBlock = 0u; inputBlock < ${t}u; inputBlock++) {
            ${ot("inputData[pixelBase + inputBlock]",`((((gid.z * 3u + ky) * 3u + kx) * ${t}u + inputBlock) * 4u)`,i)}
          }
        }
      }
      pooled = max(pooled, ${s});
    }
  }
  let outputIndex = (gid.y * params.outputWidth + gid.x) * ${r}u + gid.z;
  outputData[outputIndex] = ${oe("pooled",i)};
}
`}function qo(i,e,t,r){let o=D(i),n=r?.rows!==void 0,s=n?"(gid.y + params.firstRow)":"gid.y";return`${pe(i)}
struct Params {${be(r)}
  inputWidth: u32,
  inputHeight: u32,
  outputWidth: u32,
  outputHeight: u32,
  outputBlocks: u32,
}
@group(0) @binding(0) var<storage, ${Y(r)}> inputData: array<${o}>;
@group(0) @binding(1) var<storage, read_write> outputData: array<${o}>;
@group(0) @binding(2) var<uniform> params: Params;

@compute @workgroup_size(${8}, ${8}, 1)
fn main(
  @builtin(global_invocation_id) gid: vec3<u32>${t?`,
  @builtin(num_workgroups) groupCount: vec3<u32>`:""}
) {
  ${t?`let linearX = gid.x + gid.z * groupCount.x * ${8}u;
  let outputBlock = linearX % ${e}u;
  let outputX = linearX / ${e}u;`:`let outputBlock = gid.z;
  let outputX = gid.x;`}
  if (
    outputX >= params.outputWidth ||
    ${s} >= params.${n?"endRow":"outputHeight"} ||
    outputBlock >= ${e}u
  ) {
    return;
  }
  var pooled = vec4<f32>(-3.402823466e+38);
  for (var py = 0u; py < 2u; py++) {
    let inputY = ${s} * 2u + py;
    if (inputY >= params.inputHeight) { continue; }
    for (var px = 0u; px < 2u; px++) {
      let inputX = outputX * 2u + px;
      if (inputX >= params.inputWidth) { continue; }
      let inputIndex =
        (${ke(r,"inputY")} * params.inputWidth + inputX) * ${e}u + outputBlock;
      pooled = max(pooled, vec4<f32>(inputData[inputIndex]));
    }
  }
  let outputIndex =
    (${we(r,s)} * params.outputWidth + outputX) * ${e}u + outputBlock;
  outputData[outputIndex] = ${oe("pooled",i)};
}
`}function ce(i){let[e,t]=i.workgroupSize;return{workgroupX:e,workgroupY:t,rowsPerThread:i.rowsPerThread,tileM:t*i.rowsPerThread,tileNBlocks:e,tileKBlocks:8}}function Te(i){let e=ce(i),t=i.sharedLayout==="padded"||i.sharedLayout==="padded-input",r=i.sharedLayout==="padded"||i.sharedLayout==="padded-weights";return{input:e.tileM*e.tileKBlocks+(t?e.workgroupY:0),weights:e.tileKBlocks*e.tileNBlocks*(r?5:4)}}function st(i,e){return e.sharedLayout==="padded"||e.sharedLayout==="padded-input"?`(${i}) + (${i}) / ${e.rowsPerThread*8}u`:i}function mr(i,e){return e.sharedLayout==="padded"||e.sharedLayout==="padded-weights"?`(${i}) + (${i}) / 4u`:i}function nt(i,e,t){return i==="fp16"&&(e.loadMode==="packed-all"||t&&e.loadMode==="packed-weights")}function He(i,e){return e?`bitcast<vec4<f16>>(${i})`:i}function _r(i,e){let{rowsPerThread:t,tileNBlocks:r,tileKBlocks:o}=ce(e);if(!e.unrollRows||e.accumulationOrder==="row-major")return Ks(i,e);let n=`(tileK * ${r}u + localId.x) * ${e.sharedLayout==="padded"||e.sharedLayout==="padded-weights"?5:4}u`,s=Array.from({length:t},(u,p)=>p),a=D(i);return`
    ${i==="fp16"?s.map(u=>`var partial${u} = vec4<f16>(0.0h);`).join(`
    `):""}
    for (var tileK = 0u; tileK < ${o}u; tileK++) {
      let weightBase = ${n};
      let w0 = weightTile[weightBase];
      let w1 = weightTile[weightBase + 1u];
      let w2 = weightTile[weightBase + 2u];
      let w3 = weightTile[weightBase + 3u];
      ${s.map(u=>{let p=st(`(localId.y * ${t}u + ${u}u) * ${o}u + tileK`,e),c=i==="fp16"?`partial${u}`:`acc[${u}]`;return`let v${u} = inputTile[${p}];
      `+["x","y","z","w"].map((l,h)=>`${c} = fma(w${h}, ${a}(v${u}.${l}), ${c});`).join(`
      `)}).join(`
      `)}
    }
    ${i==="fp16"?s.map(u=>`acc[${u}] += vec4<f32>(partial${u});`).join(`
    `):""}
`}function Ks(i,e){let{rowsPerThread:t,tileNBlocks:r,tileKBlocks:o}=ce(e),n=st(`tileSpatial * ${o}u + tileK`,e),s=`(tileK * ${r}u + localId.x) * ${e.sharedLayout==="padded"||e.sharedLayout==="padded-weights"?5:4}u`;if(e.accumulationOrder==="row-major"){let a=D(i),u=i==="fp16"?"partial":"acc[row]";return`
    for (var row = 0u; row < ${t}u; row++) {
      ${i==="fp16"?"var partial = vec4<f16>(0.0h);":""}
      let tileSpatial = localId.y * ${t}u + row;
      for (var tileK = 0u; tileK < ${o}u; tileK++) {
        let weightBase = ${s};
        let inputValue = inputTile[${n}];
        ${u} = fma(weightTile[weightBase], ${a}(inputValue.x), ${u});
        ${u} = fma(weightTile[weightBase + 1u], ${a}(inputValue.y), ${u});
        ${u} = fma(weightTile[weightBase + 2u], ${a}(inputValue.z), ${u});
        ${u} = fma(weightTile[weightBase + 3u], ${a}(inputValue.w), ${u});
      }
      ${i==="fp16"?"acc[row] += vec4<f32>(partial);":""}
    }
`}return i==="fp16"?`
    var partial: array<vec4<f16>, ${t}>;
    for (var row = 0u; row < ${t}u; row++) {
      partial[row] = vec4<f16>(0.0h);
    }
    for (var tileK = 0u; tileK < ${o}u; tileK++) {
      let weightBase =
        ${s};
      for (var row = 0u; row < ${t}u; row++) {
        let tileSpatial =
          localId.y * ${t}u + row;
        let inputValue =
          inputTile[${n}];
        partial[row] = fma(
          weightTile[weightBase],
          vec4<f16>(inputValue.x),
          partial[row]
        );
        partial[row] = fma(
          weightTile[weightBase + 1u],
          vec4<f16>(inputValue.y),
          partial[row]
        );
        partial[row] = fma(
          weightTile[weightBase + 2u],
          vec4<f16>(inputValue.z),
          partial[row]
        );
        partial[row] = fma(
          weightTile[weightBase + 3u],
          vec4<f16>(inputValue.w),
          partial[row]
        );
      }
    }
    for (var row = 0u; row < ${t}u; row++) {
      acc[row] += vec4<f32>(partial[row]);
    }
`:`
    for (var tileK = 0u; tileK < ${o}u; tileK++) {
      let weightBase =
        ${s};
      for (var row = 0u; row < ${t}u; row++) {
        let tileSpatial =
          localId.y * ${t}u + row;
        let inputValue =
          inputTile[${n}];
        acc[row] = fma(
          weightTile[weightBase],
          vec4<f32>(inputValue.x),
          acc[row]
        );
        acc[row] = fma(
          weightTile[weightBase + 1u],
          vec4<f32>(inputValue.y),
          acc[row]
        );
        acc[row] = fma(
          weightTile[weightBase + 2u],
          vec4<f32>(inputValue.z),
          acc[row]
        );
        acc[row] = fma(
          weightTile[weightBase + 3u],
          vec4<f32>(inputValue.w),
          acc[row]
        );
      }
    }
`}function vi(i,e,t,r,o=""){let{workgroupX:n,workgroupY:s,tileM:a,tileKBlocks:u}=ce(t),p=e?"params.outputWidth":"params.inputWidth",c=e?"params.outputHeight":"params.inputHeight",l=t.addressMode==="base-offset",h=r?r.blocks.map((f,g)=>`cachedBase${g}[load] = (${g===r.upsampled?"y / 2u":"y"} * params.source${g}Width + ${g===r.upsampled?"x / 2u":"x"}) * ${f}u;`).join(`
    `):`cachedBase0[load] = (y * params.inputWidth + x) * ${i}u;`,d=a*u/(n*s);return`
  ${l?`var cachedBase0: array<u32, ${d}>;
  ${r?`var cachedBase1: array<u32, ${d}>;`:""}`:`var cachedX: array<u32, ${d}>;
  var cachedY: array<u32, ${d}>;`}
  var cachedMask: array<u32, ${d}>;
  for (var load = 0u; load < ${d}u; load++) {
    let loadIndex = localLinear + load * ${n*s}u;
    let spatial = workgroupId.x * ${a}u + ${o}loadIndex / ${u}u;
    let x = spatial % params.outputWidth;
    let y = spatial / params.outputWidth;
    ${l?h:`cachedX[load] = x;
    cachedY[load] = y;`}
    let columns =
      select(0u, 0x049u, x > 0u && x - 1u < ${p}) |
      select(0u, 0x092u, x < ${p}) |
      select(0u, 0x124u, x + 1u < ${p});
    let rows =
      select(0u, 0x007u, y > 0u && y - 1u < ${c}) |
      select(0u, 0x038u, y < ${c}) |
      select(0u, 0x1c0u, y + 1u < ${c});
    cachedMask[load] = select(0u, columns & rows, spatial < spatialCount)${l&&r?" | ((x & 1u) << 9u) | ((y & 1u) << 10u)":""};
  }
  var channelBlock = (localLinear % ${u}u) % ${i}u;
  var filterPosition = (localLinear % ${u}u) / ${i}u;
`}function $i(i,e){let{tileKBlocks:t}=ce(e);return`
    channelBlock += ${t%i}u;
    let carry = channelBlock >= ${i}u;
    channelBlock -= select(0u, ${i}u, carry);
    filterPosition += ${Math.floor(t/i)}u + select(0u, 1u, carry);
`}function Vt(i,e,t){let{workgroupX:r,workgroupY:o,tileM:n,tileKBlocks:s}=ce(t);return`
    let inputBlock = channelBlock;
    let kernelY = filterPosition / 3u;
    let kernelX = filterPosition % 3u;
    for (var load = 0u; load < ${n*s/(r*o)}u; load++) {
      let loadIndex = localLinear + load * ${r*o}u;
      var value = ${i}(0.0);
      if (filterPosition < 9u && (cachedMask[load] & (1u << filterPosition)) != 0u) {
        ${t.addressMode==="base-offset"?"":`let inputX = i32(cachedX[load]) + i32(kernelX) - 1;
        let inputY = i32(cachedY[load]) + i32(kernelY) - 1;`}
        ${e}
      }
      inputTile[${st("loadIndex",t)}] = value;
    }
`}function Qo(i,e,t,r,o,n,s){let{workgroupX:a,workgroupY:u,rowsPerThread:p,tileM:c,tileNBlocks:l,tileKBlocks:h}=ce(n),{addressMode:d,weightLayout:f}=n,g=D(i),m=D(e),w=nt(i,n,!1),y=nt(i,n,!0),v=w?"vec2<u32>":g,_=y?"vec2<u32>":g,$=oe(ue("acc[row]",t),e),x=a*u,b=c*h,I=h*l*4,k=s?.rows;if(k&&d!=="incremental")throw new Error(`Row kernels need incremental GEMM addressing, got ${d}`);let B=k?"params.firstRow * params.outputWidth + ":"",C=k&&k.output!=="image"?`(${we(s,"spatialIndex / params.outputWidth")} * params.outputWidth + spatialIndex % params.outputWidth)`:"spatialIndex";return`${pe(i)}
struct Params {${be(s)}
  inputWidth: u32,
  inputHeight: u32,
  outputWidth: u32,
  outputHeight: u32,
  inputBlocks: u32,
  outputBlocks: u32,
}
@group(0) @binding(0) var<storage, ${Y(s)}> inputData: array<${v}>;
@group(0) @binding(1) var<storage, read> weights: array<${_}>;
@group(0) @binding(2) var<storage, read> bias: array<vec4<f32>>;
@group(0) @binding(3) var<storage, read_write> outputData: array<${m}>;
@group(0) @binding(4) var<uniform> params: Params;

var<workgroup> inputTile: array<${g}, ${Te(n).input}>;
var<workgroup> weightTile: array<${g}, ${Te(n).weights}>;

@compute @workgroup_size(${a}, ${u}, 1)
fn main(
  @builtin(local_invocation_id) localId: vec3<u32>,
  @builtin(workgroup_id) workgroupId: vec3<u32>
) {
  let spatialBase =
    workgroupId.x * ${c}u +${k?" params.firstRow * params.outputWidth +":""}
    localId.y * ${p}u;
  let outputBlock =
    workgroupId.y * ${l}u + localId.x;
  let spatialCount = params.outputWidth * params.${k?"endRow":"outputHeight"};
  var acc: array<vec4<f32>, ${p}>;
  if (outputBlock < ${o}u) {
    for (var row = 0u; row < ${p}u; row++) {
      acc[row] = bias[outputBlock];
    }
  }

  let localLinear =
    localId.y * ${a}u + localId.x;
  ${d!=="analytic"?vi(r,!1,n,void 0,B):""}
  let totalK = ${r*9}u;
  for (var kBase = 0u; kBase < totalK; kBase += ${h}u) {
    ${d!=="analytic"?Vt(g,`
        ${d==="base-offset"?`let offset = (i32(kernelY) - 1) * i32(params.inputWidth) + i32(kernelX) - 1;
        let inputIndex = cachedBase0[load] + u32(offset * ${r}) + inputBlock;`:`let inputIndex = (${ke(s,"u32(inputY)")} * params.inputWidth + u32(inputX)) *
          ${r}u + inputBlock;`}
        value = ${He("inputData[inputIndex]",w)};
    `,n):`
    for (
      var loadIndex = localLinear;
      loadIndex < ${b}u;
      loadIndex += ${x}u
    ) {
      let tileSpatial = loadIndex / ${h}u;
      let tileK = loadIndex % ${h}u;
      let inputSpatialIndex =
        workgroupId.x * ${c}u + tileSpatial;
      let kIndex = kBase + tileK;
      var value = ${g}(0.0);
      if (inputSpatialIndex < spatialCount && kIndex < totalK) {
        let outputY = inputSpatialIndex / params.outputWidth;
        let outputX = inputSpatialIndex % params.outputWidth;
        let inputBlock = kIndex % ${r}u;
        let kernelIndex = kIndex / ${r}u;
        let kernelY = kernelIndex / 3u;
        let kernelX = kernelIndex % 3u;
        let inputY = i32(outputY) + i32(kernelY) - 1;
        let inputX = i32(outputX) + i32(kernelX) - 1;
        if (
          inputY >= 0 && inputY < i32(params.inputHeight) &&
          inputX >= 0 && inputX < i32(params.inputWidth)
        ) {
          let inputIndex =
            (u32(inputY) * params.inputWidth + u32(inputX)) *
            ${r}u + inputBlock;
          value = ${He("inputData[inputIndex]",w)};
        }
      }
      inputTile[${st("loadIndex",n)}] = value;
    }
    `}

    for (
      var loadIndex = localLinear;
      loadIndex < ${I}u;
      loadIndex += ${x}u
    ) {
      let tileK = loadIndex / ${l*4}u;
      let outputRemainder = loadIndex % ${l*4}u;
      let tileOutputBlock = outputRemainder / 4u;
      let outputLane = outputRemainder % 4u;
      let loadedOutputBlock =
        workgroupId.y * ${l}u + tileOutputBlock;
      let kIndex = kBase + tileK;
      var value = ${g}(0.0);
      if (loadedOutputBlock < ${o}u && kIndex < totalK) {
        ${f==="k-major"?`
        let weightIndex = (kIndex * ${o}u + loadedOutputBlock) * 4u + outputLane;
        `:d!=="analytic"?`
        let weightIndex = (loadedOutputBlock * ${r*9}u + kIndex) * 4u + outputLane;
        `:`
        let inputBlock = kIndex % ${r}u;
        let kernelIndex = kIndex / ${r}u;
        let kernelY = kernelIndex / 3u;
        let kernelX = kernelIndex % 3u;
        let weightIndex =
          ((((loadedOutputBlock * 3u + kernelY) * 3u + kernelX) *
            ${r}u + inputBlock) * 4u + outputLane);
        `}
        value = ${He("weights[weightIndex]",y)};
      }
      weightTile[${mr("loadIndex",n)}] = value;
    }

    workgroupBarrier();
    ${_r(i,n)}
    workgroupBarrier();
    ${d!=="analytic"?$i(r,n):""}
  }

  if (outputBlock < ${o}u) {
    for (var row = 0u; row < ${p}u; row++) {
      let spatialIndex = spatialBase + row;
      if (spatialIndex < spatialCount) {
        let outputIndex = ${C} * ${o}u + outputBlock;
        outputData[outputIndex] = ${$};
      }
    }
  }
}
`}function Zo(i,e,t,r,o,n,s,a){let{workgroupX:u,workgroupY:p,rowsPerThread:c,tileM:l,tileNBlocks:h,tileKBlocks:d}=ce(s),{addressMode:f,weightLayout:g}=s,m=D(i),w=D(e),y=nt(i,s,!1),v=nt(i,s,!0),_=y?"vec2<u32>":m,$=v?"vec2<u32>":m,x=r[0]+r[1],b=oe(ue("acc[row]",t),e),I=u*p,k=l*d,B=d*h*4,C=(S,P)=>`
          {
            let sourceBlock = ${P};
            ${f==="base-offset"?`let dx = ${S===o?"(i32((cachedMask[load] >> 9u) & 1u) + i32(kernelX) - 1) >> 1u":"i32(kernelX) - 1"};
            let dy = ${S===o?"(i32((cachedMask[load] >> 10u) & 1u) + i32(kernelY) - 1) >> 1u":"i32(kernelY) - 1"};
            let offset = (dy * i32(params.source${S}Width) + dx) * ${r[S]};
            let sourceIndex = cachedBase${S}[load] + u32(offset) + sourceBlock;`:`let sourceX = ${S===o?"u32(inputX) / 2u":"u32(inputX)"};
            let sourceY = ${S===o?"u32(inputY) / 2u":"u32(inputY)"};
            let sourceIndex =
              (sourceY * params.source${S}Width + sourceX) *
              ${r[S]}u + sourceBlock;`}
            value = ${He(`input${S}[sourceIndex]`,y)};
          }`;return`${pe(i)}
struct Params {
  outputWidth: u32,
  outputHeight: u32,
  outputBlocks: u32,
  inputBlocks: u32,
  source0Width: u32,
  source0Height: u32,
  source1Width: u32,
  source1Height: u32,
}
@group(0) @binding(0) var<storage, ${Y(a)}> input0: array<${_}>;
@group(0) @binding(1) var<storage, ${Y(a)}> input1: array<${_}>;
@group(0) @binding(2) var<storage, read> weights: array<${$}>;
@group(0) @binding(3) var<storage, read> bias: array<vec4<f32>>;
@group(0) @binding(4) var<storage, read_write> outputData: array<${w}>;
@group(0) @binding(5) var<uniform> params: Params;

var<workgroup> inputTile: array<${m}, ${Te(s).input}>;
var<workgroup> weightTile: array<${m}, ${Te(s).weights}>;

@compute @workgroup_size(${u}, ${p}, 1)
fn main(
  @builtin(local_invocation_id) localId: vec3<u32>,
  @builtin(workgroup_id) workgroupId: vec3<u32>
) {
  let spatialBase =
    workgroupId.x * ${l}u +
    localId.y * ${c}u;
  let outputBlock =
    workgroupId.y * ${h}u + localId.x;
  let spatialCount = params.outputWidth * params.outputHeight;
  var acc: array<vec4<f32>, ${c}>;
  if (outputBlock < ${n}u) {
    for (var row = 0u; row < ${c}u; row++) {
      acc[row] = bias[outputBlock];
    }
  }

  let localLinear =
    localId.y * ${u}u + localId.x;
  ${f!=="analytic"?vi(x,!0,s,{blocks:r,upsampled:o}):""}
  let totalK = ${x*9}u;
  for (var kBase = 0u; kBase < totalK; kBase += ${d}u) {
    ${f!=="analytic"?s.decoderLoad==="source-first"?`
    if (channelBlock < ${r[0]}u) {
      ${Vt(m,C(0,"inputBlock"),s)}
    } else {
      ${Vt(m,C(1,`inputBlock - ${r[0]}u`),s)}
    }
    `:Vt(m,`
        if (inputBlock < ${r[0]}u) {
          ${C(0,"inputBlock")}
        } else {
          ${C(1,`inputBlock - ${r[0]}u`)}
        }
    `,s):`
    for (
      var loadIndex = localLinear;
      loadIndex < ${k}u;
      loadIndex += ${I}u
    ) {
      let tileSpatial = loadIndex / ${d}u;
      let tileK = loadIndex % ${d}u;
      let outputSpatialIndex =
        workgroupId.x * ${l}u + tileSpatial;
      let kIndex = kBase + tileK;
      var value = ${m}(0.0);
      if (outputSpatialIndex < spatialCount && kIndex < totalK) {
        let outputY = outputSpatialIndex / params.outputWidth;
        let outputX = outputSpatialIndex % params.outputWidth;
        let inputBlock = kIndex % ${x}u;
        let kernelIndex = kIndex / ${x}u;
        let kernelY = kernelIndex / 3u;
        let kernelX = kernelIndex % 3u;
        let inputY = i32(outputY) + i32(kernelY) - 1;
        let inputX = i32(outputX) + i32(kernelX) - 1;
        if (
          inputY >= 0 && inputY < i32(params.outputHeight) &&
          inputX >= 0 && inputX < i32(params.outputWidth)
        ) {
          if (inputBlock < ${r[0]}u) {
            ${C(0,"inputBlock")}
          } else {
            ${C(1,`inputBlock - ${r[0]}u`)}
          }
        }
      }
      inputTile[${st("loadIndex",s)}] = value;
    }
    `}

    for (
      var loadIndex = localLinear;
      loadIndex < ${B}u;
      loadIndex += ${I}u
    ) {
      let tileK = loadIndex / ${h*4}u;
      let outputRemainder = loadIndex % ${h*4}u;
      let tileOutputBlock = outputRemainder / 4u;
      let outputLane = outputRemainder % 4u;
      let loadedOutputBlock =
        workgroupId.y * ${h}u + tileOutputBlock;
      let kIndex = kBase + tileK;
      var value = ${m}(0.0);
      if (loadedOutputBlock < ${n}u && kIndex < totalK) {
        ${g==="k-major"?`
        let weightIndex = (kIndex * ${n}u + loadedOutputBlock) * 4u + outputLane;
        `:f!=="analytic"?`
        let weightIndex = (loadedOutputBlock * ${x*9}u + kIndex) * 4u + outputLane;
        `:`
        let inputBlock = kIndex % ${x}u;
        let kernelIndex = kIndex / ${x}u;
        let kernelY = kernelIndex / 3u;
        let kernelX = kernelIndex % 3u;
        let weightIndex =
          ((((loadedOutputBlock * 3u + kernelY) * 3u + kernelX) *
            ${x}u + inputBlock) * 4u + outputLane);
        `}
        value = ${He("weights[weightIndex]",v)};
      }
      weightTile[${mr("loadIndex",s)}] = value;
    }

    workgroupBarrier();
    ${_r(i,s)}
    workgroupBarrier();
    ${f!=="analytic"?$i(x,s):""}
  }

  if (outputBlock < ${n}u) {
    for (var row = 0u; row < ${c}u; row++) {
      let spatialIndex = spatialBase + row;
      if (spatialIndex < spatialCount) {
        let outputIndex = spatialIndex * ${n}u + outputBlock;
        outputData[outputIndex] = ${b};
      }
    }
  }
}
`}function Jo(i,e,t,r,o,n,s,a){let u=ce(s),{workgroupX:p,workgroupY:c,rowsPerThread:l,tileM:h,tileNBlocks:d,tileKBlocks:f}=u,g=p*c,m=h*f/g,w=D(i),y=nt(i,s,!1),v=nt(i,s,!0),_=r[o],$=1-o,x=r[$],b=a?.rows,I=b?" (params.firstRow / 2u) * phaseWidth +":"",k=P=>b!==void 0&&b.inputs[P]!=="image",B="";for(let P of[0,1])k(P)&&(B+=`
fn inputPixel${P}(globalPixel: u32) -> u32 {
  let w = params.source${P}Width;
  return ${ke(a,"globalPixel / w",P)} * w + globalPixel % w;
}
`);let C=(P,O)=>{let Q=r[P],T=O?4:9,M=O?`phase * ${4*_*n*4}u`:`${Ee*_*n*4}u`,J=O?`(i32(tap / 2u) + i32(phaseY) - 1) * i32(params.source${P}Width) + i32(tap % 2u) + i32(phaseX) - 1`:`(i32(tap / 3u) - 1) * i32(params.source${P}Width) + i32(tap % 3u) - 1`;return`
  for (var kBase = 0u; kBase < ${T*Q}u; kBase += ${f}u) {
    let inputK = kBase + localLinear % ${f}u;
    let tap = inputK / ${Q}u;
    let channel = inputK % ${Q}u;
    for (var load = 0u; load < ${m}u; load++) {
      let i = localLinear + load * ${g}u;
      var value = ${w}(0.0);
      if (tap < ${T}u && (mask${P}[load] & (1u << tap)) != 0u) {
        let offset = ${J};
        let index = ${k(P)?`inputPixel${P}(u32(base${P}[load] + offset))`:`u32(base${P}[load] + offset)`} * ${Q}u + channel;
        value = ${He(`input${P}[index]`,y)};
      }
      inputTile[${st("i",s)}] = value;
    }
    for (var i = localLinear; i < ${f*d*4}u; i += ${g}u) {
      let k = kBase + i / ${d*4}u;
      let outputBlock = workgroupId.y * ${d}u + (i % ${d*4}u) / 4u;
      var value = ${w}(0.0);
      if (k < ${T*Q}u && outputBlock < ${n}u) {
        let index = ${M} + (k * ${n}u + outputBlock) * 4u + i % 4u;
        value = ${He("weights[index]",v)};
      }
      weightTile[${mr("i",s)}] = value;
    }
    workgroupBarrier();
    ${_r(i,s)}
    workgroupBarrier();
  }`},S=(P,O)=>{let Q=O?4:9,T=O?2:3;return`
    let x${P} = i32(${O?"x":"x * 2u + phaseX"});
    let y${P} = i32(${O?"y":"y * 2u + phaseY"});
    base${P}[load] = y${P} * i32(params.source${P}Width) + x${P};
    var bits${P} = 0u;
    for (var tap = 0u; tap < ${Q}u; tap++) {
      let sx = x${P} + i32(tap % ${T}u) ${O?"+ i32(phaseX)":""} - 1;
      let sy = y${P} + i32(tap / ${T}u) ${O?"+ i32(phaseY)":""} - 1;
      if (valid && sx >= 0 && sy >= 0 && sx < i32(params.source${P}Width) && sy < i32(params.source${P}Height)) {
        bits${P} |= 1u << tap;
      }
    }
    mask${P}[load] = bits${P};`};return`${pe(i)}
struct Params {${be(a)}
  outputWidth: u32, outputHeight: u32, outputBlocks: u32, inputBlocks: u32,
  source0Width: u32, source0Height: u32, source1Width: u32, source1Height: u32,
}
@group(0) @binding(0) var<storage, ${Y(a)}> input0: array<${y?"vec2<u32>":w}>;
@group(0) @binding(1) var<storage, ${Y(a)}> input1: array<${y?"vec2<u32>":w}>;
@group(0) @binding(2) var<storage, read> weights: array<${v?"vec2<u32>":w}>;
@group(0) @binding(3) var<storage, read> bias: array<vec4<f32>>;
@group(0) @binding(4) var<storage, read_write> outputData: array<${D(e)}>;
@group(0) @binding(5) var<uniform> params: Params;
var<workgroup> inputTile: array<${w}, ${Te(s).input}>;
var<workgroup> weightTile: array<${w}, ${Te(s).weights}>;

@compute @workgroup_size(${p}, ${c}, 1)
fn main(@builtin(local_invocation_id) localId: vec3<u32>, @builtin(workgroup_id) workgroupId: vec3<u32>) {
  let phase = workgroupId.z;
  let phaseX = phase & 1u;
  let phaseY = phase >> 1u;
  let phaseWidth = (params.outputWidth + 1u) / 2u;
  let localLinear = localId.y * ${p}u + localId.x;
  let outputBlock = workgroupId.y * ${d}u + localId.x;
  var acc: array<vec4<f32>, ${l}>;
  if (outputBlock < ${n}u) {
    for (var row = 0u; row < ${l}u; row++) { acc[row] = bias[outputBlock]; }
  }
  var base0: array<i32, ${m}>;
  var base1: array<i32, ${m}>;
  var mask0: array<u32, ${m}>;
  var mask1: array<u32, ${m}>;
  for (var load = 0u; load < ${m}u; load++) {
    let spatial = workgroupId.x * ${h}u +${I} (localLinear + load * ${g}u) / ${f}u;
    let x = spatial % phaseWidth;
    let y = spatial / phaseWidth;
    let valid = x * 2u + phaseX < params.outputWidth && y * 2u + phaseY < params.${b?"endRow":"outputHeight"};
    ${S(o,!0)}
    ${S($,!1)}
  }
  ${C(o,!0)}
  ${C($,!1)}
  if (outputBlock < ${n}u) {
    for (var row = 0u; row < ${l}u; row++) {
      let spatial = workgroupId.x * ${h}u +${I} localId.y * ${l}u + row;
      let x = (spatial % phaseWidth) * 2u + phaseX;
      let y = (spatial / phaseWidth) * 2u + phaseY;
      if (x < params.outputWidth && ${b?"y >= params.firstRow && y < params.endRow":"y < params.outputHeight"}) {
        outputData[(${we(a,"y")} * params.outputWidth + x) * ${n}u + outputBlock] = ${oe(ue("acc[row]",t),e)};
      }
    }
  }
}
${B}`}function en(i,e,t,r,o,n,s){let a=D(i),u=D(e),p=r[0]+r[1],c=(h,d)=>{let f=h===o;return`
      {
        let sourceX = ${f?"u32(inputX) / 2u":"u32(inputX)"};
        let sourceY = ${f?"u32(inputY) / 2u":"u32(inputY)"};
        let sourcePixelBase = (sourceY * params.source${h}Width + sourceX) * ${r[h]}u;
        for (var sourceBlock = 0u; sourceBlock < ${r[h]}u; sourceBlock++) {
          let inputBlock = ${d}u + sourceBlock;
          ${ot(`input${h}[sourcePixelBase + sourceBlock]`,`((((gid.z * 3u + ky) * 3u + kx) * ${p}u + inputBlock) * 4u)`,i)}
        }
      }
`},l=oe(ue("acc",t),e);return`${pe(i)}
struct Params {
  outputWidth: u32,
  outputHeight: u32,
  outputBlocks: u32,
  inputBlocks: u32,
  source0Width: u32,
  source0Height: u32,
  source1Width: u32,
  source1Height: u32,
}
@group(0) @binding(0) var<storage, ${Y(s)}> input0: array<${a}>;
@group(0) @binding(1) var<storage, ${Y(s)}> input1: array<${a}>;
@group(0) @binding(2) var<storage, read> weights: array<${a}>;
@group(0) @binding(3) var<storage, read> bias: array<vec4<f32>>;
@group(0) @binding(4) var<storage, read_write> outputData: array<${u}>;
@group(0) @binding(5) var<uniform> params: Params;

@compute @workgroup_size(${8}, ${8}, 1)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  if (gid.x >= params.outputWidth || gid.y >= params.outputHeight || gid.z >= ${n}u) {
    return;
  }
  var acc = bias[gid.z];
  for (var ky = 0u; ky < 3u; ky++) {
    let inputY = i32(gid.y) + i32(ky) - 1;
    if (inputY < 0 || inputY >= i32(params.outputHeight)) { continue; }
    for (var kx = 0u; kx < 3u; kx++) {
      let inputX = i32(gid.x) + i32(kx) - 1;
      if (inputX < 0 || inputX >= i32(params.outputWidth)) { continue; }
      ${c(0,0)}
      ${c(1,r[0])}
    }
  }
  let outputIndex = (gid.y * params.outputWidth + gid.x) * ${n}u + gid.z;
  outputData[outputIndex] = ${l};
}
`}function tn(i,e,t,r,o,n,s){let a=D(i),u=D(e),p=r[0]+r[1],c=100*p,l=64,h=oe(ue("acc",t),e),d=(f,g)=>`
      let sourceBlock = ${g};
      let sourceIndex =
        (${f===o?"u32(inputY) / 2u":"u32(inputY)"} * params.source${f}Width + ${f===o?"u32(inputX) / 2u":"u32(inputX)"}) *
        ${r[f]}u + sourceBlock;
      value = input${f}[sourceIndex];`;return`${pe(i)}
struct Params {
  outputWidth: u32,
  outputHeight: u32,
  outputBlocks: u32,
  inputBlocks: u32,
  source0Width: u32,
  source0Height: u32,
  source1Width: u32,
  source1Height: u32,
}
@group(0) @binding(0) var<storage, ${Y(s)}> input0: array<${a}>;
@group(0) @binding(1) var<storage, ${Y(s)}> input1: array<${a}>;
@group(0) @binding(2) var<storage, read> weights: array<${a}>;
@group(0) @binding(3) var<storage, read> bias: array<vec4<f32>>;
@group(0) @binding(4) var<storage, read_write> outputData: array<${u}>;
@group(0) @binding(5) var<uniform> params: Params;

var<workgroup> inputPatch: array<${a}, ${c}>;

@compute @workgroup_size(${8}, ${8}, 1)
fn main(
  @builtin(local_invocation_id) localId: vec3<u32>,
  @builtin(workgroup_id) workgroupId: vec3<u32>
) {
  let localLinear =
    localId.y * ${8}u + localId.x;
  for (
    var loadIndex = localLinear;
    loadIndex < ${c}u;
    loadIndex += ${l}u
  ) {
    let patchPixel = loadIndex / ${p}u;
    let inputBlock = loadIndex % ${p}u;
    let patchX = patchPixel % ${10}u;
    let patchY = patchPixel / ${10}u;
    let inputX =
      i32(workgroupId.x * ${8}u + patchX) - 1;
    let inputY =
      i32(workgroupId.y * ${8}u + patchY) - 1;
    var value = ${a}(0.0);
    if (
      inputX >= 0 && inputX < i32(params.outputWidth) &&
      inputY >= 0 && inputY < i32(params.outputHeight)
    ) {
      if (inputBlock < ${r[0]}u) {
        ${d(0,"inputBlock")}
      } else {
        ${d(1,`inputBlock - ${r[0]}u`)}
      }
    }
    inputPatch[loadIndex] = value;
  }
  workgroupBarrier();

  let outputX =
    workgroupId.x * ${8}u + localId.x;
  let outputY =
    workgroupId.y * ${8}u + localId.y;
  let outputBlock = workgroupId.z;
  if (
    outputX >= params.outputWidth || outputY >= params.outputHeight ||
    outputBlock >= ${n}u
  ) {
    return;
  }

  var acc = bias[outputBlock];
  for (var ky = 0u; ky < 3u; ky++) {
    for (var kx = 0u; kx < 3u; kx++) {
      let patchBase =
        ((localId.y + ky) * ${10}u + localId.x + kx) *
        ${p}u;
      for (var inputBlock = 0u; inputBlock < ${p}u; inputBlock++) {
        ${ot("inputPatch[patchBase + inputBlock]",`((((outputBlock * 3u + ky) * 3u + kx) * ${p}u + inputBlock) * 4u)`,i)}
      }
    }
  }
  let outputIndex =
    (outputY * params.outputWidth + outputX) * ${n}u + outputBlock;
  outputData[outputIndex] = ${h};
}
`}var me=16,de=8,at=me+2,$t=8,bt=8,xr=bt/2;function yr(i,e){return at*(e+2)*(i+1)*8}function rn(i,e,t,r){let o=bt,n=xr,s=me*t/4*n,a=at*(t+2),u=i+1,p=i/$t,c=[0,1,2,3],l=[0,1],h=["x","y","z","w"],d=l.flatMap(x=>c.map(b=>`var acc${x}${b} = bias[outputBlock + ${x}u];`)).join(`
  `),f=l.flatMap(x=>c.map(b=>`var partial${x}${b} = vec4<f16>(0.0h);`)).join(`
      `),g=c.map(x=>`let v${x} = halo[patchBase + ${(x%2+Math.floor(x/2)*at)*u}u];`).join(`
        `),m=l.map(x=>`let weightBase${x} = ((outputBlock + ${x}u) * ${9*i}u + tap * ${i}u + chunk * ${$t}u + b) * 4u;
        `+h.map((b,I)=>`let w${x}${I} = weights[weightBase${x} + ${I}u];
        `+c.map(k=>`partial${x}${k} = fma(w${x}${I}, vec4<f16>(v${k}.${b}), partial${x}${k});`).join(`
        `)).join(`
        `)).join(`
        `),w=l.flatMap(x=>c.map(b=>`acc${x}${b} += vec4f(partial${x}${b});`)).join(`
      `),y=r?.rows!==void 0,v=x=>y?`${x}.y >= params.firstRow && ${x}.y < params.endRow`:`${x}.y < params.outputHeight`,_=y?` + vec2u(0u, ${e?"params.firstRow * 2u":"(params.firstRow & ~1u)"})`:"",$=e?`
  let position = origin / 2u;
  if (position.x < params.outputWidth && ${v("position")}) {
    let index = (${we(r,"position.y")} * params.outputWidth + position.x) * ${o}u + outputBlock;
    let right = origin.x + 1u < params.inputWidth;
    let bottom = origin.y + 1u < params.inputHeight;
    ${l.map(x=>`outputData[index + ${x}u] = vec4<f16>(max(max(max(acc${x}0, vec4f(0.0)),
      select(vec4f(0.0), acc${x}1, right)), max(select(vec4f(0.0), acc${x}2, bottom),
      select(vec4f(0.0), acc${x}3, right && bottom))));`).join(`
    `)}
  }`:c.map(x=>`
  let position${x} = origin + vec2u(${x%2}u, ${Math.floor(x/2)}u);
  if (position${x}.x < params.outputWidth && ${v(`position${x}`)}) {
    let index = (${we(r,`position${x}.y`)} * params.outputWidth + position${x}.x) * ${o}u + outputBlock;
    ${l.map(b=>`outputData[index + ${b}u] = vec4<f16>(max(acc${b}${x}, vec4f(0.0)));`).join(`
    `)}
  }`).join("");return`enable f16;
struct Params {${be(r)}
  inputWidth: u32,
  inputHeight: u32,
  outputWidth: u32,
  outputHeight: u32,
}
@group(0) @binding(0) var<storage, ${Y(r)}> inputData: array<vec4<f16>>;
@group(0) @binding(1) var<storage, read> weights: array<vec4<f16>>;
@group(0) @binding(2) var<storage, read> bias: array<vec4f>;
@group(0) @binding(3) var<storage, read_write> outputData: array<vec4<f16>>;
@group(0) @binding(4) var<uniform> params: Params;

var<workgroup> halo: array<vec4<f16>, ${a*u}>;

@compute @workgroup_size(${me/2}, ${t/2}, ${n})
fn main(
  @builtin(local_invocation_id) localId: vec3u,
  @builtin(local_invocation_index) localIndex: u32,
  @builtin(workgroup_id) groupId: vec3u,
) {
  let tile = groupId.xy * vec2u(${me}u, ${t}u)${_};
  let localOrigin = localId.xy * 2u;
  let origin = tile + localOrigin;
  let outputBlock = localId.z * 2u;
  ${d}
  for (var i = localIndex; i < ${a*i}u; i += ${s}u) {
    let pixel = i / ${i}u;
    let channel = i % ${i}u;
    let xy = vec2i(tile + vec2u(pixel % ${at}u, pixel / ${at}u)) - vec2i(1);
    var value = vec4<f16>(0.0h);
    if (all(xy >= vec2i(0)) && xy.x < i32(params.inputWidth) && xy.y < i32(params.inputHeight)) {
      let offset = (${ke(r,"u32(xy.y)")} * params.inputWidth + u32(xy.x)) * ${i}u;
      value = inputData[offset + channel];
    }
    halo[pixel * ${u}u + channel] = value;
  }
  workgroupBarrier();
  for (var tap = 0u; tap < 9u; tap++) {
    let tapPosition = localOrigin + vec2u(tap % 3u, tap / 3u);
    let patchStart = (tapPosition.y * ${at}u + tapPosition.x) * ${u}u;
    for (var chunk = 0u; chunk < ${p}u; chunk++) {
      ${f}
      for (var b = 0u; b < ${$t}u; b++) {
        let patchBase = patchStart + chunk * ${$t}u + b;
        ${g}
        ${m}
      }
      ${w}
    }
  }
  ${$}
}
`}function on(i,e,t){let r=bt,o=me/2+2,n=de/2+2,s=at,a=de+2,u=me*de/4*xr,p=[0,1,2,3],c=[0,1],l=["x","y","z","w"],h=i+1,d=e+1,f=y=>{let v=y?o:s,_=y?n:a,$=y?e:i,x=y?d:h,b=y?"up":"skip",I=y?"upHalo":"skipHalo";return`
      for (var i = localIndex; i < ${v*_*$}u; i += ${u}u) {
        let pixel = i / ${$}u;
        let block = i % ${$}u;
        let xy = vec2i(tile${y?" / 2u":""} + vec2u(pixel % ${v}u, pixel / ${v}u)) - vec2i(1);
        var v = vec4<f16>(0.0h);
        if (all(xy >= vec2i(0)) && xy.x < i32(params.${b}Width) && xy.y < i32(params.${b}Height)) {
          v = ${b}Input[(${ke(t,"u32(xy.y)",y?0:1)} * params.${b}Width + u32(xy.x)) * ${$}u + block];
        }
        ${I}[pixel * ${x}u + block] = v;
      }`},g=y=>{let v=y?e:i,_=(y?4:9)*v,$=4*e*r*4,x=y?0:Ee*e*r*4,b=p.map(k=>{let B=k%2,C=Math.floor(k/2);return y?`let v${k} = upHalo[((localId.y + tap / 2u + ${C}u) * ${o}u + localId.x + tap % 2u + ${B}u) * ${d}u + channel];`:`let v${k} = skipHalo[((localId.y * 2u + tap / 3u + ${C}u) * ${s}u + localId.x * 2u + tap % 3u + ${B}u) * ${h}u + channel];`}).join(`
        `),I=c.map(k=>l.map((B,C)=>{let S=`weightBase${k}`,P=p.map(O=>{let Q=y?`weights[${S} + ${C+O*$}u]`:`w${k}${C}`;return`partial${k}${O} = fma(${Q}, vec4<f16>(v${O}.${B}), partial${k}${O});`}).join(`
        `);return y?P:`let w${k}${C} = weights[${S} + ${C}u];
        ${P}`}).join(`
        `)).join(`
        `);return`
      for (var kBase = 0u; kBase < ${_}u; kBase += ${8}u) {
        ${c.flatMap(k=>p.map(B=>`var partial${k}${B} = vec4<f16>(0.0h);`)).join(`
        `)}
        for (var k = kBase; k < min(kBase + ${8}u, ${_}u); k++) {
          let tap = k / ${v}u;
          let channel = k % ${v}u;
          ${b}
          let weightBase0 = (k * ${r}u + outputBlock) * 4u + ${x}u;
          let weightBase1 = weightBase0 + 4u;
          ${I}
        }
        ${c.flatMap(k=>p.map(B=>`acc${k}${B} += vec4f(partial${k}${B});`)).join(`
        `)}
      }`},m=t?.rows!==void 0,w=p.map(y=>`
    let p${y} = xy + vec2u(${y%2}u, ${Math.floor(y/2)}u);
    if (p${y}.x < params.outputWidth && ${m?`p${y}.y >= params.firstRow && p${y}.y < params.endRow`:`p${y}.y < params.outputHeight`}) {
      let dst = (${we(t,`p${y}.y`)} * params.outputWidth + p${y}.x) * ${r}u + outputBlock;
      ${c.map(v=>`outData[dst + ${v}u] = vec4<f16>(max(acc${v}${y}, vec4f(0.0)));`).join(`
      `)}
    }`).join("");return`enable f16;
struct Params {${be(t)}
  outputWidth: u32, outputHeight: u32, outputBlocks: u32, inputBlocks: u32,
  upWidth: u32, upHeight: u32, skipWidth: u32, skipHeight: u32,
}
@group(0) @binding(0) var<storage, ${Y(t)}> upInput: array<vec4<f16>>;
@group(0) @binding(1) var<storage, ${Y(t)}> skipInput: array<vec4<f16>>;
@group(0) @binding(2) var<storage, read> weights: array<vec4<f16>>;
@group(0) @binding(3) var<storage, read> bias: array<vec4f>;
@group(0) @binding(4) var<storage, read_write> outData: array<vec4<f16>>;
@group(0) @binding(5) var<uniform> params: Params;
var<workgroup> upHalo: array<vec4<f16>, ${o*n*d}>;
var<workgroup> skipHalo: array<vec4<f16>, ${s*a*h}>;
@compute @workgroup_size(${me/2}, ${de/2}, ${r/2})
fn main(@builtin(local_invocation_id) localId: vec3u, @builtin(local_invocation_index) localIndex: u32,
        @builtin(workgroup_id) groupId: vec3u) {
  let tile = groupId.xy * vec2u(${me}u, ${de}u)${m?" + vec2u(0u, (params.firstRow & ~1u))":""};
  let xy = tile + localId.xy * 2u;
  let outputBlock = 2u * localId.z;
  ${f(!0)}
  ${f(!1)}
  workgroupBarrier();
  ${c.flatMap(y=>p.map(v=>`var acc${y}${v} = bias[outputBlock + ${y}u];`)).join(`
  `)}
  ${g(!0)}
  ${g(!1)}
  ${w}
}`}var qs="chromium-experimental-subgroup-matrix",Qs="wgpu-cooperative-matrix",ut=32,ct=8,je=4,nn=1024;function wr(i,e="f32"){let t=i.features.has(qs)?"tint":i.features.has(Qs)?"naga":void 0;if(!t||!i.features.has("subgroups"))return;let r=i.adapterInfo,o=r?.subgroupMaxSize??0;if(!r||!o||r.subgroupMinSize!==o)return;let n=e==="f16"?[["f16","f16"],["f16","f32"],["f32","f32"]]:[["f16","f32"],["f32","f32"],["f16","f16"]],s=i.features.has("shader-f16");for(let[a,u]of n)if(!(!s&&(a==="f16"||u==="f16"))){for(let p of[8,16])if(r.subgroupMatrixConfigs?.find(l=>l.componentType===a&&l.resultComponentType===u&&l.M===p&&l.N===p&&l.K===p))return{componentType:a,resultType:u,size:p,subgroupSize:o,dialect:t}}}function sn(i,e){return e.outputFragments??2}function an(i,e,t,r){let o=i.componentType==="f16"?2:4,n=i.resultType==="f16"?2:4,s=i.size,a=(ct+2)*(ut+2)*s,u=t?16:9;return o*(r?2:1)*(a+u*s*s*e)+n*je*ut*s}function un(i){let e=i.size,t=i.dialect==="naga",r=(n,s,a)=>t?`coop_mat${e}x${e}<${n}, ${a}>`:`subgroup_matrix_${s}<${n}, ${e}, ${e}>`,o=r(i.resultType,"result","C");return{left:r(i.componentType,"left","A"),right:r(i.componentType,"right","B"),result:o,load:(n,s,a,u)=>t?`coopLoadT<${n}>(&${s}[${a}], ${u})`:`subgroupMatrixLoad<${n}, row_major>(&${s}, ${a}, ${u})`,store:(n,s,a,u)=>t?`coopStoreT(${a}, &${n}[${s}], ${u});`:`subgroupMatrixStore<row_major>(&${n}, ${s}, ${a}, ${u});`,multiplyAdd:t?"coopMultiplyAdd":"subgroupMatrixMultiplyAccumulate",declare:n=>t?`var ${n}: ${o};`:`var ${n} = ${o}();`,extensions:t?"enable wgpu_cooperative_matrix;":`enable subgroups;
enable chromium_experimental_subgroup_matrix;
diagnostic(off, chromium_experimental.subgroup_matrix_uniformity);`}}function bi(i,e,t,r,o,n,s){let a=(f,g,m)=>`{
        let staged = vec4<${n}>(${g});
        let base = ${m} + i * 4u;
        ${f.array}[base] = staged.x;
        ${f.array}[base + 1u] = staged.y;
        ${f.array}[base + 2u] = staged.z;
        ${f.array}[base + 3u] = staged.w;
      }`,u=f=>e.map(g=>`
    for (var batch = 0u; batch < ${Math.ceil(g.vectors/r)}u; batch++) {
      let i = localIndex + batch * ${r}u;
      if (i < ${g.vectors}u) {
        var value = ${o}(0.0);
        ${g.read}
        ${a(g,"value",f(g))}
      }
    }`).join(""),p=f=>e.map(g=>`let ${g.array}Base = ${f} * ${(g.stride??g.vectors)*4}u;`).join(`
    `);if(!s||i<2)return`
  for (var chunk = 0u; chunk < ${i}u; chunk++) {
    let stageChunk = chunk;
    ${p("0u")}
    ${u(f=>`${f.array}Base`)}
    workgroupBarrier();
    ${t}
    workgroupBarrier();
  }`;let c=e.map(f=>Math.ceil(f.vectors/r)),l=e.map((f,g)=>Array.from({length:c[g]},(m,w)=>`
      {
        let i = localIndex + ${w*r}u;
        var value = ${o}(0.0);
        if (i < ${f.vectors}u) {
          ${f.read}
        }
        prefetch${g}_${w} = value;
      }`).join("")).join(""),h=e.map((f,g)=>Array.from({length:c[g]},(m,w)=>`var prefetch${g}_${w} = ${o}(0.0);`).join(`
    `)).join(`
    `),d=e.map((f,g)=>Array.from({length:c[g]},(m,w)=>`
      {
        let i = localIndex + ${w*r}u;
        if (i < ${f.vectors}u) ${a(f,`prefetch${g}_${w}`,`next * ${(f.stride??f.vectors)*4}u`)}
      }`).join("")).join("");return`
  {
    let stageChunk = 0u;
    ${u(()=>"0u")}
  }
  workgroupBarrier();
  for (var chunk = 0u; chunk < ${i}u; chunk++) {
    let buffer = chunk & 1u;
    let next = 1u - buffer;
    ${p("buffer")}
    ${h}
    if (chunk + 1u < ${i}u) {
      let stageChunk = chunk + 1u;
      ${l}
    }
    ${t}
    if (chunk + 1u < ${i}u) {
      ${d}
    }
    workgroupBarrier();
  }`}function cn(i,e){return i.dialect==="naga"?Array.from({length:9},(t,r)=>`{ let tap = ${r}u; ${e} }`).join(`
`):`for (var tap = 0u; tap < 9u; tap++) { ${e} }`}function ln(i,e,t,r,o,n,s,a,u,p=!1,c){let l=n.size,h=n.componentType,d=n.resultType,f=ut,g=f+2,m=ct+2,w=a?2:1,y=l/4,v=Math.ceil(r/y),_=s*l,$=f/l,x=je*n.subgroupSize,b=D(i),I=D(e),{left:k,right:B,load:C,store:S,multiplyAdd:P,declare:O,extensions:Q}=un(n),T=[];for(let N=0;N<2;N++)for(let z=0;z<$;z++)for(let U=0;U<s;U++)T.push(`acc${N}_${z}_${U}`);let M=T.map(O).join(`
  `),J=Array.from({length:s},(N,z)=>`let b${z} = ${C(B,"weightTile",`weightTileBase + tap * ${l*_}u + ${z*l}u`,`${_}u`)};`).join(`
      `),A=[];for(let N=0;N<2;N++)for(let z=0;z<$;z++)A.push(`{
        let a = ${C(k,"inputTile",`inputTileBase + ((rowBase + ${N}u + ky) * ${g}u + ${z*l}u + kx) * ${l}u`,`${l}u`)};
        ${Array.from({length:s},(U,H)=>`acc${N}_${z}_${H} = ${P}(a, b${H}, acc${N}_${z}_${H});`).join(`
        `)}
      }`);let ee=`let ky = tap / 3u;
      let kx = tap % 3u;
      ${J}
      ${A.join(`
      `)}`,ve=cn(n,ee),re=[];if(p)for(let N=0;N<s;N++)re.push(`{
    var pooled = vec4<f32>(-3.402823e38);
    let pixel = lane / ${y}u;
    let outputBlock = blockBase + ${N*y}u + lane % ${y}u;
    ${Array.from({length:2},(z,U)=>`
    ${Array.from({length:$},(H,ye)=>S("resultTile",`resultBase + ${ye*l*l}u`,`acc${U}_${ye}_${N}`,`${l}u`)).join(`
    `)}
    workgroupBarrier();
    {
      let base = resultBase + pixel * ${l*2}u + (lane % ${y}u) * 4u;
      let first = vec4<f32>(resultTile[base], resultTile[base + 1u], resultTile[base + 2u], resultTile[base + 3u]);
      let second = vec4<f32>(resultTile[base + ${l}u], resultTile[base + ${l+1}u], resultTile[base + ${l+2}u], resultTile[base + ${l+3}u]);
      if (tileY + rowBase + ${U}u < params.inputHeight) {
        pooled = max(pooled, first);
        if (tileX + pixel * 2u + 1u < params.inputWidth) { pooled = max(pooled, second); }
      }
    }
    workgroupBarrier();`).join(`
    `)}
    let outputX = tileX / 2u + pixel;
    let outputY = (tileY + rowBase) / 2u;
    if (outputX < params.outputWidth && outputY < params.outputHeight && outputBlock < ${o}u) {
      let acc = pooled + bias[outputBlock];
      outputData[(outputY * params.outputWidth + outputX) * ${o}u + outputBlock] = ${oe(ue("acc",t),e)};
    }
  }`);else for(let N=0;N<2;N++)for(let z=0;z<s;z++)re.push(`{
    ${Array.from({length:$},(U,H)=>S("resultTile",`resultBase + ${H*l*l}u`,`acc${N}_${H}_${z}`,`${l}u`)).join(`
    `)}
    workgroupBarrier();
    let outputY = tileY + rowBase + ${N}u;
    for (var e = lane; e < ${f*y}u; e += ${n.subgroupSize}u) {
      let pixel = e / ${y}u;
      let outputX = tileX + pixel;
      let outputBlock = blockBase + ${z*y}u + e % ${y}u;
      if (outputX < params.outputWidth && outputY < params.outputHeight && outputBlock < ${o}u) {
        let base = resultBase + pixel * ${l}u + (e % ${y}u) * 4u;
        let acc = vec4<f32>(f32(resultTile[base]), f32(resultTile[base + 1u]),
          f32(resultTile[base + 2u]), f32(resultTile[base + 3u])) + bias[outputBlock];
        outputData[(outputY * params.outputWidth + outputX) * ${o}u + outputBlock] = ${oe(ue("acc",t),e)};
      }
    }
    workgroupBarrier();
  }`);let Ce=u?(()=>{let[N,z]=u.sourceBlocks,U=H=>H===u.upsampledSource?`min(u32(inputY) / 2u, params.source${H}Height - 1u) * params.source${H}Width + min(u32(inputX) / 2u, params.source${H}Width - 1u)`:`u32(inputY) * params.source${H}Width + u32(inputX)`;return`if (block < ${N}u) {
          value = input0[(${U(0)}) * ${N}u + block];
        } else {
          value = input1[(${U(1)}) * ${z}u + block - ${N}u];
        }`})():`value = inputData[(u32(inputY) * params.inputWidth + u32(inputX)) * ${r}u + block];`,De=u?`struct Params {
  outputWidth: u32,
  outputHeight: u32,
  outputBlocks: u32,
  inputBlocks: u32,
  source0Width: u32,
  source0Height: u32,
  source1Width: u32,
  source1Height: u32,
}
@group(0) @binding(0) var<storage, ${Y(c)}> input0: array<${b}>;
@group(0) @binding(1) var<storage, ${Y(c)}> input1: array<${b}>;
@group(0) @binding(2) var<storage, read> weights: array<${b}>;
@group(0) @binding(3) var<storage, read> bias: array<vec4<f32>>;
@group(0) @binding(4) var<storage, read_write> outputData: array<${I}>;
@group(0) @binding(5) var<uniform> params: Params;`:`struct Params {
  inputWidth: u32,
  inputHeight: u32,
  outputWidth: u32,
  outputHeight: u32,
  inputBlocks: u32,
  outputBlocks: u32,
}
@group(0) @binding(0) var<storage, ${Y(c)}> inputData: array<${b}>;
@group(0) @binding(1) var<storage, read> weights: array<${b}>;
@group(0) @binding(2) var<storage, read> bias: array<vec4<f32>>;
@group(0) @binding(3) var<storage, read_write> outputData: array<${I}>;
@group(0) @binding(4) var<uniform> params: Params;`,Qe=u?"params.outputWidth":"params.inputWidth",Ze=u?"params.outputHeight":"params.inputHeight";return`${i==="fp16"||e==="fp16"||h==="f16"||d==="f16"?`enable f16;
`:""}${Q}
${De}

var<workgroup> inputTile: array<${h}, ${w*m*g*l}>;
var<workgroup> weightTile: array<${h}, ${w*9*l*_}>;
var<workgroup> resultTile: array<${d}, ${je*f*l}>;

@compute @workgroup_size(${x})
fn main(
  @builtin(local_invocation_index) localIndex: u32,
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(subgroup_id) subgroup: u32,
  @builtin(subgroup_invocation_id) lane: u32
) {
  let tileX = workgroupId.x * ${f}u;
  let tileY = workgroupId.y * ${ct}u;
  let blockBase = workgroupId.z * ${_/4}u;
  let rowBase = subgroup * 2u;
  let resultBase = subgroup * ${f*l}u;
  ${M}

  ${bi(v,[{array:"inputTile",vectors:m*g*y,read:`let pixel = i / ${y}u;
      let block = stageChunk * ${y}u + i % ${y}u;
      let inputX = i32(tileX + pixel % ${g}u) - 1;
      let inputY = i32(tileY + pixel / ${g}u) - 1;
      if (block < ${r}u && inputX >= 0 && inputY >= 0 &&
          inputX < i32(${Qe}) && inputY < i32(${Ze})) {
        ${Ce}
      }`},{array:"weightTile",vectors:9*l*_/4,read:`let quad = i % ${_/4}u;
      let row = i / ${_/4}u;
      let tap = row / ${l}u;
      let inputChannel = stageChunk * ${l}u + row % ${l}u;
      let outputBlock = blockBase + quad;
      if (inputChannel < ${r*4}u && outputBlock < ${o}u) {
        value = weights[((tap * ${r}u + inputChannel / 4u) * ${o}u + outputBlock) * 4u + inputChannel % 4u];
      }`}],ve,x,b,h,a)}

  ${re.join(`
  `)}
}
`}function pn(i,e,t,r,o,n,s,a,u,p){let c=o.size,l=u?2:1,h=o.componentType,d=o.resultType,f=ut,g=ct,m=f+2,w=g+2,y=f/2+2,v=g/2+2,_=c/4,$=s[a],x=s[1-a],b=Math.ceil($/_),I=Math.ceil(x/_),k=n*c,B=g/2,C=f/2/c,S=je*o.subgroupSize,P=D(i),O=D(e),{left:Q,right:T,load:M,store:J,multiplyAdd:A,declare:ee,extensions:ve}=un(o),re=(F,j,te)=>`acc${F}_${j}_${te}`,Ce=[];for(let F=0;F<B;F++)for(let j=0;j<C;j++)for(let te=0;te<n;te++)Ce.push(ee(re(F,j,te)));let De=(F,j)=>{let te=[];for(let Me=0;Me<B;Me++)for(let Dt=0;Dt<C;Dt++)te.push(`{
        let a = ${M(Q,"inputTile",`inputTileBase + ${F(Me,Dt)}`,j)};
        ${Array.from({length:n},(Wa,Kr)=>`${re(Me,Dt,Kr)} = ${A}(a, b${Kr}, ${re(Me,Dt,Kr)});`).join(`
        `)}
      }`);return te.join(`
      `)},Qe=F=>Array.from({length:n},(j,te)=>`let b${te} = ${M(T,"weightTile",`weightTileBase + ${F} * ${c*k}u + ${te*c}u`,`${k}u`)};`).join(`
      `),Ze=(F,j,te)=>`(${te} * params.source${F}Width + ${j}) * ${s[F]}u`,le=Math.max(w*m,v*y)*_,N=Ee*c*k/4,z=(F,j,te)=>({array:"weightTile",vectors:F*c*k/4,stride:N,read:`let quad = i % ${k/4}u;
      let row = i / ${k/4}u;
      let matrix = row / ${c}u;
      let inputChannel = stageChunk * ${c}u + row % ${c}u;
      let outputBlock = blockBase + quad;
      if (inputChannel < ${j*4}u && outputBlock < ${r}u) {
        value = weights[${te}u + ((matrix * ${j}u + inputChannel / 4u) * ${r}u + outputBlock) * 4u + inputChannel % 4u];
      }`}),U=(F,j,te)=>({array:"inputTile",vectors:F*j*_,stride:le,read:`let pixel = i / ${_}u;
      let block = stageChunk * ${_}u + i % ${_}u;
      ${te}`}),H=`let inputX = i32(tileX / 2u + pixel % ${y}u) - 1;
      let inputY = i32(tileY / 2u + pixel / ${y}u) - 1;
      if (block < ${$}u && inputX >= 0 && inputY >= 0 &&
          inputX < i32(params.source${a}Width) && inputY < i32(params.source${a}Height)) {
        value = input${a}[${Ze(a,"u32(inputX)","u32(inputY)")} + block];
      }`,ye=1-a,We=`let inputX = i32(tileX + pixel % ${m}u) - 1;
      let inputY = i32(tileY + pixel / ${m}u) - 1;
      if (block < ${x}u && inputX >= 0 && inputY >= 0 &&
          inputX < i32(params.outputWidth) && inputY < i32(params.outputHeight)) {
        value = input${ye}[${Ze(ye,"u32(inputX)","u32(inputY)")} + block];
      }`,Rt=[];for(let F=0;F<2;F++)for(let j=0;j<2;j++)Rt.push(`{
      let matrix = phase * 4u + ${F*2+j}u;
      let offsetY = select(${jt[0][F]+1}u, ${jt[1][F]+1}u, phaseY == 1u);
      let offsetX = select(${jt[0][j]+1}u, ${jt[1][j]+1}u, phaseX == 1u);
      ${Qe("matrix")}
      ${De((te,Me)=>`((${te}u + offsetY) * ${y}u + ${Me*c}u + offsetX) * ${c}u`,`${c}u`)}
    }`);let Ms=`let ky = tap / 3u;
      let kx = tap % 3u;
      ${Qe("tap")}
      ${De((F,j)=>`((phaseY + ${F*2}u + ky) * ${m}u + phaseX + kx + ${j*c*2}u) * ${c}u`,`${c*2}u`)}`,As=cn(o,Ms),oo=[];for(let F=0;F<B;F++)for(let j=0;j<n;j++)oo.push(`{
    ${Array.from({length:C},(te,Me)=>J("resultTile",`resultBase + ${Me*c*c}u`,re(F,Me,j),`${c}u`)).join(`
    `)}
    workgroupBarrier();
    let outputY = tileY + phaseY + ${F*2}u;
    for (var e = lane; e < ${f/2*_}u; e += ${o.subgroupSize}u) {
      let pixel = e / ${_}u;
      let outputX = tileX + phaseX + pixel * 2u;
      let outputBlock = blockBase + ${j*_}u + e % ${_}u;
      if (outputX < params.outputWidth && outputY < params.outputHeight && outputBlock < ${r}u) {
        let base = resultBase + pixel * ${c}u + (e % ${_}u) * 4u;
        let acc = vec4<f32>(f32(resultTile[base]), f32(resultTile[base + 1u]),
          f32(resultTile[base + 2u]), f32(resultTile[base + 3u])) + bias[outputBlock];
        outputData[(outputY * params.outputWidth + outputX) * ${r}u + outputBlock] = ${oe(ue("acc",t),e)};
      }
    }
    workgroupBarrier();
  }`);return`${i==="fp16"||e==="fp16"||h==="f16"||d==="f16"?`enable f16;
`:""}${ve}
struct Params {
  outputWidth: u32,
  outputHeight: u32,
  outputBlocks: u32,
  inputBlocks: u32,
  source0Width: u32,
  source0Height: u32,
  source1Width: u32,
  source1Height: u32,
}
@group(0) @binding(0) var<storage, ${Y(p)}> input0: array<${P}>;
@group(0) @binding(1) var<storage, ${Y(p)}> input1: array<${P}>;
@group(0) @binding(2) var<storage, read> weights: array<${P}>;
@group(0) @binding(3) var<storage, read> bias: array<vec4<f32>>;
@group(0) @binding(4) var<storage, read_write> outputData: array<${O}>;
@group(0) @binding(5) var<uniform> params: Params;

var<workgroup> inputTile: array<${h}, ${l*le*4}>;
var<workgroup> weightTile: array<${h}, ${l*N*4}>;
var<workgroup> resultTile: array<${d}, ${je*(f/2)*c}>;

@compute @workgroup_size(${S})
fn main(
  @builtin(local_invocation_index) localIndex: u32,
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(subgroup_id) subgroup: u32,
  @builtin(subgroup_invocation_id) lane: u32
) {
  let tileX = workgroupId.x * ${f}u;
  let tileY = workgroupId.y * ${g}u;
  let blockBase = workgroupId.z * ${k/4}u;
  let phase = subgroup;
  let phaseY = subgroup >> 1u;
  let phaseX = subgroup & 1u;
  let resultBase = subgroup * ${f/2*c}u;
  ${Ce.join(`
  `)}

  ${bi(b,[U(v,y,H),z(Ee,$,0)],Rt.join(`
    `),S,P,h,u)}

  ${bi(I,[U(w,m,We),z(9,x,Ee*$*r*4)],As,S,P,h,u)}

  ${oo.join(`
  `)}
}
`}function ki(i,e="auto"){let t=i.features.has("shader-f16");if(e==="fp16"&&!t)throw new Error("OIDN FP16 was requested but the OIDNGPUDevice does not have shader-f16 enabled");return e==="auto"?t?"fp16":"fp32":e}var vr=class{_device;precision;kernelSetting;gemm;maxSpatialInputBlocks;subgroupsAvailable;subgroupMatrix;subgroupMatrixOutputFragments;subgroupMatrixSubPixel;subgroupMatrixDoubleBuffer;model;subPixelDecoders=new Map;_subgroupMatrixFixedFragments;_quadConvEnabled;_quadConvLayers=new Set;_gemmByOutputBlocks=new Map;constructor(e,t,r,o){this._device=e,this.precision=ki(e,r.precision??"auto"),this.kernelSetting=r.kernel??"auto";let n=r.gemm?.workgroupSize??[8,8];if(this.gemm=Object.freeze({tilePolicy:r.gemm?.tilePolicy??(r.gemm?.workgroupSize?"fixed":"output-aligned"),decoderLoad:r.gemm?.decoderLoad??"per-load",decoderSubPixel:r.gemm?.decoderSubPixel??this.precision==="fp16",unrollRows:r.gemm?.unrollRows??!1,poolLayout:r.gemm?.poolLayout??"channels",sharedLayout:r.gemm?.sharedLayout??(this.precision==="fp16"?"padded-input":"padded"),accumulationOrder:r.gemm?.accumulationOrder??"k-major",finalLayer:r.gemm?.finalLayer??"shared-auto",loadMode:r.gemm?.loadMode??"native",addressMode:r.gemm?.addressMode??"incremental",weightLayout:r.gemm?.weightLayout??"k-major",rowsPerThread:r.gemm?.rowsPerThread??8,workgroupSize:Object.freeze([n[0],n[1]])}),!["fixed","output-aligned"].includes(this.gemm.tilePolicy))throw new Error(`Unsupported GEMM tile policy: ${this.gemm.tilePolicy}`);if(!["per-load","source-first"].includes(this.gemm.decoderLoad))throw new Error(`Unsupported GEMM decoder load: ${this.gemm.decoderLoad}`);if(!["spatial","channels"].includes(this.gemm.poolLayout))throw new Error(`Unsupported GEMM pool layout: ${this.gemm.poolLayout}`);if(!["linear","padded","padded-input","padded-weights"].includes(this.gemm.sharedLayout))throw new Error(`Unsupported GEMM shared layout: ${this.gemm.sharedLayout}`);if(!["k-major","row-major"].includes(this.gemm.accumulationOrder))throw new Error(`Unsupported GEMM accumulation order: ${this.gemm.accumulationOrder}`);if(!["direct","shared-input","shared-input-weights","shared-auto"].includes(this.gemm.finalLayer))throw new Error(`Unsupported GEMM final layer: ${this.gemm.finalLayer}`);if(!["native","packed-weights","packed-all"].includes(this.gemm.loadMode))throw new Error(`Unsupported GEMM load mode: ${this.gemm.loadMode}`);if(!["analytic","incremental","base-offset"].includes(this.gemm.addressMode))throw new Error(`Unsupported GEMM address mode: ${this.gemm.addressMode}`);if(!["output-major","k-major"].includes(this.gemm.weightLayout))throw new Error(`Unsupported GEMM weight layout: ${this.gemm.weightLayout}`);let s=ce(this.gemm),a=(Te(this.gemm).input+Te(this.gemm).weights)*4*(this.precision==="fp16"?2:4);if(![2,4,8].includes(s.rowsPerThread)||![4,8,16].includes(s.workgroupX)||![4,8].includes(s.workgroupY)||n.length!==2||s.workgroupX>e.limits.maxComputeWorkgroupSizeX||s.workgroupY>e.limits.maxComputeWorkgroupSizeY||s.workgroupX*s.workgroupY>e.limits.maxComputeInvocationsPerWorkgroup||a>e.limits.maxComputeWorkgroupStorageSize)throw new Error("Unsupported GEMM tile configuration for this OIDNGPUDevice");this.subgroupsAvailable=e.features.has("subgroups");let u=e.limits;this._quadConvEnabled=o&&this.kernelSetting==="auto"&&!r.gemm&&this.precision==="fp16"&&this.subgroupsAvailable&&t.spec.family==="oidn-unet-small"&&u.maxComputeWorkgroupSizeX>=me/2&&u.maxComputeWorkgroupSizeY>=de/2&&u.maxComputeInvocationsPerWorkgroup>=me*de/4*xr&&u.maxComputeWorkgroupStorageSize>=yr($t,de);let p=r.subgroupMatrix??{},c=this.kernelSetting==="subgroup-matrix"?wr(e,p.accumulation):void 0;this.subgroupMatrixOutputFragments=c?sn(c,p):0,this.subgroupMatrixSubPixel=p.subPixel??!0,this._subgroupMatrixFixedFragments=p.outputFragments!==void 0;let l=d=>c!==void 0&&an(c,this.subgroupMatrixOutputFragments,this.subgroupMatrixSubPixel,d)<=e.limits.maxComputeWorkgroupStorageSize;if(c&&p.outputFragments===void 0&&!l(!1)&&(this.subgroupMatrixOutputFragments=1),this.subgroupMatrixDoubleBuffer=(p.doubleBuffer??!1)&&l(!0),c&&je*c.subgroupSize<=e.limits.maxComputeInvocationsPerWorkgroup&&je*c.subgroupSize<=e.limits.maxComputeWorkgroupSizeX&&l(this.subgroupMatrixDoubleBuffer)&&(this.subgroupMatrix=c),this.maxSpatialInputBlocks=this.precision==="fp16"&&e.limits.maxComputeInvocationsPerWorkgroup>=64&&e.limits.maxComputeWorkgroupSizeX>=8&&e.limits.maxComputeWorkgroupSizeY>=8?Math.floor(e.limits.maxComputeWorkgroupStorageSize/(400*2)):0,t.inputChannels%3!==0||t.inputChannels<3||t.inputChannels>9)throw new Error(`Native OIDN expects 3, 6, or 9 input channels, got ${t.inputChannels}`);this.model={spec:t.spec,inputChannels:t.inputChannels,outputChannels:t.outputChannels,channelsByValue:new Map(t.channelsByValue),convChannels:new Map(t.convChannels)};let h=Xe(this.model,{fuseConvPool:!1});if(this._quadConvEnabled)for(let d of h.nodes){if(d.op!=="conv2d"||d.activation!=="relu"||d.id===this.model.spec.output)continue;let{inputChannels:f,outputChannels:g}=this.model.convChannels.get(d.id);if(g!==bt*4||u.maxComputeWorkgroupStorageSize<yr(R(f),de/2))continue;((d.id==="enc_conv1"||d.id==="enc_conv2"||d.id==="enc_conv3"||d.id==="enc_conv4")&&f===32||d.id==="dec_conv1b"&&(f===32||f===64)||d.id==="dec_conv2b"&&f===64)&&this._quadConvLayers.add(d.id)}for(let d of h.nodes){if(d.op==="fusedUpsampleConcatConv2d"){let f=this.subPixelDecoder(d);f&&this.subPixelDecoders.set(d.conv.id,f)}if(d.op!=="conv2d"&&d.op!=="maxPool2d"&&d.op!=="fusedUpsampleConcatConv2d")throw new Error(`Native OIDN descriptor ${t.spec.id} leaves unsupported ${d.op} node ${d.id} after graph optimization`)}}isQuadLayer(e){return this._quadConvLayers.has(e)}pipelineSpec(e,t,r=this.subgroupMatrixOutputFragments,o){let n=this._kernelSpec(e,t,r,o);if(o?.rows&&!n.rowTile)throw new Error(`Unsupported layered kernel ${n.key}`);return o?{...n,key:gr(o)+n.key}:n}_kernelSpec(e,t,r,o){let n=o?.rows!==void 0;if(e.op==="conv2d"){let s=t?"fp32":this.precision,a=R(this.model.convChannels.get(e.id).inputChannels),u=R(this.model.convChannels.get(e.id).outputChannels),p=this._gemmForOutput(u),c=this.selectConvKernel(a,t,e.id),l=p.finalLayer==="shared-input-weights"||p.finalLayer==="shared-auto"&&yi(this.precision,a,!0)<=this._device.limits.maxComputeWorkgroupStorageSize;return c!=="subgroup-matrix"&&t&&this.model.convChannels.get(e.id).outputChannels===3&&(this.kernelSetting==="auto"||this.kernelSetting==="implicit-gemm"||this.kernelSetting==="subgroup-matrix")&&p.finalLayer!=="direct"&&this._device.limits.maxComputeWorkgroupSizeX>=8&&this._device.limits.maxComputeWorkgroupSizeY>=8&&this._device.limits.maxComputeInvocationsPerWorkgroup>=64&&yi(this.precision,a,l)<=this._device.limits.maxComputeWorkgroupStorageSize?{key:`conv-final-rgb/${this.precision}/${e.activation}/in${a}/weights-${l?"shared":"storage"}`,kernel:"direct",code:Yo(this.precision,e.activation,a,l,o),rowTile:n?{kind:"rgb",width:8,height:8}:void 0}:this._quadConvLayers.has(e.id)?this._quadPipelineSpec(a,!1,o):c==="subgroup-matrix"?this._subgroupMatrixSpec(`conv/${e.activation}/in${a}/out${u}`,s,e.activation,a,u,r,void 0,!1,o):{key:`conv-${c}/${this.precision}/${s}/${e.activation}/in${a}/out${u}`+(c==="implicit-gemm"?`/address-${p.addressMode}/weights-${p.weightLayout}-v1/tile-${p.workgroupSize.join("x")}-r${p.rowsPerThread}/loads-${p.loadMode}/shared-${p.sharedLayout}/acc-${p.accumulationOrder}/unroll-${Number(p.unrollRows)}`:""),kernel:c,code:c==="implicit-gemm"?Qo(this.precision,s,e.activation,a,u,p,o):c==="spatial"?Vo(this.precision,s,e.activation,a,u,o):c==="subgroup"?jo(this.precision,s,e.activation,a,u,o):Ho(this.precision,s,e.activation,a,u,o),rowTile:n&&c==="implicit-gemm"?{kind:"gemm",width:ce(p).tileM,height:1}:void 0}}if(e.op==="maxPool2d"){let s=R(this.model.channelsByValue.get(e.id)),a=this._coalescedPool();return{key:`max-pool/${this.precision}/out${s}/${a?"channels":"spatial"}`,kernel:"direct",code:qo(this.precision,s,a,o),rowTile:n?{kind:"pool",width:8,height:8}:void 0}}if(e.op==="fusedConvReluMaxPool2d"){let s=R(this.model.convChannels.get(e.conv.id).inputChannels),a=R(this.model.convChannels.get(e.conv.id).outputChannels);return this._quadConvLayers.has(e.conv.id)?this._quadPipelineSpec(s,!0,o):this._matrixPool()?this._subgroupMatrixSpec(`conv-pool/${e.conv.activation}/in${s}/out${a}`,this.precision,e.conv.activation,s,a,r,void 0,!0,o):{key:`conv-pool/${this.precision}/${e.conv.activation}/in${s}/out${a}`,kernel:"direct",code:Ko(this.precision,e.conv.activation,s,a,o)}}if(e.op==="fusedUpsampleConcatConv2d"){if(e.inputs.length!==2)throw new Error(`Native fused decoder ${e.id} requires two inputs`);let s=e.inputs.map(m=>R(this.model.channelsByValue.get(m.value))),a=e.inputs.findIndex(m=>m.upsample);if(a!==0&&a!==1)throw new Error(`Native fused decoder ${e.id} has no upsample input`);let u=s[0]+s[1],p=t?"fp32":this.precision,c=this.selectConvKernel(u,t),l=c==="subgroup"?"direct":c,h=R(this.model.convChannels.get(e.conv.id).outputChannels);if(this._quadConvEnabled&&e.id==="dec_conv1a"&&e.conv.activation==="relu"&&a===0&&s[0]===8&&s[1]<=3&&h===bt&&this.subPixelDecoder(e))return{key:`decoder-spatial-quad/in${s.join("+")}`,kernel:"spatial",quad:!0,code:on(s[1],s[0],o),rowTile:n?{kind:"quad-decoder",width:me,height:de}:void 0};if(l==="subgroup-matrix"&&this.subPixelDecoder(e)){let m=this.subgroupMatrix;return{key:`subgroup-matrix-subpixel/${this.precision}/${p}/${m.dialect}/${m.componentType}-${m.resultType}-${m.size}-sg${m.subgroupSize}/n${r}${this.subgroupMatrixDoubleBuffer?"-db":""}/${e.conv.activation}/${s.join("+")}/out${h}/up${a}`,kernel:"subgroup-matrix",code:pn(this.precision,p,e.conv.activation,h,m,r,s,a,this.subgroupMatrixDoubleBuffer,o)}}if(l==="subgroup-matrix")return this._subgroupMatrixSpec(`decoder/${e.conv.activation}/${s.join("+")}/out${h}/up${a}`,p,e.conv.activation,u,h,r,{sourceBlocks:s,upsampledSource:a},!1,o);let d=this._gemmForOutput(h),f=l==="implicit-gemm"&&this.subPixelDecoder(e)!==void 0;return{key:`decoder-${l}${f?"-subpixel":""}/${this.precision}/${p}/${e.conv.activation}/${s.join("+")}/out${h}/up${a}`+(l==="implicit-gemm"?`/address-${d.addressMode}/weights-${d.weightLayout}-v1/tile-${d.workgroupSize.join("x")}-r${d.rowsPerThread}/loads-${d.loadMode}/shared-${d.sharedLayout}/acc-${d.accumulationOrder}/unroll-${Number(d.unrollRows)}/decoder-${d.decoderLoad}`:""),kernel:l,code:l==="implicit-gemm"?(f?Jo:Zo)(this.precision,p,e.conv.activation,s,a,h,d,o):l==="spatial"?tn(this.precision,p,e.conv.activation,s,a,h,o):en(this.precision,p,e.conv.activation,s,a,h,o),rowTile:n&&f?{kind:"subpixel",width:ce(d).tileM,height:1}:void 0}}throw new Error(`Native OIDN does not implement unfused ${e.op} node ${e.id}`)}subPixelDecoder(e){if(e.id===this.model.spec.output||e.inputs.length!==2)return;let t=this.selectConvKernel(R(this.model.convChannels.get(e.conv.id).inputChannels),!1);if(!(t==="subgroup-matrix"&&this.subgroupMatrixSubPixel)&&!(t==="implicit-gemm"&&this.gemm.decoderSubPixel&&this.gemm.weightLayout==="k-major"))return;let r=e.inputs[0].upsample?0:e.inputs[1].upsample?1:-1;if(r!==-1)return{sourceBlocks:e.inputs.map(o=>R(this.model.channelsByValue.get(o.value))),upsampledSource:r}}_subgroupMatrixSpec(e,t,r,o,n,s,a,u=!1,p){let c=this.subgroupMatrix;return{key:`subgroup-matrix/${this.precision}/${t}/${c.dialect}/${c.componentType}-${c.resultType}-${c.size}-sg${c.subgroupSize}/n${s}${this.subgroupMatrixDoubleBuffer?"-db":""}/${e}`,kernel:"subgroup-matrix",code:ln(this.precision,t,r,o,n,c,s,this.subgroupMatrixDoubleBuffer,a,u,p)}}fragmentsFor(e){let t=Math.min(this.subgroupMatrixOutputFragments,Math.ceil(R(e.channels)*4/this.subgroupMatrix.size));return this._subgroupMatrixFixedFragments||t===1?t:Math.ceil(e.width/ut)*Math.ceil(e.height/ct)*Math.ceil(R(e.channels)*4/(t*this.subgroupMatrix.size))<nn?1:t}_gemmForOutput(e){if(this.gemm.tilePolicy!=="output-aligned"||this.gemm.workgroupSize[0]!==8||e<=0||e%16!==0)return this.gemm;let t=this._gemmByOutputBlocks.get(e);if(t)return t;let r=Object.freeze({...this.gemm,workgroupSize:Object.freeze([16,this.gemm.workgroupSize[1]])}),o=ce(r),n=Te(r),s=this._device.limits,u=o.workgroupX<=s.maxComputeWorkgroupSizeX&&o.workgroupY<=s.maxComputeWorkgroupSizeY&&o.workgroupX*o.workgroupY<=s.maxComputeInvocationsPerWorkgroup&&(n.input+n.weights)*4*(this.precision==="fp16"?2:4)<=s.maxComputeWorkgroupStorageSize?r:this.gemm;return this._gemmByOutputBlocks.set(e,u),u}_matrixPool(){let e=this.subgroupMatrix;return this.model.spec.family==="oidn-unet-large"&&this.precision==="fp16"&&e?.dialect==="naga"&&e.size===8&&e.subgroupSize===32&&e.componentType==="f16"&&e.resultType==="f32"}convPoolOptions(){return this._matrixPool()?{fuseConvPool:!0}:{fuseConvPool:this._quadConvLayers.size>0,fuseConvPoolLayers:this._quadConvLayers}}_quadTileHeight(e){return this._device.limits.maxComputeWorkgroupStorageSize>=yr(e,de)?de:de/2}_quadPipelineSpec(e,t,r){let o=this._quadTileHeight(e);return{key:`conv-spatial-quad/in${e}/${t?"pool":"relu"}/h${o}`,kernel:"spatial",quad:!0,code:rn(e,t,o,r),rowTile:r?.rows?{kind:t?"quad-pool":"quad",width:me,height:o}:void 0}}_coalescedPool(){return this.gemm.poolLayout==="channels"&&(this.kernelSetting==="auto"||this.kernelSetting==="implicit-gemm"||this.kernelSetting==="subgroup-matrix")}selectConvKernel(e,t,r){let o=this.precision==="fp16"&&e<=this.maxSpatialInputBlocks;return this.kernelSetting==="direct"?"direct":this.kernelSetting==="spatial"?o?"spatial":"direct":this.kernelSetting==="implicit-gemm"?t?"direct":"implicit-gemm":this.kernelSetting==="subgroup"?this.subgroupsAvailable?"subgroup":"direct":this.kernelSetting==="subgroup-matrix"?t?this.subgroupMatrix?.dialect==="naga"?"subgroup-matrix":"direct":this.subgroupMatrix?"subgroup-matrix":"implicit-gemm":t?"direct":r&&this._quadConvLayers.has(r)?"spatial":"implicit-gemm"}dispatchGroups(e,t,r,o,n){let s=R(t.channels);if(e.op==="maxPool2d"&&this._coalescedPool()){let a=Math.ceil(t.width*s/8),u=this._device.limits.maxComputeWorkgroupsPerDimension;return[Math.min(a,u),Math.ceil(t.height/8),Math.ceil(a/u)]}if(r==="subgroup-matrix"){let a=e.op==="fusedConvReluMaxPool2d"?2:1;return[Math.ceil(t.width*a/ut),Math.ceil(t.height*a/ct),Math.ceil(s/(n*this.subgroupMatrix.size/4))]}if(o){let a=e.op==="fusedConvReluMaxPool2d",u=a?e.conv.id:e.id,p=R(this.model.convChannels.get(u).inputChannels),c=a?2:1,l=e.op==="fusedUpsampleConcatConv2d"?de:this._quadTileHeight(p);return[Math.ceil(t.width*c/me),Math.ceil(t.height*c/l),1]}if(r==="implicit-gemm"){let a=ce(this._gemmForOutput(s)),u=e.op==="fusedUpsampleConcatConv2d"&&this.subPixelDecoder(e)!==void 0,p=u?Math.ceil(t.width/2)*Math.ceil(t.height/2):t.width*t.height;return[Math.ceil(p/a.tileM),Math.ceil(s/a.tileNBlocks),u?4:1]}return[Math.ceil(t.width/8),Math.ceil(t.height/8),s]}};function Zs(i,e){return i.width*i.height*R(i.channels)*4*e}function Js(i){return i.op==="concat"?i.inputs:i.op==="fusedUpsampleConcatConv2d"?i.inputs.map(e=>e.value):[i.input]}function dn(i,e){let t=i.nodes.some(a=>a.op==="fusedConvReluMaxPool2d"),r=[],o=new Map;i.nodes.forEach((a,u)=>{for(let p of Js(a))o.set(p,u)}),o.set(i.spec.output,i.nodes.length);let n=(a,u,p,c)=>{let l=Zs(u,p),h=r.filter(f=>f.lastUse<c),d=h.filter(f=>f.capacity>=l).sort((f,g)=>f.capacity-g.capacity)[0];!d&&t&&(d=h.sort((f,g)=>g.capacity-f.capacity)[0]),d||(d={capacity:0,lastUse:-2,values:[]},r.push(d)),d.capacity=Math.max(d.capacity,l),d.lastUse=o.get(a)??-1,d.values.push(a)},s=e==="fp16"?2:4;return n(i.spec.input,i.inputShape,s,-1),i.plannedNodes.forEach(({node:a,outputShape:u},p)=>{n(a.id,u,a.id===i.spec.output?4:s,p)}),r}function $r(i,e){let t=D(i),r=Array.from({length:e},(a,u)=>`@group(0) @binding(${u}) var<storage, read> input${u}: array<vec4<f32>>;`).join(`
`),o=Array.from({length:e},(a,u)=>{let p=u*3;return`if (channel < ${p+3}u) { return input${u}[pixel][channel - ${p}u]; }`}).join(`
  `),n=e,s=e+1;return`${pe(i)}
struct Params {
  width: u32,
  height: u32,
  outputBlocks: u32,
  inputChannels: u32,
}
${r}
@group(0) @binding(${n}) var<storage, read_write> outputData: array<${t}>;
@group(0) @binding(${s}) var<uniform> params: Params;

fn readChannel(pixel: u32, channel: u32) -> f32 {
  ${o}
  return 0.0;
}

@compute @workgroup_size(${8}, ${8}, 1)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  if (gid.x >= params.width || gid.y >= params.height || gid.z >= params.outputBlocks) {
    return;
  }
  let pixel = gid.y * params.width + gid.x;
  let firstChannel = gid.z * 4u;
  let value = vec4<f32>(
    readChannel(pixel, firstChannel),
    readChannel(pixel, firstChannel + 1u),
    readChannel(pixel, firstChannel + 2u),
    readChannel(pixel, firstChannel + 3u)
  );
  outputData[pixel * params.outputBlocks + gid.z] = ${oe("value",i)};
}
`}var Kt;function fn(i){let e=i&32768?-1:1,t=i>>>10&31,r=i&1023;return t===0?e*r*2**-24:t===31?r===0?e*(1/0):NaN:e*(1+r/1024)*2**(t-15)}var hn=new DataView(new ArrayBuffer(4));function gn(i){hn.setFloat32(0,i);let e=hn.getUint32(0),t=e>>>16&32768,r=e>>>23&255,o=e&8388607;if(r===255)return t|31744|(o?512:0);let n=r-127+15;if(n>=31)return t|31744;if(n<=0){if(n<-10)return t;let u=o|8388608,p=14-n,c=u>>>p,l=u&(1<<p)-1,h=1<<p-1,d=l>h||l===h&&c&1?c+1:c;return t|d}let s=n<<10|o>>>13,a=o&8191;return t|(a>4096||a===4096&&s&1?s+1:s)}function ea(){if(!Kt){Kt=new Float32Array(65536);for(let i=0;i<Kt.length;i++)Kt[i]=fn(i)}return Kt}function br(i){if(i.desc.dataType==="Float32")return new Float32Array(i.data.buffer,i.data.byteOffset,i.data.byteLength/4);let e=new Uint16Array(i.data.buffer,i.data.byteOffset,i.data.byteLength/2),t=new Float32Array(e.length);if(e.length<4096)for(let r=0;r<e.length;r++)t[r]=fn(e[r]);else{let r=ea();for(let o=0;o<e.length;o++)t[o]=r[e[o]]}return t}function qt(i,e,t,r){let o=Ht(t.byteLength,4),n=i.createBuffer({label:e,size:o,usage:r,mappedAtCreation:!0});return new Uint8Array(n.getMappedRange()).set(t),n.unmap(),n}function Ti(i,e,t){let r=new Uint32Array(Ht(t.length,4));return r.set(t),qt(i,e,new Uint8Array(r.buffer,r.byteOffset,r.byteLength),ie.UNIFORM)}function mn(i,e,t,r,o){let n=R(t.inputChannels),s=R(t.outputChannels),a=s*t.kernelHeight*t.kernelWidth*n*4*4,u=r==="fp16"&&t.weight.desc.dataType==="Float16",p=r==="fp16"?new Uint16Array(a):void 0,c=p?void 0:new Float32Array(a),l=u?new Uint16Array(t.weight.data.buffer,t.weight.data.byteOffset,t.weight.data.byteLength/2):void 0,h=l?void 0:br(t.weight);for(let g=0;g<s;g++)for(let m=0;m<t.kernelHeight;m++)for(let w=0;w<t.kernelWidth;w++)for(let y=0;y<n;y++)for(let v=0;v<4;v++){let _=g*4+v;for(let $=0;$<4;$++){let x=y*4+$,I=(o==="k-major"?(((m*t.kernelWidth+w)*n+y)*s+g)*16:(((g*t.kernelHeight+m)*t.kernelWidth+w)*n+y)*16)+$*4+v;if(_<t.outputChannels&&x<t.inputChannels){let k=((_*t.inputChannels+x)*t.kernelHeight+m)*t.kernelWidth+w;p?p[I]=l?l[k]:gn(h[k]):c[I]=h[k]}}}let d=new Float32Array(s*4);d.set(br(t.bias));let f=qt(i,`oidn/${e}/weights/${r}/${o}`,p?new Uint8Array(p.buffer):new Uint8Array(c.buffer),ie.STORAGE);try{return{weights:f,weightLayout:o,bias:qt(i,`oidn/${e}/bias`,new Uint8Array(d.buffer),ie.STORAGE)}}catch(g){throw f.destroy(),g}}function _n(i,e,t,r,o,n){let s=R(t.outputChannels),a=o[n],u=o[1-n],p=n===0?0:o[0]*4,c=n===0?o[0]*4:0,l=Ee*a*s*16,h=new Float32Array(l+9*u*s*16),d=br(t.weight),f=(y,v,_,$)=>y<t.outputChannels&&v<t.inputChannels?d[((y*t.inputChannels+v)*3+_)*3+$]:0;for(let y=0;y<s*4;y++){let v=y>>2,_=y&3;for(let $=0;$<a*4;$++)for(let x=0;x<4;x++)for(let b=0;b<4;b++){let I=0;for(let B of wi[x>>1][b>>1])for(let C of wi[x&1][b&1])I+=f(y,p+$,B,C);let k=((x*4+b)*a+($>>2))*s+v;h[k*16+($&3)*4+_]=I}for(let $=0;$<u*4;$++)for(let x=0;x<9;x++){let b=(x*u+($>>2))*s+v;h[l+b*16+($&3)*4+_]=f(y,c+$,x/3|0,x%3)}}let g;if(r==="fp16"){let y=new Uint16Array(h.length);for(let v=0;v<h.length;v++)y[v]=gn(h[v]);g=new Uint8Array(y.buffer)}else g=new Uint8Array(h.buffer);let m=new Float32Array(s*4);m.set(br(t.bias));let w=qt(i,`oidn/${e}/weights/${r}/subpixel`,g,ie.STORAGE);try{return{weights:w,weightLayout:"k-major",bias:qt(i,`oidn/${e}/bias`,new Uint8Array(m.buffer),ie.STORAGE)}}catch(y){throw w.destroy(),y}}var xn=new WeakMap;function ta(i){let e=xn.get(i);return e||(e=new Map,xn.set(i,e)),e}var kr=class{_device;usedKernels=new Set;get weightBuffers(){return[...this._packedConvs.values()].flatMap(e=>[e.weights,e.bias])}precision;kernelSetting;gemm;maxSpatialInputBlocks;subgroupsAvailable;subgroupMatrix;subgroupMatrixOutputFragments;subgroupMatrixSubPixel;subgroupMatrixDoubleBuffer;_model;_kernels;_packedConvs=new Map;_pipelineCache;_executionCache=new Map;_retiredExecutions=new Set;_clock=0;_shapeCacheSize;_profileNextExecution=!1;_profileOperations=0;_resources=new wt;_disposed=!1;constructor(e,t,r={},o=!1){this._device=e,this._pipelineCache=ta(e);let n=new vr(e,t,r,o);this._kernels=n,this.precision=n.precision,this.kernelSetting=n.kernelSetting,this.gemm=n.gemm,this.maxSpatialInputBlocks=n.maxSpatialInputBlocks,this.subgroupsAvailable=n.subgroupsAvailable,this.subgroupMatrix=n.subgroupMatrix,this.subgroupMatrixOutputFragments=n.subgroupMatrixOutputFragments,this.subgroupMatrixSubPixel=n.subgroupMatrixSubPixel,this.subgroupMatrixDoubleBuffer=n.subgroupMatrixDoubleBuffer,this._model=n.model,this._shapeCacheSize=Math.max(1,r.shapeCacheSize??2);try{for(let[s,a]of t.convTensors){let u=this._kernels.selectConvKernel(R(a.inputChannels),s===t.spec.output,s),p=u==="implicit-gemm"?this.gemm.weightLayout:u==="subgroup-matrix"?"k-major":"output-major",c=n.subPixelDecoders.get(s),l=c?_n(e,s,a,this.precision,c.sourceBlocks,c.upsampledSource):mn(e,s,a,this.precision,p);this._resources.track("gpu-buffer",l.weights),this._resources.track("gpu-buffer",l.bias),this._packedConvs.set(s,l)}}catch(s){for(let a of this._packedConvs.values())this._releaseBuffer(a.weights),this._releaseBuffer(a.bias);throw this._packedConvs.clear(),s}}_pipeline(e,t){let r=this._pipelineCache.get(e);return r||(r=this._device.createComputePipeline({label:`oidn/${e}`,layout:"auto",compute:{module:this._device.createShaderModule({label:`oidn/${e}`,code:t}),entryPoint:"main"}}),this._pipelineCache.set(e,r)),r}_nodePipelineSpec(e,t,r,o){return this._kernels.pipelineSpec(e,t,r,o)}_convPoolOptions(){return this._kernels.convPoolOptions()}_nodePipeline(e,t){let{key:r,code:o}=this._nodePipelineSpec(e,t);return this._pipeline(r,o)}_planActivationSlots(e){return dn(e,this.precision)}_createExecution(e,t){let r=rt(this._model,e,t,this._convPoolOptions()),o=new Map,n=[],s=this._planActivationSlots(r),a=[],u=p=>(a.push(p),this._resources.track("gpu-buffer",p));try{s.forEach((_,$)=>{let x=u(this._device.createBuffer({label:`oidn/activation/${e}x${t}/${$}`,size:Ht(_.capacity,4),usage:ie.STORAGE|ie.COPY_SRC|ie.COPY_DST}));n.push({buffer:x,capacity:_.capacity});for(let b of _.values)o.set(b,x)});let p=this._model.inputChannels/3,c=`pack/${this.precision}/${p}`,l=this._pipeline(c,$r(this.precision,p)),h=[],d=[],f=[],g=[],m=[],w=[],y=[];r.plannedNodes.forEach(({node:_,outputShape:$},x)=>{let b=_.id===r.spec.output,I=this.subgroupMatrix?this._kernels.fragmentsFor($):0,k=this._nodePipelineSpec(_,b,I);k.kernel&&this.usedKernels.add(k.kernel);let B=this._pipeline(k.key,k.code);h.push(B),d.push(k.kernel??"direct"),f.push(k.quad??!1),g.push(k.kernel==="subgroup-matrix"?I:0),m.push(this._nodeDispatchGroups(_,$,d[x],f[x],g[x]));let C=o.get(_.id),S,P,O;if(_.op==="conv2d"){let T=r.valueShapes.get(_.input);O=_.id,P=[T.width,T.height,$.width,$.height,R(T.channels),R($.channels)];let M=this._packedConvs.get(O);S=[{binding:0,resource:{buffer:o.get(_.input)}},{binding:1,resource:{buffer:M.weights}},{binding:2,resource:{buffer:M.bias}},{binding:3,resource:{buffer:C}}]}else if(_.op==="maxPool2d"){let T=r.valueShapes.get(_.input);P=[T.width,T.height,$.width,$.height,R($.channels)],S=[{binding:0,resource:{buffer:o.get(_.input)}},{binding:1,resource:{buffer:C}}]}else if(_.op==="fusedConvReluMaxPool2d"){let T=r.valueShapes.get(_.input);O=_.conv.id,P=[T.width,T.height,$.width,$.height,R(T.channels),R($.channels)];let M=this._packedConvs.get(O);S=[{binding:0,resource:{buffer:o.get(_.input)}},{binding:1,resource:{buffer:M.weights}},{binding:2,resource:{buffer:M.bias}},{binding:3,resource:{buffer:C}}]}else if(_.op==="fusedUpsampleConcatConv2d"){O=_.conv.id;let T=r.valueShapes.get(_.inputs[0].value),M=r.valueShapes.get(_.inputs[1].value);P=[$.width,$.height,R($.channels),R(this._model.convChannels.get(O).inputChannels),T.width,T.height,M.width,M.height];let J=this._packedConvs.get(O);S=[{binding:0,resource:{buffer:o.get(_.inputs[0].value)}},{binding:1,resource:{buffer:o.get(_.inputs[1].value)}},{binding:2,resource:{buffer:J.weights}},{binding:3,resource:{buffer:J.bias}},{binding:4,resource:{buffer:C}}]}else throw new Error(`Unexpected native node ${_.op}`);let Q=u(Ti(this._device,`oidn/${_.id}/params/${e}x${t}`,P));y.push(Q),S.push({binding:S.length,resource:{buffer:Q}}),w.push(this._device.createBindGroup({label:`oidn/${_.id}/bindings`,layout:B.getBindGroupLayout(0),entries:S}))});let v=u(Ti(this._device,`oidn/input/params/${e}x${t}`,[e,t,R(this._model.inputChannels),this._model.inputChannels]));return y.push(v),{plan:r,valueBuffers:o,slots:n,nodeBindings:w,nodePipelines:h,nodeKernels:d,nodeQuads:f,nodeFragments:g,nodeDispatches:m,inputPipeline:l,inputUniform:v,ownedBuffers:y,lastUsed:++this._clock}}catch(p){for(let c of a)this._releaseBuffer(c);throw p}}_execution(e,t){if(this._disposed)throw new Error("Native OIDN executor is disposed");let r=`${e}x${t}`,o=this._executionCache.get(r);if(!o&&(o=this._createExecution(e,t),this._executionCache.set(r,o),this._executionCache.size>this._shapeCacheSize)){let n=[...this._executionCache.entries()].filter(([s])=>s!==r).sort((s,a)=>s[1].lastUsed-a[1].lastUsed)[0];n&&(this._executionCache.delete(n[0]),this._retireExecution(n[1]))}return o.lastUsed=++this._clock,o}_retireExecution(e){this._destroyExecution(e)}prewarm(e){for(let t of e)this._execution(t.width,t.height)}profileNextExecution(){return this._device.features.has("timestamp-query")?(this._profileNextExecution=!0,!0):!1}packedInputBuffer(e,t){let r=this._execution(e,t);return r.valueBuffers.get(r.plan.spec.input)}executePacked(e,t){return this._execute([],e,t,!0)}execute(e,t,r){return this._execute(e,t,r,!1)}_nodeDispatchGroups(e,t,r,o,n){return this._kernels.dispatchGroups(e,t,r,o,n)}_execute(e,t,r,o,n,s){let a=this._model.inputChannels/3;if(!o&&e.length!==a)throw new Error(`Native OIDN expected ${a} input buffers, got ${e.length}`);let u=this._execution(t,r),p=u.valueBuffers.get(u.plan.spec.output),c=[...o?[]:["input-pack"],...u.plan.nodes.map(v=>v.op==="fusedConvReluMaxPool2d"&&this._kernels.isQuadLayer(v.conv.id)?`${v.conv.id}+${v.id}`:v.id)],l=this._profileNextExecution&&this._device.features.has("timestamp-query");this._profileNextExecution=!1;let h=c.length*2,d=l?this._resources.track("gpu-query-set",this._device.createQuerySet({type:"timestamp",count:h})):void 0,f=h*8,g,m;try{g=l?this._resources.track("gpu-buffer",this._device.createBuffer({label:`oidn/profile/resolve/${t}x${r}`,size:f,usage:ie.QUERY_RESOLVE|ie.COPY_SRC})):void 0,m=l?this._resources.track("gpu-buffer",this._device.createBuffer({label:`oidn/profile/readback/${t}x${r}`,size:f,usage:ie.COPY_DST|ie.MAP_READ})):void 0}catch(v){throw this._releaseBuffer(m),this._releaseBuffer(g),this._releaseQuerySet(d),v}let w=(v,_)=>({label:v,...d?{timestampWrites:{querySet:d,beginningOfPassWriteIndex:_*2,endOfPassWriteIndex:_*2+1}}:{}}),y=p;try{let v=n??this._device.createCommandEncoder({label:`oidn/native/${t}x${r}`});if(!o){let _=e.map((b,I)=>({binding:I,resource:{buffer:b}}));_.push({binding:a,resource:{buffer:u.valueBuffers.get(u.plan.spec.input)}}),_.push({binding:a+1,resource:{buffer:u.inputUniform}});let $=this._device.createBindGroup({label:"oidn/input/bindings",layout:u.inputPipeline.getBindGroupLayout(0),entries:_}),x=v.beginComputePass(w("oidn/input-pack",0));x.setPipeline(u.inputPipeline),x.setBindGroup(0,$),x.dispatchWorkgroups(Math.ceil(t/8),Math.ceil(r/8),R(this._model.inputChannels)),x.end()}u.plan.plannedNodes.forEach(({node:_},$)=>{let x=v.beginComputePass(w(`oidn/${_.id}`,$+(o?0:1)));x.setPipeline(u.nodePipelines[$]),x.setBindGroup(0,u.nodeBindings[$]);let b=u.nodeDispatches[$];x.dispatchWorkgroups(b[0],b[1],b[2]),x.end()}),d&&(v.resolveQuerySet(d,0,h,g,0),v.copyBufferToBuffer(g,0,m,0,f)),s&&(y=s(p)),this._device.queue.submit([v.finish()])}catch(v){throw this._releaseBuffer(m),this._releaseBuffer(g),this._releaseQuerySet(d),v}return d&&(this._profileOperations++,this._readProfile(d,g,m,c)),y}_readProfile(e,t,r,o){this._releaseQuerySet(e),this._releaseBuffer(t),this._releaseBuffer(r),this._profileOperations--}_releaseBuffer(e){this._resources.release("gpu-buffer",e,()=>e.destroy())}_releaseQuerySet(e){this._resources.release("gpu-query-set",e,()=>e.destroy())}_destroyExecution(e){e.slots.forEach(t=>this._releaseBuffer(t.buffer)),e.ownedBuffers.forEach(t=>this._releaseBuffer(t))}getResourceInfo(){return this._resources.snapshot(this._retiredExecutions.size+this._profileOperations)}dispose(){if(!this._disposed){this._disposed=!0;for(let e of this._packedConvs.values())this._releaseBuffer(e.weights),this._releaseBuffer(e.bias);this._packedConvs.clear();for(let e of this._executionCache.values())this._destroyExecution(e);this._executionCache.clear();for(let e of this._retiredExecutions)this._destroyExecution(e);this._retiredExecutions.clear()}}};var yn=new WeakMap,kt=class extends kr{_lastExecutionProfile;_tileKernels;_layered;_layeredMiss;_tileWorkspaceVersion=0;_cpuRun;constructor(e,t,r){super(e,t,r,!0)}get tileWorkspaceVersion(){return this._tileWorkspaceVersion}_execution(e,t){let r=this._executionCache.has(`${e}x${t}`),o=super._execution(e,t);return r||this._tileWorkspaceVersion++,o}execute(e,t,r){return super.execute(e,t,r)}executeTile(e,t,r,o,n){return this._execute(t??[],r,o,t===void 0,e,s=>n(s))}get _asyncDevice(){return this._device}get _pipelinePromises(){let e=yn.get(this._device);return e||(e=new Map,yn.set(this._device,e)),e}getLastExecutionProfile(){return this._lastExecutionProfile}_pipelineAsync(e,t){let r=this._pipelineCache.get(e);if(r)return Promise.resolve(r);let o=this._pipelinePromises.get(e);if(o)return o;let n=this._asyncDevice.createComputePipelineAsync({label:`oidn/${e}`,layout:"auto",compute:{module:this._device.createShaderModule({label:`oidn/${e}`,code:t}),entryPoint:"main"}}).then(s=>(this._pipelineCache.set(e,s),this._pipelinePromises.delete(e),s),s=>{throw this._pipelinePromises.delete(e),s});return this._pipelinePromises.set(e,n),n}_retireExecution(e){this._retiredExecutions.add(e),this._asyncDevice.queue.onSubmittedWorkDone().catch(()=>{}).then(()=>{this._retiredExecutions.delete(e),this._destroyExecution(e)})}tileFootprint(e,t){let r=this._tileKernels;if(!r)return;let o=rt(this._model,e,t,this._convPoolOptions()),n=this._planActivationSlots(o),s=16+32*o.plannedNodes.length,a=0,u=0;for(let{capacity:p}of n)s+=p,a=Math.max(a,p);for(let{node:p,outputShape:c}of o.plannedNodes){let l=r.get(p.id);if(!l)return;let{kernel:h,quad:d}=l,f=h==="subgroup-matrix"?this._kernels.fragmentsFor(c):0,[g,m,w]=this._nodeDispatchGroups(p,c,h,d,f);u=Math.max(u,g,m,w)}return{bytes:s,largestStorageBuffer:a,maxWorkgroups:u}}currentLayered(e,t){let r=this._layered;return r?.width===e&&r.height===t?r:void 0}_tileWorkspaceBytes(e){let t=0;for(let r of[...this._executionCache.values(),...this._retiredExecutions]){for(let o of r.slots)t+=o.buffer.size;for(let o of r.ownedBuffers)t+=o.size}for(let{width:r,height:o}of e)this._executionCache.has(`${r}x${o}`)||(t+=this.tileFootprint(r,o)?.bytes??1/0);return t}prepareLayered(e,t,r,o,n,s,a,u){let p=this._device,{limits:c}=p,l=this._layeredMiss;if(l?.width===e&&l.height===t&&l.band===u)return;let h=this.weightBuffers.reduce((g,m)=>g+m.size,0),d=Math.max(80,e*t*16),f=d>Math.min(c.maxStorageBufferBindingSize,c.maxBufferSize)?[]:this._layeredWindows(e,t,h+d);if(!f.length){this._layeredMiss={width:e,height:t,band:u};return}return this._compileLayered(f,e,t,h,r,o,n,s,a,u)}_layeredWindows(e,t,r){let{limits:o}=this._device,n=lr(this._model.spec.receptiveField),s=[],a=1/0;for(let u=1;u<=Co;u++){let p=vo(e,u,n);if(p.inputWidth>=a)continue;a=p.inputWidth;let c=rt(this._model,p.inputWidth,Math.ceil(t/16)*16,this._convPoolOptions()),l=Oo(c,o.minStorageBufferOffsetAlignment);if(l===void 0)break;l<=o.maxBufferSize&&l+r+fi<=hr&&s.push({image:c,windows:p.windows,overlap:p.overlap})}return s}async _compileLayered(e,t,r,o,n,s,a,u,p,c){let l=this._device,{limits:h}=l,d=yt.uniformStride(h),f=[],g=this._model.spec.family==="oidn-unet-large",m=g&&t*r>=1920*1080,w=g&&t===1920&&r===1080?hi.slice(1):hi,y=c===void 0?[w.filter(_=>_>=gi),w.filter(_=>_<gi)]:[[c]],v=0;for(let _ of y)for(let[$,{image:x,windows:b,overlap:I}]of e.entries()){if($<v)continue;let k=f.length;for(let B of _){if(!a()||this._disposed)return;let C=No(x,t,r,B,h.minStorageBufferOffsetAlignment,b,I);if(!C)return;let S=Mo(C,m),P=o+S.arenaBytes+S.outputBytes+Math.max(fi,d*S.jobs.length);if(P>hr||S.arenaBytes>h.maxBufferSize||S.largestBinding>Math.min(h.maxStorageBufferBindingSize,h.maxBufferSize)||d*S.jobs.length>h.maxBufferSize)continue;let O=yt.describe(S,t,r,n,s,(A,ee)=>{let ve=this._nodePipelineSpec(A,A.id===x.spec.output),re=A.op==="fusedConvReluMaxPool2d"||A.op==="fusedUpsampleConcatConv2d"?A.conv.id:A.id,Ce=this._packedConvs.get(re);return{spec:ve,dispatch:this._nodeDispatchGroups(A,ee,ve.kernel??"direct",ve.quad??!1,0),weights:Ce?.weights,bias:Ce?.bias}},(A,ee)=>this._nodePipelineSpec(A,A.id===x.spec.output,void 0,ee));if(O.some(({groups:A})=>A.some(ee=>ee>h.maxComputeWorkgroupsPerDimension)))continue;let Q=new Map(O.flatMap(({pipeline:A,alpha:ee})=>ee?[A,ee]:[A]).map(A=>[A.key,A])),T=new Map(await Promise.all([...Q.values()].map(async({key:A,code:ee})=>[A,await this._pipelineAsync(A,ee)])));if(!a()||this._disposed)return;let M={plan:S,width:t,height:r,jobs:O,pipelines:T},J=this._layered?.bytes??0;if(!f.length&&P+J+this._tileWorkspaceBytes(u)+p()<=hr){let A=await this._allocateLayered(M);if(!a()||this._disposed){A?.dispose();return}if(A)return{workspace:A,bands:[M]}}f.push(M)}if(f.length>k){v=$;break}}if(f.length)return{bands:f};this._layeredMiss={width:t,height:r,band:c}}async _allocateLayered({plan:e,width:t,height:r,jobs:o,pipelines:n}){let s=this._device;s.pushErrorScope("validation"),s.pushErrorScope("out-of-memory");let a,u,p;try{a=this._resources.track("gpu-buffer",s.createBuffer({label:"oidn/rows/output",size:e.outputBytes,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC})),u=new yt(s,this._resources,e,t,r,a,o,n)}catch(h){p=h}let[c,l]=await Promise.all([s.popErrorScope(),s.popErrorScope()]);if(u&&!c&&!l)return u;if(u?u.dispose():this._releaseBuffer(a),!c&&(p||l))throw p??l}async activateLayered(e,t,r){let o=e.workspace;try{if(await this._asyncDevice.queue.onSubmittedWorkDone(),!t()||this._disposed)return;if(this._destroyLayered(),this._retainTileShapes([]),r(),!o){for(let n of e.bands)if(o=await this._allocateLayered(n),o||!t()||this._disposed)break}return!t()||this._disposed?void 0:(this._layered=o,o=void 0,this._layered)}finally{o?.dispose()}}retireLayered(){if(this._layered)return this._asyncDevice.queue.onSubmittedWorkDone().then(()=>this._destroyLayered())}_destroyLayered(){this._layered?.dispose(),this._layered=void 0}dispose(){this._destroyLayered(),super.dispose()}prepareLargerTileShapes(e,t){if(!(this._retiredExecutions.size===0&&this._executionCache.size===e.length&&e.every(({width:r,height:o})=>this._executionCache.has(`${r}x${o}`))))return this._allocateTileShapes(e,t)}async _allocateTileShapes(e,t){let r=this._device;if(await r.queue.onSubmittedWorkDone(),!t())return!1;this._retainTileShapes(e);try{r.pushErrorScope("validation"),r.pushErrorScope("out-of-memory");let o;try{this.prewarm(e)}catch(a){o=a}let[n,s]=await Promise.all([r.popErrorScope(),r.popErrorScope()]);if(n)return this._retainTileShapes([]),!1;if(o||s)throw o??s;return!0}catch(o){throw this._retainTileShapes([]),o}}_retainTileShapes(e){let t=new Set(e.map(({width:r,height:o})=>`${r}x${o}`));for(let[r,o]of this._executionCache)t.has(r)||(this._executionCache.delete(r),this._destroyExecution(o))}async prepare(){if(this._disposed)throw new Error("Native OIDN executor is disposed");let e=Xe(this._model,this.subgroupMatrix?{fuseConvPool:!1}:this._convPoolOptions()),t=this._model.inputChannels/3,r=e.nodes.map(a=>this._nodePipelineSpec(a,a.id===e.spec.output)),o=[{key:`pack/${this.precision}/${t}`,code:$r(this.precision,t)},...r];await Promise.all(o.map(({key:a,code:u})=>this._pipelineAsync(a,u)));let n=this.subgroupMatrix?Xe(this._model,this._convPoolOptions()):e,s=n===e?r:n.nodes.map(a=>this._nodePipelineSpec(a,a.id===n.spec.output));this._tileKernels=new Map(n.nodes.map(({id:a},u)=>{let{kernel:p,quad:c}=s[u];return[a,{kernel:p??"direct",quad:c??!1}]}))}_readProfile(e,t,r,o){this._lastExecutionProfile=(async()=>{try{await r.mapAsync(xi.READ);let n=new Uint32Array(r.getMappedRange()),s=u=>n[u*2+1]*4294967296+n[u*2],a=o.map((u,p)=>({id:u,durationMs:(s(p*2+1)-s(p*2))/1e6}));return{totalMs:a.reduce((u,p)=>u+p.durationMs,0),layers:a}}finally{r.mapState==="mapped"&&r.unmap(),this._releaseQuerySet(e),this._releaseBuffer(t),this._releaseBuffer(r),this._profileOperations--}})()}async executeCPU(e,t,r,o){let n=this._cpuRun,s,a=new Promise(u=>{s=u});this._cpuRun=a;try{if(n&&await n,o&&!o.isActive())throw new DOMException("The CPU run was cancelled","AbortError");let p=(o?.scoped??(c=>c()))(()=>this._submitCPU(e,t,r));return await this._readCPU(p,t*r)}finally{this._cpuRun===a&&(this._cpuRun=void 0),s()}}_submitCPU(e,t,r){let o=t*r*this._model.inputChannels;if(e.length!==o)throw new Error(`Native OIDN CPU input has ${e.length} values, expected ${o}`);let n=this._execution(t,r),s=this._model.inputChannels/3,a=t*r;n.cpuInputBuffers||(n.cpuInputBuffers=Array.from({length:s},(c,l)=>{let h=this._device.createBuffer({label:`oidn/cpu-input/${t}x${r}/${l}`,size:a*16,usage:ie.STORAGE|ie.COPY_DST});return this._resources.track("gpu-buffer",h),n.ownedBuffers.push(h),h}),n.cpuReadbackBuffer=this._device.createBuffer({label:`oidn/cpu-readback/${t}x${r}`,size:a*16,usage:ie.COPY_DST|ie.MAP_READ}),this._resources.track("gpu-buffer",n.cpuReadbackBuffer),n.ownedBuffers.push(n.cpuReadbackBuffer));for(let c=0;c<s;c++){let l=new Float32Array(a*4);for(let h=0;h<a;h++){let d=h*this._model.inputChannels+c*3,f=h*4;l[f]=e[d],l[f+1]=e[d+1],l[f+2]=e[d+2]}this._device.queue.writeBuffer(n.cpuInputBuffers[c],0,new Uint8Array(l.buffer,l.byteOffset,l.byteLength))}let u=super.execute(n.cpuInputBuffers,t,r),p=this._device.createCommandEncoder({label:`oidn/cpu-readback/${t}x${r}`});return p.copyBufferToBuffer(u,0,n.cpuReadbackBuffer,0,a*16),this._device.queue.submit([p.finish()]),n.cpuReadbackBuffer}async _readCPU(e,t){await e.mapAsync(xi.READ);let r=new Float32Array(e.getMappedRange()),o=new Float32Array(t*3);for(let n=0;n<t;n++)o[n*3]=r[n*4],o[n*3+1]=r[n*4+1],o[n*3+2]=r[n*4+2];return e.unmap(),o}};var wn="This is not an object",vn="This is not a Float16Array object",Pi="This constructor is not a subclass of Float16Array",Tr="The constructor property value is not an object",$n="Species constructor didn't return TypedArray object",bn="Derived constructor created TypedArray object which was too small length",Tt="Attempting to access detached ArrayBuffer",Qt="Cannot convert undefined or null to object",Pr="Cannot mix BigInt and other types, use explicit conversions",Ii="@@iterator property is not callable",Si="Reduce of empty array with no initial value",kn="The comparison function must be either a function or undefined",Ir="Offset is out of bounds";function V(i){return(e,...t)=>he(i,e,t)}function Pt(i,e){return V(Ve(i,e).get)}var{apply:he,construct:It,defineProperty:Ci,get:Br,getOwnPropertyDescriptor:Ve,getPrototypeOf:St,has:Zt,ownKeys:Cr,set:Mi,setPrototypeOf:Ai}=Reflect,Tn=Proxy,{EPSILON:Pn,MAX_SAFE_INTEGER:Ei,isFinite:Mr,isNaN:Ue}=Number,{iterator:_e,species:In,toStringTag:Ar,for:Sn}=Symbol,lt=Object,{create:Jt,defineProperty:pt,freeze:Bn,is:Oi}=lt,Bi=lt.prototype,Cn=Bi.__lookupGetter__?V(Bi.__lookupGetter__):(i,e)=>{if(i==null)throw K(Qt);let t=lt(i);do{let r=Ve(t,e);if(r!==void 0)return Oe(r,"get")?r.get:void 0}while((t=St(t))!==null)},Oe=lt.hasOwn||V(Bi.hasOwnProperty),Mn=Array,Ni=Mn.isArray,Er=Mn.prototype,An=V(Er.join),En=V(Er.push),On=V(Er.toLocaleString),er=Er[_e],Nn=V(er),{abs:Ln,trunc:Or}=Math,Bt=ArrayBuffer,Un=Bt.isView,Rn=Bt.prototype,Dn=V(Rn.slice),Wn=Pt(Rn,"byteLength"),Sr=typeof SharedArrayBuffer<"u"?SharedArrayBuffer:null,zn=Sr&&Pt(Sr.prototype,"byteLength"),Nr=St(Uint8Array),ra=Nr.from,ne=Nr.prototype,Gn=ne[_e],Fn=V(ne.keys),Yn=V(ne.values),Xn=V(ne.entries),Hn=V(ne.set),Li=V(ne.reverse),jn=V(ne.fill),Vn=V(ne.copyWithin),Ui=V(ne.sort),Ct=V(ne.slice),Kn=V(ne.subarray),se=Pt(ne,"buffer"),Ke=Pt(ne,"byteOffset"),W=Pt(ne,"length"),Ri=Pt(ne,Ar),qn=Uint8Array,fe=Uint16Array,Di=(...i)=>he(ra,fe,i),Lr=Uint32Array,Qn=Float32Array,Re=St([][_e]()),Mt=V(Re.next),Zn=V((function*(){})().next),Jn=St(Re),es=DataView.prototype,mc=V(es.getUint16),_c=V(es.setUint16),K=TypeError,Ur=RangeError,Wi=WeakSet,ts=Wi.prototype,rs=V(ts.add),is=V(ts.has),At=WeakMap,zi=At.prototype,Et=V(zi.get),os=V(zi.has),tr=V(zi.set);var ns=new At,ia=Jt(null,{next:{value:function(){let e=Et(ns,this);return Mt(e)}},[_e]:{value:function(){return this}}});function rr(i){if(i[_e]===er&&Re.next===Mt)return i;let e=Jt(ia);return tr(ns,e,Nn(i)),e}var ss=new At,as=Jt(Jn,{next:{value:function(){let e=Et(ss,this);return Zn(e)},writable:!0,configurable:!0}});for(let i of Cr(Re))i!=="next"&&pt(as,i,Ve(Re,i));function Gi(i){let e=Jt(as);return tr(ss,e,i),e}function dt(i){return i!==null&&typeof i=="object"||typeof i=="function"}function Fi(i){return i!==null&&typeof i=="object"}function ir(i){return Ri(i)!==void 0}function Rr(i){let e=Ri(i);return e==="BigInt64Array"||e==="BigUint64Array"}function oa(i){try{return Ni(i)?!1:(Wn(i),!0)}catch{return!1}}function Yi(i){if(Sr===null)return!1;try{return zn(i),!0}catch{return!1}}function us(i){return oa(i)||Yi(i)}function Xi(i){return Ni(i)?i[_e]===er&&Re.next===Mt:!1}function cs(i){return ir(i)?i[_e]===Gn&&Re.next===Mt:!1}function or(i){if(typeof i!="string")return!1;let e=+i;return i!==e+""||!Mr(e)?!1:e===Or(e)}var nr=Sn("__Float16Array__");function ls(i){if(!Fi(i))return!1;let e=St(i);if(!Fi(e))return!1;let t=e.constructor;if(t===void 0)return!1;if(!dt(t))throw K(Tr);return Zt(t,nr)}var Hi=1/Pn;function na(i){return i+Hi-Hi}var ds=6103515625e-14,sa=65504,hs=.0009765625,ps=hs*ds,aa=hs*Hi;function ua(i){let e=+i;if(!Mr(e)||e===0)return e;let t=e>0?1:-1,r=Ln(e);if(r<ds)return t*na(r/ps)*ps;let o=(1+aa)*r,n=o-(o-r);return n>sa||Ue(n)?t*(1/0):t*n}var fs=new Bt(4),gs=new Qn(fs),ms=new Lr(fs),Pe=new fe(512),Ie=new qn(512);for(let i=0;i<256;++i){let e=i-127;e<-24?(Pe[i]=0,Pe[i|256]=32768,Ie[i]=24,Ie[i|256]=24):e<-14?(Pe[i]=1024>>-e-14,Pe[i|256]=1024>>-e-14|32768,Ie[i]=-e-1,Ie[i|256]=-e-1):e<=15?(Pe[i]=e+15<<10,Pe[i|256]=e+15<<10|32768,Ie[i]=13,Ie[i|256]=13):e<128?(Pe[i]=31744,Pe[i|256]=64512,Ie[i]=24,Ie[i|256]=24):(Pe[i]=31744,Pe[i|256]=64512,Ie[i]=13,Ie[i|256]=13)}function Se(i){gs[0]=ua(i);let e=ms[0],t=e>>23&511;return Pe[t]+((e&8388607)>>Ie[t])}var ji=new Lr(2048);for(let i=1;i<1024;++i){let e=i<<13,t=0;for(;(e&8388608)===0;)e<<=1,t-=8388608;e&=-8388609,t+=947912704,ji[i]=e|t}for(let i=1024;i<2048;++i)ji[i]=939524096+(i-1024<<13);var Ot=new Lr(64);for(let i=1;i<31;++i)Ot[i]=i<<23;Ot[31]=1199570944;Ot[32]=2147483648;for(let i=33;i<63;++i)Ot[i]=2147483648+(i-32<<23);Ot[63]=3347054592;var _s=new fe(64);for(let i=1;i<64;++i)i!==32&&(_s[i]=1024);function X(i){let e=i>>10;return ms[0]=ji[_s[e]+(i&1023)]+Ot[e],gs[0]}function Ne(i){let e=+i;return Ue(e)||e===0?0:Or(e)}function Dr(i){let e=Ne(i);return e<0?0:e<Ei?e:Ei}function sr(i,e){if(!dt(i))throw K(wn);let t=i.constructor;if(t===void 0)return e;if(!dt(t))throw K(Tr);let r=t[In];return r??e}function Nt(i){if(Yi(i))return!1;try{return Dn(i,0,0),!1}catch{}return!0}function Vi(i,e){let t=Ue(i),r=Ue(e);if(t&&r)return 0;if(t)return 1;if(r||i<e)return-1;if(i>e)return 1;if(i===0&&e===0){let o=Oi(i,0),n=Oi(e,0);if(!o&&n)return-1;if(o&&!n)return 1}return 0}var Ki=2,zr=new At;function ht(i){return os(zr,i)||!Un(i)&&ls(i)}function G(i){if(!ht(i))throw K(vn)}function Wr(i,e){let t=ht(i),r=ir(i);if(!t&&!r)throw K($n);if(typeof e=="number"){let o;if(t){let n=E(i);o=W(n)}else o=W(i);if(o<e)throw K(bn)}if(Rr(i))throw K(Pr)}function E(i){let e=Et(zr,i);if(e!==void 0){let o=se(e);if(Nt(o))throw K(Tt);return e}let t=i.buffer;if(Nt(t))throw K(Tt);let r=It(xe,[t,i.byteOffset,i.length],i.constructor);return Et(zr,r)}function xs(i){let e=W(i),t=[];for(let r=0;r<e;++r)t[r]=X(i[r]);return t}var ys=new Wi;for(let i of Cr(ne)){if(i===Ar)continue;let e=Ve(ne,i);Oe(e,"get")&&typeof e.get=="function"&&rs(ys,e.get)}var ca=Bn({get(i,e,t){return or(e)&&Oe(i,e)?X(Br(i,e)):is(ys,Cn(i,e))?Br(i,e):Br(i,e,t)},set(i,e,t,r){return or(e)&&Oe(i,e)?Mi(i,e,Se(t)):Mi(i,e,t,r)},getOwnPropertyDescriptor(i,e){if(or(e)&&Oe(i,e)){let t=Ve(i,e);return t.value=X(t.value),t}return Ve(i,e)},defineProperty(i,e,t){return or(e)&&Oe(i,e)&&Oe(t,"value")?(t.value=Se(t.value),Ci(i,e,t)):Ci(i,e,t)}}),xe=class i{constructor(e,t,r){let o;if(ht(e))o=It(fe,[E(e)],new.target);else if(dt(e)&&!us(e)){let s,a;if(ir(e)){s=e,a=W(e);let u=se(e);if(Nt(u))throw K(Tt);if(Rr(e))throw K(Pr);let p=new Bt(a*Ki);o=It(fe,[p],new.target)}else{let u=e[_e];if(u!=null&&typeof u!="function")throw K(Ii);u!=null?Xi(e)?(s=e,a=e.length):(s=[...e],a=s.length):(s=e,a=Dr(s.length)),o=It(fe,[a],new.target)}for(let u=0;u<a;++u)o[u]=Se(s[u])}else o=It(fe,arguments,new.target);let n=new Tn(o,ca);return tr(zr,n,o),n}static from(e,...t){let r=this;if(!Zt(r,nr))throw K(Pi);if(r===i){if(ht(e)&&t.length===0){let c=E(e),l=new fe(se(c),Ke(c),W(c));return new i(se(Ct(l)))}if(t.length===0)return new i(se(Di(e,Se)));let u=t[0],p=t[1];return new i(se(Di(e,function(c,...l){return Se(he(u,this,[c,...rr(l)]))},p)))}let o,n,s=e[_e];if(s!=null&&typeof s!="function")throw K(Ii);if(s!=null)Xi(e)?(o=e,n=e.length):cs(e)?(o=e,n=W(e)):(o=[...e],n=o.length);else{if(e==null)throw K(Qt);o=lt(e),n=Dr(o.length)}let a=new r(n);if(t.length===0)for(let u=0;u<n;++u)a[u]=o[u];else{let u=t[0],p=t[1];for(let c=0;c<n;++c)a[c]=he(u,p,[o[c],c])}return a}static of(...e){let t=this;if(!Zt(t,nr))throw K(Pi);let r=e.length;if(t===i){let n=new i(r),s=E(n);for(let a=0;a<r;++a)s[a]=Se(e[a]);return n}let o=new t(r);for(let n=0;n<r;++n)o[n]=e[n];return o}keys(){G(this);let e=E(this);return Fn(e)}values(){G(this);let e=E(this);return Gi((function*(){for(let t of Yn(e))yield X(t)})())}entries(){G(this);let e=E(this);return Gi((function*(){for(let[t,r]of Xn(e))yield[t,X(r)]})())}at(e){G(this);let t=E(this),r=W(t),o=Ne(e),n=o>=0?o:r+o;if(!(n<0||n>=r))return X(t[n])}with(e,t){G(this);let r=E(this),o=W(r),n=Ne(e),s=n>=0?n:o+n,a=+t;if(s<0||s>=o)throw Ur(Ir);let u=new fe(se(r),Ke(r),W(r)),p=new i(se(Ct(u))),c=E(p);return c[s]=Se(a),p}map(e,...t){G(this);let r=E(this),o=W(r),n=t[0],s=sr(r,i);if(s===i){let u=new i(o),p=E(u);for(let c=0;c<o;++c){let l=X(r[c]);p[c]=Se(he(e,n,[l,c,this]))}return u}let a=new s(o);Wr(a,o);for(let u=0;u<o;++u){let p=X(r[u]);a[u]=he(e,n,[p,u,this])}return a}filter(e,...t){G(this);let r=E(this),o=W(r),n=t[0],s=[];for(let p=0;p<o;++p){let c=X(r[p]);he(e,n,[c,p,this])&&En(s,c)}let a=sr(r,i),u=new a(s);return Wr(u),u}reduce(e,...t){G(this);let r=E(this),o=W(r);if(o===0&&t.length===0)throw K(Si);let n,s;t.length===0?(n=X(r[0]),s=1):(n=t[0],s=0);for(let a=s;a<o;++a)n=e(n,X(r[a]),a,this);return n}reduceRight(e,...t){G(this);let r=E(this),o=W(r);if(o===0&&t.length===0)throw K(Si);let n,s;t.length===0?(n=X(r[o-1]),s=o-2):(n=t[0],s=o-1);for(let a=s;a>=0;--a)n=e(n,X(r[a]),a,this);return n}forEach(e,...t){G(this);let r=E(this),o=W(r),n=t[0];for(let s=0;s<o;++s)he(e,n,[X(r[s]),s,this])}find(e,...t){G(this);let r=E(this),o=W(r),n=t[0];for(let s=0;s<o;++s){let a=X(r[s]);if(he(e,n,[a,s,this]))return a}}findIndex(e,...t){G(this);let r=E(this),o=W(r),n=t[0];for(let s=0;s<o;++s){let a=X(r[s]);if(he(e,n,[a,s,this]))return s}return-1}findLast(e,...t){G(this);let r=E(this),o=W(r),n=t[0];for(let s=o-1;s>=0;--s){let a=X(r[s]);if(he(e,n,[a,s,this]))return a}}findLastIndex(e,...t){G(this);let r=E(this),o=W(r),n=t[0];for(let s=o-1;s>=0;--s){let a=X(r[s]);if(he(e,n,[a,s,this]))return s}return-1}every(e,...t){G(this);let r=E(this),o=W(r),n=t[0];for(let s=0;s<o;++s)if(!he(e,n,[X(r[s]),s,this]))return!1;return!0}some(e,...t){G(this);let r=E(this),o=W(r),n=t[0];for(let s=0;s<o;++s)if(he(e,n,[X(r[s]),s,this]))return!0;return!1}set(e,...t){G(this);let r=E(this),o=Ne(t[0]);if(o<0)throw Ur(Ir);if(e==null)throw K(Qt);if(Rr(e))throw K(Pr);if(ht(e))return Hn(E(this),E(e),o);if(ir(e)){let u=se(e);if(Nt(u))throw K(Tt)}let n=W(r),s=lt(e),a=Dr(s.length);if(o===1/0||a+o>n)throw Ur(Ir);for(let u=0;u<a;++u)r[u+o]=Se(s[u])}reverse(){G(this);let e=E(this);return Li(e),this}toReversed(){G(this);let e=E(this),t=new fe(se(e),Ke(e),W(e)),r=new i(se(Ct(t))),o=E(r);return Li(o),r}fill(e,...t){G(this);let r=E(this);return jn(r,Se(e),...rr(t)),this}copyWithin(e,t,...r){G(this);let o=E(this);return Vn(o,e,t,...rr(r)),this}sort(e){G(this);let t=E(this),r=e!==void 0?e:Vi;return Ui(t,(o,n)=>r(X(o),X(n))),this}toSorted(e){G(this);let t=E(this);if(e!==void 0&&typeof e!="function")throw new K(kn);let r=e!==void 0?e:Vi,o=new fe(se(t),Ke(t),W(t)),n=new i(se(Ct(o))),s=E(n);return Ui(s,(a,u)=>r(X(a),X(u))),n}slice(e,t){G(this);let r=E(this),o=sr(r,i);if(o===i){let f=new fe(se(r),Ke(r),W(r));return new i(se(Ct(f,e,t)))}let n=W(r),s=Ne(e),a=t===void 0?n:Ne(t),u;s===-1/0?u=0:s<0?u=n+s>0?n+s:0:u=n<s?n:s;let p;a===-1/0?p=0:a<0?p=n+a>0?n+a:0:p=n<a?n:a;let c=p-u>0?p-u:0,l=new o(c);if(Wr(l,c),c===0)return l;let h=se(r);if(Nt(h))throw K(Tt);let d=0;for(;u<p;)l[d]=X(r[u]),++u,++d;return l}subarray(e,t){G(this);let r=E(this),o=sr(r,i),n=new fe(se(r),Ke(r),W(r)),s=Kn(n,e,t),a=new o(se(s),Ke(s),W(s));return Wr(a),a}indexOf(e,...t){G(this);let r=E(this),o=W(r),n=Ne(t[0]);if(n===1/0)return-1;n<0&&(n+=o,n<0&&(n=0));for(let s=n;s<o;++s)if(Oe(r,s)&&X(r[s])===e)return s;return-1}lastIndexOf(e,...t){G(this);let r=E(this),o=W(r),n=t.length>=1?Ne(t[0]):o-1;if(n===-1/0)return-1;n>=0?n=n<o-1?n:o-1:n+=o;for(let s=n;s>=0;--s)if(Oe(r,s)&&X(r[s])===e)return s;return-1}includes(e,...t){G(this);let r=E(this),o=W(r),n=Ne(t[0]);if(n===1/0)return!1;n<0&&(n+=o,n<0&&(n=0));let s=Ue(e);for(let a=n;a<o;++a){let u=X(r[a]);if(s&&Ue(u)||u===e)return!0}return!1}join(e){G(this);let t=E(this),r=xs(t);return An(r,e)}toLocaleString(...e){G(this);let t=E(this),r=xs(t);return On(r,...rr(e))}get[Ar](){if(ht(this))return"Float16Array"}};pt(xe,"BYTES_PER_ELEMENT",{value:Ki});pt(xe,nr,{});Ai(xe,Nr);var Gr=xe.prototype;pt(Gr,"BYTES_PER_ELEMENT",{value:Ki});pt(Gr,_e,{value:Gr.values,writable:!0,configurable:!0});Ai(Gr,ne);var ws=new WeakMap;function la(i,e){let t=ws.get(i);t||(t=new Map,ws.set(i,t));let r=t.get(e);if(!r){let o=i.createShaderModule({label:`oidn/webnn/input-pack/${e}`,code:ha(e)}),n=i.createShaderModule({label:"oidn/webnn/output-unpack",code:fa()});r={input:i.createComputePipeline({label:`oidn/webnn/input-pack/${e}`,layout:"auto",compute:{module:o,entryPoint:"main"}}),output:i.createComputePipeline({label:"oidn/webnn/output-unpack",layout:"auto",compute:{module:n,entryPoint:"main"}})},t.set(e,r)}return r}var qe=8;function $s(i,e){return Math.ceil(i/e)*e}function pa(i,e,t,r){let o=i.createBuffer({label:e,size:$s(t.byteLength,4),usage:r,mappedAtCreation:!0});return new Uint8Array(o.getMappedRange()).set(new Uint8Array(t.buffer,t.byteOffset,t.byteLength)),o.unmap(),o}function vs(i,e,t){let r=new Uint32Array($s(t.length,4));return r.set(t),pa(i,e,r,GPUBufferUsage.UNIFORM)}function qi(i,e,t,r){return!!i?.[e]?.[t]?.dataTypes?.includes?.(r)}function da(i,e){if(e==="fp16"&&i.desc.dataType==="Float16")return new Uint8Array(i.data.buffer,i.data.byteOffset,i.data.byteLength);if(e==="fp32"&&i.desc.dataType==="Float32")return new Uint8Array(i.data.buffer,i.data.byteOffset,i.data.byteLength);let t=i.desc.dataType==="Float32"?new Float32Array(i.data.buffer,i.data.byteOffset,i.data.byteLength/4):new xe(i.data.buffer,i.data.byteOffset,i.data.byteLength/2),r=e==="fp16"?new xe(t):new Float32Array(t);return new Uint8Array(r.buffer,r.byteOffset,r.byteLength)}function ha(i){let e=Array.from({length:i},(r,o)=>`@group(0) @binding(${o}) var<storage, read> input${o}: array<vec4<f32>>;`).join(`
`),t=Array.from({length:i},(r,o)=>{let n=o*3;return`if (channel < ${n+3}u) {
      return input${o}[pixel][channel - ${n}u];
    }`}).join(`
  `);return`enable f16;
struct Params { width: u32, height: u32, channels: u32, padding: u32 }
${e}
@group(0) @binding(${i}) var<storage, read_write> outputData: array<f16>;
@group(0) @binding(${i+1}) var<uniform> params: Params;

fn readChannel(pixel: u32, channel: u32) -> f32 {
  ${t}
  return 0.0;
}

@compute @workgroup_size(${qe}, ${qe}, 1)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  if (gid.x >= params.width || gid.y >= params.height || gid.z >= params.channels) {
    return;
  }
  let pixel = gid.y * params.width + gid.x;
  let outputIndex = (gid.z * params.height + gid.y) * params.width + gid.x;
  outputData[outputIndex] = f16(readChannel(pixel, gid.z));
}
`}function fa(){return`enable f16;
struct Params { width: u32, height: u32, padding0: u32, padding1: u32 }
@group(0) @binding(0) var<storage, read> inputData: array<f16>;
@group(0) @binding(1) var<storage, read_write> outputData: array<vec4<f32>>;
@group(0) @binding(2) var<uniform> params: Params;

@compute @workgroup_size(${qe}, ${qe}, 1)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  if (gid.x >= params.width || gid.y >= params.height) { return; }
  let pixel = gid.y * params.width + gid.x;
  let plane = params.width * params.height;
  outputData[pixel] = vec4<f32>(
    f32(inputData[pixel]),
    f32(inputData[plane + pixel]),
    f32(inputData[plane * 2u + pixel]),
    0.0
  );
}
`}function ga(i,e){if(e==="fp32")throw new Error("OIDN WebNN GPU interop currently requires FP16 exportable tensors");if(!i.features.has("shader-f16"))throw new Error("OIDN WebNN requires shader-f16 on the shared GPUDevice");return"fp16"}function ma(i,e,t){return t==="relu"?i.relu(e):e}var Lt=class{_device;_model;precision;support;_context;_builderConstructor;_shapeCache=new Map;_shapePromises=new Map;_retiredExecutions=new Set;_pendingCreationCount=0;_shapeCacheSize;_clock=0;_inputPipeline;_outputPipeline;_resources=new wt;_disposed=!1;constructor(e,t,r={}){this._device=e,this._model=t,this.precision=ga(e,r.precision??"auto"),this._shapeCacheSize=Math.max(1,r.shapeCacheSize??2),this.support={available:!1,fp16Conv:!1,gpuInterop:!1};let o=la(e,t.inputChannels/3);this._inputPipeline=o.input,this._outputPipeline=o.output}async prepare(){if(this._disposed)throw new Error("OIDN WebNN executor is disposed");let e=globalThis.navigator?.ml,t=globalThis.MLGraphBuilder;if(!e?.createContext||typeof t!="function")throw this.support.reason="WebNN is not exposed by this browser",new Error(this.support.reason);this._builderConstructor=t;try{try{this._context=await e.createContext({deviceType:"gpu",powerPreference:"high-performance"})}catch{this._context=await e.createContext({deviceType:"gpu"})}if(this._resources.track("ml-context",this._context),this._disposed)throw new Error("OIDN WebNN executor is disposed");if(typeof this._context.createExportableTensor!="function"||typeof this._context.exportToGPU!="function")throw this.support.reason="WebNN WebGPU tensor interop is unavailable",new Error(this.support.reason);let r=this._context.opSupportLimits?.()??{};if(this.support.fp16Conv=qi(r,"conv2d","input","float16")&&qi(r,"conv2d","filter","float16")&&qi(r,"conv2d","output","float16"),!this.support.fp16Conv)throw this.support.reason="WebNN does not support FP16 conv2d",new Error(this.support.reason);let o,n;try{o=this._resources.track("ml-tensor",await this._context.createExportableTensor({dataType:"float16",shape:[4]},this._device)),n=this._resources.track("gpu-buffer",await this._context.exportToGPU(o)),this.support.gpuInterop=!0}catch(s){throw this.support.reason=`WebNN FP16 WebGPU interop failed: ${String(s)}`,new Error(this.support.reason)}finally{this._releaseBuffer(n),this._releaseTensor(o)}this.support.available=!0}catch(r){throw this._releaseContext(),r}}_constant(e,t){return e.constant({dataType:"float16",shape:[...t.desc.dims]},da(t,this.precision))}async _createExecution(e,t){if(this._disposed)throw new Error("OIDN WebNN executor is disposed");let r=new this._builderConstructor(this._context),o=new Map,n=new Map;o.set(this._model.spec.input,r.input("input",{dataType:"float16",shape:[1,this._model.inputChannels,t,e]})),n.set(this._model.spec.input,[this._model.inputChannels,t,e]);for(let h of this._model.spec.nodes){let d,f;if(h.op==="conv2d"){let g=n.get(h.input),m=this._model.convTensors.get(h.id),w=r.conv2d(o.get(h.input),this._constant(r,m.weight),{bias:this._constant(r,m.bias),padding:[1,1,1,1],inputLayout:"nchw",filterLayout:"oihw"});d=ma(r,w,h.activation),f=[m.outputChannels,g[1],g[2]]}else if(h.op==="maxPool2d"){let g=n.get(h.input);d=r.maxPool2d(o.get(h.input),{windowDimensions:[2,2],strides:[2,2],padding:[0,g[1]%2,0,g[2]%2],layout:"nchw"}),f=[g[0],Math.ceil(g[1]/2),Math.ceil(g[2]/2)]}else if(h.op==="upsample2d"){let g=n.get(h.input);d=r.resample2d(o.get(h.input),{mode:"nearest-neighbor",axes:[2,3],scales:[2,2]}),f=[g[0],g[1]*2,g[2]*2]}else{let g=h.inputs.map(m=>n.get(m));if(g.some(m=>m[1]!==g[0][1]||m[2]!==g[0][2]))throw new Error(`WebNN concat ${h.id} has mismatched spatial shapes`);d=r.concat(h.inputs.map(m=>o.get(m)),1),f=[g.reduce((m,w)=>m+w[0],0),g[0][1],g[0][2]]}o.set(h.id,d),n.set(h.id,f)}let s,a,u,p,c,l;try{return s=this._resources.track("ml-graph",await r.build({output:o.get(this._model.spec.output)})),a=this._resources.track("ml-tensor",await this._context.createExportableTensor({dataType:"float16",shape:[1,this._model.inputChannels,t,e],writable:!0},this._device)),u=this._resources.track("ml-tensor",await this._context.createExportableTensor({dataType:"float16",shape:[1,this._model.outputChannels,t,e],readable:!0},this._device)),p=this._resources.track("gpu-buffer",this._device.createBuffer({label:`oidn/webnn/output/${e}x${t}`,size:e*t*4*4,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC|GPUBufferUsage.COPY_DST})),c=this._resources.track("gpu-buffer",vs(this._device,`oidn/webnn/input/${e}x${t}`,[e,t,this._model.inputChannels])),l=this._resources.track("gpu-buffer",vs(this._device,`oidn/webnn/output/${e}x${t}`,[e,t])),{graph:s,inputTensor:a,outputTensor:u,outputBuffer:p,inputUniform:c,outputUniform:l,width:e,height:t,lastUsed:++this._clock}}catch(h){throw this._releaseBuffer(l),this._releaseBuffer(c),this._releaseBuffer(p),this._releaseTensor(u),this._releaseTensor(a),this._releaseGraph(s),h}}async _execution(e,t){let r=`${e}x${t}`,o=this._shapeCache.get(r);if(!o){let n=this._shapePromises.get(r);n||(n=(async()=>{this._pendingCreationCount++;try{return await this._createExecution(e,t)}finally{this._pendingCreationCount--}})(),this._shapePromises.set(r,n));try{if(o=await n,this._disposed)throw this._destroyExecution(o),new Error("OIDN WebNN executor is disposed");this._shapeCache.set(r,o)}finally{this._shapePromises.get(r)===n&&this._shapePromises.delete(r)}if(this._shapeCache.size>this._shapeCacheSize){let s=[...this._shapeCache.entries()].filter(([a])=>a!==r).sort((a,u)=>a[1].lastUsed-u[1].lastUsed)[0];s&&(this._shapeCache.delete(s[0]),this._retireExecution(s[1]))}}return o.lastUsed=++this._clock,o}async prewarm(e){for(let t of e)await this._execution(t.width,t.height)}async execute(e,t,r){let o=this._model.inputChannels/3;if(e.length!==o)throw new Error(`OIDN WebNN expected ${o} input buffers, got ${e.length}`);let n=await this._execution(t,r),s=this._resources.track("gpu-buffer",await this._context.exportToGPU(n.inputTensor));try{let u=e.map((h,d)=>({binding:d,resource:{buffer:h}}));u.push({binding:o,resource:{buffer:s}}),u.push({binding:o+1,resource:{buffer:n.inputUniform}});let p=this._device.createBindGroup({label:"oidn/webnn/input-bindings",layout:this._inputPipeline.getBindGroupLayout(0),entries:u}),c=this._device.createCommandEncoder({label:"oidn/webnn/input-pack"}),l=c.beginComputePass();l.setPipeline(this._inputPipeline),l.setBindGroup(0,p),l.dispatchWorkgroups(Math.ceil(t/qe),Math.ceil(r/qe),this._model.inputChannels),l.end(),this._device.queue.submit([c.finish()])}finally{this._releaseBuffer(s)}this._context.dispatch(n.graph,{input:n.inputTensor},{output:n.outputTensor});let a=this._resources.track("gpu-buffer",await this._context.exportToGPU(n.outputTensor));try{let u=this._device.createBindGroup({label:"oidn/webnn/output-bindings",layout:this._outputPipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:a}},{binding:1,resource:{buffer:n.outputBuffer}},{binding:2,resource:{buffer:n.outputUniform}}]}),p=this._device.createCommandEncoder({label:"oidn/webnn/output-unpack"}),c=p.beginComputePass();c.setPipeline(this._outputPipeline),c.setBindGroup(0,u),c.dispatchWorkgroups(Math.ceil(t/qe),Math.ceil(r/qe)),c.end(),this._device.queue.submit([p.finish()])}finally{this._releaseBuffer(a)}return n.outputBuffer}async executeCPU(e,t,r){let o=await this._execution(t,r),n=t*r,s=new xe(n*this._model.inputChannels);for(let p=0;p<n;p++)for(let c=0;c<this._model.inputChannels;c++)s[c*n+p]=e[p*this._model.inputChannels+c];this._context.writeTensor(o.inputTensor,s),this._context.dispatch(o.graph,{input:o.inputTensor},{output:o.outputTensor});let a=new xe(await this._context.readTensor(o.outputTensor)),u=new Float32Array(n*this._model.outputChannels);for(let p=0;p<n;p++)for(let c=0;c<this._model.outputChannels;c++)u[p*this._model.outputChannels+c]=a[c*n+p];return u}_destroyExecution(e){this._releaseGraph(e.graph),this._releaseTensor(e.inputTensor),this._releaseTensor(e.outputTensor),this._releaseBuffer(e.outputBuffer),this._releaseBuffer(e.inputUniform),this._releaseBuffer(e.outputUniform)}_retireExecution(e){this._retiredExecutions.add(e),this._device.queue.onSubmittedWorkDone().catch(()=>{}).then(()=>{this._retiredExecutions.delete(e),this._destroyExecution(e)})}_releaseBuffer(e){this._resources.release("gpu-buffer",e,()=>e.destroy())}_releaseTensor(e){this._resources.release("ml-tensor",e,()=>e.destroy())}_releaseGraph(e){this._resources.release("ml-graph",e,()=>e.destroy?.())}_releaseContext(){this._resources.release("ml-context",this._context,()=>this._context.destroy?.())}getResourceInfo(){return this._resources.snapshot(this._pendingCreationCount+this._retiredExecutions.size)}dispose(){if(!this._disposed){this._disposed=!0;for(let e of this._shapeCache.values())this._destroyExecution(e);this._shapeCache.clear();for(let e of this._retiredExecutions)this._destroyExecution(e);this._retiredExecutions.clear(),this._shapePromises.clear(),this._releaseContext()}}};var _a="https://github.com/pissang/oidn-webgpu/blob/main/docs/migration-0.7.md",xa={maxTileSize:"`maxTileSize` is deprecated and has no effect. Remove it.",dynamicTile:"`dynamicTile` is deprecated and has no effect. Remove it; `targetSubmitMs` sets the GPU time per submission.",tileOverlap:"`tileOverlap` is deprecated and has no effect; tiles always use the default overlap. Remove it.",tiling:"`tiling` was removed and has no effect, except that `'none'` still selects `priority: 'throughput'`. Pass `priority: 'throughput'` to `denoise` instead of `tiling: 'none'`, and remove other values.",quality:"`quality` was removed and has no effect. Remove it.",wholeImage:"`wholeImage` is deprecated. Pass `priority: 'throughput'` instead of `wholeImage: true`, and remove `wholeImage: false` (`priority: 'responsive'` is the default).",tileExecute:"`tileExecute` is deprecated. Use `denoise`, which returns a promise and takes an AbortSignal.",initUNetFromURL:"`initUNetFromURL` is deprecated. Use `loadDenoiser(url, { device, ...options })`.",initUNetFromBuffer:"`initUNetFromBuffer` is deprecated. Use `loadDenoiser(buffer, { device, ...options })`.",engine:"The top-level `engine` option is deprecated. Use `experimental.engine`.",kernel:"The top-level `kernel` option is deprecated. Use `experimental.kernel`.",gemm:"The top-level `gemm` option is deprecated. Use `experimental.gemm`.",subgroupMatrix:"The top-level `subgroupMatrix` option is deprecated. Use `experimental.subgroupMatrix`.",aux:"`aux` is deprecated; it is inferred from the weights. Remove it.",profileNextExecution:"`profileNextExecution` is deprecated. Pass `profile: true` to `denoise`; the profile is in its result.",getLastExecutionProfile:"`getLastExecutionProfile` is deprecated. Pass `profile: true` to `denoise`; the profile is in its result."},ya=i=>console.warn(i),wa=ya,bs=new Set;function va(i){return`oidn-webgpu: ${xa[i]} See ${_a}`}function Be(i){bs.has(i)||(bs.add(i),wa(va(i)))}var $a=512;function ks(i){i.tiling!==void 0&&Be("tiling"),i.quality!==void 0&&Be("quality")}function ba(i){if(i!==void 0&&i!=="responsive"&&i!=="throughput")throw new Error(`Unsupported priority: ${JSON.stringify(i)}`)}function Ts(i){let e=i.experimental??{};for(let t of["engine","kernel","gemm","subgroupMatrix","aux","maxTileSize","dynamicTile"])i[t]!==void 0&&Be(t);return ks(i),{aux:i.aux,hdr:i.hdr||!1,hdrTransfer:i.hdrTransfer??"pu",precision:i.precision,modelSpec:i.modelSpec,engine:e.engine??i.engine??"auto",kernel:e.kernel??i.kernel,gemm:e.gemm??i.gemm,subgroupMatrix:e.subgroupMatrix??i.subgroupMatrix,targetSubmitMs:i.targetSubmitMs,defaultPriority:i.tiling==="none"?"throughput":"responsive"}}function Qi(i,e){return ba(i.priority),ks(i),i.wholeImage!==void 0&&Be("wholeImage"),i.tileOverlap!==void 0&&Be("tileOverlap"),i.priority?i.priority:i.wholeImage!==void 0?i.wholeImage?"throughput":"responsive":i.tiling==="none"?"throughput":e}function Zi(i,e){return{priority:Qi(i,e),inputScale:Pa(i.inputScale)}}var ka=2**-126,Ta=2**126;function Pa(i){if(i===void 0)return;let e=Math.fround(i);if(!(e>=ka&&e<=Ta))throw new Error(`inputScale must be between 2^-126 and 2^126, got ${i}`);return e}var Fr=class{automaticKernels;fixedTileSize;controller;constructor(e,t,r){this.automaticKernels=t,this.fixedTileSize=r,this.controller=r===void 0?new zt($a,e===void 0?{}:{targetTileTimeMs:e}):new zt(r,!1)}resolve(e,t){return{whole:e==="throughput"&&t(),controller:this.controller,automatic:(this.automaticKernels??!1)&&this.fixedTileSize===void 0}}};var Ia=100;function Sa(i,e){return Math.ceil(i/e)*e}function Yr(i){return i.data instanceof GPUBuffer||i.data instanceof GPUTexture}var Ut=()=>typeof performance>"u"?Date.now():performance.now();function Ba(i){let e=[...i].sort((r,o)=>r-o),t=Math.floor(e.length/2);return{min:e[0],median:e.length%2?e[t]:(e[t-1]+e[t])/2,mean:e.reduce((r,o)=>r+o,0)/e.length,max:e[e.length-1]}}var Xr=class{_session;_params;_done;_state="active";_scheduledTimer;_scheduledAnimationFrame;_resumeLayered;_unregisterDeviceLoss=()=>!1;_gpuErrors=[];_cpuControl={isActive:()=>this._active,scoped:e=>this._scoped(e)};_width;_height;_imageSize;_route;_fallbackPlan;_plan;_defaultPlanner;_hdr;_rawData;_inputScale=1;_outputImageData;_scheduling;_executionStartTime;_tileTimesMs=[];_profileImage;_layerTimes=new Map;_imageProfile;constructor(e,t,r,o){this._session=e,this._params=t,this._done=o;let n=e,{color:s,albedo:a,normal:u}=t;if(this._scheduling=t.scheduling??"event-loop",n.aux&&(!a||!u))throw new Error("Normal map and albedo map are both required");if(!n.aux&&(a||u))throw new Error("Normal map and albedo map are not required");let p=this._width=s.width,c=this._height=s.height;this._imageSize=`${p}x${c}`;let l=this._route=n.resolveRoute(p,c,t.priority),h=l.whole?Sa(Math.max(p,c),16):l.controller.tileSize;this._fallbackPlan=ze(p,c,h,n.defaultTileOverlap),this._plan=this._fallbackPlan;let d;if(l.automatic&&!l.whole){let g=n.device.limits,m=Math.min(g.maxStorageBufferBindingSize,g.maxBufferSize);if([s,a,u].every(w=>w===void 0||w.data instanceof GPUBuffer&&w.data.size<=m)){let w=n.defaultGPUTilePlanner;d=w?.width===p&&w.height===c?w:n.createTilePlanner(p,c)}}this._defaultPlanner=d,n.defaultGPUTilePlanner=d;let f=this._hdr=n.hdr;if(Yr(s))f&&t.inputScale!==void 0&&(this._inputScale=t.inputScale);else{let g=this._rawData=n.tiles.processImageData(s,a,u,f);if(f){let m=n.aux?9:3;this._inputScale=t.inputScale??ni({data:g.subarray(0,p*c*m),channels:m})}}this._outputImageData=Yr(s)?void 0:this._makeImageData(p,c),this._executionStartTime=Ut(),this._profileImage=n.profileNextImage===!0||r&&n.canProfile(),n.profileNextImage=!1}start(){return this._unregisterDeviceLoss=this._session.deviceLoss.register(this._settleError),this._startExecution().catch(this._settleError),this.abort}abort=()=>{this._state==="active"&&(this._state="aborted",this._cancelScheduledTile(),this._unregisterDeviceLoss())};get _active(){return this._state==="active"}_makeImageData(e,t){return this._hdr?{data:new Float32Array(e*t*4),width:e,height:t}:new ImageData(e,t)}_cancelScheduledTile(){this._scheduledTimer!==void 0&&(clearTimeout(this._scheduledTimer),this._scheduledTimer=void 0),this._scheduledAnimationFrame!==void 0&&typeof cancelAnimationFrame<"u"&&(cancelAnimationFrame(this._scheduledAnimationFrame),this._scheduledAnimationFrame=void 0),this._resumeLayered?.(),this._resumeLayered=void 0}_scheduleNextTile(e){if(this._scheduling==="event-loop"||typeof requestAnimationFrame>"u")this._scheduledTimer=setTimeout(()=>{this._scheduledTimer=void 0,e()},0);else{let t=()=>{this._cancelScheduledTile(),e()};this._scheduledAnimationFrame=requestAnimationFrame(t),this._scheduledTimer=setTimeout(t,Ia)}}_settleError=e=>{if(this._state!=="active")return;this._state="settled",this._cancelScheduledTile(),this._unregisterDeviceLoss();let{error:t}=this._params;if(t)try{Promise.resolve(t(e)).catch(Ps)}catch(r){Ps(r)}else console.error("OIDN execution failed",e)};_scoped(e){let t=this._session.device;t.pushErrorScope("out-of-memory"),t.pushErrorScope("validation");try{return e()}finally{let r=t.popErrorScope(),o=t.popErrorScope();this._gpuErrors.push(r.catch(()=>null),o.catch(()=>null))}}async _submissionsSucceeded(){let e=await Promise.all(this._gpuErrors.splice(0));if(!this._active)return!1;let t=e.find(r=>r!==null);return t&&this._settleError(t),!t}async _complete(e,t){this._session.lastExecution=t;let{route:r,parts:o,durationMs:n,submitMs:s}=t,a={route:r,parts:o,durationMs:n,submitMs:s};await this._done(e,a,this._imageProfile),this._state==="active"&&(this._state="settled")}async _prepare(e){let t=this._session;t.automaticTilePreparation=e;try{return await e}finally{t.automaticTilePreparation===e&&(t.automaticTilePreparation=void 0)}}async _startExecution(){let e=this._session;for(;this._active&&e.automaticTilePreparation;)await e.automaticTilePreparation.catch(()=>{});if(!this._active)return;let t=e.native,r=this._defaultPlanner;if(r&&t){let{minTileSize:o,targetTileTimeMs:n}=this._route.controller,s=e.device.limits,a=e.layeredRoutes.get(this._imageSize),u=e.layeredInUse||a==="tiles"?void 0:t.currentLayered?.(this._width,this._height);if(!u&&!e.layeredInUse&&!this._profileImage&&e.layeredKernels(t)&&a!=="tiles"&&this._fallbackPlan.tiles.length>1){if(u=await this._prepare(e.activateLayeredNow(t,this._width,this._height,this._hdr,()=>this._active)),!this._active)return;e.layeredRoutes.set(this._imageSize,u?"strips":"tiles")}if(u){await this._runLayered(u);return}let p=e.releaseStagedBuffers();if(p&&await this._prepare(p),!this._active)return;let c=e.layeredInUse?void 0:t.retireLayered?.();if(c&&await this._prepare(c),!this._active)return;if(this._params.denoiseAlpha){this._defaultPlanner=e.defaultGPUTilePlanner=void 0,await this._executeTile(0);return}let l=()=>{let d=t.weightBuffers.reduce((f,g)=>f+g.size,0);return r.select(this._fallbackPlan,o,n,s,d,(f,g)=>t.tileFootprint(f,g))},h=l();for(;h;){let d=_t(h),f=t.prepareLargerTileShapes(d,()=>this._active);if(!f||await this._prepare(f)){this._plan=h;break}if(!this._active)return;r.rejectAllocation(h),h=l()}}else{let o=e.releaseStagedBuffers();if(o&&await this._prepare(o),!this._active)return;let n=e.layeredInUse?void 0:t?.retireLayered?.();n&&await this._prepare(n)}await this._executeTile(0)}async _executeTile(e){if(!this._active)return;let t=this._session,r=this._plan,{color:o,albedo:n,normal:s,progress:a}=this._params,u=this._width,p=this._height,c=r.tiles[e],l=Yr(o)?void 0:this._makeImageData(c.output.width,c.output.height),h=Ut();this._profileImage&&t.native.profileNextExecution();let d=Yr(o)?{color:o.data,albedo:n?.data,normal:s?.data}:this._rawData,f=await this._scoped(()=>t.executeTile(d,l,this._outputImageData,c,e===0&&r.tiles.length>1,u,p,this._hdr,this._params.denoiseAlpha,this._inputScale,this._cpuControl));if(!this._active)return;let g=t.device.queue.onSubmittedWorkDone().then(Ut);if(g.catch(()=>{}),this._profileImage){let v=await t.native.getLastExecutionProfile();for(let _ of v?.layers??[])this._layerTimes.set(_.id,(this._layerTimes.get(_.id)??0)+_.durationMs)}if(!this._active)return;let m=this._outputImageData||{data:f,width:u,height:p};if(a&&await a({output:m,region:{...c.output},data:l,index:e,count:r.tiles.length}),!this._active)return;let w=e+1<r.tiles.length,y=await g;this._tileTimesMs.push(y-h),this._active&&(w?this._scheduleNextTile(()=>{this._active&&this._executeTile(e+1).catch(this._settleError)}):await this._finishTiles(m))}async _finishTiles(e){if(!await this._submissionsSucceeded())return;let t=this._session,r=this._plan,o=this._tileTimesMs,n=this._executionInfo(r.tiles.length===1?"whole":"tiles",r),s=!1,a=this._defaultPlanner;if(a&&a===t.defaultGPUTilePlanner){let p=t.native.tileWorkspaceVersion,c=t.tiles.conversion;s=!t.isWarmGPUTileWorkspace(this._imageSize,p),t.defaultGPUWorkspace={size:this._imageSize,version:p,conversion:c},(s||!this._profileImage)&&a.observe(r,o,s)}else t.defaultGPUWorkspace=void 0;let u=this._route.controller;if(!s&&!this._profileImage&&r===this._fallbackPlan&&r.tiles.length>1&&u.enabled&&u.observe(o),this._unregisterDeviceLoss(),this._profileImage){let p=[...this._layerTimes].map(([c,l])=>({id:c,durationMs:l}));this._imageProfile=t.lastImageProfile={totalMs:p.reduce((c,l)=>c+l.durationMs,0),layers:p}}await this._complete(e,n)}_executionInfo(e,t){let r=t.columns*t.rows,o=Ba(this._tileTimesMs);return{route:e,parts:r,durationMs:Ut()-this._executionStartTime,submitMs:o,width:this._width,height:this._height,columns:t.columns,rows:t.rows,overlap:t.overlap,inputPixelCount:t.inputPixelCount,inputShapeCount:t.inputShapeCount,tileCount:r,tileTimeMs:o,tileColumns:t.columns,tileRows:t.rows,tileOverlap:t.overlap}}async _runLayered(e){let t=this._session,{color:r,albedo:o,normal:n,progress:s}=this._params,a=this._width,u=this._height,p=[r.data,o?.data,n?.data].filter(d=>d instanceof GPUBuffer);t.layeredInUse=!0;let c={data:e.output,width:a,height:u},l,h;try{e.setInputScale(this._hdr?this._inputScale:1),this._profileImage&&(l=e.createProfile());let d=e.plan.jobs,f=d.filter(({kind:w})=>w==="output").length,g=0;for(let w=0;w<d.length;){if(!this._active)return;let y=e.nextBatch(w,this._route.controller.targetTileTimeMs),v=Ut();this._scoped(()=>e.submit(p,w,y.end,w===0&&!!s,!!this._params.denoiseAlpha,l));let _=t.device.queue.onSubmittedWorkDone().then(Ut);if(_.catch(()=>{}),s)for(let x of d.slice(w,y.end)){if(!this._active)return;if(x.kind!=="output")continue;let{start:b,end:I}=x.rows,{outputX:k,outputWidth:B}=e.plan.columns[x.column];await s({output:c,region:{x:k,y:b,width:B,height:I-b},data:void 0,index:g++,count:f})}let $=await _-v;if(!await this._submissionsSucceeded())return;this._tileTimesMs.push($),!this._profileImage&&this._active&&e.observeBatch(y,$),w=y.end,w<d.length&&this._active&&await new Promise(x=>{this._resumeLayered=x,this._scheduleNextTile(()=>{this._resumeLayered=void 0,x()})})}if(!this._active||(l&&(this._imageProfile=t.lastImageProfile=await l.read()),!this._active))return;let m=e.plan.columns.length;h=this._executionInfo("strips",{columns:m,rows:f/m,overlap:e.plan.overlap,inputPixelCount:e.plan.inputPixelCount,inputShapeCount:1}),this._unregisterDeviceLoss()}finally{l?.dispose(),t.layeredInUse=!1}await this._complete(c,h)}};function Ps(i){console.error("OIDN error callback failed",i)}var Hr=class{_device;_aux;_hdrTransfer;_native;_webnn;_conversion;constructor(e,t,r,o,n){this._device=e,this._aux=t,this._hdrTransfer=r,this._native=o,this._webnn=n}get conversion(){return this._conversion}releaseConversion(){this._conversion?.dispose(),this._conversion=void 0}processImageData(e,t,r,o){let n=e.data,s=n.length/4,a=this._aux?9:3,u=new Float32Array(s*a);if(t&&!r||r&&!t)throw new Error("Normal map and albedo map are both required");if(t&&r&&(t.width!==r.width||t.height!==r.height||e.width!==t.width||e.height!==t.height))throw new Error("Image size mismatch");let p=t?.data,c=r?.data,l=p instanceof Float32Array?1:255,h=c instanceof Float32Array?1:255;for(let d=0;d<n.length;d+=4){let f=d/4*a;for(let g=0;g<3;g++)o?u[f+g]=n[d+g]:u[f+g]=n[d+g]/255,p&&(u[f+g+3]=p[d+g]/l),c&&(u[f+g+6]=c[d+g]/h)}return u}_processCPUTile(e,t,r,o,n,s,a){let u=Math.min(r.width,o-r.x),p=Math.min(r.height,n-r.y),c=u*t,l=new Float32Array(c*p);for(let h=0;h<p;h++){let d=((h+r.y)*o+r.x)*t;l.set(e.subarray(d,d+c),h*c)}if(s&&(l=ii({data:l,channels:t,inputScale:a,transfer:this._hdrTransfer})),u!==r.width||p!==r.height){let h=r.width*t,d=new Float32Array(h*r.height);for(let f=0;f<p;f++){let g=f*c;d.set(l.subarray(g,g+c),f*h)}l=d}return l}_writeTile(e,t,r,o,n,s){let{data:a,width:u}=e,p=r.x-t.x,c=r.y-t.y;for(let l=0;l<r.height;l++)for(let h=0;h<r.width;h++){let d=((l+c)*n+h+p)*3,f=((l+r.y)*u+(h+r.x))*4;for(let g=0;g<3;g++)s?a[f+g]=o[d+g]:a[f+g]=Math.min(Math.max(o[d+g]*255,0),255);e.data[f+3]=s?1:255}}executeTile=async(e,t,r,o,n,s,a,u,p,c,l)=>{let h=this._aux?9:3,d=new et(o.input.x,o.input.y,o.input.width,o.input.height),f=new et(o.output.x,o.output.y,o.output.width,o.output.height),g=d.width,m=d.height,w=this._device;if(!(e instanceof Float32Array)){let _=this._conversion??=new ur(w,u,this._hdrTransfer),$=this._native,x=$?w.createCommandEncoder({label:"oidn/tile"}):void 0,{color:b,albedo:I,normal:k}=e;_.setImageSize(s,a),_.setInputScale(u?c:1),_.setInputTile(d),n&&_.copyInputDataToOutput(b,x);let B;if($&&x&&b instanceof GPUBuffer&&(!this._aux||I instanceof GPUBuffer&&k instanceof GPUBuffer))_.forwardPacked(x,this._aux?[b,I,k]:[b],$.packedInputBuffer(g,m),$.precision,s,a,d,p);else{let S=_.forward(s,a,d,b,this._aux?I:void 0,this._aux?k:void 0,p,x);B=this._aux?[S.color,S.albedo,S.normal]:[S.color]}if($&&x)return _.setOutputTile(f,d),$.executeTile(x,B,g,m,S=>_.inverse(S,b,x));let C=await this._webnn.execute(B,g,m);return _.setOutputTile(f,d),_.inverse(C,b)}let y=this._processCPUTile(e,h,d,s,a,u,c),v=await(this._webnn?this._webnn.executeCPU(y,g,m):this._native.executeCPU(y,g,m,l));u&&(v=oi({data:v,channels:3,inputScale:c,transfer:this._hdrTransfer})),this._writeTile(r,d,f,v,d.width,u);for(let _=0;_<f.height;_++)for(let $=0;$<f.width;$++){let x=(_*f.width+$)*4,b=((_+f.y)*s+($+f.x))*4;for(let I=0;I<4;I++)t.data[x+I]=r.data[b+I]}};dispose(){this.releaseConversion()}};function Is(i,e){return Math.ceil(i/e)*e}var jr=class{_active=new Set;_settled=!1;_reason;constructor(e){let t=e.lost;if(!t)return;let r=o=>{if(this._settled)return;this._settled=!0,this._reason=o;let n=[...this._active];this._active.clear();for(let s of n)s(o)};t.then(o=>r(new Error(`WebGPU device lost: ${o.message}`)),r)}get lost(){return this._settled}get activeCount(){return this._active.size}register(e){return this._active.add(e),this._settled&&(this._active.delete(e),queueMicrotask(()=>e(this._reason))),()=>this._active.delete(e)}},Vr=class{device;modelSpec;inputChannels;deviceLoss;aux;hdr;hdrTransfer;tiling;defaultPriority;tiles;native;webnn;executeTile;createTilePlanner;layeredRoutes=new Map;_staged;_layeredQueue=Promise.resolve();_layeredPending=0;defaultGPUTilePlanner;defaultGPUWorkspace;automaticTilePreparation;layeredInUse=!1;lastExecution;profileNextImage=!1;lastImageProfile;constructor(e,t,r,o,n,s,a,u,p){this.device=e,this.modelSpec=t,this.inputChannels=r,this.deviceLoss=u,this.aux=o,this.hdr=n.hdr,this.hdrTransfer=n.hdrTransfer,this.native=s.native,this.webnn=s.webnn,this.defaultPriority=n.defaultPriority,this.tiling=new Fr(n.targetSubmitMs,a,p),this.tiles=new Hr(e,o,n.hdrTransfer,s.native,s.webnn),this.executeTile=s.executeTile??this.tiles.executeTile,this.createTilePlanner=s.createTilePlanner??((c,l)=>new pr(c,l))}get defaultTileOverlap(){return lr(this.modelSpec.receptiveField)}resolveRoute(e,t,r){return this.tiling.resolve(r,()=>this.wholeImageFits(e,t))}wholeImageFits(e,t){let r=this.native;if(!r)return!0;let o=this.device.limits,n=Math.min(o.maxStorageBufferBindingSize,o.maxBufferSize),s=o.maxComputeWorkgroupsPerDimension;if(e*t*16>n)return!1;let a=Is(e,16),u=Is(t,16);if(Math.ceil(Math.max(a,u)/ae)>s)return!1;let p=r.tileFootprint(a,u);return p!==void 0&&p.largestStorageBuffer<=n&&p.maxWorkgroups<=s}layeredKernels(e){return e.subgroupsAvailable||this.modelSpec===tt}isWarmGPUTileWorkspace(e,t){let r=this.defaultGPUWorkspace;return r?.size===e&&r.version===t&&r.conversion===this.tiles.conversion}stageLayered(e,t,r,o){return this._serializeLayered(()=>this._stageLayered(e,t,r,o))}async _stageLayered(e,t,r,o){let n=`${t}x${r}`;if(this._staged?.size===n)return!0;this._discardStaged();let s=()=>!this.deviceLoss.lost,a=await this._prepareLayered(e,t,r,o,s);return a?(this._discardStaged(),this._staged={size:n,prepared:a},!0):!1}activateLayeredNow(e,t,r,o,n){return this._serializeLayered(()=>this._activateLayered(e,t,r,o,n))}_serializeLayered(e){this._layeredPending++;let t=this._layeredQueue.then(e,e).finally(()=>{this._layeredPending--});return this._layeredQueue=t.catch(()=>{}),t}async _activateLayered(e,t,r,o,n){let s=()=>n()&&!this.deviceLoss.lost,a=this._staged,u;if(a?.size===`${t}x${r}`?(this._staged=void 0,u=a.prepared):(this._discardStaged(),u=await this._prepareLayered(e,t,r,o,s)),!!u){if(!s()){u.workspace?.dispose();return}return this.defaultGPUWorkspace=void 0,e.activateLayered(u,s,()=>this.tiles.releaseConversion())}}async _prepareLayered(e,t,r,o,n){let s;try{s=await e.prepareLayered(t,r,o,this.hdrTransfer,n,[],()=>this.tiles.conversion?.bufferBytes()??0)}catch{return}if(s&&!n()){s.workspace?.dispose();return}return s}get stagedLayeredSize(){return this._staged?.size}_discardStaged(){let e=this._staged;this._staged=void 0,e?.prepared.workspace?.dispose()}releaseStagedBuffers(){if(!(!this._layeredPending&&!this._staged?.prepared.workspace))return this._serializeLayered(async()=>{let e=this._staged;e?.prepared.workspace&&(e.prepared.workspace.dispose(),this._staged={size:e.size,prepared:{bands:e.prepared.bands}})})}canProfile(){return!!this.native&&!!this.device.features?.has("timestamp-query")}dispose(){this._discardStaged(),this.layeredRoutes.clear(),this.tiles.dispose(),this.native?.dispose(),this.webnn?.dispose()}};function Ss(){return new DOMException("The denoise operation was aborted.","AbortError")}function Ca(i,e,t){return t.engine==="webnn"?{webnn:new Lt(i,e,{precision:t.precision})}:{native:new kt(i,e,{precision:t.precision,kernel:t.kernel,gemm:t.gemm,subgroupMatrix:t.subgroupMatrix})}}function Ma(i){let{enabled:e,tileSize:t,minTileSize:r,maxTileSize:o,targetTileTimeMs:n}=i.tiling.controller;return{enabled:e,currentTileSize:t,minTileSize:r,maxTileSize:o,targetTileTimeMs:n}}function Aa(i){return{configured:i.kernelSetting,gemm:i.gemm,maxSpatialInputBlocks:i.maxSpatialInputBlocks,subgroupsAvailable:i.subgroupsAvailable,subgroupMatrix:i.subgroupMatrix}}var Ji=class{_device;_engine;_session;constructor(e,t,r={},o={}){let n=Ts(r);this._engine=n.engine;let s=n.modelSpec??Ft(e),a=dr(e,s),u=n.aux??a.inputChannels===9,p=u?9:3;if(a.inputChannels!==p)throw new Error(`OIDN model expects ${a.inputChannels} input channels, but aux=${u} provides ${p}`);this._device=t;let c=new jr(t),l=(o.backend??Ca)(t,a,n),h=l.native,d=h?(s===Gt||s===tt)&&h.precision==="fp16"&&h.kernelSetting==="auto"&&n.gemm===void 0&&n.subgroupMatrix===void 0:void 0;this._session=new Vr(t,a.spec,a.inputChannels,u,n,l,d,c,o.tileSize)}getDevice(){return this._device}async prepare(){let e=this._session;if(e.webnn){await e.webnn.prepare();let t=e.defaultTileOverlap,{tileSize:r,minTileSize:o}=e.tiling.controller;await e.webnn.prewarm([...new Set([r,o])].map(n=>({width:n+2*t,height:n+2*t})));return}await e.native.prepare()}async prepareForImage(e,t,r={}){let o=this._session,n=Qi(r,o.defaultPriority),s=o.resolveRoute(e,t,n),a=ze(e,t,s.whole?Math.ceil(Math.max(e,t)/16)*16:s.controller.tileSize,o.defaultTileOverlap),u=_t(a),p=o.automaticTilePreparation;p&&await p.catch(()=>{});let c=`${e}x${t}`,l=o.native,h=o.layeredRoutes.get(c);if(!s.whole&&l&&s.automatic&&h!=="tiles"&&o.layeredKernels(l)&&a.tiles.length>1){if(l.currentLayered(e,t))return;let d=await o.stageLayered(l,e,t,o.hdr);if(o.layeredRoutes.set(c,d?"strips":"tiles"),d)return}await o.webnn?.prewarm(u),o.native?.prewarm(u)}getRuntimeInfo(){let e=this._session,t=e.native,r=e.webnn??t,o={kernel:t?Aa(t):void 0,webnn:e.webnn?.support,tileController:Ma(e)};return{configuredEngine:this._engine,gpuEngine:e.webnn?"webnn":"wgsl",precision:r.precision,aux:e.aux,hdr:e.hdr,hdrTransfer:e.hdrTransfer,model:e.modelSpec.id,modelFamily:e.modelSpec.family,inputChannels:e.inputChannels,targetSubmitMs:e.tiling.controller.targetTileTimeMs,resources:r.getResourceInfo(),lastExecution:e.lastExecution,activeExecutionCount:e.deviceLoss.activeCount,debug:o,kernel:o.kernel,webnn:o.webnn,dynamicTile:o.tileController}}profileNextExecution(){return Be("profileNextExecution"),this._session.canProfile()?(this._session.profileNextImage=!0,!0):!1}getLastExecutionProfile(){Be("getLastExecutionProfile");let e=this._session.lastImageProfile;return e?Promise.resolve(e):void 0}denoise(e,t={}){let{signal:r,profile:o,progress:n,scheduling:s,denoiseAlpha:a}=t;return new Promise((u,p)=>{if(r?.aborted){p(Ss());return}let c=!1,l=()=>{c=!0,r?.removeEventListener("abort",h)},h=()=>{c||(l(),d.abort(),p(Ss()))},d=this._createRun({color:e.color,albedo:e.albedo,normal:e.normal,...Zi(t,this._session.defaultPriority),progress:n,scheduling:s,denoiseAlpha:a,error:f=>{c||(l(),p(f))}},o===!0,(f,g,m)=>{c||(l(),u(o===!0&&m?{output:f,stats:g,profile:m}:{output:f,stats:g}))});r?.addEventListener("abort",h,{once:!0}),d.start()})}tileExecute(e){Be("tileExecute");let{color:t,albedo:r,normal:o,denoiseAlpha:n,scheduling:s,progress:a,done:u,error:p}=e;return this._createRun({color:t,albedo:r,normal:o,denoiseAlpha:n,scheduling:s,error:p,...Zi(e,this._session.defaultPriority),progress:a&&(({output:c,data:l,region:h,index:d,count:f})=>a(c,l,new et(h.x,h.y,h.width,h.height),d,f))},!1,c=>u(c)).start()}_createRun(e,t,r){return new Xr(this._session,e,t,r)}dispose(){this._session.dispose()}};var Bs=Ji;async function Cs(){if(!navigator.gpu)throw new Error("WebGPU is not available");let i={powerPreference:"high-performance"},e=await navigator.gpu.requestAdapter(i);if(!e)throw new Error("No WebGPU adapter is available");let t={},r=[];e.features.has("timestamp-query")&&r.push("timestamp-query"),e.features.has("bgra8unorm-storage")&&r.push("bgra8unorm-storage"),e.features.has("shader-f16")&&r.push("shader-f16");for(let n of["subgroups","chromium-experimental-subgroup-matrix"])e.features.has(n)&&r.push(n);t.requiredFeatures=r;let o=e.limits;return t.requiredLimits={maxComputeWorkgroupStorageSize:o.maxComputeWorkgroupStorageSize,maxComputeWorkgroupsPerDimension:o.maxComputeWorkgroupsPerDimension,maxStorageBufferBindingSize:o.maxStorageBufferBindingSize,maxBufferSize:o.maxBufferSize,maxComputeWorkgroupSizeX:o.maxComputeWorkgroupSizeX,maxComputeInvocationsPerWorkgroup:o.maxComputeInvocationsPerWorkgroup},e.requestDevice(t)}var eo=class{dims=[];paddedDims=[];layout="x";dataType="Float32";getByteSize(){let e=1;for(let t of this.paddedDims)e*=t;return this.dataType==="Float32"?e*=4:this.dataType==="Float16"&&(e*=2),e}},to=class{desc;data;constructor(e,t){this.desc=e,this.data=t}},ro=class{_view;offset=0;constructor(e){this._view=e}read(e){let t=this._view,r=this.offset;switch(this.offset+=e,e){case 1:return t.getUint8(r);case 2:return t.getUint16(r,!0);case 4:return t.getUint32(r,!0);case 8:return Number(t.getBigUint64(r,!0));default:throw new Error("unsupported read size")}}};function io(i){let e=new Uint8Array(i),t=new ro(new DataView(i));if(t.read(2)!==16855)throw new Error("invalid or corrupted weights blob");let o=t.read(1),n=t.read(1);if(o!==2)throw new Error("unsupported weights blob version");let s=t.read(8);t.offset=s;let a=t.read(4),u=new Map;for(let p=0;p<a;++p){let c=new eo,l=t.read(2),h=new TextDecoder().decode(e.subarray(t.offset,t.offset+l));t.offset+=l;let d=t.read(1);for(let y=0;y<d;++y)c.dims.push(t.read(4));c.paddedDims=[...c.dims],new TextDecoder().decode(e.subarray(t.offset,t.offset+d))==="oihw"&&(c.layout="oihw"),t.offset+=d;let g=String.fromCharCode(t.read(1));if(g==="f")c.dataType="Float32";else if(g==="h")c.dataType="Float16";else throw new Error("invalid tensor data type");let m=t.read(8),w=e.slice(m,m+c.getByteSize());u.set(h,new to(c,w))}return u}async function La(i,e={}){let{device:t,...r}=e,o=t??await Cs(),n=io(i),s=new Bs(n,o,r);return await s.prepare(),s}function Ua(i){return i.buffer instanceof ArrayBuffer&&i.byteOffset===0&&i.byteLength===i.buffer.byteLength?i.buffer:new Uint8Array(i).buffer}async function Ra(i,e){let t;if(typeof i=="string"||i instanceof URL){let r=await fetch(i);if(!r.ok)throw new Error(`Failed to load denoiser weights from ${String(i)}: HTTP ${r.status}`);t=await r.arrayBuffer()}else i instanceof Uint8Array?t=Ua(i):t=i;return La(t,e)}export{Ra as loadDenoiser};

/*! oidn-webgpu
MIT License

Copyright (c) 2024 pissang

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
