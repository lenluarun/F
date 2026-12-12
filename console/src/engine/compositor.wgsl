struct Params { opacity:f32, mode:u32, angle:f32, zoom:f32, offset:vec2f, aspect:f32, spare:f32 }
@group(0) @binding(0) var samp:sampler;
@group(0) @binding(1) var image:TEXTURE_TYPE;
@group(0) @binding(2) var backdrop:texture_2d<f32>;
@group(0) @binding(3) var<uniform> p:Params;
struct Vertex { @builtin(position) pos:vec4f, @location(0) uv:vec2f }
@vertex fn vs(@builtin(vertex_index) i:u32)->Vertex{
 let uv=vec2f(f32((i<<1u)&2u),f32(i&2u));
 return Vertex(vec4f(uv.x*2.-1.,1.-uv.y*2.,0.,1.),uv);
}
@fragment fn fs(v:Vertex)->@location(0) vec4f{
 let base=textureSampleLevel(backdrop,samp,v.uv,0.).rgb;
 let xy=(v.uv-0.5-p.offset)*vec2f(p.aspect,1.);
 let cs=cos(p.angle);let sn=sin(p.angle);
 let uv=vec2f(cs*xy.x+sn*xy.y,-sn*xy.x+cs*xy.y)/(vec2f(p.aspect,1.)*p.zoom)+0.5;
 let top=SAMPLE_SOURCE;
 let inside=all(uv>=vec2f(0.)) && all(uv<=vec2f(1.));
 var b=top.rgb;
 switch p.mode{
 case 1u:{b=min(base+b,vec3f(1.));}
 case 2u:{b=base*b;}
 case 3u:{b=1.-(1.-base)*(1.-b);}
 case 4u:{b=select(1.-2.*(1.-base)*(1.-b),2.*base*b,base<=vec3f(0.5));}
 case 5u:{b=abs(base-b);}
 default:{}
 }
 return vec4f(mix(base,b,select(0.,p.opacity*top.a,inside)),1.);
}
